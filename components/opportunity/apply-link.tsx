'use client';

/**
 * External apply link (SN-FS-OPP-001 §4.1, §5.5). Counts one aggregate click with a
 * fire-and-forget POST (no account, email or IP is stored), then follows the https link with
 * `rel="noopener noreferrer nofollow"`. The trust notice is rendered by the page around it.
 */
export function OpportunityApplyLink({ slug, href }: { slug: string; href: string }) {
  function countClick() {
    try {
      void fetch(`/api/v1/opportunities/${encodeURIComponent(slug)}/click`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // The click counter never blocks leaving the site.
    }
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      onClick={countClick}
      className="inline-block rounded-full border border-violet-accent bg-violet-accent/15 px-5 py-2.5 text-sm font-semibold text-ink-primary hover:bg-violet-accent/25"
    >
      Apply on external site
    </a>
  );
}
