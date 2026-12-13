import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from "typeorm";

/** Métadonnées d'une ordonnance ; le contenu reste dans le stockage média privé. */
@Entity("prescriptions")
@Index("IDX_prescriptions_senior_created_at", ["seniorId", "createdAt"])
export class Prescription {
  @PrimaryColumn("uuid") id: string;
  @Column("uuid") seniorId: string;
  @Column("uuid") uploadedByFamilyId: string;
  @Column({ type: "varchar", length: 180 }) title: string;
  @Column({ type: "varchar", length: 255, unique: true }) storageKey: string;
  @Column({ type: "varchar", length: 50 }) mimeType: string;
  @Column("int") fileSizeBytes: number;
  /** Date de renouvellement prévue, si la famille la connaît. */
  @Column({ type: "date", nullable: true }) renewalDate: string | null;
  @CreateDateColumn() createdAt: Date;
}
