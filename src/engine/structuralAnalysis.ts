import type {
  BracingSection,
  DesignCheckSummary,
  EstimationResult,
  MemberCheckResult,
  ProjectInputs,
  WindLoadSummary,
} from '../types/peb';
import {
  BRACING_SECTIONS,
  EAVE_STRUT_PROFILES,
  FLANGE_BRACE_PROFILES,
  PURLIN_PROFILES,
  TIE_BEAM_SECTIONS,
  WIND_COLUMN_SECTIONS,
} from './presets';
import { isCurveRoofFrame, isMonoSlopeFrame } from './pebCalculator';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundRatio(r: number): number {
  return Math.round(clamp(r, 0.05, 3.5) * 1000) / 1000;
}

/** IS 875 Part 3 Terrain & Height Factor k2 interpolation */
function getIs875K2(heightM: number, category: 1 | 2 | 3 | 4): number {
  const h = clamp(heightM, 6, 30);
  const pts: Array<[number, [number, number, number, number]]> = [
    [10, [1.05, 1.0, 0.91, 0.8]],
    [15, [1.09, 1.05, 0.97, 0.8]],
    [20, [1.12, 1.07, 1.01, 0.88]],
    [30, [1.15, 1.12, 1.06, 0.97]],
  ];
  const idx = category - 1;
  if (h <= 10) return pts[0][1][idx];
  for (let i = 0; i < pts.length - 1; i++) {
    const [h0, k0] = pts[i];
    const [h1, k1] = pts[i + 1];
    if (h >= h0 && h <= h1) {
      const t = (h - h0) / (h1 - h0);
      return Number((k0[idx] + t * (k1[idx] - k0[idx])).toFixed(3));
    }
  }
  return pts[pts.length - 1][1][idx];
}

/** Plastic section modulus Zp (cm^3) and inertia Ix (cm^4) for built-up tapered / uniform I-section */
function calcBuiltUpSectionProps(
  depthMm: number,
  flangeWidthMm: number,
  flangeThickMm: number,
  webThickMm: number,
): { areaCm2: number; ixCm4: number; zpCm3: number; ryCm: number } {
  const hw = Math.max(80, depthMm - 2 * flangeThickMm);
  const af = (flangeWidthMm * flangeThickMm) / 100; // cm^2 per flange
  const aw = (hw * webThickMm) / 100; // cm^2 web
  const areaCm2 = 2 * af + aw;

  const yFlange = (hw + flangeThickMm) / 20; // cm
  const ixFlanges = 2 * (af * yFlange * yFlange + ((flangeWidthMm * Math.pow(flangeThickMm, 3)) / 12) / 10000);
  const ixWeb = ((webThickMm * Math.pow(hw, 3)) / 12) / 10000;
  const ixCm4 = ixFlanges + ixWeb;

  const zpCm3 = 2 * af * yFlange + ((webThickMm * hw * hw) / 4) / 1000;
  const iyFlanges = 2 * ((flangeThickMm * Math.pow(flangeWidthMm, 3)) / 12) / 10000;
  const ryCm = Math.sqrt(Math.max(1, iyFlanges) / Math.max(1, areaCm2));

  return { areaCm2, ixCm4, zpCm3, ryCm };
}

/** Approximate Zp (cm^3) and Ix (cm^4) for cold-formed Z/C purlins & girts from profile key */
function calcColdFormedProps(profileKey: string): { zpCm3: number; ixCm4: number; areaCm2: number } {
  const nums = profileKey.match(/\d+(?:\.\d+)?/g)?.map(Number) || [200, 60, 20, 2];
  const d = nums[0] || 200;
  const bf = nums[1] || 60;
  const lip = nums[2] || 20;
  const t = nums[3] || 2.0;
  const areaCm2 = ((d + 2 * bf + 2 * lip) * t) / 100;
  const yF = (d - t) / 20;
  const zpCm3 = 2 * ((bf * t) / 100) * yF + (t * d * d) / 4000 + ((2 * lip * t) / 100) * (yF * 0.85);
  const ixCm4 = 2 * ((bf * t) / 100) * yF * yF + (t * Math.pow(d, 3)) / 120000;
  return { zpCm3: Math.max(12, zpCm3), ixCm4: Math.max(80, ixCm4), areaCm2: Math.max(3, areaCm2) };
}

/** Properties for standard hot-rolled wind column sections */
function calcWindColumnProps(sectionKey: string): { zpCm3: number; ixCm4: number; areaCm2: number } {
  const map: Record<string, { zpCm3: number; ixCm4: number; areaCm2: number }> = {
    'ISMB 200': { zpCm3: 253, ixCm4: 2235, areaCm2: 32.3 },
    'ISMB 250': { zpCm3: 465, ixCm4: 5131, areaCm2: 47.5 },
    'ISMB 300': { zpCm3: 651, ixCm4: 8603, areaCm2: 58.7 },
    'ISMB 350': { zpCm3: 889, ixCm4: 13630, areaCm2: 66.7 },
    'UC 203X203X46': { zpCm3: 497, ixCm4: 4568, areaCm2: 58.7 },
    'BU 300X150X6/10': { zpCm3: 545, ixCm4: 7420, areaCm2: 46.8 },
    'BU 350X160X6/10': { zpCm3: 685, ixCm4: 10980, areaCm2: 52.2 },
  };
  return map[sectionKey] || { zpCm3: 465, ixCm4: 5131, areaCm2: 47.5 };
}

/** Properties for bracing sections */
function calcBracingProps(section: BracingSection): { areaCm2: number; Fy: number } {
  switch (section) {
    case 'ROD16':
      return { areaCm2: 1.57, Fy: 415 };
    case 'ROD20':
      return { areaCm2: 2.45, Fy: 415 };
    case 'CHS88':
      return { areaCm2: 8.62, Fy: 250 };
    case 'CHS114':
      return { areaCm2: 12.5, Fy: 250 };
    case 'ISA65':
      return { areaCm2: 7.44, Fy: 250 };
    default:
      return { areaCm2: 2.45, Fy: 415 };
  }
}

