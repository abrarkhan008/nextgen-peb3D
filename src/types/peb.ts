export type BuildingType = 'peb' | 'multistorey' | 'decking';

export type PebFrameType =
  | 'clear_span'
  | 'multi_span_1'
  | 'multi_span_2'
  | 'multi_gable'
  | 'lean_to'
  | 'eot_crane'
  | 'mezzanine'
  | 'multilevel_mezzanine'
  | 'curve_rf'
  | 'curve_lrfm_1'
  | 'mono_slope'
  | 'mono_lrfm_1'
  | 'mono_lrfm_2';

export type DesignCode = 'AISC360' | 'IS800' | 'MBMA';
export type CurrencyCode = 'INR' | 'USD';
export type PaintSystem =
  | 'universal'
  | 'red_oxide_enamel'
  | 'epoxy_pu'
  | 'zinc_rich_epoxy'
  | 'alkyd_primer'
  | 'galvanized';

export type ShutterWall = 'left' | 'right' | 'front' | 'rear';
export type ShutterType =
  | 'motorized_rolling'
  | 'manual_rolling'
  | 'sectional_door'
  | 'sliding_door'
  | 'personnel_door'
  | 'window_sliding'
  | 'window_fixed'
  | 'louver_vent';
export type DadoWallSides = 'all_walls' | 'side_walls_only';

export type BracingLocation = 'roof_and_walls' | 'roof_only' | 'both_walls' | 'left_wall' | 'right_wall';
export type BracingSection = 'ROD20' | 'ROD16' | 'CHS114' | 'CHS88' | 'ISA65';

export type BoltDiaMm = 12 | 16 | 20 | 24 | 27 | 30 | 36;
export type TurboVentPlacement = 'ridge' | 'left_slope' | 'right_slope' | 'both_slopes';
export type KneeJointType = 'side_mount' | 'top_mount';
export type SkylightAlignment = 'staggered' | 'bay_center' | 'continuous_strip' | 'eave_line' | 'ridge_line';
export type SkylightSide = 'both_slopes' | 'left_slope' | 'right_slope';
export type StaircasePosition = 'left_bay' | 'right_bay' | 'center' | 'front_left' | 'rear_right';

export interface TurboVentPositionItem {
  id: string;
  bayIndex: number; // 1-based bay #
  placement: 'ridge' | 'left_slope' | 'right_slope';
  bayOffsetPct?: number; // 10..90% along bay length
  slopeOffsetPct?: number; // 15..85% from eave to ridge
}

export interface CustomCostItem {
  id: string;
  description: string;
  unit: string;
  quantity: number;
  rate: number;
  basis?: string;
}

export interface StaircaseConfig {
  id: string;
  label: string;
  bayIndex: number; // 1-based bay #
  position: StaircasePosition;
  stairWidthM: number;
  stepsPerFloor: number; // editable step count (add/delete steps)
  stepRiserMm: number;
  stepTreadMm: number;
  includeHandrail: boolean;
}

export interface ConnectionPlateSpec {
  plateWidthMm: number;
  plateHeightMm: number;
  plateThkMm: number;
  boltDiaMm: BoltDiaMm;
  boltCount: number;
}

export interface BracingItem {
  id: string;
  bayIndex: number; // 1-based bay # (between Grid bayIndex and bayIndex + 1)
  location: BracingLocation;
  section: BracingSection;
}

export interface ShutterItem {
  id: string;
  label: string;
  wall: ShutterWall;
  bayIndex: number; // 1-based bay for left/right, or 1..3 (left/center/right) for gable ends
  widthM: number;
  heightM: number;
  sillHeightM?: number; // 0 for doors/shutters; >0 for windows/louvers
  type: ShutterType;
  hasCanopy?: boolean;
  canopyProjectionM?: number;
}

export interface ProjectInputs {
  // Project & Quotation Metadata
  projectName: string;
  projectCode: string;
  clientName: string;
  clientLocation: string;
  companyName: string;
  companyTagline: string;
  contractorName?: string;
  structuralEngineer?: string;
  drawnBy?: string;
  checkedBy?: string;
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

  // Extended Frame-Specific Options (Lean-To, Multi-Gable, EOT Crane, Mezzanine, Curve Roof)
  gableCount?: number;
  leanToWidthM?: number;
  leanToEaveHeightM?: number;
  leanToSlopeRatio?: number;
  craneCapacityTon?: number;
  craneRailHeightM?: number;
  mezzanineLevels?: number;
  curveArchRiseM?: number;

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
  deckingElevationM?: number;
  deckingJoistSpacingM?: number;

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

