import type { PaintSystem, ProjectInputs, ShutterType, UnitRates } from '../types/peb';

export const DEFAULT_RATES: UnitRates = {
  mainFramePerKg: 95,
  secondaryPerKg: 105,
  bracingPerKg: 85,
  connectionsPerKg: 95,
  msFloorBeamPerKg: 98,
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
  personnelDoorEach: 14500,
  excavationPerCum: 350,
  pccPerCum: 6000,
  rccPerCum: 8500,
  rebarPerKg: 75,
  formworkPerSqm: 550,
  backfillPerCum: 200,
  groutPerKg: 45,
};

export const PAINT_SYSTEMS: Record<PaintSystem, { label: string; defaultRate: number }> = {
  red_oxide_enamel: { label: 'Red Oxide Primer + Synthetic Enamel (2 Coats)', defaultRate: 145 },
  epoxy_pu: { label: 'Epoxy Zinc Phosphate Primer + PU Topcoat', defaultRate: 235 },
  galvanized: { label: 'Hot-Dip Galvanized Finish (85 Micron)', defaultRate: 320 },
};

export const STEEL_COLOR_SWATCHES = [
  { name: 'Industrial Sky Blue', hex: '#0284c7' },
  { name: 'Royal Epoxy Blue', hex: '#1d4ed8' },
  { name: 'Red Oxide', hex: '#b91c1c' },
  { name: 'Slate Charcoal', hex: '#475569' },
  { name: 'Emerald Teal', hex: '#0d9488' },
];

export const SHEET_COLOR_SWATCHES = [
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Brick Terracotta', hex: '#991b1b' },
  { name: 'Slate Grey', hex: '#475569' },
  { name: 'Off-White', hex: '#e2e8f0' },
  { name: 'Forest Green', hex: '#15803d' },
  { name: 'Deep Charcoal', hex: '#1e293b' },
];

export const DADO_WALL_COLORS = [
  { name: 'Plastered Grey', hex: '#94a3b8' },
  { name: 'Terracotta Brick', hex: '#9a3412' },
  { name: 'Sandstone Cream', hex: '#d6d3d1' },
  { name: 'Concrete Slate', hex: '#64748b' },
];

export const SHUTTER_TYPE_LABELS: Record<ShutterType, string> = {
  motorized_rolling: 'Motorized GI Rolling Shutter',
  manual_rolling: 'Manual Gear Rolling Shutter',
  sectional_door: 'Insulated Sectional Overhead Door',
  personnel_door: 'Industrial Steel Personnel Door',
};

export const PURLIN_PROFILES: Record<string, { label: string; kgPerM: number }> = {
  'Z150X50X20X2.0': { label: 'Z150×50×20×2.0 mm (4.65 kg/m)', kgPerM: 4.65 },
  'Z175X55X20X2.5': { label: 'Z175×55×20×2.5 mm (6.20 kg/m)', kgPerM: 6.20 },
  'Z200X60X20X2.5': { label: 'Z200×60×20×2.5 mm (6.85 kg/m)', kgPerM: 6.85 },
  'Z200X60X20X3.15': { label: 'Z200×60×20×3.15 mm (8.59 kg/m)', kgPerM: 8.59 },
  'Z250X70X20X3.15': { label: 'Z250×70×20×3.15 mm (10.12 kg/m)', kgPerM: 10.12 },
};

export const EAVE_STRUT_PROFILES: Record<string, { label: string; kgPerM: number }> = {
  'C150X65X20X2': { label: 'C150×65×20×2.0 mm (5.05 kg/m)', kgPerM: 5.05 },
  'C200X75X20X2': { label: 'C200×75×20×2.0 mm (6.00 kg/m)', kgPerM: 6.00 },
  'C200X75X20X2.5': { label: 'C200×75×20×2.5 mm (7.45 kg/m)', kgPerM: 7.45 },
};

