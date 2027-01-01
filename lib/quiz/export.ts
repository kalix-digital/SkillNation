import type { QuizExportData, QuizExportFormat } from '@/modules/quiz/domain/quiz';

/**
 * Quiz result export builders for Word (.docx), Excel (.xlsx) and PDF (SN-QZ-001 Phase 1 s7).
 *
 * No extra dependency is added: DOCX and XLSX are small ZIP containers written with the store
 * (uncompressed) method, and the PDF is a minimal single-font document. The content is the same
 * for every format: quiz header, attendance/attempt table and per-question statistics. Behaviour
 * summary is included only when the quiz has proctoring data (Phase 4).
 */

export type QuizExportFile = {
  filename: string;
  contentType: string;
  body: Buffer;
};

const EXPORT_TYPES: Record<QuizExportFormat, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

export function isQuizExportFormat(value: unknown): value is QuizExportFormat {
  return value === 'docx' || value === 'xlsx' || value === 'pdf';
}

export function exportContentType(format: QuizExportFormat): string {
  return EXPORT_TYPES[format];
}

function exportFilename(data: QuizExportData, format: QuizExportFormat): string {
  const slug = data.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'quiz';
  return `${slug}-results.${format}`;
}

function xmlEscape(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function displayDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function rangeLabel(data: QuizExportData): string {
  const from = data.dateFrom ? displayDate(data.dateFrom) : 'start';
  const to = data.dateTo ? displayDate(data.dateTo) : 'now';
  if (!data.dateFrom && !data.dateTo) return 'All dates';
  return `${from} – ${to}`;
}

function flagsText(flags: string[]): string {
  return flags.length > 0 ? flags.join(', ') : 'None';
}

function displayDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return '—';
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}m ${rest}s`;
}

// ---------------------------------------------------------------- ZIP writer (store)

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC_TABLE[(crc ^ data[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

type ZipEntry = { name: string; data: Buffer };

function buildZip(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = entry.data;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);

    localParts.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);

    offset += local.length + name.length + data.length;
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, end]);
}

// ---------------------------------------------------------------- DOCX

function docxParagraph(text: string, options?: { bold?: boolean; size?: number }): string {
  const props = options?.bold || options?.size
    ? `<w:rPr>${options?.bold ? '<w:b/>' : ''}${options?.size ? `<w:sz w:val="${options.size}"/>` : ''}</w:rPr>`
    : '';
  return `<w:p><w:r>${props}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}

