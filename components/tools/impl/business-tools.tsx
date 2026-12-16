'use client';

import { useState } from 'react';
import { downloadBlob } from '@/components/tools/download';
import { ToolResultCard } from '@/components/tools/tool-result-card';
import { FormActions, ResultRow, ToolError, ToolField, parseNumber, toolInputClass } from '@/components/tools/tool-ui';
import {
  calculateInvoiceLines,
  calculateLoan,
  calculateProfit,
  calculateVat,
  type InvoiceLineResult,
  type VatMode,
} from '@/modules/tools/calculations/business';
import { formatMoney, formatPercent } from '@/modules/tools/calculations/money';
import { buildTextPdf, type PdfLine } from '@/modules/tools/calculations/pdf';

export function ProfitCalculator() {
  const [cost, setCost] = useState('');
  const [selling, setSelling] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<
    { profit: number; marginPercent: number | null; markupPercent: number | null; isLoss: boolean } | null
  >(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateProfit(parseNumber(cost), parseNumber(selling));
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <ToolField label="Cost price (₦)">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={cost}
              onChange={(event) => setCost(event.target.value)}
              className={toolInputClass}
            />
          </ToolField>
          <ToolField label="Selling price (₦)">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={selling}
              onChange={(event) => setSelling(event.target.value)}
              className={toolInputClass}
            />
          </ToolField>
        </div>
        <ToolError message={error} />
        <FormActions onReset={() => { setCost(''); setSelling(''); setError(null); setResult(null); }} />
      </form>

      {result && (
        <ToolResultCard
          title="Profit result"
          planningNote
          copyText={`${result.isLoss ? 'Loss' : 'Profit'}: ${formatMoney(result.profit)}${result.marginPercent !== null ? `, Margin: ${formatPercent(result.marginPercent)}, Markup: ${formatPercent(result.markupPercent ?? 0)}` : ''}`}
        >
          <ResultRow label={result.isLoss ? 'Loss' : 'Profit'} value={formatMoney(result.profit)} />
          <ResultRow
            label="Margin"
            value={result.marginPercent === null ? 'Not shown (price is zero)' : formatPercent(result.marginPercent)}
          />
          <ResultRow
            label="Markup"
            value={result.markupPercent === null ? 'Not shown (price is zero)' : formatPercent(result.markupPercent)}
          />
        </ToolResultCard>
      )}
    </div>
  );
}

export function VatCalculator() {
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<VatMode>('add');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ net: number; vat: number; total: number } | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateVat(parseNumber(amount), mode);
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult({ net: outcome.value.net, vat: outcome.value.vat, total: outcome.value.total });
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <ToolField label="Amount (₦)">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className={toolInputClass}
          />
        </ToolField>
        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-secondary">VAT mode</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" name="vat-mode" checked={mode === 'add'} onChange={() => setMode('add')} />
              Add 7.5% VAT
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="vat-mode" checked={mode === 'remove'} onChange={() => setMode('remove')} />
              Remove VAT (amount includes VAT)
            </label>
          </div>
        </fieldset>
        <p className="text-xs text-ink-muted">VAT rate is fixed at 7.5%.</p>
        <ToolError message={error} />
        <FormActions onReset={() => { setAmount(''); setMode('add'); setError(null); setResult(null); }} />
      </form>

      {result && (
        <ToolResultCard
          title="VAT result"
          planningNote
          copyText={`Net: ${formatMoney(result.net)}, VAT (7.5%): ${formatMoney(result.vat)}, Total: ${formatMoney(result.total)}`}
        >
          <ResultRow label="Net amount" value={formatMoney(result.net)} />
          <ResultRow label="VAT (7.5%)" value={formatMoney(result.vat)} />
          <ResultRow label="Total" value={formatMoney(result.total)} />
        </ToolResultCard>
      )}
    </div>
  );
}

