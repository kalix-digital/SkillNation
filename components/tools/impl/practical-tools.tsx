'use client';

import { useState } from 'react';
import { ToolResultCard } from '@/components/tools/tool-result-card';
import { FormActions, ResultRow, ToolError, ToolField, parseNumber, toolInputClass } from '@/components/tools/tool-ui';
import { formatMoney, formatPercent } from '@/modules/tools/calculations/money';
import {
  CONCRETE_RATIOS,
  calculateConstruction,
  calculateFarmProfit,
  calculatePaint,
} from '@/modules/tools/calculations/practical';

export function PaintCalculator() {
  const [perimeter, setPerimeter] = useState('');
  const [height, setHeight] = useState('');
  const [coats, setCoats] = useState('1');
  const [deductions, setDeductions] = useState('0');
  const [coverage, setCoverage] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    wallArea: number;
    paintedArea: number;
    litres: number;
    packs: { size: number; count: number }[];
    packLitres: number;
  } | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculatePaint({
      perimeter: parseNumber(perimeter),
      height: parseNumber(height),
      coats: parseNumber(coats),
      deductions: parseNumber(deductions),
      coverage: parseNumber(coverage),
    });
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  const reset = () => {
    setPerimeter('');
    setHeight('');
    setCoats('1');
    setDeductions('0');
    setCoverage('10');
    setError(null);
    setResult(null);
  };

  const packText = result
    ? result.packs.length === 0
      ? 'No paint needed'
      : result.packs.map((pack) => `${pack.count} × ${pack.size} L`).join(', ')
    : '';

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <ToolField label="Room perimeter (m)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={perimeter} onChange={(e) => setPerimeter(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Wall height (m)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={height} onChange={(e) => setHeight(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Number of coats">
            <input type="number" inputMode="numeric" min="1" step="1" value={coats} onChange={(e) => setCoats(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Deductions (m²)" hint="Total area of doors and windows you will not paint.">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={deductions} onChange={(e) => setDeductions(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Coverage (m² per litre)" hint="Default 10 m²/L. Check your paint tin.">
            <input type="number" inputMode="decimal" min="0.1" step="0.1" value={coverage} onChange={(e) => setCoverage(e.target.value)} className={toolInputClass} />
          </ToolField>
        </div>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result && (
        <ToolResultCard
          title="Paint estimate"
          planningNote
          copyText={`Painted area: ${result.paintedArea} m², paint needed: ${result.litres.toFixed(1)} L, suggested packs: ${packText}`}
        >
          <ResultRow label="Wall area" value={`${result.wallArea.toFixed(2)} m²`} />
          <ResultRow label="Painted area" value={`${result.paintedArea.toFixed(2)} m²`} />
          <ResultRow label="Paint needed" value={`${result.litres.toFixed(1)} L`} />
          <ResultRow label="Suggested packs" value={`${packText} (${result.packLitres.toFixed(1)} L)`} />
          <p className="mt-3 text-xs text-ink-muted">Litres are rounded up to the nearest 0.5 L.</p>
        </ToolResultCard>
      )}
    </div>
  );
}

