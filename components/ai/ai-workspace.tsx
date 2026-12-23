'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { formatCreditTime } from '@/lib/ai/credit-time';
import { AI_OUTPUT_LABEL } from '@/modules/ai/application/safety';
import type {
  AiConversationDetail,
  AiConversationRun,
  AiConversationSummary,
  AiPublicPreset,
  AiUsageSummary,
} from '@/modules/ai/domain/ai';

/**
 * AI Assistant workspace (SN-UIS-001 §3.10, SN-FS-AI-001 §6, SN-API-150…159).
 *
 * One component serves `/ai` (new chat) and `/ai/c/[id]` (existing conversation). It shows the
 * left rail with New chat and the caller's conversations, the preset picker, the message bubbles
 * with the AI-generated label, feedback and report controls, the composer with Send and Stop, and
 * the credit balance and daily quota. Streaming reads the server-sent events from SN-API-156.
 * Text is rendered as text (never raw HTML); fenced code blocks get a copy control.
 */

type LocalMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  runId: string | null;
  isFlagged?: boolean;
};

type UiError = { code: string; message: string; packages?: boolean };

type StreamMeta = { runId: string; preset: string; creditHold: number; balanceAfterHold: number; modelRole: string };

const REPORT_CATEGORIES = [
  { value: 'harmful', label: 'Harmful or unsafe content' },
  { value: 'inaccurate', label: 'Inaccurate or misleading' },
  { value: 'abuse', label: 'Abusive or hateful' },
  { value: 'privacy', label: 'Reveals private information' },
  { value: 'other', label: 'Something else' },
];

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-NG').format(Math.max(0, Math.trunc(value)));
}

async function parseFailure(response: Response): Promise<UiError> {
  try {
    const body = (await response.json()) as { error?: { code?: string; message?: string; fields?: Record<string, string> } };
    return {
      code: body.error?.code ?? 'error',
      message: body.error?.message ?? 'The request could not be completed.',
      packages: Boolean(body.error?.fields?.packages),
    };
  } catch {
    return { code: 'error', message: 'The request could not be completed.' };
  }
}

async function readSse(
  response: Response,
  onEvent: (event: string, data: Record<string, unknown>) => void,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      let event = 'message';
      const dataLines: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
      }
      if (dataLines.length > 0) {
        try {
          onEvent(event, JSON.parse(dataLines.join('\n')) as Record<string, unknown>);
        } catch {
          /* ignore a malformed event line */
        }
      }
      boundary = buffer.indexOf('\n\n');
    }
  }
}

function CodeBlock({ raw }: { raw: string }) {
  const trimmed = raw.replace(/^[a-zA-Z0-9+#-]*\n/, '');
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0B0B14]">
      <button
        type="button"
        onClick={() => void copy()}
        className="absolute right-2 top-2 rounded-md border border-white/15 px-2 py-0.5 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary"
      >
        {copied ? 'Copied' : 'Copy code'}
      </button>
      <pre className="overflow-x-auto p-3 pr-20 text-xs leading-relaxed text-ink-primary">
        <code>{trimmed}</code>
      </pre>
    </div>
  );
}

function MessageBody({ content }: { content: string }) {
  const parts = content.split('```');
  return (
    <div className="space-y-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <CodeBlock key={index} raw={part} />
        ) : part.trim() ? (
          <p key={index}>{part}</p>
        ) : null,
      )}
    </div>
  );
}

