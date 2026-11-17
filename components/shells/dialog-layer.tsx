'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Renders overlay dialogs into `<body>` instead of inside their trigger's subtree.
 *
 * Why: a `fixed` descendant is positioned against the nearest ancestor that establishes a
 * containing block. `backdrop-filter` (Tailwind's `backdrop-blur`) and `transform` do that, so an
 * overlay rendered inside a blurred sticky header collapses to the header's own box. Portalling to
 * the body keeps overlays viewport-sized regardless of the header's styling (mobile audit RWD-01).
 *
 * The host is resolved after mount so server rendering stays inert, and the children are mounted in
 * the same commit as their parent so dialog focus management still sees the panel on open.
 */
export function DialogLayer({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHost(document.body);
  }, []);

  if (!host) return null;
  return createPortal(children, host);
}
