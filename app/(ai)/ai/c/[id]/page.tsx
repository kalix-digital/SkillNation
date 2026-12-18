import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AiWorkspace } from '@/components/ai/ai-workspace';
import { getPageActor } from '@/lib/auth/page-actor';
import { aiEnabled } from '@/lib/settings';
import {
  getAiConversation,
  getMyAiUsage,
  listAiConversations,
  listAiPublicPresets,
} from '@/modules/ai';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'AI conversation',
};

/**
 * `/ai/c/[id]` (SN-UIS-001 §3.10, SN-FS-AI-001 §6, SN-API-153). Own conversation with messages and
 * run status. Another account's conversation, a deleted one or an unknown id answers 404.
 */
export default async function AiConversationPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await aiEnabled())) notFound();
  const { id } = await params;
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(`/ai/c/${id}`)}`);
  if (!actor.emailVerified) {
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

  const [conversation, presets, conversationsResult, usage] = await Promise.all([
    getAiConversation(actor.id, id),
    listAiPublicPresets(),
    listAiConversations(actor.id, { limit: 20 }),
    getMyAiUsage(actor.id),
  ]);
  if (!conversation.ok) notFound();
  const conversations = conversationsResult.ok ? conversationsResult.value.items : [];

  return (
    <AiWorkspace
      key={conversation.value.id}
      presets={presets}
      conversations={conversations}
      usage={usage}
      conversation={conversation.value}
    />
  );
}
