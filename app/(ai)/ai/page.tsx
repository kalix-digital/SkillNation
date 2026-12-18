import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AiWorkspace } from '@/components/ai/ai-workspace';
import { getPageActor } from '@/lib/auth/page-actor';
import { aiEnabled } from '@/lib/settings';
import {
  getMyAiUsage,
  listAiConversations,
  listAiPublicPresets,
  type AiPublicPreset,
} from '@/modules/ai';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'SkillNation AI',
  description:
    'SkillNation AI gives signed-in learners one assistant platform for learning, writing, work and study, using prepaid AI credits.',
};

const PUBLIC_ASSISTANTS: { name: string; purpose: string }[] = [
  { name: 'AI Assistant', purpose: 'General questions, explanations and drafting.' },
  { name: 'Writing Assistant', purpose: 'Drafts, edits and professional documents that keep your voice.' },
  { name: 'Study Assistant', purpose: 'Topic explanations, study plans and practice questions.' },
  { name: 'Mathematics Assistant', purpose: 'Step-by-step mathematics with assumptions stated.' },
  { name: 'Business Assistant', purpose: 'Planning, marketing and operations drafts, not legal or tax advice.' },
  { name: 'CV Assistant', purpose: 'CV and cover-letter text without invented qualifications.' },
  { name: 'Presentation Assistant', purpose: 'Outlines and slide text for your own deck.' },
  { name: 'Document Assistant', purpose: 'Summaries and analysis of documents you provide.' },
  { name: 'Coding Assistant', purpose: 'Code and error explanations; refuses malware and attacks.' },
  { name: 'Research Assistant', purpose: 'Structure and summaries from sources you supply.' },
  { name: 'Translation Assistant', purpose: 'Translation with the target language named.' },
  { name: 'Image Assistant', purpose: 'Text-to-image within the content policy, labelled as AI-generated.' },
  { name: 'Design routing', purpose: 'Recognises design briefs and points to the Design Studio.' },
];

function PublicAiPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">SkillNation AI</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-5xl">
        One AI platform for learning, writing and work.
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-secondary">
        SkillNation AI is a shared assistant platform for signed-in learners. Every assistant uses
        the same safety rules and the same prepaid AI credits. Credits are usage credits only: they
        are not money, cannot be transferred and cannot be withdrawn as cash.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/login?next=/ai"
          className="inline-flex items-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white"
        >
          Sign in to open the Assistant
        </Link>
        <Link
          href="/register"
          className="inline-flex items-center rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
        >
          Create an account
        </Link>
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Accounts must be 13 or older. An account holder under 18 needs guardian consent on record
        and is limited to text assistants.
      </p>

      <h2 className="mt-10 text-xl font-bold text-ink-primary">Assistants</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PUBLIC_ASSISTANTS.map((assistant) => (
          <div key={assistant.name} className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4">
            <h3 className="text-sm font-bold text-ink-primary">{assistant.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{assistant.purpose}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-surface-raised/60 p-5 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-bold text-ink-primary">How it works</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Chat is available to signed-in, email-verified accounts while AI is switched on.</li>
          <li>Each answer is labelled “AI-generated. Check important facts.” and can be reported.</li>
          <li>Prompt and response bodies are never written to logs, and conversations stay private to their owner.</li>
          <li>A global kill switch and per-assistant switches stop provider calls when turned off.</li>
        </ul>
      </div>
    </div>
  );
}

function VerifyNotice() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">SkillNation AI</h1>
      <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
        Verify your email address before using AI. Open the link in your verification email, then
        return to this page.
      </p>
    </div>
  );
}

export default async function AiPage() {
  if (!(await aiEnabled())) notFound();
  const actor = await getPageActor();
  if (!actor) return <PublicAiPage />;
  if (!actor.emailVerified) return <VerifyNotice />;

  const [presets, conversationsResult, usage] = await Promise.all([
    listAiPublicPresets(),
    listAiConversations(actor.id, { limit: 20 }),
    getMyAiUsage(actor.id),
  ]);
  const conversations = conversationsResult.ok ? conversationsResult.value.items : [];
  const safePresets: AiPublicPreset[] = presets;

  return (
    <AiWorkspace
      key="new"
      presets={safePresets}
      conversations={conversations}
      usage={usage}
      conversation={null}
    />
  );
}
