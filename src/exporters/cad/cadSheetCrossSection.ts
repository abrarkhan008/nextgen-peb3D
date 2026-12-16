import { isCurveRoofFrame, isMonoSlopeFrame } from '../../engine/pebCalculator';
import type { ConnectionPlateSpec, EstimationResult, ProjectInputs } from '../../types/peb';
import {
  CAD_FONT,
  cadBoltHole,
  cadDimH,
  cadDimV,
  cadGridBubble,
  cadLeader,
  cadLevelDatum,
  cadSpecBox,
  cadUnderlinedTitle,
  corrugatedPath,
  esc,
  frameLabel,
  getColumnGridLinesM,
  roofHeightAtX,
  type CadPalette,
} from './cadPrimitives';

export function renderCrossSectionSheet(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const topH = Math.round(boxH * 0.44);
  const botH = boxH - topH - 8;
  const botY = oy + topH + 8;

  const leftBotW = Math.round((boxW - 8) * 0.46);
  const rightBotX = ox + leftBotW + 8;
  const rightBotW = boxW - leftBotW - 8;

  // 1. TOP FULL-WIDTH: MAIN FRAME CROSS SECTION (Matching AP-02 / AP-05!)
  els.push(
    `<rect x="${ox}" y="${oy}" width="${boxW}" height="${topH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`
  );
  els.push(renderCrossSectionViewport(inputs, res, pal, ox, oy, boxW, topH, false));

  // 2. BOTTOM-LEFT: 3 ENLARGED END-PLATE CONNECTION DETAILS (CP-1, CP-2, SP-1)
  els.push(renderEndPlateDetailsCluster(inputs, res, pal, ox, botY, leftBotW, botH));

  // 3. BOTTOM-RIGHT: STACKED RAKER ANGLE DETAILS (INTERIOR & ENDBAY)
  els.push(renderRakerAngleDetailsColumn(inputs, res, pal, rightBotX, botY, rightBotW, botH));

  return els.join('\n');
}