export function computeWindSummary(inputs: ProjectInputs, res: EstimationResult): WindLoadSummary {
  const vb = clamp(inputs.basicWindSpeedMs ?? 44, 25, 70);
  const cat = inputs.windTerrainCategory ?? 2;
  const k1 = clamp(inputs.windRiskCoeffK1 ?? 1.0, 0.7, 1.3);
  const k3 = clamp(inputs.windTopoFactorK3 ?? 1.0, 1.0, 1.36);
  const meanH = Math.max(6, (inputs.eaveHeight + res.ridgeHeightM) / 2);
  const k2 = getIs875K2(meanH, cat);
  const vz = vb * k1 * k2 * k3;
  const pz = (0.6 * vz * vz) / 1000;

  const cpi = clamp(inputs.windInternalCoeffCpi ?? 0.2, 0.0, 0.7);
  const netRoofUpliftKpa = pz * (0.85 + cpi);
  const windwardWallKpa = pz * (0.7 + cpi);
  const leewardWallKpa = pz * (0.35 + cpi);

  const ll = clamp(inputs.liveLoadRoofKpa ?? 0.75, 0.3, 3.0);
  const colLoad = clamp(inputs.collateralLoadKpa ?? 0.15, 0.0, 1.5);
  const roofDeadKpa = inputs.buildingType === 'decking' ? 2.8 : 0.16;
  const gravityTotalKpa = roofDeadKpa + colLoad + ll;

  const bay = Math.max(3, res.baySpacingM);
  const governingUpliftKnPerM = Math.max(0, (netRoofUpliftKpa - 0.9 * roofDeadKpa) * bay);
  const governingGravityKnPerM = 1.5 * (roofDeadKpa + colLoad + ll) * bay;

  return {
    basicWindSpeedMs: vb,
    terrainCategory: cat,
    k1,
    k2,
    k3,
    designWindSpeedMs: Number(vz.toFixed(2)),
    designWindPressureKpa: Number(pz.toFixed(3)),
    netRoofUpliftKpa: Number(netRoofUpliftKpa.toFixed(3)),
    windwardWallKpa: Number(windwardWallKpa.toFixed(3)),
    leewardWallKpa: Number(leewardWallKpa.toFixed(3)),
    gravityTotalKpa: Number(gravityTotalKpa.toFixed(3)),
    governingUpliftKnPerM: Number(governingUpliftKnPerM.toFixed(2)),
    governingGravityKnPerM: Number(governingGravityKnPerM.toFixed(2)),
  };
}

/**
 * Performs IS 875 Part 3 wind load calculation & IS 800:2007 / AISC 360 / MBMA
 * limit-state design check for all primary, secondary, bracing, and connection elements.
 */
