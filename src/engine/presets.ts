import type {
  BracingItem,
  BracingLocation,
  BracingSection,
  PaintSystem,
  PebFrameType,
  ProjectInputs,
  ShutterType,
  UnitRates,
} from '../types/peb';

export const DEFAULT_RATES: UnitRates = {
  mainFramePerKg: 95,
  secondaryPerKg: 105,
  bracingPerKg: 85,
  connectionsPerKg: 95,
  msFloorBeamPerKg: 98,
  craneGirderPerKg: 108,
  paintPerSqm: 145,
  hsBoltEach: 45,
  secondaryBoltEach: 12,
  anchorBoltEach: 350,
  shearStudEach: 65,
  roofSheetPerSqm: 650,
  wallSheetPerSqm: 600,
  dadoWallPerSqm: 1450,
  deckingSheetPerSqm: 950,
  slabConcretePerCum: 7500,
  flashingPerM: 350,
  gutterPerM: 750,
  downPipePerM: 500,
  skylightEach: 4500,
  turboVentEach: 5500,
  shutterMotorizedPerSqm: 3800,
  shutterManualPerSqm: 2600,
  shutterSectionalPerSqm: 5500,
  shutterCanopyPerSqm: 1850,
  personnelDoorEach: 14500,
  excavationPerCum: 350,
  pccPerCum: 6000,
  rccPerCum: 8500,
  rebarPerKg: 75,
  formworkPerSqm: 550,
  backfillPerCum: 200,
  groutPerKg: 45,
};

export const PAINT_SYSTEMS: Record<
  PaintSystem,
  { label: string; shortLabel: string; defaultRate: number; defaultDft: number; defaultCoats: number }
> = {
  universal: {
    label: 'Universal Paint System (Custom Primer + Topcoat / Any RAL Shade)',
    shortLabel: 'Universal Paint',
    defaultRate: 165,
    defaultDft: 100,
    defaultCoats: 2,
  },
  red_oxide_enamel: {
    label: 'Red Oxide Primer + Synthetic Enamel (2 Coats)',
    shortLabel: 'Red Oxide + Enamel',
    defaultRate: 145,
    defaultDft: 85,
    defaultCoats: 2,
  },
  epoxy_pu: {
    label: 'Epoxy Zinc Phosphate Primer + PU Topcoat',
    shortLabel: 'Epoxy + PU',
    defaultRate: 235,
    defaultDft: 140,
    defaultCoats: 3,
  },
  zinc_rich_epoxy: {
    label: 'Zinc Rich Epoxy Primer + MIO + PU Finish (Coastal / Heavy)',
    shortLabel: 'Zinc Rich + MIO + PU',
    defaultRate: 295,
    defaultDft: 180,
    defaultCoats: 3,
  },
  alkyd_primer: {
    label: 'Universal Alkyd Anti-Corrosive Primer + Gloss Enamel',
    shortLabel: 'Universal Alkyd',
    defaultRate: 155,
    defaultDft: 90,
    defaultCoats: 2,
  },
  galvanized: {
    label: 'Hot-Dip Galvanized Finish (85 Micron)',
    shortLabel: 'Hot-Dip Galvanized',
    defaultRate: 320,
    defaultDft: 85,
    defaultCoats: 1,
  },
};

export const STEEL_COLOR_SWATCHES = [
  { name: 'Industrial Sky Blue (RAL 5015)', hex: '#0284c7' },
  { name: 'Royal Epoxy Blue (RAL 5010)', hex: '#1d4ed8' },
  { name: 'Red Oxide (RAL 3009)', hex: '#b91c1c' },
  { name: 'Signal Red (RAL 3001)', hex: '#dc2626' },
  { name: 'Slate Charcoal (RAL 7016)', hex: '#475569' },
  { name: 'Steel Grey (RAL 7040)', hex: '#64748b' },
  { name: 'Emerald Teal (RAL 6016)', hex: '#0d9488' },
  { name: 'Industrial Yellow (RAL 1023)', hex: '#eab308' },
  { name: 'Jet Black (RAL 9005)', hex: '#1e293b' },
  { name: 'Pure White (RAL 9010)', hex: '#f1f5f9' },
];

export const SHEET_COLOR_SWATCHES = [
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Sky Blue', hex: '#0284c7' },
  { name: 'Brick Terracotta', hex: '#991b1b' },
  { name: 'Slate Grey', hex: '#475569' },
  { name: 'Off-White', hex: '#e2e8f0' },
  { name: 'Forest Green', hex: '#15803d' },
  { name: 'Deep Charcoal', hex: '#1e293b' },
  { name: 'Sand Beige', hex: '#d6c7a9' },
];

