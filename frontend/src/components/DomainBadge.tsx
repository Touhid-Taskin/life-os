import { LIFE_DOMAIN_META, type LifeDomain } from "@/types/api";

export function DomainBadge({ domain }: { domain: LifeDomain }) {
  const meta = LIFE_DOMAIN_META[domain] ?? LIFE_DOMAIN_META.productivity;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}
