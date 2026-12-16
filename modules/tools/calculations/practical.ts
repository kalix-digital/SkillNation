import { roundHalfUp } from './money';
import { fail, ok, type CalcResult } from './result';

/** SN-FS-TOOLS-001 §6.6 rows 18–20: paint, farm profit and construction material rules. */
export type PaintResult = {
  wallArea: number;
  paintedArea: number;
  litres: number;
  packs: { size: number; count: number }[];
  packLitres: number;
};

export function calculatePaint(input: {
  perimeter: number;
  height: number;
  coats: number;
  deductions: number;
  coverage: number;
}): CalcResult<PaintResult> {
  const { perimeter, height, coats, deductions, coverage } = input;
  if (![perimeter, height, deductions, coverage].every((value) => Number.isFinite(value))) {
    return fail('Enter valid numbers for the room and coverage.');
  }
  if (perimeter <= 0 || height <= 0) return fail('Perimeter and wall height must be more than zero.');
  if (!Number.isInteger(coats) || coats < 1) return fail('Coats must be a whole number of at least 1.');
  if (deductions < 0) return fail('Deductions must be zero or more.');
  if (coverage <= 0) return fail('Coverage must be more than zero.');
  const wallArea = perimeter * height;
  if (deductions > wallArea) return fail('Deductions cannot be more than the wall area.');
  const paintedArea = roundHalfUp((wallArea - deductions) * coats, 2);
  const litres = paintedArea === 0 ? 0 : Math.ceil((paintedArea / coverage) * 2 - 1e-9) / 2;
  const packs: { size: number; count: number }[] = [];
  let remaining = litres;
  for (const size of [20, 10, 4]) {
    const count = size === 4 ? Math.ceil(remaining / size - 1e-9) : Math.floor(remaining / size);
    if (count > 0) {
      packs.push({ size, count });
      remaining = roundHalfUp(remaining - size * count, 2);
    }
  }
  const packLitres = packs.reduce((sum, pack) => sum + pack.size * pack.count, 0);
  return ok({ wallArea: roundHalfUp(wallArea, 2), paintedArea, litres, packs, packLitres });
}

export type FarmCosts = {
  seed: number;
  fertiliser: number;
  labour: number;
  transport: number;
  other: number;
};

export function calculateFarmProfit(input: {
  area?: number;
  yieldKg: number;
  pricePerKg: number;
  costs: FarmCosts;
}): CalcResult<{
  revenue: number;
  totalCost: number;
  profit: number;
  isLoss: boolean;
  marginPercent: number;
  profitPerHectare: number | null;
}> {
  const { area, yieldKg, pricePerKg, costs } = input;
  const costValues = [costs.seed, costs.fertiliser, costs.labour, costs.transport, costs.other];
  if (!Number.isFinite(yieldKg) || yieldKg < 0) return fail('Yield must be zero or more.');
  if (!Number.isFinite(pricePerKg) || pricePerKg < 0) return fail('Selling price must be zero or more.');
  if (costValues.some((value) => !Number.isFinite(value) || value < 0)) {
    return fail('Each cost line must be zero or more.');
  }
  if (area !== undefined && (!Number.isFinite(area) || area < 0)) {
    return fail('Farm area must be zero or more.');
  }
  const revenue = roundHalfUp(yieldKg * pricePerKg, 2);
  if (revenue === 0) return fail('Revenue must be more than zero to work out margin.');
  const totalCost = roundHalfUp(costValues.reduce((sum, value) => sum + value, 0), 2);
  const profit = roundHalfUp(revenue - totalCost, 2);
  return ok({
    revenue,
    totalCost,
    profit,
    isLoss: profit < 0,
    marginPercent: roundHalfUp((profit / revenue) * 100, 2),
    profitPerHectare: area !== undefined && area > 0 ? roundHalfUp(profit / area, 2) : null,
  });
}

export const CONCRETE_RATIOS: { key: string; parts: [number, number, number] }[] = [
  { key: '1:2:4', parts: [1, 2, 4] },
  { key: '1:3:5', parts: [1, 3, 5] },
  { key: '1:1.5:3', parts: [1, 1.5, 3] },
];

export type ConstructionResult = {
  wetVolume: number;
  dryVolume: number;
  cementBags: number;
  sandM3: number;
  gravelM3: number;
  ratio: string;
};

export function calculateConstruction(input: {
  length: number;
  width: number;
  thickness: number;
  ratio: string;
}): CalcResult<ConstructionResult> {
  const { length, width, thickness, ratio } = input;
  if (![length, width, thickness].every((value) => Number.isFinite(value))) {
    return fail('Enter valid length, width and thickness in metres.');
  }
  if (length <= 0 || width <= 0 || thickness <= 0) {
    return fail('Length, width and thickness must be more than zero.');
  }
  const spec = CONCRETE_RATIOS.find((item) => item.key === ratio);
  if (!spec) return fail('Choose a supported mix ratio.');
  const wetVolume = length * width * thickness;
  const dryVolume = wetVolume * 1.54;
  const [cementPart, sandPart, gravelPart] = spec.parts;
  const sum = cementPart + sandPart + gravelPart;
  const cementVolume = (dryVolume * cementPart) / sum;
  const sandVolume = (dryVolume * sandPart) / sum;
  const gravelVolume = (dryVolume * gravelPart) / sum;
  return ok({
    wetVolume: roundHalfUp(wetVolume, 4),
    dryVolume: roundHalfUp(dryVolume, 4),
    cementBags: Math.ceil(cementVolume / 0.0347 - 1e-9),
    sandM3: Math.ceil(sandVolume * 10 - 1e-9) / 10,
    gravelM3: Math.ceil(gravelVolume * 10 - 1e-9) / 10,
    ratio: spec.key,
  });
}
