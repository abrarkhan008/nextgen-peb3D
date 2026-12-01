import { EAVE_STRUT_PROFILES, PAINT_SYSTEMS, PURLIN_PROFILES } from './presets';
import type {
  BoltLineItem,
  BomLineItem,
  CategorySummary,
  CostEstimateLine,
  EstimationResult,
  ProjectInputs,
} from '../types/peb';

const STEEL_DENSITY = 7850; // kg/m³

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const round0 = (n: number) => Math.round(n);

export function autoSizeMembers(inputs: ProjectInputs): Partial<ProjectInputs> {
  const effectiveSpan =
    inputs.frameType === 'clear_span'
      ? inputs.width
      : inputs.frameType === 'multi_span_1'
      ? inputs.width / 2
      : inputs.frameType === 'multi_span_2'
      ? inputs.width / 3
      : inputs.width;

  if (inputs.buildingType === 'multistorey') {
    const colDepth = inputs.floorCount >= 4 ? 450 : 350;
    const flangeW = inputs.floorCount >= 4 ? 250 : 200;
    const flangeT = inputs.floorCount >= 4 ? 16 : 12;
    return {
      colWebDepthStartMm: colDepth,
      colWebDepthEndMm: colDepth,
      colWebThkMm: 10,
      colFlangeWidthMm: flangeW,
      colFlangeThkMm: flangeT,
      rafWebDepthStartMm: Math.max(400, Math.round(effectiveSpan * 35)),
      rafWebDepthEndMm: Math.max(400, Math.round(effectiveSpan * 35)),
      rafWebThkMm: 8,
      rafFlangeWidthMm: 200,
      rafFlangeThkMm: 14,
      girtLinesPerWall: 2,
      anchorBoltsPerColumn: 6,
      basePlateThkMm: 22,
    };
  }

  const colStart = Math.max(300, Math.round((effectiveSpan * 15) / 10) * 10);
  const colEnd = Math.max(550, Math.round((effectiveSpan * 36) / 10) * 10);
  const rafEnd = Math.max(450, Math.round((effectiveSpan * 26) / 10) * 10);
  const flangeW = effectiveSpan >= 25 ? 180 : 150;
  const colFlangeT = effectiveSpan >= 25 ? 12 : 10;
  const rafFlangeT = effectiveSpan >= 25 ? 14 : 12;
  const sheetZoneH = Math.max(1.5, inputs.eaveHeight - (inputs.includeDadoWall ? inputs.dadoWallHeightM : 0));
  const girtLines = Math.max(1, Math.floor(sheetZoneH / 2.0));

  return {
    colWebDepthStartMm: colStart,
    colWebDepthEndMm: colEnd,
    colWebThkMm: 5,
    colFlangeWidthMm: flangeW,
    colFlangeThkMm: colFlangeT,
    rafWebDepthStartMm: colEnd,
    rafWebDepthEndMm: rafEnd,
    rafWebThkMm: 5,
    rafFlangeWidthMm: Math.max(150, flangeW - 20),
    rafFlangeThkMm: rafFlangeT,
    girtLinesPerWall: girtLines,
    anchorBoltsPerColumn: effectiveSpan >= 32 ? 6 : 4,
    basePlateThkMm: effectiveSpan >= 25 ? 16 : 12,
  };
}