export function runStructuralAnalysis(
  inputs: ProjectInputs,
  res: EstimationResult,
  skipOptimizeSearch = false,
): DesignCheckSummary {
  const wind = computeWindSummary(inputs, res);
  const isSteelYield345 =
    inputs.designCode.includes('IS800') || inputs.designCode.includes('AISC') || inputs.designCode.includes('MBMA');
  const fyPrimary = isSteelYield345 ? 345 : 355;
  const fySecondary = 345;
  const fyHotRolled = 250;
  const gammaM0 = inputs.designCode === 'AISC360' ? 1.11 : 1.1;

  const isDecking = inputs.buildingType === 'decking';
  const isMultiStorey = inputs.buildingType === 'multistorey';
  const isMono = isMonoSlopeFrame(inputs.frameType);
  const isCurve = isCurveRoofFrame(inputs.frameType);

  const bay = Math.max(3, res.baySpacingM);
  const clearSpan =
    inputs.frameType === 'multi_gable'
      ? inputs.width / Math.max(2, inputs.gableCount || 2)
      : inputs.width / Math.max(1, res.interiorColumnLines + 1);

  const eaveH = res.totalBuildingHeightM;
  const wRoofGrav = isDecking
    ? 1.5 * (3.2 + (inputs.deckingLiveLoadKpa || 4.0) + (inputs.collateralLoadKpa || 0.25)) * bay
    : wind.governingGravityKnPerM + (inputs.includeRoofMonitor ? 1.2 : 0);
  const wRoofUplift = 1.5 * wind.netRoofUpliftKpa * bay - 0.9 * 0.16 * bay;
  const wWallLat = 1.5 * wind.windwardWallKpa * bay;

  const portalCoeffMoment = res.interiorColumnLines > 0 ? 1 / 11.5 : 1 / 9.2;
  const rafterDesignMomentKnm = Math.max(
    wRoofGrav * clearSpan * clearSpan * portalCoeffMoment,
    Math.abs(wRoofUplift) * clearSpan * clearSpan * portalCoeffMoment * 0.85,
  );
  const slopeRecip = Math.max(0.25, 1 / Math.max(4, inputs.roofSlopeRatio || 10) + 0.28);
  const axialRafterKn = (wRoofGrav * clearSpan) / (2 * slopeRecip);

  const craneMomentExtraKnm = inputs.frameType === 'eot_crane' ? (inputs.craneCapacityTon || 5) * 4.5 : 0;
  const colLateralMomentKnm = (wWallLat * eaveH * eaveH) / 8;
  const colDesignMomentKnm = rafterDesignMomentKnm * 0.86 + colLateralMomentKnm * 0.65 + craneMomentExtraKnm;
  const colAxialKn =
    wRoofGrav * (clearSpan / 2) +
    (isMultiStorey || isDecking ? (inputs.floorCount || 1) * bay * clearSpan * 4.8 * 0.5 : 0);

  const checks: MemberCheckResult[] = [];
  let memberNo = 1;

  const pushCheck = (item: Omit<MemberCheckResult, 'memberNo' | 'status'>) => {
    const ratio = roundRatio(item.ratio);
    checks.push({
      ...item,
      memberNo: memberNo++,
      ratio,
      status: ratio <= 1.0 ? 'PASS' : 'FAIL',
    });
  };

  // 1. Main Outer Columns
  const colAvgDepth = (inputs.colWebDepthStartMm + inputs.colWebDepthEndMm) / 2;
  const colProps = calcBuiltUpSectionProps(
    colAvgDepth,
    inputs.colFlangeWidthMm,
    inputs.colFlangeThkMm,
    inputs.colWebThkMm,
  );
  const colTopProps = calcBuiltUpSectionProps(
    inputs.colWebDepthEndMm,
    inputs.colFlangeWidthMm,
    inputs.colFlangeThkMm,
    inputs.colWebThkMm,
  );
  const mdColKnm = (colTopProps.zpCm3 * fyPrimary) / (gammaM0 * 1000);
  const girtSpaceApprox = Math.max(1.2, eaveH / Math.max(2, inputs.girtLinesPerWall || 4));
  const leColMm = Math.min(eaveH * 1000, girtSpaceApprox * 1000 * 2.1);
  const lambdaCol = clamp(leColMm / (colProps.ryCm * 10 * 89), 0.2, 2.2);
  const phiCol = 0.5 * (1 + 0.49 * (lambdaCol - 0.2) + lambdaCol * lambdaCol);
  const chiCol = clamp(1 / (phiCol + Math.sqrt(Math.max(0.01, phiCol * phiCol - lambdaCol * lambdaCol))), 0.28, 1.0);
  const pdColKn = (colProps.areaCm2 * chiCol * fyPrimary) / (gammaM0 * 10);
  const colInteractionRatio = colAxialKn / Math.max(10, pdColKn) + colDesignMomentKnm / Math.max(10, mdColKnm);

  const colSectionName = `BU ${inputs.colWebDepthStartMm}-${inputs.colWebDepthEndMm}×${inputs.colFlangeWidthMm}×${inputs.colWebThkMm}/${inputs.colFlangeThkMm}`;
  const mainColReps = Math.min(res.frameCount, 6);
  for (let f = 1; f <= mainColReps; f++) {
    const isEndGable = f === 1 || f === res.frameCount;
    const fFactor = isEndGable ? 0.62 : 1.0;
    const r = colInteractionRatio * fFactor;
    pushCheck({
      id: `col-a-${f}`,
      groupKey: 'main_column',
      memberName: `Main Column Grid A / Frame ${f}`,
      section: colSectionName,
      ratio: r,
      governingCheck: 'Axial + Biaxial Bending',
      clause: 'IS 800 Cl. 9.3.1',
      loadCase: wind.netRoofUpliftKpa > wind.gravityTotalKpa * 0.7 ? 'LC2: 1.2(DL+LL+WL)' : 'LC1: 1.5(DL+LL)',
      appliedStressMpa: Math.round((r * fyPrimary) / gammaM0),
      capacityStressMpa: Math.round(fyPrimary / gammaM0),
      deflectionRatioText: `H/${Math.round(clamp(165 / Math.max(0.25, r), 65, 420))}`,
    });
  }

  // 2. Interior / Valley Columns
  if (res.interiorColumnLines > 0) {
    const intProps = calcBuiltUpSectionProps(
      Math.max(250, inputs.colWebDepthStartMm),
      Math.max(160, inputs.colFlangeWidthMm),
      inputs.colFlangeThkMm,
      inputs.colWebThkMm,
    );
    const intAxKn = wRoofGrav * clearSpan * 1.1 + (isDecking ? (inputs.floorCount || 1) * bay * clearSpan * 5.2 : 0);
    const leIntMm = eaveH * 1000;
    const lambdaInt = clamp(leIntMm / (intProps.ryCm * 10 * 89), 0.2, 2.2);
    const chiInt = clamp(1 / (0.65 + 0.55 * lambdaInt * lambdaInt), 0.3, 0.96);
    const pdIntKn = (intProps.areaCm2 * chiInt * fyPrimary) / (gammaM0 * 10);
    const intRatio = intAxKn / Math.max(10, pdIntKn);
    pushCheck({
      id: 'int-col-1',
      groupKey: 'interior_column',
      memberName:
        inputs.frameType === 'multi_gable'
          ? 'Valley Columns (Interior)'
          : `Interior Columns (${res.interiorColumnLines} Lines)`,
      section: `BU ${Math.max(250, inputs.colWebDepthStartMm)}×${Math.max(160, inputs.colFlangeWidthMm)}×${inputs.colWebThkMm}/${inputs.colFlangeThkMm}`,
      ratio: intRatio,
      governingCheck: 'Axial Compression Buckling',
      clause: 'IS 800 Cl. 7.1.2',
      loadCase: 'LC1: 1.5(DL+LL)',
      appliedStressMpa: Math.round((intRatio * fyPrimary) / gammaM0),
      capacityStressMpa: Math.round(fyPrimary / gammaM0),
    });
  }

  // 3. Wind Columns
  if (!isDecking && res.windColumnSummary.enabled && res.windColumnSummary.totalCount > 0) {
    const wcIsCustom = inputs.windColMode === 'custom';
    const wcKey = res.windColumnSummary.section || inputs.windColumnSection || 'ISMB 250';
    const wcProps = wcIsCustom
      ? calcBuiltUpSectionProps(
          inputs.windColCustomDepthMm ?? 250,
          inputs.windColCustomFlangeMm ?? 125,
          inputs.windColCustomFlangeThkMm ?? 10,
          inputs.windColCustomWebThkMm ?? 6,
        )
      : calcWindColumnProps(wcKey);
    const wcSpacing = Math.max(3, inputs.width / (res.windColumnSummary.perGableCount + 1));
    const wcH = (eaveH + res.ridgeHeightM) / 2;
    const wcMomentKnm = (1.5 * wind.windwardWallKpa * wcSpacing * wcH * wcH) / 8;
    const fyWc = wcIsCustom ? fyPrimary : fyHotRolled;
    const mdWcKnm = (wcProps.zpCm3 * fyWc) / (gammaM0 * 1000);
    const wcRatio = wcMomentKnm / Math.max(5, mdWcKnm);
    pushCheck({
      id: 'wind-col-gable',
      groupKey: 'wind_column',
      memberName: `Gable Wind Columns (${res.windColumnSummary.totalCount} Nos)`,
      section: wcKey,
      ratio: wcRatio,
      governingCheck: 'Gable Wind Flexure',
      clause: 'IS 800 Cl. 8.2.1',
      loadCase: 'LC4: 1.5 WL (End Wall)',
      appliedStressMpa: Math.round((wcRatio * fyWc) / gammaM0),
      capacityStressMpa: Math.round(fyWc / gammaM0),
      deflectionRatioText: `L/${Math.round(clamp(220 / Math.max(0.25, wcRatio), 90, 480))}`,
    });
  }

  // 4. Rafter R1 / R2 / R3 / Curve Rafter
  if (!isDecking || isMultiStorey) {
    const r1AvgD = (inputs.rafWebDepthStartMm + inputs.rafWebDepthEndMm) / 2;
    const r1Props = calcBuiltUpSectionProps(
      r1AvgD,
      inputs.rafFlangeWidthMm,
      inputs.rafFlangeThkMm,
      inputs.rafWebThkMm,
    );
    const r1MaxProps = calcBuiltUpSectionProps(
      inputs.rafWebDepthStartMm,
      inputs.rafFlangeWidthMm,
      inputs.rafFlangeThkMm,
      inputs.rafWebThkMm,
    );
    const ltbReduction = (inputs.flangeBraceRafterInterval ?? 2) <= 2 ? 0.92 : 0.78;
    const mdR1Knm = (r1MaxProps.zpCm3 * fyPrimary * ltbReduction) / (gammaM0 * 1000);
    const pdR1Kn = (r1Props.areaCm2 * fyPrimary * 0.78) / (gammaM0 * 10);
    const r1Ratio = axialRafterKn / Math.max(10, pdR1Kn) + rafterDesignMomentKnm / Math.max(10, mdR1Knm);
    const r1Sec = `BU ${inputs.rafWebDepthStartMm}-${inputs.rafWebDepthEndMm}×${inputs.rafFlangeWidthMm}×${inputs.rafWebThkMm}/${inputs.rafFlangeThkMm}`;

    for (let f = 1; f <= Math.min(res.frameCount, 4); f++) {
      const fFac = f === 1 ? 0.64 : 1.0;
      const rr = r1Ratio * fFac;
      pushCheck({
        id: `rafter-r1-${f}`,
        groupKey: isCurve ? 'curve_rafter' : 'rafter_r1',
        memberName: isCurve ? `Curve Rafter Frame ${f}` : `Rafter R1 (Eave Taper) / Frame ${f}`,
        section: r1Sec,
        ratio: rr,
        governingCheck: isMono ? 'Mono-Slope Bending + LTB' : 'Flexure + LTB Stability',
        clause: 'IS 800 Cl. 8.2.2',
        loadCase: wRoofUplift > wRoofGrav * 0.85 ? 'LC3: 0.9DL + 1.5WL' : 'LC1: 1.5(DL+LL)',
        appliedStressMpa: Math.round((rr * fyPrimary) / gammaM0),
        capacityStressMpa: Math.round(fyPrimary / gammaM0),
        deflectionRatioText: `L/${Math.round(clamp(230 / Math.max(0.25, rr), 95, 450))}`,
      });
    }

    const parts = inputs.rafterPartsPerSide ?? 2;
    if (!isCurve && parts >= 2) {
      const r2Depth = inputs.raf2WebDepthStartMm ?? inputs.rafWebDepthEndMm;
      const r2Flange = inputs.raf2FlangeWidthMm ?? inputs.rafFlangeWidthMm;
      const r2Props = calcBuiltUpSectionProps(
        r2Depth,
        r2Flange,
        inputs.raf2FlangeThkMm ?? inputs.rafFlangeThkMm,
        inputs.raf2WebThkMm ?? inputs.rafWebThkMm,
      );
      const mdR2Knm = (r2Props.zpCm3 * fyPrimary * ltbReduction) / (gammaM0 * 1000);
      const r2Ratio =
        (rafterDesignMomentKnm * 0.72) / Math.max(10, mdR2Knm) +
        axialRafterKn / Math.max(10, (r2Props.areaCm2 * fyPrimary * 0.75) / (gammaM0 * 10));
      pushCheck({
        id: 'rafter-r2',
        groupKey: 'rafter_r2',
        memberName: 'Rafter R2 (Mid Parallel Segment)',
        section: `BU ${r2Depth}×${r2Flange}×${inputs.raf2WebThkMm ?? inputs.rafWebThkMm}/${inputs.raf2FlangeThkMm ?? inputs.rafFlangeThkMm}`,
        ratio: r2Ratio,
        governingCheck: 'Combined Bending + Axial',
        clause: 'IS 800 Cl. 8.2.1',
        loadCase: 'LC1: 1.5(DL+LL)',
        appliedStressMpa: Math.round((r2Ratio * fyPrimary) / gammaM0),
        capacityStressMpa: Math.round(fyPrimary / gammaM0),
        deflectionRatioText: `L/${Math.round(clamp(245 / Math.max(0.25, r2Ratio), 100, 460))}`,
      });
    }

    if (!isCurve && (parts >= 3 || inputs.includeCenterRafter)) {
      const r3Start = inputs.rafWebDepthEndMm;
      const r3End = inputs.centerRafterWebDepthEndMm ?? Math.max(250, Math.round(inputs.rafWebDepthStartMm * 0.92));
      const r3Avg = (r3Start + r3End) / 2;
      const r3Props = calcBuiltUpSectionProps(r3Avg, inputs.rafFlangeWidthMm, inputs.rafFlangeThkMm, inputs.rafWebThkMm);
      const mdR3Knm = (r3Props.zpCm3 * fyPrimary * ltbReduction) / (gammaM0 * 1000);
      const r3Ratio =
        (rafterDesignMomentKnm * 0.62) / Math.max(10, mdR3Knm) +
        axialRafterKn / Math.max(10, (r3Props.areaCm2 * fyPrimary * 0.75) / (gammaM0 * 10));
      pushCheck({
        id: 'rafter-r3',
        groupKey: 'rafter_r3',
        memberName: inputs.includeCenterRafter ? 'Center / Ridge Rafter Segment' : 'Rafter R3 (Ridge Taper Segment)',
        section: `BU ${r3Start}-${r3End}×${inputs.rafFlangeWidthMm}×${inputs.rafWebThkMm}/${inputs.rafFlangeThkMm}`,
        ratio: r3Ratio,
        governingCheck: 'Crown Bending & Uplift',
        clause: 'IS 800 Cl. 8.2.1',
        loadCase: 'LC3: 0.9DL + 1.5WL',
        appliedStressMpa: Math.round((r3Ratio * fyPrimary) / gammaM0),
        capacityStressMpa: Math.round(fyPrimary / gammaM0),
      });
    }
  }

  // 5. Roof Purlins
  if (!isDecking && inputs.includeRoofCladding) {
    const pKey = inputs.purlinProfile || 'Z200X60X20X2.0';
    const pProps = calcColdFormedProps(pKey);
    const pSpace = inputs.purlinSpacingM || 1.4;
    const pLoadKnPerM = Math.max(wind.governingGravityKnPerM / bay, Math.abs(wRoofUplift) / bay) * pSpace;
    const pMomentKnm = (pLoadKnPerM * bay * bay) / 10;
    const mdPKnm = (pProps.zpCm3 * fySecondary) / (gammaM0 * 1000);
    const pRatio = pMomentKnm / Math.max(1, mdPKnm);
    pushCheck({
      id: 'purlin-roof',
      groupKey: 'purlin',
      memberName: `Roof Purlins @ ${pSpace.toFixed(2)} m c/c`,
      section: pKey,
      ratio: pRatio,
      governingCheck: 'Continuous Z/C Flexure + Sag Rod',
      clause: 'IS 801 / Cl. 8.2',
      loadCase: wRoofUplift > wRoofGrav ? 'LC3: Wind Uplift' : 'LC1: 1.5(DL+LL)',
      appliedStressMpa: Math.round((pRatio * fySecondary) / gammaM0),
      capacityStressMpa: Math.round(fySecondary / gammaM0),
      deflectionRatioText: `L/${Math.round(clamp(180 / Math.max(0.25, pRatio), 70, 380))}`,
    });
  }

  // 6. Side Wall Girts
  if (!isDecking && inputs.includeWallCladding && (inputs.includeWallGirts ?? true)) {
    const gKey = inputs.girtProfile || inputs.purlinProfile || 'Z200X60X20X2.0';
    const gProps = calcColdFormedProps(gKey);
    const gSpace = Math.max(1.0, (eaveH - (inputs.includeDadoWall ? inputs.dadoWallHeightM : 0)) / Math.max(1, inputs.girtLinesPerWall || 4));
    const gLoadKnPerM = 1.5 * wind.windwardWallKpa * gSpace;
    const gMomentKnm = (gLoadKnPerM * bay * bay) / 9.5;
    const mdGKnm = (gProps.zpCm3 * fySecondary) / (gammaM0 * 1000);
    const gRatio = gMomentKnm / Math.max(1, mdGKnm);
    pushCheck({
      id: 'girt-wall',
      groupKey: 'girt',
      memberName: `Wall Girts (${inputs.girtLinesPerWall} Lines)`,
      section: gKey,
      ratio: gRatio,
      governingCheck: 'Lateral Wind Bending',
      clause: 'IS 801 / Cl. 8.2',
      loadCase: 'LC4: 1.5 WL (Wall)',
      appliedStressMpa: Math.round((gRatio * fySecondary) / gammaM0),
      capacityStressMpa: Math.round(fySecondary / gammaM0),
    });
  }

  // 7. Eave Struts
  if (!isDecking && (inputs.includeEaveStruts ?? true)) {
    const eKey = inputs.eaveStrutProfile || 'C200X75X20X2';
    const eProps = calcColdFormedProps(eKey);
    const eMomentKnm = (1.5 * wind.windwardWallKpa * 1.4 * bay * bay) / 8;
    const eAxialKn = 1.5 * wind.windwardWallKpa * inputs.width * eaveH * 0.12;
    const mdEKnm = (eProps.zpCm3 * fySecondary) / (gammaM0 * 1000);
    const eRatio =
      eMomentKnm / Math.max(1.5, mdEKnm) +
      eAxialKn / Math.max(5, (eProps.areaCm2 * fySecondary * 0.65) / (gammaM0 * 10));
    pushCheck({
      id: 'eave-strut',
      groupKey: 'eave_strut',
      memberName: 'Eave Struts (Grid A & G)',
      section: eKey,
      ratio: eRatio,
      governingCheck: 'Axial Strut + Wind Flexure',
      clause: 'IS 800 Cl. 9.3.1',
      loadCase: 'LC4: Longitudinal Wind',
      appliedStressMpa: Math.round((eRatio * fySecondary) / gammaM0),
      capacityStressMpa: Math.round(fySecondary / gammaM0),
    });
  }

  // 8. Longitudinal Tie Beams (Hollow Pipe / SHS / RHS Strut)
  if (inputs.includeTieBeams ?? true) {
    const lines = 2 + (inputs.intermediateTieBeamLines || 0);
    const tbIsCustom = inputs.tieBeamMode === 'custom';
    const tbPreset = TIE_BEAM_SECTIONS[inputs.tieBeamSection || 'CHS 114.3X4.5'] ?? TIE_BEAM_SECTIONS['CHS 114.3X4.5'];
    const tbKgM = tbIsCustom ? Math.max(3, inputs.tieBeamCustomKgPerM ?? 11.73) : tbPreset.kgPerM;
    const tbLabel = tbIsCustom ? (inputs.tieBeamCustomSpec || 'SHS 100×100×4 mm') : tbPreset.spec;
    const tbAreaCm2 = tbKgM / 0.785;
    const longitudinalForceKn = (1.5 * wind.windwardWallKpa * (inputs.width * eaveH * 0.35)) / Math.max(2, lines);
    const pdTbKn = (tbAreaCm2 * fyHotRolled * 0.56) / (gammaM0 * 10);
    const tbRatio = longitudinalForceKn / Math.max(10, pdTbKn);
    pushCheck({
      id: 'tie-beam',
      groupKey: 'tie_beam',
      memberName: `Pipe / Tube Tie Beams (${lines} Lines)`,
      section: tbLabel,
      ratio: tbRatio,
      governingCheck: 'Compression Strut (Bracing Drag)',
      clause: 'IS 800 Cl. 7.1.2',
      loadCase: 'LC4: Gable Wind Drag',
      appliedStressMpa: Math.round((tbRatio * fyHotRolled) / gammaM0),
      capacityStressMpa: Math.round(fyHotRolled / gammaM0),
    });
  }

  // 9. X-Bracing (with multi-tier wall bracing geometry)
  if (res.resolvedBracings.length > 0) {
    const firstBr = res.resolvedBracings[0];
    const brProps = calcBracingProps(firstBr.section);
    const totalWallWindKn = 1.5 * wind.windwardWallKpa * (inputs.width * eaveH * 0.55);
    const bracedBays = Math.max(1, res.resolvedBracings.length);
    const tierH = eaveH / Math.max(1, res.wallBracingTierCount);
    const diagFactor = Math.sqrt(bay * bay + tierH * tierH) / Math.max(1, bay);
    const brTensionKn = (totalWallWindKn / (2 * bracedBays)) * diagFactor;
    const tdBrKn = (brProps.areaCm2 * brProps.Fy) / (1.25 * 10);
    const brRatio = brTensionKn / Math.max(5, tdBrKn);
    pushCheck({
      id: 'bracing-x',
      groupKey: 'bracing',
      memberName: `Roof & Wall X-Bracing (${bracedBays} Bays · ${res.wallBracingTierCount} Tier)`,
      section: BRACING_SECTIONS[firstBr.section]?.spec || firstBr.section,
      ratio: brRatio,
      governingCheck: 'Axial Tension Yield/Rupture',
      clause: 'IS 800 Cl. 6.2 / Cl. 6.3',
      loadCase: 'LC4: 1.5 WL (Longitudinal)',
      appliedStressMpa: Math.round((brRatio * brProps.Fy) / 1.25),
      capacityStressMpa: Math.round(brProps.Fy / 1.25),
    });
  }

  // 10. Flange Bracing
  if (!isDecking && res.flangeBracing.totalQty > 0) {
    const fbKey = inputs.flangeBraceProfile || 'ISA 50X50X5';
    const fbKgM = res.flangeBracing.kgPerM || FLANGE_BRACE_PROFILES[fbKey]?.kgPerM || 3.8;
    const fbAreaCm2 = fbKgM / 0.785;
    const flangeForceKn = Math.max(8, (colDesignMomentKnm / Math.max(0.25, inputs.rafWebDepthStartMm / 1000)) * 0.025);
    const pdFbKn = (fbAreaCm2 * fyHotRolled * 0.52) / (gammaM0 * 10);
    const fbRatio = flangeForceKn / Math.max(5, pdFbKn);
    pushCheck({
      id: 'flange-brace',
      groupKey: 'flange_brace',
      memberName: `Knee & Rafter Flange Bracing (${res.flangeBracing.totalQty} Nos)`,
      section: res.flangeBracing.profile || fbKey,
      ratio: fbRatio,
      governingCheck: 'Lateral Restraint 2.5% Force',
      clause: 'IS 800 Cl. 8.2.2.1',
      loadCase: 'LC3: Inner Flange Compression',
      appliedStressMpa: Math.round((fbRatio * fyHotRolled) / gammaM0),
      capacityStressMpa: Math.round(fyHotRolled / gammaM0),
    });
  }

  // 11. Floor / Decking Beams
  if (isDecking || isMultiStorey || inputs.includeDecking) {
    const fbDepth = isDecking ? Math.max(300, inputs.rafWebDepthStartMm) : 350;
    const fbFlange = isDecking ? inputs.rafFlangeWidthMm : 160;
    const fbProps = calcBuiltUpSectionProps(
      fbDepth,
      fbFlange,
      inputs.rafFlangeThkMm || 10,
      inputs.rafWebThkMm || 6,
    );
    const secBeamSpacing = Math.max(1.2, inputs.deckingJoistSpacingM || 1.8);
    const floorDead = 2.6;
    const floorLive = inputs.deckingLiveLoadKpa || 4.0;
    const wBeam = 1.5 * (floorDead + floorLive) * secBeamSpacing;
    const spanBeam = isDecking ? clearSpan : Math.min(clearSpan, inputs.deckingWidth || clearSpan);
    const mBeamKnm = (wBeam * spanBeam * spanBeam) / 8;
    const mdBeamKnm = (fbProps.zpCm3 * fyPrimary) / (gammaM0 * 1000);
    const fbRatio = mBeamKnm / Math.max(10, mdBeamKnm);
    pushCheck({
      id: 'floor-beam',
      groupKey: 'floor_beam',
      memberName: 'Floor / Decking Main & Secondary Beams',
      section: `BU ${fbDepth}×${fbFlange}×${inputs.rafWebThkMm}/${inputs.rafFlangeThkMm}`,
      ratio: fbRatio,
      governingCheck: 'Composite / Floor Flexure',
      clause: 'IS 800 Cl. 8.2.1',
      loadCase: 'LC1: 1.5(DL+Floor LL)',
      appliedStressMpa: Math.round((fbRatio * fyPrimary) / gammaM0),
      capacityStressMpa: Math.round(fyPrimary / gammaM0),
      deflectionRatioText: `L/${Math.round(clamp(300 / Math.max(0.25, fbRatio), 110, 520))}`,
    });
  }

  // 12. Connection Plates & HSFG Bolts (CP-1 Knee)
  {
    const conn = inputs.connColToRaf1;
    const boltDia = conn?.boltDiaMm || 20;
    const boltAreaMm2 = boltDia >= 27 ? 459 : boltDia === 24 ? 353 : boltDia === 16 ? 157 : 245;
    const gradeUlt = inputs.boltGrade === '10.9' ? 1000 : 800;
    const boltCapacityKn = (0.9 * gradeUlt * boltAreaMm2) / (1.25 * 1000);
    const nTensionBolts = Math.max(2, Math.round((conn?.boltCount || 8) / 2));
    const leverArmM = Math.max(0.25, (inputs.rafWebDepthStartMm - 40) / 1000);
    const momentCapacityBoltsKnm = nTensionBolts * boltCapacityKn * leverArmM;
    const plateThick = conn?.plateThkMm || 16;
    const plateFactor = clamp(16 / plateThick, 0.72, 1.35);
    const cpRatio = (rafterDesignMomentKnm / Math.max(10, momentCapacityBoltsKnm)) * plateFactor;
    pushCheck({
      id: 'conn-plate-cp1',
      groupKey: 'connection_plate',
      memberName: `Knee / Splice End Plates (${plateThick}mm + ${conn?.boltCount || 8}-M${boltDia} Gr ${inputs.boltGrade || '8.8'})`,
      section: `PL ${plateThick}mm + M${boltDia}`,
      ratio: cpRatio,
      governingCheck: 'Moment End-Plate & Bolt Tension',
      clause: 'IS 800 Cl. 10.3.6',
      loadCase: 'LC2: Knee Moment',
      appliedStressMpa: Math.round(cpRatio * gradeUlt * 0.72),
      capacityStressMpa: Math.round(gradeUlt * 0.72),
    });
  }

  // 13. Base Plates & Anchor Bolts
  {
    const abDia = inputs.anchorBoltDiaMm || 24;
    const abCount = inputs.anchorBoltsPerColumn || 4;
    const abTensileAreaMm2 = abDia === 20 ? 245 : abDia === 24 ? 353 : abDia === 30 ? 561 : abDia === 36 ? 817 : 157;
    const abYield = 415;
    const bpThick = inputs.basePlateThkMm || 20;
    const bpLen = inputs.basePlateLengthMm || inputs.colWebDepthStartMm + 180;
    const bpWid = inputs.basePlateWidthMm || inputs.colFlangeWidthMm + 140;
    const bpAreaMm2 = bpLen * bpWid;
    const bearingCapKn = (0.45 * 25 * bpAreaMm2) / 1000;
    const bearingRatio = colAxialKn / Math.max(50, bearingCapKn);
    const upliftBoltKn = Math.max(15, (colDesignMomentKnm * 0.45) / Math.max(0.18, (bpLen - 100) / 1000));
    const boltUpliftCapKn = Math.max(1, abCount / 2) * ((0.9 * abYield * abTensileAreaMm2) / (1.25 * 1000));
    const thickFactor = clamp(20 / bpThick, 0.75, 1.35);
    const bpRatio = Math.max(bearingRatio, upliftBoltKn / Math.max(20, boltUpliftCapKn)) * thickFactor;
    pushCheck({
      id: 'base-plate-bp1',
      groupKey: 'base_plate',
      memberName: `Column Base Plates & Anchor Bolts (${abCount}-M${abDia})`,
      section: `PL ${bpLen}×${bpWid}×${bpThick} (${abCount}-M${abDia})`,
      ratio: bpRatio,
      governingCheck: 'Pedestal Bearing + Anchor Uplift',
      clause: 'IS 800 Cl. 7.4 / Cl. 10.4',
      loadCase: 'LC3: Max Moment + Uplift',
      appliedStressMpa: Math.round(bpRatio * 227),
      capacityStressMpa: 227,
    });
  }

  const passCount = checks.filter((c) => c.status === 'PASS').length;
  const failCount = checks.filter((c) => c.status === 'FAIL').length;
  const maxRatio = checks.reduce((m, c) => Math.max(m, c.ratio), 0);

  let optimizedPatch: Partial<ProjectInputs> = {};
  let optimizedSteelSavingKg = 0;

  if (!skipOptimizeSearch) {
    const opt = computeOptimalPassPatch(inputs, res);
    optimizedPatch = opt.patch;
    optimizedSteelSavingKg = opt.savingKg;
    for (const chk of checks) {
      if (
        chk.groupKey === 'main_column' &&
        (opt.patch.colWebDepthStartMm || opt.patch.colFlangeWidthMm || opt.patch.colFlangeThkMm)
      ) {
        chk.recommendedSection = `BU ${opt.patch.colWebDepthStartMm ?? inputs.colWebDepthStartMm}-${opt.patch.colWebDepthEndMm ?? inputs.colWebDepthEndMm}×${opt.patch.colFlangeWidthMm ?? inputs.colFlangeWidthMm}×${opt.patch.colWebThkMm ?? inputs.colWebThkMm}/${opt.patch.colFlangeThkMm ?? inputs.colFlangeThkMm}`;
      } else if (
        (chk.groupKey === 'rafter_r1' || chk.groupKey === 'curve_rafter') &&
        (opt.patch.rafWebDepthStartMm || opt.patch.rafFlangeWidthMm || opt.patch.rafFlangeThkMm)
      ) {
        chk.recommendedSection = `BU ${opt.patch.rafWebDepthStartMm ?? inputs.rafWebDepthStartMm}-${opt.patch.rafWebDepthEndMm ?? inputs.rafWebDepthEndMm}×${opt.patch.rafFlangeWidthMm ?? inputs.rafFlangeWidthMm}×${opt.patch.rafWebThkMm ?? inputs.rafWebThkMm}/${opt.patch.rafFlangeThkMm ?? inputs.rafFlangeThkMm}`;
      } else if (chk.groupKey === 'purlin' && opt.patch.purlinProfile) {
        chk.recommendedSection = opt.patch.purlinProfile;
      } else if (chk.groupKey === 'girt' && opt.patch.girtProfile) {
        chk.recommendedSection = opt.patch.girtProfile;
      } else if (chk.groupKey === 'wind_column' && opt.patch.windColumnSection) {
        chk.recommendedSection = opt.patch.windColumnSection;
      } else if (chk.groupKey === 'bracing' && opt.patch.bracings) {
        const s = opt.patch.bracings[0]?.section;
        if (s) chk.recommendedSection = BRACING_SECTIONS[s]?.spec || s;
      } else if (chk.groupKey === 'connection_plate' && opt.patch.connColToRaf1) {
        chk.recommendedSection = `PL ${opt.patch.connColToRaf1.plateThkMm}mm + M${opt.patch.connColToRaf1.boltDiaMm}`;
      } else if (
        chk.groupKey === 'base_plate' &&
        (opt.patch.anchorBoltDiaMm || opt.patch.basePlateThkMm || opt.patch.anchorBoltsPerColumn)
      ) {
        const bpLen = inputs.basePlateLengthMm || inputs.colWebDepthStartMm + 180;
        const bpWid = inputs.basePlateWidthMm || inputs.colFlangeWidthMm + 140;
        chk.recommendedSection = `PL ${bpLen}×${bpWid}×${opt.patch.basePlateThkMm ?? inputs.basePlateThkMm} (${opt.patch.anchorBoltsPerColumn ?? inputs.anchorBoltsPerColumn}-M${opt.patch.anchorBoltDiaMm ?? inputs.anchorBoltDiaMm})`;
      }
    }
  }

  return {
    codeName:
      inputs.designCode === 'IS800'
        ? 'IS 800:2007 LSD + IS 875 Part 3'
        : inputs.designCode === 'AISC360'
          ? 'AISC 360-22 LRFD + ASCE 7'
          : 'MBMA + IS 875 Wind',
    wind,
    checks,
    totalMembers: checks.length,
    passCount,
    failCount,
    maxRatio: roundRatio(maxRatio),
    overallStatus: failCount === 0 ? 'PASS' : 'FAIL',
    optimizedPatch,
    optimizedSteelSavingKg,
    hasOptimizationChanges: Object.keys(optimizedPatch).length > 0,
  };
}

