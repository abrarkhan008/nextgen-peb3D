import {
  BRACING_SECTIONS,
  EAVE_STRUT_PROFILES,
  FLANGE_BRACE_PROFILES,
  PAINT_SYSTEMS,
  PURLIN_CLEAT_PROFILES,
  PURLIN_PROFILES,
  TIE_BEAM_SECTIONS,
  WIND_COLUMN_SECTIONS,
  normalizeProjectInputs,
} from './presets';
import type {
  BoltDiaMm,
  BoltLineItem,
  BomLineItem,
  CategorySummary,
  CostEstimateLine,
  EstimationResult,
  FlangeBracingCalculation,
  PaintBreakdownItem,
  PebFrameType,
  ProjectInputs,
  RafterChainSummary,
  RoofMonitorSummary,
  StaircaseSummary,
  TurboVentPositionItem,
  WindColumnSummary,
} from '../types/peb';

const STEEL_DENSITY = 7850; // kg/m³

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const round0 = (n: number) => Math.round(n);

export function isMonoSlopeFrame(ft: PebFrameType): boolean {
  return ft === 'mono_slope' || ft === 'mono_lrfm_1' || ft === 'mono_lrfm_2';
}

export function isCurveRoofFrame(ft: PebFrameType): boolean {
  return ft === 'curve_rf' || ft === 'curve_lrfm_1';
}

export function autoSizeMembers(inputs: ProjectInputs): Partial<ProjectInputs> {
  const gableCnt = Math.max(2, Math.round(inputs.gableCount || 2));
  const effectiveSpan =
    inputs.frameType === 'clear_span' ||
    inputs.frameType === 'curve_rf' ||
    inputs.frameType === 'mono_slope' ||
    inputs.frameType === 'lean_to' ||
    inputs.frameType === 'eot_crane'
      ? inputs.width
      : inputs.frameType === 'multi_span_1' ||
        inputs.frameType === 'curve_lrfm_1' ||
        inputs.frameType === 'mono_lrfm_1' ||
        inputs.frameType === 'mezzanine' ||
        inputs.frameType === 'multilevel_mezzanine'
      ? inputs.width / 2
      : inputs.frameType === 'multi_gable'
      ? inputs.width / gableCnt
      : inputs.width / 3;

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
      flangeBraceColPerSide: 2,
      anchorBoltsPerColumn: 6,
      basePlateThkMm: 22,
    };
  }

  const isCrane = inputs.frameType === 'eot_crane';
  const colStart = Math.max(isCrane ? 450 : 300, Math.round((effectiveSpan * (isCrane ? 20 : 15)) / 10) * 10);
  const colEnd = Math.max(isCrane ? 700 : 550, Math.round((effectiveSpan * (isCrane ? 40 : 36)) / 10) * 10);
  const rafEnd = Math.max(450, Math.round((effectiveSpan * 26) / 10) * 10);
  const flangeW = effectiveSpan >= 25 || isCrane ? 200 : 150;
  const colFlangeT = effectiveSpan >= 25 || isCrane ? 12 : 10;
  const rafFlangeT = effectiveSpan >= 25 ? 14 : 12;
  const sheetZoneH = Math.max(1.5, inputs.eaveHeight - (inputs.includeDadoWall ? inputs.dadoWallHeightM : 0));
  const girtLines = Math.max(1, Math.floor(sheetZoneH / 2.0));

  const anchorBolts = effectiveSpan >= 35 || isCrane ? 8 : effectiveSpan >= 25 ? 6 : 4;
  const anchorDia: BoltDiaMm = effectiveSpan >= 32 || isCrane ? 24 : 20;
  const rafFlangeW = Math.max(150, flangeW - 20);
  const partsPerSide: 1 | 2 | 3 = effectiveSpan >= 32 ? 3 : effectiveSpan >= 16 ? 2 : 1;
  const hasCenterRaf = !isMonoSlopeFrame(inputs.frameType) && effectiveSpan >= 20;
  const centerSpanM = hasCenterRaf ? Math.min(8, Math.max(3, Math.round(inputs.width * 0.16 * 2) / 2)) : 0;

  return {
    colWebDepthStartMm: colStart,
    colWebDepthEndMm: colEnd,
    colWebThkMm: isCrane ? 8 : 5,
    colFlangeWidthMm: flangeW,
    colFlangeThkMm: colFlangeT,
    rafWebDepthStartMm: colEnd,
    rafWebDepthEndMm: rafEnd,
    rafWebThkMm: 5,
    rafFlangeWidthMm: rafFlangeW,
    rafFlangeThkMm: rafFlangeT,
    girtLinesPerWall: girtLines,
    flangeBraceColPerSide: girtLines,
    anchorBoltsPerColumn: anchorBolts,
    anchorBoltDiaMm: anchorDia,
    basePlateWidthMm: Math.max(280, flangeW + 140),
    basePlateLengthMm: Math.max(480, colStart + 200),
    basePlateThkMm: effectiveSpan >= 25 || isCrane ? 20 : 16,
    rafterPartsPerSide: partsPerSide,
    includeCenterRafter: hasCenterRaf,
    centerRafterSpanM: centerSpanM,
    connColToRaf1: {
      plateWidthMm: flangeW + 40,
      plateHeightMm: colEnd + 160,
      plateThkMm: effectiveSpan >= 25 ? 24 : 20,
      boltDiaMm: effectiveSpan >= 25 ? 24 : 20,
      boltCount: effectiveSpan >= 28 ? 12 : 8,
    },
    connRaf1ToRaf2: {
      plateWidthMm: rafFlangeW + 40,
      plateHeightMm: Math.round((colEnd + rafEnd) / 2) + 140,
      plateThkMm: effectiveSpan >= 25 ? 20 : 16,
      boltDiaMm: effectiveSpan >= 25 ? 20 : 16,
      boltCount: effectiveSpan >= 28 ? 10 : 8,
    },
    connRaf2ToCenter: {
      plateWidthMm: rafFlangeW + 40,
      plateHeightMm: rafEnd + 140,
      plateThkMm: 18,
      boltDiaMm: effectiveSpan >= 25 ? 20 : 16,
      boltCount: 8,
    },
    colStiffenersPerCol: isCrane ? 4 : 3,
    rafStiffenersPerSide: partsPerSide >= 2 ? 4 : 2,
  };
}