export const DADO_WALL_COLORS = [
  { name: 'Plastered Grey', hex: '#94a3b8' },
  { name: 'Terracotta Brick', hex: '#9a3412' },
  { name: 'Sandstone Cream', hex: '#d6d3d1' },
  { name: 'Concrete Slate', hex: '#64748b' },
];

export const PEB_FRAME_OPTIONS: Array<{
  id: PebFrameType;
  label: string;
  shortName: string;
  group: 'Double Slope' | 'Special / Mezzanine' | 'Curve Roof' | 'Single Slope (Mono)';
  description: string;
}> = [
  {
    id: 'clear_span',
    label: 'Double Slope - RF (Clear Span)',
    shortName: 'Double Slope RF',
    group: 'Double Slope',
    description: 'Clear span gable portal frame with no interior columns',
  },
  {
    id: 'multi_span_1',
    label: 'Double Slope - LRFM 1 (1 Int. Col)',
    shortName: 'Double Slope LRFM 1',
    group: 'Double Slope',
    description: 'Double slope rigid frame with 1 center interior column line',
  },
  {
    id: 'multi_span_2',
    label: 'Double Slope - LRFM 2 (2 Int. Cols)',
    shortName: 'Double Slope LRFM 2',
    group: 'Double Slope',
    description: 'Double slope rigid frame with 2 interior column lines',
  },
  {
    id: 'multi_gable',
    label: 'Double Slope - Multi Gable',
    shortName: 'Multi Gable',
    group: 'Double Slope',
    description: 'Twin/multi-gable roof bays with central valley column & valley gutter',
  },
  {
    id: 'lean_to',
    label: 'Double Slope with Lean-To',
    shortName: 'Double Slope + Lean-To',
    group: 'Special / Mezzanine',
    description: 'Main gable building with attached lower mono-slope lean-to shed',
  },
  {
    id: 'eot_crane',
    label: 'Double Slope with EOT Crane',
    shortName: 'PEB + EOT Crane',
    group: 'Special / Mezzanine',
    description: 'Gable frame with column crane brackets/corbels & crane runway girders',
  },
  {
    id: 'mezzanine',
    label: 'Double Slope - With Mezzanine',
    shortName: 'PEB + Mezzanine',
    group: 'Special / Mezzanine',
    description: 'Double slope PEB shed with single-level mezzanine floor & columns',
  },
  {
    id: 'multilevel_mezzanine',
    label: 'Multilevel Mezzanine (G+2 / G+3)',
    shortName: 'Multilevel Mezzanine',
    group: 'Special / Mezzanine',
    description: 'Double slope PEB shed with multiple elevated mezzanine deck levels',
  },
  {
    id: 'curve_rf',
    label: 'Curve Roof - RF (Clear Span)',
    shortName: 'Curve Roof RF',
    group: 'Curve Roof',
    description: 'Arched / curved rafter clear-span roof profile',
  },
  {
    id: 'curve_lrfm_1',
    label: 'Curve Roof - LRFM 1 (1 Int. Col)',
    shortName: 'Curve Roof LRFM 1',
    group: 'Curve Roof',
    description: 'Arched / curved roof with 1 center interior column line',
  },
  {
    id: 'mono_slope',
    label: 'Single Slope - RF (Clear Span)',
    shortName: 'Single Slope RF',
    group: 'Single Slope (Mono)',
    description: 'Mono-slope single shed clear span with no interior columns',
  },
  {
    id: 'mono_lrfm_1',
    label: 'Single Slope - LRFM 1 (1 Int. Col)',
    shortName: 'Single Slope LRFM 1',
    group: 'Single Slope (Mono)',
    description: 'Mono-slope single shed with 1 interior column line',
  },
  {
    id: 'mono_lrfm_2',
    label: 'Single Slope - LRFM 2 (2 Int. Cols)',
    shortName: 'Single Slope LRFM 2',
    group: 'Single Slope (Mono)',
    description: 'Mono-slope single shed with 2 interior column lines',
  },
];

export const BRACING_LOCATION_LABELS: Record<BracingLocation, string> = {
  roof_and_walls: 'Roof + Both Walls',
  roof_only: 'Roof Only',
  both_walls: 'Both Side Walls',
  left_wall: 'Left Wall (Grid A)',
  right_wall: 'Right Wall (Grid G)',
};