export function calculateEstimation(inputs: ProjectInputs): EstimationResult {
  const width = Math.max(4, inputs.width);
  const length = Math.max(4, inputs.length);
  const bayCount = Math.max(1, Math.round(inputs.bayCount));
  const baySpacingM = round2(length / bayCount);
  const frameCount = bayCount + 1;
  const eaveHeight = Math.max(2.5, inputs.eaveHeight);
  const floorCount = inputs.buildingType === 'multistorey' ? Math.max(2, Math.round(inputs.floorCount)) : 1;
  const totalBuildingHeightM =
    inputs.buildingType === 'multistorey' ? round2(eaveHeight * floorCount) : eaveHeight;

  const planAreaSqm = round2(width * length);
  const slopeRatio = Math.max(4, inputs.roofSlopeRatio);
  const slope = 1 / slopeRatio;
  const slopeFactor = round2(Math.sqrt(1 + slope * slope) * 1000) / 1000;
  const isMono = inputs.frameType === 'mono_slope';
  const riseM = isMono ? width * slope : (width / 2) * slope;
  const ridgeHeightM = round2(totalBuildingHeightM + riseM);
  const halfSpan = isMono ? width : width / 2;
  const rafterSlopeLengthM = round2(halfSpan * slopeFactor * 1000) / 1000;

  const interiorColumnLines =
    inputs.frameType === 'multi_span_1' ? 1 : inputs.frameType === 'multi_span_2' ? 2 : 0;
  const columnsPerFrame = 2 + interiorColumnLines;
  const totalColumns = frameCount * columnsPerFrame;

  const bomItems: BomLineItem[] = [];

  // 1. MAIN FRAMES
  const colDepthAvgM =
    ((inputs.colWebDepthStartMm + inputs.colWebDepthEndMm) / 2 - inputs.colFlangeThkMm * 2) / 1000;
  const colWebKg = round1(
    Math.max(0.15, colDepthAvgM) * (inputs.colWebThkMm / 1000) * totalBuildingHeightM * STEEL_DENSITY
  );
  const colFlangeKg = round1(
    (inputs.colFlangeWidthMm / 1000) * (inputs.colFlangeThkMm / 1000) * totalBuildingHeightM * STEEL_DENSITY
  );

  const rafDepthAvgM =
    ((inputs.rafWebDepthStartMm + inputs.rafWebDepthEndMm) / 2 - 40 - inputs.rafFlangeThkMm * 2) / 1000;
  const rafWebKg = round1(
    Math.max(0.15, rafDepthAvgM) * (inputs.rafWebThkMm / 1000) * rafterSlopeLengthM * STEEL_DENSITY
  );
  const rafFlangeKg = round1(
    (inputs.rafFlangeWidthMm / 1000) * (inputs.rafFlangeThkMm / 1000) * rafterSlopeLengthM * STEEL_DENSITY
  );

  const intColKgPerM = inputs.buildingType === 'multistorey' ? 72.5 : 46.2;
  const intColHeight = round2(totalBuildingHeightM + riseM * 0.75);
  const intColEachKg = round1(intColHeight * intColKgPerM);

  const colPerimeterM = 2 * colDepthAvgM + 4 * (inputs.colFlangeWidthMm / 1000);
  const rafPerimeterM = 2 * rafDepthAvgM + 4 * (inputs.rafFlangeWidthMm / 1000);
  let mainSteelSurfaceSqm =
    frameCount * 2 * colPerimeterM * totalBuildingHeightM +
    frameCount * (isMono ? 1 : 2) * rafPerimeterM * rafterSlopeLengthM +
    frameCount * interiorColumnLines * 1.1 * intColHeight;

  for (let f = 1; f <= frameCount; f++) {
    for (const cIdx of [1, 2]) {
      const mark = `F${f}-C${cIdx}`;
      bomItems.push(
        {
          category: 'main_frames',
          mark,
          item: 'Column web',
          specification: `PL ${inputs.colWebThkMm} · D ${inputs.colWebDepthStartMm}→${inputs.colWebDepthEndMm}`,
          qty: 1,
          lengthEachM: totalBuildingHeightM,
          kgEach: colWebKg,
          totalKg: colWebKg,
        },
        {
          category: 'main_frames',
          mark,
          item: 'Column outer flange',
          specification: `PL ${inputs.colFlangeWidthMm}×${inputs.colFlangeThkMm}`,
          qty: 1,
          lengthEachM: totalBuildingHeightM,
          kgEach: colFlangeKg,
          totalKg: colFlangeKg,
        },
        {
          category: 'main_frames',
          mark,
          item: 'Column inner flange',
          specification: `PL ${inputs.colFlangeWidthMm}×${inputs.colFlangeThkMm}`,
          qty: 1,
          lengthEachM: totalBuildingHeightM,
          kgEach: colFlangeKg,
          totalKg: colFlangeKg,
        }
      );
    }

    for (let ic = 1; ic <= interiorColumnLines; ic++) {
      bomItems.push({
        category: 'main_frames',
        mark: `F${f}-IC${ic}`,
        item: 'Interior column (built-up / H-section)',
        specification: `UC/BU ${inputs.buildingType === 'multistorey' ? '305×305×73' : '254×254×46'}`,
        qty: 1,
        lengthEachM: intColHeight,
        kgEach: intColEachKg,
        totalKg: intColEachKg,
      });
    }

    const rafSegments = isMono ? [1] : [1, 2];
    for (const rIdx of rafSegments) {
      const mark = `F${f}-R${rIdx}`;
      bomItems.push(
        {
          category: 'main_frames',
          mark,
          item: 'Rafter web',
          specification: `PL ${inputs.rafWebThkMm} · D ${inputs.rafWebDepthStartMm}→${inputs.rafWebDepthEndMm}`,
          qty: 1,
          lengthEachM: rafterSlopeLengthM,
          kgEach: rafWebKg,
          totalKg: rafWebKg,
        },
        {
          category: 'main_frames',
          mark,
          item: 'Rafter outer flange',
          specification: `PL ${inputs.rafFlangeWidthMm}×${inputs.rafFlangeThkMm}`,
          qty: 1,
          lengthEachM: rafterSlopeLengthM,
          kgEach: rafFlangeKg,
          totalKg: rafFlangeKg,
        },
        {
          category: 'main_frames',
          mark,
          item: 'Rafter inner flange',
          specification: `PL ${inputs.rafFlangeWidthMm}×${inputs.rafFlangeThkMm}`,
          qty: 1,
          lengthEachM: rafterSlopeLengthM,
          kgEach: rafFlangeKg,
          totalKg: rafFlangeKg,
        }
      );
    }
  }

  // 2. FLOOR BEAMS & DECKING
  let deckingAreaSqm = 0;
  let deckingSheetCount = 0;
  let deckingWeightKg = 0;
  let shearStudCount = 0;
  let slabConcreteCum = 0;

  const hasDeckingLevels =
    inputs.includeDecking || inputs.buildingType === 'multistorey' || inputs.buildingType === 'decking';
  const deckingLevels =
    inputs.buildingType === 'multistorey' ? Math.max(1, floorCount - 1) : inputs.includeDecking ? 1 : 0;

  if (hasDeckingLevels && deckingLevels > 0) {
    const dW = inputs.buildingType === 'multistorey' ? width : Math.min(width, Math.max(3, inputs.deckingWidth));
    const dL = inputs.buildingType === 'multistorey' ? length : Math.min(length, Math.max(3, inputs.deckingLength));
    const singleLevelArea = round2(dW * dL);
    deckingAreaSqm = round2(singleLevelArea * deckingLevels);

    const dBays = Math.max(1, Math.round(dL / baySpacingM));
    const dFrames = dBays + 1;
    const primaryBeamKgPerM = 58.0;
    const secondaryBeamKgPerM = 34.0;
    const secBeamLines = Math.max(2, Math.floor(dW / 2.5) + 1);

    const pBeamEachKg = round1(dW * primaryBeamKgPerM);
    const sBeamEachKg = round1(baySpacingM * secondaryBeamKgPerM);

    for (let lvl = 1; lvl <= deckingLevels; lvl++) {
      bomItems.push(
        {
          category: 'floor_beams',
          mark: `L${lvl}-PB`,
          item: `Level ${lvl} primary floor beam`,
          specification: 'ISMB 350 / BU 400×180 (Fe410)',
          qty: dFrames,
          lengthEachM: round2(dW),
          kgEach: pBeamEachKg,
          totalKg: round1(dFrames * pBeamEachKg),
        },
        {
          category: 'floor_beams',
          mark: `L${lvl}-SB`,
          item: `Level ${lvl} secondary floor joist`,
          specification: 'ISMB 250 / BU 250×125 @ 2.5m c/c',
          qty: dBays * secBeamLines,
          lengthEachM: baySpacingM,
          kgEach: sBeamEachKg,
          totalKg: round1(dBays * secBeamLines * sBeamEachKg),
        }
      );
      mainSteelSurfaceSqm += dFrames * dW * 1.35 + dBays * secBeamLines * baySpacingM * 1.05;
    }

    const sheetCoverWidthM = 0.9;
    const sheetsAcrossW = Math.ceil(dW / sheetCoverWidthM);
    const stdSheetLen = Math.min(12, baySpacingM);
    const sheetsAlongL = Math.ceil(dL / stdSheetLen);
    deckingSheetCount = sheetsAcrossW * sheetsAlongL * deckingLevels;

    const deckKgPerSqm = round2(1.25 * (inputs.deckingThicknessMm / 1000) * STEEL_DENSITY);
    deckingWeightKg = round1(deckingAreaSqm * deckKgPerSqm);
    const deckKgPerSheet = round1(deckingWeightKg / Math.max(1, deckingSheetCount));

    bomItems.push({
      category: 'decking',
      mark: 'DECK',
      item: 'Profiled composite decking sheet',
      specification: `${inputs.deckingThicknessMm.toFixed(1)} mm TCT GI 275 GSM (50/75mm rib)`,
      qty: deckingSheetCount,
      lengthEachM: round2(stdSheetLen),
      kgEach: deckKgPerSheet,
      totalKg: deckingWeightKg,
    });

    shearStudCount = Math.round(deckingAreaSqm * 3.2);
    const effSlabM = Math.max(0.06, (inputs.slabThicknessMm - 25) / 1000);
    slabConcreteCum = round2(deckingAreaSqm * effSlabM);
  }

  // 3. SECONDARY STEEL
  const purlinSpec = PURLIN_PROFILES[inputs.purlinProfile] ?? PURLIN_PROFILES['Z200X60X20X3.15'];
  const girtSpec = PURLIN_PROFILES[inputs.girtProfile] ?? PURLIN_PROFILES['Z200X60X20X3.15'];
  const eaveSpec = EAVE_STRUT_PROFILES[inputs.eaveStrutProfile] ?? EAVE_STRUT_PROFILES['C200X75X20X2'];

  const eaveStrutQty = bayCount * (isMono ? 2 : 2 + interiorColumnLines);
  const eaveEachKg = round1(baySpacingM * eaveSpec.kgPerM);
  bomItems.push({
    category: 'secondary',
    mark: 'ES',
    item: 'Eave / valley strut',
    specification: inputs.eaveStrutProfile,
    qty: eaveStrutQty,
    lengthEachM: baySpacingM,
    kgEach: eaveEachKg,
    totalKg: round1(eaveStrutQty * eaveEachKg),
  });

  const wallGirtCount = inputs.includeWallCladding ? bayCount * 2 * inputs.girtLinesPerWall : 0;
  const girtEachKg = round1(baySpacingM * girtSpec.kgPerM);
  if (wallGirtCount > 0) {
    bomItems.push({
      category: 'secondary',
      mark: 'GIRT',
      item: 'Girt (side walls above masonry / full height)',
      specification: inputs.girtProfile,
      qty: wallGirtCount,
      lengthEachM: baySpacingM,
      kgEach: girtEachKg,
      totalKg: round1(wallGirtCount * girtEachKg),
    });
  }

  const roofWidthTotal = isMono ? rafterSlopeLengthM : rafterSlopeLengthM * 2;
  const purlinLines = Math.max(4, Math.ceil(roofWidthTotal / Math.max(0.8, inputs.purlinSpacingM)));
  const purlinQty = bayCount * purlinLines;
  const purlinEachKg = round1(baySpacingM * purlinSpec.kgPerM);
  bomItems.push({
    category: 'secondary',
    mark: 'PUR',
    item: 'Purlin',
    specification: inputs.purlinProfile,
    qty: purlinQty,
    lengthEachM: baySpacingM,
    kgEach: purlinEachKg,
    totalKg: round1(purlinQty * purlinEachKg),
  });

  if (inputs.shutters.length > 0) {
    const totalShutterFrameLen = inputs.shutters.reduce((acc, s) => acc + s.heightM * 2 + s.widthM, 0);
    const shutterPostKg = round1(totalShutterFrameLen * 24.5);
    bomItems.push({
      category: 'secondary',
      mark: 'SH-FRM',
      item: `Shutter jamb posts & lintel channels (${inputs.shutters.length} openings)`,
      specification: 'ISMC 150 / RHS 150×75×4.8',
      qty: inputs.shutters.length,
      lengthEachM: round2(totalShutterFrameLen / inputs.shutters.length),
      kgEach: round1(shutterPostKg / inputs.shutters.length),
      totalKg: shutterPostKg,
    });
    mainSteelSurfaceSqm += totalShutterFrameLen * 0.45;
  }

  const rodKgPerM = 2.466;
  const bracedBays = Math.min(bayCount, Math.max(1, inputs.bracedBayPairs));
  const roofDiagSegmentsPerBay = Math.max(4, Math.round(width / 6)) * 2;
  const roofRodLen = round2(Math.sqrt(baySpacingM * baySpacingM + 3.0 * 3.0));
  const roofRodQty = bracedBays * roofDiagSegmentsPerBay;
  const roofRodEachKg = round1(roofRodLen * rodKgPerM);
  bomItems.push({
    category: 'secondary',
    mark: 'RBR',
    item: 'Roof bracing rod',
    specification: 'ROD20',
    qty: roofRodQty,
    lengthEachM: roofRodLen,
    kgEach: roofRodEachKg,
    totalKg: round1(roofRodQty * roofRodEachKg),
  });

  const wallRodLen = round2(Math.sqrt(baySpacingM * baySpacingM + eaveHeight * eaveHeight));
  const wallRodQty = bracedBays * 4;
  const wallRodEachKg = round1(wallRodLen * rodKgPerM);
  bomItems.push({
    category: 'secondary',
    mark: 'WBR',
    item: 'Wall bracing rod',
    specification: 'ROD20',
    qty: wallRodQty,
    lengthEachM: wallRodLen,
    kgEach: wallRodEachKg,
    totalKg: round1(wallRodQty * wallRodEachKg),
  });

  // 4. CONNECTIONS & BASE PLATES
  const isHeavyFrame = width >= 24;
  const kneeEndPlateKg = isHeavyFrame ? 39.5 : 24.5;
  const ridgeEndPlateKg = isHeavyFrame ? 23.4 : 15.8;
  const splicePlateKg = isHeavyFrame ? 15.5 : 10.5;
  const basePlateEachKg = round1(0.55 * 0.28 * (inputs.basePlateThkMm / 1000) * STEEL_DENSITY);
  const capPlateKg = isHeavyFrame ? 22.2 : 14.0;
  const stiffenerKg = isHeavyFrame ? 9.9 : 6.4;

  const kneeJointCount = frameCount * 2;
  bomItems.push(
    {
      category: 'connections',
      mark: `F1..F${frameCount}`,
      item: 'Knee end plates & column cap plates',
      specification: `PL ${inputs.colFlangeWidthMm - 10}×${inputs.colWebDepthEndMm + 100}×24 + cap PL`,
      qty: kneeJointCount,
      lengthEachM: 0,
      kgEach: round1(kneeEndPlateKg + capPlateKg),
      totalKg: round1(kneeJointCount * (kneeEndPlateKg + capPlateKg)),
    },
    {
      category: 'connections',
      mark: `F1..F${frameCount}`,
      item: 'Column & haunch stiffener plates',
      specification: `PL 82×${inputs.colWebDepthEndMm - 24}×14 (4 nos/knee)`,
      qty: kneeJointCount * 4,
      lengthEachM: 0,
      kgEach: stiffenerKg,
      totalKg: round1(kneeJointCount * 4 * stiffenerKg),
    }
  );

  const ridgeJointCount = isMono ? 0 : frameCount * 2;
  if (ridgeJointCount > 0) {
    bomItems.push({
      category: 'connections',
      mark: `F1..F${frameCount}`,
      item: 'Ridge & rafter splice end plates',
      specification: `PL ${inputs.rafFlangeWidthMm + 20}×${inputs.rafWebDepthEndMm + 160}×18`,
      qty: ridgeJointCount * 3,
      lengthEachM: 0,
      kgEach: round1((ridgeEndPlateKg + splicePlateKg * 2) / 3),
      totalKg: round1(ridgeJointCount * (ridgeEndPlateKg + splicePlateKg * 2)),
    });
  }

  bomItems.push({
    category: 'connections',
    mark: 'BASE-PL',
    item: `Column base plates (${inputs.anchorBoltsPerColumn}-bolt pattern)`,
    specification: `PL 550×280×${inputs.basePlateThkMm} mm`,
    qty: totalColumns,
    lengthEachM: 0,
    kgEach: basePlateEachKg,
    totalKg: round1(totalColumns * basePlateEachKg),
  });

  const purlinCleatQty = purlinQty * 2;
  const girtCleatQty = wallGirtCount * 2;
  bomItems.push({
    category: 'connections',
    mark: 'CLEATS',
    item: 'Purlin & girt cleat plates',
    specification: 'PL 100×160×6',
    qty: purlinCleatQty + girtCleatQty,
    lengthEachM: 0,
    kgEach: 0.75,
    totalKg: round1((purlinCleatQty + girtCleatQty) * 0.75),
  });

  const flangeBraceQty = frameCount * (4 + (isMono ? 10 : 20));
  bomItems.push({
    category: 'connections',
    mark: 'FB-ANG',
    item: 'Flange brace angles (both sides)',
    specification: 'L40×40×4',
    qty: flangeBraceQty,
    lengthEachM: 1.16,
    kgEach: 2.77,
    totalKg: round1(flangeBraceQty * 2.77),
  });

  const sumCat = (cat: BomLineItem['category']) =>
    round1(bomItems.filter((b) => b.category === cat).reduce((acc, b) => acc + b.totalKg, 0));

  const mainFramesKg = sumCat('main_frames');
  const floorBeamsKg = sumCat('floor_beams');
  const secondaryKg = sumCat('secondary');
  const connectionsKg = sumCat('connections');
  const totalSteelKg = round0(mainFramesKg + floorBeamsKg + secondaryKg + connectionsKg);
  const totalSteelTonnes = round2(totalSteelKg / 1000);
  const builtUpAreaSqm = round2(
    planAreaSqm * floorCount + (inputs.buildingType === 'peb' && inputs.includeDecking ? deckingAreaSqm : 0)
  );
  const steelIntensityKgPerSqm = round2(totalSteelKg / Math.max(1, planAreaSqm));
  const paintSurfaceAreaSqm = round1(mainSteelSurfaceSqm + connectionsKg * 0.025);

  const categorySummaries: CategorySummary[] = [
    {
      label: 'Main frames (built-up plates / columns)',
      weightKg: round0(mainFramesKg),
      tonnes: round2(mainFramesKg / 1000),
      kgPerSqm: round2(mainFramesKg / planAreaSqm),
    },
  ];
  if (floorBeamsKg > 0) {
    categorySummaries.push({
      label: 'Multi-storey / mezzanine floor beams & joists',
      weightKg: round0(floorBeamsKg),
      tonnes: round2(floorBeamsKg / 1000),
      kgPerSqm: round2(floorBeamsKg / planAreaSqm),
    });
  }
  categorySummaries.push(
    {
      label: 'Purlins, girts, eave struts, shutter frames, bracing',
      weightKg: round0(secondaryKg),
      tonnes: round2(secondaryKg / 1000),
      kgPerSqm: round2(secondaryKg / planAreaSqm),
    },
    {
      label: 'Base plates, knee/ridge end plates, stiffeners, cleats',
      weightKg: round0(connectionsKg),
      tonnes: round2(connectionsKg / 1000),
      kgPerSqm: round2(connectionsKg / planAreaSqm),
    }
  );

  // 5. BOLTS
  const anchorBoltQty = totalColumns * inputs.anchorBoltsPerColumn;
  const secondaryBoltQty = (purlinCleatQty + girtCleatQty) * 2 + flangeBraceQty * 2;
  const hsBoltQty = frameCount * 38 + (floorBeamsKg > 0 ? Math.round(floorBeamsKg / 85) : 0);

  const boltItems: BoltLineItem[] = [
    {
      item: `Anchor bolt (${inputs.anchorBoltsPerColumn} nos/col · 2 nuts + plate washer)`,
      specification: `M${inputs.buildingType === 'multistorey' ? 24 : 20}×600 gr F1554 Gr36`,
      quantity: anchorBoltQty,
      unitRate: inputs.rates.anchorBoltEach,
      amount: round0(anchorBoltQty * inputs.rates.anchorBoltEach),
    },
    {
      item: 'Cleat & flange-brace bolts (nut + washer)',
      specification: 'M12×40 & M16 gr A307',
      quantity: secondaryBoltQty,
      unitRate: inputs.rates.secondaryBoltEach,
      amount: round0(secondaryBoltQty * inputs.rates.secondaryBoltEach),
    },
    {
      item: 'High-strength structural bolts (knee, ridge, splice, cap)',
      specification: 'M16 / M20 / M24 gr A325 (8.8 / 10.9)',
      quantity: hsBoltQty,
      unitRate: inputs.rates.hsBoltEach,
      amount: round0(hsBoltQty * inputs.rates.hsBoltEach),
    },
  ];

  // 6. ROOF, WALL CLADDING, DADO WALL, SHUTTERS & LEFT/RIGHT GUTTERS
  const roofAreaSqm = inputs.includeRoofCladding ? round2(width * slopeFactor * length) : 0;
  const gableTriangleArea = 0.5 * width * riseM;
  const grossWallAreaSqm = round2(
    length * totalBuildingHeightM * 2 + 2 * (width * totalBuildingHeightM + gableTriangleArea)
  );
  const shutterAreaSqm = round2(inputs.shutters.reduce((acc, s) => acc + s.widthM * s.heightM, 0));

  // Masonry Dado Wall calculation (e.g. bottom 3.0m wall, then PEB sheets above)
  const dadoH = inputs.includeDadoWall ? Math.min(totalBuildingHeightM - 0.3, Math.max(0.5, inputs.dadoWallHeightM)) : 0;
  let dadoWallAreaSqm = 0;
  let shutterDadoOverlapArea = 0;
  if (inputs.includeDadoWall && dadoH > 0) {
    const dadoPerimeter =
      inputs.dadoWallSides === 'all_walls' ? 2 * length + 2 * width : 2 * length;
    const grossDado = dadoPerimeter * dadoH;
    // Deduct portion of shutters sitting inside the masonry dado wall height
    shutterDadoOverlapArea = inputs.shutters.reduce((acc, s) => {
      const applies =
        inputs.dadoWallSides === 'all_walls' || s.wall === 'left' || s.wall === 'right';
      if (!applies) return acc;
      return acc + s.widthM * Math.min(s.heightM, dadoH);
    }, 0);
    dadoWallAreaSqm = round2(Math.max(0, grossDado - shutterDadoOverlapArea));
  }

  const netWallAreaSqm = inputs.includeWallCladding
    ? round2(Math.max(0, grossWallAreaSqm - dadoWallAreaSqm - shutterAreaSqm))
    : 0;

  const flashingLengthM =
    (inputs.includeRoofCladding ? length + rafterSlopeLengthM * (isMono ? 2 : 4) + length * 2 : 0) +
    (inputs.includeWallCladding ? Math.max(0, totalBuildingHeightM - dadoH) * 4 : 0) +
    inputs.shutters.reduce((a, s) => a + s.heightM * 2 + s.widthM, 0);

  // Left & Right Eave Gutters independently selectable
  const gutterSidesCount = (inputs.gutterLeft ? 1 : 0) + (inputs.gutterRight ? 1 : 0);
  const gutterTotalLengthM = inputs.includeRoofCladding ? round2(gutterSidesCount * length) : 0;
  const pipeSpacing = Math.max(6, inputs.downPipeSpacingM || 14);
  const pipesPerActiveSide = gutterTotalLengthM > 0 ? Math.ceil(length / pipeSpacing) + 1 : 0;
  const downPipeCount = gutterSidesCount * pipesPerActiveSide;
  const downPipeLengthM = round1(downPipeCount * totalBuildingHeightM);

  // 7. FOUNDATIONS
  const footingCount = totalColumns;
  const sbc = Math.max(80, inputs.soilBearingCapacityKpa);
  const footingSizeM =
    inputs.buildingType === 'multistorey' ? Math.max(2.0, 2.4 * (150 / sbc)) : Math.max(1.6, 1.8 * (150 / sbc));
  const footingDepthM = inputs.buildingType === 'multistorey' ? 2.1 : 1.65;
  const excVolEach = round2((footingSizeM + 0.6) * (footingSizeM + 0.6) * footingDepthM);
  const excTotalCum = inputs.includeFoundations ? round2(footingCount * excVolEach) : 0;
  const pccTotalCum = inputs.includeFoundations
    ? round2(footingCount * (footingSizeM + 0.2) * (footingSizeM + 0.2) * 0.1)
    : 0;
  const rccTotalCum = inputs.includeFoundations
    ? round2(footingCount * (footingSizeM * footingSizeM * 0.4 + 0.5 * 0.65 * (footingDepthM - 0.4)))
    : 0;
  const rebarTotalKg = inputs.includeFoundations ? round2(rccTotalCum * 58) : 0;
  const formworkTotalSqm = inputs.includeFoundations
    ? round2(footingCount * (4 * footingSizeM * 0.4 + 2 * (0.5 + 0.65) * (footingDepthM - 0.4)))
    : 0;
  const backfillCum = inputs.includeFoundations ? round2(Math.max(0, excTotalCum - pccTotalCum - rccTotalCum)) : 0;
  const groutKg = inputs.includeFoundations ? round2(footingCount * 0.55 * 0.28 * 0.04 * 2200 * 1.85) : 0;

  // 8. COST ESTIMATE LINES
  const costLines: CostEstimateLine[] = [];
  let sl = 1;

  const mainFrameBilledKg = round2(mainFramesKg * (1 + inputs.wastageMainPct / 100));
  const purlinGirtKg = round2(
    bomItems
      .filter((b) => b.category === 'secondary' && b.mark !== 'RBR' && b.mark !== 'WBR')
      .reduce((a, b) => a + b.totalKg, 0) *
      (1 + inputs.wastageSecondaryPct / 100)
  );
  const bracingKg = round2(
    bomItems
      .filter((b) => b.mark === 'RBR' || b.mark === 'WBR')
      .reduce((a, b) => a + b.totalKg, 0) +
      length * 4.5 * 0.888
  );

  if (mainFrameBilledKg > 0) {
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'Built-up tapered frames / primary columns & rafters — supply, fabrication & erection',
      unit: 'kg',
      quantity: mainFrameBilledKg,
      rate: inputs.rates.mainFramePerKg,
      amount: round0(mainFrameBilledKg * inputs.rates.mainFramePerKg),
      basis: `BOM plates + ${inputs.wastageMainPct}% welds / wastage`,
    });
  }

  if (floorBeamsKg > 0) {
    const billedFloorKg = round2(floorBeamsKg * (1 + inputs.wastageMainPct / 100));
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'Multi-storey / mezzanine primary & secondary floor beams — supply, fabrication & erection',
      unit: 'kg',
      quantity: billedFloorKg,
      rate: inputs.rates.msFloorBeamPerKg,
      amount: round0(billedFloorKg * inputs.rates.msFloorBeamPerKg),
      basis: `${deckingLevels} elevated floor level(s) + ${inputs.wastageMainPct}% wastage`,
    });
  }

  if (purlinGirtKg > 0) {
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'Cold-formed purlins, girts, eave struts, shutter jamb framing — supply + erection',
      unit: 'kg',
      quantity: purlinGirtKg,
      rate: inputs.rates.secondaryPerKg,
      amount: round0(purlinGirtKg * inputs.rates.secondaryPerKg),
      basis: `BOM + ${inputs.wastageSecondaryPct}% laps / wastage`,
    });
  }

  if (bracingKg > 0) {
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'Rod bracing (roof / wall) and sag rods with turnbuckles / nuts',
      unit: 'kg',
      quantity: round2(bracingKg),
      rate: inputs.rates.bracingPerKg,
      amount: round0(bracingKg * inputs.rates.bracingPerKg),
      basis: 'BOM rods + sag rods Ø12',
    });
  }

  costLines.push(
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `Connection plates, base plates (${inputs.basePlateThkMm}mm), stiffeners, cleats & flange braces`,
      unit: 'kg',
      quantity: round1(connectionsKg),
      rate: inputs.rates.connectionsPerKg,
      amount: round0(connectionsKg * inputs.rates.connectionsPerKg),
      basis: 'connection & base plate design',
    },
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'High-strength bolts with nut + washer (knee, ridge, cap, splice plates)',
      unit: 'nos',
      quantity: hsBoltQty,
      rate: inputs.rates.hsBoltEach,
      amount: round0(hsBoltQty * inputs.rates.hsBoltEach),
      basis: 'A325 Gr 8.8 / 10.9',
    },
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'Cleat / flange-brace bolts (purlins, girts, flange braces)',
      unit: 'nos',
      quantity: secondaryBoltQty,
      rate: inputs.rates.secondaryBoltEach,
      amount: round0(secondaryBoltQty * inputs.rates.secondaryBoltEach),
      basis: 'A307 bolts',
    },
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `Anchor bolts with 2 nuts + plate washer (${inputs.anchorBoltsPerColumn} nos/column)`,
      unit: 'nos',
      quantity: anchorBoltQty,
      rate: inputs.rates.anchorBoltEach,
      amount: round0(anchorBoltQty * inputs.rates.anchorBoltEach),
      basis: `${totalColumns} columns × ${inputs.anchorBoltsPerColumn} anchor bolts`,
    }
  );

  // PAINT
  const paintInfo = PAINT_SYSTEMS[inputs.paintSystem];
  costLines.push({
    sl: sl++,
    section: 'SURFACE PAINTING & COATING',
    description: `Surface preparation (SA 2.5 / wire brush) & ${paintInfo.label}`,
    unit: 'm²',
    quantity: paintSurfaceAreaSqm,
    rate: inputs.rates.paintPerSqm,
    amount: round0(paintSurfaceAreaSqm * inputs.rates.paintPerSqm),
    basis: `Primary steel surface area (${inputs.steelColor})`,
  });

  // DECKING
  if (deckingAreaSqm > 0) {
    costLines.push(
      {
        sl: sl++,
        section: 'DECKING & FLOOR SLAB',
        description: `Profiled galvanized decking sheet (${inputs.deckingThicknessMm.toFixed(1)} mm TCT, 275 GSM) — supply & fixing`,
        unit: 'm²',
        quantity: deckingAreaSqm,
        rate: inputs.rates.deckingSheetPerSqm,
        amount: round0(deckingAreaSqm * inputs.rates.deckingSheetPerSqm),
        basis: `${deckingSheetCount} sheets (${round1(deckingWeightKg / 1000)} MT)`,
      },
      {
        sl: sl++,
        section: 'DECKING & FLOOR SLAB',
        description: 'Shear connector studs (Ø19 × 100 mm) welded through deck',
        unit: 'nos',
        quantity: shearStudCount,
        rate: inputs.rates.shearStudEach,
        amount: round0(shearStudCount * inputs.rates.shearStudEach),
        basis: '3.2 studs / m² composite deck',
      },
      {
        sl: sl++,
        section: 'DECKING & FLOOR SLAB',
        description: `M25 RCC slab topping (${inputs.slabThicknessMm} mm) incl. BRC wire mesh over decking`,
        unit: 'm³',
        quantity: slabConcreteCum,
        rate: inputs.rates.slabConcretePerCum,
        amount: round0(slabConcreteCum * inputs.rates.slabConcretePerCum),
        basis: `${deckingAreaSqm} m² × eff. concrete depth`,
      }
    );
  }

  // ROOF, WALL SHEETING, SHUTTERS & GUTTERS
  if (roofAreaSqm > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Roof sheeting — ${inputs.sheetSpec} incl. EPDM fasteners`,
      unit: 'm²',
      quantity: roofAreaSqm,
      rate: inputs.rates.roofSheetPerSqm,
      amount: round0(roofAreaSqm * inputs.rates.roofSheetPerSqm),
      basis: `${width} × ${slopeFactor} (slope) × ${length}`,
    });
  }
  if (netWallAreaSqm > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `PEB wall cladding — ${inputs.sheetSpec} (${inputs.includeDadoWall ? `above ${dadoH}m wall` : 'full height'}, net of shutters)`,
      unit: 'm²',
      quantity: netWallAreaSqm,
      rate: inputs.rates.wallSheetPerSqm,
      amount: round0(netWallAreaSqm * inputs.rates.wallSheetPerSqm),
      basis: `Gross ${grossWallAreaSqm} − Dado ${dadoWallAreaSqm} − Shutters`,
    });
  }

  const motorizedArea = round2(
    inputs.shutters.filter((s) => s.type === 'motorized_rolling').reduce((a, s) => a + s.widthM * s.heightM, 0)
  );
  const manualArea = round2(
    inputs.shutters.filter((s) => s.type === 'manual_rolling').reduce((a, s) => a + s.widthM * s.heightM, 0)
  );
  const sectionalArea = round2(
    inputs.shutters.filter((s) => s.type === 'sectional_door').reduce((a, s) => a + s.widthM * s.heightM, 0)
  );
  const personnelCount = inputs.shutters.filter((s) => s.type === 'personnel_door').length;

  if (motorizedArea > 0) {
    const count = inputs.shutters.filter((s) => s.type === 'motorized_rolling').length;
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Motorized GI rolling shutters (${count} nos) incl. hood box, guides & motor`,
      unit: 'm²',
      quantity: motorizedArea,
      rate: inputs.rates.shutterMotorizedPerSqm,
      amount: round0(motorizedArea * inputs.rates.shutterMotorizedPerSqm),
      basis: inputs.shutters
        .filter((s) => s.type === 'motorized_rolling')
        .map((s) => `${s.label}:${s.widthM}×${s.heightM}m`)
        .join(', '),
    });
  }
  if (manualArea > 0) {
    const count = inputs.shutters.filter((s) => s.type === 'manual_rolling').length;
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Manual gear-operated GI rolling shutters (${count} nos)`,
      unit: 'm²',
      quantity: manualArea,
      rate: inputs.rates.shutterManualPerSqm,
      amount: round0(manualArea * inputs.rates.shutterManualPerSqm),
      basis: `${count} manual shutters`,
    });
  }
  if (sectionalArea > 0) {
    const count = inputs.shutters.filter((s) => s.type === 'sectional_door').length;
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Insulated sectional overhead dock doors (${count} nos)`,
      unit: 'm²',
      quantity: sectionalArea,
      rate: inputs.rates.shutterSectionalPerSqm,
      amount: round0(sectionalArea * inputs.rates.shutterSectionalPerSqm),
      basis: `${count} dock doors`,
    });
  }
  if (personnelCount > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: 'Industrial steel personnel exit doors with frame & hardware',
      unit: 'nos',
      quantity: personnelCount,
      rate: inputs.rates.personnelDoorEach,
      amount: round0(personnelCount * inputs.rates.personnelDoorEach),
      basis: 'emergency / staff doors',
    });
  }

  if (flashingLengthM > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: 'Flashings & trims — ridge cap, gable, corner, eave & shutter trims',
      unit: 'm',
      quantity: round2(flashingLengthM),
      rate: inputs.rates.flashingPerM,
      amount: round0(flashingLengthM * inputs.rates.flashingPerM),
      basis: 'ridge + gables + corners + eaves',
    });
  }

  if (gutterTotalLengthM > 0) {
    const sideLabel =
      inputs.gutterLeft && inputs.gutterRight
        ? 'Left & Right eaves'
        : inputs.gutterLeft
        ? 'Left eave (Grid A) only'
        : 'Right eave (Grid B) only';
    costLines.push(
      {
        sl: sl++,
        section: 'ROOF, WALL SHEETING & SHUTTERS',
        description: `Box eave gutters (${inputs.gutterWidthMm}×${inputs.gutterDepthMm} mm GI/colour-coated) with brackets — ${sideLabel}`,
        unit: 'm',
        quantity: gutterTotalLengthM,
        rate: inputs.rates.gutterPerM,
        amount: round0(gutterTotalLengthM * inputs.rates.gutterPerM),
        basis: sideLabel,
      },
      {
        sl: sl++,
        section: 'ROOF, WALL SHEETING & SHUTTERS',
        description: `Down-take rainwater pipes (${downPipeCount} nos @ ≤ ${pipeSpacing}m spacing) with elbows & clamps`,
        unit: 'm',
        quantity: downPipeLengthM,
        rate: inputs.rates.downPipePerM,
        amount: round0(downPipeLengthM * inputs.rates.downPipePerM),
        basis: `${pipesPerActiveSide} pipes per active side × ${totalBuildingHeightM}m`,
      }
    );
  }

  if (inputs.skylightCount > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: 'Polycarbonate UV-stabilised skylight roof sheets (2mm)',
      unit: 'nos',
      quantity: inputs.skylightCount,
      rate: inputs.rates.skylightEach,
      amount: round0(inputs.skylightCount * inputs.rates.skylightEach),
      basis: 'natural daylighting panels',
    });
  }
  if (inputs.turboVentCount > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: 'Roof turbo ventilators (SS-304 24" throat)',
      unit: 'nos',
      quantity: inputs.turboVentCount,
      rate: inputs.rates.turboVentEach,
      amount: round0(inputs.turboVentCount * inputs.rates.turboVentEach),
      basis: 'ridge natural ventilation',
    });
  }

  // MASONRY DADO WALL & FOUNDATIONS
  if (dadoWallAreaSqm > 0) {
    costLines.push({
      sl: sl++,
      section: 'MASONRY DADO WALL & FOUNDATIONS',
      description: `${inputs.dadoWallThkMm}mm Brick / Block masonry dado wall up to ${dadoH} m height incl. plinth beam, coping & plaster`,
      unit: 'm²',
      quantity: dadoWallAreaSqm,
      rate: inputs.rates.dadoWallPerSqm,
      amount: round0(dadoWallAreaSqm * inputs.rates.dadoWallPerSqm),
      basis: `${inputs.dadoWallSides === 'all_walls' ? 'All 4 walls' : 'Left + Right side walls'} (net of shutters)`,
    });
  }

  if (inputs.includeFoundations) {
    costLines.push(
      {
        sl: sl++,
        section: 'MASONRY DADO WALL & FOUNDATIONS',
        description: 'Earthwork excavation in all soils incl. disposal (300 mm working space)',
        unit: 'm³',
        quantity: excTotalCum,
        rate: inputs.rates.excavationPerCum,
        amount: round0(excTotalCum * inputs.rates.excavationPerCum),
        basis: `${footingCount} footings`,
      },
      {
        sl: sl++,
        section: 'MASONRY DADO WALL & FOUNDATIONS',
        description: 'PCC 1:4:8, 100 mm under footings',
        unit: 'm³',
        quantity: pccTotalCum,
        rate: inputs.rates.pccPerCum,
        amount: round0(pccTotalCum * inputs.rates.pccPerCum),
        basis: `${footingCount} footings`,
      },
      {
        sl: sl++,
        section: 'MASONRY DADO WALL & FOUNDATIONS',
        description: 'RCC footings + pedestals (M25 grade as per footing design)',
        unit: 'm³',
        quantity: rccTotalCum,
        rate: inputs.rates.rccPerCum,
        amount: round0(rccTotalCum * inputs.rates.rccPerCum),
        basis: `${footingCount} footings (SBC ${sbc} kPa)`,
      },
      {
        sl: sl++,
        section: 'MASONRY DADO WALL & FOUNDATIONS',
        description: 'Reinforcement — footing mats, pedestal bars + ties (incl. 5% laps)',
        unit: 'kg',
        quantity: rebarTotalKg,
        rate: inputs.rates.rebarPerKg,
        amount: round0(rebarTotalKg * inputs.rates.rebarPerKg),
        basis: 'Fe500D TMT steel',
      },
      {
        sl: sl++,
        section: 'MASONRY DADO WALL & FOUNDATIONS',
        description: 'Formwork to footing sides and pedestals',
        unit: 'm²',
        quantity: formworkTotalSqm,
        rate: inputs.rates.formworkPerSqm,
        amount: round0(formworkTotalSqm * inputs.rates.formworkPerSqm),
        basis: `${footingCount} footings`,
      },
      {
        sl: sl++,
        section: 'MASONRY DADO WALL & FOUNDATIONS',
        description: 'Backfilling with excavated earth, compacted in layers',
        unit: 'm³',
        quantity: backfillCum,
        rate: inputs.rates.backfillPerCum,
        amount: round0(backfillCum * inputs.rates.backfillPerCum),
        basis: 'excavation − buried concrete',
      },
      {
        sl: sl++,
        section: 'MASONRY DADO WALL & FOUNDATIONS',
        description: 'Non-shrink grout 40 mm under base plates',
        unit: 'kg',
        quantity: groutKg,
        rate: inputs.rates.groutPerKg,
        amount: round0(groutKg * inputs.rates.groutPerKg),
        basis: 'pedestal top area × 40 mm',
      }
    );
  }

  const sumSection = (sec: CostEstimateLine['section']) =>
    costLines.filter((c) => c.section === sec).reduce((a, c) => a + c.amount, 0);

  const steelSubtotal = sumSection('STRUCTURAL STEEL');
  const paintSubtotal = sumSection('SURFACE PAINTING & COATING');
  const deckingSubtotal = sumSection('DECKING & FLOOR SLAB');
  const claddingSubtotal = sumSection('ROOF, WALL SHEETING & SHUTTERS');
  const foundationSubtotal = sumSection('MASONRY DADO WALL & FOUNDATIONS');

  const subtotal = steelSubtotal + paintSubtotal + deckingSubtotal + claddingSubtotal + foundationSubtotal;
  const contingencyAmount = round0(subtotal * (inputs.contingencyPct / 100));
  const gstAmount = round0((subtotal + contingencyAmount) * (inputs.gstPct / 100));
  const grandTotal = subtotal + contingencyAmount + gstAmount;

  const areaForRate = Math.max(1, builtUpAreaSqm);
  const costPerSqm = round0(grandTotal / areaForRate);
  const costPerSqft = round0(grandTotal / (areaForRate * 10.7639));

  return {
    generatedAt: new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    planAreaSqm,
    builtUpAreaSqm,
    baySpacingM,
    frameCount,
    interiorColumnLines,
    totalColumns,
    ridgeHeightM,
    totalBuildingHeightM,
    rafterSlopeLengthM,
    slopeFactor,
    paintSurfaceAreaSqm,
    roofAreaSqm,
    grossWallAreaSqm,
    dadoWallAreaSqm,
    shutterAreaSqm,
    netWallAreaSqm,
    gutterTotalLengthM,
    downPipeCount,
    downPipeLengthM,
    deckingAreaSqm,
    deckingSheetCount,
    deckingWeightKg,
    shearStudCount,
    slabConcreteCum,
    categorySummaries,
    totalSteelKg,
    totalSteelTonnes,
    steelIntensityKgPerSqm,
    bomItems,
    boltItems,
    costLines,
    steelSubtotal,
    paintSubtotal,
    deckingSubtotal,
    claddingSubtotal,
    foundationSubtotal,
    subtotal,
    contingencyAmount,
    gstAmount,
    grandTotal,
    costPerSqm,
    costPerSqft,
  };
}
