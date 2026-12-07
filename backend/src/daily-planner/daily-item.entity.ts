import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from "typeorm";

export enum DailyItemType {
  TASK = "TASK",
  APPOINTMENT = "APPOINTMENT",
}

@Entity("daily_items")
@Index("IDX_daily_items_senior_scheduled_at", ["seniorId", "scheduledAt"])
export class DailyItem {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column("uuid")
  seniorId: string;

  @Column("uuid")
  createdBy: string;

  @Column({ type: "enum", enum: DailyItemType })
  type: DailyItemType;

  @Column({ type: "varchar", length: 120 })
  title: string;

  @Column({ type: "varchar", length: 500, nullable: true })
  description: string | null;

  @Column({ type: "timestamptz" })
  scheduledAt: Date;

  @Column({ type: "boolean", default: false })
  completed: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;
}