  // Custom End Frame / Gable Frame Columns & Rafters (Frame 1 & Frame N)
  customEndFrameCols?: boolean;
  endColWebDepthStartMm?: number;
  endColWebDepthEndMm?: number;
  endColWebThkMm?: number;
  endColFlangeWidthMm?: number;
  endColFlangeThkMm?: number;

  customEndFrameRafters?: boolean;
  endRafWebDepthStartMm?: number;
  endRafWebDepthEndMm?: number;
  endRafWebThkMm?: number;
  endRafFlangeWidthMm?: number;
  endRafFlangeThkMm?: number;

  // Rafter R2 & Center Rafter Independent Sizing (Taper - Equal - Taper)
  raf2ProfileType?: 'equal' | 'taper';
  raf2WebDepthStartMm?: number;
  raf2WebDepthEndMm?: number;
  raf2WebThkMm?: number;
  raf2FlangeWidthMm?: number;
  raf2FlangeThkMm?: number;
  centerRafterWebDepthEndMm?: number;
  rafterLengthMode?: 'auto' | 'manual';
  raf1LengthM?: number;
  raf2LengthM?: number;
  raf3LengthM?: number;
  kneeJointType?: KneeJointType;

  // Rafter Dividing Parts & Center Rafter (e.g. R1 - R2 - Center Rafter - R2 - R1)
  rafterPartsPerSide?: 1 | 2 | 3;
  includeCenterRafter?: boolean;
  centerRafterSpanM?: number;

  // Gable End Wind Columns & Footings
  includeWindColumns?: boolean;
  windColumnsPerGable?: number;
  windColumnSection?: string;
  windColMode?: 'preset' | 'custom';
  windColCustomDepthMm?: number;
  windColCustomFlangeMm?: number;
  windColCustomWebThkMm?: number;
  windColCustomFlangeThkMm?: number;
  windColCustomKgPerM?: number;
  windColAnchorBoltsPerCol?: number;
  windColAnchorBoltDiaMm?: BoltDiaMm;
  windColBasePlateLengthMm?: number;
  windColBasePlateWidthMm?: number;
  windColBasePlateThkMm?: number;
  includeWindColFootings?: boolean;

  // Staircase & Steps (for Decking Sheet & Multi-Storey)
  includeStaircase?: boolean;
  staircases?: StaircaseConfig[];

  // Connection Plates & Splice Bolts (Col-to-R1, R1-to-R2, R2-to-Center/Ridge)
  boltGrade?: '8.8' | '10.9';
  connColToRaf1?: ConnectionPlateSpec;
  connRaf1ToRaf2?: ConnectionPlateSpec;
  connRaf2ToCenter?: ConnectionPlateSpec;

  // Column & Rafter Web Stiffeners
  includeWebStiffeners?: boolean;
  stiffenerThkMm?: number;
  colStiffenersPerCol?: number;
  rafStiffenersPerSide?: number;

  // Purlins, Lapping, Cleats, Girts & Sag Rods
  purlinProfile: string;
  purlinSpacingM: number;
  includePurlinLapping?: boolean;
  purlinLapLengthMm?: number;
  purlinCleatMode?: 'preset' | 'custom';
  purlinCleatSpec?: string;
  customCleatWidthMm?: number;
  customCleatHeightMm?: number;
  customCleatThkMm?: number;
  purlinCleatBoltsEach?: 2 | 4;
  includeSagRods?: boolean;
  sagRodDiaMm?: 10 | 12 | 16;
  sagRodRowsPerBay?: 1 | 2 | 3;
  includeWallSagRods?: boolean;

  girtProfile: string;
  girtLinesPerWall: number;
  includeWallGirts?: boolean;
  includeGableGirts?: boolean;
  includeEaveStruts?: boolean;
  includeTieBeams?: boolean;
  intermediateTieBeamLines?: number;
  eaveStrutProfile: string;
  tieBeamMode?: 'preset' | 'custom';
  tieBeamSection?: string;
  tieBeamCustomSpec?: string;
  tieBeamCustomDiaOrWidthMm?: number;
  tieBeamCustomDepthMm?: number;
  tieBeamCustomThkMm?: number;
  tieBeamCustomKgPerM?: number;
  bracedBayPairs: number;
  bracings?: BracingItem[];
  wallBracingTiers?: 'auto' | 1 | 2 | 3;