export function LoanCalculator() {
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('');
  const [months, setMonths] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ monthlyPayment: number; totalRepaid: number; totalInterest: number } | null>(
    null,
  );

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateLoan(parseNumber(principal), parseNumber(rate), parseNumber(months));
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  const reset = () => {
    setPrincipal('');
    setRate('');
    setMonths('');
    setError(null);
    setResult(null);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-3">
          <ToolField label="Principal (₦)">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={principal}
              onChange={(event) => setPrincipal(event.target.value)}
              className={toolInputClass}
            />
          </ToolField>
          <ToolField label="Annual interest rate (%)">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              className={toolInputClass}
            />
          </ToolField>
          <ToolField label="Term (months)">
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={months}
              onChange={(event) => setMonths(event.target.value)}
              className={toolInputClass}
            />
          </ToolField>
        </div>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result && (
        <ToolResultCard
          title="Loan estimate"
          planningNote
          copyText={`Monthly payment: ${formatMoney(result.monthlyPayment)}, Total repaid: ${formatMoney(result.totalRepaid)}, Total interest: ${formatMoney(result.totalInterest)}`}
        >
          <ResultRow label="Monthly payment" value={formatMoney(result.monthlyPayment)} />
          <ResultRow label="Total repaid" value={formatMoney(result.totalRepaid)} />
          <ResultRow label="Total interest" value={formatMoney(result.totalInterest)} />
        </ToolResultCard>
      )}
    </div>
  );
}

type InvoiceLineRow = { description: string; quantity: string; unitPrice: string };
type InvoiceDraft = {
  businessName: string;
  address: string;
  clientName: string;
  invoiceNumber: string;
  date: string;
  notes: string;
};

