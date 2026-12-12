import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Calculator,
  CheckCircle2,
  DraftingCompass,
  Eye,
  EyeOff,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Layers,
  Lock,
  Save,
  SlidersHorizontal,
  Trash2,
  Unlock,
  WifiOff,
} from 'lucide-react';
import { CadDrawingsView } from './components/drawings/CadDrawingsView';
import { Structural3DView, type Structural3DHandle } from './components/drawings/Structural3DView';
import { CalculatorModal } from './components/CalculatorModal';
import { InputSidebar } from './components/sidebar/InputSidebar';
import { BomTableView } from './components/tables/BomTableView';
import { QuotationTableView } from './components/tables/QuotationTableView';
import { calculateEstimation } from './engine/pebCalculator';
import { PROJECT_PRESETS, normalizeProjectInputs } from './engine/presets';
import { downloadDxfFile } from './exporters/exportDxf';
import { downloadExcelReport } from './exporters/exportExcel';
import { downloadPdfQuotation } from './exporters/exportPdf';
import type { CostEstimateLine, ProjectInputs } from './types/peb';
import { formatMoney } from './utils/format';
import {
  clearCustomLogo,
  getActiveLogoUrl,
  getBuiltInAssetLogoUrl,
  saveCustomLogoDataUrl,
} from './utils/logoLoader';

type WorkspaceTab = '3d' | 'cad' | 'bom' | 'quotation';
type MobileView = 'inputs' | WorkspaceTab;

interface SavedProject {
  id: string;
  savedAt: string;
  inputs: ProjectInputs;
}

const STORAGE_KEY = 'nextgen_prefab_saved_projects_v2';
const DRAFT_KEY = 'nextgen_prefab_active_draft_v3';
const AUTH_SESSION_KEY = 'nextgen_prefab_unlocked_v1';
const APP_PASSCODE = '0000';

