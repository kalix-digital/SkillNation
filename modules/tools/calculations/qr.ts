import { fail, ok, type CalcResult } from './result';

/**
 * Small QR Code encoder for the QR Code Generator (SN-FS-TOOLS-001 §6.3 row 12).
 * Byte mode, error correction level M, versions 1–6 (up to 106 UTF-8 bytes). It implements the
 * ISO/IEC 18004 steps: data bit stream, Reed–Solomon ECC, block interleave, function patterns,
 * data placement and format information. Encoding runs on the device.
 */
export type QrMatrix = {
  text: string;
  version: number;
  size: number;
  modules: boolean[][];
};

type VersionSpec = {
  version: number;
  size: number;
  dataCodewords: number;
  blocks: number;
  blockDataLen: number;
  eccPerBlock: number;
  alignment: number[];
};

const VERSIONS: VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 16, blocks: 1, blockDataLen: 16, eccPerBlock: 10, alignment: [] },
  { version: 2, size: 25, dataCodewords: 28, blocks: 1, blockDataLen: 28, eccPerBlock: 16, alignment: [6, 18] },
  { version: 3, size: 29, dataCodewords: 44, blocks: 1, blockDataLen: 44, eccPerBlock: 26, alignment: [6, 22] },
  { version: 4, size: 33, dataCodewords: 64, blocks: 2, blockDataLen: 32, eccPerBlock: 18, alignment: [6, 26] },
  { version: 5, size: 37, dataCodewords: 86, blocks: 2, blockDataLen: 43, eccPerBlock: 24, alignment: [6, 30] },
  { version: 6, size: 41, dataCodewords: 108, blocks: 4, blockDataLen: 27, eccPerBlock: 16, alignment: [6, 34] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = value;
    GF_LOG[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255] ?? 0;
}

function gfMul(first: number, second: number): number {
  if (first === 0 || second === 0) return 0;
  return GF_EXP[(GF_LOG[first] ?? 0) + (GF_LOG[second] ?? 0)] ?? 0;
}

function rsGenerator(degree: number): number[] {
  let poly: number[] = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] = (next[j] ?? 0) ^ (poly[j] ?? 0);
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j] ?? 0, GF_EXP[i] ?? 0);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], degree: number): number[] {
  const generator = rsGenerator(degree);
  const result = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ (result.shift() ?? 0);
    result.push(0);
    for (let i = 0; i < degree; i += 1) {
      result[i] = (result[i] ?? 0) ^ gfMul(generator[i + 1] ?? 0, factor);
    }
  }
  return result;
}

export function encodeQr(text: string): CalcResult<QrMatrix> {
  if (typeof text !== 'string' || text.trim() === '') return fail('Enter text or a URL to encode.');
  const bytes = Array.from(new TextEncoder().encode(text));
  const spec = VERSIONS.find((item) => bytes.length <= item.dataCodewords - 2);
  if (!spec) return fail('Text is too long for this QR generator. Use 106 bytes or fewer.');

  const bits: number[] = [];
  const pushBits = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const byte of bytes) pushBits(byte, 8);
  const capacityBits = spec.dataCodewords * 8;
  const terminator = Math.min(4, capacityBits - bits.length);
  for (let i = 0; i < terminator; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | (bits[i + j] ?? 0);
    data.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIndex = 0;
  while (data.length < spec.dataCodewords) {
    data.push(padBytes[padIndex % 2] ?? 0);
    padIndex += 1;
  }

  const dataBlocks: number[][] = [];
  const eccBlocks: number[][] = [];
  for (let block = 0; block < spec.blocks; block += 1) {
    const slice = data.slice(block * spec.blockDataLen, (block + 1) * spec.blockDataLen);
    dataBlocks.push(slice);
    eccBlocks.push(rsRemainder(slice, spec.eccPerBlock));
  }
  const codewords: number[] = [];
  for (let i = 0; i < spec.blockDataLen; i += 1) {
    for (const block of dataBlocks) codewords.push(block[i] ?? 0);
  }
  for (let i = 0; i < spec.eccPerBlock; i += 1) {
    for (const block of eccBlocks) codewords.push(block[i] ?? 0);
  }

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const setFunction = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    modules[y]![x] = dark;
    isFunction[y]![x] = true;
  };

  const finderPositions: [number, number][] = [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ];
  for (const [fx, fy] of finderPositions) {
    for (let dy = -1; dy <= 7; dy += 1) {
      for (let dx = -1; dx <= 7; dx += 1) {
        const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
        const dark = inside && Math.max(Math.abs(dx - 3), Math.abs(dy - 3)) !== 2;
        setFunction(fx + dx, fy + dy, dark);
      }
    }
  }
  for (let i = 8; i < size - 8; i += 1) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }
  for (const cy of spec.alignment) {
    for (const cx of spec.alignment) {
      if (isFunction[cy]?.[cx]) continue;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          setFunction(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  // ECC level M (format bits 00) and mask pattern 0.
  let formatRemainder = 0;
  for (let i = 0; i < 10; i += 1) formatRemainder = (formatRemainder << 1) ^ ((formatRemainder >>> 9) * 0x537);
  const formatBits = ((0 << 10) | formatRemainder) ^ 0x5412;
  const formatBit = (index: number) => ((formatBits >>> index) & 1) !== 0;
  for (let i = 0; i <= 5; i += 1) setFunction(8, i, formatBit(i));
  setFunction(8, 7, formatBit(6));
  setFunction(8, 8, formatBit(7));
  setFunction(7, 8, formatBit(8));
  for (let i = 9; i < 15; i += 1) setFunction(14 - i, 8, formatBit(i));
  for (let i = 0; i < 8; i += 1) setFunction(size - 1 - i, 8, formatBit(i));
  for (let i = 8; i < 15; i += 1) setFunction(8, size - 15 + i, formatBit(i));
  setFunction(8, size - 8, true);

  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vertical = 0; vertical < size; vertical += 1) {
      for (let offset = 0; offset < 2; offset += 1) {
        const x = right - offset;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vertical : vertical;
        if (!isFunction[y]?.[x]) {
          let dark = false;
          if (bitIndex < totalBits) {
            dark = (((codewords[bitIndex >>> 3] ?? 0) >>> (7 - (bitIndex & 7))) & 1) === 1;
          }
          bitIndex += 1;
          const mask = (x + y) % 2 === 0;
          modules[y]![x] = dark !== mask;
        }
      }
    }
  }

  return ok({ text, version: spec.version, size, modules });
}

export function qrToSvg(matrix: QrMatrix, quietZone = 4): string {
  const dimension = matrix.size + quietZone * 2;
  const paths: string[] = [];
  for (let y = 0; y < matrix.size; y += 1) {
    for (let x = 0; x < matrix.size; x += 1) {
      if (matrix.modules[y]?.[x]) paths.push(`M${x + quietZone},${y + quietZone}h1v1h-1z`);
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dimension} ${dimension}" ` +
    `shape-rendering="crispEdges" role="img" aria-label="QR code">` +
    `<rect width="${dimension}" height="${dimension}" fill="#ffffff"/>` +
    `<path d="${paths.join('')}" fill="#000000"/></svg>`
  );
}
