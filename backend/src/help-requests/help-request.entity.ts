import { CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Column, UpdateDateColumn } from "typeorm";

export enum HelpRequestCategory {
  GROCERIES = "GROCERIES",
  TRANSPORT = "TRANSPORT",
  HOUSEKEEPING = "HOUSEKEEPING",
  PHARMACY = "PHARMACY",
  APPOINTMENT = "APPOINTMENT",
  COMPANIONSHIP = "COMPANIONSHIP",
  OTHER = "OTHER",
}
export enum HelpRequestStatus { PENDING = "PENDING", ACCEPTED = "ACCEPTED", DECLINED = "DECLINED" }

@Entity("help_requests")
@Index("IDX_help_requests_family_status", ["familyId", "status", "createdAt"])
export class HelpRequest {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") seniorId: string;
  @Column("uuid") familyId: string;
  @Column({ type: "enum", enum: HelpRequestCategory }) category: HelpRequestCategory;
  @Column({ type: "varchar", length: 300, nullable: true }) message: string | null;
  @Column({ type: "enum", enum: HelpRequestStatus, default: HelpRequestStatus.PENDING }) status: HelpRequestStatus;
  @Column("uuid", { nullable: true }) dailyItemId: string | null;
  @Column({ type: "timestamptz", nullable: true }) scheduledAt: Date | null;
  @CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
  @UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
