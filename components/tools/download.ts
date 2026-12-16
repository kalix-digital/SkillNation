/** Starts a device-side download for generated files; nothing is uploaded (SN-FS-TOOLS-001 F07). */
export function downloadBlob(data: BlobPart | Uint8Array, filename: string, type: string): void {
  const blob = new Blob([data as unknown as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
