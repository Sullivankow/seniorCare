import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Put, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RolesGuard } from "../common/roles.guard";
import { Roles } from "../common/roles.decorator";
import { Role } from "../common/role.enum";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { UsersService } from "../users/users.service";
import { UpdateAdminUserDto, UpdateAdminUserRoleDto, UpdateAdminUserStatusDto } from "./dto/update-admin-user.dto";
import { AuditService } from "../audit/audit.service";
import { escapeLikeWildcards } from "../common/like-escape";
import type { SubscriptionStatus } from "../common/premium-access";
import { isSubscriptionPlan, type SubscriptionPlan } from "../common/subscription-plans";

const SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = ["NONE", "ACTIVE", "EXPIRED", "CANCELED"];
const PAID_PLANS: readonly SubscriptionPlan[] = ["FAMILLE", "FAMILLE_PLUS"];
import { SystemHealthService } from "../health/system-health.service";
import { AdminSettingsService } from "./admin-settings.service";
import { StorageQuotaService } from "../storage-quota/storage-quota.service";
import { BillingModeService } from "../billing/billing-mode.service";
import { UpdateAdminSettingsDto } from "./dto/update-admin-settings.dto";

/** Bêta effective : flag posé et échéance encore future. */
const BETA_ACTIVE_SQL = 'COALESCE(u."isBetaTester" AND u."betaAccessExpiresAt" > now(), false)';
/** Formule effective : bêta → Famille Plus, abonnement → formule souscrite, sinon Essentiel. */
const EFFECTIVE_PLAN_SQL = `(CASE WHEN ${BETA_ACTIVE_SQL} THEN 'FAMILLE_PLUS' WHEN u."subscriptionStatus" = 'ACTIVE' THEN (CASE WHEN u."subscriptionPlan" IN ('FAMILLE', 'FAMILLE_PLUS') THEN u."subscriptionPlan" ELSE 'FAMILLE' END) ELSE 'ESSENTIEL' END)`;

