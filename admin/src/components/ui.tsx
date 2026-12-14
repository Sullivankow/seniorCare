import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export function PageTitle({ eyebrow, title, description, action }: Readonly<{ eyebrow: string; title: string; description: string; action?: ReactNode }>) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-ink">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ children, tone = "neutral" }: Readonly<{ children: ReactNode; tone?: "good" | "warning" | "danger" | "neutral" | "rose" }>) {
  return <span className={`status-badge status-${tone}`}><span className="status-dot" />{children}</span>;
}

export function MetricCard({ label, value, note, trend, icon, tone }: Readonly<{ label: string; value: string; note: string; trend?: "up" | "down"; icon: ReactNode; tone: string }>) {
  const Trend = trend === "down" ? ArrowDownRight : ArrowUpRight;
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}>{icon}</div>
      <p className="mt-4 text-sm font-medium text-muted">{label}</p>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <strong className="text-[30px] font-semibold tracking-[-0.04em] text-ink">{value}</strong>
        {trend && <span className="flex items-center text-xs font-semibold text-green"><Trend size={15} /> 12 %</span>}
      </div>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </article>
  );
}

export function Initials({ name, className = "" }: Readonly<{ name: string; className?: string }>) {
  const initials = name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return <span className={`initials ${className}`} aria-hidden="true">{initials}</span>;
}

export function EmptyState({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="px-5 py-14 text-center text-sm text-muted">{children}</div>;
}