  // Flange Bracing (Raker Angle) Parameters
  flangeBraceMode?: 'preset' | 'custom';
  flangeBraceProfile?: string;
  customFlangeBraceLegAMm?: number;
  customFlangeBraceLegBMm?: number;
  customFlangeBraceThkMm?: number;
  flangeBraceRafterInterval?: 1 | 2 | 3; // 1 = every purlin, 2 = alternate purlin, 3 = every 3rd purlin
  flangeBraceColPerSide?: number;
  endWallOneSideFlangeBrace?: boolean;
  flangeBraceLengthMode?: 'auto' | 'manual';
  flangeBraceManualLengthM?: number;

  // PEB Roof Monitor (Optional Ridge Monitor)
  includeRoofMonitor?: boolean;
  roofMonitorMode?: 'auto' | 'manual';
  roofMonitorWidthM?: number;
  roofMonitorHeightM?: number;
  roofMonitorLengthM?: number; // 0 = auto full length
  roofMonitorLouvered?: boolean;

  // Base Plate & Anchor Bolts Configuration (4, 6, 8, 10, 12+ editable)
  anchorBoltsPerColumn: number;
  anchorBoltDiaMm?: BoltDiaMm;
  anchorBoltLengthMm?: number;
  basePlateWidthMm?: number;
  basePlateLengthMm?: number;
  basePlateThkMm: number;
  includeBaseStiffeners?: boolean;

  // Paint & Surface Finish (Including Universal Paint & Area Calculation)
  paintSystem: PaintSystem;
  customPaintName?: string;
  paintDftMicrons?: number;
  paintCoats?: number;
  paintAreaMode?: 'auto' | 'manual';
  manualPaintAreaSqm?: number;
  includeSecondaryInPaint?: boolean;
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

  includeSkylights?: boolean;
  skylightCount: number;
  skylightAlignment?: SkylightAlignment;
  skylightSide?: SkylightSide;
  skylightWidthM?: number;
  skylightLengthM?: number;
  turboVentCount: number;
  turboVentDiaInch?: 18 | 21 | 24 | 30;
  turboVentPlacement?: TurboVentPlacement;
  turboVentStartBay?: number;
  turboVentEndBay?: number;
  turboVentPositionMode?: 'auto' | 'custom';
  turboVentCustomPositions?: TurboVentPositionItem[];

  // Rolling Shutters, Doors & Windows (Placed per Wall & Bay)
  shutters: ShutterItem[];

  // Foundations (Civil)
  includeFoundations: boolean;
  soilBearingCapacityKpa: number;

  // Commercial / Unit Rates, Fabrication Charges, Custom Notes & Extra Items
  rates: UnitRates;
  wastageMainPct: number;
  wastageSecondaryPct: number;
  contingencyPct: number;
  gstPct: number;
  includeFabricationCharges?: boolean;
  fabricationChargeMode?: 'per_kg' | 'lumpsum';
  fabricationRatePerKg?: number;
  fabricationLumpsum?: number;
  customCostItems?: CustomCostItem[];
  customGeneralNotes?: string[];
  cadSingleSideLabels?: boolean;
  // Wind Load (IS 875 Part 3) & Design Load Parameters (IS 800:2007 / AISC 360)
  basicWindSpeedMs?: number;
  windTerrainCategory?: 1 | 2 | 3 | 4;
  windRiskCoeffK1?: number;
  windTopoFactorK3?: number;
  windInternalCoeffCpi?: number;
  liveLoadRoofKpa?: number;
  collateralLoadKpa?: number;
  seismicZone?: 'II' | 'III' | 'IV' | 'V';
}

