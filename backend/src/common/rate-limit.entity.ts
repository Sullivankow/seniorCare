import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity("rate_limit_buckets")
export class RateLimitBucket {
  @PrimaryColumn({ type: "varchar", length: 64 })
  bucketKey: string;

  @Column({ type: "timestamptz" })
  windowStartedAt: Date;

  @Column({ type: "integer" })
  hits: number;
}
