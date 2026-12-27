'use client';

import Link from 'next/link';
import { useState } from 'react';
import { saveStaticPage } from '@/app/admin/actions';
import type { CmsPage, PageFaqGroup, PageSection } from '@/modules/cms';

/**
 * The static page editor (SN-SPC-001 §5.7, SN-FR-150).
 *
 * Sections and FAQ groups arrive as one slot per stored entry plus a couple of empty slots, so an
 * editor adds a section by filling the next one in — no client-side state to lose and no markup in
 * the body (D1). The counters here are the §5.4 limits shown, not enforced: `content.save_page`
 * refuses an over-long body whole and names the field, which the action surfaces as the error line.
 */
const SECTION_SLOTS = 20;
const FAQ_GROUP_SLOTS = 10;
const FAQ_ITEM_SLOTS = 20;
const SPARE_SECTIONS = 2;
const SPARE_FAQ_GROUPS = 2;

const MAX_TITLE = 120;
const MAX_DESCRIPTION = 320;
const MAX_INTRO = 600;

const FIELD = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm';
const LABEL = 'block text-xs font-medium text-ink-secondary';

function counter(value: string, max: number): string {
  return `${value.length}/${max}`;
}

type SectionSlot = PageSection | null;
type FaqSlot = PageFaqGroup | null;

function sectionSlots(sections: PageSection[]): SectionSlot[] {
  return [...sections, ...Array.from({ length: SPARE_SECTIONS }, () => null)].slice(0, SECTION_SLOTS);
}

function faqGroupSlots(faqs: PageFaqGroup[] | null): FaqSlot[] {
  return [...(faqs ?? []), ...Array.from({ length: SPARE_FAQ_GROUPS }, () => null)].slice(0, FAQ_GROUP_SLOTS);
}

function faqItems(group: PageFaqGroup | null): { question: string; answer: string }[] {
  return [...(group?.items ?? []), { question: '', answer: '' }].slice(0, FAQ_ITEM_SLOTS);
}

export function PageEditor({ page }: { page: CmsPage }) {
  const [title, setTitle] = useState(page.title);
  const [description, setDescription] = useState(page.description);
  const [intro, setIntro] = useState(page.intro ?? '');

  return (
    <form action={saveStaticPage} className="mt-6 space-y-8">
      <input type="hidden" name="slug" value={page.slug} />

      <div>
        <label className={LABEL} htmlFor="page-title">
          Title <span className="text-ink-muted">{counter(title, MAX_TITLE)}</span>
        </label>
        <input
          id="page-title"
          name="title"
          required
          maxLength={MAX_TITLE}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={FIELD}
        />
      </div>

      <div>
        <label className={LABEL} htmlFor="page-description">
          Meta description <span className="text-ink-muted">{counter(description, MAX_DESCRIPTION)}</span>
        </label>
        <textarea
          id="page-description"
          name="description"
          required
          rows={2}
          maxLength={MAX_DESCRIPTION}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={FIELD}
        />
      </div>

      <div>
        <label className={LABEL} htmlFor="page-intro">
          Intro <span className="text-ink-muted">{counter(intro, MAX_INTRO)}</span>
        </label>
        <textarea
          id="page-intro"
          name="intro"
          rows={3}
          maxLength={MAX_INTRO}
          value={intro}
          onChange={(event) => setIntro(event.target.value)}
          className={FIELD}
        />
      </div>

      <section aria-labelledby="page-sections">
        <h2 id="page-sections" className="text-xl font-extrabold tracking-tight">
          Sections
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          One paragraph or bullet per line. An empty section is refused, so leave the spare ones blank.
        </p>
        <div className="mt-4 space-y-4">
          {sectionSlots(page.sections).map((section, slot) => {
            const filled =
              section !== null &&
              (Boolean(section.heading) ||
                (section.paragraphs?.length ?? 0) > 0 ||
                (section.bullets?.length ?? 0) > 0);
            return (
              <details
                key={slot}
                open={filled}
                className="rounded-2xl border border-white/10 bg-surface-raised/80 p-4"
              >
                <summary className="cursor-pointer text-sm font-medium">
                  Section {slot + 1}
                  {section?.heading ? ` — ${section.heading}` : ''}
                </summary>
                <div className="mt-3 grid gap-3">
                  <label className={LABEL}>
                    Heading
                    <input
                      name={`section-${slot}-heading`}
                      defaultValue={section?.heading ?? ''}
                      maxLength={MAX_TITLE}
                      className={FIELD}
                    />
                  </label>
                  <label className={LABEL}>
                    Paragraphs, one per line
                    <textarea
                      name={`section-${slot}-paragraphs`}
                      rows={4}
                      defaultValue={(section?.paragraphs ?? []).join('\n')}
                      className={FIELD}
                    />
                  </label>
                  <label className={LABEL}>
                    Bullets, one per line
                    <textarea
                      name={`section-${slot}-bullets`}
                      rows={3}
                      defaultValue={(section?.bullets ?? []).join('\n')}
                      className={FIELD}
                    />
                  </label>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="page-faqs">
        <h2 id="page-faqs" className="text-xl font-extrabold tracking-tight">
          FAQ groups
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Each group needs a name; a question and its answer go together.
        </p>
        <div className="mt-4 space-y-4">
          {faqGroupSlots(page.faqs).map((group, slot) => (
            <details
              key={slot}
              open={group !== null}
              className="rounded-2xl border border-white/10 bg-surface-raised/80 p-4"
            >
              <summary className="cursor-pointer text-sm font-medium">
                Group {slot + 1}
                {group?.group ? ` — ${group.group}` : ''}
              </summary>
              <label className={`${LABEL} mt-3`}>
                Group name
                <input name={`faq-${slot}-group`} defaultValue={group?.group ?? ''} maxLength={MAX_TITLE} className={FIELD} />
              </label>
              <div className="mt-3 space-y-3">
                {faqItems(group).map((item, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-2">
                    <label className={LABEL}>
                      Question {index + 1}
                      <input
                        name={`faq-${slot}-${index}-question`}
                        defaultValue={item.question}
                        maxLength={300}
                        className={FIELD}
                      />
                    </label>
                    <label className={LABEL}>
                      Answer {index + 1}
                      <textarea
                        name={`faq-${slot}-${index}-answer`}
                        rows={2}
                        defaultValue={item.answer}
                        maxLength={2000}
                        className={FIELD}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
        <button type="submit" name="intent" value="draft" className="btn-ghost">
          Save draft
        </button>
        <button type="submit" name="intent" value="publish" className="btn-primary">
          Publish
        </button>
        <Link
          href={`/admin/pages/${page.slug}/preview`}
          className="text-sm text-ink-secondary hover:text-ink-primary"
        >
          Preview the saved draft
        </Link>
        <span className="text-xs text-ink-muted">
          Saving a draft takes the published page down until it is published again.
        </span>
      </div>
    </form>
  );
}