function AssistantMeta({
  run,
  onFeedback,
  onReport,
}: {
  run: AiConversationRun | undefined;
  onFeedback: (rating: 'up' | 'down') => void;
  onReport: () => void;
}) {
  const rating = run?.feedback?.rating ?? null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2 text-[11px] text-ink-muted">
      <span>{AI_OUTPUT_LABEL}</span>
      {run?.creditsCharged !== null && run?.creditsCharged !== undefined && (
        <span className="rounded-full border border-white/10 px-2 py-0.5 text-ink-secondary">
          {formatNumber(run.creditsCharged)} credits ({formatCreditTime(run.creditsCharged)}) used
        </span>
      )}
      {run && (
      <span className="ml-auto flex items-center gap-1">
        <button
          type="button"
          aria-label="Good answer"
          aria-pressed={rating === 'up'}
          onClick={() => onFeedback('up')}
          className={`rounded-full border px-2 py-0.5 ${
            rating === 'up'
              ? 'border-emerald-400/60 text-emerald-300'
              : 'border-white/10 text-ink-secondary hover:text-ink-primary'
          }`}
        >
          Helpful
        </button>
        <button
          type="button"
          aria-label="Bad answer"
          aria-pressed={rating === 'down'}
          onClick={() => onFeedback('down')}
          className={`rounded-full border px-2 py-0.5 ${
            rating === 'down'
              ? 'border-rose-400/60 text-rose-300'
              : 'border-white/10 text-ink-secondary hover:text-ink-primary'
          }`}
        >
          Not helpful
        </button>
        <button
          type="button"
          onClick={onReport}
          className="rounded-full border border-white/10 px-2 py-0.5 text-ink-secondary hover:text-ink-primary"
        >
          Report
        </button>
      </span>
      )}
    </div>
  );
}

