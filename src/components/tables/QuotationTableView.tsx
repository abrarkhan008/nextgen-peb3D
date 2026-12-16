import { useMemo, useState } from 'react';
import { Expand, Eye, EyeOff, FileSpreadsheet, FileText, Plus, Trash2, Wrench, X } from 'lucide-react';
import type { CostEstimateLine, CustomCostItem, EstimationResult, ProjectInputs } from '../../types/peb';
import { formatMoney } from '../../utils/format';

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
  logoUrl: string;
  onDownloadExcel: () => void;
  onDownloadPdf: () => void;
  onUpdateInputs?: (patch: Partial<ProjectInputs>) => void;
  hiddenSections?: Set<CostEstimateLine['section']>;
  onToggleSection?: (sec: CostEstimateLine['section']) => void;
  onSetStructuralOnly?: (only: boolean) => void;
}

const SECTIONS: Array<CostEstimateLine['section']> = [
  'STRUCTURAL STEEL',
  'FABRICATION, LABOUR & ACCESSORIES',
  'SURFACE PAINTING & COATING',
  'DECKING & FLOOR SLAB',
  'ROOF, WALL SHEETING & SHUTTERS',
  'MASONRY DADO WALL & FOUNDATIONS',
];

const SHORT_SEC: Record<CostEstimateLine['section'], string> = {
  'STRUCTURAL STEEL': 'Structural Steel',
  'FABRICATION, LABOUR & ACCESSORIES': 'Fab / Labour',
  'SURFACE PAINTING & COATING': 'Painting',
  'DECKING & FLOOR SLAB': 'Decking',
  'ROOF, WALL SHEETING & SHUTTERS': 'Sheeting / Doors',
  'MASONRY DADO WALL & FOUNDATIONS': 'Dado / Civil',
};