export function renderCrossSectionViewport(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number,
  compact = false
): string {
  const els: string[] = [];
  const W = res.effectiveTotalWidthM;
  const mainW = inputs.width;
  const H = res.totalBuildingHeightM;
  const ridgeH = res.ridgeHeightM;
  const monExtraH = res.roofMonitor.enabled ? res.roofMonitor.heightM + 0.6 : 0;
  const ft = inputs.frameType;
  const isMono = isMonoSlopeFrame(ft);
  const isCurve = isCurveRoofFrame(ft);
  const isMultiGable = ft === 'multi_gable' && inputs.buildingType !== 'decking';
  const isLeanTo = ft === 'lean_to' && inputs.buildingType !== 'decking';
  const isEotCrane = ft === 'eot_crane' && inputs.buildingType !== 'decking';
  const isDeckNoRoof = inputs.buildingType === 'decking' && !inputs.includeRoofCladding;
  const singleSide = Boolean(inputs.cadSingleSideLabels ?? true);

  const padLeft = compact ? 74 : 138;
  const padRight = compact ? 74 : 138;
  const padTop = compact ? 48 : 74;
  const padBot = compact ? 62 : 84;

  const availW = boxW - padLeft - padRight;
  const availH = boxH - padTop - padBot;
  const scale = Math.min(availW / W, availH / (ridgeH + monExtraH + 1.4));
  const drawW = W * scale;
  const mainDrawW = mainW * scale;
  const startX = ox + padLeft + (availW - drawW) / 2;
  const baseY = oy + boxH - padBot;
  const eaveY = baseY - H * scale;
  const ridgeY = baseY - ridgeH * scale;
  const mainRightX = startX + mainDrawW;
  const mainRightTopY = isMono ? ridgeY : eaveY;

  // Ground / NGL Line + Earth Hatch
  els.push(
    `<rect x="${startX - 36}" y="${baseY}" width="${drawW + 72}" height="7" fill="url(#hatchEarth)" stroke="none"/>`
  );
  els.push(
    `<line x1="${startX - 38}" y1="${baseY}" x2="${startX + drawW + 38}" y2="${baseY}" stroke="${pal.ink}" stroke-width="1.3"/>`
  );

  // Pedestals + Base Plates
  const drawPedestal = (fx: number) => {
    els.push(
      `<rect x="${fx - 13}" y="${baseY}" width="26" height="11" fill="url(#hatchConcrete)" stroke="${pal.footing}" stroke-width="1"/>`
    );
    els.push(
      `<rect x="${fx - 9}" y="${baseY - 4.5}" width="18" height="4.5" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="0.9"/>`
    );
    if (inputs.includeBaseStiffeners ?? true) {
      els.push(`<polygon points="${fx - 8},${baseY - 4.5} ${fx - 3},${baseY - 4.5} ${fx - 3},${baseY - 12}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.65"/>`);
      els.push(`<polygon points="${fx + 8},${baseY - 4.5} ${fx + 3},${baseY - 4.5} ${fx + 3},${baseY - 12}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.65"/>`);
    }
  };

  const colLines = getColumnGridLinesM(inputs, res);
  const colW1 = Math.max(5.5, (inputs.colWebDepthStartMm / 1000) * scale);
  const colW2 = Math.max(8, (inputs.colWebDepthEndMm / 1000) * scale);

  const drawTaperedColumn = (xOuter: number, topY: number, dir: 1 | -1) => {
    const xInnerBot = xOuter + dir * colW1;
    const xInnerTop = xOuter + dir * colW2;
    els.push(
      `<polygon points="${xOuter},${baseY} ${xInnerBot},${baseY} ${xInnerTop},${topY} ${xOuter},${topY}" fill="${pal.colFill}" fill-opacity="0.28" stroke="${pal.col}" stroke-width="1.1"/>`
    );
    els.push(`<line x1="${xOuter}" y1="${baseY}" x2="${xOuter}" y2="${topY}" stroke="${pal.heavy}" stroke-width="2"/>`);
    els.push(`<line x1="${xInnerBot}" y1="${baseY}" x2="${xInnerTop}" y2="${topY}" stroke="${pal.heavy}" stroke-width="2"/>`);
    if (inputs.includeWebStiffeners ?? true) {
      const colStfN = Math.max(2, inputs.colStiffenersPerCol ?? 3);
      for (let s = 1; s <= colStfN; s++) {
        const t = s / (colStfN + 1);
        const sy = baseY - t * (baseY - topY);
        const xi = xOuter + dir * (colW1 + (colW2 - colW1) * t);
        els.push(`<line x1="${xOuter}" y1="${sy}" x2="${xi}" y2="${sy}" stroke="${pal.ink}" stroke-width="0.9"/>`);
      }
    }
    drawPedestal(xOuter + dir * (colW1 / 2));
  };

  drawTaperedColumn(startX, eaveY, 1);
  drawTaperedColumn(mainRightX, mainRightTopY, -1);

  // Interior Columns + Leader Callout (COLUMN C3)
  for (let ic = 1; ic < colLines.length - (isLeanTo ? 2 : 1); ic++) {
    const ix = startX + colLines[ic].x * scale;
    const topY = baseY - roofHeightAtX(colLines[ic].x, inputs, res) * scale;
    const cw = Math.max(5.5, colW1 * 0.8);
    els.push(
      `<rect x="${ix - cw / 2}" y="${topY}" width="${cw}" height="${baseY - topY}" fill="${pal.colFill}" fill-opacity="0.25" stroke="${pal.col}" stroke-width="1"/>`
    );
    els.push(`<line x1="${ix - cw / 2}" y1="${baseY}" x2="${ix - cw / 2}" y2="${topY}" stroke="${pal.heavy}" stroke-width="1.6"/>`);
    els.push(`<line x1="${ix + cw / 2}" y1="${baseY}" x2="${ix + cw / 2}" y2="${topY}" stroke="${pal.heavy}" stroke-width="1.6"/>`);
    drawPedestal(ix);
    if (ic === 1 && !compact) {
      els.push(
        cadLeader(ix - cw / 2, (baseY + topY) / 2, ix - 34, (baseY + topY) / 2 + 12, -26, [
          'COLUMN C3 (INT)',
          `WEB = ${inputs.colWebDepthEndMm}×8mm`,
          `O/F & I/F = ${inputs.colFlangeWidthMm + 40}×14mm`,
        ], pal, { fontSize: 5.9 })
      );
    }
  }

  // Vertical Grid Centerlines + Bottom Grid Bubbles + Bay Dims
  for (let c = 0; c < colLines.length; c++) {
    const gx = startX + colLines[c].x * scale;
    els.push(
      `<line x1="${gx}" y1="${baseY + 26}" x2="${gx}" y2="${eaveY - 12}" stroke="${pal.grid}" stroke-width="0.65" stroke-dasharray="9 3 2 3"/>`
    );
    els.push(cadGridBubble(gx, baseY + (compact ? 42 : 56), colLines[c].label, pal, compact ? 7.5 : 8.5));
    if (c < colLines.length - 1) {
      const nextGx = startX + colLines[c + 1].x * scale;
      const segMm = Math.round((colLines[c + 1].x - colLines[c].x) * 1000);
      els.push(cadDimH(gx, nextGx, baseY + 18, `${segMm}`, pal, { fontSize: compact ? 6.5 : 7.2 }));
    }
  }

  const wallOutMm = inputs.includeDadoWall ? Math.round((inputs.dadoWallThkMm || 230) * 2) : 450;
  const wallOutPx = 5;
  els.push(cadDimH(startX - wallOutPx, startX, baseY + 18, `${wallOutMm}`, pal, { fontSize: 5.8 }));
  els.push(cadDimH(startX + drawW, startX + drawW + wallOutPx, baseY + 18, `${wallOutMm}`, pal, { fontSize: 5.8 }));
  els.push(
    cadDimH(startX, startX + drawW, baseY + (compact ? 30 : 32), `${Math.round(W * 1000)} C/C OF STEEL COLUMN`, pal, { fontSize: compact ? 6.8 : 7.4 })
  );
  if (!compact) {
    els.push(
      cadDimH(startX - wallOutPx, startX + drawW + wallOutPx, baseY + 45, `${Math.round(W * 1000) + wallOutMm * 2} O/O OF WALL LINE`, pal, { fontSize: 7.2 })
    );
  }

  // Lean-to Extension
  if (isLeanTo) {
    const ltEaveH = Math.max(2.6, Math.min(H - 0.5, inputs.leanToEaveHeightM || 4.2));
    const ltW = Math.max(3, inputs.leanToWidthM || 8);
    const ltTopH = Math.min(H - 0.1, ltEaveH + ltW / Math.max(4, inputs.leanToSlopeRatio || 10));
    const ltEndX = startX + drawW;
    const ltTopY = baseY - ltTopH * scale;
    const ltEaveY = baseY - ltEaveH * scale;
    drawTaperedColumn(ltEndX, ltEaveY, -1);
    const rafD = Math.max(5, (inputs.rafWebDepthEndMm / 1000) * scale * 0.85);
    els.push(
      `<polygon points="${mainRightX},${ltTopY} ${ltEndX},${ltEaveY} ${ltEndX},${ltEaveY + rafD} ${mainRightX},${ltTopY + rafD}" fill="${pal.rafterFill}" fill-opacity="0.3" stroke="${pal.rafter}" stroke-width="1.3"/>`
    );
    if (inputs.includeRoofCladding) {
      els.push(`<path d="${corrugatedPath(mainRightX, ltTopY, ltEndX, ltEaveY, 2.2, Math.max(5, 0.25 * scale))}" fill="none" stroke="${pal.ink}" stroke-width="1.3"/>`);
    }
    els.push(`<text x="${(mainRightX + ltEndX) / 2}" y="${ltEaveY - 12}" text-anchor="middle" fill="${pal.ink}" font-size="7" font-weight="700" font-family="${CAD_FONT}">LEAN-TO (${ltW}m)</text>`);
  }

  // Masonry Dado / Brick Wall + Height Dimension
  const dadoH = inputs.includeDadoWall ? Math.min(H - 0.3, inputs.dadoWallHeightM) : 0;
  const dadoHpx = dadoH * scale;
  if (dadoHpx > 0) {
    els.push(`<rect x="${startX - wallOutPx}" y="${baseY - dadoHpx}" width="5" height="${dadoHpx}" fill="url(#hatchBrick)" stroke="${pal.dado}" stroke-width="1"/>`);
    els.push(`<rect x="${mainRightX}" y="${baseY - dadoHpx}" width="5" height="${dadoHpx}" fill="url(#hatchBrick)" stroke="${pal.dado}" stroke-width="1"/>`);
    els.push(
      `<text x="${startX - wallOutPx - 6}" y="${baseY - dadoHpx / 2}" text-anchor="middle" fill="${pal.muted}" font-size="6.1" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${startX - wallOutPx - 6} ${baseY - dadoHpx / 2})">${Math.round(dadoH * 1000)} BRICK WALL</text>`
    );
    if (!compact) {
      els.push(cadDimV(startX - 18, baseY - dadoHpx, baseY, `${Math.round(dadoH * 1000)}`, pal, { side: 'left', fontSize: 6.2 }));
      els.push(cadDimV(mainRightX + 18, baseY - dadoHpx, baseY, `${Math.round(dadoH * 1000)}`, pal, { side: 'right', fontSize: 6.2 }));
    }
  }

  // Wall Girts & Girt Spacing Chain (Visible independently of cladding toggle!)
  const showWallGirts = Boolean(inputs.includeWallGirts ?? inputs.includeWallCladding) && inputs.buildingType !== 'decking';
  if (showWallGirts) {
    const sheetStartY = baseY - dadoHpx;
    const sheetSpanPx = baseY - eaveY - dadoHpx;
    const girtYs: number[] = [];
    for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
      const gy = sheetStartY - (g / (inputs.girtLinesPerWall + 1)) * sheetSpanPx;
      girtYs.push(gy);
      els.push(`<rect x="${startX - 4.5}" y="${gy - 1.5}" width="4.5" height="3" fill="${pal.girt}" stroke="${pal.heavy}" stroke-width="0.5"/>`);
      els.push(`<rect x="${mainRightX}" y="${gy - 1.5}" width="4.5" height="3" fill="${pal.girt}" stroke="${pal.heavy}" stroke-width="0.5"/>`);
    }
    if (!compact && girtYs.length >= 1) {
      els.push(cadLeader(startX - 4.5, girtYs[0], startX - 44, girtYs[0] + 6, -24, ['WALL GIRT', `${inputs.girtProfile} (TYP)`], pal, { fontSize: 6 }));
      if (!singleSide) {
        els.push(cadLeader(mainRightX + 4.5, girtYs[0], mainRightX + 44, girtYs[0] + 6, 24, ['WALL GIRT', `${inputs.girtProfile} (TYP)`], pal, { fontSize: 6 }));
      }
      els.push(cadDimV(startX - 18, eaveY, baseY - dadoHpx, 'GIRT SPACING', pal, { side: 'left', fontSize: 5.8 }));
    }
  }

  // Rafters + Purlins + Roof Panel + Purlin Spacing Chain (Skipped if Decking Mode without Roof!)
  const rafD1 = Math.max(7, (inputs.rafWebDepthStartMm / 1000) * scale);
  const rafD2 = Math.max(5.5, (inputs.rafWebDepthEndMm / 1000) * scale);
  const r2D1 = Math.max(5.5, ((inputs.raf2WebDepthStartMm ?? inputs.rafWebDepthEndMm) / 1000) * scale);
  const r2D2 =
    (inputs.raf2ProfileType ?? 'equal') === 'equal'
      ? r2D1
      : Math.max(5.0, ((inputs.raf2WebDepthEndMm ?? inputs.rafWebDepthEndMm) / 1000) * scale);
  const crEndD = Math.max(5.0, ((inputs.centerRafterWebDepthEndMm ?? inputs.rafWebDepthEndMm) / 1000) * scale);
  const kneeType = res.rafterChain.kneeJointType;
  const midX = startX + mainDrawW / 2;

  const drawRoofPurlins = (x1: number, y1: number, x2: number, y2: number, showLeaders = false) => {
    const segLenM = Math.hypot((x2 - x1) / scale, (y2 - y1) / scale);
    const count = Math.max(3, Math.round(segLenM / Math.max(1.0, inputs.purlinSpacingM)));
    for (let p = 0; p <= count; p++) {
      const t = p / count;
      const px = x1 + t * (x2 - x1);
      const py = y1 + t * (y2 - y1);
      els.push(`<rect x="${(px - 2).toFixed(1)}" y="${(py - 4).toFixed(1)}" width="4" height="4" fill="${pal.purlin}" stroke="${pal.heavy}" stroke-width="0.6"/>`);
      if (showLeaders && p === 1 && !compact) {
        els.push(cadLeader(px, py - 4, px - 22, py - 32, -26, ['ROOF PURLIN', `${inputs.purlinProfile} (TYP)`], pal, { fontSize: 6 }));
      }
      if (showLeaders && p === Math.max(2, Math.floor(count / 2)) && !compact) {
        els.push(cadLeader(px + 2, py - 2, px + 18, py - 24, 18, [`SAG ROD #${inputs.sagRodDiaMm ?? 12} (TYP)`], pal, { fontSize: 6 }));
      }
    }
  };

  if (isDeckNoRoof) {
    // Open Decking Frame Top Girder (No pitched roof)
    els.push(`<rect x="${startX}" y="${eaveY}" width="${mainDrawW}" height="${Math.max(5, rafD2 * 0.65)}" fill="${pal.rafterFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.5"/>`);
    els.push(`<text x="${midX}" y="${eaveY - 8}" text-anchor="middle" fill="${pal.ink}" font-size="6.8" font-weight="800" font-family="${CAD_FONT}">OPEN COMPOSITE DECKING FRAME (NO PITCHED ROOF)</text>`);
  } else if (isCurve) {
    const segs = 18;
    const topPts: string[] = [];
    const botPts: string[] = [];
    for (let s = 0; s <= segs; s++) {
      const xm = (s / segs) * mainW;
      const sx = startX + xm * scale;
      const sy = baseY - roofHeightAtX(xm, inputs, res) * scale;
      const d = rafD1 - (1 - Math.abs(s / segs - 0.5) * 2) * (rafD1 - rafD2);
      topPts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
      botPts.unshift(`${sx.toFixed(1)},${(sy + d).toFixed(1)}`);
    }
    els.push(`<polygon points="${topPts.join(' ')} ${botPts.join(' ')}" fill="${pal.rafterFill}" fill-opacity="0.3" stroke="${pal.rafter}" stroke-width="1.2"/>`);
    els.push(`<polyline points="${topPts.join(' ')}" fill="none" stroke="${pal.heavy}" stroke-width="2"/>`);
    els.push(`<polyline points="${[...botPts].reverse().join(' ')}" fill="none" stroke="${pal.heavy}" stroke-width="1.8"/>`);
  } else if (isMultiGable) {
    const gCount = Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2)));
    const subDrawW = mainDrawW / gCount;
    for (let g = 0; g < gCount; g++) {
      const gx1 = startX + g * subDrawW;
      const gxMid = gx1 + subDrawW / 2;
      const gx2 = gx1 + subDrawW;
      els.push(`<polygon points="${gx1},${eaveY} ${gxMid},${ridgeY} ${gxMid},${ridgeY + rafD2} ${gx1},${eaveY + rafD1}" fill="${pal.rafterFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.5"/>`);
      els.push(`<polygon points="${gxMid},${ridgeY} ${gx2},${eaveY} ${gx2},${eaveY + rafD1} ${gxMid},${ridgeY + rafD2}" fill="${pal.rafterFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.5"/>`);
      drawRoofPurlins(gx1, eaveY, gxMid, ridgeY, g === 0);
      drawRoofPurlins(gxMid, ridgeY, gx2, eaveY, false);
    }
  } else if (isMono) {
    els.push(`<polygon points="${startX},${eaveY} ${mainRightX},${ridgeY} ${mainRightX},${ridgeY + rafD2} ${startX},${eaveY + rafD1}" fill="${pal.rafterFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.6"/>`);
    drawRoofPurlins(startX, eaveY, mainRightX, ridgeY, true);
  } else {
    // Segmented Portal Rafter: R1 (Taper) -> R2 (Equal or Taper) -> Center Rafter (Taper) + Knee Joint (Side/Top Mount)
    const partsPerSide = res.rafterChain.partsPerSide;
    const hasCenterRaf = res.rafterChain.includeCenterRafter;
    const centerHalfPx = hasCenterRaf ? (res.rafterChain.centerRafterSpanM / 2) * scale : 0;
    const crLeftX = midX - centerHalfPx;
    const crRightX = midX + centerHalfPx;
    const crTopY = hasCenterRaf ? ridgeY + (centerHalfPx / (mainDrawW / 2)) * (eaveY - ridgeY) : ridgeY;
    const totalSideLenM = Math.max(0.1, res.rafterChain.sidePartLengthsM.reduce((a, b) => a + b, 0));

    const drawSideSegments = (xEave: number, xInner: number, yInner: number) => {
      let accFrac = 0;
      for (let p = 0; p < partsPerSide; p++) {
        const segLenM = res.rafterChain.sidePartLengthsM[p] ?? totalSideLenM / partsPerSide;
        const t1 = accFrac;
        const t2 = Math.min(1, accFrac + segLenM / totalSideLenM);
        accFrac = t2;
        const x1 = xEave + t1 * (xInner - xEave);
        const y1 = eaveY + t1 * (yInner - eaveY);
        const x2 = xEave + t2 * (xInner - xEave);
        const y2 = eaveY + t2 * (yInner - eaveY);
        const d1 = p === 1 ? r2D1 : rafD1;
        const d2 = p === 1 ? r2D2 : rafD2;
        els.push(`<polygon points="${x1},${y1} ${x2},${y2} ${x2},${y2 + d2} ${x1},${y1 + d1}" fill="${pal.rafterFill}" fill-opacity="0.32" stroke="${pal.rafter}" stroke-width="1.1"/>`);
        els.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${pal.heavy}" stroke-width="2"/>`);
        els.push(`<line x1="${x1}" y1="${y1 + d1}" x2="${x2}" y2="${y2 + d2}" stroke="${pal.heavy}" stroke-width="1.8"/>`);
        if (!compact && xEave < midX) {
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const shapeTag = p === 1 ? ((inputs.raf2ProfileType ?? 'equal') === 'equal' ? 'EQUAL' : 'TAPER') : 'TAPER';
          els.push(`<text x="${mx}" y="${my + (d1 + d2) / 4 + 3}" text-anchor="middle" fill="${pal.ink}" font-size="5.6" font-weight="800" font-family="${CAD_FONT}">R${p + 1} (${segLenM.toFixed(2)}m ${shapeTag})</text>`);
        }
      }
    };

    drawSideSegments(startX, crLeftX, crTopY);
    drawSideSegments(mainRightX, crRightX, crTopY);
    if (hasCenterRaf) {
      els.push(`<polygon points="${crLeftX},${crTopY} ${midX},${ridgeY} ${midX},${ridgeY + crEndD} ${crLeftX},${crTopY + r2D2}" fill="${pal.rafterFill}" fill-opacity="0.38" stroke="${pal.heavy}" stroke-width="1.4"/>`);
      els.push(`<polygon points="${midX},${ridgeY} ${crRightX},${crTopY} ${crRightX},${crTopY + r2D2} ${midX},${ridgeY + crEndD}" fill="${pal.rafterFill}" fill-opacity="0.38" stroke="${pal.heavy}" stroke-width="1.4"/>`);
      if (!compact) {
        els.push(`<text x="${midX}" y="${ridgeY + crEndD / 2 + 4}" text-anchor="middle" fill="${pal.ink}" font-size="5.5" font-weight="800" font-family="${CAD_FONT}">CR (${res.rafterChain.centerSlopeLenM.toFixed(2)}m)</text>`);
      }
    }

    drawRoofPurlins(startX, eaveY, midX, ridgeY, true);
    drawRoofPurlins(midX, ridgeY, mainRightX, eaveY, false);

    els.push(`<line x1="${midX}" y1="${ridgeY - 36}" x2="${midX}" y2="${ridgeY + crEndD + 20}" stroke="${pal.grid}" stroke-width="0.8" stroke-dasharray="9 3 2 3"/>`);
    els.push(`<text x="${midX + 4}" y="${ridgeY - 28}" fill="${pal.ink}" font-size="6.2" font-weight="700" font-family="${CAD_FONT}">C/L OF RIDGE (${kneeType === 'top_mount' ? 'TOP MOUNT KNEE' : 'SIDE MOUNT KNEE'})</text>`);
    if (inputs.includeRoofCladding) {
      els.push(`<path d="${corrugatedPath(startX, eaveY - 4, midX, ridgeY - 4, 2.2, Math.max(5, 0.25 * scale))}" fill="none" stroke="${pal.ink}" stroke-width="1.2"/>`);
      els.push(`<path d="${corrugatedPath(midX, ridgeY - 4, mainRightX, eaveY - 4, 2.2, Math.max(5, 0.25 * scale))}" fill="none" stroke="${pal.ink}" stroke-width="1.2"/>`);
      if (!compact && !singleSide) {
        els.push(cadLeader(midX + mainDrawW * 0.14, (ridgeY + eaveY) / 2 - 14, midX + mainDrawW * 0.18, ridgeY - 32, 20, ['ROOF PANEL', `${inputs.sheetSpec.slice(0, 22)}`], pal, { fontSize: 6 }));
      }
    }

    if (!compact) {
      const spOffset = -20;
      const pCount = Math.max(3, Math.round(res.rafterSlopeLengthM / Math.max(1.0, inputs.purlinSpacingM)));
      const spMm = Math.round(inputs.purlinSpacingM * 1000);
      els.push(`<line x1="${startX}" y1="${eaveY + spOffset}" x2="${midX}" y2="${ridgeY + spOffset}" stroke="${pal.dim}" stroke-width="0.7" marker-start="url(#cadArrowStart)" marker-end="url(#cadArrowEnd)"/>`);
      const slopeAng = (Math.atan2(ridgeY - eaveY, midX - startX) * 180) / Math.PI;
      const lx = (startX + midX) / 2;
      const ly = (eaveY + ridgeY) / 2 + spOffset - 3.5;
      els.push(
        `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${pal.dim}" font-size="6.1" font-weight="700" font-family="${CAD_FONT}" transform="rotate(${slopeAng.toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)})">RAFTER L=${res.rafterChain.totalRafterLengthPerSideM.toFixed(2)}m · PURLIN 100+${pCount - 1}@${spMm}+BAL.</text>`
      );
    }
  }

  // Roof Monitor
  if (res.roofMonitor.enabled) {
    const monWpx = res.roofMonitor.widthM * scale;
    const monHpx = res.roofMonitor.heightM * scale;
    const mx1 = midX - monWpx / 2;
    const mx2 = midX + monWpx / 2;
    const monRoofRisePx = (monWpx / 2) * 0.18;
    const mBaseY = ridgeY + 2;
    const mEaveY = mBaseY - monHpx;
    const mPeakY = mEaveY - monRoofRisePx;
    els.push(`<line x1="${mx1}" y1="${mBaseY}" x2="${mx1}" y2="${mEaveY}" stroke="${pal.monitor}" stroke-width="1.8"/>`);
    els.push(`<line x1="${mx2}" y1="${mBaseY}" x2="${mx2}" y2="${mEaveY}" stroke="${pal.monitor}" stroke-width="1.8"/>`);
    els.push(`<polyline points="${mx1 - 4},${mEaveY} ${midX},${mPeakY} ${mx2 + 4},${mEaveY}" fill="none" stroke="${pal.monitor}" stroke-width="2"/>`);
    els.push(`<text x="${midX}" y="${mPeakY - 5}" text-anchor="middle" fill="${pal.monitor}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">MONITOR (${res.roofMonitor.widthM}m×${res.roofMonitor.heightM}m)</text>`);
  }

  // EOT Crane
  if (isEotCrane) {
    const crH = Math.min(H - 1.0, Math.max(3.0, inputs.craneRailHeightM || 5.0));
    const crY = baseY - crH * scale;
    const brkW = Math.max(12, 0.75 * scale);
    els.push(`<polygon points="${startX + colW2},${crY} ${startX + colW2 + brkW},${crY} ${startX + colW2},${crY + brkW * 0.9}" fill="${pal.crane}" fill-opacity="0.35" stroke="${pal.crane}" stroke-width="1.4"/>`);
    els.push(`<polygon points="${mainRightX - colW2},${crY} ${mainRightX - colW2 - brkW},${crY} ${mainRightX - colW2},${crY + brkW * 0.9}" fill="${pal.crane}" fill-opacity="0.35" stroke="${pal.crane}" stroke-width="1.4"/>`);
    els.push(`<rect x="${startX + colW2 + brkW * 0.45}" y="${crY - 9}" width="${mainDrawW - (colW2 + brkW * 0.45) * 2}" height="7" fill="${pal.crane}" fill-opacity="0.22" stroke="${pal.crane}" stroke-width="1.2" stroke-dasharray="5 3"/>`);
    els.push(`<text x="${midX}" y="${crY - 12}" text-anchor="middle" fill="${pal.crane}" font-size="7" font-weight="700" font-family="${CAD_FONT}">EOT CRANE (${inputs.craneCapacityTon || 10}T) @ +${crH.toFixed(2)}m</text>`);
  }

  // Mezzanine / Decking
  const isDeckMode = inputs.buildingType === 'decking';
  if (inputs.buildingType === 'multistorey') {
    for (let fl = 1; fl < inputs.floorCount; fl++) {
      const fy = baseY - fl * inputs.eaveHeight * scale;
      els.push(`<rect x="${startX}" y="${fy - 3.5}" width="${mainDrawW}" height="3.5" fill="${pal.decking}" fill-opacity="0.3" stroke="${pal.decking}" stroke-width="1.1"/>`);
      els.push(`<text x="${startX + 12}" y="${fy - 6}" fill="${pal.decking}" font-size="6.6" font-weight="700" font-family="${CAD_FONT}">FLOOR ${fl} (+${(fl * inputs.eaveHeight).toFixed(2)}m) · ${inputs.deckingThicknessMm}mm GI DECK</text>`);
    }
  } else if (ft === 'mezzanine' || ft === 'multilevel_mezzanine' || isDeckMode || inputs.includeDecking) {
    const levels =
      ft === 'multilevel_mezzanine' || isDeckMode
        ? Math.max(1, Math.min(5, Math.round(inputs.mezzanineLevels || (ft === 'multilevel_mezzanine' ? 3 : 1))))
        : 1;
    const dw = Math.min(mainW, Math.max(3, inputs.deckingWidth)) * scale;
    const spacingH =
      isDeckMode && levels === 1
        ? Math.min(H - 1.0, Math.max(2.4, inputs.deckingElevationM ?? 3.6))
        : Math.min((H - 1.2) / (levels + 0.5), 3.3);
    for (let lv = 1; lv <= levels; lv++) {
      const fy = baseY - lv * spacingH * scale;
      els.push(`<rect x="${startX}" y="${fy - 3.5}" width="${dw}" height="3.5" fill="${pal.decking}" fill-opacity="0.3" stroke="${pal.decking}" stroke-width="1.1"/>`);
      if (dw < mainDrawW - 8) {
        els.push(`<line x1="${startX + dw}" y1="${baseY}" x2="${startX + dw}" y2="${fy}" stroke="${pal.heavy}" stroke-width="2"/>`);
      }
      els.push(`<text x="${startX + 12}" y="${fy - 6}" fill="${pal.decking}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}">DECK LVL ${lv} (+${(lv * spacingH).toFixed(2)}m)</text>`);
    }
  }

  // Gable End Wind Columns shown in Elevation Reference (Dashed Centerlines + Section Callout)
  if (res.windColumnSummary.enabled && res.windColumnSummary.perGableCount > 0) {
    const wcCount = res.windColumnSummary.perGableCount;
    for (let w = 1; w <= wcCount; w++) {
      const wxM = (w / (wcCount + 1)) * mainW;
      const wx = startX + wxM * scale;
      const wy = baseY - roofHeightAtX(wxM, inputs, res) * scale;
      els.push(`<line x1="${wx - 2.5}" y1="${baseY}" x2="${wx - 2.5}" y2="${wy}" stroke="${pal.accent}" stroke-width="1.1" stroke-dasharray="5 3"/>`);
      els.push(`<line x1="${wx + 2.5}" y1="${baseY}" x2="${wx + 2.5}" y2="${wy}" stroke="${pal.accent}" stroke-width="1.1" stroke-dasharray="5 3"/>`);
      drawPedestal(wx);
      if (w === 1 && !compact) {
        els.push(cadLeader(wx, (baseY + wy) / 2 + 24, wx + 28, baseY - 46, 22, [`WIND COL (${res.windColumnSummary.section})`, `${wcCount} NOS @ BOTH GABLES (${res.windColumnSummary.boltsPerCol}-M${res.windColumnSummary.boltDiaMm})`], pal, { fontSize: 5.7, color: pal.accent }));
      }
    }
  }

  // Steel Staircase Section Schematic (in Decking & Multi-Storey Modes)
  if (res.staircaseSummary.enabled) {
    const levelsSt =
      inputs.buildingType === 'multistorey'
        ? Math.max(1, inputs.floorCount - 1)
        : Math.max(1, Math.min(8, Math.round(inputs.mezzanineLevels || 1)));
    const stH =
      inputs.buildingType === 'multistorey'
        ? inputs.eaveHeight
        : isDeckMode && levelsSt === 1
        ? Math.min(H - 1.0, Math.max(2.4, inputs.deckingElevationM ?? 3.6))
        : Math.min((H - 1.2) / (levelsSt + 0.5), 3.3);
    const sxSt = midX - 24;
    for (let lv = 0; lv < levelsSt; lv++) {
      const y0 = baseY - lv * stH * scale;
      const y1 = baseY - (lv + 1) * stH * scale;
      const yM = (y0 + y1) / 2;
      els.push(`<polyline points="${sxSt},${y0} ${sxSt + 48},${yM} ${sxSt},${y1}" fill="none" stroke="${pal.shutter}" stroke-width="1.8"/>`);
      els.push(`<line x1="${sxSt + 42}" y1="${yM}" x2="${sxSt + 56}" y2="${yM}" stroke="${pal.shutter}" stroke-width="2"/>`);
    }
    if (!compact) {
      els.push(`<text x="${sxSt + 24}" y="${baseY - levelsSt * stH * scale - 6}" text-anchor="middle" fill="${pal.shutter}" font-size="6.1" font-weight="800" font-family="${CAD_FONT}">STAIR (${res.staircaseSummary.totalSteps} STEPS · ${res.staircaseSummary.totalSteelKg}kg)</text>`);
    }
  }

  // Gutters & Down-Take Pipes
  if (!isDeckNoRoof && inputs.includeRoofCladding && inputs.gutterLeft) {
    els.push(`<rect x="${startX - 8}" y="${eaveY - 5}" width="7" height="6" fill="${pal.accent}" fill-opacity="0.45" stroke="${pal.heavy}" stroke-width="0.9"/>`);
    els.push(`<line x1="${startX - 4.5}" y1="${eaveY + 1}" x2="${startX - 4.5}" y2="${baseY}" stroke="${pal.accent}" stroke-width="1.2" stroke-dasharray="3 2"/>`);
    if (!compact) {
      els.push(cadLeader(startX - 4.5, eaveY - 5, startX - 30, eaveY - 22, -24, ['EAVE GUTTER'], pal, { fontSize: 6 }));
      els.push(cadLeader(startX - 4.5, eaveY + 28, startX - 30, eaveY + 24, -24, ['DOWN TAKE PIPE'], pal, { fontSize: 5.8 }));
    }
  }
  if (!isDeckNoRoof && inputs.includeRoofCladding && inputs.gutterRight) {
    const rightGutterX = isLeanTo ? startX + drawW : mainRightX;
    const rightGutterY = isLeanTo ? baseY - (inputs.leanToEaveHeightM || 4.2) * scale : mainRightTopY;
    els.push(`<rect x="${rightGutterX + 1}" y="${rightGutterY - 5}" width="7" height="6" fill="${pal.accent}" fill-opacity="0.45" stroke="${pal.heavy}" stroke-width="0.9"/>`);
    els.push(`<line x1="${rightGutterX + 4.5}" y1="${rightGutterY + 1}" x2="${rightGutterX + 4.5}" y2="${baseY}" stroke="${pal.accent}" stroke-width="1.2" stroke-dasharray="3 2"/>`);
    if (!compact && !singleSide) {
      els.push(cadLeader(rightGutterX + 4.5, rightGutterY - 5, rightGutterX + 30, rightGutterY - 22, 24, ['EAVE GUTTER'], pal, { fontSize: 6 }));
      els.push(cadLeader(rightGutterX + 4.5, rightGutterY + 28, rightGutterX + 30, rightGutterY + 24, 24, ['DOWN TAKE PIPE'], pal, { fontSize: 5.8 }));
    }
  }

  // Connection Plates + Rafter Segment Callouts (CP-1 Side/Top Mount, SP-1, SP-2, CP-2)
  const partsPerSide = res.rafterChain.partsPerSide;
  const hasCenterRaf = res.rafterChain.includeCenterRafter;
  const centerHalfPx = hasCenterRaf ? (res.rafterChain.centerRafterSpanM / 2) * scale : 0;

  if (!isDeckNoRoof && !isCurve && !isMultiGable && !isMono) {
    const crLeftX = midX - centerHalfPx;
    const crRightX = midX + centerHalfPx;
    const crTopY = hasCenterRaf ? ridgeY + (centerHalfPx / (mainDrawW / 2)) * (eaveY - ridgeY) : ridgeY;

    const drawJointTag = (jx: number, jy: number, depthPx: number, label: string, isTopCap = false) => {
      if (isTopCap) {
        els.push(`<rect x="${jx - 9}" y="${jy - 3}" width="18" height="4.5" fill="${pal.heavy}" stroke="${pal.ink}" stroke-width="0.7"/>`);
      } else {
        els.push(`<line x1="${jx}" y1="${jy - 3}" x2="${jx}" y2="${jy + depthPx + 4}" stroke="${pal.heavy}" stroke-width="2.6"/>`);
        els.push(`<circle cx="${jx}" cy="${jy + 3}" r="1.4" fill="${pal.bracing}"/>`);
        els.push(`<circle cx="${jx}" cy="${jy + depthPx - 3}" r="1.4" fill="${pal.bracing}"/>`);
      }
      els.push(`<rect x="${jx - 13}" y="${jy + depthPx + 8}" width="26" height="10" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.7"/>`);
      els.push(`<text x="${jx}" y="${jy + depthPx + 15.5}" text-anchor="middle" fill="${pal.ink}" font-size="6.3" font-weight="800" font-family="${CAD_FONT}">${esc(label)}</text>`);
    };

    drawJointTag(startX + colW2 * 0.5, eaveY, rafD1, 'CP-1', kneeType === 'top_mount');
    drawJointTag(mainRightX - colW2 * 0.5, eaveY, rafD1, 'CP-1', kneeType === 'top_mount');

    if (inputs.includeWebStiffeners ?? true) {
      const rafStfN = Math.max(2, inputs.rafStiffenersPerSide ?? 4);
      for (let s = 1; s <= rafStfN; s++) {
        const t = s / (rafStfN + 1);
        const sxL = startX + t * (midX - startX);
        const syL = eaveY + t * (ridgeY - eaveY);
        const sd = rafD1 + (rafD2 - rafD1) * t;
        els.push(`<line x1="${sxL}" y1="${syL}" x2="${sxL}" y2="${syL + sd}" stroke="${pal.ink}" stroke-width="0.85"/>`);
        const sxR = mainRightX - t * (mainRightX - midX);
        els.push(`<line x1="${sxR}" y1="${syL}" x2="${sxR}" y2="${syL + sd}" stroke="${pal.ink}" stroke-width="0.85"/>`);
      }
    }

    const totalSideLenM = Math.max(0.1, res.rafterChain.sidePartLengthsM.reduce((a, b) => a + b, 0));
    let accF = 0;
    for (let p = 0; p < partsPerSide - 1; p++) {
      accF += (res.rafterChain.sidePartLengthsM[p] ?? totalSideLenM / partsPerSide) / totalSideLenM;
      const sxL = startX + accF * (crLeftX - startX);
      const syL = eaveY + accF * (crTopY - eaveY);
      const sxR = mainRightX - accF * (mainRightX - crRightX);
      const sd = r2D1;
      drawJointTag(sxL, syL, sd, `SP-${p + 1}`);
      drawJointTag(sxR, syL, sd, `SP-${p + 1}`);
    }
    if (hasCenterRaf) {
      drawJointTag(crLeftX, crTopY, r2D2, 'SP-2');
      drawJointTag(crRightX, crTopY, r2D2, 'SP-2');
    } else {
      drawJointTag(midX, ridgeY, rafD2, 'CP-2');
    }

    if (!compact) {
      els.push(
        cadLeader(startX + colW1 * 0.8, (baseY + eaveY) / 2, startX + 26, (baseY + eaveY) / 2 + 12, 20, [
          'COLUMN C1 (PERIMETER)',
          `WEB = ${inputs.colWebDepthStartMm}~${inputs.colWebDepthEndMm}×${inputs.colWebThkMm}mm`,
          `FLANGE = ${inputs.colFlangeWidthMm}×${inputs.colFlangeThkMm}mm`,
        ], pal, { fontSize: 5.9 })
      );
      els.push(
        cadLeader(startX + mainDrawW * 0.14, eaveY + (ridgeY - eaveY) * 0.28 + rafD1, startX + mainDrawW * 0.14, eaveY + 52, 18, [
          `RAFTER R1 (${(res.rafterChain.sidePartLengthsM[0] ?? 0).toFixed(2)}m TAPER)`,
          `WEB = ${inputs.rafWebDepthStartMm}~${inputs.rafWebDepthEndMm}×${inputs.rafWebThkMm}mm`,
          `FLG = ${inputs.rafFlangeWidthMm}×${inputs.rafFlangeThkMm}mm`,
        ], pal, { fontSize: 5.8 })
      );
      if (partsPerSide >= 2 && !singleSide) {
        els.push(
          cadLeader(mainRightX - mainDrawW * 0.24, eaveY + (ridgeY - eaveY) * 0.48 + r2D1, mainRightX - mainDrawW * 0.24, eaveY + 52, -18, [
            `RAFTER R2 (${(res.rafterChain.sidePartLengthsM[1] ?? 0).toFixed(2)}m ${(inputs.raf2ProfileType ?? 'equal').toUpperCase()})`,
            `WEB = ${inputs.raf2WebDepthStartMm ?? inputs.rafWebDepthEndMm}~${(inputs.raf2ProfileType ?? 'equal') === 'equal' ? (inputs.raf2WebDepthStartMm ?? inputs.rafWebDepthEndMm) : (inputs.raf2WebDepthEndMm ?? inputs.rafWebDepthEndMm)}×${inputs.raf2WebThkMm ?? inputs.rafWebThkMm}mm`,
          ], pal, { fontSize: 5.8 })
        );
      }
    }
  }

  if (!compact) {
    els.push(cadLevelDatum(midX - 54, baseY - 2, '+0.50m Lvl (Bottom of Base Plate)', 'FROM NGL', pal));
  }

  // Draw Gable End Wind Columns inside Section / Gable Elevation (Extending cleanly to Rafter + Top Cap WC-CAP)
  if (!isDeckNoRoof && res.windColumnSummary.enabled && res.windColumnSummary.perGableCount > 0) {
    const wcN = res.windColumnSummary.perGableCount;
    for (let wIdx = 1; wIdx <= wcN; wIdx++) {
      const wxM = (wIdx / (wcN + 1)) * mainW;
      const wx = startX + wxM * scale;
      const wTopH = roofHeightAtX(wxM, inputs, res);
      const wTopY = baseY - wTopH * scale + rafD1 * 0.35;
      els.push(`<line x1="${wx}" y1="${baseY}" x2="${wx}" y2="${wTopY}" stroke="${pal.accent}" stroke-width="1.4" stroke-dasharray="6 2"/>`);
      // Top cap plate connecting wind column directly into end-frame rafter soffit
      els.push(`<rect x="${wx - 5}" y="${wTopY - 2}" width="10" height="4" fill="${pal.heavy}" stroke="${pal.ink}" stroke-width="0.6"/>`);
      if (!compact && wIdx === 1) {
        els.push(
          cadLeader(wx, (baseY + wTopY) / 2, wx + 18, baseY - 38, 16, [
            `WIND COL WC-1 (${wcN}/GABLE)`,
            `${res.windColumnSummary.section}`,
            `RAFTER CONN: WC-CAP`,
          ], pal, { fontSize: 5.5, color: pal.accent })
        );
      }
    }
  }

  // Vertical Height Chains
  els.push(cadDimV(startX - 34, baseY, eaveY, `${Math.round(H * 1000)} (CLEAR HEIGHT)`, pal, { side: 'left', fontSize: compact ? 6.4 : 7 }));
  els.push(cadDimV(mainRightX + 34, baseY, ridgeY, `${Math.round(ridgeH * 1000)} (RIDGE HEIGHT)`, pal, { side: 'right', fontSize: compact ? 6.4 : 7 }));

  els.push(
    cadUnderlinedTitle(
      ox + boxW / 2,
      oy + boxH - (compact ? 9 : 11),
      `MAIN FRAME CROSS SECTION — ${frameLabel(inputs).toUpperCase()}`,
      pal,
      compact ? 8.5 : 9.8
    )
  );

  return els.join('\n');
}

