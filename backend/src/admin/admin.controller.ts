import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RolesGuard } from "../common/roles.guard";
import { Roles } from "../common/roles.decorator";
import { Role } from "../common/role.enum";

/** Endpoints de la console, isolés derrière le rôle ADMIN. */
@ApiTags("Administration")
@ApiBearerAuth()
@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly dataSource: DataSource) {}

  @Get("dashboard")
  @ApiOperation({ summary: "Données de synthèse de la console admin" })
  async dashboard() {
    // L'espace admin ne reçoit que les données utiles au suivi des comptes et des SOS.
    const [users, alerts, registrations, checkins, weeklyAlerts, totals] = await Promise.all([
      this.dataSource.query(`
        SELECT u.id, u."fullName" AS name, u.email, u.role, u."createdAt",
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
        WHERE u.role IN ('SENIOR', 'FAMILY') ORDER BY u."createdAt" DESC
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
          count(*) FILTER (WHERE role IN ('SENIOR', 'FAMILY') AND ("createdAt" AT TIME ZONE 'Europe/Paris')::date = (now() AT TIME ZONE 'Europe/Paris')::date)::int AS signups_today,
          (SELECT count(*)::int FROM checkins WHERE ("createdAt" AT TIME ZONE 'Europe/Paris')::date = (now() AT TIME ZONE 'Europe/Paris')::date) AS checkins_today
        FROM users`),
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
    type UserRow = { id: string; name: string; email: string; role: string; createdAt: string | Date; lastCheckinAt: string | Date | null; linkedUsers: string[] | null };
    type AlertRow = { id: string; status: string; message: string | null; createdAt: string | Date; resolvedAt: string | Date | null; person: string; resolvedBy: string | null };
    const userRows = users as UserRow[];
    const alertRows = alerts as AlertRow[];
    return {
      users: userRows.map((user) => {
        const last = user.lastCheckinAt ? new Date(user.lastCheckinAt) : null;
        return { id: user.id, name: user.name, email: user.email,
          role: user.role === 'SENIOR' ? 'Senior' : 'Famille',
          status: user.role === 'FAMILY' ? 'Actif' : !last || Date.now() - last.getTime() > 48 * 3600000 ? 'Sans nouvelles' : 'Actif',
          city: 'Non renseignée', lastActivity: fmt(last ?? user.createdAt), checkin: fmt(last),
          appVersion: 'Non renseignée', linkedUsers: user.linkedUsers ?? [] };
      }),
      alerts: alertRows.map((alert) => ({ id: alert.id, severity: alert.status === 'ACTIVE' ? 'Urgent' : 'Serein',
        type: 'SOS', person: alert.person, date: fmt(alert.createdAt), detail: alert.message || 'Aucun détail fourni.',
        outcome: alert.resolvedAt ? `Clôturée${alert.resolvedBy ? ` par ${alert.resolvedBy}` : ''}` : 'En cours' })),
      tickets: [], audit: [], activity: [...activityByDay.values()],
      metrics: { seniors: Number(totals[0]?.seniors ?? 0), family: Number(totals[0]?.family ?? 0),
        signupsToday: Number(totals[0]?.signups_today ?? 0), checkinsToday: Number(totals[0]?.checkins_today ?? 0),
        alertsToday: Number(weeklyAlerts[0]?.today ?? 0), alertsWeek: Number(weeklyAlerts[0]?.total ?? 0) },
    };
  }

  @Get("health")
  @ApiOperation({ summary: "État de disponibilité de l'API et de PostgreSQL" })
  async health() {
    await this.dataSource.query("SELECT 1");
    return { backend: "En ligne", database: "Opérationnelle", push: "Non configuré" };
  }
}
