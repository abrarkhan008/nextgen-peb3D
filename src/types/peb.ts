export type BuildingType = 'peb' | 'multistorey' | 'decking';
export type PebFrameType = 'clear_span' | 'multi_span_1' | 'multi_span_2' | 'mono_slope';
export type DesignCode = 'AISC360' | 'IS800' | 'MBMA';
export type CurrencyCode = 'INR' | 'USD';
export type PaintSystem = 'red_oxide_enamel' | 'epoxy_pu' | 'galvanized';
export type ShutterWall = 'left' | 'right' | 'front' | 'rear';
export type ShutterType = 'motorized_rolling' | 'manual_rolling' | 'sectional_door' | 'personnel_door';
export type DadoWallSides = 'all_walls' | 'side_walls_only';

export interface ShutterItem {
  id: string;
  label: string;
  wall: ShutterWall;
  bayIndex: number; // 1-based bay for left/right, or 1..3 (left/center/right) for gable ends
  widthM: number;
  heightM: number;
  type: ShutterType;
}

export interface ProjectInputs {
  // Project & Quotation Metadata
  projectName: string;
  projectCode: string;
  clientName: string;
  clientLocation: string;
  companyName: string;
  companyTagline: string;
  designCode: DesignCode;
  currency: CurrencyCode;
  quotationValidityDays: number;

  // Building Geometry
  buildingType: BuildingType;
  frameType: PebFrameType;
  width: number;
  length: number;
  bayCount: number;
  eaveHeight: number;
  floorCount: number;
  roofSlopeRatio: number;

  // Lower Masonry / Brick Dado Wall (e.g. 3.0m wall, then PEB sheet above)
  includeDadoWall: boolean;
  dadoWallHeightM: number;
  dadoWallSides: DadoWallSides;
  dadoWallThkMm: number;
  dadoWallColor: string;

  // Mezzanine / Decking Slab
  includeDecking: boolean;
  deckingWidth: number;
  deckingLength: number;
  deckingThicknessMm: number;
  slabThicknessMm: number;
  deckingLiveLoadKpa: number;

  // Structural Member Sizing
  colWebDepthStartMm: number;
  colWebDepthEndMm: number;
  colWebThkMm: number;
  colFlangeWidthMm: number;
  colFlangeThkMm: number;

  rafWebDepthStartMm: number;
  rafWebDepthEndMm: number;
  rafWebThkMm: number;
  rafFlangeWidthMm: number;
  rafFlangeThkMm: number;

  purlinProfile: string;
  purlinSpacingM: number;
  girtProfile: string;
  girtLinesPerWall: number;
  eaveStrutProfile: string;
  bracedBayPairs: number;

  // Base Plate & Bolts Configuration
  anchorBoltsPerColumn: 4 | 6;
  basePlateThkMm: number;

  // Paint & Surface Finish
  paintSystem: PaintSystem;
  steelColor: string;

  // Cladding & Sheeting
  includeRoofCladding: boolean;
  includeWallCladding: boolean;
  sheetSpec: string;
  roofSheetColor: string;
  wallSheetColor: string;

  // Editable Left & Right Eave Gutters + Down-take Pipes
  gutterLeft: boolean;
  gutterRight: boolean;
  gutterWidthMm: number;
  gutterDepthMm: number;
  downPipeSpacingM: number;

  skylightCount: number;
  turboVentCount: number;

  // Rolling Shutters & Doors (Placed per Wall & Bay)
  shutters: ShutterItem[];

  // Foundations (Civil)
  includeFoundations: boolean;
  soilBearingCapacityKpa: number;

  // Commercial / Unit Rates
  rates: UnitRates;
  wastageMainPct: number;
  wastageSecondaryPct: number;
  contingencyPct: number;
  gstPct: number;
}

export interface UnitRates {
  mainFramePerKg: number;
  secondaryPerKg: number;
  bracingPerKg: number;
  connectionsPerKg: number;
  msFloorBeamPerKg: number;
  paintPerSqm: number;
  hsBoltEach: number;
  secondaryBoltEach: number;
  anchorBoltEach: number;
  shearStudEach: number;
  roofSheetPerSqm: number;
  wallSheetPerSqm: number;
  dadoWallPerSqm: number;
  deckingSheetPerSqm: number;
  slabConcretePerCum: number;
  flashingPerM: number;
  gutterPerM: number;
  downPipePerM: number;
  skylightEach: number;
  turboVentEach: number;
  shutterMotorizedPerSqm: number;
  shutterManualPerSqm: number;
  shutterSectionalPerSqm: number;
  personnelDoorEach: number;
  excavationPerCum: number;
  pccPerCum: number;
  rccPerCum: number;
  rebarPerKg: number;
  formworkPerSqm: number;
  backfillPerCum: number;
  groutPerKg: number;
}

export type BomCategory =
  | 'main_frames'
  | 'floor_beams'
  | 'secondary'
  | 'connections'
  | 'decking';

export interface BomLineItem {
  category: BomCategory;
  mark: string;
  item: string;
  specification: string;
  qty: number;
  lengthEachM: number;
  kgEach: number;
  totalKg: number;
}

export interface BoltLineItem {
  item: string;
  specification: string;
  quantity: number;
  unitRate: number;
  amount: number;
}

export interface CostEstimateLine {
  sl: number | null;
  section:
    | 'STRUCTURAL STEEL'
    | 'SURFACE PAINTING & COATING'
    | 'DECKING & FLOOR SLAB'
    | 'ROOF, WALL SHEETING & SHUTTERS'
    | 'MASONRY DADO WALL & FOUNDATIONS';
  description: string;
  unit: string;
  quantity: number;
  rate: number;
  amount: number;
  basis: string;
}

export interface CategorySummary {
  label: string;
  weightKg: number;
  tonnes: number;
  kgPerSqm: number;
}

export interface EstimationResult {
  generatedAt: string;
  planAreaSqm: number;
  builtUpAreaSqm: number;
  baySpacingM: number;
  frameCount: number;
  interiorColumnLines: number;
  totalColumns: number;
  ridgeHeightM: number;
  totalBuildingHeightM: number;
  rafterSlopeLengthM: number;
  slopeFactor: number;
  paintSurfaceAreaSqm: number;
  roofAreaSqm: number;
  grossWallAreaSqm: number;
  dadoWallAreaSqm: number;
  shutterAreaSqm: number;
  netWallAreaSqm: number;
  gutterTotalLengthM: number;
  downPipeCount: number;
  downPipeLengthM: number;
  deckingAreaSqm: number;
  deckingSheetCount: number;
  deckingWeightKg: number;
  shearStudCount: number;
  slabConcreteCum: number;

  categorySummaries: CategorySummary[];
  totalSteelKg: number;
  totalSteelTonnes: number;
  steelIntensityKgPerSqm: number;

  bomItems: BomLineItem[];
  boltItems: BoltLineItem[];
  costLines: CostEstimateLine[];

  steelSubtotal: number;
  paintSubtotal: number;
  deckingSubtotal: number;
  claddingSubtotal: number;
  foundationSubtotal: number;
  subtotal: number;
  contingencyAmount: number;
  gstAmount: number;
  grandTotal: number;
  costPerSqm: number;
  costPerSqft: number;
}
