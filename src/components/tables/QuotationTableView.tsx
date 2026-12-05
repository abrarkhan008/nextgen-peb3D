import { FileSpreadsheet, FileText } from 'lucide-react';
import type { CostEstimateLine, EstimationResult, ProjectInputs } from '../../types/peb';
import { formatMoney } from '../../utils/format';

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
  logoUrl: string;
  onDownloadExcel: () => void;
  onDownloadPdf: () => void;
}

const SECTIONS: Array<CostEstimateLine['section']> = [
  'STRUCTURAL STEEL',
  'SURFACE PAINTING & COATING',
  'DECKING & FLOOR SLAB',
  'ROOF, WALL SHEETING & SHUTTERS',
  'MASONRY DADO WALL & FOUNDATIONS',
];

export function QuotationTableView({ inputs, res, logoUrl, onDownloadExcel, onDownloadPdf }: Props) {
  const money = (n: number) => formatMoney(n, inputs.currency);

  return (
    <div className="space-y-4">
      {/* Executive Branded Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {logoUrl && (
            <div className="bg-white rounded-lg p-1.5 shrink-0">
              <img src={logoUrl} alt={inputs.companyName} className="h-10 w-auto object-contain" />
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-mono font-semibold bg-sky-500/20 text-sky-300 rounded border border-sky-500/30">
                {inputs.projectCode}
              </span>
              <h2 className="text-sm sm:text-base font-bold text-white">
                {inputs.companyName} — {inputs.projectName}
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Client: <span className="text-slate-200">{inputs.clientName}</span> · {inputs.clientLocation} · {res.generatedAt}
            </p>
            <p className="text-xs font-mono text-emerald-300 mt-1">
              Total Steel Weight: {res.grossBilledSteelKg.toLocaleString('en-IN')} kg ({res.grossBilledSteelTonnes.toFixed(2)} MT) · Net {res.totalSteelTonnes.toFixed(2)} MT + {res.wastageSteelKg.toLocaleString('en-IN')} kg wastage · Rafters: {res.rafterChain.sequenceLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onDownloadExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel (.xlsx)
          </button>
          <button
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition"
          >
            <FileText className="w-4 h-4" />
            PDF Quote
          </button>
        </div>
      </div>

      {/* Itemized Cost Estimate Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[680px]">
            <thead className="bg-slate-950 text-[11px] uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="text-center px-3 py-2.5 w-10">Sl</th>
                <th className="text-left px-3 py-2.5">Description</th>
                <th className="text-center px-3 py-2.5 w-14">Unit</th>
                <th className="text-right px-3 py-2.5 w-24">Quantity</th>
                <th className="text-right px-3 py-2.5 w-24">Rate</th>
                <th className="text-right px-3 py-2.5 w-28">Amount</th>
                <th className="text-left px-3 py-2.5">Basis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {SECTIONS.map((sec) => {
                const items = res.costLines.filter((c) => c.section === sec);
                if (items.length === 0) return null;
                const secTotal = items.reduce((a, b) => a + b.amount, 0);

                return <SectionGroup key={sec} title={sec} items={items} secTotal={secTotal} money={money} />;
              })}
            </tbody>
            <tfoot className="bg-slate-950/90 border-t-2 border-slate-700 text-sm">
              <tr>
                <td colSpan={5} className="px-4 py-2 text-right text-slate-300 font-medium">
                  Subtotal
                </td>
                <td className="px-3 py-2 text-right font-mono font-semibold text-slate-100">{money(res.subtotal)}</td>
                <td className="px-3 py-2 text-xs text-slate-500">All packages</td>
              </tr>
              <tr>
                <td colSpan={5} className="px-4 py-1.5 text-right text-slate-400 text-xs">
                  Contingency ({inputs.contingencyPct}%)
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-slate-300 text-xs">{money(res.contingencyAmount)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={5} className="px-4 py-1.5 text-right text-slate-400 text-xs">
                  GST ({inputs.gstPct}%)
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-slate-300 text-xs">{money(res.gstAmount)}</td>
                <td />
              </tr>
              <tr className="bg-sky-950/50 border-t border-sky-500/40">
                <td colSpan={5} className="px-4 py-3 text-right font-bold text-sky-300 text-sm sm:text-base">
                  GRAND TOTAL (Incl. GST)
                </td>
                <td className="px-3 py-3 text-right font-mono font-bold text-emerald-300 text-sm sm:text-base">
                  {money(res.grandTotal)}
                </td>
                <td className="px-3 py-3 text-xs font-mono text-sky-200">
                  {money(res.costPerSqm)}/m² · {money(res.costPerSqft)}/sft
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

function SectionGroup({
  title,
  items,
  secTotal,
  money,
}: {
  title: string;
  items: CostEstimateLine[];
  secTotal: number;
  money: (n: number) => string;
}) {
  return (
    <>
      <tr className="bg-sky-950/30">
        <td colSpan={7} className="px-3 py-2 font-bold text-sky-300 tracking-wide text-xs">
          {title}
        </td>
      </tr>
      {items.map((item) => (
        <tr key={`${title}-${item.sl}`} className="hover:bg-slate-800/40">
          <td className="px-3 py-2 text-center font-mono text-slate-400">{item.sl}</td>
          <td className="px-3 py-2 text-slate-200">{item.description}</td>
          <td className="px-3 py-2 text-center font-mono text-slate-400">{item.unit}</td>
          <td className="px-3 py-2 text-right font-mono text-slate-200">
            {item.quantity.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </td>
          <td className="px-3 py-2 text-right font-mono text-slate-300">{money(item.rate)}</td>
          <td className="px-3 py-2 text-right font-mono font-semibold text-slate-100">{money(item.amount)}</td>
          <td className="px-3 py-2 text-slate-400">{item.basis}</td>
        </tr>
      ))}
      <tr className="bg-slate-950/60">
        <td colSpan={5} className="px-3 py-2 text-right font-semibold text-slate-300">
          Total — {title}
        </td>
        <td className="px-3 py-2 text-right font-mono font-bold text-sky-300">{money(secTotal)}</td>
        <td />
      </tr>
    </>
  );
}