export function calculateEstimation(rawInputs: ProjectInputs): EstimationResult {
  const inputs = normalizeProjectInputs(rawInputs);
  const width = Math.max(4, inputs.width);
  const length = Math.max(4, inputs.length);
  const bayCount = Math.max(1, Math.round(inputs.bayCount));
  const baySpacingM = round2(length / bayCount);
  const frameCount = bayCount + 1;
  const eaveHeight = Math.max(2.5, inputs.eaveHeight);
  const isDeckingMode = inputs.buildingType === 'decking';
  const deckLevelCountInput = isDeckingMode
    ? Math.max(1, Math.min(8, Math.round(inputs.mezzanineLevels || inputs.floorCount || 1)))
    : 1;
  const floorCount =
    inputs.buildingType === 'multistorey'
      ? Math.max(2, Math.round(inputs.floorCount))
      : isDeckingMode
      ? deckLevelCountInput
      : 1;
  const totalBuildingHeightM =
    inputs.buildingType === 'multistorey' ? round2(eaveHeight * floorCount) : eaveHeight;

  const hasPitchedRoof = !isDeckingMode || inputs.includeRoofCladding;

  const ft = inputs.frameType;
  const isMono = isMonoSlopeFrame(ft) && hasPitchedRoof && !isDeckingMode;
  const isCurve = isCurveRoofFrame(ft) && hasPitchedRoof && !isDeckingMode;
  const isMultiGable = ft === 'multi_gable' && hasPitchedRoof && !isDeckingMode;
  const isLeanTo = ft === 'lean_to' && hasPitchedRoof && !isDeckingMode;
  const isEotCrane = ft === 'eot_crane' && !isDeckingMode;
  const isMezFrame = ft === 'mezzanine' || ft === 'multilevel_mezzanine';

  const gableCount = isMultiGable ? Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2))) : 1;
  const leanToW = isLeanTo ? Math.max(3, inputs.leanToWidthM || 8) : 0;
  const leanToEaveH = isLeanTo
    ? Math.max(2.6, Math.min(totalBuildingHeightM - 0.5, inputs.leanToEaveHeightM || 4.2))
    : 0;
  const leanToSlopeRatio = Math.max(4, inputs.leanToSlopeRatio || 10);
  const effectiveTotalWidthM = round2(width + leanToW);

  const planAreaSqm = round2(effectiveTotalWidthM * length);
  const slopeRatio = Math.max(4, inputs.roofSlopeRatio);
  const slope = 1 / slopeRatio;

  let riseM = 0;
  let halfSpan = width / 2;
  let slopeFactor = 1;
  let rafterSlopeLengthM = 0;

  if (!hasPitchedRoof) {
    riseM = 0;
    halfSpan = width / 2;
    slopeFactor = 1;
    rafterSlopeLengthM = 0;
  } else if (isCurve) {
    riseM =
      inputs.curveArchRiseM && inputs.curveArchRiseM > 0.3
        ? inputs.curveArchRiseM
        : round2(Math.max(1.2, width / 8));
    // Parabolic arch arc-length factor: 1 + (8/3)*(h/W)^2
    const archRatio = riseM / width;
    slopeFactor = round2((1 + (8 / 3) * archRatio * archRatio) * 1000) / 1000;
    halfSpan = width / 2;
    rafterSlopeLengthM = round2((width * slopeFactor) / 2);
  } else if (isMultiGable) {
    const subSpan = width / gableCount;
    halfSpan = subSpan / 2;
    riseM = halfSpan * slope;
    slopeFactor = round2(Math.sqrt(1 + slope * slope) * 1000) / 1000;
    rafterSlopeLengthM = round2(halfSpan * slopeFactor);
  } else if (isMono) {
    halfSpan = width;
    riseM = width * slope;
    slopeFactor = round2(Math.sqrt(1 + slope * slope) * 1000) / 1000;
    rafterSlopeLengthM = round2(width * slopeFactor);
  } else {
    halfSpan = width / 2;
    riseM = halfSpan * slope;
    slopeFactor = round2(Math.sqrt(1 + slope * slope) * 1000) / 1000;
    rafterSlopeLengthM = round2(halfSpan * slopeFactor);
  }

  const ridgeHeightM = round2(totalBuildingHeightM + riseM);

  const baseInteriorLines =
    ft === 'multi_span_1' || ft === 'curve_lrfm_1' || ft === 'mono_lrfm_1'
      ? 1
      : ft === 'multi_span_2' || ft === 'mono_lrfm_2'
      ? 2
      : ft === 'multi_gable'
      ? gableCount - 1
      : ft === 'mezzanine' || ft === 'multilevel_mezzanine'
      ? Math.max(1, Math.min(3, Math.floor(width / 12)))
      : 0;

  const interiorColumnLines =
    inputs.buildingType === 'multistorey'
      ? Math.max(baseInteriorLines, Math.max(1, Math.min(4, Math.floor(width / 9))))
      : baseInteriorLines;

  const leanToColumnLines = isLeanTo ? 1 : 0;
  const columnsPerFrame = 2 + interiorColumnLines + leanToColumnLines;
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

  const intColKgPerM = inputs.buildingType === 'multistorey' ? 72.5 : isMezFrame ? 54.0 : 46.2;
  const intColHeight = round2(totalBuildingHeightM + riseM * 0.65);
  const intColEachKg = round1(intColHeight * intColKgPerM);

  const colPerimeterM = 2 * colDepthAvgM + 4 * (inputs.colFlangeWidthMm / 1000);
  const rafPerimeterM = 2 * rafDepthAvgM + 4 * (inputs.rafFlangeWidthMm / 1000);
  const rafSegmentsPerFrame = !hasPitchedRoof ? 0 : isMono ? 1 : isMultiGable ? gableCount * 2 : 2;

  const mainColsPaintSqm = round1(frameCount * 2 * colPerimeterM * totalBuildingHeightM);
  const mainRafsPaintSqm = round1(frameCount * rafSegmentsPerFrame * rafPerimeterM * rafterSlopeLengthM);
  const intColsPaintSqm = round1(frameCount * interiorColumnLines * 1.1 * intColHeight);
  let mainSteelSurfaceSqm = mainColsPaintSqm + mainRafsPaintSqm + intColsPaintSqm;

  // Rafter dividing parts (e.g. R1 (Taper) - R2 (Equal/Taper) - Center Rafter (Taper))
  const partsPerSide: 1 | 2 | 3 = inputs.rafterPartsPerSide ?? 2;
  const canHaveCenterRafter = hasPitchedRoof && !isMono && !isMultiGable && !isCurve;
  const includeCenterRafter = Boolean(inputs.includeCenterRafter && canHaveCenterRafter);
  const centerRafterSpanM = includeCenterRafter
    ? round2(Math.min(width * 0.45, Math.max(1.8, inputs.centerRafterSpanM || 4.0)))
    : 0;
  const centerSlopeHalfLen = includeCenterRafter ? round2((centerRafterSpanM / 2) * slopeFactor) : 0;
  const sideTotalSlopeLen = hasPitchedRoof ? Math.max(1.5, round2(rafterSlopeLengthM - centerSlopeHalfLen)) : 0;
  const isManualRafLen = inputs.rafterLengthMode === 'manual';
  const sidePartLengthsM: number[] = Array.from({ length: partsPerSide }, (_, idx) => {
    if (!hasPitchedRoof) return 0;
    if (isManualRafLen) {
      const manualVal = idx === 0 ? inputs.raf1LengthM : idx === 1 ? inputs.raf2LengthM : inputs.raf3LengthM;
      if (manualVal && manualVal > 0.3) return round2(manualVal);
    }
    if (partsPerSide === 1) return sideTotalSlopeLen;
    if (partsPerSide === 2) return idx === 0 ? round2(sideTotalSlopeLen * 0.52) : round2(sideTotalSlopeLen * 0.48);
    return idx === 0
      ? round2(sideTotalSlopeLen * 0.36)
      : idx === 1
      ? round2(sideTotalSlopeLen * 0.34)
      : round2(sideTotalSlopeLen * 0.30);
  });
  const totalRafterLengthPerSideM = round2(sidePartLengthsM.reduce((a, b) => a + b, 0) + centerSlopeHalfLen);
  const sideNames = Array.from({ length: partsPerSide }, (_, i) => `R${i + 1}`);
  const sequenceLabel = !hasPitchedRoof
    ? 'Flat Deck Frame (No Pitched Roof)'
    : isMono
    ? sideNames.join(' → ')
    : includeCenterRafter
    ? `${sideNames.join(' → ')} → CR → ${[...sideNames].reverse().join(' → ')}`
    : `${sideNames.join(' → ')} → [Ridge] → ${[...sideNames].reverse().join(' → ')}`;
  const spliceJointsPerFrame = !hasPitchedRoof
    ? 0
    : isMono
    ? Math.max(0, partsPerSide - 1)
    : isMultiGable
    ? gableCount * (partsPerSide - 1) * 2 + gableCount
    : (partsPerSide - 1) * 2 + (includeCenterRafter ? 2 : 1);

  const rafterChain: RafterChainSummary = {
    partsPerSide,
    includeCenterRafter,
    centerRafterSpanM,
    centerSlopeLenM: round2(centerSlopeHalfLen * 2),
    sequenceLabel,
    sidePartLengthsM,
    totalRafterLengthPerSideM,
    spliceJointsPerFrame,
    kneeJointType: inputs.kneeJointType ?? 'side_mount',
  };

  for (let f = 1; f <= frameCount; f++) {
    const isEndFrame = f === 1 || f === frameCount;
    const useEndCol = Boolean(inputs.customEndFrameCols && isEndFrame);
    const cD1 = useEndCol ? (inputs.endColWebDepthStartMm ?? inputs.colWebDepthStartMm) : inputs.colWebDepthStartMm;
    const cD2 = useEndCol ? (inputs.endColWebDepthEndMm ?? inputs.colWebDepthEndMm) : inputs.colWebDepthEndMm;
    const cWT = useEndCol ? (inputs.endColWebThkMm ?? inputs.colWebThkMm) : inputs.colWebThkMm;
    const cFW = useEndCol ? (inputs.endColFlangeWidthMm ?? inputs.colFlangeWidthMm) : inputs.colFlangeWidthMm;
    const cFT = useEndCol ? (inputs.endColFlangeThkMm ?? inputs.colFlangeThkMm) : inputs.colFlangeThkMm;

    const cWebKg = useEndCol
      ? round1(Math.max(0.15, ((cD1 + cD2) / 2 - cFT * 2) / 1000) * (cWT / 1000) * totalBuildingHeightM * STEEL_DENSITY)
      : colWebKg;
    const cFlangeKg = useEndCol
      ? round1((cFW / 1000) * (cFT / 1000) * totalBuildingHeightM * STEEL_DENSITY)
      : colFlangeKg;

    for (const cIdx of [1, 2]) {
      const mark = useEndCol ? `EF${f}-C${cIdx}` : `F${f}-C${cIdx}`;
      bomItems.push(
        {
          category: 'main_frames',
          mark,
          item: useEndCol ? 'End frame column web' : 'Column web',
          specification: `PL ${cWT} · D ${cD1}→${cD2}`,
          qty: 1,
          lengthEachM: totalBuildingHeightM,
          kgEach: cWebKg,
          totalKg: cWebKg,
        },
        {
          category: 'main_frames',
          mark,
          item: useEndCol ? 'End frame column outer flange' : 'Column outer flange',
          specification: `PL ${cFW}×${cFT}`,
          qty: 1,
          lengthEachM: totalBuildingHeightM,
          kgEach: cFlangeKg,
          totalKg: cFlangeKg,
        },
        {
          category: 'main_frames',
          mark,
          item: useEndCol ? 'End frame column inner flange' : 'Column inner flange',
          specification: `PL ${cFW}×${cFT}`,
          qty: 1,
          lengthEachM: totalBuildingHeightM,
          kgEach: cFlangeKg,
          totalKg: cFlangeKg,
        }
      );
    }

    for (let ic = 1; ic <= interiorColumnLines; ic++) {
      bomItems.push({
        category: 'main_frames',
        mark: `F${f}-IC${ic}`,
        item: isMultiGable ? 'Valley interior column' : 'Interior column (built-up / H-section)',
        specification: `UC/BU ${inputs.buildingType === 'multistorey' ? '305×305×73' : '254×254×46'}`,
        qty: 1,
        lengthEachM: intColHeight,
        kgEach: intColEachKg,
        totalKg: intColEachKg,
      });
    }

    // Side Rafter Parts (R1 Taper, R2 Equal/Taper, R3 per slope side; supports Custom End Frame Rafters)
    const useEndRaf = Boolean(inputs.customEndFrameRafters && isEndFrame);
    const eRafD1 = inputs.endRafWebDepthStartMm ?? inputs.rafWebDepthStartMm;
    const eRafD2 = inputs.endRafWebDepthEndMm ?? inputs.rafWebDepthEndMm;
    const eRafWT = inputs.endRafWebThkMm ?? inputs.rafWebThkMm;
    const eRafFW = inputs.endRafFlangeWidthMm ?? inputs.rafFlangeWidthMm;
    const eRafFT = inputs.endRafFlangeThkMm ?? inputs.rafFlangeThkMm;

    const r2D1 = inputs.raf2WebDepthStartMm ?? Math.round((inputs.rafWebDepthStartMm + inputs.rafWebDepthEndMm) / 2);
    const r2D2 =
      (inputs.raf2ProfileType ?? 'equal') === 'equal'
        ? r2D1
        : (inputs.raf2WebDepthEndMm ?? inputs.rafWebDepthEndMm);
    const r2WebT = inputs.raf2WebThkMm ?? inputs.rafWebThkMm;
    const r2FlW = inputs.raf2FlangeWidthMm ?? inputs.rafFlangeWidthMm;
    const r2FlT = inputs.raf2FlangeThkMm ?? inputs.rafFlangeThkMm;

    for (let side = 1; side <= rafSegmentsPerFrame; side++) {
      for (let p = 0; p < partsPerSide; p++) {
        const partLen = sidePartLengthsM[p] ?? round2(rafterSlopeLengthM / Math.max(1, partsPerSide));
        if (partLen <= 0) continue;
        const isR2 = !useEndRaf && p === 1;
        const dStart = useEndRaf ? eRafD1 : isR2 ? r2D1 : inputs.rafWebDepthStartMm;
        const dEnd = useEndRaf ? eRafD2 : isR2 ? r2D2 : inputs.rafWebDepthEndMm;
        const wThk = useEndRaf ? eRafWT : isR2 ? r2WebT : inputs.rafWebThkMm;
        const fW = useEndRaf ? eRafFW : isR2 ? r2FlW : inputs.rafFlangeWidthMm;
        const fT = useEndRaf ? eRafFT : isR2 ? r2FlT : inputs.rafFlangeThkMm;

        const dAvgM = Math.max(0.15, ((dStart + dEnd) / 2 - fT * 2) / 1000);
        const pWebKg = round1(dAvgM * (wThk / 1000) * partLen * STEEL_DENSITY);
        const pFlangeKg = round1((fW / 1000) * (fT / 1000) * partLen * STEEL_DENSITY);
        const mark = useEndRaf ? `EF${f}-S${side}-R${p + 1}` : `F${f}-S${side}-R${p + 1}`;
        const shapeTag = isR2 ? ((inputs.raf2ProfileType ?? 'equal') === 'equal' ? ' [EQUAL]' : ' [TAPER]') : ' [TAPER]';
        bomItems.push(
          {
            category: 'main_frames',
            mark,
            item: useEndRaf
              ? `End frame rafter R${p + 1} web`
              : isCurve
              ? `Curved rafter part R${p + 1} web`
              : `Rafter part R${p + 1}${shapeTag} web`,
            specification: `PL ${wThk} · D ${dStart}→${dEnd}`,
            qty: 1,
            lengthEachM: partLen,
            kgEach: pWebKg,
            totalKg: pWebKg,
          },
          {
            category: 'main_frames',
            mark,
            item: useEndRaf ? `End frame rafter R${p + 1} outer flange` : `Rafter part R${p + 1} outer flange`,
            specification: `PL ${fW}×${fT}`,
            qty: 1,
            lengthEachM: partLen,
            kgEach: pFlangeKg,
            totalKg: pFlangeKg,
          },
          {
            category: 'main_frames',
            mark,
            item: useEndRaf ? `End frame rafter R${p + 1} inner flange` : `Rafter part R${p + 1} inner flange`,
            specification: `PL ${fW}×${fT}`,
            qty: 1,
            lengthEachM: partLen,
            kgEach: pFlangeKg,
            totalKg: pFlangeKg,
          }
        );
      }
    }

    if (includeCenterRafter) {
      const crTotalSlopeLen = round2(centerSlopeHalfLen * 2);
      const crEndD = inputs.centerRafterWebDepthEndMm ?? Math.max(inputs.rafWebDepthEndMm + 80, r2D2);
      const crAvgM = Math.max(0.15, ((r2D2 + crEndD) / 2 - inputs.rafFlangeThkMm * 2) / 1000);
      const crWebKg = round1(crAvgM * (inputs.rafWebThkMm / 1000) * crTotalSlopeLen * STEEL_DENSITY);
      const crFlangeKg = round1((inputs.rafFlangeWidthMm / 1000) * (inputs.rafFlangeThkMm / 1000) * crTotalSlopeLen * STEEL_DENSITY);
      const crMark = `F${f}-CR`;
      bomItems.push(
        {
          category: 'main_frames',
          mark: crMark,
          item: 'Center / Crown rafter [TAPER] web (ridge haunch)',
          specification: `PL ${inputs.rafWebThkMm} · D ${r2D2}→${crEndD} (${centerRafterSpanM}m span)`,
          qty: 1,
          lengthEachM: crTotalSlopeLen,
          kgEach: crWebKg,
          totalKg: crWebKg,
        },
        {
          category: 'main_frames',
          mark: crMark,
          item: 'Center / Crown rafter flanges (top + bot)',
          specification: `2 × PL ${inputs.rafFlangeWidthMm}×${inputs.rafFlangeThkMm}`,
          qty: 2,
          lengthEachM: crTotalSlopeLen,
          kgEach: crFlangeKg,
          totalKg: round1(crFlangeKg * 2),
        }
      );
    }
  }

  // Gable End Wind Columns (Front & Rear Gables — Preset or Custom Built-Up Size, Connected to End Rafter)
  const wcEnabled = Boolean(inputs.includeWindColumns && hasPitchedRoof && !isDeckingMode);
  const wcPerGable = wcEnabled ? Math.max(1, Math.min(8, Math.round(inputs.windColumnsPerGable ?? 2))) : 0;
  const wcTotalCount = wcPerGable * 2;
  const wcIsCustom = inputs.windColMode === 'custom';
  const wcPresetKey = inputs.windColumnSection ?? 'ISMB 250';
  const wcPreset = WIND_COLUMN_SECTIONS[wcPresetKey] ?? WIND_COLUMN_SECTIONS['ISMB 250'];
  const wcD = wcIsCustom ? Math.max(150, inputs.windColCustomDepthMm ?? 250) : wcPreset.depthMm;
  const wcFW = wcIsCustom ? Math.max(100, inputs.windColCustomFlangeMm ?? 125) : wcPreset.widthMm;
  const wcWT = Math.max(4, inputs.windColCustomWebThkMm ?? 6);
  const wcFT = Math.max(6, inputs.windColCustomFlangeThkMm ?? 10);
  const wcCalcKgM = round2(((Math.max(100, wcD - 2 * wcFT) * wcWT + 2 * wcFW * wcFT) / 1e6) * STEEL_DENSITY);
  const wcKgPerM = wcIsCustom
    ? Math.max(10, inputs.windColCustomKgPerM && inputs.windColCustomKgPerM > 0 ? inputs.windColCustomKgPerM : wcCalcKgM)
    : wcPreset.kgPerM;
  const wcSecLabel = wcIsCustom ? `Custom BU ${wcD}×${wcFW}×${wcWT}/${wcFT}` : wcPresetKey;
  const wcBoltsPerCol = Math.max(4, Math.round(inputs.windColAnchorBoltsPerCol ?? 4));
  const wcBoltDia = inputs.windColAnchorBoltDiaMm ?? 20;
  let wcSteelKg = 0;
  let wcPaintSqm = 0;
  if (wcEnabled && wcTotalCount > 0) {
    let sumWcH = 0;
    for (let i = 1; i <= wcPerGable; i++) {
      const xf = (i / (wcPerGable + 1)) * width;
      const hAtX = isMono
        ? totalBuildingHeightM + (xf / width) * riseM
        : totalBuildingHeightM + (1 - Math.abs(xf - width / 2) / (width / 2)) * riseM;
      sumWcH += hAtX;
    }
    const avgWcH = round2(sumWcH / wcPerGable);
    const wcEachKg = round1(avgWcH * wcKgPerM);
    wcSteelKg = round1(wcTotalCount * wcEachKg);
    const wcPerimM = (wcD * 2 + wcFW * 4) / 1000;
    wcPaintSqm = round1(wcTotalCount * avgWcH * wcPerimM);
    mainSteelSurfaceSqm += wcPaintSqm;

    bomItems.push({
      category: 'main_frames',
      mark: 'WC-COL',
      item: `Gable end wind columns (${wcPerGable} front + ${wcPerGable} rear, rafter-connected)`,
      specification: wcSecLabel,
      qty: wcTotalCount,
      lengthEachM: avgWcH,
      kgEach: wcEachKg,
      totalKg: wcSteelKg,
    });
  }
  const windColumnSummary: WindColumnSummary = {
    enabled: wcEnabled,
    perGableCount: wcPerGable,
    totalCount: wcTotalCount,
    section: wcSecLabel,
    isCustom: wcIsCustom,
    depthMm: wcD,
    flangeWidthMm: wcFW,
    boltsPerCol: wcBoltsPerCol,
    boltDiaMm: wcBoltDia,
    totalBolts: wcTotalCount * wcBoltsPerCol,
    steelWeightKg: wcSteelKg,
    footingCount: wcEnabled && inputs.includeFoundations && (inputs.includeWindColFootings ?? true) ? wcTotalCount : 0,
  };

  // Lean-To Addition Frames
  const leanToSlope = 1 / leanToSlopeRatio;
  const leanToRiseM = leanToW * leanToSlope;
  const leanToSlopeFactor = Math.sqrt(1 + leanToSlope * leanToSlope);
  const leanToRafterLenM = round2(leanToW * leanToSlopeFactor);
  if (isLeanTo) {
    const ltColKg = round1(leanToEaveH * 38.5);
    const ltRafKg = round1(leanToRafterLenM * 36.0);
    bomItems.push(
      {
        category: 'main_frames',
        mark: 'LT-COL',
        item: 'Lean-to outer columns (built-up tapered)',
        specification: 'BU 300~450×150×10/5',
        qty: frameCount,
        lengthEachM: round2(leanToEaveH),
        kgEach: ltColKg,
        totalKg: round1(frameCount * ltColKg),
      },
      {
        category: 'main_frames',
        mark: 'LT-RAF',
        item: 'Lean-to rafters (mono-slope extension)',
        specification: 'BU 450~350×150×10/5',
        qty: frameCount,
        lengthEachM: leanToRafterLenM,
        kgEach: ltRafKg,
        totalKg: round1(frameCount * ltRafKg),
      }
    );
    mainSteelSurfaceSqm += frameCount * (leanToEaveH * 1.05 + leanToRafterLenM * 1.1);
  }

  // EOT Crane Runway Girders & Column Brackets
  let craneGirderKg = 0;
  if (isEotCrane) {
    const capTon = Math.max(2, inputs.craneCapacityTon || 10);
    const girderKgPerM = capTon >= 20 ? 145 : capTon >= 10 ? 96 : 68;
    const girderSpec =
      capTon >= 20
        ? `BU Crane Girder 700×300 (${capTon}T EOT)`
        : capTon >= 10
        ? `ISMB 500 + Channel Cap (${capTon}T EOT)`
        : `ISMB 400 + Rail (${capTon}T EOT)`;
    const girderEachKg = round1(baySpacingM * girderKgPerM);
    const girderQty = bayCount * 2;
    const bracketQty = frameCount * 2;
    const bracketEachKg = round1(capTon >= 10 ? 115 : 75);
    craneGirderKg = round1(girderQty * girderEachKg + bracketQty * bracketEachKg);

    bomItems.push(
      {
        category: 'main_frames',
        mark: 'CR-GRD',
        item: `EOT crane runway girders (${capTon}T capacity)`,
        specification: girderSpec,
        qty: girderQty,
        lengthEachM: baySpacingM,
        kgEach: girderEachKg,
        totalKg: round1(girderQty * girderEachKg),
      },
      {
        category: 'main_frames',
        mark: 'CR-BRK',
        item: 'Crane cantilever brackets & surge plates',
        specification: `PL 16/12 built-up corbel @ ${round2(inputs.craneRailHeightM || 5)}m`,
        qty: bracketQty,
        lengthEachM: 0.9,
        kgEach: bracketEachKg,
        totalKg: round1(bracketQty * bracketEachKg),
      }
    );
    mainSteelSurfaceSqm += girderQty * baySpacingM * 1.65 + bracketQty * 1.2;
  }

  // 2. FLOOR BEAMS & DECKING (Including Single Mezzanine & Multilevel Mezzanine)
  let deckingAreaSqm = 0;
  let deckingSheetCount = 0;
  let deckingWeightKg = 0;
  let shearStudCount = 0;
  let slabConcreteCum = 0;

  const hasDeckingLevels =
    inputs.includeDecking ||
    inputs.buildingType === 'multistorey' ||
    inputs.buildingType === 'decking' ||
    isMezFrame;

  const deckingLevels =
    inputs.buildingType === 'multistorey'
      ? Math.max(1, floorCount - 1)
      : ft === 'multilevel_mezzanine'
      ? Math.max(2, Math.min(8, Math.round(inputs.mezzanineLevels || 3)))
      : inputs.buildingType === 'decking'
      ? Math.max(1, Math.min(8, Math.round(inputs.mezzanineLevels || floorCount || 1)))
      : ft === 'mezzanine'
      ? Math.max(1, Math.round(inputs.mezzanineLevels || 1))
      : inputs.includeDecking
      ? 1
      : 0;

  let floorBeamsPaintSqm = 0;
  if (hasDeckingLevels && deckingLevels > 0) {
    const dW = inputs.buildingType === 'multistorey' ? width : Math.min(width, Math.max(3, inputs.deckingWidth));
    const dL = inputs.buildingType === 'multistorey' ? length : Math.min(length, Math.max(3, inputs.deckingLength));
    const singleLevelArea = round2(dW * dL);
    deckingAreaSqm = round2(singleLevelArea * deckingLevels);

    const dBays = Math.max(1, Math.round(dL / baySpacingM));
    const dFrames = dBays + 1;
    const primaryBeamKgPerM = 58.0;
    const secondaryBeamKgPerM = 34.0;
    const joistSpacing = Math.max(1.2, inputs.deckingJoistSpacingM || 2.2);
    const secBeamLines = Math.max(2, Math.floor(dW / joistSpacing) + 1);

    const pBeamEachKg = round1(dW * primaryBeamKgPerM);
    const sBeamEachKg = round1(baySpacingM * secondaryBeamKgPerM);

    for (let lvl = 1; lvl <= deckingLevels; lvl++) {
      bomItems.push(
        {
          category: 'floor_beams',
          mark: `L${lvl}-PB`,
          item: `Level ${lvl} primary floor / mezzanine beam`,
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
      const lvlPaint = round1(dFrames * dW * 1.35 + dBays * secBeamLines * baySpacingM * 1.05);
      floorBeamsPaintSqm += lvlPaint;
      mainSteelSurfaceSqm += lvlPaint;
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

  // 2B. STEEL STAIRCASES & STEPS (For Decking Sheet & Multi-Storey Buildings)
  const stairConfigs = inputs.staircases ?? [];
  const stairsEnabled = Boolean(inputs.includeStaircase && hasDeckingLevels && deckingLevels > 0 && stairConfigs.length > 0);
  let stairTotalSteps = 0;
  let stairStringerKg = 0;
  let stairTreadKg = 0;
  let stairHandrailKg = 0;

  if (stairsEnabled) {
    const floorHtM = inputs.buildingType === 'multistorey'
      ? inputs.eaveHeight
      : deckingLevels === 1
      ? Math.min(totalBuildingHeightM - 0.5, inputs.deckingElevationM ?? 3.6)
      : totalBuildingHeightM / Math.max(1, deckingLevels);

    for (const st of stairConfigs) {
      const stepsPerFl = Math.max(4, Math.round(st.stepsPerFloor));
      const flightsTotal = deckingLevels;
      const totalStepsThis = stepsPerFl * flightsTotal;
      stairTotalSteps += totalStepsThis;

      const treadM = Math.max(0.22, (st.stepTreadMm || 275) / 1000);
      const flightRunM = stepsPerFl * treadM * 0.52; // dog-leg half-flight run
      const flightLenM = round2(Math.hypot(floorHtM * 0.5, flightRunM) * 2 + 1.2); // 2 half-flights + landing
      const stringerEachKg = round1(flightLenM * 24.2 * 2); // ISMC 200 twin stringers
      const totalStrKg = round1(stringerEachKg * flightsTotal);
      stairStringerKg += totalStrKg;

      const treadEachKg = round1(st.stairWidthM * treadM * 0.008 * STEEL_DENSITY * 1.35); // 6mm cheq plate + support angles
      const totalTrKg = round1(treadEachKg * totalStepsThis + st.stairWidthM * 1.2 * 45 * flightsTotal); // + mid-landing
      stairTreadKg += totalTrKg;

      const hrLenM = round2((flightLenM * 2 + st.stairWidthM * 2) * flightsTotal);
      const hrKg = st.includeHandrail ? round1(hrLenM * 4.5) : 0;
      stairHandrailKg += hrKg;

      bomItems.push(
        {
          category: 'floor_beams',
          mark: `${st.label}-STR`,
          item: `Staircase ${st.label} stringer beams & mid-landing (${flightsTotal} floors, Bay ${st.bayIndex})`,
          specification: 'ISMC 200 Twin Channel Stringers + Landing ISMB 150',
          qty: flightsTotal * 2,
          lengthEachM: round2(flightLenM / 2),
          kgEach: round1(totalStrKg / (flightsTotal * 2)),
          totalKg: totalStrKg,
        },
        {
          category: 'floor_beams',
          mark: `${st.label}-STP`,
          item: `Staircase ${st.label} fabricated steps / treads (${stepsPerFl} steps/floor)`,
          specification: `6mm Chequered Plate ${Math.round(st.stairWidthM * 1000)}×${st.stepTreadMm}mm + Folded Risers`,
          qty: totalStepsThis,
          lengthEachM: st.stairWidthM,
          kgEach: round1(totalTrKg / totalStepsThis),
          totalKg: totalTrKg,
        }
      );
      if (hrKg > 0) {
        bomItems.push({
          category: 'secondary',
          mark: `${st.label}-HR`,
          item: `Staircase ${st.label} tubular safety handrail & balusters`,
          specification: 'NB 40/32 MS Pipe Railing (900mm H)',
          qty: flightsTotal,
          lengthEachM: round2(hrLenM / flightsTotal),
          kgEach: round1(hrKg / flightsTotal),
          totalKg: hrKg,
        });
      }
      const stPaint = round1((totalStrKg + totalTrKg + hrKg) * 0.028);
      floorBeamsPaintSqm += stPaint;
      mainSteelSurfaceSqm += stPaint;
    }
  }
  const staircaseSummary: StaircaseSummary = {
    enabled: stairsEnabled,
    count: stairsEnabled ? stairConfigs.length : 0,
    totalSteps: stairTotalSteps,
    totalSteelKg: round1(stairStringerKg + stairTreadKg + stairHandrailKg),
    stringerKg: round1(stairStringerKg),
    treadPlateKg: round1(stairTreadKg),
    handrailKg: round1(stairHandrailKg),
  };

  // 3. SECONDARY STEEL (Separate Eave Struts & Hollow Pipe/Tube Tie Beams, Purlins, Girts, Roof Monitor, Custom X-Bracing)
  const purlinSpec = PURLIN_PROFILES[inputs.purlinProfile] ?? PURLIN_PROFILES['Z200X60X20X3.15'];
  const girtSpec = PURLIN_PROFILES[inputs.girtProfile] ?? PURLIN_PROFILES['Z200X60X20X3.15'];
  const eaveSpec = EAVE_STRUT_PROFILES[inputs.eaveStrutProfile] ?? EAVE_STRUT_PROFILES['C200X75X20X2'];

  const includeEaveStruts = Boolean(inputs.includeEaveStruts ?? true) && !isDeckingMode;
  const eaveLineCount = includeEaveStruts ? (isMono ? 2 : 2 + leanToColumnLines) : 0;
  const eaveStrutQty = bayCount * eaveLineCount;
  const eaveEachKg = round1(baySpacingM * eaveSpec.kgPerM);
  if (eaveStrutQty > 0) {
    bomItems.push({
      category: 'secondary',
      mark: 'ES-1',
      item: `Eave struts (${eaveLineCount} eave lines — C-section)`,
      specification: inputs.eaveStrutProfile,
      qty: eaveStrutQty,
      lengthEachM: baySpacingM,
      kgEach: eaveEachKg,
      totalKg: round1(eaveStrutQty * eaveEachKg),
    });
  }

  const includeTieBeams = Boolean(inputs.includeTieBeams ?? true);
  const tbIsCustom = inputs.tieBeamMode === 'custom';
  const tbPresetKey = inputs.tieBeamSection ?? 'CHS 114.3X4.5';
  const tbPreset = TIE_BEAM_SECTIONS[tbPresetKey] ?? TIE_BEAM_SECTIONS['CHS 114.3X4.5'];
  const tbSpecLabel = tbIsCustom ? (inputs.tieBeamCustomSpec || 'SHS 100×100×4 mm') : tbPreset.spec;
  const tbKgPerM = tbIsCustom ? Math.max(3, inputs.tieBeamCustomKgPerM ?? 11.73) : tbPreset.kgPerM;
  const interTieLines = includeTieBeams ? Math.max(0, Math.min(6, Math.round(inputs.intermediateTieBeamLines ?? 2))) : 0;
  const tieBeamLines = includeTieBeams ? Math.max(1, 2 + interiorColumnLines + interTieLines) : 0;
  const tieBeamQty = bayCount * tieBeamLines;
  const tieEachKg = round1(baySpacingM * tbKgPerM);
  if (tieBeamQty > 0) {
    bomItems.push({
      category: 'secondary',
      mark: 'TIE-BM',
      item: `Longitudinal pipe / tube tie beams (${tieBeamLines} lines — NOT C-purlin)`,
      specification: tbSpecLabel,
      qty: tieBeamQty,
      lengthEachM: baySpacingM,
      kgEach: tieEachKg,
      totalKg: round1(tieBeamQty * tieEachKg),
    });
  }

  const showWallGirts = Boolean(inputs.includeWallGirts ?? inputs.includeWallCladding);
  const showGableGirts = Boolean(inputs.includeGableGirts ?? inputs.includeWallCladding);
  const wallGirtCount = showWallGirts && !isDeckingMode ? bayCount * 2 * inputs.girtLinesPerWall : 0;
  const gableGirtRuns = showGableGirts && !isDeckingMode ? 2 * Math.max(1, inputs.girtLinesPerWall) : 0;
  const girtEachKg = round1(baySpacingM * girtSpec.kgPerM);
  if (wallGirtCount > 0) {
    bomItems.push({
      category: 'secondary',
      mark: 'GIRT-SW',
      item: 'Side wall girts (above masonry / full height)',
      specification: inputs.girtProfile,
      qty: wallGirtCount,
      lengthEachM: baySpacingM,
      kgEach: girtEachKg,
      totalKg: round1(wallGirtCount * girtEachKg),
    });
  }
  if (gableGirtRuns > 0) {
    const gGirtEachKg = round1(width * girtSpec.kgPerM);
    bomItems.push({
      category: 'secondary',
      mark: 'GIRT-EW',
      item: 'Gable end wall girts (front & rear)',
      specification: inputs.girtProfile,
      qty: gableGirtRuns,
      lengthEachM: width,
      kgEach: gGirtEachKg,
      totalKg: round1(gableGirtRuns * gGirtEachKg),
    });
  }

  const roofWidthTotal = hasPitchedRoof ? rafterSlopeLengthM * rafSegmentsPerFrame + (isLeanTo ? leanToRafterLenM : 0) : 0;
  const purlinLines = hasPitchedRoof ? Math.max(4, Math.ceil(roofWidthTotal / Math.max(0.8, inputs.purlinSpacingM))) : 0;
  const purlinQty = hasPitchedRoof ? bayCount * purlinLines : 0;
  const purlinEachKg = round1(baySpacingM * purlinSpec.kgPerM);
  if (purlinQty > 0) {
    bomItems.push({
      category: 'secondary',
      mark: 'PUR',
      item: 'Roof purlin',
      specification: inputs.purlinProfile,
      qty: purlinQty,
      lengthEachM: baySpacingM,
      kgEach: purlinEachKg,
      totalKg: round1(purlinQty * purlinEachKg),
    });
  }

  // Purlin Lapping (Continuous Nested Sleeves over Interior Rafters)
  const includePurlinLapping = Boolean((inputs.includePurlinLapping ?? true) && hasPitchedRoof);
  const purlinLapLenM = round2(Math.max(0.3, (inputs.purlinLapLengthMm ?? 600) / 1000));
  const purlinLapJoints = includePurlinLapping && bayCount > 1 ? (bayCount - 1) * purlinLines : 0;
  if (purlinLapJoints > 0) {
    const lapEachKg = round1(purlinLapLenM * purlinSpec.kgPerM);
    bomItems.push({
      category: 'secondary',
      mark: 'PUR-LAP',
      item: `Purlin continuous nesting lap (${inputs.purlinLapLengthMm ?? 600}mm @ frames)`,
      specification: `${inputs.purlinProfile} × ${inputs.purlinLapLengthMm ?? 600}mm lap`,
      qty: purlinLapJoints,
      lengthEachM: purlinLapLenM,
      kgEach: lapEachKg,
      totalKg: round1(purlinLapJoints * lapEachKg),
    });
  }

  // Sag Rods (Roof + Wall Anti-Sag Ties with Nuts/Turnbuckles)
  const includeSagRods = Boolean((inputs.includeSagRods ?? true) && (hasPitchedRoof || wallGirtCount > 0));
  const sagRodDia = inputs.sagRodDiaMm ?? 12;
  const sagRowsPerBay = inputs.sagRodRowsPerBay ?? 2;
  const sagRodKgPerM = round2((Math.PI * Math.pow(sagRodDia / 2000, 2)) * STEEL_DENSITY);
  let totalSagRodKg = 0;
  if (includeSagRods) {
    if (hasPitchedRoof && rafterSlopeLengthM > 0) {
      const roofSagRuns = bayCount * sagRowsPerBay * (isMono ? 1 : rafSegmentsPerFrame);
      const roofSagLen = round2(rafterSlopeLengthM + 0.15);
      const roofSagEachKg = round1(roofSagLen * sagRodKgPerM);
      const roofSagTotalKg = round1(roofSagRuns * roofSagEachKg);
      totalSagRodKg += roofSagTotalKg;
      bomItems.push({
        category: 'secondary',
        mark: 'SAG-RF',
        item: `Roof sag rods & ridge tie rods (${sagRowsPerBay} rows/bay)`,
        specification: `Ø${sagRodDia} mm threaded rod + nuts (${sagRodKgPerM} kg/m)`,
        qty: roofSagRuns,
        lengthEachM: roofSagLen,
        kgEach: roofSagEachKg,
        totalKg: roofSagTotalKg,
      });
    }

    if (wallGirtCount > 0 && (inputs.includeWallSagRods ?? true)) {
      const sheetZoneH = Math.max(1.2, totalBuildingHeightM - (inputs.includeDadoWall ? inputs.dadoWallHeightM : 0));
      const wallSagRuns = bayCount * 2 * sagRowsPerBay;
      const wallSagLen = round2(sheetZoneH);
      const wallSagEachKg = round1(wallSagLen * sagRodKgPerM);
      const wallSagTotalKg = round1(wallSagRuns * wallSagEachKg);
      totalSagRodKg += wallSagTotalKg;
      bomItems.push({
        category: 'secondary',
        mark: 'SAG-WL',
        item: `Wall girt sag rods (${sagRowsPerBay} rows/bay both sides)`,
        specification: `Ø${sagRodDia} mm threaded rod + nuts`,
        qty: wallSagRuns,
        lengthEachM: wallSagLen,
        kgEach: wallSagEachKg,
        totalKg: wallSagTotalKg,
      });
    }
  }

  // Shutter framing & Rolling Shutter Canopies
  let shutterCanopyCount = 0;
  let shutterCanopyAreaSqm = 0;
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

    const canopyShutters = inputs.shutters.filter((s) => s.hasCanopy);
    shutterCanopyCount = canopyShutters.length;
    if (canopyShutters.length > 0) {
      let canopySteelLen = 0;
      for (const s of canopyShutters) {
        const proj = Math.max(0.6, s.canopyProjectionM ?? 1.2);
        const cWidth = s.widthM + 0.6;
        shutterCanopyAreaSqm += cWidth * proj;
        const brackets = Math.max(2, Math.ceil(cWidth / 1.8) + 1);
        canopySteelLen += brackets * proj + cWidth * 2;
      }
      shutterCanopyAreaSqm = round2(shutterCanopyAreaSqm);
      const canopySteelKg = round1(canopySteelLen * 11.5);
      bomItems.push({
        category: 'secondary',
        mark: 'SH-CAN',
        item: `Rolling shutter canopy brackets & purlins (${shutterCanopyCount} canopies)`,
        specification: 'ISMC 100 Cantilever + Z150 Purlin',
        qty: shutterCanopyCount,
        lengthEachM: round2(canopySteelLen / shutterCanopyCount),
        kgEach: round1(canopySteelKg / shutterCanopyCount),
        totalKg: canopySteelKg,
      });
      mainSteelSurfaceSqm += canopySteelLen * 0.35;
    }
  }

  // PEB Roof Monitor (Optional — Auto or Manual Width & Height, only when pitched roof exists)
  const monEnabled = Boolean(inputs.includeRoofMonitor && hasPitchedRoof);
  const monMode = inputs.roofMonitorMode === 'manual' ? 'manual' : 'auto';
  const monW = monEnabled
    ? monMode === 'auto'
      ? round1(Math.min(4.5, Math.max(1.8, width * 0.12)))
      : round2(Math.max(1.0, Math.min(width * 0.6, inputs.roofMonitorWidthM || 2.8)))
    : 0;
  const monH = monEnabled
    ? monMode === 'auto'
      ? round1(Math.min(2.0, Math.max(0.85, width * 0.045)))
      : round2(Math.max(0.5, Math.min(4.0, inputs.roofMonitorHeightM || 1.2)))
    : 0;
  const monL = monEnabled
    ? !inputs.roofMonitorLengthM || inputs.roofMonitorLengthM <= 0
      ? length
      : round2(Math.min(length, Math.max(baySpacingM, inputs.roofMonitorLengthM)))
    : 0;
  const monLouvered = Boolean(inputs.roofMonitorLouvered ?? true);
  let monSteelKg = 0;
  let monRoofAreaSqm = 0;
  let monLouverAreaSqm = 0;

  if (monEnabled) {
    const monBays = Math.max(1, Math.round(monL / baySpacingM));
    const monFrames = monBays + 1;
    const monPostLen = monH;
    const monRafHalfLen = Math.hypot(monW / 2, (monW / 2) * 0.15);
    const monPostKg = round1(monFrames * 2 * monPostLen * 14.5);
    const monRafKg = round1(monFrames * 2 * monRafHalfLen * 14.5);
    const monPurKg = round1(monBays * 4 * baySpacingM * 4.65);
    monSteelKg = round1(monPostKg + monRafKg + monPurKg);

    bomItems.push(
      {
        category: 'secondary',
        mark: 'RM-FRM',
        item: `Roof monitor posts & rafters (${monW}m W × ${monH}m H)`,
        specification: 'SHS 100×100×4.0 / ISMC 125',
        qty: monFrames * 2,
        lengthEachM: round2(monPostLen + monRafHalfLen),
        kgEach: round1((monPostKg + monRafKg) / (monFrames * 2)),
        totalKg: round1(monPostKg + monRafKg),
      },
      {
        category: 'secondary',
        mark: 'RM-PUR',
        item: 'Roof monitor purlins & louver runners',
        specification: 'Z150×50×20×2.0 / C100',
        qty: monBays * 4,
        lengthEachM: round2(monL / monBays),
        kgEach: round1(monPurKg / (monBays * 4)),
        totalKg: monPurKg,
      }
    );
    monRoofAreaSqm = round2(monRafHalfLen * 2 * monL);
    monLouverAreaSqm = monLouvered ? round2(monH * 2 * monL) : 0;
    mainSteelSurfaceSqm += monSteelKg * 0.025;
  }

  const roofMonitor: RoofMonitorSummary = {
    enabled: monEnabled,
    mode: monMode,
    widthM: monW,
    heightM: monH,
    lengthM: monL,
    louvered: monLouvered,
    steelWeightKg: monSteelKg,
    roofAreaSqm: monRoofAreaSqm,
    louverAreaSqm: monLouverAreaSqm,
  };

  // X-Bracing (Custom user-editable bay-by-bay list + Height-Based Wall X-Bracing Tiers)
  const resolvedBracings = inputs.bracings ?? [];
  const wallBracingTierCount =
    inputs.wallBracingTiers === 1 || inputs.wallBracingTiers === 2 || inputs.wallBracingTiers === 3
      ? inputs.wallBracingTiers
      : totalBuildingHeightM > 12
        ? 3
        : totalBuildingHeightM > 7.5
          ? 2
          : 1;
  const roofDiagSegmentsPerBay = Math.max(4, Math.round(width / 6)) * 2;
  const roofRodLen = round2(Math.sqrt(baySpacingM * baySpacingM + 3.0 * 3.0));
  const tierHeightM = round2(totalBuildingHeightM / wallBracingTierCount);
  const wallRodLen = round2(Math.sqrt(baySpacingM * baySpacingM + tierHeightM * tierHeightM));

  let totalRoofBraceQty = 0;
  let totalRoofBraceKg = 0;
  let totalWallBraceQty = 0;
  let totalWallBraceKg = 0;
  let totalWallStrutQty = 0;

  const roofSpecsUsed = new Set<string>();
  const wallSpecsUsed = new Set<string>();

  for (const br of resolvedBracings) {
    const secInfo = BRACING_SECTIONS[br.section] ?? BRACING_SECTIONS.ROD20;
    const hasRoof = br.location === 'roof_and_walls' || br.location === 'roof_only';
    const wallSidesCount =
      br.location === 'roof_and_walls' || br.location === 'both_walls'
        ? 2
        : br.location === 'left_wall' || br.location === 'right_wall'
        ? 1
        : 0;

    if (hasRoof) {
      totalRoofBraceQty += roofDiagSegmentsPerBay;
      totalRoofBraceKg += roofDiagSegmentsPerBay * roofRodLen * secInfo.kgPerM;
      roofSpecsUsed.add(secInfo.spec);
    }
    if (wallSidesCount > 0) {
      const q = wallSidesCount * 2 * wallBracingTierCount;
      totalWallBraceQty += q;
      totalWallBraceKg += q * wallRodLen * secInfo.kgPerM;
      if (wallBracingTierCount > 1) {
        totalWallStrutQty += wallSidesCount * (wallBracingTierCount - 1);
      }
      wallSpecsUsed.add(secInfo.spec);
    }
  }

  if (totalRoofBraceQty > 0) {
    totalRoofBraceKg = round1(totalRoofBraceKg);
    bomItems.push({
      category: 'secondary',
      mark: 'RBR',
      item: `Roof X-bracing (${resolvedBracings.filter((b) => b.location === 'roof_and_walls' || b.location === 'roof_only').length} bay(s))`,
      specification: Array.from(roofSpecsUsed).join(' / ') || 'ROD20',
      qty: totalRoofBraceQty,
      lengthEachM: roofRodLen,
      kgEach: round1(totalRoofBraceKg / totalRoofBraceQty),
      totalKg: totalRoofBraceKg,
    });
  }

  if (totalWallBraceQty > 0) {
    totalWallBraceKg = round1(totalWallBraceKg);
    bomItems.push({
      category: 'secondary',
      mark: 'WBR',
      item: `Side wall X-bracing (${wallBracingTierCount} tier${wallBracingTierCount > 1 ? 's' : ''} @ ${tierHeightM}m height)`,
      specification: Array.from(wallSpecsUsed).join(' / ') || 'ROD20',
      qty: totalWallBraceQty,
      lengthEachM: wallRodLen,
      kgEach: round1(totalWallBraceKg / totalWallBraceQty),
      totalKg: totalWallBraceKg,
    });
  }
  if (totalWallStrutQty > 0) {
    const strutKgEach = round1(baySpacingM * 11.73);
    bomItems.push({
      category: 'secondary',
      mark: 'BR-STRUT',
      item: `Intermediate wall bracing strut bar (between ${wallBracingTierCount} tiers)`,
      specification: 'SHS 100×100×4.0 / CHS 88.9 Pipe',
      qty: totalWallStrutQty,
      lengthEachM: baySpacingM,
      kgEach: strutKgEach,
      totalKg: round1(totalWallStrutQty * strutKgEach),
    });
  }

  // 4. CONNECTIONS, SPLICE END PLATES, STIFFENERS & BASE PLATES
  const plateKgCalc = (wMm: number, hMm: number, tMm: number) =>
    round1((wMm / 1000) * (hMm / 1000) * (tMm / 1000) * STEEL_DENSITY);

  const colToRaf1 = inputs.connColToRaf1!;
  const raf1ToRaf2 = inputs.connRaf1ToRaf2!;
  const raf2ToCenter = inputs.connRaf2ToCenter!;
  const boltGrade = inputs.boltGrade ?? '8.8';

  // CP-1: Column-to-Rafter 1 Knee End Plates (2 mating plates per knee joint + column cap plate)
  const cp1EachPlateKg = plateKgCalc(colToRaf1.plateWidthMm, colToRaf1.plateHeightMm, colToRaf1.plateThkMm);
  const capPlateKg = plateKgCalc(inputs.colFlangeWidthMm + 20, inputs.colWebDepthEndMm + 40, Math.max(12, colToRaf1.plateThkMm - 4));
  const kneeJointCount = hasPitchedRoof ? frameCount * 2 : 0;
  if (kneeJointCount > 0) {
    bomItems.push({
      category: 'connections',
      mark: 'CP-1',
      item: `Column to Rafter-1 ${rafterChain.kneeJointType === 'top_mount' ? 'top-mount' : 'side-mount'} knee end plates (${colToRaf1.boltCount}×M${colToRaf1.boltDiaMm}/joint)`,
      specification: `PL ${colToRaf1.plateWidthMm}×${colToRaf1.plateHeightMm}×${colToRaf1.plateThkMm} (2/joint + cap)`,
      qty: kneeJointCount * 2,
      lengthEachM: 0,
      kgEach: round1(cp1EachPlateKg + capPlateKg / 2),
      totalKg: round1(kneeJointCount * (cp1EachPlateKg * 2 + capPlateKg)),
    });
  }

  // SP-1: Rafter 1 to Rafter 2 Splice Plates (when rafterPartsPerSide >= 2)
  const sp1JointsTotal = hasPitchedRoof && partsPerSide >= 2 ? frameCount * (isMono ? 1 : rafSegmentsPerFrame) * (partsPerSide - 1) : 0;
  if (sp1JointsTotal > 0) {
    const sp1EachPlateKg = plateKgCalc(raf1ToRaf2.plateWidthMm, raf1ToRaf2.plateHeightMm, raf1ToRaf2.plateThkMm);
    bomItems.push({
      category: 'connections',
      mark: 'SP-1',
      item: `Rafter-1 to Rafter-2 moment splice plates (${raf1ToRaf2.boltCount}×M${raf1ToRaf2.boltDiaMm}/joint)`,
      specification: `PL ${raf1ToRaf2.plateWidthMm}×${raf1ToRaf2.plateHeightMm}×${raf1ToRaf2.plateThkMm} (2/splice)`,
      qty: sp1JointsTotal * 2,
      lengthEachM: 0,
      kgEach: sp1EachPlateKg,
      totalKg: round1(sp1JointsTotal * 2 * sp1EachPlateKg),
    });
  }

  // SP-2 / CP-2: Rafter-2 to Center Rafter (or Ridge Apex) Connection Plates
  const sp2JointsTotal = !hasPitchedRoof || isMono ? 0 : frameCount * (includeCenterRafter ? 2 : isMultiGable ? gableCount : 1);
  if (sp2JointsTotal > 0) {
    const sp2EachPlateKg = plateKgCalc(raf2ToCenter.plateWidthMm, raf2ToCenter.plateHeightMm, raf2ToCenter.plateThkMm);
    bomItems.push({
      category: 'connections',
      mark: includeCenterRafter ? 'SP-2' : 'CP-2',
      item: includeCenterRafter
        ? `Rafter-${partsPerSide} to Center Rafter splice plates (${raf2ToCenter.boltCount}×M${raf2ToCenter.boltDiaMm}/joint)`
        : `Ridge apex connection plates (${raf2ToCenter.boltCount}×M${raf2ToCenter.boltDiaMm}/joint)`,
      specification: `PL ${raf2ToCenter.plateWidthMm}×${raf2ToCenter.plateHeightMm}×${raf2ToCenter.plateThkMm} (2/joint)`,
      qty: sp2JointsTotal * 2,
      lengthEachM: 0,
      kgEach: sp2EachPlateKg,
      totalKg: round1(sp2JointsTotal * 2 * sp2EachPlateKg),
    });
  }

  // Column & Rafter Web Stiffeners (Both Sides of Web)
  const includeStiffeners = Boolean(inputs.includeWebStiffeners ?? true);
  const stfThk = Math.max(6, inputs.stiffenerThkMm ?? 10);
  const colStfPerCol = Math.max(1, inputs.colStiffenersPerCol ?? 3);
  const rafStfPerSide = Math.max(1, inputs.rafStiffenersPerSide ?? 4);
  if (includeStiffeners) {
    const colStfW = Math.max(60, Math.round((inputs.colFlangeWidthMm - inputs.colWebThkMm) / 2));
    const colStfH = Math.max(250, Math.round((inputs.colWebDepthStartMm + inputs.colWebDepthEndMm) / 2 - 20));
    const colStfEachKg = plateKgCalc(colStfW, colStfH, stfThk);
    const colStfQty = frameCount * 2 * colStfPerCol * 2; // 2 cols × N locations × 2 web sides

    const rafStfW = Math.max(55, Math.round((inputs.rafFlangeWidthMm - inputs.rafWebThkMm) / 2));
    const rafStfH = Math.max(220, Math.round((inputs.rafWebDepthStartMm + inputs.rafWebDepthEndMm) / 2 - 20));
    const rafStfEachKg = plateKgCalc(rafStfW, rafStfH, stfThk);
    const rafStfQty = frameCount * rafSegmentsPerFrame * rafStfPerSide * 2;

    bomItems.push({
      category: 'connections',
      mark: 'STF-COL',
      item: `Column web & haunch stiffener plates (${colStfPerCol} pairs/col)`,
      specification: `PL ${colStfW}×${colStfH}×${stfThk} (both sides of web)`,
      qty: colStfQty,
      lengthEachM: 0,
      kgEach: colStfEachKg,
      totalKg: round1(colStfQty * colStfEachKg),
    });
    if (rafStfQty > 0) {
      bomItems.push({
        category: 'connections',
        mark: 'STF-RAF',
        item: `Rafter web & splice stiffener plates (${rafStfPerSide} pairs/side)`,
        specification: `PL ${rafStfW}×${rafStfH}×${stfThk} (both sides of web)`,
        qty: rafStfQty,
        lengthEachM: 0,
        kgEach: rafStfEachKg,
        totalKg: round1(rafStfQty * rafStfEachKg),
      });
    }
  }

  // Column Base Plates & Base Stiffener Gussets (Main + Wind Columns)
  const bpW = Math.max(220, inputs.basePlateWidthMm ?? inputs.colFlangeWidthMm + 140);
  const bpL = Math.max(360, inputs.basePlateLengthMm ?? inputs.colWebDepthStartMm + 180);
  const bpT = Math.max(10, inputs.basePlateThkMm);
  const basePlateEachKg = plateKgCalc(bpW, bpL, bpT);
  bomItems.push({
    category: 'connections',
    mark: 'BASE-PL',
    item: `Column base plates (${inputs.anchorBoltsPerColumn}×M${inputs.anchorBoltDiaMm ?? 20} anchor pattern)`,
    specification: `PL ${bpL}×${bpW}×${bpT} mm`,
    qty: totalColumns,
    lengthEachM: 0,
    kgEach: basePlateEachKg,
    totalKg: round1(totalColumns * basePlateEachKg),
  });

  if (wcEnabled && wcTotalCount > 0) {
    const wcBpL = Math.max(260, inputs.windColBasePlateLengthMm ?? 380);
    const wcBpW = Math.max(200, inputs.windColBasePlateWidthMm ?? 260);
    const wcBpT = Math.max(10, inputs.windColBasePlateThkMm ?? 16);
    const wcBpEachKg = plateKgCalc(wcBpW, wcBpL, wcBpT);
    const wcCapEachKg = plateKgCalc(wcFW + 80, wcD + 60, 12);
    bomItems.push(
      {
        category: 'connections',
        mark: 'WC-BP',
        item: `Wind column base plates (${wcBoltsPerCol}×M${wcBoltDia} anchor bolts)`,
        specification: `PL ${wcBpL}×${wcBpW}×${wcBpT} mm`,
        qty: wcTotalCount,
        lengthEachM: 0,
        kgEach: wcBpEachKg,
        totalKg: round1(wcTotalCount * wcBpEachKg),
      },
      {
        category: 'connections',
        mark: 'WC-CAP',
        item: 'Wind column top cap & rafter connection clip (4-M16 bolts)',
        specification: `PL ${wcD + 60}×${wcFW + 80}×12 + Clip Angle`,
        qty: wcTotalCount,
        lengthEachM: 0,
        kgEach: wcCapEachKg,
        totalKg: round1(wcTotalCount * wcCapEachKg),
      }
    );
  }

  if (inputs.includeBaseStiffeners ?? true) {
    const bsEachKg = plateKgCalc(120, 220, Math.max(8, Math.round(bpT * 0.5)));
    const bsQty = totalColumns * 4;
    bomItems.push({
      category: 'connections',
      mark: 'BASE-STF',
      item: 'Column base gusset / stiffener ribs (4 nos/base plate)',
      specification: `PL 120×220×${Math.max(8, Math.round(bpT * 0.5))} mm`,
      qty: bsQty,
      lengthEachM: 0,
      kgEach: bsEachKg,
      totalKg: round1(bsQty * bsEachKg),
    });
  }

  // Purlin & Girt Cleats (Preset or Custom Size)
  const isCustomCleat = inputs.purlinCleatMode === 'custom';
  const cleatW = Math.max(60, inputs.customCleatWidthMm ?? 100);
  const cleatH = Math.max(80, inputs.customCleatHeightMm ?? 160);
  const cleatT = Math.max(4, inputs.customCleatThkMm ?? 6);
  const cleatKey = isCustomCleat
    ? `PL ${cleatW}×${cleatH}×${cleatT} (Custom)`
    : (inputs.purlinCleatSpec ?? 'PL 100X160X6');
  const cleatEachKg = isCustomCleat
    ? round2((cleatW / 1000) * (cleatH / 1000) * (cleatT / 1000) * STEEL_DENSITY)
    : (PURLIN_CLEAT_PROFILES[cleatKey] ?? PURLIN_CLEAT_PROFILES['PL 100X160X6']).kgEach;
  const purlinCleatQty = purlinQty * 2;
  const girtCleatQty = (wallGirtCount + gableGirtRuns) * 2;
  if (purlinCleatQty + girtCleatQty > 0) {
    bomItems.push({
      category: 'connections',
      mark: 'CLEATS',
      item: `Purlin & girt cleat plates (${inputs.purlinCleatBoltsEach ?? 2} bolts/cleat)`,
      specification: cleatKey,
      qty: purlinCleatQty + girtCleatQty,
      lengthEachM: 0,
      kgEach: cleatEachKg,
      totalKg: round1((purlinCleatQty + girtCleatQty) * cleatEachKg),
    });
  }

  // 4B. FLANGE BRACING (RAKER ANGLE) TRANSPARENT CALCULATION (With Custom Angle & End-Wall 1-Side Rule)
  const isCustomFb = inputs.flangeBraceMode === 'custom';
  const fbA = Math.max(25, inputs.customFlangeBraceLegAMm ?? 50);
  const fbB = Math.max(25, inputs.customFlangeBraceLegBMm ?? 50);
  const fbT = Math.max(3, inputs.customFlangeBraceThkMm ?? 5);
  const fbProfileKey = isCustomFb
    ? `ISA ${fbA}×${fbB}×${fbT} (Custom)`
    : (inputs.flangeBraceProfile || 'ISA 50X50X5');
  const fbKgPerM = isCustomFb
    ? round2((fbA + fbB - fbT) * fbT * 0.00785)
    : (FLANGE_BRACE_PROFILES[fbProfileKey] ?? FLANGE_BRACE_PROFILES['ISA 50X50X5']).kgPerM;

  const fbInterval = inputs.flangeBraceRafterInterval ?? 2;
  const purlinLinesPerRafter = hasPitchedRoof ? Math.max(2, Math.round(purlinLines / Math.max(1, rafSegmentsPerFrame))) : 0;
  const rafterBracePairsPerRafter = hasPitchedRoof ? Math.max(2, Math.ceil(purlinLinesPerRafter / fbInterval)) : 0;
  const endWallOneSide = Boolean(inputs.endWallOneSideFlangeBrace ?? true);
  const interiorFramesCount = Math.max(0, frameCount - 2);
  const endFramesCount = Math.min(2, frameCount);
  const endFrameSideMult = endWallOneSide ? 1 : 2;

  const rafterBracesPerFrame = rafterBracePairsPerRafter * 2 * Math.max(1, rafSegmentsPerFrame);
  const colBracesPerCol = Math.max(1, inputs.flangeBraceColPerSide ?? inputs.girtLinesPerWall);
  const colBracesPerFrame = colBracesPerCol * 2 * 2; // 2 perimeter columns × 2 sides of flange (interior)
  const totalBracesPerFrame = (hasPitchedRoof ? rafterBracesPerFrame : 0) + colBracesPerFrame;

  const autoRafLenM = round2(
    Math.sqrt(Math.pow((inputs.rafWebDepthStartMm + inputs.rafWebDepthEndMm) / 2000 + 0.18, 2) + 0.45 * 0.45)
  );
  const autoColLenM = round2(
    Math.sqrt(Math.pow((inputs.colWebDepthStartMm + inputs.colWebDepthEndMm) / 2000 + 0.18, 2) + 0.45 * 0.45)
  );
  const isManualFbLen = inputs.flangeBraceLengthMode === 'manual';
  const rafterBraceLengthM = isManualFbLen
    ? Math.max(0.4, inputs.flangeBraceManualLengthM || 1.15)
    : autoRafLenM;
  const colBraceLengthM = isManualFbLen
    ? Math.max(0.4, inputs.flangeBraceManualLengthM || 1.15)
    : autoColLenM;

  const totalRafFbQty = hasPitchedRoof
    ? interiorFramesCount * rafterBracesPerFrame + endFramesCount * rafterBracePairsPerRafter * endFrameSideMult * Math.max(1, rafSegmentsPerFrame)
    : 0;
  const totalColFbQty =
    interiorFramesCount * colBracesPerFrame + endFramesCount * colBracesPerCol * 2 * endFrameSideMult;
  const flangeBraceQty = totalRafFbQty + totalColFbQty;
  const flangeBraceTotalLenM = round1(totalRafFbQty * rafterBraceLengthM + totalColFbQty * colBraceLengthM);
  const avgBraceLengthM = round2(flangeBraceTotalLenM / Math.max(1, flangeBraceQty));
  const flangeBraceWeightKg = round1(flangeBraceTotalLenM * fbKgPerM);
  const fbGussetPlatesQty = flangeBraceQty;
  const fbGussetPlatesKg = round1(fbGussetPlatesQty * 0.72);
  const fbBoltsQty = flangeBraceQty * 3;

  const flangeBracing: FlangeBracingCalculation = {
    profile: fbProfileKey,
    kgPerM: fbKgPerM,
    purlinCountPerFrame: purlinLines,
    rafterInterval: fbInterval,
    rafterBracesPerRafter: rafterBracePairsPerRafter * 2,
    rafterBracesPerFrame: hasPitchedRoof ? rafterBracesPerFrame : 0,
    colBracesPerCol,
    colBracesPerFrame,
    totalBracesPerFrame,
    rafterBraceLengthM,
    colBraceLengthM,
    avgBraceLengthM,
    totalQty: flangeBraceQty,
    totalLengthM: flangeBraceTotalLenM,
    totalWeightKg: flangeBraceWeightKg,
    gussetPlatesQty: fbGussetPlatesQty,
    gussetPlatesKg: fbGussetPlatesKg,
    boltsQty: fbBoltsQty,
    formulaNote: `Int. Frames (${interiorFramesCount}): 2 sides/web; End Walls (${endFramesCount}): ${endFrameSideMult} side/web · ${rafterBracesPerFrame} raf + ${colBracesPerFrame} col/int-frame · Len = √(D_avg² + 0.45²)`,
  };

  bomItems.push(
    {
      category: 'connections',
      mark: 'FB-ANG',
      item: `Flange brace / raker angles (${rafterBracesPerFrame} raf + ${colBracesPerFrame} col/frame)`,
      specification: fbProfileKey,
      qty: flangeBraceQty,
      lengthEachM: avgBraceLengthM,
      kgEach: round1(flangeBraceWeightKg / Math.max(1, flangeBraceQty)),
      totalKg: flangeBraceWeightKg,
    },
    {
      category: 'connections',
      mark: 'FB-GUS',
      item: 'Flange brace gusset & tab plates (6mm)',
      specification: 'PL 100×120×6',
      qty: fbGussetPlatesQty,
      lengthEachM: 0,
      kgEach: 0.72,
      totalKg: fbGussetPlatesKg,
    }
  );

  // Bracing Gusset Plates
  if (resolvedBracings.length > 0) {
    const brGussetQty = resolvedBracings.length * 8;
    bomItems.push({
      category: 'connections',
      mark: 'BR-GUS',
      item: 'X-Bracing gusset plates & clevis lugs (10mm)',
      specification: 'PL 250×220×10 + Cleat PL',
      qty: brGussetQty,
      lengthEachM: 0,
      kgEach: 4.3,
      totalKg: round1(brGussetQty * 4.3),
    });
  }

  const sumCat = (cat: BomLineItem['category']) =>
    round1(bomItems.filter((b) => b.category === cat).reduce((acc, b) => acc + b.totalKg, 0));

  const mainFramesKg = sumCat('main_frames');
  const floorBeamsKg = sumCat('floor_beams');
  const secondaryKg = sumCat('secondary');
  const connectionsKg = sumCat('connections');
  const totalSteelKg = round0(mainFramesKg + floorBeamsKg + secondaryKg + connectionsKg);
  const totalSteelTonnes = round2(totalSteelKg / 1000);
  const builtUpAreaSqm = round2(
    planAreaSqm * floorCount + (inputs.buildingType === 'peb' && hasDeckingLevels ? deckingAreaSqm : 0)
  );
  const steelIntensityKgPerSqm = round2(totalSteelKg / Math.max(1, planAreaSqm));

  // Transparent Painting Area Breakdown
  const secondaryPaintSqm = (inputs.includeSecondaryInPaint ?? true) ? round1(secondaryKg * 0.032) : 0;
  const connPaintSqm = round1(connectionsKg * 0.025);
  const paintBreakdown: PaintBreakdownItem[] = [
    {
      memberGroup: 'Main Columns (outer & inner perimeter)',
      areaSqm: mainColsPaintSqm,
      formulaNote: `${frameCount * 2} cols × ${round2(colPerimeterM)}m perim × ${totalBuildingHeightM}m`,
    },
    ...(mainRafsPaintSqm > 0
      ? [
          {
            memberGroup: 'Main Rafters (R1 / R2 / Center Rafter)',
            areaSqm: mainRafsPaintSqm,
            formulaNote: `${frameCount * rafSegmentsPerFrame} rafters × ${round2(rafPerimeterM)}m perim × ${rafterSlopeLengthM}m`,
          },
        ]
      : []),
    ...(intColsPaintSqm + wcPaintSqm > 0
      ? [
          {
            memberGroup: 'Interior & Gable Wind Columns',
            areaSqm: round1(intColsPaintSqm + wcPaintSqm),
            formulaNote: `${frameCount * interiorColumnLines} int cols + ${wcTotalCount} wind cols`,
          },
        ]
      : []),
    ...(floorBeamsPaintSqm > 0
      ? [
          {
            memberGroup: 'Floor Beams, Joists & Staircases',
            areaSqm: round1(floorBeamsPaintSqm),
            formulaNote: `${deckingLevels} floor levels${stairsEnabled ? ` + ${stairConfigs.length} staircase(s)` : ''}`,
          },
        ]
      : []),
    ...(secondaryPaintSqm > 0
      ? [
          {
            memberGroup: 'Purlins, Girts, Tie Beams & Bracing',
            areaSqm: secondaryPaintSqm,
            formulaNote: `${round0(secondaryKg)} kg × 0.032 m²/kg`,
          },
        ]
      : []),
    {
      memberGroup: 'Connection Plates, Base Plates & Stiffeners',
      areaSqm: connPaintSqm,
      formulaNote: `${round0(connectionsKg)} kg × 0.025 m²/kg`,
    },
  ];
  const computedPaintAreaSqm = round1(mainSteelSurfaceSqm + secondaryPaintSqm + connPaintSqm);
  const paintSurfaceAreaSqm =
    inputs.paintAreaMode === 'manual' && (inputs.manualPaintAreaSqm ?? 0) > 0
      ? round1(inputs.manualPaintAreaSqm!)
      : computedPaintAreaSqm;

  const categorySummaries: CategorySummary[] = [
    {
      label: isEotCrane
        ? 'Main frames, columns, rafters & EOT crane girders'
        : 'Main frames (built-up plates / columns / rafters)',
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
      label: 'Purlins, girts, eave struts, monitor, canopy & X-bracing',
      weightKg: round0(secondaryKg),
      tonnes: round2(secondaryKg / 1000),
      kgPerSqm: round2(secondaryKg / planAreaSqm),
    },
    {
      label: 'Base plates, end plates, stiffeners, cleats & flange braces',
      weightKg: round0(connectionsKg),
      tonnes: round2(connectionsKg / 1000),
      kgPerSqm: round2(connectionsKg / planAreaSqm),
    }
  );

  // 5. BOLTS (Exact Joint-by-Joint + Anchor + Wind Col Anchor + Cleat + Lap + Flange Brace)
  const anchorBoltDia = inputs.anchorBoltDiaMm ?? 20;
  const anchorBoltLen = inputs.anchorBoltLengthMm ?? 600;
  const mainColAnchorQty = totalColumns * inputs.anchorBoltsPerColumn;
  const wcAnchorQty = wcTotalCount * wcBoltsPerCol;
  const anchorBoltQty = mainColAnchorQty + wcAnchorQty;

  const purlinLapBolts = purlinLapJoints * 4; // 4 M12 lap bolts per purlin sleeve
  const cleatBolts = (purlinCleatQty + girtCleatQty) * (inputs.purlinCleatBoltsEach ?? 2);
  const secondaryBoltQty = cleatBolts + purlinLapBolts + fbBoltsQty;

  const cp1BoltsTotal = hasPitchedRoof ? kneeJointCount * colToRaf1.boltCount : 0;
  const sp1BoltsTotal = hasPitchedRoof ? sp1JointsTotal * raf1ToRaf2.boltCount : 0;
  const sp2BoltsTotal = hasPitchedRoof ? sp2JointsTotal * raf2ToCenter.boltCount : 0;
  const hsBoltQty =
    cp1BoltsTotal +
    sp1BoltsTotal +
    sp2BoltsTotal +
    (floorBeamsKg > 0 ? Math.round(floorBeamsKg / 85) : 0) +
    resolvedBracings.length * 16;

  const boltItems: BoltLineItem[] = [
    {
      item: `Anchor bolts (${inputs.anchorBoltsPerColumn}/main col${wcTotalCount > 0 ? ` + ${wcBoltsPerCol}/wind col` : ''} · 2 nuts + washer)`,
      specification: `M${anchorBoltDia}×${anchorBoltLen} mm${wcTotalCount > 0 ? ` & WC M${wcBoltDia}` : ''} F1554 Gr36`,
      quantity: anchorBoltQty,
      unitRate: inputs.rates.anchorBoltEach,
      amount: round0(anchorBoltQty * inputs.rates.anchorBoltEach),
    },
    {
      item: 'Cleat, purlin-lap & flange-brace bolts (nut + washer)',
      specification: `M12×40 & M16 gr ${boltGrade} (${cleatBolts} cleat + ${purlinLapBolts} lap + ${fbBoltsQty} FB)`,
      quantity: secondaryBoltQty,
      unitRate: inputs.rates.secondaryBoltEach,
      amount: round0(secondaryBoltQty * inputs.rates.secondaryBoltEach),
    },
    {
      item: 'HSFG Connection bolts (Col-R1, R1-R2, R2-Center/Ridge, Bracing)',
      specification: `M${colToRaf1.boltDiaMm}/M${raf1ToRaf2.boltDiaMm}/M${raf2ToCenter.boltDiaMm} Gr ${boltGrade} (${cp1BoltsTotal}+${sp1BoltsTotal}+${sp2BoltsTotal})`,
      quantity: hsBoltQty,
      unitRate: inputs.rates.hsBoltEach,
      amount: round0(hsBoltQty * inputs.rates.hsBoltEach),
    },
  ];

  // 6. ROOF, WALL CLADDING, DADO WALL, SHUTTERS, CANOPIES, MONITOR & GUTTERS
  const mainRoofArea = round2((rafterSlopeLengthM * rafSegmentsPerFrame + (isLeanTo ? leanToRafterLenM : 0)) * length);
  const roofAreaSqm = inputs.includeRoofCladding ? round2(mainRoofArea + monRoofAreaSqm) : 0;

  const gableTriangleArea = isMultiGable
    ? gableCount * 0.5 * (width / gableCount) * riseM
    : isMono
    ? 0.5 * width * riseM
    : 0.5 * width * riseM;
  const rightSideWallH = isMono ? ridgeHeightM : isLeanTo ? leanToEaveH : totalBuildingHeightM;
  const leanToGableArea = isLeanTo ? 2 * (leanToW * leanToEaveH + 0.5 * leanToW * leanToRiseM) : 0;

  const grossWallAreaSqm = round2(
    length * totalBuildingHeightM +
      length * rightSideWallH +
      2 * (width * totalBuildingHeightM + gableTriangleArea) +
      leanToGableArea
  );
  const shutterAreaSqm = round2(inputs.shutters.reduce((acc, s) => acc + s.widthM * s.heightM, 0));

  const dadoH = inputs.includeDadoWall ? Math.min(totalBuildingHeightM - 0.3, Math.max(0.5, inputs.dadoWallHeightM)) : 0;
  let dadoWallAreaSqm = 0;
  let shutterDadoOverlapArea = 0;
  if (inputs.includeDadoWall && dadoH > 0) {
    const dadoPerimeter =
      inputs.dadoWallSides === 'all_walls' ? 2 * length + 2 * effectiveTotalWidthM : 2 * length;
    const grossDado = dadoPerimeter * dadoH;
    shutterDadoOverlapArea = inputs.shutters.reduce((acc, s) => {
      const applies =
        inputs.dadoWallSides === 'all_walls' || s.wall === 'left' || s.wall === 'right';
      if (!applies) return acc;
      const sill = Math.max(0, s.sillHeightM ?? 0);
      const top = sill + s.heightM;
      const overlapH = Math.max(0, Math.min(top, dadoH) - sill);
      return acc + s.widthM * overlapH;
    }, 0);
    dadoWallAreaSqm = round2(Math.max(0, grossDado - shutterDadoOverlapArea));
  }

  const netWallAreaSqm = inputs.includeWallCladding
    ? round2(Math.max(0, grossWallAreaSqm - dadoWallAreaSqm - shutterAreaSqm))
    : 0;

  const flashingLengthM =
    (inputs.includeRoofCladding
      ? length * gableCount + rafterSlopeLengthM * rafSegmentsPerFrame * 2 + length * 2 + (monEnabled ? monL * 3 : 0)
      : 0) +
    (inputs.includeWallCladding ? Math.max(0, totalBuildingHeightM - dadoH) * 4 : 0) +
    inputs.shutters.reduce((a, s) => a + s.heightM * 2 + s.widthM, 0) +
    inputs.shutters
      .filter((s) => s.hasCanopy)
      .reduce((a, s) => a + (s.widthM + 0.6) + (s.canopyProjectionM ?? 1.2) * 2, 0);

  const gutterSidesCount = (inputs.gutterLeft ? 1 : 0) + (inputs.gutterRight ? 1 : 0) + (isMultiGable ? gableCount - 1 : 0);
  const gutterTotalLengthM = inputs.includeRoofCladding && hasPitchedRoof ? round2(gutterSidesCount * length) : 0;
  const pipeSpacing = Math.max(6, inputs.downPipeSpacingM || 14);
  const pipesPerActiveSide = gutterTotalLengthM > 0 ? Math.ceil(length / pipeSpacing) + 1 : 0;
  const downPipeCount = gutterSidesCount * pipesPerActiveSide;
  const downPipeLengthM = round1(downPipeCount * totalBuildingHeightM);

  // 7. FOUNDATIONS (Main Columns + Optional Wind Column Footings)
  const mainFootingCount = totalColumns;
  const wcFootingCount = wcEnabled && (inputs.includeWindColFootings ?? true) ? wcTotalCount : 0;
  const footingCount = mainFootingCount + wcFootingCount;
  const sbc = Math.max(80, inputs.soilBearingCapacityKpa);
  const footingSizeM =
    inputs.buildingType === 'multistorey' || isEotCrane
      ? Math.max(2.0, 2.4 * (150 / sbc))
      : Math.max(1.6, 1.8 * (150 / sbc));
  const wcFootingSizeM = Math.max(1.1, round2(footingSizeM * 0.65));
  const footingDepthM = inputs.buildingType === 'multistorey' ? 2.1 : 1.65;
  const wcFootingDepthM = 1.35;
  const excVolEach = round2((footingSizeM + 0.6) * (footingSizeM + 0.6) * footingDepthM);
  const wcExcEach = round2((wcFootingSizeM + 0.5) * (wcFootingSizeM + 0.5) * wcFootingDepthM);
  const excTotalCum = inputs.includeFoundations
    ? round2(mainFootingCount * excVolEach + wcFootingCount * wcExcEach)
    : 0;
  const pccTotalCum = inputs.includeFoundations
    ? round2(
        mainFootingCount * (footingSizeM + 0.2) * (footingSizeM + 0.2) * 0.1 +
          wcFootingCount * (wcFootingSizeM + 0.2) * (wcFootingSizeM + 0.2) * 0.1
      )
    : 0;
  const rccTotalCum = inputs.includeFoundations
    ? round2(
        mainFootingCount * (footingSizeM * footingSizeM * 0.4 + 0.5 * 0.65 * (footingDepthM - 0.4)) +
          wcFootingCount * (wcFootingSizeM * wcFootingSizeM * 0.3 + 0.35 * 0.45 * (wcFootingDepthM - 0.3))
      )
    : 0;
  const rebarTotalKg = inputs.includeFoundations ? round2(rccTotalCum * 58) : 0;
  const formworkTotalSqm = inputs.includeFoundations
    ? round2(
        mainFootingCount * (4 * footingSizeM * 0.4 + 2 * (0.5 + 0.65) * (footingDepthM - 0.4)) +
          wcFootingCount * (4 * wcFootingSizeM * 0.3 + 2 * (0.35 + 0.45) * (wcFootingDepthM - 0.3))
      )
    : 0;
  const backfillCum = inputs.includeFoundations ? round2(Math.max(0, excTotalCum - pccTotalCum - rccTotalCum)) : 0;
  const groutKg = inputs.includeFoundations ? round2(footingCount * 0.55 * 0.28 * 0.04 * 2200 * 1.85) : 0;

  // 8. COST ESTIMATE LINES (With 5% Minimum Wastage & Full Weight Rollup)
  const costLines: CostEstimateLine[] = [];
  let sl = 1;
  const effWastageMain = Math.max(5, inputs.wastageMainPct || 5);
  const effWastageSec = Math.max(5, inputs.wastageSecondaryPct || 5);

  const nonCraneMainKg = Math.max(0, mainFramesKg - craneGirderKg);
  const mainFrameBilledKg = round2(nonCraneMainKg * (1 + effWastageMain / 100));
  const billedCraneKg = craneGirderKg > 0 ? round2(craneGirderKg * (1 + effWastageMain / 100)) : 0;
  const billedFloorKg = floorBeamsKg > 0 ? round2(floorBeamsKg * (1 + effWastageMain / 100)) : 0;
  const purlinGirtKg = round2(
    bomItems
      .filter((b) => b.category === 'secondary' && b.mark !== 'RBR' && b.mark !== 'WBR' && b.mark !== 'SAG-RF' && b.mark !== 'SAG-WL')
      .reduce((a, b) => a + b.totalKg, 0) *
      (1 + effWastageSec / 100)
  );
  const bracingKg = round2(
    (bomItems
      .filter((b) => b.mark === 'RBR' || b.mark === 'WBR' || b.mark === 'SAG-RF' || b.mark === 'SAG-WL')
      .reduce((a, b) => a + b.totalKg, 0) +
      (includeSagRods ? 0 : length * 4.5 * 0.888)) *
      (1 + effWastageSec / 100)
  );
  const connectionsBilledKg = round2(connectionsKg * (1 + effWastageMain / 100));

  const grossBilledSteelKg = round0(
    mainFrameBilledKg + billedCraneKg + billedFloorKg + purlinGirtKg + bracingKg + connectionsBilledKg
  );
  const grossBilledSteelTonnes = round2(grossBilledSteelKg / 1000);
  const wastageSteelKg = Math.max(0, round0(grossBilledSteelKg - totalSteelKg));

  if (mainFrameBilledKg > 0) {
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `Built-up tapered frames (${rafterChain.sequenceLabel}) — supply, fabrication & erection`,
      unit: 'kg',
      quantity: mainFrameBilledKg,
      rate: inputs.rates.mainFramePerKg,
      amount: round0(mainFrameBilledKg * inputs.rates.mainFramePerKg),
      basis: `BOM ${round0(nonCraneMainKg)} kg + ${effWastageMain}% min wastage`,
    });
  }

  if (craneGirderKg > 0) {
    const craneRate = inputs.rates.craneGirderPerKg ?? 108;
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `EOT crane runway girders & column corbel brackets (${inputs.craneCapacityTon || 10}T crane)`,
      unit: 'kg',
      quantity: billedCraneKg,
      rate: craneRate,
      amount: round0(billedCraneKg * craneRate),
      basis: `Crane girders + brackets + ${effWastageMain}% wastage`,
    });
  }

  if (floorBeamsKg > 0) {
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'Multi-storey / mezzanine primary & secondary floor beams — supply, fabrication & erection',
      unit: 'kg',
      quantity: billedFloorKg,
      rate: inputs.rates.msFloorBeamPerKg,
      amount: round0(billedFloorKg * inputs.rates.msFloorBeamPerKg),
      basis: `${deckingLevels} elevated floor level(s) + ${effWastageMain}% wastage`,
    });
  }

  if (purlinGirtKg > 0) {
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description:
        `Cold-formed purlins (${inputs.purlinProfile}${includePurlinLapping ? ` + ${inputs.purlinLapLengthMm ?? 600}mm lap` : ''}), girts, eave struts, opening frames` +
        (monEnabled ? ', roof monitor framing' : '') +
        (shutterCanopyCount > 0 ? ', canopy brackets' : '') +
        ' — supply + erection',
      unit: 'kg',
      quantity: purlinGirtKg,
      rate: inputs.rates.secondaryPerKg,
      amount: round0(purlinGirtKg * inputs.rates.secondaryPerKg),
      basis: `BOM + ${effWastageSec}% laps / wastage`,
    });
  }

  if (bracingKg > 0) {
    costLines.push({
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `X-Bracing (${resolvedBracings.length} braced bays) and Ø${sagRodDia} sag rods (${sagRowsPerBay} rows/bay) with turnbuckles`,
      unit: 'kg',
      quantity: round2(bracingKg),
      rate: inputs.rates.bracingPerKg,
      amount: round0(bracingKg * inputs.rates.bracingPerKg),
      basis: `BOM + ${effWastageSec}% wastage`,
    });
  }

  costLines.push(
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `Connection plates (CP-1, SP-1, SP-2), base plates (${inputs.basePlateThkMm}mm), web stiffeners, cleats & flange braces (${fbProfileKey})`,
      unit: 'kg',
      quantity: connectionsBilledKg,
      rate: inputs.rates.connectionsPerKg,
      amount: round0(connectionsBilledKg * inputs.rates.connectionsPerKg),
      basis: `BOM ${round0(connectionsKg)} kg + ${effWastageMain}% wastage`,
    },
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `High-strength bolts Gr ${boltGrade} (Col-R1, R1-R2, R2-Center/Ridge, Bracing)`,
      unit: 'nos',
      quantity: hsBoltQty,
      rate: inputs.rates.hsBoltEach,
      amount: round0(hsBoltQty * inputs.rates.hsBoltEach),
      basis: `M${colToRaf1.boltDiaMm}/M${raf1ToRaf2.boltDiaMm}/M${raf2ToCenter.boltDiaMm} A325/8.8`,
    },
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: 'Cleat, purlin-lap & flange-brace bolts (nut + washer)',
      unit: 'nos',
      quantity: secondaryBoltQty,
      rate: inputs.rates.secondaryBoltEach,
      amount: round0(secondaryBoltQty * inputs.rates.secondaryBoltEach),
      basis: 'M12 / M16 bolts',
    },
    {
      sl: sl++,
      section: 'STRUCTURAL STEEL',
      description: `Anchor bolts M${anchorBoltDia}×${anchorBoltLen} with 2 nuts + washer (${inputs.anchorBoltsPerColumn} nos/col)`,
      unit: 'nos',
      quantity: anchorBoltQty,
      rate: inputs.rates.anchorBoltEach,
      amount: round0(anchorBoltQty * inputs.rates.anchorBoltEach),
      basis: `${totalColumns} columns × ${inputs.anchorBoltsPerColumn} bolts`,
    }
  );

  // Resolved Turbo Fan Positions (Auto Grid or Custom Per-Fan Positions)
  const tvCount = hasPitchedRoof ? Math.max(0, Math.round(inputs.turboVentCount)) : 0;
  const resolvedTurboVents: TurboVentPositionItem[] = (() => {
    if (tvCount === 0) return [];
    if (inputs.turboVentPositionMode === 'custom' && (inputs.turboVentCustomPositions?.length ?? 0) > 0) {
      return inputs.turboVentCustomPositions!.slice(0, Math.max(1, tvCount));
    }
    const placement = inputs.turboVentPlacement ?? 'ridge';
    const bStart = Math.max(1, Math.min(bayCount, inputs.turboVentStartBay ?? 1));
    const bEnd = Math.max(bStart, Math.min(bayCount, inputs.turboVentEndBay ?? bayCount));
    const spanBays = Math.max(1, bEnd - bStart + 1);
    return Array.from({ length: tvCount }, (_, idx) => {
      const frac = (idx + 0.5) / tvCount;
      const bayFloat = bStart + frac * spanBays;
      const bayIdx = Math.min(bEnd, Math.max(bStart, Math.floor(bayFloat)));
      const bayOffsetPct = Math.round(Math.min(85, Math.max(15, (bayFloat - Math.floor(bayFloat)) * 100 || 50)));
      const side: TurboVentPositionItem['placement'] =
        placement === 'both_slopes' ? (idx % 2 === 0 ? 'left_slope' : 'right_slope') : placement;
      return {
        id: `tv-auto-${idx + 1}`,
        bayIndex: bayIdx,
        placement: side,
        bayOffsetPct,
        slopeOffsetPct: side === 'ridge' ? 100 : 55,
      };
    });
  })();

  // FABRICATION CHARGES, LABOUR & CUSTOM ACCESSORIES
  if (inputs.includeFabricationCharges) {
    const isLump = inputs.fabricationChargeMode === 'lumpsum';
    const fabQty = isLump ? 1 : grossBilledSteelKg;
    const fabRate = isLump ? (inputs.fabricationLumpsum ?? 0) : (inputs.fabricationRatePerKg ?? 18);
    costLines.push({
      sl: sl++,
      section: 'FABRICATION, LABOUR & ACCESSORIES',
      description: isLump
        ? 'Steel fabrication, welding, shot-blasting & erection labour (Lumpsum)'
        : 'Steel fabrication, SAW welding & erection charges (per kg)',
      unit: isLump ? 'LS' : 'kg',
      quantity: fabQty,
      rate: fabRate,
      amount: round0(fabQty * fabRate),
      basis: isLump ? 'Lumpsum fabrication & labour package' : `${grossBilledSteelKg.toLocaleString('en-IN')} kg gross steel`,
    });
  }

  for (const ci of inputs.customCostItems ?? []) {
    if (!ci.description.trim()) continue;
    costLines.push({
      sl: sl++,
      section: 'FABRICATION, LABOUR & ACCESSORIES',
      description: ci.description,
      unit: ci.unit || 'nos',
      quantity: Math.max(0, ci.quantity || 0),
      rate: Math.max(0, ci.rate || 0),
      amount: round0(Math.max(0, ci.quantity || 0) * Math.max(0, ci.rate || 0)),
      basis: ci.basis || 'Custom labour / accessory item',
    });
  }

  // PAINT (Supports Universal Paint & Custom Specs + Editable Surface Area)
  const paintInfo = PAINT_SYSTEMS[inputs.paintSystem] ?? PAINT_SYSTEMS.universal;
  const paintDesc =
    inputs.paintSystem === 'universal'
      ? `Universal Paint: ${inputs.customPaintName || 'Universal Anti-Corrosive Primer + Topcoat'} (${inputs.paintCoats || 2} coats, ${inputs.paintDftMicrons || 100}µm DFT)`
      : `Surface preparation (SA 2.5 / wire brush) & ${paintInfo.label} (${inputs.paintDftMicrons || paintInfo.defaultDft}µm DFT)`;
  costLines.push({
    sl: sl++,
    section: 'SURFACE PAINTING & COATING',
    description: paintDesc,
    unit: 'm²',
    quantity: paintSurfaceAreaSqm,
    rate: inputs.rates.paintPerSqm,
    amount: round0(paintSurfaceAreaSqm * inputs.rates.paintPerSqm),
    basis:
      inputs.paintAreaMode === 'manual'
        ? `Manual edited paint surface area (${inputs.steelColor})`
        : `Calculated steel surface area (${inputs.steelColor})`,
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

  // ROOF, WALL SHEETING, SHUTTERS, CANOPIES, MONITOR & GUTTERS
  if (roofAreaSqm > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Roof sheeting — ${inputs.sheetSpec} incl. EPDM fasteners${monEnabled ? ' & monitor roof' : ''}`,
      unit: 'm²',
      quantity: roofAreaSqm,
      rate: inputs.rates.roofSheetPerSqm,
      amount: round0(roofAreaSqm * inputs.rates.roofSheetPerSqm),
      basis: `${effectiveTotalWidthM} × ${slopeFactor} × ${length}${monEnabled ? ` + ${monRoofAreaSqm}m² monitor` : ''}`,
    });
  }
  if (monEnabled && monLouverAreaSqm > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Roof monitor louvers & bird-mesh side cladding (${monW}m W × ${monH}m H × ${monL}m L)`,
      unit: 'm²',
      quantity: monLouverAreaSqm,
      rate: inputs.rates.wallSheetPerSqm * 1.15,
      amount: round0(monLouverAreaSqm * inputs.rates.wallSheetPerSqm * 1.15),
      basis: `2 sides × ${monH}m × ${monL}m`,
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
  const slidingDoorArea = round2(
    inputs.shutters.filter((s) => s.type === 'sliding_door').reduce((a, s) => a + s.widthM * s.heightM, 0)
  );
  const windowArea = round2(
    inputs.shutters
      .filter((s) => s.type === 'window_sliding' || s.type === 'window_fixed')
      .reduce((a, s) => a + s.widthM * s.heightM, 0)
  );
  const louverArea = round2(
    inputs.shutters.filter((s) => s.type === 'louver_vent').reduce((a, s) => a + s.widthM * s.heightM, 0)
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
  if (slidingDoorArea > 0) {
    const count = inputs.shutters.filter((s) => s.type === 'sliding_door').length;
    const rate = inputs.rates.slidingDoorPerSqm ?? 4200;
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Heavy industrial double-leaf sliding doors (${count} nos) incl. top track`,
      unit: 'm²',
      quantity: slidingDoorArea,
      rate,
      amount: round0(slidingDoorArea * rate),
      basis: `${count} sliding doors`,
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
      basis: inputs.shutters
        .filter((s) => s.type === 'personnel_door')
        .map((s) => `${s.label}:${s.widthM}×${s.heightM}m`)
        .join(', '),
    });
  }
  if (windowArea > 0) {
    const count = inputs.shutters.filter((s) => s.type === 'window_sliding' || s.type === 'window_fixed').length;
    const rate = inputs.rates.windowPerSqm ?? 3200;
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Industrial glazed / sliding windows (${count} nos) incl. aluminum frame & glass`,
      unit: 'm²',
      quantity: windowArea,
      rate,
      amount: round0(windowArea * rate),
      basis: inputs.shutters
        .filter((s) => s.type === 'window_sliding' || s.type === 'window_fixed')
        .map((s) => `${s.label}:${s.widthM}×${s.heightM}m`)
        .join(', '),
    });
  }
  if (louverArea > 0) {
    const count = inputs.shutters.filter((s) => s.type === 'louver_vent').length;
    const rate = inputs.rates.louverPerSqm ?? 2400;
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Wall intake / exhaust louver panels (${count} nos) with bird screen`,
      unit: 'm²',
      quantity: louverArea,
      rate,
      amount: round0(louverArea * rate),
      basis: `${count} wall louvers`,
    });
  }

  if (shutterCanopyAreaSqm > 0) {
    const canopyRate = inputs.rates.shutterCanopyPerSqm ?? 1850;
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Rolling shutter rain canopy sheeting & side fascia (${shutterCanopyCount} canopies)`,
      unit: 'm²',
      quantity: shutterCanopyAreaSqm,
      rate: canopyRate,
      amount: round0(shutterCanopyAreaSqm * canopyRate),
      basis: `${shutterCanopyCount} overhang canopies (sheet + trims)`,
    });
  }

  if (flashingLengthM > 0) {
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: 'Flashings & trims — ridge cap, gable, corner, eave & shutter/canopy trims',
      unit: 'm',
      quantity: round2(flashingLengthM),
      rate: inputs.rates.flashingPerM,
      amount: round0(flashingLengthM * inputs.rates.flashingPerM),
      basis: 'ridge + gables + corners + eaves + canopies',
    });
  }

  if (gutterTotalLengthM > 0) {
    const sideLabel =
      inputs.gutterLeft && inputs.gutterRight
        ? isMultiGable
          ? 'Left, Right & Valley gutters'
          : 'Left & Right eaves'
        : inputs.gutterLeft
        ? 'Left eave (Grid A) only'
        : 'Right eave only';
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

  if (inputs.includeRoofCladding && (inputs.includeSkylights ?? true) && inputs.skylightCount > 0) {
    const skyAlign = inputs.skylightAlignment ?? 'staggered';
    const skySide = inputs.skylightSide ?? 'both_slopes';
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Polycarbonate UV-stabilised skylight roof sheets (${inputs.skylightWidthM ?? 1.1}×${inputs.skylightLengthM ?? 2.4}m, ${skyAlign.replace('_', ' ')})`,
      unit: 'nos',
      quantity: inputs.skylightCount,
      rate: inputs.rates.skylightEach,
      amount: round0(inputs.skylightCount * inputs.rates.skylightEach),
      basis: `${skySide.replace('_', ' ')} daylighting panels`,
    });
  }
  if (tvCount > 0) {
    const tvDia = inputs.turboVentDiaInch ?? 24;
    const tvLoc = inputs.turboVentPlacement ?? 'ridge';
    const tvLocLabel =
      tvLoc === 'ridge'
        ? 'Ridge line'
        : tvLoc === 'both_slopes'
        ? 'Both roof slopes'
        : tvLoc === 'left_slope'
        ? 'Left roof slope'
        : 'Right roof slope';
    costLines.push({
      sl: sl++,
      section: 'ROOF, WALL SHEETING & SHUTTERS',
      description: `Roof turbo ventilators (SS-304 ${tvDia}" throat — ${tvLocLabel}) incl. FRP base plate`,
      unit: 'nos',
      quantity: tvCount,
      rate: inputs.rates.turboVentEach,
      amount: round0(tvCount * inputs.rates.turboVentEach),
      basis:
        inputs.turboVentPositionMode === 'custom'
          ? `Custom bays (${resolvedTurboVents.map((t) => `B${t.bayIndex}`).join(', ')})`
          : `Bays ${inputs.turboVentStartBay ?? 1}..${inputs.turboVentEndBay ?? bayCount} (${tvLocLabel})`,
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
  const fabricationSubtotal = sumSection('FABRICATION, LABOUR & ACCESSORIES');
  const paintSubtotal = sumSection('SURFACE PAINTING & COATING');
  const deckingSubtotal = sumSection('DECKING & FLOOR SLAB');
  const claddingSubtotal = sumSection('ROOF, WALL SHEETING & SHUTTERS');
  const foundationSubtotal = sumSection('MASONRY DADO WALL & FOUNDATIONS');

  const subtotal =
    steelSubtotal + fabricationSubtotal + paintSubtotal + deckingSubtotal + claddingSubtotal + foundationSubtotal;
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
    effectiveTotalWidthM,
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
    shutterCanopyCount,
    shutterCanopyAreaSqm,
    netWallAreaSqm,
    gutterTotalLengthM,
    downPipeCount,
    downPipeLengthM,
    deckingAreaSqm,
    deckingSheetCount,
    deckingWeightKg,
    shearStudCount,
    slabConcreteCum,
    craneGirderKg,
    rafterChain,
    flangeBracing,
    roofMonitor,
    staircaseSummary,
    windColumnSummary,
    paintBreakdown,
    resolvedBracings,
    resolvedTurboVents,
    wallBracingTierCount,
    categorySummaries,
    totalSteelKg,
    totalSteelTonnes,
    wastageSteelKg,
    grossBilledSteelKg,
    grossBilledSteelTonnes,
    steelIntensityKgPerSqm,
    bomItems,
    boltItems,
    costLines,
    steelSubtotal,
    fabricationSubtotal,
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