export function AiWorkspace({
  presets,
  conversations,
  usage,
  conversation,
}: {
  presets: AiPublicPreset[];
  conversations: AiConversationSummary[];
  usage: AiUsageSummary;
  conversation: AiConversationDetail | null;
}) {
  const router = useRouter();
  const isExisting = conversation !== null;
  const [presetKey, setPresetKey] = useState(
    conversation?.presetKey ?? presets[0]?.key ?? '',
  );
  const [title, setTitle] = useState(conversation?.title ?? '');
  const [messages, setMessages] = useState<LocalMessage[]>(
    (conversation?.messages ?? []).map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      runId: message.runId,
      isFlagged: message.isFlagged,
    })),
  );
  const [runs, setRuns] = useState<AiConversationRun[]>(conversation?.runs ?? []);
  const [balance, setBalance] = useState(usage.balance);
  const [dailyUsed, setDailyUsed] = useState(usage.dailyCreditsUsed);
  const [dailyRuns, setDailyRuns] = useState(usage.dailyRuns);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [meta, setMeta] = useState<StreamMeta | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [error, setError] = useState<UiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title);
  const [reportRunId, setReportRunId] = useState<string | null>(null);
  const [routedLink, setRoutedLink] = useState<{ href: string; label: string } | null>(null);
  const [reportCategory, setReportCategory] = useState('harmful');
  const [reportNote, setReportNote] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const activeRunRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const activePreset = presets.find((preset) => preset.key === presetKey) ?? null;
  const conversationPreset = isExisting
    ? presets.find((preset) => preset.key === conversation.presetKey) ?? null
    : null;
  const noPresets = presets.length === 0;
  const noCredits = balance <= 0 && !sending;
  const composerDisabled = sending || noPresets || noCredits || (!isExisting && !presetKey);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, streamingText]);

  function upsertRun(runId: string, update: Partial<AiConversationRun>) {
    setRuns((current) => {
      const existing = current.find((item) => item.id === runId);
      if (existing) {
        return current.map((item) => (item.id === runId ? { ...item, ...update } : item));
      }
      return [
        {
          id: runId,
          status: update.status ?? 'completed',
          errorCode: null,
          creditHold: null,
          creditsCharged: null,
          startedAt: new Date().toISOString(),
          completedAt: null,
          feedback: null,
          ...update,
        },
        ...current,
      ];
    });
  }

  async function streamMessage(convId: string, content: string, isNew: boolean) {
    setSending(true);
    setError(null);
    setNotice(null);
    setRoutedLink(null);
    setMeta(null);
    setStreamingText('');
    const controller = new AbortController();
    abortRef.current = controller;
    activeRunRef.current = null;
    const localUser: LocalMessage = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      content,
      runId: null,
    };
    setMessages((current) => [...current, localUser]);
    let assistantText = '';
    let finished = false;
    try {
      const response = await fetch(`/api/v1/ai/conversations/${convId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, clientMessageId: crypto.randomUUID() }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const failure = await parseFailure(response);
        setError(failure);
        setMessages((current) => current.filter((message) => message.id !== localUser.id));
        setDraft(content);
        return;
      }
      await readSse(response, (event, data) => {
        if (event === 'meta') {
          const next: StreamMeta = {
            runId: String(data.runId ?? ''),
            preset: String(data.preset ?? ''),
            creditHold: Number(data.creditHold ?? 0),
            balanceAfterHold: Number(data.balanceAfterHold ?? 0),
            modelRole: String(data.modelRole ?? ''),
          };
          setMeta(next);
          activeRunRef.current = next.runId;
          setBalance(next.balanceAfterHold);
        } else if (event === 'delta') {
          const text = String(data.text ?? '');
          assistantText += text;
          setStreamingText(assistantText);
        } else if (event === 'done') {
          const runId = data.runId === null ? null : String(data.runId ?? activeRunRef.current ?? '');
          const charged = Number(data.creditsCharged ?? 0);
          const nextBalance = Number(data.balance ?? 0);
          const notes = Array.isArray(data.notes) ? (data.notes as string[]) : [];
          const route =
            data.route && typeof data.route === 'object'
              ? (data.route as { target?: unknown; label?: unknown })
              : null;
          const finalText = assistantText || String(data.text ?? '');
          setMessages((current) => [
            ...current,
            { id: `local-assistant-${runId ?? 'route'}`, role: 'assistant', content: finalText, runId },
          ]);
          setStreamingText('');
          setMeta(null);
          setBalance(nextBalance);
          if (route && typeof route.target === 'string') {
            setRoutedLink({
              href: route.target,
              label: typeof route.label === 'string' ? route.label : 'Open Design Studio',
            });
          } else if (runId) {
            setDailyUsed((value) => value + charged);
            setDailyRuns((value) => value + 1);
            upsertRun(runId, { status: 'completed', creditsCharged: charged });
          }
          if (notes.length > 0) setNotice(notes.join(' '));
          finished = true;
          if (isNew) router.replace(`/ai/c/${convId}`);
          else router.refresh();
        } else if (event === 'refused') {
          setError({ code: String(data.code ?? 'refused'), message: String(data.message ?? 'This request was refused.') });
          setStreamingText('');
          setMeta(null);
          finished = true;
          if (!isNew) router.refresh();
        } else if (event === 'error') {
          setError({ code: String(data.code ?? 'provider_error'), message: String(data.message ?? 'The AI service is unavailable right now.') });
          setStreamingText('');
          setMeta(null);
          finished = true;
          if (!isNew) router.refresh();
        }
      });
      if (!finished && !controller.signal.aborted) {
        setError({ code: 'provider_error', message: 'The answer stopped before it finished. Try again.' });
        setStreamingText('');
        setMeta(null);
      }
    } catch {
      if (controller.signal.aborted) {
        setNotice('Generation stopped.');
      } else {
        setError({ code: 'provider_error', message: 'The AI service is unavailable right now. Try again.' });
      }
      setStreamingText('');
      setMeta(null);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setSending(false);
      activeRunRef.current = null;
    }
  }

  async function handleSend() {
    const content = draft.trim();
    if (!content || sending) return;
    setError(null);
    setNotice(null);
    if (isExisting && conversation) {
      setDraft('');
      await streamMessage(conversation.id, content, false);
      return;
    }
    if (!presetKey) {
      setError({ code: 'validation_failed', message: 'Choose an assistant first.' });
      return;
    }
    setDraft('');
    const created = await fetch('/api/v1/ai/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presetKey, title: content.slice(0, 60) }),
    });
    if (!created.ok) {
      setError(await parseFailure(created));
      setDraft(content);
      return;
    }
    const body = (await created.json()) as { data?: { id?: string } };
    const id = body.data?.id;
    if (!id) {
      setError({ code: 'error', message: 'The conversation could not be created.' });
      setDraft(content);
      return;
    }
    await streamMessage(id, content, true);
  }

  async function handleStop() {
    const runId = activeRunRef.current;
    abortRef.current?.abort();
    if (runId) {
      try {
        await fetch(`/api/v1/ai/runs/${runId}/cancel`, { method: 'POST' });
        upsertRun(runId, { status: 'cancelled' });
      } catch {
        /* the stream also stops on abort */
      }
    }
    setNotice('Generation stopped.');
    if (isExisting) router.refresh();
  }

  async function submitFeedback(runId: string, rating: 'up' | 'down') {
    setError(null);
    try {
      const response = await fetch(`/api/v1/ai/runs/${runId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      });
      if (!response.ok) {
        setError(await parseFailure(response));
        return;
      }
      const existing = runs.find((run) => run.id === runId)?.feedback ?? null;
      upsertRun(runId, { feedback: { rating, comment: existing?.comment ?? null } });
      setNotice('Thanks for your feedback.');
    } catch {
      setError({ code: 'error', message: 'Your feedback could not be saved.' });
    }
  }

  async function submitReport() {
    if (!reportRunId) return;
    setError(null);
    try {
      const response = await fetch(`/api/v1/ai/runs/${reportRunId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: reportCategory, note: reportNote }),
      });
      if (!response.ok) {
        setError(await parseFailure(response));
        return;
      }
      setNotice('Report sent. Our team will review it.');
      setReportRunId(null);
      setReportNote('');
      setReportCategory('harmful');
    } catch {
      setError({ code: 'error', message: 'The report could not be sent.' });
    }
  }

  async function saveRename() {
    if (!conversation) return;
    const next = titleDraft.trim();
    if (next.length < 2 || next.length > 120) {
      setError({ code: 'validation_failed', message: 'Conversation title must be 2 to 120 characters.' });
      return;
    }
    try {
      const response = await fetch(`/api/v1/ai/conversations/${conversation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: next }),
      });
      if (!response.ok) {
        setError(await parseFailure(response));
        return;
      }
      setTitle(next);
      setRenaming(false);
      router.refresh();
    } catch {
      setError({ code: 'error', message: 'The title could not be saved.' });
    }
  }

  async function handleDelete() {
    if (!conversation) return;
    if (typeof window !== 'undefined' && !window.confirm('Delete this conversation and its messages?')) return;
    try {
      const response = await fetch(`/api/v1/ai/conversations/${conversation.id}`, { method: 'DELETE' });
      if (!response.ok) {
        setError(await parseFailure(response));
        return;
      }
      router.push('/ai');
      router.refresh();
    } catch {
      setError({ code: 'error', message: 'The conversation could not be deleted.' });
    }
  }

  function renderConversationList() {
    return (
      <div className="flex h-full flex-col gap-3">
        <Link
          href="/ai"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-sm font-bold text-white"
        >
          New chat
        </Link>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Conversations</p>
        <nav aria-label="Your conversations" className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {conversations.length === 0 ? (
            <p className="text-xs leading-relaxed text-ink-muted">
              No conversations yet. Choose an assistant and send a message to start.
            </p>
          ) : (
            conversations.map((item) => {
              const active = conversation?.id === item.id;
              return (
                <Link
                  key={item.id}
                  href={`/ai/c/${item.id}`}
                  aria-current={active ? 'page' : undefined}
                  className={`block truncate rounded-xl px-3 py-2 text-sm ${
                    active
                      ? 'bg-violet-accent/20 text-ink-primary'
                      : 'text-ink-secondary hover:bg-surface-overlay/70 hover:text-ink-primary'
                  }`}
                >
                  {item.title}
                </Link>
              );
            })
          )}
        </nav>
        <Link href="/ai/credits" className="text-xs font-semibold text-violet-accent hover:underline">
          Credits and history
        </Link>
      </div>
    );
  }

  const displayTitle = isExisting ? title || conversation?.title || 'Conversation' : 'New chat';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-4 sm:px-6 lg:flex-row lg:py-6">
      <aside className="hidden w-60 shrink-0 rounded-2xl border border-white/10 bg-surface-raised/60 p-3 lg:flex lg:flex-col">
        {renderConversationList()}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/60">
        <header className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-3 sm:px-4">
          <button
            type="button"
            onClick={() => setListOpen((open) => !open)}
            aria-expanded={listOpen}
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-semibold text-ink-secondary lg:hidden"
          >
            Chats
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold text-ink-primary sm:text-lg">{displayTitle}</h1>
            <p className="truncate text-xs text-ink-muted">
              {(conversationPreset?.name ?? activePreset?.name ?? 'SkillNation AI')}
              {meta ? ` · working (hold ${formatNumber(meta.creditHold)} credits / ${formatCreditTime(meta.creditHold)})` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-ink-secondary">
              Balance: <strong className="text-ink-primary">{formatNumber(balance)} credits ({formatCreditTime(balance)})</strong>
            </span>
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-ink-secondary">
              Today: {formatNumber(dailyUsed)} credits ({formatCreditTime(dailyUsed)}) · {formatNumber(dailyRuns)} runs
            </span>
            <Link
              href="/ai/credits"
              className="rounded-full border border-violet-accent/40 px-2.5 py-1 font-semibold text-violet-accent hover:bg-violet-accent/10"
            >
              Buy credits
            </Link>
          </div>
          {isExisting && conversation && (
            <div className="flex w-full flex-wrap items-center gap-2 pt-1">
              {renaming ? (
                <form
                  className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveRename();
                  }}
                >
                  <label htmlFor="ai-title" className="sr-only">
                    Conversation title
                  </label>
                  <input
                    id="ai-title"
                    value={titleDraft}
                    onChange={(event) => setTitleDraft(event.target.value)}
                    maxLength={120}
                    className="min-w-0 flex-1 rounded-lg border border-white/15 bg-surface-base px-2 py-1 text-sm text-ink-primary"
                  />
                  <button type="submit" className="rounded-lg bg-violet-accent px-3 py-1 text-xs font-semibold text-white">
                    Save title
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenaming(false);
                      setTitleDraft(title);
                    }}
                    className="rounded-lg border border-white/15 px-3 py-1 text-xs text-ink-secondary"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(title);
                      setRenaming(true);
                    }}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-ink-secondary hover:text-ink-primary"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    className="rounded-lg border border-rose-400/30 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          )}
        </header>

        {listOpen && (
          <div className="border-b border-white/10 bg-surface-base/60 p-3 lg:hidden">{renderConversationList()}</div>
        )}

        <div className="flex min-h-[300px] flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
          {messages.length === 0 && !streamingText && (
            <div className="rounded-2xl border border-white/10 bg-surface-base/40 p-4">
              <h2 className="text-sm font-bold text-ink-primary">
                {isExisting ? 'Start the conversation' : 'Choose an assistant'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Ask a question, paste text or describe a task. Answers are AI-generated and can be
                wrong. Do not enter passwords, payment details or another person’s private data.
              </p>
              {!isExisting && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {presets.length === 0 ? (
                    <p className="text-sm text-ink-secondary">No assistants are enabled yet.</p>
                  ) : (
                    presets.map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        aria-pressed={presetKey === preset.key}
                        onClick={() => setPresetKey(preset.key)}
                        className={`rounded-xl border p-3 text-left ${
                          presetKey === preset.key
                            ? 'border-violet-accent bg-violet-accent/15'
                            : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span className="block text-sm font-semibold text-ink-primary">{preset.name}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-ink-secondary">
                          {preset.description}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {messages.map((message) => {
            const run = message.runId ? runs.find((item) => item.id === message.runId) : undefined;
            if (message.role === 'user') {
              return (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[90%] rounded-2xl rounded-br-sm bg-violet-accent/25 px-3 py-2 text-sm text-ink-primary">
                    <MessageBody content={message.content} />
                  </div>
                </div>
              );
            }
            if (message.role === 'system') {
              return (
                <p key={message.id} role="status" className="text-center text-xs text-ink-muted">
                  {message.content}
                </p>
              );
            }
            return (
              <div key={message.id} className="flex justify-start">
                <div className="max-w-[95%] rounded-2xl rounded-bl-sm border border-white/10 bg-surface-base/70 px-3 py-2 text-ink-primary sm:max-w-[90%]">
                  <MessageBody content={message.content} />
                  {message.runId === null && (
                    <Link
                      href="/studio"
                      className="mt-2 inline-block text-xs font-semibold text-violet-accent hover:underline"
                    >
                      Open Design Studio
                    </Link>
                  )}
                  <AssistantMeta
                    run={run}
                    onFeedback={(rating) => {
                      if (message.runId) void submitFeedback(message.runId, rating);
                    }}
                    onReport={() => {
                      if (!message.runId) return;
                      setReportRunId(reportRunId === message.runId ? null : message.runId);
                      setReportNote('');
                    }}
                  />
                  {reportRunId && reportRunId === message.runId && (
                    <form
                      className="mt-2 space-y-2 rounded-xl border border-white/10 p-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void submitReport();
                      }}
                    >
                      <label className="block text-xs font-semibold text-ink-secondary" htmlFor={`report-cat-${message.id}`}>
                        Why are you reporting this answer?
                      </label>
                      <select
                        id={`report-cat-${message.id}`}
                        value={reportCategory}
                        onChange={(event) => setReportCategory(event.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-surface-base px-2 py-1 text-xs text-ink-primary"
                      >
                        {REPORT_CATEGORIES.map((category) => (
                          <option key={category.value} value={category.value}>
                            {category.label}
                          </option>
                        ))}
                      </select>
                      <label className="sr-only" htmlFor={`report-note-${message.id}`}>
                        Note
                      </label>
                      <textarea
                        id={`report-note-${message.id}`}
                        value={reportNote}
                        onChange={(event) => setReportNote(event.target.value)}
                        rows={2}
                        maxLength={2000}
                        placeholder="Add a note (optional)"
                        className="w-full rounded-lg border border-white/15 bg-surface-base px-2 py-1 text-xs text-ink-primary"
                      />
                      <div className="flex gap-2">
                        <button type="submit" className="rounded-lg bg-violet-accent px-3 py-1 text-xs font-semibold text-white">
                          Send report
                        </button>
                        <button
                          type="button"
                          onClick={() => setReportRunId(null)}
                          className="rounded-lg border border-white/15 px-3 py-1 text-xs text-ink-secondary"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            );
          })}

          {(sending || streamingText) && (
            <div className="flex justify-start">
              <div className="max-w-[95%] rounded-2xl rounded-bl-sm border border-white/10 bg-surface-base/70 px-3 py-2 text-ink-primary sm:max-w-[90%]">
                {streamingText ? (
                  <MessageBody content={streamingText} />
                ) : (
                  <p className="text-sm text-ink-secondary" role="status">
                    Thinking…
                  </p>
                )}
                {meta && (
                  <p className="mt-1 text-[11px] text-ink-muted" role="status" aria-live="polite">
                    Generating an answer. Hold: {formatNumber(meta.creditHold)} credits ({formatCreditTime(meta.creditHold)}).
                  </p>
                )}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {(error || notice || routedLink) && (
          <div className="px-3 pb-2 sm:px-4">
            {error && (
              <div role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-100">
                <p>{error.message}</p>
                {error.code === 'age_verification_required' && (
                  <p className="mt-1 text-xs text-rose-200/80">
                    Add your date of birth in your profile to use AI.
                  </p>
                )}
                {error.code === 'guardian_consent_required' && (
                  <p className="mt-1 text-xs text-rose-200/80">
                    A guardian must give consent before this account can use AI. Contact support.
                  </p>
                )}
                {error.packages && (
                  <p className="mt-1 text-xs">
                    <Link href="/ai/credits" className="font-semibold underline">
                      View credits
                    </Link>
                  </p>
                )}
              </div>
            )}
            {notice && (
              <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
                {notice}
              </p>
            )}
            {routedLink && (
              <p role="status" className="rounded-xl border border-violet-accent/30 bg-violet-accent/10 px-3 py-2 text-xs text-ink-primary">
                Design Studio is open.{' '}
                <Link href={routedLink.href} className="font-semibold text-violet-accent underline">
                  {routedLink.label}
                </Link>
              </p>
            )}
          </div>
        )}

        <form
          className="border-t border-white/10 p-3 sm:p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSend();
          }}
        >
          <label htmlFor="ai-composer" className="sr-only">
            Message
          </label>
          <textarea
            id="ai-composer"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                if (!composerDisabled) void handleSend();
              }
            }}
            rows={2}
            maxLength={32000}
            disabled={sending}
            placeholder={
              noPresets
                ? 'No assistants are enabled yet.'
                : noCredits
                  ? 'You have no AI credits.'
                  : 'Ask a question… (Enter sends, Shift+Enter adds a line)'
            }
            className="w-full resize-y rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted disabled:opacity-60"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] leading-snug text-ink-muted">
              {noCredits
                ? 'You have no AI credits. Buy credits to continue.'
                : 'AI-generated. Check important facts.'}
            </p>
            <div className="flex items-center gap-2">
              {sending && (
                <button
                  type="button"
                  onClick={() => void handleStop()}
                  className="rounded-full border border-white/20 px-4 py-1.5 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
                >
                  Stop
                </button>
              )}
              <button
                type="submit"
                disabled={composerDisabled || draft.trim().length === 0}
                className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-1.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
