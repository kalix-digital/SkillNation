/**
 * Field-level error rendering and the ARIA wiring that binds an error to the
 * control that caused it (WCAG 2.1 AA 3.3.1 and 4.1.3; audit finding A11Y-04
 * in SN-DOC-SUITE/06-SECURITY-AND-QA/ACCESSIBILITY-EVIDENCE.md).
 */

export function errorId(field: string): string {
  return `${field}-error`;
}

/** Props to spread on a control that currently has a validation error. */
export function fieldA11y(field: string, message?: string) {
  return message
    ? { 'aria-invalid': true as const, 'aria-describedby': errorId(field) }
    : {};
}

export function FieldError({ field, message }: { field: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={errorId(field)} className="mt-1 text-xs text-red-400">
      {message}
    </p>
  );
}

/**
 * Move focus to the first field the server rejected, so a keyboard or screen
 * reader user lands on the problem instead of the submit button.
 */
export function focusFirstInvalid(
  container: HTMLElement | null,
  fields: Record<string, string | undefined>,
): void {
  const first = Object.keys(fields)[0];
  if (!container || !first) return;
  container.querySelector<HTMLElement>(`[name="${first}"], #${first}`)?.focus();
}