export function InvoiceGenerator() {
  const emptyLine = (): InvoiceLineRow => ({ description: '', quantity: '1', unitPrice: '' });
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [clientName, setClientName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<InvoiceLineRow[]>([emptyLine()]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ lines: InvoiceLineResult[]; total: number; draft: InvoiceDraft } | null>(
    null,
  );

  function updateLine(index: number, field: keyof InvoiceLineRow, value: string) {
    setLines((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!businessName.trim()) {
      setError('Enter your business name.');
      setResult(null);
      return;
    }
    if (!clientName.trim()) {
      setError('Enter the client name.');
      setResult(null);
      return;
    }
    if (!invoiceNumber.trim()) {
      setError('Enter an invoice number.');
      setResult(null);
      return;
    }
    if (!date.trim()) {
      setError('Enter the invoice date.');
      setResult(null);
      return;
    }
    const outcome = calculateInvoiceLines(
      lines.map((row) => ({
        description: row.description,
        quantity: parseNumber(row.quantity),
        unitPrice: parseNumber(row.unitPrice),
      })),
    );
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult({
      lines: outcome.value.lines,
      total: outcome.value.total,
      draft: {
        businessName: businessName.trim(),
        address: address.trim(),
        clientName: clientName.trim(),
        invoiceNumber: invoiceNumber.trim(),
        date: date.trim(),
        notes: notes.trim(),
      },
    });
  }

  function downloadPdf() {
    if (!result) return;
    const { draft } = result;
    const pdfLines: PdfLine[] = [
      { text: 'INVOICE', size: 24, bold: true, gapAfter: 6 },
      { text: draft.businessName, size: 13, bold: true },
      ...draft.address.split('\n').filter((line) => line.trim()).map((text) => ({ text })),
      { text: `Invoice number: ${draft.invoiceNumber}` },
      { text: `Date: ${draft.date}`, gapAfter: 8 },
      { text: `Bill to: ${draft.clientName}`, bold: true, gapAfter: 8 },
      ...result.lines.flatMap((line) => [
        { text: line.description, bold: true },
        {
          text: `${line.quantity} x ${formatMoney(line.unitPrice)} = ${formatMoney(line.lineTotal)}`,
          gapAfter: 4,
        },
      ]),
      { text: `Total: ${formatMoney(result.total)}`, size: 13, bold: true, gapAfter: 8 },
      ...(draft.notes
        ? [{ text: 'Notes', bold: true }, ...draft.notes.split('\n').map((text) => ({ text }))]
        : []),
    ];
    const safeName = draft.invoiceNumber.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'invoice';
    downloadBlob(buildTextPdf(pdfLines), `invoice-${safeName}.pdf`, 'application/pdf');
  }

  function reset() {
    setBusinessName('');
    setAddress('');
    setClientName('');
    setInvoiceNumber('');
    setDate('');
    setNotes('');
    setLines([emptyLine()]);
    setError(null);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <ToolField label="Business name">
            <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Client name">
            <input value={clientName} onChange={(e) => setClientName(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Invoice number">
            <input
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="Typed by you, for example INV-001"
              className={toolInputClass}
            />
          </ToolField>
          <ToolField label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={toolInputClass} />
          </ToolField>
        </div>
        <ToolField label="Business address">
          <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className={toolInputClass} />
        </ToolField>

        <fieldset className="space-y-3">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Line items</legend>
          {lines.map((row, index) => (
            <div key={index} className="grid gap-3 rounded-2xl border border-white/10 p-3 sm:grid-cols-[2fr_0.7fr_1fr_auto] sm:items-end">
              <ToolField label="Description">
                <input
                  value={row.description}
                  onChange={(e) => updateLine(index, 'description', e.target.value)}
                  className={toolInputClass}
                />
              </ToolField>
              <ToolField label="Quantity">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={row.quantity}
                  onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                  className={toolInputClass}
                />
              </ToolField>
              <ToolField label="Unit price (₦)">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={row.unitPrice}
                  onChange={(e) => updateLine(index, 'unitPrice', e.target.value)}
                  className={toolInputClass}
                />
              </ToolField>
              <button
                type="button"
                onClick={() => setLines((rows) => (rows.length <= 1 ? rows : rows.filter((_, i) => i !== index)))}
                className="mb-1 rounded-full border border-surface-line px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setLines((rows) => [...rows, emptyLine()])}
            className="text-xs font-semibold text-violet-accent hover:underline"
          >
            + Add line item
          </button>
        </fieldset>

        <ToolField label="Notes (optional)">
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={toolInputClass} />
        </ToolField>
        <ToolError message={error} />
        <FormActions onReset={reset} submitLabel="Create invoice" />
        <p className="text-xs text-ink-muted">
          The PDF is made in your browser. Nothing is uploaded or saved to SkillNation. The invoice number is
          typed by you and is not a platform sequence.
        </p>
      </form>

      {result && (
        <ToolResultCard
          title="Invoice"
          copyText={`Invoice ${result.draft.invoiceNumber} for ${result.draft.clientName}: ${formatMoney(result.total)}`}
        >
          <div className="space-y-1 text-sm">
            <p className="font-bold text-ink-primary">{result.draft.businessName}</p>
            {result.draft.address && (
              <p className="whitespace-pre-line text-ink-secondary">{result.draft.address}</p>
            )}
            <p className="text-ink-secondary">
              Invoice {result.draft.invoiceNumber} · {result.draft.date}
            </p>
            <p className="text-ink-secondary">Bill to: {result.draft.clientName}</p>
          </div>
          <ul className="mt-3 space-y-1 border-t border-white/10 pt-3 text-sm">
            {result.lines.map((line, index) => (
              <li key={index} className="flex flex-wrap justify-between gap-2">
                <span>
                  {line.description} <span className="text-ink-muted">({line.quantity} × {formatMoney(line.unitPrice)})</span>
                </span>
                <span className="font-semibold">{formatMoney(line.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <ResultRow label="Invoice total" value={formatMoney(result.total)} />
          {result.draft.notes && (
            <p className="mt-2 whitespace-pre-line text-xs text-ink-secondary">{result.draft.notes}</p>
          )}
          <div className="mt-4">
            <button type="button" onClick={downloadPdf} className="btn-primary !px-4 !py-2 text-sm">
              Download PDF
            </button>
          </div>
        </ToolResultCard>
      )}
    </div>
  );
}