export function renderEndPlateDetailsCluster(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  els.push(`<rect x="${ox}" y="${oy}" width="${boxW}" height="${boxH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);

  const cp1 = inputs.connColToRaf1 ?? { plateWidthMm: 220, plateHeightMm: 620, plateThkMm: 20, boltDiaMm: 20, boltCount: 12 };
  const sp1 = inputs.connRaf1ToRaf2 ?? { plateWidthMm: 210, plateHeightMm: 560, plateThkMm: 18, boltDiaMm: 20, boltCount: 10 };
  const sp2 = inputs.connRaf2ToCenter ?? { plateWidthMm: 200, plateHeightMm: 500, plateThkMm: 16, boltDiaMm: 16, boltCount: 8 };
  const stfThk = inputs.stiffenerThkMm ?? 10;

  const leftColW = Math.round(boxW * 0.56);
  const halfH = Math.round(boxH * 0.50);

  // Helper to draw Horizontal End-Plate (like DETAIL OF CP-1 and DETAIL OF CP-2 in AP-02!)
  const drawHorizPlate = (px0: number, py0: number, pw: number, ph: number, title: string, spec: ConnectionPlateSpec) => {
    els.push(
      cadSpecBox(px0 + 12, py0 + 12, [`BOLT DIA. - Ø ${spec.boltDiaMm} mm`, `HOLE DIA. - Ø ${spec.boltDiaMm + 2} mm`, `PLT. THK. - ${spec.plateThkMm} mm`], pal, 108)
    );
    const pW = Math.min(200, pw - 56);
    const pH = 72;
    const x = px0 + (pw - pW) / 2 - 4;
    const y = py0 + ph * 0.56 - pH / 2 + 12;
    const pcx = x + pW / 2;
    const pcy = y + pH / 2;

    els.push(`<rect x="${x}" y="${y}" width="${pW}" height="${pH}" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1.5"/>`);
    // Web & Flanges inside plate
    els.push(`<rect x="${x + 26}" y="${y + 10}" width="5" height="${pH - 20}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
    els.push(`<rect x="${x + pW - 31}" y="${y + 10}" width="5" height="${pH - 20}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
    els.push(`<rect x="${x + 31}" y="${pcy - 2}" width="${pW - 62}" height="4" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);

    // 2 rows × N columns of bolt holes
    const cols = Math.max(4, Math.min(6, Math.ceil(spec.boltCount / 2)));
    const xs: number[] = [];
    for (let c = 0; c < cols; c++) {
      const bx = x + 16 + (c / (cols - 1)) * (pW - 32);
      xs.push(bx);
      els.push(cadBoltHole(bx, y + 16, 2.5, pal));
      els.push(cadBoltHole(bx, y + pH - 16, 2.5, pal));
    }

    els.push(cadDimH(x, x + pW, y - 20, `${spec.plateHeightMm}`, pal, { extFromY: y, fontSize: 6.6 }));
    els.push(cadDimH(x, xs[0], y - 9, '50', pal, { fontSize: 5.5 }));
    for (let c = 0; c < xs.length - 1; c++) {
      const segMm = Math.round((spec.plateHeightMm - 100) / (cols - 1));
      els.push(cadDimH(xs[c], xs[c + 1], y - 9, `${segMm}`, pal, { fontSize: 5.5 }));
    }
    els.push(cadDimH(xs[xs.length - 1], x + pW, y - 9, '50', pal, { fontSize: 5.5 }));

    els.push(cadDimV(x + pW + 14, y, y + pH, `${spec.plateWidthMm}`, pal, { extFromX: x + pW, side: 'right', fontSize: 6.4 }));
    if (inputs.includeWebStiffeners ?? true) {
      els.push(cadLeader(pcx, y + pH - 8, pcx + 12, y + pH + 22, 16, [`STIFFENER ${stfThk}mm Thk. (TYP)`], pal, { fontSize: 6 }));
    }
    els.push(cadUnderlinedTitle(px0 + pw / 2, py0 + ph - 10, title, pal, 8.2));
  };

  drawHorizPlate(ox, oy, leftColW, halfH, 'DETAIL OF CP-1', cp1);
  els.push(`<line x1="${ox}" y1="${oy + halfH}" x2="${ox + leftColW}" y2="${oy + halfH}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  drawHorizPlate(ox, oy + halfH, leftColW, boxH - halfH, res.rafterChain.includeCenterRafter ? 'DETAIL OF SP-2' : 'DETAIL OF CP-2', sp2);

  // Right Sub-column: Tall Vertical Splice Plate DETAIL OF SP-1
  const sx0 = ox + leftColW;
  const sw = boxW - leftColW;
  els.push(`<line x1="${sx0}" y1="${oy}" x2="${sx0}" y2="${oy + boxH}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
  els.push(
    cadSpecBox(sx0 + 12, oy + 12, [`BOLT DIA. - Ø ${sp1.boltDiaMm} mm`, `HOLE DIA. - Ø ${sp1.boltDiaMm + 2} mm`, `PLT. THK. - ${sp1.plateThkMm} mm`], pal, 108)
  );
  const pW = 68;
  const pH = Math.min(250, boxH - 180);
  const px = sx0 + sw * 0.56 - pW / 2;
  const py = oy + 116;
  const pcx = px + pW / 2;
  els.push(`<rect x="${px}" y="${py}" width="${pW}" height="${pH}" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1.5"/>`);
  els.push(`<rect x="${px + 10}" y="${py + 26}" width="${pW - 20}" height="5" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
  els.push(`<rect x="${px + 10}" y="${py + pH - 31}" width="${pW - 20}" height="5" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
  els.push(`<rect x="${pcx - 2}" y="${py + 31}" width="4" height="${pH - 62}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);

  const rows = Math.max(4, Math.min(7, Math.ceil(sp1.boltCount / 2)));
  const boltYs: number[] = [];
  for (let r = 0; r < rows; r++) {
    const by = py + 14 + (r / (rows - 1)) * (pH - 28);
    boltYs.push(by);
    els.push(cadBoltHole(px + 16, by, 2.5, pal));
    els.push(cadBoltHole(px + pW - 16, by, 2.5, pal));
  }
  els.push(cadDimH(px, px + pW, py - 14, `${sp1.plateWidthMm}`, pal, { extFromY: py, fontSize: 6.5 }));
  els.push(cadDimV(px + pW + 22, py, py + pH, `${sp1.plateHeightMm}`, pal, { extFromX: px + pW, side: 'right', fontSize: 6.5 }));
  const pitchH = Math.round((sp1.plateHeightMm - 90) / (rows - 1));
  for (let r = 0; r < boltYs.length - 1; r++) {
    els.push(cadDimV(px + pW + 9, boltYs[r], boltYs[r + 1], `${pitchH}`, pal, { side: 'right', fontSize: 5.4 }));
  }
  if (inputs.includeWebStiffeners ?? true) {
    els.push(cadLeader(pcx, py + 18, px - 10, py + 54, -22, [`STIFFENER ${stfThk}mm Thk.`, `(TYP)`], pal, { fontSize: 6 }));
  }
  els.push(cadUnderlinedTitle(sx0 + sw / 2, oy + boxH - 10, 'DETAIL OF SP-1', pal, 8.5));

  return els.join('\n');
}

function renderRakerAngleDetailsColumn(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const topH = Math.round((boxH - 8) * 0.52);
  const botH = boxH - 8 - topH;
  const botY = oy + topH + 8;
  const rakerProfile = res.flangeBracing.profile;

  // TOP: TYPICAL RAKER ANGLE DETAILS (INTERIOR RAFTER)
  els.push(`<rect x="${ox}" y="${oy}" width="${boxW}" height="${topH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const cx1 = ox + boxW * 0.50;
  const purlinY = oy + 66;
  const rafTopY = purlinY + 34;
  const rafBotY = rafTopY + 86;

  els.push(`<rect x="${cx1 - 96}" y="${rafTopY}" width="192" height="7" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${cx1 - 96}" y="${rafBotY}" width="192" height="7" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${cx1 - 4}" y="${rafTopY + 7}" width="8" height="${rafBotY - rafTopY - 7}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1"/>`);

  els.push(`<polyline points="${cx1 - 180},${purlinY + 12} ${cx1 + 180},${purlinY + 12}" fill="none" stroke="${pal.purlin}" stroke-width="2.2"/>`);
  els.push(`<polyline points="${cx1 - 180},${purlinY + 30} ${cx1 + 180},${purlinY + 30}" fill="none" stroke="${pal.purlin}" stroke-width="1.3" stroke-dasharray="5 3"/>`);
  els.push(`<rect x="${cx1 - 14}" y="${purlinY + 4}" width="28" height="30" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<rect x="${cx1 - 30}" y="${rafBotY - 12}" width="60" height="19" fill="${pal.colFill}" fill-opacity="0.4" stroke="${pal.heavy}" stroke-width="1"/>`);

  const lapL = cx1 - 86;
  const lapR = cx1 + 86;
  els.push(`<line x1="${lapL}" y1="${purlinY + 18}" x2="${cx1 - 14}" y2="${rafBotY - 3}" stroke="${pal.heavy}" stroke-width="2.6"/>`);
  els.push(`<line x1="${lapR}" y1="${purlinY + 18}" x2="${cx1 + 14}" y2="${rafBotY - 3}" stroke="${pal.heavy}" stroke-width="2.6"/>`);
  for (const [bx, by] of [[lapL, purlinY + 18], [lapL + 12, purlinY + 26], [lapR, purlinY + 18], [lapR - 12, purlinY + 26], [cx1 - 14, rafBotY - 3], [cx1 + 14, rafBotY - 3]]) {
    els.push(`<circle cx="${bx}" cy="${by}" r="2.2" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.6"/>`);
  }
  els.push(cadDimH(lapL, cx1, purlinY + 46, '395 (LAP)', pal, { fontSize: 6.2 }));
  els.push(cadDimH(cx1, lapR, purlinY + 46, '395 (LAP)', pal, { fontSize: 6.2 }));

  els.push(cadLeader(cx1 + 10, purlinY + 8, cx1 + 48, purlinY - 26, 26, ['4Nos.-12Ø BOLT(Gr.8.8)', 'W/14Ø HOLES', 'CLEAT PLATE 6mm Thk.'], pal, { fontSize: 6.1 }));
  els.push(cadLeader(cx1 + 108, purlinY + 12, cx1 + 142, purlinY + 26, 18, ['Z-PURLIN (TYP.)'], pal, { fontSize: 6.1 }));
  if (inputs.includeWebStiffeners ?? true) {
    els.push(cadLeader(cx1 - 6, rafTopY + 18, cx1 - 66, purlinY - 24, -24, ['STIFFENER', `100×${inputs.stiffenerThkMm ?? 8}mm Thk.`], pal, { fontSize: 6.1 }));
  }
  els.push(cadLeader(lapL + 6, purlinY + 22, lapL - 42, purlinY + 6, -24, ['2Nos.-12Ø BOLT(Gr.8.8)', 'W/14Ø HOLES (TYP.)'], pal, { fontSize: 6 }));
  els.push(cadLeader(cx1 - 50, rafTopY + 46, cx1 - 98, rafBotY + 4, -26, ['RAKER ANGLE', `${rakerProfile} (TYP.)`, '1Nos.-12Ø BOLT(Gr.8.8) ON EACH END'], pal, { fontSize: 6 }));
  els.push(cadLeader(cx1 + 22, rafBotY - 4, cx1 + 60, rafBotY + 6, 22, ['GUSSET PLATE 6mm Thk.', 'RAFTER BOTTOM FLANGE'], pal, { fontSize: 6 }));
  els.push(cadUnderlinedTitle(ox + boxW / 2, oy + topH - 12, 'TYPICAL RAKER ANGLE DETAILS', pal, 8.6));

  // BOTTOM: TYPICAL RAKER ANGLE DETAIL @ ENDBAY
  els.push(`<rect x="${ox}" y="${botY}" width="${boxW}" height="${botH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const cx2 = ox + boxW * 0.48;
  const p2Y = botY + 58;
  const r2TopY = p2Y + 34;
  const r2BotY = r2TopY + 80;

  els.push(`<rect x="${cx2 - 74}" y="${r2TopY}" width="148" height="7" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${cx2 - 74}" y="${r2BotY}" width="148" height="7" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${cx2 - 4}" y="${r2TopY + 7}" width="8" height="${r2BotY - r2TopY - 7}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<polyline points="${cx2 - 110},${p2Y + 12} ${cx2 + 130},${p2Y + 12}" fill="none" stroke="${pal.purlin}" stroke-width="2.2"/>`);
  els.push(`<rect x="${cx2 - 14}" y="${p2Y + 4}" width="28" height="30" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<rect x="${cx2 - 22}" y="${r2BotY - 12}" width="44" height="19" fill="${pal.colFill}" fill-opacity="0.4" stroke="${pal.heavy}" stroke-width="1"/>`);

  els.push(`<line x1="${cx2 + 82}" y1="${p2Y + 18}" x2="${cx2 + 12}" y2="${r2BotY - 3}" stroke="${pal.heavy}" stroke-width="2.6"/>`);
  els.push(`<circle cx="${cx2 + 82}" cy="${p2Y + 18}" r="2.2" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.6"/>`);
  els.push(`<circle cx="${cx2 + 12}" cy="${r2BotY - 3}" r="2.2" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.6"/>`);

  els.push(cadLeader(cx2 - 4, p2Y + 12, cx2 - 44, p2Y - 22, -24, ['4Nos.-12Ø BOLT(Gr.8.8)', 'W/14Ø HOLES', 'CLEAT PLATE 6mm Thk.'], pal, { fontSize: 6 }));
  els.push(cadLeader(cx2 + 94, p2Y + 12, cx2 + 124, p2Y - 16, 18, ['Z-PURLIN (TYP.)', `${inputs.purlinProfile}`], pal, { fontSize: 6 }));
  els.push(cadLeader(cx2 + 54, p2Y + 42, cx2 + 96, p2Y + 48, 20, ['RAKER ANGLE', `${rakerProfile} (TYP.)`], pal, { fontSize: 6 }));
  els.push(cadLeader(cx2 + 16, r2BotY - 4, cx2 + 58, r2BotY + 8, 20, ['GUSSET PLATE 6mm Thk.', '1Nos.-12Ø BOLT(Gr.8.8)'], pal, { fontSize: 6 }));
  els.push(cadUnderlinedTitle(ox + boxW / 2, botY + botH - 12, 'TYPICAL RAKER ANGLE DETAIL @ ENDBAY', pal, 8.6));

  return els.join('\n');
}
