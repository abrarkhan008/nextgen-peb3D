import { useMemo, useState } from 'react';
import { Calculator, Eye, EyeOff, Layers, Paintbrush, Search } from 'lucide-react';
import { BRACING_LOCATION_LABELS } from '../../engine/presets';
import type { BomCategory, EstimationResult, ProjectInputs } from '../../types/peb';
import { formatMoney } from '../../utils/format';

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
}

const CAT_LABELS: Record<'all' | BomCategory, string> = {
  all: 'All',
  main_frames: 'Main Frames',
  floor_beams: 'Floor Beams',
  secondary: 'Purlins/Girts/Bracing',
  connections: 'Base Plates & Connections',
  decking: 'Decking',
};

export function BomTableView({ inputs, res }: Props) {
  const [filterCat, setFilterCat] = useState<'all' | BomCategory>('all');
  const [query, setQuery] = useState('');
  const [onlyBomTable, setOnlyBomTable] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return res.bomItems.filter((item) => {
      if (filterCat !== 'all' && item.category !== filterCat) return false;
      if (!q) return true;
      return (
        item.mark.toLowerCase().includes(q) ||
        item.item.toLowerCase().includes(q) ||
        item.specification.toLowerCase().includes(q)
      );
    });
  }, [res.bomItems, filterCat, query]);

  const filteredTotalKg = useMemo(
    () => Math.round(filtered.reduce((a, b) => a + b.totalKg, 0) * 10) / 10,
    [filtered]
  );

  const fb = res.flangeBracing;

  return (
    <div className="space-y-4">
      {/* Steel Summary */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              {inputs.projectCode} — Structural Steel Summary ({inputs.designCode})
            </h3>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono text-slate-400">
              Plan: {res.planAreaSqm} m² · Paint Area: {res.paintSurfaceAreaSqm} m²
            </span>
            <button
              onClick={() => setOnlyBomTable((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700"
            >
              {onlyBomTable ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {onlyBomTable ? 'Show All Details' : 'Only BOM Table'}
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="text-left px-4 py-2.5">Category</th>
                <th className="text-right px-4 py-2.5">Weight (kg)</th>
                <th className="text-right px-4 py-2.5">Tonnes (MT)</th>
                <th className="text-right px-4 py-2.5">kg/m²</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {res.categorySummaries.map((cat) => (
                <tr key={cat.label} className="hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 text-slate-200">{cat.label}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-200">
                    {cat.weightKg.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-sky-300">{cat.tonnes.toFixed(3)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-300">{cat.kgPerSqm.toFixed(2)}</td>
                </tr>
              ))}
              <tr className="bg-slate-900/80 font-medium">
                <td className="px-4 py-2 text-slate-300">NET STRUCTURAL STEEL (BOM)</td>
                <td className="px-4 py-2 text-right font-mono text-slate-200">
                  {res.totalSteelKg.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-2 text-right font-mono text-sky-300">
                  {res.totalSteelTonnes.toFixed(3)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-slate-300">
                  {res.steelIntensityKgPerSqm.toFixed(2)}
                </td>
              </tr>
              <tr className="bg-slate-900/50 text-xs">
                <td className="px-4 py-2 text-amber-300">
                  Wastage &amp; Rolling Allowance (Main {Math.max(5, inputs.wastageMainPct)}% / Sec {Math.max(5, inputs.wastageSecondaryPct)}%)
                </td>
                <td className="px-4 py-2 text-right font-mono text-amber-300">
                  +{res.wastageSteelKg.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-2 text-right font-mono text-amber-300">
                  +{(res.wastageSteelKg / 1000).toFixed(3)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-amber-300">
                  +{(res.wastageSteelKg / Math.max(1, res.planAreaSqm)).toFixed(2)}
                </td>
              </tr>
              <tr className="bg-sky-950/40 font-bold">
                <td className="px-4 py-2.5 text-sky-200">TOTAL GROSS STEEL WEIGHT (INCL. WASTAGE)</td>
                <td className="px-4 py-2.5 text-right font-mono text-emerald-300">
                  {res.grossBilledSteelKg.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-emerald-300">
                  {res.grossBilledSteelTonnes.toFixed(3)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-sky-200">
                  {(res.grossBilledSteelKg / Math.max(1, res.planAreaSqm)).toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* PAINTING SURFACE AREA CALCULATION BREAKDOWN */}
      {!onlyBomTable && (
        <div className="bg-slate-900/90 border border-sky-500/30 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-sky-950/20">
            <div className="flex items-center gap-2">
              <Paintbrush className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-sky-200">
                Painting Surface Area Calculation ({inputs.paintAreaMode === 'manual' ? 'Manual Override' : 'Auto Formula'})
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-300">
              Total Paint Area: {res.paintSurfaceAreaSqm.toLocaleString('en-IN')} m²
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-950/60 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="text-left px-4 py-2">Member Group</th>
                  <th className="text-left px-4 py-2">Calculation Basis</th>
                  <th className="text-right px-4 py-2">Surface Area (m²)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {res.paintBreakdown.map((pb) => (
                  <tr key={pb.memberGroup} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2 text-slate-200">{pb.memberGroup}</td>
                    <td className="px-4 py-2 font-mono text-slate-400">{pb.formulaNote}</td>
                    <td className="px-4 py-2 text-right font-mono text-sky-300">{pb.areaSqm.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FLANGE BRACING (RAKER ANGLE) ENGINEERING CALCULATION */}
      {!onlyBomTable && (
      <div className="bg-slate-900/90 border border-purple-500/30 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-purple-950/20">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-purple-400" />
            <h3 className="text-sm font-semibold text-purple-200">
              Flange Bracing (Raker Angle) Calculation
            </h3>
          </div>
          <span className="text-xs font-mono text-purple-300">
            {fb.profile} ({fb.kgPerM} kg/m) · {fb.totalQty} Nos · {fb.totalWeightKg} kg
          </span>
        </div>

        <div className="p-3 sm:p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Rafter Braces / Frame</div>
              <div className="text-sm font-mono font-bold text-purple-300 mt-0.5">{fb.rafterBracesPerFrame} nos</div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {fb.purlinCountPerFrame} purlins (every {fb.rafterInterval === 1 ? '1st' : fb.rafterInterval === 2 ? '2nd' : '3rd'})
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Column Braces / Frame</div>
              <div className="text-sm font-mono font-bold text-sky-300 mt-0.5">{fb.colBracesPerFrame} nos</div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {fb.colBracesPerCol} girts × 2 cols × 2 sides
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Calculated Brace Length</div>
              <div className="text-sm font-mono font-bold text-amber-300 mt-0.5">{fb.avgBraceLengthM} m avg</div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Raf {fb.rafterBraceLengthM}m · Col {fb.colBraceLengthM}m
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 uppercase">Total Flange Bracing</div>
              <div className="text-sm font-mono font-bold text-emerald-300 mt-0.5">
                {fb.totalWeightKg} kg
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {fb.totalLengthM} m + {fb.gussetPlatesKg} kg gussets + {fb.boltsQty} bolts
              </div>
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-300 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2">
            <span className="text-purple-300 font-semibold">Formula Basis: </span>
            {fb.formulaNote}
          </div>
        </div>
      </div>
      )}

      {/* X-BRACING & MONITOR / CANOPY SCHEDULE */}
      {!onlyBomTable && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-semibold text-rose-300">X-Bracing Bay Schedule</h3>
            <span className="text-xs font-mono text-slate-400">{res.resolvedBracings.length} active bays</span>
          </div>
          <div className="p-3">
            {res.resolvedBracings.length === 0 ? (
              <p className="text-xs text-slate-500">No X-bracing bays configured.</p>
            ) : (
              <div className="space-y-1.5">
                {res.resolvedBracings.map((b, i) => (
                  <div key={b.id} className="flex items-center justify-between text-xs bg-slate-950/70 border border-slate-800 rounded px-3 py-1.5">
                    <span className="font-mono text-rose-300 font-semibold">#{i + 1} · Bay {b.bayIndex} (Grid {b.bayIndex}–{b.bayIndex + 1})</span>
                    <span className="text-slate-300">{BRACING_LOCATION_LABELS[b.location]}</span>
                    <span className="font-mono text-sky-300">{b.section}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-semibold text-teal-300">Roof Monitor &amp; Shutter Canopies</h3>
          </div>
          <div className="p-3 space-y-2 text-xs">
            <div className="bg-slate-950/70 border border-slate-800 rounded px-3 py-2 flex items-center justify-between">
              <span className="text-slate-300">PEB Roof Monitor:</span>
              <span className="font-mono text-teal-300">
                {res.roofMonitor.enabled
                  ? `${res.roofMonitor.widthM}m W × ${res.roofMonitor.heightM}m H × ${res.roofMonitor.lengthM}m L (${res.roofMonitor.steelWeightKg} kg)`
                  : 'Disabled (Optional)'}
              </span>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded px-3 py-2 flex items-center justify-between">
              <span className="text-slate-300">Rolling Shutter Canopies:</span>
              <span className="font-mono text-orange-300">
                {res.shutterCanopyCount > 0
                  ? `${res.shutterCanopyCount} Canopies (${res.shutterCanopyAreaSqm} m²)`
                  : 'None'}
              </span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Bolts & Anchor Rods */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-slate-100">Bolts, Anchor Rods &amp; Fasteners Schedule</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="text-left px-4 py-2">Item</th>
                <th className="text-left px-4 py-2">Specification</th>
                <th className="text-right px-4 py-2">Qty</th>
                <th className="text-right px-4 py-2">Rate</th>
                <th className="text-right px-4 py-2">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {res.boltItems.map((b) => (
                <tr key={b.item} className="hover:bg-slate-800/40">
                  <td className="px-4 py-2 text-slate-200">{b.item}</td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-300">{b.specification}</td>
                  <td className="px-4 py-2 text-right font-mono text-slate-200">{b.quantity.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-2 text-right font-mono text-slate-400">{formatMoney(b.unitRate, inputs.currency)}</td>
                  <td className="px-4 py-2 text-right font-mono text-emerald-300">{formatMoney(b.amount, inputs.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Component Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(CAT_LABELS) as Array<'all' | BomCategory>).map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterCat(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                  filterCat === cat
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                {CAT_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-auto">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search mark, spec..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-md text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500 w-full sm:w-56"
            />
          </div>
        </div>

        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-950 sticky top-0 text-[11px] uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="text-left px-3 py-2.5">Mark</th>
                <th className="text-left px-3 py-2.5">Item</th>
                <th className="text-left px-3 py-2.5">Specification</th>
                <th className="text-right px-3 py-2.5">Qty</th>
                <th className="text-right px-3 py-2.5">Len (m)</th>
                <th className="text-right px-3 py-2.5">kg/ea</th>
                <th className="text-right px-3 py-2.5">Total kg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map((row, idx) => (
                <tr key={`${row.mark}-${row.item}-${idx}`} className="hover:bg-slate-800/40">
                  <td className="px-3 py-2 font-mono font-semibold text-sky-300">{row.mark}</td>
                  <td className="px-3 py-2 text-slate-200">{row.item}</td>
                  <td className="px-3 py-2 font-mono text-slate-300">{row.specification}</td>
                  <td className="px-3 py-2 text-right font-mono text-slate-200">{row.qty}</td>
                  <td className="px-3 py-2 text-right font-mono text-slate-400">
                    {row.lengthEachM > 0 ? row.lengthEachM.toFixed(3) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-300">{row.kgEach.toFixed(1)}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-300">
                    {row.totalKg.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-950 border-t border-slate-700 sticky bottom-0">
              <tr>
                <td colSpan={6} className="px-3 py-2.5 text-right font-semibold text-slate-300">
                  FILTERED TOTAL ({filtered.length} rows):
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold text-sky-300">
                  {filteredTotalKg.toLocaleString('en-IN')} kg
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