export const BRACING_SECTIONS: Record<BracingSection, { label: string; spec: string; kgPerM: number }> = {
  ROD20: { label: 'Ø20 mm Rod + Turnbuckle', spec: 'ROD 20mm MS/HT', kgPerM: 2.466 },
  ROD16: { label: 'Ø16 mm Rod + Turnbuckle', spec: 'ROD 16mm MS/HT', kgPerM: 1.578 },
  CHS114: { label: 'CHS 114.3×3.6 Pipe Bracing', spec: 'CHS 114.3×3.6mm', kgPerM: 9.84 },
  CHS88: { label: 'CHS 88.9×3.2 Pipe Bracing', spec: 'CHS 88.9×3.2mm', kgPerM: 6.76 },
  ISA65: { label: 'ISA 65×65×6 Angle Bracing', spec: 'ISA 65×65×6mm', kgPerM: 5.8 },
};

export const FLANGE_BRACE_PROFILES: Record<string, { label: string; kgPerM: number }> = {
  'ISA 40X40X4': { label: 'ISA 40×40×4 mm (2.40 kg/m)', kgPerM: 2.4 },
  'ISA 50X50X5': { label: 'ISA 50×50×5 mm (3.80 kg/m)', kgPerM: 3.8 },
  'ISA 50X50X6': { label: 'ISA 50×50×6 mm (4.50 kg/m)', kgPerM: 4.5 },
  'ISA 65X65X6': { label: 'ISA 65×65×6 mm (5.80 kg/m)', kgPerM: 5.8 },
};

export const SHUTTER_TYPE_LABELS: Record<ShutterType, string> = {
  motorized_rolling: 'Motorized GI Rolling Shutter',
  manual_rolling: 'Manual Gear Rolling Shutter',
  sectional_door: 'Insulated Sectional Overhead Door',
  personnel_door: 'Industrial Steel Personnel Door',
};

export const PURLIN_PROFILES: Record<string, { label: string; kgPerM: number }> = {
  'Z150X50X20X2.0': { label: 'Z150×50×20×2.0 mm (4.65 kg/m)', kgPerM: 4.65 },
  'Z175X55X20X2.5': { label: 'Z175×55×20×2.5 mm (6.20 kg/m)', kgPerM: 6.2 },
  'Z200X60X20X2.5': { label: 'Z200×60×20×2.5 mm (6.85 kg/m)', kgPerM: 6.85 },
  'Z200X60X20X3.15': { label: 'Z200×60×20×3.15 mm (8.59 kg/m)', kgPerM: 8.59 },
  'Z250X70X20X3.15': { label: 'Z250×70×20×3.15 mm (10.12 kg/m)', kgPerM: 10.12 },
};

export const EAVE_STRUT_PROFILES: Record<string, { label: string; kgPerM: number }> = {
  'C150X65X20X2': { label: 'C150×65×20×2.0 mm (5.05 kg/m)', kgPerM: 5.05 },
  'C200X75X20X2': { label: 'C200×75×20×2.0 mm (6.00 kg/m)', kgPerM: 6.0 },
  'C200X75X20X2.5': { label: 'C200×75×20×2.5 mm (7.45 kg/m)', kgPerM: 7.45 },
};

export function createDefaultBracings(bayCount: number, pairs = 2): BracingItem[] {
  const bays = Math.max(1, Math.round(bayCount));
  const list: BracingItem[] = [
    { id: 'br-1', bayIndex: 1, location: 'roof_and_walls', section: 'ROD20' },
  ];
  if (pairs >= 2 && bays >= 2) {
    list.push({ id: 'br-2', bayIndex: bays, location: 'roof_and_walls', section: 'ROD20' });
  }
  if (pairs >= 3 && bays >= 5) {
    list.push({
      id: 'br-3',
      bayIndex: Math.ceil(bays / 2),
      location: 'roof_and_walls',
      section: 'ROD20',
    });
  }
  return list;
}