function computeOptimalPassPatch(
  inputs: ProjectInputs,
  res: EstimationResult,
): { patch: Partial<ProjectInputs>; savingKg: number } {
  const patch: Partial<ProjectInputs> = {};

  const colTiers = [
    { start: 280, end: 420, fw: 150, wt: 5, ft: 8 },
    { start: 320, end: 480, fw: 165, wt: 5, ft: 10 },
    { start: 350, end: 550, fw: 180, wt: 6, ft: 10 },
    { start: 400, end: 620, fw: 200, wt: 6, ft: 12 },
    { start: 450, end: 720, fw: 220, wt: 8, ft: 12 },
    { start: 500, end: 820, fw: 250, wt: 8, ft: 14 },
    { start: 550, end: 920, fw: 260, wt: 8, ft: 16 },
    { start: 600, end: 1050, fw: 300, wt: 10, ft: 18 },
    { start: 680, end: 1180, fw: 320, wt: 10, ft: 20 },
  ];

  const rafTiers = [
    { start: 400, end: 260, fw: 150, wt: 5, ft: 8 },
    { start: 480, end: 300, fw: 165, wt: 5, ft: 10 },
    { start: 550, end: 340, fw: 180, wt: 6, ft: 10 },
    { start: 620, end: 380, fw: 200, wt: 6, ft: 12 },
    { start: 720, end: 420, fw: 220, wt: 8, ft: 12 },
    { start: 820, end: 460, fw: 250, wt: 8, ft: 14 },
    { start: 940, end: 520, fw: 260, wt: 8, ft: 16 },
    { start: 1080, end: 580, fw: 300, wt: 10, ft: 18 },
  ];

  let testInputs: ProjectInputs = { ...inputs };
  const initialSummary = runStructuralAnalysis(testInputs, res, true);
  const ratioOf = (sum: DesignCheckSummary, g: MemberCheckResult['groupKey']) =>
    sum.checks.filter((c) => c.groupKey === g).reduce((m, c) => Math.max(m, c.ratio), 0);

  // Main Columns
  const currentColRatio = ratioOf(initialSummary, 'main_column');
  if (currentColRatio > 0.96 || currentColRatio < 0.55) {
    for (const t of colTiers) {
      const candidate: ProjectInputs = {
        ...testInputs,
        colWebDepthStartMm: t.start,
        colWebDepthEndMm: t.end,
        colFlangeWidthMm: t.fw,
        colWebThkMm: t.wt,
        colFlangeThkMm: t.ft,
      };
      const check = runStructuralAnalysis(candidate, res, true);
      if (ratioOf(check, 'main_column') <= 0.92) {
        if (
          t.start !== inputs.colWebDepthStartMm ||
          t.end !== inputs.colWebDepthEndMm ||
          t.fw !== inputs.colFlangeWidthMm ||
          t.ft !== inputs.colFlangeThkMm
        ) {
          patch.colWebDepthStartMm = t.start;
          patch.colWebDepthEndMm = t.end;
          patch.colFlangeWidthMm = t.fw;
          patch.colWebThkMm = t.wt;
          patch.colFlangeThkMm = t.ft;
          testInputs = candidate;
        }
        break;
      }
    }
  }

  // Rafters
  const currentRafRatio = Math.max(ratioOf(initialSummary, 'rafter_r1'), ratioOf(initialSummary, 'curve_rafter'));
  if (currentRafRatio > 0.96 || (currentRafRatio > 0 && currentRafRatio < 0.55)) {
    for (const t of rafTiers) {
      const candidate: ProjectInputs = {
        ...testInputs,
        rafWebDepthStartMm: t.start,
        rafWebDepthEndMm: t.end,
        rafFlangeWidthMm: t.fw,
        rafWebThkMm: t.wt,
        rafFlangeThkMm: t.ft,
        raf2WebDepthStartMm: Math.round((t.start + t.end) / 2),
        raf2WebDepthEndMm: Math.round((t.start + t.end) / 2),
        raf2FlangeWidthMm: t.fw,
      };
      const check = runStructuralAnalysis(candidate, res, true);
      const r = Math.max(ratioOf(check, 'rafter_r1'), ratioOf(check, 'curve_rafter'));
      if (r <= 0.92) {
        if (
          t.start !== inputs.rafWebDepthStartMm ||
          t.end !== inputs.rafWebDepthEndMm ||
          t.fw !== inputs.rafFlangeWidthMm ||
          t.ft !== inputs.rafFlangeThkMm
        ) {
          patch.rafWebDepthStartMm = t.start;
          patch.rafWebDepthEndMm = t.end;
          patch.rafFlangeWidthMm = t.fw;
          patch.rafWebThkMm = t.wt;
          patch.rafFlangeThkMm = t.ft;
          patch.raf2WebDepthStartMm = Math.round((t.start + t.end) / 2);
          patch.raf2WebDepthEndMm = Math.round((t.start + t.end) / 2);
          patch.raf2FlangeWidthMm = t.fw;
          testInputs = candidate;
        }
        break;
      }
    }
  }

  // Purlins
  const curPurlinRatio = ratioOf(initialSummary, 'purlin');
  if (curPurlinRatio > 0.96 || (curPurlinRatio > 0 && curPurlinRatio < 0.55)) {
    const sortedPurlins = Object.entries(PURLIN_PROFILES)
      .filter(([k]) => k.startsWith('Z'))
      .sort((a, b) => a[1].kgPerM - b[1].kgPerM);
    for (const [key] of sortedPurlins) {
      const candidate = { ...testInputs, purlinProfile: key };
      const check = runStructuralAnalysis(candidate, res, true);
      if (ratioOf(check, 'purlin') <= 0.93) {
        if (key !== inputs.purlinProfile) {
          patch.purlinProfile = key;
          testInputs = candidate;
        }
        break;
      }
    }
  }

  // Girts
  const curGirtRatio = ratioOf(initialSummary, 'girt');
  if (curGirtRatio > 0.96 || (curGirtRatio > 0 && curGirtRatio < 0.55)) {
    const sortedPurlins = Object.entries(PURLIN_PROFILES)
      .filter(([k]) => k.startsWith('Z'))
      .sort((a, b) => a[1].kgPerM - b[1].kgPerM);
    for (const [key] of sortedPurlins) {
      const candidate = { ...testInputs, girtProfile: key };
      const check = runStructuralAnalysis(candidate, res, true);
      if (ratioOf(check, 'girt') <= 0.93) {
        if (key !== (inputs.girtProfile || inputs.purlinProfile)) {
          patch.girtProfile = key;
          testInputs = candidate;
        }
        break;
      }
    }
  }

  // Wind Columns
  const curWcRatio = ratioOf(initialSummary, 'wind_column');
  if (curWcRatio > 0.96 || (curWcRatio > 0 && curWcRatio < 0.5)) {
    const sortedWc = Object.entries(WIND_COLUMN_SECTIONS).sort((a, b) => a[1].kgPerM - b[1].kgPerM);
    for (const [key] of sortedWc) {
      const candidate = { ...testInputs, windColumnSection: key };
      const check = runStructuralAnalysis(candidate, res, true);
      if (ratioOf(check, 'wind_column') <= 0.92) {
        if (key !== inputs.windColumnSection) {
          patch.windColumnSection = key;
          testInputs = candidate;
        }
        break;
      }
    }
  }

  // Bracing
  const curBrRatio = ratioOf(initialSummary, 'bracing');
  if (curBrRatio > 0.96 && Array.isArray(testInputs.bracings) && testInputs.bracings.length > 0) {
    const brOrder: BracingSection[] = ['ROD16', 'ROD20', 'ISA65', 'CHS88', 'CHS114'];
    for (const sec of brOrder) {
      const candidate: ProjectInputs = {
        ...testInputs,
        bracings: (testInputs.bracings || []).map((b) => ({ ...b, section: sec })),
      };
      const check = runStructuralAnalysis(candidate, res, true);
      if (ratioOf(check, 'bracing') <= 0.94) {
        patch.bracings = candidate.bracings;
        testInputs = candidate;
        break;
      }
    }
  }

  // End Plate / Bolts
  const curCpRatio = ratioOf(initialSummary, 'connection_plate');
  if (curCpRatio > 0.96 && inputs.connColToRaf1) {
    const combos: Array<{ dia: 16 | 20 | 24; count: number; thick: number }> = [
      { dia: 20, count: 8, thick: 16 },
      { dia: 20, count: 10, thick: 20 },
      { dia: 24, count: 10, thick: 20 },
      { dia: 24, count: 12, thick: 25 },
    ];
    for (const c of combos) {
      const nextConn = { ...inputs.connColToRaf1, boltDiaMm: c.dia, boltCount: c.count, plateThkMm: c.thick };
      const candidate = { ...testInputs, connColToRaf1: nextConn };
      const check = runStructuralAnalysis(candidate, res, true);
      if (ratioOf(check, 'connection_plate') <= 0.94) {
        patch.connColToRaf1 = nextConn;
        testInputs = candidate;
        break;
      }
    }
  }

  // Base Plate / Anchor Bolt
  const curBpRatio = ratioOf(initialSummary, 'base_plate');
  if (curBpRatio > 0.96) {
    const bpCombos: Array<{ dia: 20 | 24 | 30 | 36; count: number; thick: number }> = [
      { dia: 24, count: 4, thick: 20 },
      { dia: 24, count: 6, thick: 25 },
      { dia: 30, count: 6, thick: 25 },
      { dia: 30, count: 8, thick: 30 },
      { dia: 36, count: 8, thick: 32 },
    ];
    for (const c of bpCombos) {
      const candidate = {
        ...testInputs,
        anchorBoltDiaMm: c.dia,
        anchorBoltsPerColumn: c.count,
        basePlateThkMm: c.thick,
      };
      const check = runStructuralAnalysis(candidate, res, true);
      if (ratioOf(check, 'base_plate') <= 0.94) {
        if (c.dia !== inputs.anchorBoltDiaMm) patch.anchorBoltDiaMm = c.dia;
        if (c.count !== inputs.anchorBoltsPerColumn) patch.anchorBoltsPerColumn = c.count;
        if (c.thick !== inputs.basePlateThkMm) patch.basePlateThkMm = c.thick;
        break;
      }
    }
  }

  const origColArea =
    (inputs.colFlangeWidthMm * inputs.colFlangeThkMm * 2 +
      ((inputs.colWebDepthStartMm + inputs.colWebDepthEndMm) / 2) * inputs.colWebThkMm) /
    100;
  const newColArea =
    ((patch.colFlangeWidthMm ?? inputs.colFlangeWidthMm) * (patch.colFlangeThkMm ?? inputs.colFlangeThkMm) * 2 +
      (((patch.colWebDepthStartMm ?? inputs.colWebDepthStartMm) + (patch.colWebDepthEndMm ?? inputs.colWebDepthEndMm)) /
        2) *
        (patch.colWebThkMm ?? inputs.colWebThkMm)) /
    100;
  const colDeltaKg = (origColArea - newColArea) * 0.785 * res.totalBuildingHeightM * res.frameCount * 2;

  const origRafArea =
    (inputs.rafFlangeWidthMm * inputs.rafFlangeThkMm * 2 +
      ((inputs.rafWebDepthStartMm + inputs.rafWebDepthEndMm) / 2) * inputs.rafWebThkMm) /
    100;
  const newRafArea =
    ((patch.rafFlangeWidthMm ?? inputs.rafFlangeWidthMm) * (patch.rafFlangeThkMm ?? inputs.rafFlangeThkMm) * 2 +
      (((patch.rafWebDepthStartMm ?? inputs.rafWebDepthStartMm) + (patch.rafWebDepthEndMm ?? inputs.rafWebDepthEndMm)) /
        2) *
        (patch.rafWebThkMm ?? inputs.rafWebThkMm)) /
    100;
  const rafDeltaKg = (origRafArea - newRafArea) * 0.785 * res.rafterSlopeLengthM * 2 * res.frameCount;

  const pOrig = PURLIN_PROFILES[inputs.purlinProfile]?.kgPerM ?? 5.5;
  const pNew = PURLIN_PROFILES[patch.purlinProfile ?? inputs.purlinProfile]?.kgPerM ?? pOrig;
  const purlinDeltaKg = ((pOrig - pNew) * res.roofAreaSqm) / Math.max(0.8, inputs.purlinSpacingM);

  void EAVE_STRUT_PROFILES;

  return {
    patch,
    savingKg: Math.round(colDeltaKg + rafDeltaKg + purlinDeltaKg),
  };
}
