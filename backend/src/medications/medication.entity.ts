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