export function normalizeProjectInputs(raw: ProjectInputs): ProjectInputs {
  const bayCount = Math.max(1, Math.round(raw.bayCount || 1));
  const bracings =
    Array.isArray(raw.bracings) && raw.bracings.length > 0
      ? raw.bracings.map((b, i) => ({
          id: b.id || `br-${i + 1}`,
          bayIndex: Math.min(bayCount, Math.max(1, Math.round(b.bayIndex || 1))),
          location: b.location || 'roof_and_walls',
          section: b.section || 'ROD20',
        }))
      : createDefaultBracings(bayCount, raw.bracedBayPairs ?? 2);

  return {
    ...raw,
    rates: { ...DEFAULT_RATES, ...(raw.rates || {}) },
    bracings,
    customPaintName: raw.customPaintName ?? 'Universal Anti-Corrosive Primer + Enamel / PU Finish',
    paintDftMicrons: raw.paintDftMicrons ?? PAINT_SYSTEMS[raw.paintSystem || 'universal']?.defaultDft ?? 100,
    paintCoats: raw.paintCoats ?? 2,
    flangeBraceProfile: raw.flangeBraceProfile ?? 'ISA 50X50X5',
    flangeBraceRafterInterval: raw.flangeBraceRafterInterval ?? 2,
    flangeBraceColPerSide: raw.flangeBraceColPerSide ?? Math.max(2, raw.girtLinesPerWall || 2),
    flangeBraceLengthMode: raw.flangeBraceLengthMode ?? 'auto',
    flangeBraceManualLengthM: raw.flangeBraceManualLengthM ?? 1.15,
    includeRoofMonitor: raw.includeRoofMonitor ?? false,
    roofMonitorMode: raw.roofMonitorMode ?? 'auto',
    roofMonitorWidthM: raw.roofMonitorWidthM ?? 2.8,
    roofMonitorHeightM: raw.roofMonitorHeightM ?? 1.2,
    roofMonitorLengthM: raw.roofMonitorLengthM ?? 0,
    roofMonitorLouvered: raw.roofMonitorLouvered ?? true,
    gableCount: raw.gableCount ?? 2,
    leanToWidthM: raw.leanToWidthM ?? 8,
    leanToEaveHeightM: raw.leanToEaveHeightM ?? Math.max(3.5, (raw.eaveHeight || 6.5) - 2.2),
    leanToSlopeRatio: raw.leanToSlopeRatio ?? 10,
    craneCapacityTon: raw.craneCapacityTon ?? 10,
    craneRailHeightM: raw.craneRailHeightM ?? Math.max(3.5, (raw.eaveHeight || 8) - 2.2),
    mezzanineLevels: raw.mezzanineLevels ?? (raw.frameType === 'multilevel_mezzanine' ? 3 : 1),
    curveArchRiseM: raw.curveArchRiseM ?? 0,
    contractorName: raw.contractorName ?? 'NextGen-Prefab Turnkey Division',
    structuralEngineer: raw.structuralEngineer ?? 'NextGen-Prefab Structural Engineering',
    drawnBy: raw.drawnBy ?? 'NGP-CAD',
    checkedBy: raw.checkedBy ?? 'SE',
    shutters: (raw.shutters || []).map((s) => ({
      ...s,
      hasCanopy: s.hasCanopy ?? false,
      canopyProjectionM: s.canopyProjectionM ?? 1.2,
    })),
  };
}

