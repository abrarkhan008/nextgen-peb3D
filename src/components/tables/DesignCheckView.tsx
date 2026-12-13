import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  CheckCircle2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import type { DesignCheckSummary, ProjectInputs } from '../../types/peb';

interface Props {
  inputs: ProjectInputs;
  analysis: DesignCheckSummary;
  onUpdateInputs: (patch: Partial<ProjectInputs>) => void;
  onApplyOptimization: (patch: Partial<ProjectInputs>) => void;
  onOpen3dStressView: () => void;
}

const WIND_ZONE_PRESETS = [
  { label: '33 m/s (Zone I - Bangalore)', speed: 33 },
  { label: '39 m/s (Zone II - Pune / Nagpur)', speed: 39 },
  { label: '44 m/s (Zone III - Hyderabad / Jaipur)', speed: 44 },
  { label: '47 m/s (Zone IV - Delhi / Kolkata)', speed: 47 },
  { label: '50 m/s (Zone V - Chennai / Mumbai)', speed: 50 },
  { label: '55 m/s (Zone VI - Coastal Cyclone)', speed: 55 },
];

export const DesignCheckView: React.FC<Props> = ({
  inputs,
  analysis,
  onUpdateInputs,
  onApplyOptimization,
  onOpen3dStressView,
}) => {
  const [showParams, setShowParams] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PASS' | 'FAIL'>('ALL');
  const [search, setSearch] = useState('');
  const [lastRunAt, setLastRunAt] = useState<string>(() => new Date().toLocaleTimeString());
  const [showOptimisePreview, setShowOptimisePreview] = useState(false);

  const filteredChecks = useMemo(() => {
    return analysis.checks.filter((c) => {
      if (filterStatus !== 'ALL' && c.status !== filterStatus) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          c.memberName.toLowerCase().includes(q) ||
          c.section.toLowerCase().includes(q) ||
          c.clause.toLowerCase().includes(q) ||
          c.governingCheck.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [analysis.checks, filterStatus, search]);

  const handleRunAnalysis = () => {
    setLastRunAt(new Date().toLocaleTimeString());
  };

  const handleAutoOptimise = () => {
    setShowOptimisePreview(true);
    setLastRunAt(new Date().toLocaleTimeString());
  };

  const handleApplySelected = () => {
    if (!analysis.hasOptimizationChanges) return;
    onApplyOptimization(analysis.optimizedPatch);
    setShowOptimisePreview(false);
    setLastRunAt(new Date().toLocaleTimeString());
  };

  const patchEntries = Object.entries(analysis.optimizedPatch);

  return (
    <div className="space-y-4">
      {/* STANDE-inspired Header Toolbar */}
      <div className="rounded-xl border border-slate-700/80 bg-slate-900 p-4 text-slate-100 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold tracking-wide text-amber-300 border border-amber-500/40">
                STANDE · IS 800 · IS 875
              </span>
              <span className="text-xs text-slate-400">
                {analysis.codeName} · Last run {lastRunAt}
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold tracking-tight text-white">
              Structural Analysis, Wind Load & Member Design Check ({analysis.totalMembers} Members)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRunAnalysis}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Run Analysis
            </button>

            <button
              onClick={() => setShowParams((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                showParams
                  ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                  : 'border-slate-600 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Design Params
            </button>

            <button
              onClick={handleAutoOptimise}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 shadow-sm transition cursor-pointer"
              title="Find lightest passing steel sections per IS 800 / IS 875"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto Optimise (Member Select)
            </button>

            <button
              onClick={handleApplySelected}
              disabled={!analysis.hasOptimizationChanges}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                analysis.hasOptimizationChanges
                  ? 'bg-blue-600 text-white hover:bg-blue-500 cursor-pointer shadow'
                  : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              Apply Selected Sections
            </button>

            <button
              onClick={onOpen3dStressView}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition cursor-pointer"
            >
              <Box className="h-3.5 w-3.5" />
              3D PASS/FAIL View
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div
            className={`rounded-lg border p-3 ${
              analysis.overallStatus === 'PASS'
                ? 'border-emerald-500/40 bg-emerald-950/40'
                : 'border-rose-500/50 bg-rose-950/40'
            }`}
          >
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Overall Design</div>
            <div className="mt-1 flex items-center gap-2">
              {analysis.overallStatus === 'PASS' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-rose-400" />
              )}
              <span
                className={`text-xl font-black tracking-wide ${
                  analysis.overallStatus === 'PASS' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {analysis.overallStatus}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-300">
              {analysis.passCount} PASS · {analysis.failCount} FAIL
            </div>
          </div>

          <div className="rounded-lg border border-slate-700 bg-slate-800/70 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Max Utilization</div>
            <div
              className={`mt-1 text-xl font-bold font-mono ${
                analysis.maxRatio > 1
                  ? 'text-rose-400'
                  : analysis.maxRatio > 0.85
                    ? 'text-amber-300'
                    : 'text-emerald-400'
              }`}
            >
              {analysis.maxRatio.toFixed(3)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">Limit Ratio ≤ 1.000</div>
          </div>

          <div className="rounded-lg border border-slate-700 bg-slate-800/70 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Design Wind (Vz / pz)</div>
            <div className="mt-1 text-lg font-bold text-sky-300 font-mono">
              {analysis.wind.designWindSpeedMs} m/s
            </div>
            <div className="mt-0.5 text-[11px] text-slate-300">
              pz = {analysis.wind.designWindPressureKpa.toFixed(2)} kN/m² (k2={analysis.wind.k2})
            </div>
          </div>

          <div className="rounded-lg border border-slate-700 bg-slate-800/70 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Wind Uplift / Wall</div>
            <div className="mt-1 text-lg font-bold text-amber-300 font-mono">
              -{analysis.wind.netRoofUpliftKpa.toFixed(2)} kPa
            </div>
            <div className="mt-0.5 text-[11px] text-slate-300">
              Wall: +{analysis.wind.windwardWallKpa.toFixed(2)} / -{analysis.wind.leewardWallKpa.toFixed(2)} kPa
            </div>
          </div>

          <div className="rounded-lg border border-slate-700 bg-slate-800/70 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Auto Optimise Status</div>
            <div className="mt-1 text-sm font-bold text-slate-100">
              {analysis.hasOptimizationChanges
                ? `${patchEntries.length} Section Update(s) Ready`
                : 'Sections Already Optimal'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {analysis.hasOptimizationChanges
                ? analysis.optimizedSteelSavingKg > 0
                  ? `Est. saving ~${analysis.optimizedSteelSavingKg.toLocaleString()} kg`
                  : `Upgrades failing member(s) to PASS`
                : 'All checked members optimal'}
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Wind & Gravity Parameters */}
      {showParams && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Wind className="h-4 w-4 text-sky-600" />
              Wind & Gravity Design Parameters (IS 875 Part 3 & IS 800:2007)
            </div>
            <span className="text-xs text-slate-500">
              Live updates recalculate member ratios immediately
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Basic Wind Speed Vb (m/s)
              </label>
              <select
                value={inputs.basicWindSpeedMs ?? 44}
                onChange={(e) => onUpdateInputs({ basicWindSpeedMs: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {WIND_ZONE_PRESETS.map((z) => (
                  <option key={z.speed} value={z.speed}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Terrain Category (IS 875)
              </label>
              <select
                value={inputs.windTerrainCategory ?? 2}
                onChange={(e) =>
                  onUpdateInputs({ windTerrainCategory: Number(e.target.value) as 1 | 2 | 3 | 4 })
                }
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value={1}>Cat 1 – Exposed Coastal / Flat Plains</option>
                <option value={2}>Cat 2 – Open Terrain / Industrial Park</option>
                <option value={3}>Cat 3 – Closely Spaced Obstructions</option>
                <option value={4}>Cat 4 – Dense Urban / High Buildings</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Risk Coeff k1 & Topo k3
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.05"
                  min="0.7"
                  max="1.25"
                  value={inputs.windRiskCoeffK1 ?? 1.0}
                  onChange={(e) => onUpdateInputs({ windRiskCoeffK1: Number(e.target.value) || 1.0 })}
                  className="w-1/2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                  title="k1 Risk Coefficient"
                />
                <input
                  type="number"
                  step="0.05"
                  min="1.0"
                  max="1.36"
                  value={inputs.windTopoFactorK3 ?? 1.0}
                  onChange={(e) => onUpdateInputs({ windTopoFactorK3: Number(e.target.value) || 1.0 })}
                  className="w-1/2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                  title="k3 Topography Factor"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Roof Live Load & Collateral (kN/m²)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.05"
                  min="0.4"
                  max="2.5"
                  value={inputs.liveLoadRoofKpa ?? 0.75}
                  onChange={(e) => onUpdateInputs({ liveLoadRoofKpa: Number(e.target.value) || 0.75 })}
                  className="w-1/2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                  title="Roof Live Load (kPa)"
                />
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1.5"
                  value={inputs.collateralLoadKpa ?? 0.15}
                  onChange={(e) => onUpdateInputs({ collateralLoadKpa: Number(e.target.value) || 0 })}
                  className="w-1/2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                  title="Collateral / Solar / MEP Load (kPa)"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Auto Optimise Proposal Banner */}
      {(showOptimisePreview || analysis.failCount > 0) && analysis.hasOptimizationChanges && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-amber-900">
                Member Select Ready: {patchEntries.length} section adjustment(s) computed for lightest passing frame
              </div>
              <div className="mt-0.5 text-[11px] text-amber-800 flex flex-wrap gap-x-3 gap-y-1">
                {patchEntries.slice(0, 6).map(([k, v]) => (
                  <span key={k} className="font-mono bg-amber-100/80 px-1.5 py-0.5 rounded">
                    {k}: {typeof v === 'object' ? `${(v as unknown[]).length} items` : String(v)}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button
            onClick={handleApplySelected}
            className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-500 shadow-sm cursor-pointer"
          >
            Apply Selected Sections Now
          </button>
        </div>
      )}

      {/* IS 800:2007 Member Check Table */}
      <div className="rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-md overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
              {inputs.designCode.includes('IS800') ? 'IS 800:2007' : inputs.designCode} Member Check ({filteredChecks.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-800 p-0.5 text-[11px]">
              {(['ALL', 'PASS', 'FAIL'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilterStatus(tab)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                    filterStatus === tab
                      ? tab === 'FAIL'
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab === 'ALL'
                    ? `All (${analysis.totalMembers})`
                    : tab === 'PASS'
                      ? `PASS (${analysis.passCount})`
                      : `FAIL (${analysis.failCount})`}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Filter member / section / clause..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none w-52"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-800/80 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-3 py-2.5">Member</th>
                <th className="px-3 py-2.5">Name / Description</th>
                <th className="px-3 py-2.5">Section</th>
                <th className="px-3 py-2.5 w-32">Ratio</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Clause</th>
                <th className="px-3 py-2.5">Case</th>
                <th className="px-3 py-2.5">Stress / Defl.</th>
                {showOptimisePreview && <th className="px-3 py-2.5 text-amber-300">Recommended</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredChecks.map((row) => {
                const barPct = Math.min(100, Math.round(row.ratio * 100));
                const ratioColor =
                  row.ratio > 1.0
                    ? 'text-rose-400'
                    : row.ratio > 0.85
                      ? 'text-amber-300'
                      : 'text-emerald-400';
                const barBg =
                  row.ratio > 1.0
                    ? 'bg-rose-500'
                    : row.ratio > 0.85
                      ? 'bg-amber-400'
                      : 'bg-emerald-500';
                return (
                  <tr key={row.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2 font-mono text-slate-400">{row.memberNo}</td>
                    <td className="px-3 py-2 font-medium text-slate-100">
                      <div>{row.memberName}</div>
                      <div className="text-[10px] text-slate-400">{row.governingCheck}</div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-sky-300">{row.section}</td>
                    <td className="px-3 py-2">
                      <div className={`font-mono font-bold ${ratioColor}`}>{row.ratio.toFixed(3)}</div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div className={`h-full ${barBg}`} style={{ width: `${barPct}%` }} />
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                          row.status === 'PASS'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-300">{row.clause}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-300">{row.loadCase}</td>
                    <td className="px-3 py-2 text-[11px] font-mono text-slate-400">
                      {row.appliedStressMpa}/{row.capacityStressMpa} MPa
                      {row.deflectionRatioText ? ` · ${row.deflectionRatioText}` : ''}
                    </td>
                    {showOptimisePreview && (
                      <td className="px-3 py-2 font-mono text-[11px] text-amber-300">
                        {row.recommendedSection || 'Keep Current'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