function buildDocx(data: QuizExportData): Buffer {
  const lines: string[] = [];
  lines.push(docxParagraph(data.title, { bold: true, size: 32 }));
  lines.push(docxParagraph(`Scope: ${data.scope}`));
  if (data.courseTitle) lines.push(docxParagraph(`Course: ${data.courseTitle}`));
  lines.push(docxParagraph(`Instructor: ${data.instructorName}`));
  lines.push(docxParagraph(`Pass mark: ${data.passPercent}%`));
  lines.push(docxParagraph(`Date range: ${rangeLabel(data)}`));
  lines.push(docxParagraph(`Generated: ${displayDate(data.generatedAt)}`));
  lines.push(docxParagraph(''));
  lines.push(docxParagraph('Attempts', { bold: true, size: 26 }));
  const behaviourHeader = data.behaviourAvailable
    ? ' | Look-away | App switches | Face mismatches | Tab switches | Window blurs | Fullscreen exits | Risk flag'
    : '';
  lines.push(docxParagraph(`Student | Student ID | Email | Started | Submitted | Duration | Status | Score | Passed | Answered | Unanswered${behaviourHeader}`));
  if (data.attempts.length === 0) {
    lines.push(docxParagraph('No submitted attempts yet.'));
  } else {
    for (const attempt of data.attempts) {
      const behaviour = data.behaviourAvailable
        ? ` | ${attempt.lookedAway} | ${attempt.appSwitches} | ${attempt.differentFace} | ${attempt.tabSwitches} | ${attempt.windowBlurs} | ${attempt.fullscreenExits} | ${flagsText(attempt.riskFlags)}`
        : '';
      lines.push(
        docxParagraph(
          `${attempt.studentName} | ${attempt.studentId ?? '—'} | ${attempt.email} | ${displayDate(attempt.startedAt)} | ${displayDate(attempt.submittedAt)} | ${displayDuration(attempt.durationSeconds)} | ${attempt.status} | ${attempt.scorePercent}% | ${attempt.passed ? 'Pass' : 'Fail'} | ${attempt.answeredCount} | ${attempt.unansweredCount}${behaviour}`,
        ),
      );
    }
  }
  lines.push(docxParagraph(''));
  lines.push(docxParagraph('Question statistics', { bold: true, size: 26 }));
  lines.push(docxParagraph('Question | Type | Points | Attempts | Correct | Unanswered'));
  for (const question of data.questions) {
    lines.push(
      docxParagraph(
        `${question.prompt} | ${question.type} | ${question.points} | ${question.attemptCount} | ${question.correctCount} | ${question.unansweredCount}`,
      ),
    );
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${lines.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const documentRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;

  return buildZip([
    { name: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rootRels, 'utf8') },
    { name: 'word/document.xml', data: Buffer.from(documentXml, 'utf8') },
    { name: 'word/_rels/document.xml.rels', data: Buffer.from(documentRels, 'utf8') },
  ]);
}

// ---------------------------------------------------------------- XLSX

function columnRef(index: number): string {
  let result = '';
  let n = index;
  do {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return result;
}

type Cell = string | number | null | undefined;

function sheetXml(rows: Cell[][]): string {
  const rowXml = rows
    .map((cells, rowIndex) => {
      const cellXml = cells
        .map((cell, cellIndex) => {
          const ref = `${columnRef(cellIndex)}${rowIndex + 1}`;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          const text = cell === null || cell === undefined ? '' : String(cell);
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowIndex + 1}">${cellXml}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXml}</sheetData></worksheet>`;
}

function buildXlsx(data: QuizExportData): Buffer {
  const summary: Cell[][] = [
    ['Field', 'Value'],
    ['Quiz', data.title],
    ['Scope', data.scope],
    ['Course', data.courseTitle ?? ''],
    ['Instructor', data.instructorName],
    ['Pass mark (%)', data.passPercent],
    ['Date range', rangeLabel(data)],
    ['Generated', displayDate(data.generatedAt)],
  ];
  const behaviourHeader = data.behaviourAvailable
    ? ['Look-away', 'App switches', 'Face mismatches', 'Tab switches', 'Window blurs', 'Fullscreen exits', 'Risk flag']
    : [];
  const attempts: Cell[][] = [
    ['Student', 'Student ID', 'Email', 'Started', 'Submitted', 'Duration (s)', 'Status', 'Score (%)', 'Passed', 'Answered', 'Unanswered', ...behaviourHeader],
    ...data.attempts.map((attempt) => [
      attempt.studentName,
      attempt.studentId ?? '',
      attempt.email,
      displayDate(attempt.startedAt),
      displayDate(attempt.submittedAt),
      attempt.durationSeconds,
      attempt.status,
      attempt.scorePercent,
      attempt.passed ? 'Pass' : 'Fail',
      attempt.answeredCount,
      attempt.unansweredCount,
      ...(data.behaviourAvailable
        ? [
            attempt.lookedAway,
            attempt.appSwitches,
            attempt.differentFace,
            attempt.tabSwitches,
            attempt.windowBlurs,
            attempt.fullscreenExits,
            flagsText(attempt.riskFlags),
          ]
        : []),
    ]),
  ];
  const questions: Cell[][] = [
    ['Question', 'Type', 'Points', 'Attempts', 'Correct', 'Unanswered'],
    ...data.questions.map((question) => [
      question.prompt,
      question.type,
      question.points,
      question.attemptCount,
      question.correctCount,
      question.unansweredCount,
    ]),
  ];

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/><sheet name="Attempts" sheetId="2" r:id="rId2"/><sheet name="Questions" sheetId="3" r:id="rId3"/></sheets></workbook>`;
  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/></Relationships>`;

  return buildZip([
    { name: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rootRels, 'utf8') },
    { name: 'xl/workbook.xml', data: Buffer.from(workbook, 'utf8') },
    { name: 'xl/_rels/workbook.xml.rels', data: Buffer.from(workbookRels, 'utf8') },
    { name: 'xl/worksheets/sheet1.xml', data: Buffer.from(sheetXml(summary), 'utf8') },
    { name: 'xl/worksheets/sheet2.xml', data: Buffer.from(sheetXml(attempts), 'utf8') },
    { name: 'xl/worksheets/sheet3.xml', data: Buffer.from(sheetXml(questions), 'utf8') },
  ]);
}

// ---------------------------------------------------------------- PDF

function pdfText(value: string): string {
  const safe = value
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  // The built-in Helvetica font covers WinAnsi; replace characters outside it so the page stays readable.
  return safe.replace(/[^\x20-\x7e]/g, '?');
}

function wrapLine(text: string, width = 95): string[] {
  if (text.length <= width) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > width) {
    const cut = rest.lastIndexOf(' ', width);
    const at = cut > 0 ? cut : width;
    parts.push(rest.slice(0, at));
    rest = rest.slice(at).trimStart();
  }
  if (rest.length > 0) parts.push(rest);
  return parts;
}

function buildPdf(data: QuizExportData): Buffer {
  const lines: string[] = [];
  lines.push(data.title);
  lines.push(`Scope: ${data.scope}`);
  if (data.courseTitle) lines.push(`Course: ${data.courseTitle}`);
  lines.push(`Instructor: ${data.instructorName}`);
  lines.push(`Pass mark: ${data.passPercent}%`);
  lines.push(`Date range: ${rangeLabel(data)}`);
  lines.push(`Generated: ${displayDate(data.generatedAt)}`);
  lines.push('');
  lines.push('ATTEMPTS');
  if (data.attempts.length === 0) {
    lines.push('No submitted attempts yet.');
  } else {
    for (const attempt of data.attempts) {
      lines.push(
        wrapLine(
          `${attempt.studentName} (${attempt.studentId ?? '—'}) — ${attempt.scorePercent}% ${attempt.passed ? 'Pass' : 'Fail'} — ${attempt.status} — ${displayDuration(attempt.durationSeconds)} — answered ${attempt.answeredCount}, unanswered ${attempt.unansweredCount}`,
        ).join('\n'),
      );
      lines.push(wrapLine(`  Started ${displayDate(attempt.startedAt)} · submitted ${displayDate(attempt.submittedAt)}`).join('\n'));
      if (data.behaviourAvailable) {
        lines.push(
          wrapLine(
            `  Behaviour: looked away ${attempt.lookedAway}, app switches ${attempt.appSwitches}, face mismatches ${attempt.differentFace}, tab switches ${attempt.tabSwitches}, window blurs ${attempt.windowBlurs}, fullscreen exits ${attempt.fullscreenExits}, risk flag ${flagsText(attempt.riskFlags)}`,
          ).join('\n'),
        );
      }
    }
  }
  lines.push('');
  lines.push('QUESTION STATISTICS');
  for (const question of data.questions) {
    lines.push(
      wrapLine(
        `${question.position + 1}. ${question.prompt} — ${question.type}, ${question.points} pts — attempts ${question.attemptCount}, correct ${question.correctCount}, unanswered ${question.unansweredCount}`,
      ).join('\n'),
    );
  }

  const flat = lines.flatMap((line) => (line.includes('\n') ? line.split('\n') : [line]));
  const perPage = 46;
  const pages: string[][] = [];
  for (let i = 0; i < flat.length; i += perPage) pages.push(flat.slice(i, i + perPage));
  if (pages.length === 0) pages.push(['']);

  const objects: string[] = [];
  // 1 catalog, 2 pages, 3 font, then page/content pairs.
  const pageIds = pages.map((_, index) => 4 + index * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  pages.forEach((pageLines, index) => {
    const pageId = pageIds[index]!;
    const contentId = pageId + 1;
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    const body = [
      'BT',
      '/F1 10 Tf',
      '50 800 Td',
      '14 TL',
      ...pageLines.map((line) => `(${pdfText(line)}) Tj T*`),
      'ET',
    ].join('\n');
    objects[contentId] = `<< /Length ${Buffer.byteLength(body, 'latin1')} >>\nstream\n${body}\nendstream`;
  });

  const chunks: string[] = ['%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'];
  const offsets: number[] = [];
  let size = Buffer.byteLength(chunks[0]!, 'latin1');
  for (let id = 1; id < objects.length; id += 1) {
    const object = objects[id];
    if (!object) continue;
    offsets[id] = size;
    const text = `${id} 0 obj\n${object}\nendobj\n`;
    chunks.push(text);
    size += Buffer.byteLength(text, 'latin1');
  }
  const xrefOffset = size;
  const count = objects.length;
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let id = 1; id < count; id += 1) {
    xref += `${String(offsets[id] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  chunks.push(xref);
  chunks.push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);
  return Buffer.from(chunks.join(''), 'latin1');
}

/** Builds the export file for the chosen format (SN-QZ-001 s7). */
export function buildQuizExport(data: QuizExportData, format: QuizExportFormat): QuizExportFile {
  const body = format === 'docx' ? buildDocx(data) : format === 'xlsx' ? buildXlsx(data) : buildPdf(data);
  return {
    filename: exportFilename(data, format),
    contentType: exportContentType(format),
    body,
  };
}
