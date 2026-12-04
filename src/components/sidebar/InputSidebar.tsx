import { useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Cpu,
  DoorOpen,
  Droplets,
  ImagePlus,
  IndianRupee,
  Layers,
  Paintbrush,
  Plus,
  Ruler,
  Settings2,
  ShieldCheck,
  Trash2,
  Wand2,
  Wind,
} from 'lucide-react';
import { autoSizeMembers } from '../../engine/pebCalculator';
import {
  BRACING_LOCATION_LABELS,
  BRACING_SECTIONS,
  DADO_WALL_COLORS,
  DEFAULT_RATES,
  EAVE_STRUT_PROFILES,
  FLANGE_BRACE_PROFILES,
  PAINT_SYSTEMS,
  PEB_FRAME_OPTIONS,
  PURLIN_PROFILES,
  SHEET_COLOR_SWATCHES,
  SHUTTER_TYPE_LABELS,
  STEEL_COLOR_SWATCHES,
  createDefaultBracings,
} from '../../engine/presets';
import type {
  BracingItem,
  BracingLocation,
  BracingSection,
  BuildingType,
  CurrencyCode,
  DadoWallSides,
  DesignCode,
  EstimationResult,
  PaintSystem,
  PebFrameType,
  ProjectInputs,
  ShutterItem,
  ShutterType,
  ShutterWall,
  UnitRates,
} from '../../types/peb';

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
  logoUrl: string;
  onChange: (next: ProjectInputs) => void;
  onUploadLogo: (file: File) => void;
  onResetLogo: () => void;
}

type SectionKey = 'geometry' | 'decking' | 'members' | 'paint_sheet_shutter' | 'foundations' | 'rates' | 'project';