/** Endpoints de la console, isolés derrière le rôle ADMIN. */
@ApiTags("Administration")
@ApiBearerAuth()
@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly dataSource: DataSource, private readonly usersService: UsersService,
    private readonly audit: AuditService, private readonly systemHealth: SystemHealthService,
    private readonly adminSettings: AdminSettingsService, private readonly quota: StorageQuotaService,
    private readonly billing: BillingModeService) {}

  @Get("settings")
  getSettings() {
    return this.adminSettings.get();
  }

  @Put("settings")
  async updateSettings(@Body() dto: UpdateAdminSettingsDto, @CurrentUser() actor: AuthUser) {
    const settings = await this.adminSettings.save(dto);
    await this.audit.record({ actorId: actor.id, action: "admin.settings.updated", category: "Administration", description: "Paramètres de la console mis à jour", targetType: "settings", details: { ...settings } });
    return settings;
  }

  @Get("users")
  @ApiOperation({ summary: "Lister les comptes senior et famille avec pagination" })
  async listUsers(
    @Query("page") pageValue = "1", @Query("limit") limitValue = "20",
    @Query("search") search = "", @Query("role") role?: string, @Query("status") status?: string,
  ) {
    const page = Math.max(1, Number.parseInt(pageValue, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(limitValue, 10) || 20));
    if (role && ![Role.SENIOR, Role.FAMILY].includes(role as Role)) throw new BadRequestException("Rôle de filtre invalide.");
    if (status && !["ACTIVE", "DISABLED", "NO_NEWS"].includes(status)) throw new BadRequestException("Statut de filtre invalide.");
    const filters: string[] = ["u.role IN ('SENIOR', 'FAMILY')"];
    const parameters: unknown[] = [];
    if (role) { parameters.push(role); filters.push(`u.role = $${parameters.length}`); }
    if (status === "ACTIVE" || status === "DISABLED") { parameters.push(status === "ACTIVE"); filters.push(`u."isActive" = $${parameters.length}`); }
    if (status === "NO_NEWS") filters.push(`u.role = 'SENIOR' AND u."isActive" = true AND NOT EXISTS (SELECT 1 FROM checkins recent WHERE recent."seniorId" = u.id AND recent."createdAt" >= now() - interval '48 hours')`);
    if (search.trim()) {
      parameters.push(`%${escapeLikeWildcards(search.trim().slice(0, 100))}%`);
      filters.push(`(u."fullName" ILIKE $${parameters.length} ESCAPE '\\' OR u.email ILIKE $${parameters.length} ESCAPE '\\' OR COALESCE(u.phone, '') ILIKE $${parameters.length} ESCAPE '\\')`);
    }
    const where = filters.join(" AND ");
    const countRows = await this.dataSource.query(`SELECT count(*)::int AS total FROM users u WHERE ${where}`, parameters);
    const total = Number(countRows[0]?.total ?? 0);
    const pageParameters = [...parameters, limit, (page - 1) * limit];
    const items = await this.dataSource.query(`
      SELECT u.id, u."fullName" AS name, u.email, u.phone, u.role, u."isActive", u."createdAt",
        u."profilePhotoUpdatedAt", last_checkin.created_at AS "lastCheckinAt",
        ${BETA_ACTIVE_SQL} AS "isBetaTester",
        u."betaAccessExpiresAt", u."subscriptionStatus", u."subscriptionPlan", ${EFFECTIVE_PLAN_SQL} AS "effectivePlan",
        (${BETA_ACTIVE_SQL} OR u."subscriptionStatus" = 'ACTIVE') AS "premiumAccess",
        COALESCE(links.names, ARRAY[]::text[]) AS "linkedUsers"
      FROM users u
      LEFT JOIN LATERAL (SELECT c."createdAt" AS created_at FROM checkins c WHERE c."seniorId" = u.id ORDER BY c."createdAt" DESC LIMIT 1) last_checkin ON true
      LEFT JOIN LATERAL (
        SELECT array_agg(linked."fullName" ORDER BY linked."fullName") AS names
        FROM senior_links sl
        JOIN users linked ON linked.id = CASE WHEN u.role = 'SENIOR' THEN sl."familyId" ELSE sl."seniorId" END
        WHERE CASE WHEN u.role = 'SENIOR' THEN sl."seniorId" ELSE sl."familyId" END = u.id
      ) links ON true
      WHERE ${where} ORDER BY u."createdAt" DESC LIMIT $${parameters.length + 1} OFFSET $${parameters.length + 2}
    `, pageParameters);
    return { items: await this.withEffectiveAccess(await this.withStorageUsage(items)), total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  @Get("users/:id")
  @ApiOperation({ summary: "Consulter les informations de profil non médicales d'un compte" })
  async getUser(@Param("id", ParseUUIDPipe) id: string) {
    const rows = await this.dataSource.query(`
      SELECT u.id, u."fullName" AS name, u.email, u.phone, u.role, u."isActive", u."createdAt",
        u."profilePhotoUpdatedAt", u."termsAcceptedAt", u."termsVersion", u."privacyPolicyAcceptedAt", u."privacyPolicyVersion",
        u."inviteCodeExpiresAt", last_checkin.created_at AS "lastCheckinAt",
        ${BETA_ACTIVE_SQL} AS "isBetaTester",
        u."betaAccessExpiresAt", u."subscriptionStatus", u."subscriptionPlan", ${EFFECTIVE_PLAN_SQL} AS "effectivePlan",
        (${BETA_ACTIVE_SQL} OR u."subscriptionStatus" = 'ACTIVE') AS "premiumAccess",
        COALESCE(links.names, ARRAY[]::text[]) AS "linkedUsers"
      FROM users u
      LEFT JOIN LATERAL (SELECT c."createdAt" AS created_at FROM checkins c WHERE c."seniorId" = u.id ORDER BY c."createdAt" DESC LIMIT 1) last_checkin ON true
      LEFT JOIN LATERAL (
        SELECT array_agg(linked."fullName" ORDER BY linked."fullName") AS names
        FROM senior_links sl
        JOIN users linked ON linked.id = CASE WHEN u.role = 'SENIOR' THEN sl."familyId" ELSE sl."seniorId" END
        WHERE CASE WHEN u.role = 'SENIOR' THEN sl."seniorId" ELSE sl."familyId" END = u.id
      ) links ON true
      WHERE u.id = $1 AND u.role IN ('SENIOR', 'FAMILY') LIMIT 1
    `, [id]);
    if (!rows[0]) throw new NotFoundException("Compte utilisateur introuvable.");
    const [enriched] = await this.withEffectiveAccess(await this.withStorageUsage([rows[0]]));
    return enriched;
  }

  /** Accès effectif (lancement gratuit inclus) ; les colonnes d'abonnement brutes restent la vérité de facturation. */
  private async withEffectiveAccess<T>(items: T[]) {
    if (await this.billing.isPaidModeEnabled()) return items;
    return items.map((item) => ({ ...item, effectivePlan: "FAMILLE_PLUS", premiumAccess: true }));
  }

  /** Usage disque des espaces seniors d'une page, en une seule requête groupée. */
  private async withStorageUsage<T extends { id: string; role: string }>(items: T[]) {
    const seniorIds = items.filter((item) => item.role === Role.SENIOR).map((item) => item.id);
    const usages: Record<string, number> = seniorIds.length > 0 ? await this.quota.usageForMany(seniorIds) : {};
    return items.map((item) => ({
      ...item,
      storageUsedBytes: item.role === Role.SENIOR ? (usages[item.id] ?? 0) : null,
      storageQuotaBytes: this.quota.quotaBytes,
    }));
  }

  @Put("users/:id")
  updateUser(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateAdminUserDto, @CurrentUser() actor: AuthUser) {
    return this.usersService.updateAdminProfile(id, dto, actor.id);
  }

  @Patch("users/:id/status")
  updateUserStatus(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateAdminUserStatusDto, @CurrentUser() actor: AuthUser) {
    return this.usersService.setAdminAccountActive(id, actor.id, dto.isActive);
  }

  @Patch("users/:id/role")
  updateUserRole(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateAdminUserRoleDto, @CurrentUser() actor: AuthUser) {
    return this.usersService.changeAdminManagedRole(id, actor.id, dto.role);
  }

  @Patch("users/:id/beta-access")
  @ApiOperation({ summary: "Activer ou retirer l'accès bêta individuel d'un compte" })
  updateBetaAccess(@Param("id", ParseUUIDPipe) id: string, @Body() dto: { enabled?: unknown } | undefined, @CurrentUser() actor: AuthUser) {
    if (typeof dto?.enabled !== "boolean") throw new BadRequestException("L'état de l'accès bêta est invalide.");
    return this.usersService.setBetaAccess(id, actor.id, dto.enabled);
  }

  @Patch("users/:id/subscription")
  @ApiOperation({ summary: "Attribuer un abonnement (statut + formule) à un compte" })
  updateSubscription(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: { status?: unknown; plan?: unknown } | undefined,
    @CurrentUser() actor: AuthUser,
  ) {
    if (!dto || !(SUBSCRIPTION_STATUSES as readonly unknown[]).includes(dto.status)) {
      throw new BadRequestException("Le statut d'abonnement est invalide.");
    }
    if (!isSubscriptionPlan(dto.plan) || !PAID_PLANS.includes(dto.plan)) {
      throw new BadRequestException("La formule d'abonnement est invalide (FAMILLE ou FAMILLE_PLUS).");
    }
    return this.usersService.setSubscription(id, actor.id, dto.status as SubscriptionStatus, dto.plan);
  }

  @Delete("users/:id")
  deleteUser(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.usersService.deleteAdminManagedAccount(id, actor.id);
  }

  @Get("dashboard")
  @ApiOperation({ summary: "Données de synthèse de la console admin" })
  async dashboard() {
    // L'espace admin ne reçoit que les données utiles au suivi des comptes et des SOS.
    const [users, alerts, registrations, checkins, weeklyAlerts, totals, audit] = await Promise.all([
      this.dataSource.query(`
        SELECT u.id, u."fullName" AS name, u.email, u.phone, u.role, u."isActive", u."createdAt", u."profilePhotoUpdatedAt",
          last_checkin.created_at AS "lastCheckinAt",
          COALESCE(links.names, ARRAY[]::text[]) AS "linkedUsers"
        FROM users u
        LEFT JOIN LATERAL (
          SELECT c."createdAt" AS created_at FROM checkins c
          WHERE c."seniorId" = u.id ORDER BY c."createdAt" DESC LIMIT 1
        ) last_checkin ON true
        LEFT JOIN LATERAL (
          SELECT array_agg(linked."fullName" ORDER BY linked."fullName") AS names
          FROM senior_links sl
          JOIN users linked ON linked.id = CASE WHEN u.role = 'SENIOR' THEN sl."familyId" ELSE sl."seniorId" END
          WHERE CASE WHEN u.role = 'SENIOR' THEN sl."seniorId" ELSE sl."familyId" END = u.id
        ) links ON true
        WHERE u.role IN ('SENIOR', 'FAMILY') ORDER BY u."createdAt" DESC LIMIT 12
      `),
      this.dataSource.query(`
        SELECT a.id, a.status, a.message, a."createdAt", a."resolvedAt",
          senior."fullName" AS person, resolver."fullName" AS "resolvedBy"
        FROM alerts a JOIN users senior ON senior.id = a."seniorId"
        LEFT JOIN users resolver ON resolver.id = a."resolvedById"
        ORDER BY a."createdAt" DESC LIMIT 100
      `),
      this.dataSource.query(`SELECT to_char(("createdAt" AT TIME ZONE 'Europe/Paris')::date, 'YYYY-MM-DD') AS day, count(*)::int AS count
        FROM users WHERE role IN ('SENIOR', 'FAMILY') AND "createdAt" >= now() - interval '30 days'
        GROUP BY 1 ORDER BY 1`),
      this.dataSource.query(`SELECT to_char(("createdAt" AT TIME ZONE 'Europe/Paris')::date, 'YYYY-MM-DD') AS day, count(*)::int AS count
        FROM checkins WHERE "createdAt" >= now() - interval '30 days'
        GROUP BY 1 ORDER BY 1`),
      this.dataSource.query(`SELECT count(*) FILTER (WHERE "createdAt" >= current_date)::int AS today,
          count(*)::int AS total FROM alerts WHERE "createdAt" >= now() - interval '7 days'`),
      this.dataSource.query(`SELECT count(*) FILTER (WHERE role = 'SENIOR')::int AS seniors,
          count(*) FILTER (WHERE role = 'FAMILY')::int AS family,
          count(*) FILTER (WHERE role IN ('SENIOR', 'FAMILY'))::int AS total_users,
          count(*) FILTER (WHERE role IN ('SENIOR', 'FAMILY') AND ("createdAt" AT TIME ZONE 'Europe/Paris')::date = (now() AT TIME ZONE 'Europe/Paris')::date)::int AS signups_today,
          (SELECT count(*)::int FROM checkins WHERE ("createdAt" AT TIME ZONE 'Europe/Paris')::date = (now() AT TIME ZONE 'Europe/Paris')::date) AS checkins_today
        FROM users`),
      this.audit.list(100),
    ]);
    const activityByDay = new Map<string, { day: string; users: number; checkins: number }>();
    const keyFor = (value: string | Date) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value : new Date(value).toISOString().slice(0, 10);
    const parisDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const part = (type: string) => parisDate.find((item) => item.type === type)?.value ?? "00";
    const today = new Date(`${part("year")}-${part("month")}-${part("day")}T12:00:00Z`);
    for (let offset = 29; offset >= 0; offset -= 1) {
      const date = new Date(today); date.setUTCDate(date.getUTCDate() - offset);
      const key = keyFor(date);
      activityByDay.set(key, { day: new Intl.DateTimeFormat('fr-FR', { timeZone: "UTC", day: 'numeric', month: 'short' }).format(date), users: 0, checkins: 0 });
    }
    for (const row of registrations) { const item = activityByDay.get(keyFor(row.day)); if (item) item.users = Number(row.count); }
    for (const row of checkins) { const item = activityByDay.get(keyFor(row.day)); if (item) item.checkins = Number(row.count); }
    const fmt = (date: string | Date | null) => date ? new Date(date).toISOString() : null;
    type UserRow = { id: string; name: string; email: string; phone: string | null; role: string; isActive: boolean; createdAt: string | Date; profilePhotoUpdatedAt: string | Date | null; lastCheckinAt: string | Date | null; linkedUsers: string[] | null };
    type AlertRow = { id: string; status: string; message: string | null; createdAt: string | Date; resolvedAt: string | Date | null; person: string; resolvedBy: string | null };
    const userRows = users as UserRow[];
    const alertRows = alerts as AlertRow[];
    return {
      users: userRows.map((user) => {
        const last = user.lastCheckinAt ? new Date(user.lastCheckinAt) : null;
        return { id: user.id, name: user.name, email: user.email,
          role: user.role === 'SENIOR' ? 'Senior' : 'Famille', isActive: user.isActive,
          phone: user.phone ?? null, createdAt: user.createdAt, profilePhotoUpdatedAt: user.profilePhotoUpdatedAt ?? null,
          status: !user.isActive ? 'Désactivé' : user.role === 'FAMILY' ? 'Actif' : !last || Date.now() - last.getTime() > 48 * 3600000 ? 'Sans nouvelles' : 'Actif',
          lastActivity: fmt(last ?? user.createdAt), checkin: fmt(last),
          linkedUsers: user.linkedUsers ?? [] };
      }),
      alerts: alertRows.map((alert) => ({ id: alert.id, severity: alert.status === 'ACTIVE' ? 'Urgent' : 'Serein',
        type: 'SOS', person: alert.person, date: fmt(alert.createdAt), detail: alert.message || 'Aucun détail fourni.',
        outcome: alert.resolvedAt ? `Clôturée${alert.resolvedBy ? ` par ${alert.resolvedBy}` : ''}` : 'En cours' })),
      tickets: [], audit: audit.map((event) => ({ ...event, date: event.date instanceof Date ? event.date.toISOString() : event.date })), activity: [...activityByDay.values()],
      metrics: { seniors: Number(totals[0]?.seniors ?? 0), family: Number(totals[0]?.family ?? 0), totalUsers: Number(totals[0]?.total_users ?? 0),
        signupsToday: Number(totals[0]?.signups_today ?? 0), checkinsToday: Number(totals[0]?.checkins_today ?? 0),
        alertsToday: Number(weeklyAlerts[0]?.today ?? 0), alertsWeek: Number(weeklyAlerts[0]?.total ?? 0) },
    };
  }

  @Get("audit")
  @ApiOperation({ summary: "Rechercher les événements d’audit par utilisateur ou action" })
  searchAudit(@Query("search") search = "", @Query("page") pageValue = "1", @Query("limit") limitValue = "100") {
    const page = Math.max(1, Number.parseInt(pageValue, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(limitValue, 10) || 100));
    return this.audit.search(search, page, limit);
  }

  @Get("health")
  @ApiOperation({ summary: "État de disponibilité de l'API et de PostgreSQL" })
  async health() {
    return this.systemHealth.snapshot();
  }
}