export interface UnitRates {
  mainFramePerKg: number;
  secondaryPerKg: number;
  bracingPerKg: number;
  connectionsPerKg: number;
  msFloorBeamPerKg: number;
  craneGirderPerKg?: number;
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
  slidingDoorPerSqm?: number;
  shutterCanopyPerSqm?: number;
  personnelDoorEach: number;
  windowPerSqm?: number;
  louverPerSqm?: number;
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
    | 'FABRICATION, LABOUR & ACCESSORIES'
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

export interface PaintBreakdownItem {
  memberGroup: string;
  areaSqm: number;
  formulaNote: string;
}

export interface CategorySummary {
  label: string;
  weightKg: number;
  tonnes: number;
  kgPerSqm: number;
}

export interface FlangeBracingCalculation {
  profile: string;
  kgPerM: number;
  purlinCountPerFrame: number;
  rafterInterval: number;
  rafterBracesPerRafter: number;
  rafterBracesPerFrame: number;
  colBracesPerCol: number;
  colBracesPerFrame: number;
  totalBracesPerFrame: number;
  rafterBraceLengthM: number;
  colBraceLengthM: number;
  avgBraceLengthM: number;
  totalQty: number;
  totalLengthM: number;
  totalWeightKg: number;
  gussetPlatesQty: number;
  gussetPlatesKg: number;
  boltsQty: number;
  formulaNote: string;
}

export interface RoofMonitorSummary {
  enabled: boolean;
  mode: 'auto' | 'manual';
  widthM: number;
  heightM: number;
  lengthM: number;
  louvered: boolean;
  steelWeightKg: number;
  roofAreaSqm: number;
  louverAreaSqm: number;
}

export interface RafterChainSummary {
  partsPerSide: 1 | 2 | 3;
  includeCenterRafter: boolean;
  centerRafterSpanM: number;
  centerSlopeLenM: number;
  sequenceLabel: string;
  sidePartLengthsM: number[];
  totalRafterLengthPerSideM: number;
  spliceJointsPerFrame: number;
  kneeJointType: KneeJointType;
}

export interface StaircaseSummary {
  enabled: boolean;
  count: number;
  totalSteps: number;
  totalSteelKg: number;
  stringerKg: number;
  treadPlateKg: number;
  handrailKg: number;
}

export interface WindColumnSummary {
  enabled: boolean;
  perGableCount: number;
  totalCount: number;
  section: string;
  isCustom?: boolean;
  depthMm: number;
  flangeWidthMm: number;
  boltsPerCol: number;
  boltDiaMm: BoltDiaMm;
  totalBolts: number;
  steelWeightKg: number;
  footingCount: number;
}

export interface EstimationResult {
  generatedAt: string;
  planAreaSqm: number;
  builtUpAreaSqm: number;
  effectiveTotalWidthM: number;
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
  shutterCanopyCount: number;
  shutterCanopyAreaSqm: number;
  netWallAreaSqm: number;
  gutterTotalLengthM: number;
  downPipeCount: number;
  downPipeLengthM: number;
  deckingAreaSqm: number;
  deckingSheetCount: number;
  deckingWeightKg: number;
  shearStudCount: number;
  slabConcreteCum: number;
  craneGirderKg: number;

  rafterChain: RafterChainSummary;
  flangeBracing: FlangeBracingCalculation;
  roofMonitor: RoofMonitorSummary;
  staircaseSummary: StaircaseSummary;
  windColumnSummary: WindColumnSummary;
  paintBreakdown: PaintBreakdownItem[];
  resolvedBracings: BracingItem[];
  resolvedTurboVents: TurboVentPositionItem[];
  wallBracingTierCount: number;

  categorySummaries: CategorySummary[];
  totalSteelKg: number; // Net BOM Structural Steel (excluding decking sheets)
  totalSteelTonnes: number;
  wastageSteelKg: number;
  grossBilledSteelKg: number; // Net + Wastage (min 5%)
  grossBilledSteelTonnes: number;
  steelIntensityKgPerSqm: number;

  bomItems: BomLineItem[];
  boltItems: BoltLineItem[];
  costLines: CostEstimateLine[];

  steelSubtotal: number;
  fabricationSubtotal: number;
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

export interface WindLoadSummary {
  basicWindSpeedMs: number;
  terrainCategory: 1 | 2 | 3 | 4;
  k1: number;
  k2: number;
  k3: number;
  designWindSpeedMs: number;
  designWindPressureKpa: number;
  netRoofUpliftKpa: number;
  windwardWallKpa: number;
  leewardWallKpa: number;
  gravityTotalKpa: number;
  governingUpliftKnPerM: number;
  governingGravityKnPerM: number;
}

export interface MemberCheckResult {
  id: string;
  memberNo: number;
  groupKey:
    | 'main_column'
    | 'interior_column'
    | 'wind_column'
    | 'rafter_r1'
    | 'rafter_r2'
    | 'rafter_r3'
    | 'curve_rafter'
    | 'purlin'
    | 'girt'
    | 'eave_strut'
    | 'tie_beam'
    | 'bracing'
    | 'flange_brace'
    | 'floor_beam'
    | 'connection_plate'
    | 'base_plate';
  memberName: string;
  section: string;
  ratio: number;
  status: 'PASS' | 'FAIL';
  governingCheck: string;
  clause: string;
  loadCase: string;
  appliedStressMpa: number;
  capacityStressMpa: number;
  deflectionRatioText?: string;
  recommendedSection?: string;
}

export interface DesignCheckSummary {
  codeName: string;
  wind: WindLoadSummary;
  checks: MemberCheckResult[];
  totalMembers: number;
  passCount: number;
  failCount: number;
  maxRatio: number;
  overallStatus: 'PASS' | 'FAIL';
  optimizedPatch: Partial<ProjectInputs>;
  optimizedSteelSavingKg: number;
  hasOptimizationChanges: boolean;
}
