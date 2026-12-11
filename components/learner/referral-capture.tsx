'use client';

import { useEffect } from 'react';

/**
 * F02/F03: a visit through `?ref=CODE` records one click and keeps the code for registration.
 *
 * The click is the server's decision — the route hashes the address and stores nothing for an
 * unknown code — so this component only hands it the code. The code is also kept in a cookie for
 * 30 days so the register form can send it after the visitor looks around; the server validates it
 * again at registration (F02).
 */
export function ReferralCapture({
  code,
  courseId = null,
  context = 'course_page',
}: {
  code: string;
  courseId?: string | null;
  /** Where the click was seen: a course page or a shared link on another public page. */
  context?: string;
}) {
  useEffect(() => {
    const value = code.trim().toUpperCase();
    if (!/^[2-9A-HJKMNP-TV-Z]{8}$/.test(value)) return;

    document.cookie = `sn_ref=${value}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    if (courseId) {
      document.cookie = `sn_ref_course=${courseId}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    }

    fetch('/api/v1/referrals/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: value, courseId, context }),
      // A click is best-effort; a failure must not surface to the visitor.
      keepalive: true,
    }).catch(() => undefined);
  }, [code, courseId, context]);

  return null;
}
