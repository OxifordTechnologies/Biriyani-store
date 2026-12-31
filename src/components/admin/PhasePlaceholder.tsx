import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";

export function PhasePlaceholder({
  title,
  phase,
  description,
  features,
}: {
  title: string;
  phase: number;
  description: string;
  features: string[];
}) {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold">
          <Layers className="h-3.5 w-3.5" /> Scheduled for Phase {phase}
        </span>
        <h1 className="mt-3 font-serif text-3xl font-bold text-ivory">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>
      </div>

      <div className="glass-card max-w-2xl rounded-2xl p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold">
          Database Schema Ready
        </p>
        <p className="mt-1 text-xs text-muted">
          The MySQL tables for this module are already included in Phase 2 migrations.
          The interactive workspace will be delivered in Phase {phase}:
        </p>
        <ul className="mt-4 grid gap-2 text-sm text-ivory sm:grid-cols-2">
          {features.map((f) => (
            <li key={f} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
        <Link
          href="/admin"
          className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-gold hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Overview
        </Link>
      </div>
    </div>
  );
}
