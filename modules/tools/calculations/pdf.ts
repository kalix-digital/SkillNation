/**
 * Minimal on-device PDF writer for the Invoice Generator and CV Builder (SN-FS-TOOLS-001 F07,
 * SN-BR-417). Writes simple A4 text pages with Helvetica; nothing leaves the browser.
 */
export type PdfLine = { text: string; size?: number; bold?: boolean; gapAfter?: number };

export function asciiPdfText(input: string): string {
  return String(input)
    .replace(/₦/g, 'NGN ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function wrapText(text: string, maxChars = 92): string[] {
  const source = String(text ?? '').replace(/\r\n/g, '\n');
  if (source === '') return [''];
  const output: string[] = [];
  for (const rawLine of source.split('\n')) {
    if (rawLine.length <= maxChars) {
      output.push(rawLine);
      continue;
    }
    let current = '';
    for (const word of rawLine.split(/\s+/)) {
      if (word.length > maxChars) {
        if (current) {
          output.push(current);
          current = '';
        }
        for (let index = 0; index < word.length; index += maxChars) {
          output.push(word.slice(index, index + maxChars));
        }
        continue;
      }
      if (!current) current = word;
      else if (current.length + 1 + word.length <= maxChars) current += ` ${word}`;
      else {
        output.push(current);
        current = word;
      }
    }
    if (current) output.push(current);
  }
  return output;
}

export function buildTextPdf(lines: PdfLine[]): Uint8Array {
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 50;
  const pages: string[] = [];
  let ops: string[] = [];
  let y = pageHeight - margin;

  for (const line of lines) {
    const size = line.size ?? 11;
    const leading = size * 1.45;
    const font = line.bold ? 'F2' : 'F1';
    const maxChars = size >= 16 ? 46 : 92;
    for (const part of wrapText(line.text, maxChars)) {
      if (y < margin + leading) {
        pages.push(ops.join('\n'));
        ops = [];
        y = pageHeight - margin;
      }
      ops.push(`BT /${font} ${size} Tf ${margin} ${y.toFixed(2)} Td (${asciiPdfText(part)}) Tj ET`);
      y -= leading;
    }
    y -= line.gapAfter ?? 0;
  }
  pages.push(ops.join('\n'));

  const pageCount = pages.length;
  const objects: string[] = [];
  const pageIds = pages.map((_, index) => 5 + index);
  const contentIds = pages.map((_, index) => 5 + pageCount + index);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  pages.forEach((content, index) => {
    const pageId = pageIds[index] ?? 5;
    const contentId = contentIds[index] ?? 5 + pageCount;
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id] ?? ''}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) {
    pdf += `${String(offsets[id] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
