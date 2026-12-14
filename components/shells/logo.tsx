import { BrandMark } from "@/components/marketing/brand";

/**
 * The learner sidebar mark (P8-40, 15 December 2026).
 *
 * The student pages use the same logo and name as the public pages: the
 * gradient "S" mark and the SkillNation wordmark from
 * `components/marketing/brand.tsx`. Only one instance is on the page at a
 * time (the full sidebar or the icon rail), so the shared gradient id in
 * `BrandMark` resolves. The compact form keeps the name for screen readers
 * only, because the 64px rail has no room for the wordmark.
 */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark />
      <span
        className={
          compact
            ? "sr-only"
            : "text-xl font-extrabold tracking-tight text-ink-primary"
        }
      >
        Skill<span className="text-[#FF8A1E]">Nation</span>
      </span>
    </span>
  );
}
