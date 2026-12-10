import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

/** Fiche santé facultative, une par senior et partagée avec ses proches autorisés. */
@Entity("health_profiles")
export class HealthProfile {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid", { unique: true }) seniorId: string;
  @Column("uuid") updatedBy: string;
  @Column({ type: "date", nullable: true }) birthDate: string | null;
  @Column({ type: "smallint", nullable: true }) heightCm: number | null;
  @Column({ type: "double precision", nullable: true }) weightKg: number | null;
  @Column({ type: "varchar", length: 5, nullable: true }) bloodType: string | null;
  @Column({ type: "varchar", length: 1000, nullable: true }) allergies: string | null;
  @Column({ type: "varchar", length: 1500, nullable: true }) conditions: string | null;
  @Column({ type: "varchar", length: 1000, nullable: true }) medicalNotes: string | null;
  @Column({ type: "varchar", length: 500, nullable: true }) mobilityNeeds: string | null;
  @Column({ type: "varchar", length: 500, nullable: true }) communicationNeeds: string | null;
  @Column({ type: "varchar", length: 1000, nullable: true }) emergencyInstructions: string | null;
  @Column({ type: "varchar", length: 120, nullable: true }) emergencyContactName: string | null;
  @Column({ type: "varchar", length: 30, nullable: true }) emergencyContactPhone: string | null;
  @Column({ type: "varchar", length: 120, nullable: true }) insuranceProvider: string | null;
  @Column({ type: "varchar", length: 80, nullable: true }) insuranceNumber: string | null;
  @UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
