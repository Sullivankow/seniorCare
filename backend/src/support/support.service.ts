import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Role } from "../common/role.enum";
import type { AuthUser } from "../common/current-user.decorator";
import { User } from "../users/user.entity";
import { CreateTicketDto } from "./dto/create-ticket.dto";
import { ReplyTicketDto, UpdateTicketStatusDto } from "./dto/reply-ticket.dto";
import { SupportTicket, TicketMessage } from "./support-ticket.entity";
import { AuditService } from "../audit/audit.service";

/** Les messages vivent dans un jsonb : ce plafond borne sa croissance par ticket. */
const MAX_TICKET_MESSAGES = 200;

@Injectable()
export class SupportService {
  constructor(
    @InjectRepository(SupportTicket) private readonly tickets: Repository<SupportTicket>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly audit: AuditService,
  ) {}

  async create(user: AuthUser, dto: CreateTicketDto) {
    const account = await this.users.findOneBy({ id: user.id });
    if (!account) throw new NotFoundException("Compte introuvable.");
    // Quota de 5 créations par compte et par heure : appliqué par @RateLimit sur le contrôleur.
    const ticket = this.tickets.create({
      creatorId: user.id, subject: dto.subject.trim(), category: dto.category,
      priority: dto.priority, status: "OPEN",
      messages: [this.message(user, account.fullName, dto.message.trim())],
    });
    return this.withCreator(await this.tickets.save(ticket));
  }

  async listMine(user: AuthUser) {
    return this.tickets.find({ where: { creatorId: user.id }, order: { updatedAt: "DESC" } });
  }

  async replyMine(user: AuthUser, id: string, body: string) {
    const ticket = await this.findMine(user, id);
    if (ticket.status === "RESOLVED") throw new ForbiddenException("Ce ticket est résolu. Créez une nouvelle demande si besoin.");
    if (ticket.messages.length >= MAX_TICKET_MESSAGES) throw new BadRequestException("Ce ticket a atteint le nombre maximal de messages.");
    const account = await this.users.findOneBy({ id: user.id });
    if (!account) throw new NotFoundException("Compte introuvable.");
    ticket.messages = [...ticket.messages, this.message(user, account.fullName, body.trim())];
    ticket.status = "IN_PROGRESS";
    return this.tickets.save(ticket);
  }

  async findMine(user: AuthUser, id: string) {
    const ticket = await this.requireTicket(id);
    if (ticket.creatorId !== user.id) throw new ForbiddenException("Ce ticket ne vous appartient pas.");
    return ticket;
  }

  async listAdmin(status?: string) {
    const validStatuses = ["OPEN", "IN_PROGRESS", "WAITING_USER", "RESOLVED"];
    if (status && status !== "ALL" && !validStatuses.includes(status)) {
      throw new BadRequestException("Statut de ticket invalide.");
    }
    // 200 derniers : la console filtre côté client ; passer à une pagination
    // serveur (page/limit) si le volume de tickets l'exige.
    const where = status && status !== "ALL" ? { status: status as SupportTicket["status"] } : {};
    const rows = await this.tickets.find({ where, order: { updatedAt: "DESC" }, take: 200 });
    const users = await this.users.find({ where: { id: In(rows.map((ticket) => ticket.creatorId)) }, select: ["id", "fullName", "email", "role"] });
    const byId = new Map(users.map((user) => [user.id, user]));
    return rows.map((ticket) => {
      const user = byId.get(ticket.creatorId);
      return { ...ticket, creator: user ? { id: user.id, name: user.fullName, email: user.email, role: user.role } : null };
    });
  }

  async findAdmin(id: string) { return this.withCreator(await this.requireTicket(id)); }

  async reply(id: string, admin: AuthUser, dto: ReplyTicketDto) {
    const ticket = await this.requireTicket(id);
    if (ticket.messages.length >= MAX_TICKET_MESSAGES) throw new BadRequestException("Ce ticket a atteint le nombre maximal de messages.");
    const account = await this.users.findOneBy({ id: admin.id });
    if (!account) throw new NotFoundException("Compte introuvable.");
    ticket.messages = [...ticket.messages, this.message(admin, account.fullName, dto.body.trim())];
    if (ticket.status === "OPEN" || ticket.status === "WAITING_USER") ticket.status = "IN_PROGRESS";
    const saved = await this.tickets.save(ticket);
    await this.audit.record({ actorId: admin.id, action: "TICKET_REPLIED", category: "Support", description: `Réponse envoyée au ticket « ${ticket.subject} ».`, targetType: "ticket", targetId: id });
    return this.withCreator(saved);
  }

  async updateStatus(id: string, dto: UpdateTicketStatusDto, admin: AuthUser) {
    const ticket = await this.requireTicket(id);
    const previousStatus = ticket.status;
    ticket.status = dto.status;
    const saved = await this.tickets.save(ticket);
    if (previousStatus !== dto.status) await this.audit.record({ actorId: admin.id,
      action: dto.status === "RESOLVED" ? "TICKET_CLOSED" : "TICKET_STATUS_CHANGED", category: "Support",
      description: `${dto.status === "RESOLVED" ? "Clôture" : "Changement de statut"} du ticket « ${ticket.subject} ».`,
      targetType: "ticket", targetId: id, details: { before: previousStatus, after: dto.status } });
    return this.withCreator(saved);
  }

  private async requireTicket(id: string) {
    const ticket = await this.tickets.findOneBy({ id });
    if (!ticket) throw new NotFoundException("Ticket introuvable.");
    return ticket;
  }

  private async withCreator(ticket: SupportTicket) {
    const user = await this.users.findOne({ where: { id: ticket.creatorId }, select: ["id", "fullName", "email", "role"] });
    return { ...ticket, creator: user ? { id: user.id, name: user.fullName, email: user.email, role: user.role } : null };
  }

  private message(user: AuthUser, name: string, body: string): TicketMessage {
    return { authorId: user.id, authorName: name, authorRole: user.role as Role, body, createdAt: new Date().toISOString() };
  }
}
