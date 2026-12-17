import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { User } from "../users/user.entity";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "WAITING_USER" | "RESOLVED";
export type TicketPriority = "NORMAL" | "PRIORITY";
export type TicketCategory = "BUG" | "ACCOUNT" | "QUESTION" | "OTHER";

export interface TicketMessage {
  authorId: string;
  authorName: string;
  authorRole: "ADMIN" | "SENIOR" | "FAMILY";
  body: string;
  createdAt: string;
}

@Entity("support_tickets")
export class SupportTicket {
  @PrimaryGeneratedColumn("uuid") id: string;

  @Index()
  @Column("uuid") creatorId: string;
  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "creatorId" }) account: User;

  @Column({ type: "varchar", length: 120 }) subject: string;
  @Column({ type: "varchar", length: 20 }) category: TicketCategory;
  @Column({ type: "varchar", length: 16, default: "NORMAL" }) priority: TicketPriority;
  @Index()
  @Column({ type: "varchar", length: 20, default: "OPEN" }) status: TicketStatus;
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" }) messages: TicketMessage[];
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