export function FarmProfitCalculator() {
  const [area, setArea] = useState('');
  const [yieldKg, setYieldKg] = useState('');
  const [pricePerKg, setPricePerKg] = useState('');
  const [seed, setSeed] = useState('0');
  const [fertiliser, setFertiliser] = useState('0');
  const [labour, setLabour] = useState('0');
  const [transport, setTransport] = useState('0');
  const [other, setOther] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    revenue: number;
    totalCost: number;
    profit: number;
    isLoss: boolean;
    marginPercent: number;
    profitPerHectare: number | null;
  } | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateFarmProfit({
      area: area.trim() === '' ? undefined : parseNumber(area),
      yieldKg: parseNumber(yieldKg),
      pricePerKg: parseNumber(pricePerKg),
      costs: {
        seed: parseNumber(seed),
        fertiliser: parseNumber(fertiliser),
        labour: parseNumber(labour),
        transport: parseNumber(transport),
        other: parseNumber(other),
      },
    });
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  const reset = () => {
    setArea('');
    setYieldKg('');
    setPricePerKg('');
    setSeed('0');
    setFertiliser('0');
    setLabour('0');
    setTransport('0');
    setOther('0');
    setError(null);
    setResult(null);
  };

  const costField = (label: string, value: string, set: (value: string) => void) => (
    <ToolField label={label}>
      <input type="number" inputMode="decimal" min="0" step="0.01" value={value} onChange={(e) => set(e.target.value)} className={toolInputClass} />
    </ToolField>
  );

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-3">
          <ToolField label="Farm area (hectares, optional)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={area} onChange={(e) => setArea(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Yield (kg)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={yieldKg} onChange={(e) => setYieldKg(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Selling price (₦ per kg)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={pricePerKg} onChange={(e) => setPricePerKg(e.target.value)} className={toolInputClass} />
          </ToolField>
        </div>
        <div className="grid gap-3 min-[480px]:grid-cols-3">
          {costField('Seed (₦)', seed, setSeed)}
          {costField('Fertiliser (₦)', fertiliser, setFertiliser)}
          {costField('Labour (₦)', labour, setLabour)}
          {costField('Transport (₦)', transport, setTransport)}
          {costField('Other costs (₦)', other, setOther)}
        </div>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result && (
        <ToolResultCard
          title="Farm profit estimate"
          planningNote
          copyText={`Revenue: ${formatMoney(result.revenue)}, Total cost: ${formatMoney(result.totalCost)}, ${result.isLoss ? 'Loss' : 'Profit'}: ${formatMoney(result.profit)}, Margin: ${formatPercent(result.marginPercent)}${result.profitPerHectare !== null ? `, Profit per hectare: ${formatMoney(result.profitPerHectare)}` : ''}`}
        >
          <ResultRow label="Revenue" value={formatMoney(result.revenue)} />
          <ResultRow label="Total cost" value={formatMoney(result.totalCost)} />
          <ResultRow label={result.isLoss ? 'Loss' : 'Profit'} value={formatMoney(result.profit)} />
          <ResultRow label="Margin" value={formatPercent(result.marginPercent)} />
          {result.profitPerHectare !== null && (
            <ResultRow label="Profit per hectare" value={formatMoney(result.profitPerHectare)} />
          )}
        </ToolResultCard>
      )}
    </div>
  );
}

export function ConstructionMaterialEstimator() {
  const [element, setElement] = useState('concrete-mix');
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [thickness, setThickness] = useState('');
  const [ratio, setRatio] = useState('1:2:4');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    wetVolume: number;
    dryVolume: number;
    cementBags: number;
    sandM3: number;
    gravelM3: number;
    ratio: string;
  } | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateConstruction({
      length: parseNumber(length),
      width: parseNumber(width),
      thickness: parseNumber(thickness),
      ratio,
    });
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  const reset = () => {
    setElement('concrete-mix');
    setLength('');
    setWidth('');
    setThickness('');
    setRatio('1:2:4');
    setError(null);
    setResult(null);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <ToolField label="Element">
            <select value={element} onChange={(e) => setElement(e.target.value)} className={toolInputClass}>
              <option value="concrete-mix">Concrete mix (slab or volume)</option>
            </select>
          </ToolField>
          <ToolField label="Mix ratio">
            <select value={ratio} onChange={(e) => setRatio(e.target.value)} className={toolInputClass}>
              {CONCRETE_RATIOS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.key} (cement : sand : gravel)
                </option>
              ))}
            </select>
          </ToolField>
          <ToolField label="Length (m)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={length} onChange={(e) => setLength(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Width (m)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={width} onChange={(e) => setWidth(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Thickness (m)">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={thickness} onChange={(e) => setThickness(e.target.value)} className={toolInputClass} />
          </ToolField>
        </div>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result && (
        <ToolResultCard
          title="Material estimate"
          planningNote
          copyText={`Mix ${result.ratio}: wet volume ${result.wetVolume} m³, dry volume ${result.dryVolume} m³, cement ${result.cementBags} bags (50 kg), sand ${result.sandM3} m³, gravel ${result.gravelM3} m³`}
        >
          <ResultRow label="Mix ratio" value={result.ratio} />
          <ResultRow label="Wet volume" value={`${result.wetVolume} m³`} />
          <ResultRow label="Dry volume" value={`${result.dryVolume} m³`} />
          <ResultRow label="Cement (50 kg bags)" value={`${result.cementBags} ${result.cementBags === 1 ? 'bag' : 'bags'}`} />
          <ResultRow label="Sand" value={`${result.sandM3.toFixed(1)} m³`} />
          <ResultRow label="Gravel" value={`${result.gravelM3.toFixed(1)} m³`} />
          <p className="mt-3 text-xs text-ink-muted">
            Dry volume uses a factor of 1.54. Local practice varies. Check with your supplier before you buy.
          </p>
        </ToolResultCard>
      )}
    </div>
  );
}
