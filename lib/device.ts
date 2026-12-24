/**
 * Stable browser-computed device fingerprint (SN-DEC-057).
 *
 * The platform binds one account to one device. A phone that installs one browser therefore cannot
 * create several accounts to collect daily free AI credits. The value is built from properties
 * that stay the same across browsers on the same device (screen size, colour depth, platform,
 * language, CPU/memory and touch support). It deliberately leaves out the user agent, the time
 * zone and zoom-dependent values, so a different browser on the same phone and a traveller keep
 * the same fingerprint while a different device does not produce it.
 *
 * The fingerprint is a heuristic, not a hardware identifier: a determined user can imitate it.
 * The server hashes it with SHA-256 before storage, so only the digest is kept.
 */
export function deviceFingerprint(): string {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const scr = typeof screen !== 'undefined' ? screen : undefined;
  const memory = nav ? (nav as Navigator & { deviceMemory?: number }).deviceMemory : undefined;
  const parts = [
    'sn1',
    nav?.platform ?? '',
    nav?.language ?? '',
    String(nav?.hardwareConcurrency ?? ''),
    String(memory ?? ''),
    String(scr?.width ?? ''),
    String(scr?.height ?? ''),
    String(scr?.colorDepth ?? ''),
    String(nav?.maxTouchPoints ?? ''),
  ];
  return parts.join('|');
}
