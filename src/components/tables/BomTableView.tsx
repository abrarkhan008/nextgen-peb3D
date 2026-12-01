import { useMemo, useState } from 'react';
import { Layers, Search } from 'lucide-react';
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

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              {inputs.projectCode} — Structural Steel Summary ({inputs.designCode})
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Plan: {res.planAreaSqm} m² · Paint Area: {res.paintSurfaceAreaSqm} m²
          </span>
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
              <tr className="bg-sky-950/30 font-semibold">
                <td className="px-4 py-2.5 text-sky-300">TOTAL STRUCTURAL STEEL</td>
                <td className="px-4 py-2.5 text-right font-mono text-sky-200">
                  {res.totalSteelKg.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-sky-300">
                  {res.totalSteelTonnes.toFixed(3)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-sky-200">
                  {res.steelIntensityKgPerSqm.toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Bolts & Anchor Rods */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-slate-100">Bolts, Anchor Rods & Fasteners Schedule</h3>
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
