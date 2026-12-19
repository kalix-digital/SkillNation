import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Design Studio',
  description:
    'SkillNation Design Studio will make editable designs with real text, such as flyers, posters, logos and social images. It opens in Release 7.',
};

/**
 * Honest wait page for the Design Studio route (SN-FS-AI-001 §4.3, F12; SN-TEST-272).
 *
 * Design routing in R6 points here so a design brief never returns a fake editable design.
 * The Studio shell and its tools are built in P16 (R7); this page promises nothing that is not
 * live and shows no fake upload, canvas or generate control.
 */
export default function StudioWaitPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">SkillNation Design Studio</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
        Editable designs with real text are on the way.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-ink-secondary">
        Design Studio is not open yet. It arrives in Release 7. When it opens, you will be able to
        describe a flyer, poster, logo, social image or presentation, and get an editable design
        whose text stays real text you can change.
      </p>
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/60 p-5">
        <h2 className="text-base font-bold text-ink-primary">What it will do</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-secondary">
          <li>Turn a written brief into an editable design with layers and real text.</li>
          <li>Keep chosen parts of a design protected while you edit the rest.</li>
          <li>Export your design as PNG, JPG or PDF.</li>
          <li>Label AI-generated visuals clearly.</li>
        </ul>
      </div>
      <p className="mt-6 text-sm leading-relaxed text-ink-secondary">
        Design briefs sent to SkillNation AI are routed here and are not answered with a plain text
        imitation of a design. In the meantime, you can{' '}
        <Link href="/ai" className="font-semibold text-violet-accent hover:underline">
          return to SkillNation AI
        </Link>{' '}
        for learning, writing and study help.
      </p>
    </div>
  );
}
