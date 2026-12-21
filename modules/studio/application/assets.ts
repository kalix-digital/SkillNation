import type { StudioResult } from '../domain/studio';

/**
 * Studio upload pipeline (SN-FS-STU-001 F15, SN-DSS-001 §8, SN-TEST-310).
 *
 * Checks the file signature (not the extension or MIME header), the size and pixel limits, reads
 * the dimensions from the file header and strips embedded metadata (EXIF/XMP, PNG text chunks,
 * WebP EXIF/XMP chunks) before the bytes reach private storage. The service-role upload itself
 * stays in the storage adapter. JPEG EXIF orientation is stripped with the metadata; oriented
 * display is handled by the canvas decoder in P16-3.
 */

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const MAX_DIMENSION = 6000;
export const MAX_ACCOUNT_ASSET_BYTES = 200 * 1024 * 1024;

export type StudioImageMime = 'image/png' | 'image/jpeg' | 'image/webp';
export type StudioImageExt = 'png' | 'jpg' | 'webp';

export type ValidatedUpload = {
  mime: StudioImageMime;
  ext: StudioImageExt;
  width: number;
  height: number;
  bytes: Uint8Array<ArrayBuffer>;
  originalBytes: number;
};

const MIME_EXT: Record<StudioImageMime, StudioImageExt> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function u32be(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) * 0x1000000 +
      ((bytes[offset + 1] ?? 0) << 16) +
      ((bytes[offset + 2] ?? 0) << 8) +
      (bytes[offset + 3] ?? 0)) >>>
    0
  );
}

function u16be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
}

function u16le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) +
      ((bytes[offset + 1] ?? 0) << 8) +
      ((bytes[offset + 2] ?? 0) << 16) +
      ((bytes[offset + 3] ?? 0) * 0x1000000)) >>>
    0
  );
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += String.fromCharCode(bytes[offset + i] ?? 0);
  return out;
}

export function detectImageMime(bytes: Uint8Array): StudioImageMime | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

function readPngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24 || ascii(bytes, 12, 4) !== 'IHDR') return null;
  return { width: u32be(bytes, 16), height: u32be(bytes, 20) };
}

function readJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    let marker = bytes[offset + 1] ?? 0;
    while (marker === 0xff) {
      offset += 1;
      marker = bytes[offset + 1] ?? 0;
    }
    offset += 2;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return null;
    const length = u16be(bytes, offset);
    if (length < 2) return null;
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (offset + 7 > bytes.length) return null;
      return { height: u16be(bytes, offset + 3), width: u16be(bytes, offset + 5) };
    }
    offset += length;
  }
  return null;
}

function readWebpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 30) return null;
  const chunk = ascii(bytes, 12, 4);
  if (chunk === 'VP8X') {
    const w = 1 + ((bytes[24] ?? 0) | ((bytes[25] ?? 0) << 8) | ((bytes[26] ?? 0) << 16));
    const h = 1 + ((bytes[27] ?? 0) | ((bytes[28] ?? 0) << 8) | ((bytes[29] ?? 0) << 16));
    return { width: w, height: h };
  }
  if (chunk === 'VP8 ') {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
    return { width: u16le(bytes, 26) & 0x3fff, height: u16le(bytes, 28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    if (bytes[20] !== 0x2f) return null;
    const bits = u32le(bytes, 21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

export function readImageDimensions(
  bytes: Uint8Array,
  mime: StudioImageMime,
): { width: number; height: number } | null {
  if (mime === 'image/png') return readPngDimensions(bytes);
  if (mime === 'image/jpeg') return readJpegDimensions(bytes);
  return readWebpDimensions(bytes);
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function stripPngMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const drop = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = u32be(bytes, offset);
    const end = offset + 12 + length;
    if (end > bytes.length) return new Uint8Array(bytes);
    const type = ascii(bytes, offset + 4, 4);
    if (!drop.has(type)) parts.push(bytes.subarray(offset, end));
    offset = end;
  }
  if (offset !== bytes.length) parts.push(bytes.subarray(offset));
  return concat(parts);
}

function stripJpegMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xda) {
      parts.push(bytes.subarray(offset));
      offset = bytes.length;
      break;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(bytes.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    const length = u16be(bytes, offset + 2);
    const end = offset + 2 + length;
    if (length < 2 || end > bytes.length) {
      parts.push(bytes.subarray(offset));
      offset = bytes.length;
      break;
    }
    // Drop APP1 (EXIF/XMP) and APP13 (IPTC); keep APP2 (ICC profile) and APP0 (JFIF).
    if (marker !== 0xe1 && marker !== 0xed) parts.push(bytes.subarray(offset, end));
    offset = end;
  }
  if (offset < bytes.length && !parts.some((p) => p === bytes.subarray(offset))) {
    parts.push(bytes.subarray(offset));
  }
  return concat(parts);
}

function stripWebpMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const keep: Uint8Array[] = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const fourcc = ascii(bytes, offset, 4);
    const size = u32le(bytes, offset + 4);
    const padded = size + (size % 2);
    const end = offset + 8 + padded;
    if (end > bytes.length) break;
    if (fourcc !== 'EXIF' && fourcc !== 'XMP ') keep.push(bytes.subarray(offset, end));
    offset = end;
  }
  const body = concat(keep);
  const out = new Uint8Array(new ArrayBuffer(12 + body.length));
  out.set(bytes.subarray(0, 12), 0);
  out.set(body, 12);
  const riffSize = 4 + body.length;
  out[4] = riffSize & 0xff;
  out[5] = (riffSize >> 8) & 0xff;
  out[6] = (riffSize >> 16) & 0xff;
  out[7] = (riffSize >>> 24) & 0xff;
  return out;
}

export function stripImageMetadata(bytes: Uint8Array, mime: StudioImageMime): Uint8Array<ArrayBuffer> {
  if (mime === 'image/png') return stripPngMetadata(bytes);
  if (mime === 'image/jpeg') return stripJpegMetadata(bytes);
  return stripWebpMetadata(bytes);
}

export function validateAssetUpload(input: {
  bytes: Uint8Array;
  declaredMime?: string | null;
}): StudioResult<ValidatedUpload> {
  const bytes = input.bytes;
  if (bytes.length === 0) {
    return { ok: false, code: 'validation_failed', message: 'The file is empty.' };
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, code: 'upload_too_large', message: 'Images must be 20 MB or smaller.' };
  }
  const mime = detectImageMime(bytes);
  if (!mime) {
    return {
      ok: false,
      code: 'upload_type_not_allowed',
      message: 'Only PNG, JPEG and WebP images are accepted.',
    };
  }
  if (input.declaredMime && input.declaredMime !== mime) {
    return {
      ok: false,
      code: 'upload_type_not_allowed',
      message: 'The file contents do not match the declared image type.',
    };
  }
  const dims = readImageDimensions(bytes, mime);
  if (!dims || dims.width < 1 || dims.height < 1) {
    return { ok: false, code: 'validation_failed', message: 'The image could not be read.' };
  }
  if (dims.width > MAX_DIMENSION || dims.height > MAX_DIMENSION) {
    return { ok: false, code: 'image_too_large', message: 'Images must be 6000 px or smaller on each side.' };
  }
  const cleaned = stripImageMetadata(bytes, mime);
  return {
    ok: true,
    value: {
      mime,
      ext: MIME_EXT[mime],
      width: dims.width,
      height: dims.height,
      bytes: cleaned,
      originalBytes: bytes.length,
    },
  };
}
