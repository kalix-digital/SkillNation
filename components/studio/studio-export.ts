import type { StudioDesignDocument, StudioFont } from '@/modules/studio/client';
import { getCanvas, getLayers, renderDocument, renderDocumentPage } from '@/modules/studio/client';

/**
 * Browser export from the canonical renderer (SN-FS-STU-001 §5, SN-DSS-001 §4).
 *
 * PNG and JPG are produced by placing the exact renderer markup in an SVG foreignObject at the
 * output pixel size and drawing it to a canvas; PDF is produced by printing the standalone renderer
 * page with the @page size set to the canvas in points (px × 0.75). Exports are not screenshots of
 * the editor window. Fonts and images are inlined as data URLs so the standalone render is
 * self-contained. Maximum output is 12,000 px on either side and scale is 1×, 2× or 3×.
 */

export const MAX_EXPORT_PIXELS = 12_000;

export type ExportFormat = 'png' | 'jpg' | 'pdf';
export type ExportScale = 1 | 2 | 3;

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('A file could not be read.'));
    reader.readAsDataURL(blob);
  });
}

async function fetchFontSources(fonts: StudioFont[]): Promise<Record<string, string>> {
  const entries = await Promise.all(
    fonts.map(async (font) => {
      try {
        const response = await fetch(font.filePath, { cache: 'force-cache' });
        if (!response.ok) return null;
        const url = await blobToDataUrl(await response.blob());
        return [font.id, url] as const;
      } catch {
        return null;
      }
    }),
  );
  return Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry !== null));
}

function referencedAssetIds(document: StudioDesignDocument): string[] {
  const ids = new Set<string>();
  const visit = (layers: unknown[]) => {
    for (const item of layers) {
      if (!item || typeof item !== 'object') continue;
      const layer = item as Record<string, unknown>;
      if (layer.type === 'image' && typeof layer.assetId === 'string') ids.add(layer.assetId);
      if (Array.isArray(layer.children)) visit(layer.children);
    }
  };
  visit(getLayers(document));
  return [...ids];
}

async function fetchAssetDataUrls(
  document: StudioDesignDocument,
  assetUrls: Record<string, string>,
): Promise<Record<string, string>> {
  const entries = await Promise.all(
    referencedAssetIds(document).map(async (id) => {
      const url = assetUrls[id];
      if (!url) return null;
      try {
        const response = await fetch(url, { cache: 'force-cache', mode: 'cors' });
        if (!response.ok) return null;
        const dataUrl = await blobToDataUrl(await response.blob());
        return [id, dataUrl] as const;
      } catch {
        return null;
      }
    }),
  );
  return Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry !== null));
}

export function assertExportBounds(document: StudioDesignDocument, scale: ExportScale): { width: number; height: number } {
  const canvas = getCanvas(document);
  const width = canvas.width * scale;
  const height = canvas.height * scale;
  if (width > MAX_EXPORT_PIXELS || height > MAX_EXPORT_PIXELS) {
    throw new Error(
      `At ${scale}× the export would be ${width} × ${height} px. The maximum is ${MAX_EXPORT_PIXELS.toLocaleString('en-GB')} px on either side; choose a smaller scale.`,
    );
  }
  return { width, height };
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function safeFileName(title: string, ext: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'design'}.${ext}`;
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The design could not be drawn for export.'));
    image.src = src;
  });
}

async function renderRaster(
  design: StudioDesignDocument,
  options: { fonts: StudioFont[]; assetUrls: Record<string, string>; scale: ExportScale; format: 'png' | 'jpg' },
): Promise<Blob> {
  const output = assertExportBounds(design, options.scale);
  const [fontSources, assets] = await Promise.all([
    fetchFontSources(options.fonts),
    fetchAssetDataUrls(design, options.assetUrls),
  ]);
  if (options.fonts.length > 0 && Object.keys(fontSources).length === 0) {
    throw new Error('The font files could not be loaded for export.');
  }
  const rendered = renderDocument(design, {
    fonts: options.fonts,
    fontSources,
    assetUrls: assets,
  });
  if (rendered.warnings.length > 0) {
    // Warnings (missing font or unloaded image) are surfaced by the caller through the render preview.
  }
  const scale = options.scale;
  const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${rendered.width}px;height:${rendered.height}px;transform:scale(${scale});transform-origin:0 0;overflow:hidden">${rendered.html}</div>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${output.width}" height="${output.height}" viewBox="0 0 ${output.width} ${output.height}"><foreignObject x="0" y="0" width="${output.width}" height="${output.height}">${xhtml}</foreignObject></svg>`;
  const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = window.document.createElement('canvas');
  canvas.width = output.width;
  canvas.height = output.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the export.');
  if (options.format === 'jpg') {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, output.width, output.height);
  }
  context.drawImage(image, 0, 0, output.width, output.height);
  const mime = options.format === 'jpg' ? 'image/jpeg' : 'image/png';
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The export file could not be created.'));
      },
      mime,
      options.format === 'jpg' ? 0.9 : undefined,
    );
  });
}

export async function exportDesignRaster(
  document: StudioDesignDocument,
  options: { title: string; fonts: StudioFont[]; assetUrls: Record<string, string>; scale: ExportScale; format: 'png' | 'jpg' },
): Promise<void> {
  const blob = await renderRaster(document, options);
  downloadBlob(blob, safeFileName(options.title, options.format));
}

/**
 * Opens the standalone canonical renderer page (aria/print CSS with @page equal to the canvas in
 * points) and calls the browser print dialog, where "Save as PDF" keeps text as text and embeds the
 * self-hosted fonts. Pop-up blockers must allow the window.
 */
export async function exportDesignPdf(
  document: StudioDesignDocument,
  options: { title: string; fonts: StudioFont[]; assetUrls: Record<string, string> },
): Promise<void> {
  assertExportBounds(document, 1);
  const popup = window.open('', '_blank');
  if (!popup) throw new Error('Allow pop-ups for this site to open the PDF print view.');
  popup.document.write('<!doctype html><html><body style="font-family:sans-serif;padding:24px">Preparing the PDF…</body></html>');
  popup.document.close();

  const [fontSources, assets] = await Promise.all([
    fetchFontSources(options.fonts),
    fetchAssetDataUrls(document, options.assetUrls),
  ]);
  const page = renderDocumentPage(document, {
    fonts: options.fonts,
    fontSources,
    assetUrls: assets,
    print: true,
    title: options.title,
  });
  popup.document.open();
  popup.document.write(page.html);
  popup.document.close();

  try {
    await popup.document.fonts?.ready;
  } catch {
    // Continue; print waits for fonts where the browser supports it.
  }
  const images = Array.from(popup.document.images);
  await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
  popup.focus();
  popup.print();
}
