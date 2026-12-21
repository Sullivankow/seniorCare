import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

/** Planning de prises stable, indépendant des tâches ponctuelles du planning quotidien. */
@Entity("medications")
@Index("IDX_medications_senior_name", ["seniorId", "name"])
export class Medication {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") seniorId: string;
  @Column("uuid") createdBy: string;
  @Column({ type: "varchar", length: 120 }) name: string;
  @Column({ type: "varchar", length: 80 }) dosage: string;
  @Column({ type: "jsonb" }) times: string[];
  @Column({ type: "varchar", length: 500, nullable: true }) instructions: string | null;
  @CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
}

/** Confirmation idempotente d'une prise planifiée sur un jour local. */
@Entity("medication_intakes")
@Index("UQ_medication_intakes_dose", ["medicationId", "scheduledDate", "scheduledTime"], { unique: true })
export class MedicationIntake {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") seniorId: string;
  @Column("uuid") medicationId: string;
  @Column({ type: "date" }) scheduledDate: string;
  @Column({ type: "varchar", length: 5 }) scheduledTime: string;
  @CreateDateColumn({ type: "timestamptz" }) takenAt: Date;
}
