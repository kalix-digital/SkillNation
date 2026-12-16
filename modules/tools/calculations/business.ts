import { roundHalfUp } from './money';
import { fail, ok, type CalcResult } from './result';

/** SN-FS-TOOLS-001 §6.2 rows 6–9: profit, VAT, loan and invoice totals. */
export const VAT_RATE = 0.075;

export type ProfitResult = {
  profit: number;
  marginPercent: number | null;
  markupPercent: number | null;
  isLoss: boolean;
};

export function calculateProfit(costPrice: number, sellingPrice: number): CalcResult<ProfitResult> {
  if (
    !Number.isFinite(costPrice) ||
    !Number.isFinite(sellingPrice) ||
    costPrice < 0 ||
    sellingPrice < 0
  ) {
    return fail('Cost price and selling price must be zero or more.');
  }
  const profit = roundHalfUp(sellingPrice - costPrice, 2);
  const percentageAllowed = costPrice > 0 && sellingPrice > 0;
  return ok({
    profit,
    marginPercent: percentageAllowed
      ? roundHalfUp(((sellingPrice - costPrice) / sellingPrice) * 100, 2)
      : null,
    markupPercent: percentageAllowed
      ? roundHalfUp(((sellingPrice - costPrice) / costPrice) * 100, 2)
      : null,
    isLoss: sellingPrice < costPrice,
  });
}

export type VatMode = 'add' | 'remove';
export type VatResult = { net: number; vat: number; total: number; ratePercent: number };

export function calculateVat(amount: number, mode: VatMode): CalcResult<VatResult> {
  if (mode !== 'add' && mode !== 'remove') return fail('Choose add VAT or remove VAT.');
  if (!Number.isFinite(amount) || amount < 0) return fail('Amount must be zero or more.');
  if (mode === 'add') {
    const net = roundHalfUp(amount, 2);
    const vat = roundHalfUp(amount * VAT_RATE, 2);
    return ok({ net, vat, total: roundHalfUp(net + vat, 2), ratePercent: 7.5 });
  }
  const total = roundHalfUp(amount, 2);
  const net = roundHalfUp(amount / (1 + VAT_RATE), 2);
  return ok({ net, vat: roundHalfUp(total - net, 2), total, ratePercent: 7.5 });
}

export type LoanResult = { monthlyPayment: number; totalRepaid: number; totalInterest: number };

export function calculateLoan(
  principal: number,
  annualRatePercent: number,
  months: number,
): CalcResult<LoanResult> {
  if (!Number.isFinite(principal) || principal <= 0) return fail('Principal must be more than zero.');
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0) {
    return fail('Interest rate must be zero or more.');
  }
  if (!Number.isInteger(months) || months < 1) {
    return fail('Term must be a whole number of at least 1 month.');
  }
  const monthlyRate = annualRatePercent / 12 / 100;
  const exactPayment =
    monthlyRate === 0
      ? principal / months
      : (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
  const monthlyPayment = roundHalfUp(exactPayment, 2);
  const totalRepaid = roundHalfUp(exactPayment * months, 2);
  return ok({
    monthlyPayment,
    totalRepaid,
    totalInterest: roundHalfUp(totalRepaid - principal, 2),
  });
}

export type InvoiceLineInput = { description: string; quantity: number; unitPrice: number };
export type InvoiceLineResult = { description: string; quantity: number; unitPrice: number; lineTotal: number };

export function calculateInvoiceLines(
  lines: InvoiceLineInput[],
): CalcResult<{ lines: InvoiceLineResult[]; total: number }> {
  if (!Array.isArray(lines) || lines.length === 0) return fail('Add at least one line item.');
  const results: InvoiceLineResult[] = [];
  let total = 0;
  for (const line of lines) {
    const description = String(line.description ?? '').trim();
    if (!description) return fail('Each line item needs a description.');
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      return fail('Quantity must be more than zero.');
    }
    if (!Number.isFinite(line.unitPrice) || line.unitPrice < 0) {
      return fail('Unit price must be zero or more.');
    }
    const lineTotal = roundHalfUp(line.quantity * line.unitPrice, 2);
    total += lineTotal;
    results.push({
      description,
      quantity: line.quantity,
      unitPrice: roundHalfUp(line.unitPrice, 2),
      lineTotal,
    });
  }
  return ok({ lines: results, total: roundHalfUp(total, 2) });
}