export function App() {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(AUTH_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const [inputs, setInputs] = useState<ProjectInputs>(() => {
    try {
      const draftRaw = localStorage.getItem(DRAFT_KEY);
      if (draftRaw) {
        return normalizeProjectInputs(JSON.parse(draftRaw) as ProjectInputs);
      }
    } catch {
      // ignore corrupted draft
    }
    return normalizeProjectInputs({ ...PROJECT_PRESETS.peb_warehouse.inputs });
  });
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('3d');
  const [mobileView, setMobileView] = useState<MobileView>('3d');
  const [logoUrl, setLogoUrl] = useState<string>(() => getActiveLogoUrl());
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [lastSavedTime, setLastSavedTime] = useState<string>('Auto-saved');
  const [hiddenSections, setHiddenSections] = useState<Set<CostEstimateLine['section']>>(() => new Set());
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedProject[]) : [];
    } catch {
      return [];
    }
  });
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showCalc, setShowCalc] = useState(false);

  const view3dRef = useRef<Structural3DHandle | null>(null);
  const res = useMemo(() => calculateEstimation(inputs), [inputs]);
  const deferredInputs = useDeferredValue(inputs);
  const deferredRes = useDeferredValue(res);

  // Instant Auto-Save Active Working Draft (Survives browser refresh, phone calls & offline!)
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(inputs));
      setLastSavedTime(
        new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } catch {
      // ignore storage quota
    }
  }, [inputs]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedProjects));
    } catch {
      // ignore storage quota
    }
  }, [savedProjects]);

  const handleUnlock = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pinInput.trim() === APP_PASSCODE) {
      setIsUnlocked(true);
      setPinError(false);
      setPinInput('');
      try {
        sessionStorage.setItem(AUTH_SESSION_KEY, '1');
      } catch {
        // ignore
      }
    } else {
      setPinError(true);
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    setPinInput('');
    setPinError(false);
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const toggleCostSection = (sec: CostEstimateLine['section']) => {
    setHiddenSections((prev) => {
      const next = new Set(prev);
      if (next.has(sec)) next.delete(sec);
      else next.add(sec);
      return next;
    });
  };

  const setStructuralOnlyMode = (only: boolean) => {
    if (only) {
      setHiddenSections(
        new Set([
          'FABRICATION, LABOUR & ACCESSORIES',
          'SURFACE PAINTING & COATING',
          'DECKING & FLOOR SLAB',
          'ROOF, WALL SHEETING & SHUTTERS',
          'MASONRY DADO WALL & FOUNDATIONS',
        ])
      );
    } else {
      setHiddenSections(new Set());
    }
  };

  const isStructuralOnly =
    !hiddenSections.has('STRUCTURAL STEEL') &&
    (
      [
        'FABRICATION, LABOUR & ACCESSORIES',
        'SURFACE PAINTING & COATING',
        'DECKING & FLOOR SLAB',
        'ROOF, WALL SHEETING & SHUTTERS',
        'MASONRY DADO WALL & FOUNDATIONS',
      ] as const
    ).every((s) => hiddenSections.has(s));

  const visibleSubtotal = useMemo(
    () => res.costLines.filter((c) => !hiddenSections.has(c.section)).reduce((a, b) => a + b.amount, 0),
    [res.costLines, hiddenSections]
  );
  const visibleGrandTotal = useMemo(() => {
    const cont = Math.round(visibleSubtotal * (inputs.contingencyPct / 100));
    const gst = Math.round((visibleSubtotal + cont) * (inputs.gstPct / 100));
    return visibleSubtotal + cont + gst;
  }, [visibleSubtotal, inputs.contingencyPct, inputs.gstPct]);
  const visibleCostPerSqm = Math.round(visibleGrandTotal / Math.max(1, res.builtUpAreaSqm));
  const visibleCostPerSqft = Math.round(visibleGrandTotal / (Math.max(1, res.builtUpAreaSqm) * 10.7639));

  const handleUploadLogo = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        saveCustomLogoDataUrl(reader.result);
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetLogo = () => {
    clearCustomLogo();
    setLogoUrl(getBuiltInAssetLogoUrl());
  };

  const handleSaveProject = () => {
    const entry: SavedProject = {
      id: `${Date.now()}`,
      savedAt: new Date().toLocaleString('en-IN'),
      inputs: JSON.parse(JSON.stringify(inputs)) as ProjectInputs,
    };
    setSavedProjects((prev) => [entry, ...prev].slice(0, 20));
  };

  const handleLoadPreset = (key: string) => {
    const preset = PROJECT_PRESETS[key];
    if (preset) {
      setInputs(normalizeProjectInputs(JSON.parse(JSON.stringify(preset.inputs)) as ProjectInputs));
    }
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      const snap = view3dRef.current?.captureDataUrl() ?? null;
      await downloadPdfQuotation(inputs, res, snap);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadExcel = async () => {
    setIsExportingExcel(true);
    try {
      await downloadExcelReport(inputs, res);
    } finally {
      setIsExportingExcel(false);
    }
  };

  const money = (n: number) => formatMoney(n, inputs.currency);

  const selectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileView(tab);
  };

  if (!isUnlocked) {
    return (
      <div className="h-dvh w-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-2xl p-6 space-y-5">
          <div className="flex flex-col items-center text-center gap-2">
            {logoUrl && (
              <div className="bg-white rounded-xl px-3 py-1.5 shadow-sm">
                <img src={logoUrl} alt={inputs.companyName} className="h-9 w-auto object-contain" />
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[11px] font-semibold text-sky-300 mt-1">
              <Lock className="w-3 h-3" />
              Protected Engineering Studio
            </div>
            <h1 className="text-lg font-bold text-white">{inputs.companyName}</h1>
            <p className="text-xs text-slate-400">Enter 4-digit access PIN to unlock PEB &amp; Decking Estimator</p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError(false);
                }}
                placeholder="Enter PIN (0000)"
                className="w-full text-center tracking-[0.6em] text-xl font-mono font-bold bg-slate-950 border border-slate-700 rounded-xl py-3 text-white focus:outline-none focus:border-sky-500"
              />
              {pinError && (
                <p className="text-xs text-rose-400 text-center mt-1.5 font-medium">
                  Incorrect PIN. Please try again.
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', '⌫'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setPinError(false);
                    if (k === 'Clear') setPinInput('');
                    else if (k === '⌫') setPinInput((p) => p.slice(0, -1));
                    else setPinInput((p) => (p.length < 8 ? p + k : p));
                  }}
                  className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-sm font-mono font-semibold text-slate-100 border border-slate-700 transition"
                >
                  {k}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-sky-900/40 transition"
            >
              <Unlock className="w-4 h-4" />
              Unlock Software
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* TOP BAR */}
      <header className="h-13 sm:h-14 shrink-0 bg-slate-900 border-b border-slate-800 px-2.5 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {logoUrl && (
            <div className="bg-white rounded-lg px-1.5 py-1 shrink-0 shadow-sm">
              <img src={logoUrl} alt={inputs.companyName} className="h-6 sm:h-7 w-auto max-w-[96px] sm:max-w-[110px] object-contain" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xs sm:text-sm font-bold tracking-tight text-white truncate">
                {inputs.companyName}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9.5px] font-mono text-emerald-300">
                <CheckCircle2 className="w-2.5 h-2.5" />
                Saved {lastSavedTime}
              </span>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[9.5px] font-semibold text-amber-300">
                  <WifiOff className="w-2.5 h-2.5" />
                  Offline Ready
                </span>
              )}
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate hidden md:block">
              PEB · Multi-Storey · Decking Sheet · AutoCAD 2D/3D &amp; BOQ Studio
            </p>
          </div>
        </div>

        {/* Desktop Template Buttons */}
        <div className="hidden xl:flex items-center gap-1.5 bg-slate-950/70 p-1 rounded-lg border border-slate-800">
          <span className="text-[10px] font-semibold uppercase text-slate-500 px-2">Templates:</span>
          {Object.entries(PROJECT_PRESETS).map(([key, p]) => (
            <button
              key={key}
              onClick={() => handleLoadPreset(key)}
              className="px-2.5 py-1 text-xs rounded-md bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 transition"
            >
              {p.badge}
            </button>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={() => setShowCalc(true)}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold rounded-lg bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/40 transition"
            title="Built-in PEB & Engineering Calculator"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Calc</span>
          </button>

          <button
            onClick={handleSaveProject}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            title="Save Project"
          >
            <Save className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Save</span>
          </button>

          <button
            onClick={() => setShowSavedDrawer((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            title="Templates & Saved Projects"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Projects</span>
          </button>

          <button
            onClick={() => downloadDxfFile(inputs, res)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 transition"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            DXF
          </button>

          <button
            onClick={handleDownloadExcel}
            disabled={isExportingExcel}
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white shadow-sm transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isExportingExcel ? '...' : 'Excel'}</span>
          </button>

          <button
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white shadow-sm transition"
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isExportingPdf ? '...' : 'PDF'}</span>
          </button>

          <button
            onClick={handleLock}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="Lock Application (PIN 0000)"
          >
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          </button>
        </div>
      </header>

      {/* SAVED PROJECTS & PRESETS DRAWER */}
      {showSavedDrawer && (
        <div className="bg-slate-900 border-b border-slate-700 px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-3 z-20 max-h-60 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300 mr-1">Load Preset:</span>
            {Object.entries(PROJECT_PRESETS).map(([key, p]) => (
              <button
                key={key}
                onClick={() => {
                  handleLoadPreset(key);
                  setShowSavedDrawer(false);
                }}
                className="px-2.5 py-1 text-xs rounded bg-slate-800 hover:bg-sky-600 text-slate-200 border border-slate-700"
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-amber-300">Saved on Device:</span>
            {savedProjects.length === 0 ? (
              <span className="text-xs text-slate-500">None yet — click Save to store.</span>
            ) : (
              savedProjects.map((sp) => (
                <div key={sp.id} className="inline-flex items-center bg-slate-950 border border-slate-700 rounded-md overflow-hidden">
                  <button
                    onClick={() => {
                      setInputs(normalizeProjectInputs(sp.inputs));
                      setShowSavedDrawer(false);
                    }}
                    className="px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    {sp.inputs.projectCode} ({sp.inputs.width}×{sp.inputs.length}m)
                  </button>
                  <button
                    onClick={() => setSavedProjects((prev) => prev.filter((x) => x.id !== sp.id))}
                    className="px-1.5 py-1 text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MAIN RESPONSIVE WORKSPACE */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Sidebar: visible on desktop (lg:flex), or when mobileView === 'inputs' on mobile/tablet */}
        <div className={`${mobileView === 'inputs' ? 'flex' : 'hidden'} lg:flex flex-1 lg:flex-none h-full min-h-0 overflow-hidden`}>
          <InputSidebar
            inputs={inputs}
            res={res}
            logoUrl={logoUrl}
            onChange={setInputs}
            onUploadLogo={handleUploadLogo}
            onResetLogo={handleResetLogo}
          />
        </div>

        {/* Right Workspace: visible on desktop, or when mobileView !== 'inputs' on mobile/tablet */}
        <main className={`${mobileView === 'inputs' ? 'hidden' : 'flex'} lg:flex flex-1 min-h-0 flex-col overflow-hidden bg-slate-950`}>
          {/* KPI SUMMARY STRIP */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 sm:gap-2.5 p-2 sm:p-3 border-b border-slate-800/80 bg-slate-900/40 shrink-0">
            <KpiCard
              label="Area & Frames"
              value={`${res.planAreaSqm.toLocaleString('en-IN')} m²`}
              sub={`${res.frameCount} frames · ${inputs.shutters.length} shutters`}
              accent="text-sky-300"
            />
            <KpiCard
              label="Total Steel (Incl. Wastage)"
              value={`${res.grossBilledSteelTonnes.toFixed(2)} MT`}
              sub={`Net ${res.totalSteelTonnes.toFixed(2)} MT + ${res.wastageSteelKg}kg · ${res.steelIntensityKgPerSqm} kg/m²`}
              accent="text-emerald-300"
            />
            <KpiCard
              label={res.deckingAreaSqm > 0 ? 'Decking & Cladding' : 'Roof & Wall Sheets'}
              value={
                res.deckingAreaSqm > 0
                  ? `${res.deckingAreaSqm.toLocaleString('en-IN')} m²`
                  : `${(res.roofAreaSqm + res.netWallAreaSqm).toLocaleString('en-IN')} m²`
              }
              sub={
                res.deckingAreaSqm > 0
                  ? `${res.deckingSheetCount} deck · ${res.slabConcreteCum} m³ conc`
                  : `Roof ${res.roofAreaSqm} · Wall ${res.netWallAreaSqm} m²`
              }
              accent="text-amber-300"
            />
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9.5px] sm:text-[11px] font-medium text-slate-400 uppercase tracking-wide truncate">
                  {isStructuralOnly ? 'Structural Total' : 'Grand Total (Incl. GST)'}
                </span>
                <button
                  onClick={() => setStructuralOnlyMode(!isStructuralOnly)}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9.5px] font-semibold rounded border transition shrink-0 ${
                    isStructuralOnly
                      ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                  title="Toggle Structural Steel Only vs All Works"
                >
                  {isStructuralOnly ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />}
                  {isStructuralOnly ? 'Struct Only' : 'Hide Other'}
                </button>
              </div>
              <div className="text-xs sm:text-base lg:text-lg font-bold font-mono mt-0.5 truncate text-rose-300">
                {money(visibleGrandTotal)}
              </div>
              <div className="text-[9.5px] sm:text-[11px] text-slate-400 mt-0.5 truncate">
                {money(visibleCostPerSqm)}/m² · {money(visibleCostPerSqft)}/sqft
              </div>
            </div>
          </div>

          {/* DESKTOP & TABLET TABS */}
          <div className="hidden md:flex px-3 lg:px-4 pt-1.5 border-b border-slate-800 items-center gap-1.5 bg-slate-900/60 shrink-0 overflow-x-auto">
            {[
              { id: '3d' as const, label: '3D Structural Model', icon: <Box className="w-4 h-4" /> },
              { id: 'cad' as const, label: '2D AutoCAD & Bolt Plans', icon: <DraftingCompass className="w-4 h-4" /> },
              { id: 'bom' as const, label: `BOM (${res.bomItems.length})`, icon: <Layers className="w-4 h-4" /> },
              { id: 'quotation' as const, label: 'Quotation & Cost Estimate', icon: <Calculator className="w-4 h-4" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => selectTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-sky-400 text-sky-300 bg-slate-950'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB CONTENT (Keep 3D mounted for instant 0ms switching & zero lag) */}
          <div
            className={`flex-1 min-h-0 p-1.5 sm:p-3 ${
              activeTab === '3d' || activeTab === 'cad' ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'
            }`}
          >
            <div className={activeTab === '3d' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <Structural3DView ref={view3dRef} inputs={deferredInputs} res={deferredRes} />
            </div>
            {activeTab === 'cad' && (
              <CadDrawingsView inputs={deferredInputs} res={deferredRes} logoUrl={logoUrl} onDownloadPdf={handleDownloadPdf} />
            )}
            {activeTab === 'bom' && <BomTableView inputs={inputs} res={res} />}
            {activeTab === 'quotation' && (
              <QuotationTableView
                inputs={inputs}
                res={res}
                logoUrl={logoUrl}
                onDownloadExcel={handleDownloadExcel}
                onDownloadPdf={handleDownloadPdf}
                hiddenSections={hiddenSections}
                onToggleSection={toggleCostSection}
                onSetStructuralOnly={setStructuralOnlyMode}
              />
            )}
          </div>
        </main>
      </div>

      {/* MOBILE & TABLET BOTTOM NAVIGATION BAR */}
      <nav className="lg:hidden shrink-0 bg-slate-900 border-t border-slate-800 grid grid-cols-5">
        {[
          { id: 'inputs' as const, label: 'Inputs', icon: <SlidersHorizontal className="w-4 h-4" /> },
          { id: '3d' as const, label: '3D View', icon: <Box className="w-4 h-4" /> },
          { id: 'cad' as const, label: '2D CAD', icon: <DraftingCompass className="w-4 h-4" /> },
          { id: 'bom' as const, label: 'BOM', icon: <Layers className="w-4 h-4" /> },
          { id: 'quotation' as const, label: 'Quote', icon: <Calculator className="w-4 h-4" /> },
        ].map((item) => {
          const active = mobileView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setMobileView(item.id);
                if (item.id !== 'inputs') setActiveTab(item.id);
              }}
              className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-semibold transition ${
                active ? 'text-sky-400 bg-slate-950/60 border-t-2 border-sky-400' : 'text-slate-400'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <CalculatorModal open={showCalc} onClose={() => setShowCalc(false)} />
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  accent: string;
}) {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2">
      <div className="text-[9.5px] sm:text-[11px] font-medium text-slate-400 uppercase tracking-wide truncate">{label}</div>
      <div className={`text-xs sm:text-base lg:text-lg font-bold font-mono mt-0.5 truncate ${accent}`}>{value}</div>
      <div className="text-[9.5px] sm:text-[11px] text-slate-400 mt-0.5 truncate">{sub}</div>
    </div>
  );
}

export default App;