export const PROJECT_PRESETS: Record<string, { name: string; badge: string; inputs: ProjectInputs }> = {
  peb_warehouse: {
    name: 'PEB Warehouse (30m × 80.99m)',
    badge: 'PEB1 Standard',
    inputs: {
      projectName: 'Industrial Warehouse PEB1',
      projectCode: 'NGP-PEB-01',
      clientName: 'Andes Logistics & Warehousing Pvt. Ltd.',
      clientLocation: 'Mysore Industrial Estate, Karnataka',
      companyName: 'NextGen-Prefab',
      companyTagline: 'Pre-Engineered Buildings · Structural Steel · Composite Decking',
      designCode: 'AISC360',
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

      anchorBoltsPerColumn: 4,
      basePlateThkMm: 16,

      paintSystem: 'red_oxide_enamel',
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
        },
        {
          id: 'sh-2',
          label: 'RS-2',
          wall: 'left',
          bayIndex: 11,
          widthM: 4.5,
          heightM: 4.8,
          type: 'motorized_rolling',
        },
        {
          id: 'sh-3',
          label: 'RS-3',
          wall: 'front',
          bayIndex: 2,
          widthM: 5.0,
          heightM: 5.0,
          type: 'motorized_rolling',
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
    name: 'PEB w/ 3m Masonry Wall + Sheets',
    badge: '3m Wall + PEB',
    inputs: {
      projectName: 'Logistics Shed with 3.0m Brick Wall & PEB Upper Cladding',
      projectCode: 'NGP-WALL-02',
      clientName: 'Deccan Cold Chain & Logistics',
      clientLocation: 'Hosur SIPCOT Industrial Park',
      companyName: 'NextGen-Prefab',
      companyTagline: 'Pre-Engineered Buildings · Structural Steel · Composite Decking',
      designCode: 'IS800',
      currency: 'INR',
      quotationValidityDays: 30,

      buildingType: 'peb',
      frameType: 'clear_span',
      width: 25.0,
      length: 54.0,
      bayCount: 9,
      eaveHeight: 7.0,
      floorCount: 1,
      roofSlopeRatio: 10,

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
      colWebDepthEndMm: 900,
      colWebThkMm: 5,
      colFlangeWidthMm: 180,
      colFlangeThkMm: 12,

      rafWebDepthStartMm: 900,
      rafWebDepthEndMm: 650,
      rafWebThkMm: 5,
      rafFlangeWidthMm: 150,
      rafFlangeThkMm: 12,

      purlinProfile: 'Z200X60X20X2.5',
      purlinSpacingM: 1.45,
      girtProfile: 'Z200X60X20X2.5',
      girtLinesPerWall: 2,
      eaveStrutProfile: 'C200X75X20X2',
      bracedBayPairs: 2,

      anchorBoltsPerColumn: 4,
      basePlateThkMm: 16,

      paintSystem: 'epoxy_pu',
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
      turboVentCount: 6,

      shutters: [
        {
          id: 'sh-w1',
          label: 'RS-1',
          wall: 'left',
          bayIndex: 2,
          widthM: 4.5,
          heightM: 4.8,
          type: 'motorized_rolling',
        },
        {
          id: 'sh-w2',
          label: 'RS-2',
          wall: 'right',
          bayIndex: 7,
          widthM: 4.5,
          heightM: 4.8,
          type: 'motorized_rolling',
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
    name: 'PEB Factory + Mezzanine Decking',
    badge: 'PEB + Deck',
    inputs: {
      projectName: 'Precision Manufacturing Plant + Office Mezzanine',
      projectCode: 'NGP-MEZ-03',
      clientName: 'Apex Precision Components Ltd.',
      clientLocation: 'Pune Chakan MIDC, Maharashtra',
      companyName: 'NextGen-Prefab',
      companyTagline: 'Pre-Engineered Buildings · Structural Steel · Composite Decking',
      designCode: 'IS800',
      currency: 'INR',
      quotationValidityDays: 30,

      buildingType: 'peb',
      frameType: 'multi_span_1',
      width: 36.0,
      length: 60.0,
      bayCount: 10,
      eaveHeight: 8.5,
      floorCount: 1,
      roofSlopeRatio: 10,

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

      colWebDepthStartMm: 400,
      colWebDepthEndMm: 900,
      colWebThkMm: 6,
      colFlangeWidthMm: 180,
      colFlangeThkMm: 12,

      rafWebDepthStartMm: 900,
      rafWebDepthEndMm: 650,
      rafWebThkMm: 6,
      rafFlangeWidthMm: 160,
      rafFlangeThkMm: 12,

      purlinProfile: 'Z200X60X20X2.5',
      purlinSpacingM: 1.5,
      girtProfile: 'Z200X60X20X2.5',
      girtLinesPerWall: 3,
      eaveStrutProfile: 'C200X75X20X2',
      bracedBayPairs: 2,

      anchorBoltsPerColumn: 4,
      basePlateThkMm: 16,

      paintSystem: 'epoxy_pu',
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
        },
        {
          id: 'sh-m2',
          label: 'PD-1',
          wall: 'front',
          bayIndex: 1,
          widthM: 1.2,
          heightM: 2.2,
          type: 'personnel_door',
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

  multistorey_steel: {
    name: 'Multi-Storey Steel Building (G+3 + Decking)',
    badge: 'Multi-Storey',
    inputs: {
      projectName: 'Commercial Tech Hub G+3 Composite Steel',
      projectCode: 'NGP-MSB-04',
      clientName: 'Horizon Tech Parks Pvt. Ltd.',
      clientLocation: 'Hyderabad Financial District',
      companyName: 'NextGen-Prefab',
      companyTagline: 'Pre-Engineered Buildings · Structural Steel · Composite Decking',
      designCode: 'IS800',
      currency: 'INR',
      quotationValidityDays: 45,

      buildingType: 'multistorey',
      frameType: 'multi_span_2',
      width: 24.0,
      length: 42.0,
      bayCount: 7,
      eaveHeight: 3.8,
      floorCount: 4,
      roofSlopeRatio: 15,

      includeDadoWall: false,
      dadoWallHeightM: 3.0,
      dadoWallSides: 'all_walls',
      dadoWallThkMm: 230,
      dadoWallColor: '#94a3b8',

      includeDecking: true,
      deckingWidth: 24.0,
      deckingLength: 42.0,
      deckingThicknessMm: 1.0,
      slabThicknessMm: 130,
      deckingLiveLoadKpa: 4.0,

      colWebDepthStartMm: 400,
      colWebDepthEndMm: 400,
      colWebThkMm: 10,
      colFlangeWidthMm: 250,
      colFlangeThkMm: 16,

      rafWebDepthStartMm: 500,
      rafWebDepthEndMm: 500,
      rafWebThkMm: 8,
      rafFlangeWidthMm: 200,
      rafFlangeThkMm: 14,

      purlinProfile: 'Z200X60X20X2.5',
      purlinSpacingM: 1.4,
      girtProfile: 'Z175X55X20X2.5',
      girtLinesPerWall: 2,
      eaveStrutProfile: 'C200X75X20X2',
      bracedBayPairs: 2,

      anchorBoltsPerColumn: 6,
      basePlateThkMm: 22,

      paintSystem: 'epoxy_pu',
      steelColor: '#475569',

      includeRoofCladding: true,
      includeWallCladding: false,
      sheetSpec: '0.50 mm TCT standing seam / profiled roof sheet',
      roofSheetColor: '#1e293b',
      wallSheetColor: '#e2e8f0',

      gutterLeft: true,
      gutterRight: true,
      gutterWidthMm: 250,
      gutterDepthMm: 150,
      downPipeSpacingM: 14,

      skylightCount: 0,
      turboVentCount: 6,

      shutters: [],

      includeFoundations: true,
      soilBearingCapacityKpa: 200,

      rates: { ...DEFAULT_RATES, paintPerSqm: 235 },
      wastageMainPct: 3,
      wastageSecondaryPct: 2,
      contingencyPct: 3,
      gstPct: 18,
    },
  },
};