export function QuotationTableView({
  inputs,
  res,
  logoUrl,
  onDownloadExcel,
  onDownloadPdf,
  onUpdateInputs,
  hiddenSections: propHidden,
  onToggleSection: propToggle,
  onSetStructuralOnly: propSetStructOnly,
}: Props) {
  const [localHidden, setLocalHidden] = useState<Set<CostEstimateLine['section']>>(() => new Set());
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1.15);
  const [showExtrasEditor, setShowExtrasEditor] = useState(true);

  const hiddenSections = propHidden ?? localHidden;
  const toggleSection =
    propToggle ??
    ((sec: CostEstimateLine['section']) => {
      setLocalHidden((prev) => {
        const next = new Set(prev);
        if (next.has(sec)) next.delete(sec);
        else next.add(sec);
        return next;
      });
    });

  const setStructuralOnly =
    propSetStructOnly ??
    ((only: boolean) => {
      if (only) {
        setLocalHidden(
          new Set([
            'FABRICATION, LABOUR & ACCESSORIES',
            'SURFACE PAINTING & COATING',
            'DECKING & FLOOR SLAB',
            'ROOF, WALL SHEETING & SHUTTERS',
            'MASONRY DADO WALL & FOUNDATIONS',
          ])
        );
      } else {
        setLocalHidden(new Set());
      }
    });

  const isStructuralOnly = useMemo(
    () =>
      !hiddenSections.has('STRUCTURAL STEEL') &&
      SECTIONS.filter((s) => s !== 'STRUCTURAL STEEL').every((s) => hiddenSections.has(s)),
    [hiddenSections]
  );

  const visibleSubtotal = useMemo(
    () =>
      res.costLines
        .filter((c) => !hiddenSections.has(c.section))
        .reduce((a, b) => a + b.amount, 0),
    [res.costLines, hiddenSections]
  );
  const visibleContingency = Math.round(visibleSubtotal * (inputs.contingencyPct / 100));
  const visibleGst = Math.round((visibleSubtotal + visibleContingency) * (inputs.gstPct / 100));
  const visibleGrandTotal = visibleSubtotal + visibleContingency + visibleGst;
  const areaForRate = Math.max(1, res.builtUpAreaSqm);
  const visibleCostPerSqm = Math.round(visibleGrandTotal / areaForRate);
  const visibleCostPerSqft = Math.round(visibleGrandTotal / (areaForRate * 10.7639));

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
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-600/25 hover:bg-amber-600/40 text-amber-300 border border-amber-500/40 transition"
          >
            <Expand className="w-4 h-4" />
            Preview &amp; Zoom
          </button>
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
            HD PDF Quote
          </button>
        </div>
      </div>

      {/* SCOPE FILTER: ONLY STRUCTURAL CALCULATION / HIDE OTHER WORKS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setStructuralOnly(false)}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition ${
              !isStructuralOnly && hiddenSections.size === 0
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
            }`}
          >
            All Works (Turnkey)
          </button>
          <button
            onClick={() => setStructuralOnly(true)}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition ${
              isStructuralOnly
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-slate-950 text-emerald-300 border-emerald-500/40 hover:bg-slate-800'
            }`}
          >
            Structural Steel Only
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {SECTIONS.map((sec) => {
            const visible = !hiddenSections.has(sec);
            return (
              <button
                key={sec}
                onClick={() => toggleSection(sec)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border transition ${
                  visible
                    ? 'bg-slate-800 border-sky-500/40 text-slate-100'
                    : 'bg-slate-950 border-slate-800 text-slate-500 line-through'
                }`}
              >
                {visible ? <Eye className="w-3 h-3 text-sky-400" /> : <EyeOff className="w-3 h-3" />}
                {SHORT_SEC[sec]}
              </button>
            );
          })}
        </div>
      </div>

      {/* INLINE FABRICATION CHARGES & EXTRA CUSTOM COST ITEMS */}
      {onUpdateInputs && (
        <div className="bg-slate-900/90 border border-sky-500/30 rounded-xl p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-sky-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(inputs.includeFabricationCharges)}
                  onChange={(e) => onUpdateInputs({ includeFabricationCharges: e.target.checked })}
                  className="accent-sky-500 w-4 h-4"
                />
                <Wrench className="w-3.5 h-3.5" />
                Include Fabrication Charges
              </label>
              {inputs.includeFabricationCharges && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={inputs.fabricationChargeMode ?? 'per_kg'}
                    onChange={(e) =>
                      onUpdateInputs({ fabricationChargeMode: e.target.value as 'per_kg' | 'lumpsum' })
                    }
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-100"
                  >
                    <option value="per_kg">Per kg Rate</option>
                    <option value="lumpsum">Lumpsum</option>
                  </select>
                  {(inputs.fabricationChargeMode ?? 'per_kg') === 'per_kg' ? (
                    <label className="inline-flex items-center gap-1.5 text-slate-300">
                      <span>Rate/kg:</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={inputs.fabricationRatePerKg ?? 18}
                        onChange={(e) =>
                          onUpdateInputs({ fabricationRatePerKg: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-white"
                      />
                    </label>
                  ) : (
                    <label className="inline-flex items-center gap-1.5 text-slate-300">
                      <span>Lumpsum:</span>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={inputs.fabricationLumpsum ?? 0}
                        onChange={(e) =>
                          onUpdateInputs({ fabricationLumpsum: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-28 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-white"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const cur = inputs.customCostItems ?? [];
                  const item: CustomCostItem = {
                    id: `ci-${Date.now()}`,
                    description: 'Erection Labour / Crane / Extra Accessory',
                    unit: 'LS',
                    quantity: 1,
                    rate: 25000,
                    basis: 'Custom quotation addition',
                  };
                  onUpdateInputs({ customCostItems: [...cur, item] });
                  setShowExtrasEditor(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Extra Item / Charge
              </button>
              {(inputs.customCostItems ?? []).length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowExtrasEditor((v) => !v)}
                  className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1"
                >
                  {showExtrasEditor ? 'Hide' : `Edit (${(inputs.customCostItems ?? []).length})`}
                </button>
              )}
            </div>
          </div>

          {showExtrasEditor && (inputs.customCostItems ?? []).length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-slate-800">
              {(inputs.customCostItems ?? []).map((ci) => (
                <div key={ci.id} className="grid grid-cols-12 gap-1.5 items-center bg-slate-950/75 border border-slate-800 rounded-lg p-1.5">
                  <input
                    type="text"
                    value={ci.description}
                    onChange={(e) =>
                      onUpdateInputs({
                        customCostItems: (inputs.customCostItems ?? []).map((x) =>
                          x.id === ci.id ? { ...x, description: e.target.value } : x
                        ),
                      })
                    }
                    className="col-span-5 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                    placeholder="Description"
                  />
                  <input
                    type="text"
                    value={ci.unit}
                    onChange={(e) =>
                      onUpdateInputs({
                        customCostItems: (inputs.customCostItems ?? []).map((x) =>
                          x.id === ci.id ? { ...x, unit: e.target.value } : x
                        ),
                      })
                    }
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 text-center"
                    placeholder="Unit"
                  />
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={ci.quantity}
                    onChange={(e) =>
                      onUpdateInputs({
                        customCostItems: (inputs.customCostItems ?? []).map((x) =>
                          x.id === ci.id ? { ...x, quantity: Math.max(0, Number(e.target.value) || 0) } : x
                        ),
                      })
                    }
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white text-right"
                    title="Quantity"
                  />
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={ci.rate}
                    onChange={(e) =>
                      onUpdateInputs({
                        customCostItems: (inputs.customCostItems ?? []).map((x) =>
                          x.id === ci.id ? { ...x, rate: Math.max(0, Number(e.target.value) || 0) } : x
                        ),
                      })
                    }
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white text-right"
                    title="Rate"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateInputs({
                        customCostItems: (inputs.customCostItems ?? []).filter((x) => x.id !== ci.id),
                      })
                    }
                    className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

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
                if (hiddenSections.has(sec)) return null;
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
                <td className="px-3 py-2 text-right font-mono font-semibold text-slate-100">{money(visibleSubtotal)}</td>
                <td className="px-3 py-2 text-xs text-slate-500">{isStructuralOnly ? 'Structural Only' : 'Selected packages'}</td>
              </tr>
              <tr>
                <td colSpan={5} className="px-4 py-1.5 text-right text-slate-400 text-xs">
                  Contingency ({inputs.contingencyPct}%)
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-slate-300 text-xs">{money(visibleContingency)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={5} className="px-4 py-1.5 text-right text-slate-400 text-xs">
                  GST ({inputs.gstPct}%)
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-slate-300 text-xs">{money(visibleGst)}</td>
                <td />
              </tr>
              <tr className="bg-sky-950/50 border-t border-sky-500/40">
                <td colSpan={5} className="px-4 py-3 text-right font-bold text-sky-300 text-sm sm:text-base">
                  GRAND TOTAL (Incl. GST)
                </td>
                <td className="px-3 py-3 text-right font-mono font-bold text-emerald-300 text-sm sm:text-base">
                  {money(visibleGrandTotal)}
                </td>
                <td className="px-3 py-3 text-xs font-mono text-sky-200">
                  {money(visibleCostPerSqm)}/m² · {money(visibleCostPerSqft)}/sft
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* QUOTATION PRINT PREVIEW & ZOOM MODAL */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col">
          <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-bold text-sky-300 uppercase tracking-wide">
              Quotation Print Preview — {inputs.projectCode}
            </span>
            <div className="flex items-center gap-1.5">
              {[0.9, 1.15, 1.45, 1.8].map((z) => (
                <button
                  key={z}
                  onClick={() => setPreviewZoom(z)}
                  className={`px-2 py-1 text-xs font-mono rounded border ${
                    Math.abs(previewZoom - z) < 0.08
                      ? 'bg-amber-600 text-white border-amber-400'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
              <button
                onClick={onDownloadPdf}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded bg-rose-600 hover:bg-rose-500 text-white"
              >
                <FileText className="w-3.5 h-3.5" />
                Download HD PDF
              </button>
              <button
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-4 sm:p-8 bg-slate-900/70">
            <div
              className="mx-auto bg-white text-slate-900 rounded-lg shadow-2xl p-6 sm:p-8 origin-top"
              style={{ width: `${Math.round(previewZoom * 760)}px`, maxWidth: 'none' }}
            >
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-4">
                <div className="flex items-center gap-3">
                  {logoUrl && <img src={logoUrl} alt={inputs.companyName} className="h-12 w-auto object-contain" />}
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{inputs.companyName.toUpperCase()}</h2>
                    <p className="text-xs text-slate-600">{inputs.companyTagline} · {inputs.designCode}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-sky-700">QUOTATION #{inputs.projectCode}</div>
                  <div className="text-xs text-slate-500">{res.generatedAt} · Valid {inputs.quotationValidityDays} days</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-3 mb-4 text-xs">
                <div>
                  <div className="font-bold text-slate-800 mb-1">PREPARED FOR</div>
                  <div>Client: {inputs.clientName}</div>
                  <div>Site: {inputs.clientLocation}</div>
                  <div>Project: {inputs.projectName}</div>
                </div>
                <div>
                  <div className="font-bold text-slate-800 mb-1">TECHNICAL SUMMARY</div>
                  <div>Size: {inputs.width}m × {inputs.length}m × {res.totalBuildingHeightM}m ({inputs.bayCount} Bays)</div>
                  <div>Net Steel: {res.totalSteelTonnes.toFixed(2)} MT · Gross: {res.grossBilledSteelTonnes.toFixed(2)} MT</div>
                  <div>Paint Area: {res.paintSurfaceAreaSqm} m² · Rafters: {res.rafterChain.sequenceLabel}</div>
                </div>
              </div>
              <table className="w-full text-xs border-collapse border border-slate-300 mb-4">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="p-2 text-center border border-slate-700">Sl</th>
                    <th className="p-2 text-left border border-slate-700">Description</th>
                    <th className="p-2 text-center border border-slate-700">Unit</th>
                    <th className="p-2 text-right border border-slate-700">Qty</th>
                    <th className="p-2 text-right border border-slate-700">Rate</th>
                    <th className="p-2 text-right border border-slate-700">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {SECTIONS.filter((s) => !hiddenSections.has(s)).map((sec) => {
                    const items = res.costLines.filter((c) => c.section === sec);
                    if (items.length === 0) return null;
                    return (
                      <>
                        <tr key={sec} className="bg-sky-50 font-bold text-sky-900">
                          <td colSpan={6} className="p-1.5 border border-slate-300">{sec}</td>
                        </tr>
                        {items.map((item) => (
                          <tr key={`${sec}-${item.sl}`}>
                            <td className="p-1.5 text-center border border-slate-300">{item.sl}</td>
                            <td className="p-1.5 border border-slate-300">{item.description}</td>
                            <td className="p-1.5 text-center border border-slate-300">{item.unit}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-300">{item.quantity.toLocaleString('en-IN')}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-300">{money(item.rate)}</td>
                            <td className="p-1.5 text-right font-mono font-semibold border border-slate-300">{money(item.amount)}</td>
                          </tr>
                        ))}
                      </>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-semibold">
                    <td colSpan={5} className="p-2 text-right border border-slate-300">Subtotal</td>
                    <td className="p-2 text-right font-mono border border-slate-300">{money(visibleSubtotal)}</td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="p-1.5 text-right border border-slate-300">Contingency ({inputs.contingencyPct}%) + GST ({inputs.gstPct}%)</td>
                    <td className="p-1.5 text-right font-mono border border-slate-300">{money(visibleContingency + visibleGst)}</td>
                  </tr>
                  <tr className="bg-emerald-50 font-bold text-sm">
                    <td colSpan={5} className="p-2 text-right border border-slate-300">GRAND TOTAL (Incl. GST)</td>
                    <td className="p-2 text-right font-mono text-emerald-800 border border-slate-300">{money(visibleGrandTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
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