export const PROJECT_PRESETS: Record<string, { name: string; badge: string; inputs: ProjectInputs }> = {
  peb_warehouse: {
    name: 'PEB Warehouse (30m × 80.99m)',
    badge: 'Double Slope RF',
    inputs: {
      projectName: 'Industrial Warehouse PEB1',
      projectCode: 'NGP-PEB-01',
      clientName: 'Andes Logistics & Warehousing Pvt. Ltd.',
      clientLocation: 'Mysore Industrial Estate, Karnataka',
      companyName: 'NextGen-Prefab',
      companyTagline: 'PEB & Structural Steel Solutions',
      contractorName: 'NextGen-Prefab Turnkey Solutions',
      structuralEngineer: 'NextGen-Prefab Design Cell',
      drawnBy: 'NGP',
      checkedBy: 'SE',
      designCode: 'IS800',
      currency: 'INR',
      quotationValidityDays: 30,

      buildingType: 'peb',
      frameType: 'clear_span',
      width: 30.0,
      length: 80.99,
      bayCount: 13,
      eaveHeight: 6.5,
      floorCount: 1,
      roofSlopeRatio: 10,
      gableCount: 2,
      leanToWidthM: 8,
      leanToEaveHeightM: 4.2,
      leanToSlopeRatio: 10,
      craneCapacityTon: 10,
      craneRailHeightM: 5.0,
      mezzanineLevels: 1,
      curveArchRiseM: 0,

      includeDadoWall: false,
      dadoWallHeightM: 3.0,
      dadoWallSides: 'all_walls',
      dadoWallThkMm: 230,
      dadoWallColor: '#94a3b8',

      includeDecking: false,
      deckingWidth: 30,
      deckingLength: 18.69,
      deckingThicknessMm: 1.0,
      slabThicknessMm: 125,
      deckingLiveLoadKpa: 5.0,

      colWebDepthStartMm: 450,
      colWebDepthEndMm: 1120,
      colWebThkMm: 5,
      colFlangeWidthMm: 180,
      colFlangeThkMm: 12,

      rafWebDepthStartMm: 1120,
      rafWebDepthEndMm: 820,
      rafWebThkMm: 5,
      rafFlangeWidthMm: 150,
      rafFlangeThkMm: 14,

      purlinProfile: 'Z200X60X20X3.15',
      purlinSpacingM: 1.45,
      girtProfile: 'Z200X60X20X3.15',
      girtLinesPerWall: 3,
      eaveStrutProfile: 'C200X75X20X2',
      bracedBayPairs: 2,
      bracings: [
        { id: 'br-1', bayIndex: 1, location: 'roof_and_walls', section: 'CHS114' },
        { id: 'br-2', bayIndex: 13, location: 'roof_and_walls', section: 'CHS114' },
      ],
      flangeBraceProfile: 'ISA 50X50X5',
      flangeBraceRafterInterval: 2,
      flangeBraceColPerSide: 3,
      flangeBraceLengthMode: 'auto',
      flangeBraceManualLengthM: 1.16,

      includeRoofMonitor: false,
      roofMonitorMode: 'auto',
      roofMonitorWidthM: 3.0,
      roofMonitorHeightM: 1.2,
      roofMonitorLengthM: 0,
      roofMonitorLouvered: true,

      anchorBoltsPerColumn: 4,
      basePlateThkMm: 16,

      paintSystem: 'universal',
      customPaintName: 'Universal Anti-Corrosive Primer + Synthetic Enamel (RAL Shade)',
      paintDftMicrons: 100,
      paintCoats: 2,
      steelColor: '#0284c7',

      includeRoofCladding: true,
      includeWallCladding: true,
      sheetSpec: '0.47 mm TCT colour-coated profiled sheet (AZ150)',
      roofSheetColor: '#1d4ed8',
      wallSheetColor: '#e2e8f0',

      gutterLeft: true,
      gutterRight: true,
      gutterWidthMm: 300,
      gutterDepthMm: 150,
      downPipeSpacingM: 14,

      skylightCount: 12,
      turboVentCount: 8,

      shutters: [
        {
          id: 'sh-1',
          label: 'RS-1',
          wall: 'left',
          bayIndex: 2,
          widthM: 4.5,
          heightM: 4.8,
          type: 'motorized_rolling',
          hasCanopy: true,
          canopyProjectionM: 1.2,
        },
        {
          id: 'sh-2',
          label: 'RS-2',
          wall: 'left',
          bayIndex: 11,
          widthM: 4.5,
          heightM: 4.8,
          type: 'motorized_rolling',
          hasCanopy: true,
          canopyProjectionM: 1.2,
        },
        {
          id: 'sh-3',
          label: 'RS-3',
          wall: 'front',
          bayIndex: 2,
          widthM: 5.0,
          heightM: 5.0,
          type: 'motorized_rolling',
          hasCanopy: false,
          canopyProjectionM: 1.2,
        },
      ],

      includeFoundations: true,
      soilBearingCapacityKpa: 150,

      rates: { ...DEFAULT_RATES },
      wastageMainPct: 3,
      wastageSecondaryPct: 2,
      contingencyPct: 3,
      gstPct: 18,
    },
  },

  peb_with_3m_wall: {
    name: 'PEB w/ 3m Masonry Wall + Monitor',
    badge: '3m Wall + Monitor',
    inputs: {
      projectName: 'Agro & Flour Mills Shed with 3.0m Brick Wall & Roof Monitor',
      projectCode: 'NGP-WALL-02',
      clientName: 'Deccan Agro & Flour Mills Pvt. Ltd.',
      clientLocation: 'Hosur SIPCOT Industrial Park',
      companyName: 'NextGen-Prefab',
      companyTagline: 'PEB & Structural Steel Solutions',
      contractorName: 'NextGen-Prefab Turnkey Solutions',
      structuralEngineer: 'NextGen-Prefab Design Cell',
      drawnBy: 'NGP',
      checkedBy: 'SE',
      designCode: 'IS800',
      currency: 'INR',
      quotationValidityDays: 30,

      buildingType: 'peb',
      frameType: 'multi_span_1',
      width: 30.0,
      length: 54.0,
      bayCount: 9,
      eaveHeight: 7.5,
      floorCount: 1,
      roofSlopeRatio: 10,
      gableCount: 2,
      leanToWidthM: 8,
      leanToEaveHeightM: 4.5,
      leanToSlopeRatio: 10,
      craneCapacityTon: 10,
      craneRailHeightM: 5.2,
      mezzanineLevels: 1,
      curveArchRiseM: 0,

      includeDadoWall: true,
      dadoWallHeightM: 3.0,
      dadoWallSides: 'all_walls',
      dadoWallThkMm: 230,
      dadoWallColor: '#94a3b8',

      includeDecking: false,
      deckingWidth: 25,
      deckingLength: 18,
      deckingThicknessMm: 1.0,
      slabThicknessMm: 125,
      deckingLiveLoadKpa: 5.0,

      colWebDepthStartMm: 400,
      colWebDepthEndMm: 850,
      colWebThkMm: 6,
      colFlangeWidthMm: 200,
      colFlangeThkMm: 10,

      rafWebDepthStartMm: 850,
      rafWebDepthEndMm: 650,
      rafWebThkMm: 6,
      rafFlangeWidthMm: 200,
      rafFlangeThkMm: 10,

      purlinProfile: 'Z200X60X20X2.5',
      purlinSpacingM: 1.5,
      girtProfile: 'Z200X60X20X2.5',
      girtLinesPerWall: 3,
      eaveStrutProfile: 'C200X75X20X2',
      bracedBayPairs: 2,
      bracings: [
        { id: 'br-w1', bayIndex: 1, location: 'roof_and_walls', section: 'CHS114' },
        { id: 'br-w2', bayIndex: 5, location: 'roof_only', section: 'ROD20' },
        { id: 'br-w3', bayIndex: 9, location: 'roof_and_walls', section: 'CHS114' },
      ],
      flangeBraceProfile: 'ISA 50X50X5',
      flangeBraceRafterInterval: 2,
      flangeBraceColPerSide: 3,
      flangeBraceLengthMode: 'auto',
      flangeBraceManualLengthM: 1.15,

      includeRoofMonitor: true,
      roofMonitorMode: 'auto',
      roofMonitorWidthM: 3.2,
      roofMonitorHeightM: 1.3,
      roofMonitorLengthM: 0,
      roofMonitorLouvered: true,

      anchorBoltsPerColumn: 4,
      basePlateThkMm: 20,

      paintSystem: 'epoxy_pu',
      customPaintName: 'Epoxy Zinc Phosphate Primer + PU Topcoat',
      paintDftMicrons: 140,
      paintCoats: 3,
      steelColor: '#0284c7',

      includeRoofCladding: true,
      includeWallCladding: true,
      sheetSpec: '0.50 mm TCT colour-coated profiled sheet (AZ150)',
      roofSheetColor: '#991b1b',
      wallSheetColor: '#e2e8f0',

      gutterLeft: true,
      gutterRight: true,
      gutterWidthMm: 300,
      gutterDepthMm: 150,
      downPipeSpacingM: 12,

      skylightCount: 10,
      turboVentCount: 0,

      shutters: [
        {
          id: 'sh-w1',
          label: 'RS-1',
          wall: 'left',
          bayIndex: 2,
          widthM: 4.5,
          heightM: 4.8,
          type: 'motorized_rolling',
          hasCanopy: true,
          canopyProjectionM: 1.5,
        },
        {
          id: 'sh-w2',
          label: 'RS-2',
          wall: 'right',
          bayIndex: 7,
          widthM: 4.5,
          heightM: 4.8,
          type: 'motorized_rolling',
          hasCanopy: true,
          canopyProjectionM: 1.5,
        },
      ],

      includeFoundations: true,
      soilBearingCapacityKpa: 160,

      rates: { ...DEFAULT_RATES, paintPerSqm: 235 },
      wastageMainPct: 3,
      wastageSecondaryPct: 2,
      contingencyPct: 3,
      gstPct: 18,
    },
  },

  peb_mezzanine: {
    name: 'PEB + Multilevel Mezzanine / Crane',
    badge: 'PEB + Mezzanine',
    inputs: {
      projectName: 'Precision Manufacturing Plant + Multilevel Mezzanine',
      projectCode: 'NGP-MEZ-03',
      clientName: 'Apex Precision Components Ltd.',
      clientLocation: 'Pune Chakan MIDC, Maharashtra',
      companyName: 'NextGen-Prefab',
      companyTagline: 'PEB & Structural Steel Solutions',
      contractorName: 'NextGen-Prefab Turnkey Solutions',
      structuralEngineer: 'NextGen-Prefab Design Cell',
      drawnBy: 'NGP',
      checkedBy: 'SE',
      designCode: 'IS800',
      currency: 'INR',
      quotationValidityDays: 30,

      buildingType: 'peb',
      frameType: 'multilevel_mezzanine',
      width: 36.0,
      length: 60.0,
      bayCount: 10,
      eaveHeight: 10.5,
      floorCount: 1,
      roofSlopeRatio: 10,
      gableCount: 2,
      leanToWidthM: 8,
      leanToEaveHeightM: 5.0,
      leanToSlopeRatio: 10,
      craneCapacityTon: 10,
      craneRailHeightM: 7.0,
      mezzanineLevels: 2,
      curveArchRiseM: 0,

      includeDadoWall: true,
      dadoWallHeightM: 2.5,
      dadoWallSides: 'side_walls_only',
      dadoWallThkMm: 230,
      dadoWallColor: '#94a3b8',

      includeDecking: true,
      deckingWidth: 36.0,
      deckingLength: 18.0,
      deckingThicknessMm: 1.0,
      slabThicknessMm: 125,
      deckingLiveLoadKpa: 5.0,

      colWebDepthStartMm: 450,
      colWebDepthEndMm: 950,
      colWebThkMm: 6,
      colFlangeWidthMm: 200,
      colFlangeThkMm: 12,

      rafWebDepthStartMm: 950,
      rafWebDepthEndMm: 650,
      rafWebThkMm: 6,
      rafFlangeWidthMm: 180,
      rafFlangeThkMm: 12,

      purlinProfile: 'Z200X60X20X2.5',
      purlinSpacingM: 1.5,
      girtProfile: 'Z200X60X20X2.5',
      girtLinesPerWall: 3,
      eaveStrutProfile: 'C200X75X20X2',
      bracedBayPairs: 2,
      bracings: [
        { id: 'br-m1', bayIndex: 1, location: 'roof_and_walls', section: 'CHS114' },
        { id: 'br-m2', bayIndex: 10, location: 'roof_and_walls', section: 'CHS114' },
      ],
      flangeBraceProfile: 'ISA 50X50X5',
      flangeBraceRafterInterval: 2,
      flangeBraceColPerSide: 3,
      flangeBraceLengthMode: 'auto',
      flangeBraceManualLengthM: 1.2,

      includeRoofMonitor: false,
      roofMonitorMode: 'auto',
      roofMonitorWidthM: 3.6,
      roofMonitorHeightM: 1.4,
      roofMonitorLengthM: 0,
      roofMonitorLouvered: true,

      anchorBoltsPerColumn: 6,
      basePlateThkMm: 20,

      paintSystem: 'epoxy_pu',
      customPaintName: 'Epoxy Zinc Phosphate Primer + PU Topcoat',
      paintDftMicrons: 140,
      paintCoats: 3,
      steelColor: '#1d4ed8',

      includeRoofCladding: true,
      includeWallCladding: true,
      sheetSpec: '0.50 mm TCT colour-coated profiled sheet (AZ150)',
      roofSheetColor: '#475569',
      wallSheetColor: '#e2e8f0',

      gutterLeft: true,
      gutterRight: true,
      gutterWidthMm: 300,
      gutterDepthMm: 150,
      downPipeSpacingM: 12,

      skylightCount: 16,
      turboVentCount: 10,

      shutters: [
        {
          id: 'sh-m1',
          label: 'RS-1',
          wall: 'right',
          bayIndex: 3,
          widthM: 4.5,
          heightM: 5.0,
          type: 'motorized_rolling',
          hasCanopy: true,
          canopyProjectionM: 1.4,
        },
        {
          id: 'sh-m2',
          label: 'PD-1',
          wall: 'front',
          bayIndex: 1,
          widthM: 1.2,
          heightM: 2.2,
          type: 'personnel_door',
          hasCanopy: false,
          canopyProjectionM: 1.0,
        },
      ],

      includeFoundations: true,
      soilBearingCapacityKpa: 180,

      rates: { ...DEFAULT_RATES, paintPerSqm: 235 },
      wastageMainPct: 3,
      wastageSecondaryPct: 2,
      contingencyPct: 3,
      gstPct: 18,
    },
  },

  mono_slope_shed: {
    name: 'Single Slope Shed / Curve Option',
    badge: 'Single Slope',
    inputs: {
      projectName: 'Single Slope Industrial Shed (Mono-Slope RF)',
      projectCode: 'NGP-MONO-04',
      clientName: 'Surya Logistics & Cold Storage',
      clientLocation: 'Peenya Industrial Area, Bengaluru',
      companyName: 'NextGen-Prefab',
      companyTagline: 'PEB & Structural Steel Solutions',
      contractorName: 'NextGen-Prefab Turnkey Solutions',
      structuralEngineer: 'NextGen-Prefab Design Cell',
      drawnBy: 'NGP',
      checkedBy: 'SE',
      designCode: 'IS800',
      currency: 'INR',
      quotationValidityDays: 30,

      buildingType: 'peb',
      frameType: 'mono_slope',
      width: 18.0,
      length: 42.0,
      bayCount: 7,
      eaveHeight: 6.0,
      floorCount: 1,
      roofSlopeRatio: 10,
      gableCount: 2,
      leanToWidthM: 6,
      leanToEaveHeightM: 4.0,
      leanToSlopeRatio: 10,
      craneCapacityTon: 5,
      craneRailHeightM: 4.5,
      mezzanineLevels: 1,
      curveArchRiseM: 0,

      includeDadoWall: true,
      dadoWallHeightM: 2.4,
      dadoWallSides: 'all_walls',
      dadoWallThkMm: 230,
      dadoWallColor: '#94a3b8',

      includeDecking: false,
      deckingWidth: 18,
      deckingLength: 12,
      deckingThicknessMm: 1.0,
      slabThicknessMm: 125,
      deckingLiveLoadKpa: 5.0,

      colWebDepthStartMm: 350,
      colWebDepthEndMm: 650,
      colWebThkMm: 5,
      colFlangeWidthMm: 160,
      colFlangeThkMm: 10,

      rafWebDepthStartMm: 650,
      rafWebDepthEndMm: 500,
      rafWebThkMm: 5,
      rafFlangeWidthMm: 150,
      rafFlangeThkMm: 12,

      purlinProfile: 'Z175X55X20X2.5',
      purlinSpacingM: 1.45,
      girtProfile: 'Z175X55X20X2.5',
      girtLinesPerWall: 2,
      eaveStrutProfile: 'C200X75X20X2',
      bracedBayPairs: 2,
      bracings: [
        { id: 'br-s1', bayIndex: 1, location: 'roof_and_walls', section: 'ROD20' },
        { id: 'br-s2', bayIndex: 7, location: 'roof_and_walls', section: 'ROD20' },
      ],
      flangeBraceProfile: 'ISA 50X50X5',
      flangeBraceRafterInterval: 2,
      flangeBraceColPerSide: 2,
      flangeBraceLengthMode: 'auto',
      flangeBraceManualLengthM: 1.05,

      includeRoofMonitor: false,
      roofMonitorMode: 'auto',
      roofMonitorWidthM: 2.2,
      roofMonitorHeightM: 1.0,
      roofMonitorLengthM: 0,
      roofMonitorLouvered: true,

      anchorBoltsPerColumn: 4,
      basePlateThkMm: 16,

      paintSystem: 'universal',
      customPaintName: 'Universal Anti-Corrosive Primer + Enamel',
      paintDftMicrons: 100,
      paintCoats: 2,
      steelColor: '#0d9488',

      includeRoofCladding: true,
      includeWallCladding: true,
      sheetSpec: '0.47 mm TCT colour-coated profiled sheet (AZ150)',
      roofSheetColor: '#0284c7',
      wallSheetColor: '#e2e8f0',

      gutterLeft: true,
      gutterRight: false,
      gutterWidthMm: 300,
      gutterDepthMm: 150,
      downPipeSpacingM: 12,

      skylightCount: 6,
      turboVentCount: 4,

      shutters: [
        {
          id: 'sh-ms1',
          label: 'RS-1',
          wall: 'left',
          bayIndex: 2,
          widthM: 4.0,
          heightM: 4.5,
          type: 'motorized_rolling',
          hasCanopy: true,
          canopyProjectionM: 1.2,
        },
      ],

      includeFoundations: true,
      soilBearingCapacityKpa: 150,

      rates: { ...DEFAULT_RATES },
      wastageMainPct: 3,
      wastageSecondaryPct: 2,
      contingencyPct: 3,
      gstPct: 18,
    },
  },
};
