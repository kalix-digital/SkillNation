/** Human-readable file size for a resource (SN-FS-CM-F06 names the size in the lesson payload). */
export function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes < 1) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
