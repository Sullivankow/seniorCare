import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

/** Coordonnées partagées des professionnels qui suivent un senior. */
@Entity("specialists")
@Index("IDX_specialists_senior_name", ["seniorId", "fullName"])
export class Specialist {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") seniorId: string;
  @Column("uuid") createdBy: string;
  @Column({ type: "varchar", length: 120 }) fullName: string;
  @Column({ type: "varchar", length: 120 }) specialty: string;
  @Column({ type: "varchar", length: 30, nullable: true }) phone: string | null;
  @Column({ type: "varchar", length: 254, nullable: true }) email: string | null;
  @Column({ type: "varchar", length: 240, nullable: true }) address: string | null;
  @Column({ type: "varchar", length: 120, nullable: true }) clinicName: string | null;
  @Column({ type: "varchar", length: 500, nullable: true }) notes: string | null;
  @CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
  @UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