export function InputSidebar({ inputs, res, logoUrl, onChange, onUploadLogo, onResetLogo }: Props) {
  const [openSec, setOpenSec] = useState<SectionKey>('geometry');

  const update = <K extends keyof ProjectInputs>(key: K, value: ProjectInputs[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  const updateRate = <K extends keyof UnitRates>(key: K, value: number) => {
    onChange({
      ...inputs,
      rates: { ...inputs.rates, [key]: Number.isFinite(value) ? value : 0 },
    });
  };

  const handleBuildingType = (bt: BuildingType) => {
    const next: ProjectInputs = {
      ...inputs,
      buildingType: bt,
      includeDecking: bt === 'multistorey' || bt === 'decking' ? true : inputs.includeDecking,
      floorCount: bt === 'multistorey' ? Math.max(2, inputs.floorCount) : 1,
      eaveHeight:
        bt === 'multistorey' && inputs.eaveHeight > 5
          ? 3.8
          : bt === 'peb' && inputs.eaveHeight < 5
          ? 6.5
          : inputs.eaveHeight,
    };
    onChange({ ...next, ...autoSizeMembers(next) });
  };

  const handleFrameTypeChange = (ft: PebFrameType) => {
    const isMez = ft === 'mezzanine' || ft === 'multilevel_mezzanine';
    const next: ProjectInputs = {
      ...inputs,
      frameType: ft,
      includeDecking: isMez ? true : inputs.includeDecking,
      mezzanineLevels: ft === 'multilevel_mezzanine' ? Math.max(2, inputs.mezzanineLevels || 3) : 1,
      eaveHeight: ft === 'multilevel_mezzanine' && inputs.eaveHeight < 8 ? 9.5 : inputs.eaveHeight,
    };
    onChange({ ...next, ...autoSizeMembers(next) });
  };

  const handlePaintChange = (ps: PaintSystem) => {
    const info = PAINT_SYSTEMS[ps];
    onChange({
      ...inputs,
      paintSystem: ps,
      paintDftMicrons: info.defaultDft,
      paintCoats: info.defaultCoats,
      rates: { ...inputs.rates, paintPerSqm: info.defaultRate },
    });
  };

  const handleAddBracing = () => {
    const cur = inputs.bracings ?? [];
    const nextBay = Math.min(inputs.bayCount, cur.length === 0 ? 1 : cur.length === 1 ? inputs.bayCount : Math.ceil(inputs.bayCount / 2));
    const item: BracingItem = {
      id: `br-${Date.now()}`,
      bayIndex: Math.max(1, nextBay),
      location: 'roof_and_walls',
      section: 'ROD20',
    };
    update('bracings', [...cur, item]);
  };

  const updateBracing = (id: string, patch: Partial<BracingItem>) => {
    update(
      'bracings',
      (inputs.bracings ?? []).map((b) => (b.id === id ? { ...b, ...patch } : b))
    );
  };

  const removeBracing = (id: string) => {
    update(
      'bracings',
      (inputs.bracings ?? []).filter((b) => b.id !== id)
    );
  };

  const handleAddShutter = () => {
    const idx = inputs.shutters.length + 1;
    const newShutter: ShutterItem = {
      id: `sh-${Date.now()}`,
      label: `RS-${idx}`,
      wall: 'left',
      bayIndex: Math.min(inputs.bayCount, Math.max(1, idx)),
      widthM: 4.5,
      heightM: Math.min(4.8, Math.max(2.4, inputs.eaveHeight - 1.2)),
      type: 'motorized_rolling',
      hasCanopy: true,
      canopyProjectionM: 1.2,
    };
    update('shutters', [...inputs.shutters, newShutter]);
  };

  const updateShutter = (id: string, patch: Partial<ShutterItem>) => {
    update(
      'shutters',
      inputs.shutters.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const removeShutter = (id: string) => {
    update(
      'shutters',
      inputs.shutters.filter((s) => s.id !== id)
    );
  };

  const toggle = (sec: SectionKey) => setOpenSec((cur) => (cur === sec ? 'geometry' : sec));
  const frameGroups = ['Double Slope', 'Special / Mezzanine', 'Curve Roof', 'Single Slope (Mono)'] as const;
  const bracingsList = inputs.bracings ?? [];

  return (
    <aside className="w-full lg:w-[390px] xl:w-[415px] shrink-0 bg-slate-900/95 lg:border-r border-slate-800 flex flex-col h-full overflow-hidden">
      {/* Building Mode Switcher */}
      <div className="p-3 border-b border-slate-800 bg-slate-950/60">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
          Structure Mode
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'peb' as const, label: 'PEB Shed' },
            { id: 'multistorey' as const, label: 'Multi-Storey' },
            { id: 'decking' as const, label: 'Decking Sheet' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => handleBuildingType(m.id)}
              className={`px-2 py-2 rounded-lg text-xs font-semibold transition border ${
                inputs.buildingType === m.id
                  ? 'bg-sky-600 text-white border-sky-400 shadow-sm'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
        {/* 1. GEOMETRY, ALL 13 PEB OPTIONS & LOWER DADO WALL */}
        <Accordion
          title="1. Dimensions, PEB Options & Lower Wall"
          icon={<Ruler className="w-4 h-4 text-sky-400" />}
          isOpen={openSec === 'geometry'}
          onToggle={() => toggle('geometry')}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <NumInput label="Width / Span (m)" value={inputs.width} step={0.5} min={4} onChange={(v) => update('width', v)} />
            <NumInput label="Length (m)" value={inputs.length} step={0.5} min={4} onChange={(v) => update('length', v)} />
            <NumInput
              label="Number of Bays"
              value={inputs.bayCount}
              step={1}
              min={1}
              onChange={(v) => update('bayCount', Math.max(1, Math.round(v)))}
            />
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-1.5 flex flex-col justify-center">
              <span className="text-[10px] text-slate-400 uppercase">Bay Spacing</span>
              <span className="text-xs font-mono font-semibold text-sky-300">{res.baySpacingM.toFixed(2)} m c/c</span>
            </div>
            <NumInput
              label={inputs.buildingType === 'multistorey' ? 'Floor Height (m)' : 'Eave Height (m)'}
              value={inputs.eaveHeight}
              step={0.25}
              min={2.5}
              onChange={(v) => update('eaveHeight', v)}
            />
            {inputs.buildingType === 'multistorey' ? (
              <NumInput
                label="Total Floors (G+N)"
                value={inputs.floorCount}
                step={1}
                min={2}
                max={12}
                onChange={(v) => update('floorCount', Math.max(2, Math.round(v)))}
              />
            ) : (
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Roof Slope</label>
                <select
                  value={inputs.roofSlopeRatio}
                  onChange={(e) => update('roofSlopeRatio', Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value={10}>1 : 10 (5.71°)</option>
                  <option value={12}>1 : 12 (4.76°)</option>
                  <option value={15}>1 : 15 (3.81°)</option>
                  <option value={20}>1 : 20 (2.86°)</option>
                  <option value={6}>1 : 6 (9.46°)</option>
                </select>
              </div>
            )}
          </div>

          <div className="mt-2.5">
            <label className="text-[11px] text-slate-400 block mb-1">PEB Frame Option (Double / Single / Curve / Lean-To / Crane / Mezz)</label>
            <select
              value={inputs.frameType}
              onChange={(e) => handleFrameTypeChange(e.target.value as PebFrameType)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            >
              {frameGroups.map((grp) => (
                <optgroup key={grp} label={grp}>
                  {PEB_FRAME_OPTIONS.filter((o) => o.group === grp).map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="text-[10px] text-slate-400 mt-1">
              {PEB_FRAME_OPTIONS.find((o) => o.id === inputs.frameType)?.description}
            </p>
          </div>

          {/* Frame-specific sub-options */}
          {inputs.frameType === 'multi_gable' && (
            <div className="mt-2 bg-slate-950/70 border border-slate-800 rounded-lg p-2 grid grid-cols-2 gap-2">
              <NumInput label="No. of Gables" value={inputs.gableCount ?? 2} step={1} min={2} max={4} onChange={(v) => update('gableCount', Math.max(2, Math.min(4, Math.round(v))))} />
              <div className="text-[10px] text-slate-400 flex items-center">Valley columns &amp; valley gutter added automatically.</div>
            </div>
          )}

          {inputs.frameType === 'lean_to' && (
            <div className="mt-2 bg-slate-950/70 border border-slate-800 rounded-lg p-2 grid grid-cols-3 gap-2">
              <NumInput label="Lean-To W (m)" value={inputs.leanToWidthM ?? 8} step={0.5} min={3} onChange={(v) => update('leanToWidthM', v)} />
              <NumInput label="Lean Eave (m)" value={inputs.leanToEaveHeightM ?? 4.2} step={0.25} min={2.6} onChange={(v) => update('leanToEaveHeightM', v)} />
              <NumInput label="Slope 1:N" value={inputs.leanToSlopeRatio ?? 10} step={1} min={5} onChange={(v) => update('leanToSlopeRatio', v)} />
            </div>
          )}

          {inputs.frameType === 'eot_crane' && (
            <div className="mt-2 bg-slate-950/70 border border-amber-500/30 rounded-lg p-2 grid grid-cols-2 gap-2">
              <NumInput label="Crane Cap. (Ton)" value={inputs.craneCapacityTon ?? 10} step={2.5} min={2} onChange={(v) => update('craneCapacityTon', v)} />
              <NumInput label="Rail Height (m)" value={inputs.craneRailHeightM ?? 5.0} step={0.25} min={3} max={Math.max(3.5, inputs.eaveHeight - 0.8)} onChange={(v) => update('craneRailHeightM', v)} />
            </div>
          )}

          {inputs.frameType === 'multilevel_mezzanine' && (
            <div className="mt-2 bg-slate-950/70 border border-amber-500/30 rounded-lg p-2 grid grid-cols-2 gap-2">
              <NumInput label="Mezzanine Levels" value={inputs.mezzanineLevels ?? 3} step={1} min={2} max={5} onChange={(v) => update('mezzanineLevels', Math.max(2, Math.min(5, Math.round(v))))} />
              <div className="text-[10px] text-amber-300 flex items-center">Multi-level beams &amp; decking included in Section 2.</div>
            </div>
          )}

          {(inputs.frameType === 'curve_rf' || inputs.frameType === 'curve_lrfm_1') && (
            <div className="mt-2 bg-slate-950/70 border border-sky-500/30 rounded-lg p-2 grid grid-cols-2 gap-2">
              <NumInput label="Arch Rise (m, 0=Auto)" value={inputs.curveArchRiseM ?? 0} step={0.2} min={0} onChange={(v) => update('curveArchRiseM', v)} />
              <div className="text-[10px] text-sky-300 flex items-center">Auto rise ≈ {(inputs.width / 8).toFixed(2)}m arched roof.</div>
            </div>
          )}

          {/* Optional Lower Masonry / Brick Dado Wall */}
          <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-2">
            <label className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
              <div>
                <span className="text-xs font-semibold text-slate-100 block">Lower Brick / Block Wall (Dado)</span>
                <span className="text-[10px] text-slate-400">e.g. 3.0m masonry wall, then PEB sheet above</span>
              </div>
              <input
                type="checkbox"
                checked={inputs.includeDadoWall}
                onChange={(e) => update('includeDadoWall', e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            {inputs.includeDadoWall && (
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <NumInput
                    label="Wall Height (m)"
                    value={inputs.dadoWallHeightM}
                    step={0.5}
                    min={0.5}
                    max={Math.max(1, inputs.eaveHeight - 0.5)}
                    onChange={(v) => update('dadoWallHeightM', v)}
                  />
                  <NumInput
                    label="Wall Thk (mm)"
                    value={inputs.dadoWallThkMm}
                    step={30}
                    min={115}
                    onChange={(v) => update('dadoWallThkMm', v)}
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Apply Dado Wall To</label>
                  <select
                    value={inputs.dadoWallSides}
                    onChange={(e) => update('dadoWallSides', e.target.value as DadoWallSides)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                  >
                    <option value="all_walls">All 4 Walls (Side + Gable Ends)</option>
                    <option value="side_walls_only">Left &amp; Right Side Walls Only</option>
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">Wall Finish Color:</span>
                  <div className="flex items-center gap-1.5">
                    {DADO_WALL_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        onClick={() => update('dadoWallColor', c.hex)}
                        title={c.name}
                        className={`w-4 h-4 rounded border ${
                          inputs.dadoWallColor === c.hex ? 'border-white scale-125' : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={inputs.dadoWallColor}
                      onChange={(e) => update('dadoWallColor', e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                      title="Custom Wall Color"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </Accordion>

        {/* 2. DECKING SHEET & MEZZANINE */}
        <Accordion
          title="2. Decking Sheet & Mezzanine"
          icon={<Layers className="w-4 h-4 text-amber-400" />}
          isOpen={openSec === 'decking'}
          onToggle={() => toggle('decking')}
        >
          <label className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer mb-2.5">
            <span className="text-xs font-medium text-slate-200">Include Composite Decking Slab</span>
            <input
              type="checkbox"
              checked={
                inputs.includeDecking ||
                inputs.buildingType === 'multistorey' ||
                inputs.frameType === 'mezzanine' ||
                inputs.frameType === 'multilevel_mezzanine'
              }
              disabled={inputs.buildingType === 'multistorey'}
              onChange={(e) => update('includeDecking', e.target.checked)}
              className="accent-amber-500 w-4 h-4"
            />
          </label>

          {(inputs.includeDecking ||
            inputs.buildingType === 'multistorey' ||
            inputs.buildingType === 'decking' ||
            inputs.frameType === 'mezzanine' ||
            inputs.frameType === 'multilevel_mezzanine') && (
            <div className="grid grid-cols-2 gap-2.5">
              {inputs.buildingType === 'peb' && (
                <>
                  <NumInput label="Mezzanine Width (m)" value={inputs.deckingWidth} step={0.5} min={3} max={inputs.width} onChange={(v) => update('deckingWidth', v)} />
                  <NumInput label="Mezzanine Length (m)" value={inputs.deckingLength} step={0.5} min={3} max={inputs.length} onChange={(v) => update('deckingLength', v)} />
                </>
              )}
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Decking Sheet TCT</label>
                <select
                  value={inputs.deckingThicknessMm}
                  onChange={(e) => update('deckingThicknessMm', Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value={0.8}>0.8 mm TCT GI 275 GSM</option>
                  <option value={1.0}>1.0 mm TCT GI 275 GSM</option>
                  <option value={1.2}>1.2 mm TCT GI 275 GSM</option>
                </select>
              </div>
              <NumInput label="RCC Slab Depth (mm)" value={inputs.slabThicknessMm} step={5} min={90} onChange={(v) => update('slabThicknessMm', v)} />
              <NumInput label="Live Load (kN/m²)" value={inputs.deckingLiveLoadKpa} step={0.5} min={2} onChange={(v) => update('deckingLiveLoadKpa', v)} />
            </div>
          )}
        </Accordion>

        {/* 3. STEEL SECTIONS, X-BRACING MANAGER, FLANGE BRACING & BOLTS */}
        <Accordion
          title={`3. Steel, X-Bracing (${bracingsList.length}), Flange Bracing & Bolts`}
          icon={<Cpu className="w-4 h-4 text-emerald-400" />}
          isOpen={openSec === 'members'}
          onToggle={() => toggle('members')}
        >
          <button
            onClick={() => onChange({ ...inputs, ...autoSizeMembers(inputs) })}
            className="w-full mb-3 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 transition"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Auto-Size Sections &amp; Bolts for {inputs.width}m Span
          </button>

          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <NumInput label="Col Web D1" value={inputs.colWebDepthStartMm} step={25} min={200} onChange={(v) => update('colWebDepthStartMm', v)} />
              <NumInput label="Col Web D2" value={inputs.colWebDepthEndMm} step={25} min={200} onChange={(v) => update('colWebDepthEndMm', v)} />
              <NumInput label="Col Web Thk" value={inputs.colWebThkMm} step={1} min={4} onChange={(v) => update('colWebThkMm', v)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumInput label="Col Flange W" value={inputs.colFlangeWidthMm} step={10} min={100} onChange={(v) => update('colFlangeWidthMm', v)} />
              <NumInput label="Col Flange Thk" value={inputs.colFlangeThkMm} step={1} min={6} onChange={(v) => update('colFlangeThkMm', v)} />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/70">
              <NumInput label="Raf Web D1" value={inputs.rafWebDepthStartMm} step={25} min={200} onChange={(v) => update('rafWebDepthStartMm', v)} />
              <NumInput label="Raf Web D2" value={inputs.rafWebDepthEndMm} step={25} min={200} onChange={(v) => update('rafWebDepthEndMm', v)} />
              <NumInput label="Raf Web Thk" value={inputs.rafWebThkMm} step={1} min={4} onChange={(v) => update('rafWebThkMm', v)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumInput label="Raf Flange W" value={inputs.rafFlangeWidthMm} step={10} min={100} onChange={(v) => update('rafFlangeWidthMm', v)} />
              <NumInput label="Raf Flange Thk" value={inputs.rafFlangeThkMm} step={1} min={6} onChange={(v) => update('rafFlangeThkMm', v)} />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-800/70">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Anchor Bolts / Col</label>
                <select
                  value={inputs.anchorBoltsPerColumn}
                  onChange={(e) => update('anchorBoltsPerColumn', Number(e.target.value) as 4 | 6)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value={4}>4-Bolt (M20×600)</option>
                  <option value={6}>6-Bolt Heavy (M24×600)</option>
                </select>
              </div>
              <NumInput label="Base Plate Thk (mm)" value={inputs.basePlateThkMm} step={2} min={10} onChange={(v) => update('basePlateThkMm', v)} />
            </div>

            <div className="pt-1 border-t border-slate-800/70 space-y-2">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Purlin Profile</label>
                <select
                  value={inputs.purlinProfile}
                  onChange={(e) => update('purlinProfile', e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {Object.entries(PURLIN_PROFILES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <NumInput label="Purlin Spacing (m)" value={inputs.purlinSpacingM} step={0.05} min={0.9} onChange={(v) => update('purlinSpacingM', v)} />
                <NumInput label="Girt Lines / Wall" value={inputs.girtLinesPerWall} step={1} min={1} onChange={(v) => update('girtLinesPerWall', Math.round(v))} />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Eave Strut / Tie Beam</label>
                <select
                  value={inputs.eaveStrutProfile}
                  onChange={(e) => update('eaveStrutProfile', e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                >
                  {Object.entries(EAVE_STRUT_PROFILES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* X-BRACING FLEXIBLE MANAGER (Add / Delete / Choose Any Bay & Wall/Roof) */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-300">X-Bracing Bays ({bracingsList.length})</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => update('bracings', createDefaultBracings(inputs.bayCount, 2))}
                    className="px-2 py-1 text-[10px] rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                    title="Auto place at End Bays"
                  >
                    Auto Ends
                  </button>
                  <button
                    onClick={handleAddBracing}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded bg-rose-600 hover:bg-rose-500 text-white"
                  >
                    <Plus className="w-3 h-3" />
                    Add X-Bracing
                  </button>
                </div>
              </div>

              {bracingsList.length === 0 ? (
                <p className="text-[10px] text-slate-500 bg-slate-950/60 p-2 rounded border border-slate-800">
                  No X-bracing bays added. Click &ldquo;Add X-Bracing&rdquo; to enter bay # &amp; location.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {bracingsList.map((br) => (
                    <div key={br.id} className="bg-slate-950 border border-slate-800 rounded-lg p-1.5 grid grid-cols-12 gap-1 items-center">
                      <div className="col-span-3">
                        <select
                          value={Math.min(inputs.bayCount, br.bayIndex)}
                          onChange={(e) => updateBracing(br.id, { bayIndex: Number(e.target.value) })}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[11px] text-slate-100"
                        >
                          {Array.from({ length: inputs.bayCount }, (_, i) => i + 1).map((b) => (
                            <option key={b} value={b}>
                              Bay {b}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-5">
                        <select
                          value={br.location}
                          onChange={(e) => updateBracing(br.id, { location: e.target.value as BracingLocation })}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[10px] text-slate-100"
                        >
                          {Object.entries(BRACING_LOCATION_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3">
                        <select
                          value={br.section}
                          onChange={(e) => updateBracing(br.id, { section: e.target.value as BracingSection })}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[10px] text-slate-100"
                        >
                          {Object.entries(BRACING_SECTIONS).map(([k]) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          onClick={() => removeBracing(br.id)}
                          className="p-1 text-slate-500 hover:text-rose-400"
                          title="Delete X-Bracing"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* FLANGE BRACING (RAKER ANGLE) CALCULATION CONTROLS */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-purple-300">Flange Bracing (Raker Angle)</span>
                <span className="text-[10px] font-mono text-purple-200 bg-purple-500/15 border border-purple-500/30 px-1.5 py-0.5 rounded">
                  {res.flangeBracing.totalQty} nos · {res.flangeBracing.totalWeightKg} kg
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Angle Profile</label>
                  <select
                    value={inputs.flangeBraceProfile || 'ISA 50X50X5'}
                    onChange={(e) => update('flangeBraceProfile', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-100"
                  >
                    {Object.entries(FLANGE_BRACE_PROFILES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Rafter Interval</label>
                  <select
                    value={inputs.flangeBraceRafterInterval ?? 2}
                    onChange={(e) => update('flangeBraceRafterInterval', Number(e.target.value) as 1 | 2 | 3)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-100"
                  >
                    <option value={1}>Every Purlin (1 in 1)</option>
                    <option value={2}>Alternate Purlin (1 in 2)</option>
                    <option value={3}>Every 3rd Purlin (1 in 3)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <NumInput
                  label="Col Braces/Side"
                  value={inputs.flangeBraceColPerSide ?? inputs.girtLinesPerWall}
                  step={1}
                  min={1}
                  max={8}
                  onChange={(v) => update('flangeBraceColPerSide', Math.max(1, Math.round(v)))}
                />
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Len Mode</label>
                  <select
                    value={inputs.flangeBraceLengthMode || 'auto'}
                    onChange={(e) => update('flangeBraceLengthMode', e.target.value as 'auto' | 'manual')}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1.5 text-[11px] text-slate-100"
                  >
                    <option value="auto">Auto</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
                <NumInput
                  label="Brace Len (m)"
                  value={
                    inputs.flangeBraceLengthMode === 'manual'
                      ? inputs.flangeBraceManualLengthM ?? 1.15
                      : res.flangeBracing.avgBraceLengthM
                  }
                  step={0.05}
                  min={0.4}
                  onChange={(v) => {
                    onChange({
                      ...inputs,
                      flangeBraceLengthMode: 'manual',
                      flangeBraceManualLengthM: v,
                    });
                  }}
                />
              </div>
            </div>
          </div>
        </Accordion>

        {/* 4. UNIVERSAL PAINT, SHEETING, ROOF MONITOR, GUTTERS & SHUTTERS + CANOPIES */}
        <Accordion
          title={`4. Universal Paint, Monitor, Gutters & Shutters (${inputs.shutters.length})`}
          icon={<Paintbrush className="w-4 h-4 text-orange-400" />}
          isOpen={openSec === 'paint_sheet_shutter'}
          onToggle={() => toggle('paint_sheet_shutter')}
        >
          <div className="space-y-3">
            {/* Universal Paint System */}
            <div className="space-y-2">
              <label className="text-[11px] text-slate-400 block">Steel Paint System (Universal / Industrial)</label>
              <select
                value={inputs.paintSystem}
                onChange={(e) => handlePaintChange(e.target.value as PaintSystem)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
              >
                {Object.entries(PAINT_SYSTEMS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>

              {inputs.paintSystem === 'universal' && (
                <TextInput
                  label="Universal / Custom Paint Specification"
                  value={inputs.customPaintName ?? 'Universal Anti-Corrosive Primer + Enamel / PU'}
                  onChange={(v) => update('customPaintName', v)}
                />
              )}

              <div className="grid grid-cols-3 gap-1.5">
                <NumInput label="DFT (µm)" value={inputs.paintDftMicrons ?? 100} step={10} min={40} onChange={(v) => update('paintDftMicrons', v)} />
                <NumInput label="Coats" value={inputs.paintCoats ?? 2} step={1} min={1} max={5} onChange={(v) => update('paintCoats', Math.round(v))} />
                <NumInput label="Rate / m²" value={inputs.rates.paintPerSqm} step={5} min={0} onChange={(v) => updateRate('paintPerSqm', v)} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] text-slate-400">Universal Color Shade ({inputs.steelColor}):</span>
                  <label className="inline-flex items-center gap-1 text-[10px] text-sky-300 cursor-pointer">
                    <span>Any Color:</span>
                    <input
                      type="color"
                      value={inputs.steelColor}
                      onChange={(e) => update('steelColor', e.target.value)}
                      className="w-6 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STEEL_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      onClick={() => update('steelColor', sw.hex)}
                      title={sw.name}
                      className={`w-5 h-5 rounded-full border-2 transition ${
                        inputs.steelColor === sw.hex ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Sheets */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between text-xs text-slate-200 bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
                  <span>Roof Sheet</span>
                  <input type="checkbox" checked={inputs.includeRoofCladding} onChange={(e) => update('includeRoofCladding', e.target.checked)} className="accent-sky-500" />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
                  <span>Wall Sheet</span>
                  <input type="checkbox" checked={inputs.includeWallCladding} onChange={(e) => update('includeWallCladding', e.target.checked)} className="accent-sky-500" />
                </label>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">Roof Color:</span>
                <div className="flex items-center gap-1">
                  {SHEET_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={`r-${sw.hex}`}
                      onClick={() => update('roofSheetColor', sw.hex)}
                      title={sw.name}
                      className={`w-4 h-4 rounded border ${
                        inputs.roofSheetColor === sw.hex ? 'border-white scale-125' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={inputs.roofSheetColor}
                    onChange={(e) => update('roofSheetColor', e.target.value)}
                    className="w-5 h-4 rounded cursor-pointer bg-transparent border-0"
                    title="Any Roof Sheet Color"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">Wall Color:</span>
                <div className="flex items-center gap-1">
                  {SHEET_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={`w-${sw.hex}`}
                      onClick={() => update('wallSheetColor', sw.hex)}
                      title={sw.name}
                      className={`w-4 h-4 rounded border ${
                        inputs.wallSheetColor === sw.hex ? 'border-sky-400 scale-125' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={inputs.wallSheetColor}
                    onChange={(e) => update('wallSheetColor', e.target.value)}
                    className="w-5 h-4 rounded cursor-pointer bg-transparent border-0"
                    title="Any Wall Sheet Color"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <NumInput label="Skylights (nos)" value={inputs.skylightCount} step={1} min={0} onChange={(v) => update('skylightCount', Math.round(v))} />
                <NumInput label="Turbo Vents (nos)" value={inputs.turboVentCount} step={1} min={0} onChange={(v) => update('turboVentCount', Math.round(v))} />
              </div>
            </div>

            {/* OPTIONAL PEB ROOF MONITOR (Auto or Manual Height & Width) */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <label className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-2 cursor-pointer">
                <span className="text-xs font-semibold text-teal-300 flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5" />
                  PEB Roof Monitor (Optional)
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(inputs.includeRoofMonitor)}
                  onChange={(e) => update('includeRoofMonitor', e.target.checked)}
                  className="accent-teal-500 w-4 h-4"
                />
              </label>

              {inputs.includeRoofMonitor && (
                <div className="bg-slate-950/60 border border-teal-500/30 rounded-lg p-2 space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['auto', 'manual'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => update('roofMonitorMode', mode)}
                        className={`py-1 text-[11px] font-semibold rounded border ${
                          (inputs.roofMonitorMode ?? 'auto') === mode
                            ? 'bg-teal-600 text-white border-teal-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        {mode === 'auto' ? 'Automatic Size' : 'Manual W × H'}
                      </button>
                    ))}
                  </div>

                  {inputs.roofMonitorMode === 'manual' ? (
                    <div className="grid grid-cols-3 gap-1.5">
                      <NumInput label="Width (m)" value={inputs.roofMonitorWidthM ?? 2.8} step={0.2} min={1.0} max={inputs.width * 0.5} onChange={(v) => update('roofMonitorWidthM', v)} />
                      <NumInput label="Height (m)" value={inputs.roofMonitorHeightM ?? 1.2} step={0.1} min={0.5} max={4.0} onChange={(v) => update('roofMonitorHeightM', v)} />
                      <NumInput label="Len (0=Full)" value={inputs.roofMonitorLengthM ?? 0} step={1} min={0} max={inputs.length} onChange={(v) => update('roofMonitorLengthM', v)} />
                    </div>
                  ) : (
                    <div className="text-[11px] font-mono text-teal-200 bg-slate-900/80 px-2 py-1.5 rounded border border-slate-800">
                      Auto Monitor: {res.roofMonitor.widthM}m W × {res.roofMonitor.heightM}m H × {res.roofMonitor.lengthM}m L
                    </div>
                  )}

                  <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                    <span>Include Side Louvers &amp; Bird Mesh</span>
                    <input
                      type="checkbox"
                      checked={Boolean(inputs.roofMonitorLouvered ?? true)}
                      onChange={(e) => update('roofMonitorLouvered', e.target.checked)}
                      className="accent-teal-500"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Editable Left & Right Side Gutters */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <Droplets className="w-3.5 h-3.5" />
                Eave Gutters &amp; Down-take Pipes
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between text-xs text-slate-200 bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800 cursor-pointer">
                  <span>Left Gutter (A)</span>
                  <input type="checkbox" checked={inputs.gutterLeft} onChange={(e) => update('gutterLeft', e.target.checked)} className="accent-sky-500" />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800 cursor-pointer">
                  <span>Right Gutter (B)</span>
                  <input type="checkbox" checked={inputs.gutterRight} onChange={(e) => update('gutterRight', e.target.checked)} className="accent-sky-500" />
                </label>
              </div>
              {(inputs.gutterLeft || inputs.gutterRight) && (
                <div className="grid grid-cols-3 gap-1.5">
                  <NumInput label="Width (mm)" value={inputs.gutterWidthMm} step={25} min={150} onChange={(v) => update('gutterWidthMm', v)} />
                  <NumInput label="Depth (mm)" value={inputs.gutterDepthMm} step={25} min={100} onChange={(v) => update('gutterDepthMm', v)} />
                  <NumInput label="Pipe c/c (m)" value={inputs.downPipeSpacingM} step={1} min={6} onChange={(v) => update('downPipeSpacingM', v)} />
                </div>
              )}
            </div>

            {/* Rolling Shutters & Rolling Shutter Canopies */}
            <div className="pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-orange-300 flex items-center gap-1.5">
                  <DoorOpen className="w-3.5 h-3.5" />
                  Rolling Shutters &amp; Canopies
                </span>
                <button
                  onClick={handleAddShutter}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-orange-600 hover:bg-orange-500 text-white transition"
                >
                  <Plus className="w-3 h-3" />
                  Add Shutter
                </button>
              </div>

              {inputs.shutters.length === 0 ? (
                <p className="text-[11px] text-slate-500 bg-slate-950/60 p-2 rounded border border-slate-800">
                  No shutters placed. Click &ldquo;Add Shutter&rdquo; to place one in any wall &amp; bay.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {inputs.shutters.map((sh) => (
                    <div key={sh.id} className="bg-slate-950 border border-slate-800 rounded-lg p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={sh.label}
                          onChange={(e) => updateShutter(sh.id, { label: e.target.value })}
                          className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-orange-300"
                        />
                        <select
                          value={sh.type}
                          onChange={(e) => updateShutter(sh.id, { type: e.target.value as ShutterType })}
                          className="flex-1 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-slate-200"
                        >
                          {Object.entries(SHUTTER_TYPE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => removeShutter(sh.id)}
                          className="p-1 text-slate-500 hover:text-rose-400"
                          title="Remove Shutter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <div>
                          <label className="text-[10px] text-slate-400 block">Wall</label>
                          <select
                            value={sh.wall}
                            onChange={(e) => updateShutter(sh.id, { wall: e.target.value as ShutterWall, bayIndex: 1 })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[11px] text-slate-100"
                          >
                            <option value="left">Left (A)</option>
                            <option value="right">Right (B)</option>
                            <option value="front">Front Gable</option>
                            <option value="rear">Rear Gable</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block">
                            {sh.wall === 'left' || sh.wall === 'right' ? 'Bay #' : 'Position'}
                          </label>
                          {sh.wall === 'left' || sh.wall === 'right' ? (
                            <select
                              value={Math.min(inputs.bayCount, sh.bayIndex)}
                              onChange={(e) => updateShutter(sh.id, { bayIndex: Number(e.target.value) })}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[11px] text-slate-100"
                            >
                              {Array.from({ length: inputs.bayCount }, (_, i) => i + 1).map((b) => (
                                <option key={b} value={b}>
                                  Bay {b}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <select
                              value={Math.min(3, sh.bayIndex)}
                              onChange={(e) => updateShutter(sh.id, { bayIndex: Number(e.target.value) })}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[11px] text-slate-100"
                            >
                              <option value={1}>Left</option>
                              <option value={2}>Center</option>
                              <option value={3}>Right</option>
                            </select>
                          )}
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block">W (m)</label>
                          <input
                            type="number"
                            step={0.2}
                            min={0.9}
                            value={sh.widthM}
                            onChange={(e) => updateShutter(sh.id, { widthM: Math.max(0.8, parseFloat(e.target.value) || 1) })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block">H (m)</label>
                          <input
                            type="number"
                            step={0.2}
                            min={1.8}
                            value={sh.heightM}
                            onChange={(e) => updateShutter(sh.id, { heightM: Math.max(1.8, parseFloat(e.target.value) || 2) })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-slate-100"
                          />
                        </div>
                      </div>

                      {/* Rolling Shutter Canopy Option */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(sh.hasCanopy)}
                            onChange={(e) => updateShutter(sh.id, { hasCanopy: e.target.checked })}
                            className="accent-amber-500"
                          />
                          <span>Shutter Canopy</span>
                        </label>
                        {sh.hasCanopy && (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400">Proj (m):</span>
                            <input
                              type="number"
                              step={0.1}
                              min={0.6}
                              max={3.0}
                              value={sh.canopyProjectionM ?? 1.2}
                              onChange={(e) => updateShutter(sh.id, { canopyProjectionM: Math.max(0.6, parseFloat(e.target.value) || 1.2) })}
                              className="w-14 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-100"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Accordion>

        {/* 5. FOUNDATIONS */}
        <Accordion
          title="5. Civil Foundations"
          icon={<ShieldCheck className="w-4 h-4 text-purple-400" />}
          isOpen={openSec === 'foundations'}
          onToggle={() => toggle('foundations')}
        >
          <div className="space-y-2">
            <label className="flex items-center justify-between text-xs text-slate-200 bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span>Include Civil Foundations (Excavation, PCC, RCC)</span>
              <input type="checkbox" checked={inputs.includeFoundations} onChange={(e) => update('includeFoundations', e.target.checked)} className="accent-sky-500" />
            </label>
            <NumInput label="Soil Bearing Capacity SBC (kPa)" value={inputs.soilBearingCapacityKpa} step={10} min={80} onChange={(v) => update('soilBearingCapacityKpa', v)} />
          </div>
        </Accordion>

        {/* 6. UNIT RATES & TAXES */}
        <Accordion
          title="6. Unit Rates & GST"
          icon={<IndianRupee className="w-4 h-4 text-rose-400" />}
          isOpen={openSec === 'rates'}
          onToggle={() => toggle('rates')}
        >
          <div className="grid grid-cols-2 gap-2">
            <NumInput label="Main Frame / kg" value={inputs.rates.mainFramePerKg} step={1} min={0} onChange={(v) => updateRate('mainFramePerKg', v)} />
            <NumInput label="Purlin & Girt / kg" value={inputs.rates.secondaryPerKg} step={1} min={0} onChange={(v) => updateRate('secondaryPerKg', v)} />
            <NumInput label="Paint Coating / m²" value={inputs.rates.paintPerSqm} step={5} min={0} onChange={(v) => updateRate('paintPerSqm', v)} />
            <NumInput label="Shutter Canopy / m²" value={inputs.rates.shutterCanopyPerSqm ?? 1850} step={50} min={0} onChange={(v) => updateRate('shutterCanopyPerSqm', v)} />
            <NumInput label="Dado Wall / m²" value={inputs.rates.dadoWallPerSqm} step={25} min={0} onChange={(v) => updateRate('dadoWallPerSqm', v)} />
            <NumInput label="Gutter / m" value={inputs.rates.gutterPerM} step={25} min={0} onChange={(v) => updateRate('gutterPerM', v)} />
            <NumInput label="Down-take Pipe / m" value={inputs.rates.downPipePerM} step={25} min={0} onChange={(v) => updateRate('downPipePerM', v)} />
            <NumInput label="Decking Sheet / m²" value={inputs.rates.deckingSheetPerSqm} step={10} min={0} onChange={(v) => updateRate('deckingSheetPerSqm', v)} />
            <NumInput label="Slab Concrete / m³" value={inputs.rates.slabConcretePerCum} step={100} min={0} onChange={(v) => updateRate('slabConcretePerCum', v)} />
            <NumInput label="Roof Sheet / m²" value={inputs.rates.roofSheetPerSqm} step={10} min={0} onChange={(v) => updateRate('roofSheetPerSqm', v)} />
            <NumInput label="Wall Sheet / m²" value={inputs.rates.wallSheetPerSqm} step={10} min={0} onChange={(v) => updateRate('wallSheetPerSqm', v)} />
            <NumInput label="Motorized Shutter / m²" value={inputs.rates.shutterMotorizedPerSqm} step={50} min={0} onChange={(v) => updateRate('shutterMotorizedPerSqm', v)} />
            <NumInput label="Anchor Bolt / no" value={inputs.rates.anchorBoltEach} step={10} min={0} onChange={(v) => updateRate('anchorBoltEach', v)} />
            <NumInput label="Contingency (%)" value={inputs.contingencyPct} step={0.5} min={0} onChange={(v) => update('contingencyPct', v)} />
            <NumInput label="GST / Tax (%)" value={inputs.gstPct} step={1} min={0} onChange={(v) => update('gstPct', v)} />
          </div>
          <button
            onClick={() => update('rates', { ...DEFAULT_RATES })}
            className="w-full mt-2.5 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700"
          >
            Reset Rates to Market Defaults
          </button>
        </Accordion>

        {/* 7. COMPANY LOGO, CAD TITLE BLOCK & CLIENT METADATA */}
        <Accordion
          title="7. NextGen-Prefab Logo & CAD Title Block"
          icon={<Building2 className="w-4 h-4 text-cyan-400" />}
          isOpen={openSec === 'project'}
          onToggle={() => toggle('project')}
        >
          <div className="space-y-2.5">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-300">Company Logo (CAD, App, Excel &amp; PDF)</span>
                <button
                  onClick={onResetLogo}
                  className="text-[10px] text-slate-400 hover:text-sky-300 underline"
                >
                  Use built-in logo
                </button>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="bg-white rounded p-1 border border-slate-700 shrink-0">
                  {logoUrl && <img src={logoUrl} alt="Logo" className="h-8 w-auto max-w-[110px] object-contain" />}
                </div>
                <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/40">
                  <ImagePlus className="w-3.5 h-3.5" />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadLogo(file);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <TextInput label="Project Code" value={inputs.projectCode} onChange={(v) => update('projectCode', v)} />
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Design Code</label>
                <select
                  value={inputs.designCode}
                  onChange={(e) => update('designCode', e.target.value as DesignCode)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="IS800">IS 800:2007</option>
                  <option value="AISC360">AISC 360</option>
                  <option value="MBMA">MBMA</option>
                </select>
              </div>
            </div>
            <TextInput label="Company Name" value={inputs.companyName} onChange={(v) => update('companyName', v)} />
            <TextInput label="Contractor Name" value={inputs.contractorName ?? ''} onChange={(v) => update('contractorName', v)} />
            <TextInput label="Project Name" value={inputs.projectName} onChange={(v) => update('projectName', v)} />
            <TextInput label="Client Name" value={inputs.clientName} onChange={(v) => update('clientName', v)} />
            <TextInput label="Site Location" value={inputs.clientLocation} onChange={(v) => update('clientLocation', v)} />
            <div className="grid grid-cols-2 gap-2">
              <TextInput label="Drawn By" value={inputs.drawnBy ?? 'NGP'} onChange={(v) => update('drawnBy', v)} />
              <TextInput label="Checked By" value={inputs.checkedBy ?? 'SE'} onChange={(v) => update('checkedBy', v)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Currency</label>
                <select
                  value={inputs.currency}
                  onChange={(e) => update('currency', e.target.value as CurrencyCode)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <NumInput
                label="Validity (Days)"
                value={inputs.quotationValidityDays}
                step={5}
                min={7}
                onChange={(v) => update('quotationValidityDays', Math.round(v))}
              />
            </div>
          </div>
        </Accordion>
      </div>

      <div className="px-3 py-2 bg-slate-950 border-t border-slate-800 flex items-center gap-2 text-[11px] text-slate-400">
        <Settings2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        <span className="truncate">Live 3D, AutoCAD, Flange Bracing &amp; BOQ updates.</span>
      </div>
    </aside>
  );
}

function Accordion({
  title,
  icon,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-slate-800/50 transition text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          {icon}
          <span className="text-xs font-semibold text-slate-200 truncate">{title}</span>
        </div>
        {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />}
      </button>
      {isOpen && <div className="px-3.5 pb-3.5 pt-1">{children}</div>}
    </div>
  );
}

function NumInput({
  label,
  value,
  step = 1,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <label className="text-[11px] text-slate-400 block mb-1 truncate">{label}</label>
      <input
        type="number"
        value={value}
        step={step}
        min={min}
        max={max}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          if (!Number.isNaN(parsed)) onChange(parsed);
        }}
        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm sm:text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-500"
      />
    </div>
  );
}

function TextInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="text-[11px] text-slate-400 block mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm sm:text-xs text-slate-100 focus:outline-none focus:border-sky-500"
      />
    </div>
  );
}
