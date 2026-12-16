import { isMonoSlopeFrame } from '../../engine/pebCalculator';
import type { EstimationResult, ProjectInputs } from '../../types/peb';
import {
  CAD_FONT,
  cadDimH,
  cadDimV,
  cadGridBubble,
  cadLeader,
  cadUnderlinedTitle,
  esc,
  getColumnGridLinesM,
  type CadPalette,
} from './cadPrimitives';

/**
 * Vertical Engineering Plan (Width A..G horizontal, Length 1..N vertical)
 * Matching AP-03 (RAFTER, TIE BEAM & BRACING LAYOUT) and AP-04 (PURLIN & SAG ROD LAYOUT).
 */
export function renderVerticalPlanPanel(
  mode: 'bracing_plan' | 'purlin_plan',
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const els: string[] = [];
  const W = res.effectiveTotalWidthM;
  const mainW = inputs.width;
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const colLines = getColumnGridLinesM(inputs, res);
  const isMono = isMonoSlopeFrame(inputs.frameType);

  const padLeft = 92;
  const padRight = 56;
  const padTop = 34;
  const padBot = 108;
  const availW = w - padLeft - padRight;
  const availH = h - padTop - padBot;

  const scale = Math.min(availW / W, availH / L);
  const drawW = Math.max(availW * 0.62, W * scale);
  const drawH = Math.max(availH * 0.62, L * scale);
  const sx = ox + padLeft + (availW - drawW) / 2;
  const sy = oy + padTop + (availH - drawH) / 2;

  const wallOffsetPx = 5;
  const wallOutMm = inputs.includeDadoWall ? Math.round((inputs.dadoWallThkMm || 230) * 2) : 450;

  // Perimeter Wall / Eave Outline
  els.push(
    `<rect x="${sx - wallOffsetPx}" y="${sy - wallOffsetPx}" width="${drawW + wallOffsetPx * 2}" height="${drawH + wallOffsetPx * 2}" fill="none" stroke="${pal.dado}" stroke-width="0.9"/>`
  );
  els.push(
    `<rect x="${sx}" y="${sy}" width="${drawW}" height="${drawH}" fill="none" stroke="${pal.heavy}" stroke-width="1.5"/>`
  );

  // Horizontal Grid Lines (1..bays+1 from bottom to top) + Left Chain Dims
  const bayMm = Math.round(res.baySpacingM * 1000);
  for (let i = 0; i <= bays; i++) {
    const gy = sy + drawH - (i / bays) * drawH;
    els.push(
      `<line x1="${sx - 18}" y1="${gy}" x2="${sx + drawW + 14}" y2="${gy}" stroke="${pal.grid}" stroke-width="0.65" stroke-dasharray="9 3 2 3"/>`
    );
    // Main Frame Rafter Line along Grid
    const isGable = i === 0 || i === bays;
    els.push(
      `<line x1="${sx}" y1="${gy}" x2="${sx + drawW}" y2="${gy}" stroke="${pal.heavy}" stroke-width="${isGable ? 1.4 : 2}"/>`
    );
    if (mode === 'bracing_plan') {
      const label = isGable ? 'GABLE END RAFTER' : 'MAIN RAFTER';
      els.push(
        `<text x="${sx + drawW * 0.52}" y="${gy - 3}" text-anchor="middle" fill="${pal.ink}" font-size="6.1" font-weight="700" font-family="${CAD_FONT}" style="paint-order:stroke;stroke:${pal.bg};stroke-width:2.5px">${label}</text>`
      );
    }
    if (bays <= 18 || i % 2 === 0 || isGable) {
      els.push(cadGridBubble(sx - 66, gy, String(i + 1), pal, 8));
    }
    if (i < bays && (bays <= 16 || i % 2 === 0)) {
      const nextGy = sy + drawH - ((i + 1) / bays) * drawH;
      els.push(cadDimV(sx - 20, nextGy, gy, `${bayMm}`, pal, { side: 'left', fontSize: 6.6 }));
    }
  }
  els.push(cadDimV(sx - 20, sy + drawH, sy + drawH + wallOffsetPx, `${wallOutMm}`, pal, { side: 'left', fontSize: 5.8 }));
  els.push(cadDimV(sx - 20, sy - wallOffsetPx, sy, `${wallOutMm}`, pal, { side: 'left', fontSize: 5.8 }));

  // Vertical Grid Lines (A, B, C...) + Bottom Chain Dims
  for (let c = 0; c < colLines.length; c++) {
    const cl = colLines[c];
    const gx = sx + (cl.x / W) * drawW;
    els.push(
      `<line x1="${gx}" y1="${sy - 12}" x2="${gx}" y2="${sy + drawH + 18}" stroke="${pal.grid}" stroke-width="0.65" stroke-dasharray="9 3 2 3"/>`
    );
    els.push(cadGridBubble(gx, sy + drawH + 66, cl.label, pal, 8));
    if (c < colLines.length - 1) {
      const nextGx = sx + (colLines[c + 1].x / W) * drawW;
      const segMm = Math.round((colLines[c + 1].x - cl.x) * 1000);
      els.push(cadDimH(gx, nextGx, sy + drawH + 20, `${segMm}`, pal, { fontSize: 6.6 }));
    }
  }
  els.push(cadDimH(sx - wallOffsetPx, sx, sy + drawH + 20, `${wallOutMm}`, pal, { fontSize: 5.8 }));
  els.push(cadDimH(sx + drawW, sx + drawW + wallOffsetPx, sy + drawH + 20, `${wallOutMm}`, pal, { fontSize: 5.8 }));

  // Overall C/C & O/O Dimensions
  const totalColsMm = Math.round(W * 1000);
  const totalLenMm = Math.round(L * 1000);
  els.push(cadDimV(sx - 36, sy, sy + drawH, `${totalLenMm} c/c of steel column`, pal, { side: 'left', fontSize: 6.9 }));
  els.push(cadDimV(sx - 50, sy - wallOffsetPx, sy + drawH + wallOffsetPx, `${totalLenMm + wallOutMm * 2} o/o of wall line`, pal, { side: 'left', fontSize: 6.9 }));
  els.push(cadDimH(sx, sx + drawW, sy + drawH + 35, `${totalColsMm} c/c of steel column`, pal, { fontSize: 6.9 }));
  els.push(cadDimH(sx - wallOffsetPx, sx + drawW + wallOffsetPx, sy + drawH + 49, `${totalColsMm + wallOutMm * 2} o/o of wall line`, pal, { fontSize: 6.9 }));

  // C/L of Ridge (Vertical Centerline)
  const ridgeX = sx + ((mainW / 2) / W) * drawW;
  if (!isMono) {
    els.push(`<line x1="${ridgeX}" y1="${sy - 6}" x2="${ridgeX}" y2="${sy + drawH + 6}" stroke="${pal.heavy}" stroke-width="1.1" stroke-dasharray="9 3 2 3"/>`);
    els.push(`<text x="${ridgeX + 4}" y="${sy + 26}" fill="${pal.ink}" font-size="6.1" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${ridgeX + 4} ${sy + 26})">C/L OF RIDGE</text>`);
  }

  if (mode === 'bracing_plan') {
    // Separate Eave Struts (C-Section at Eaves) & Longitudinal Pipe/Tube Tie Beams (NOT C-Purlin!)
    const includeEave = Boolean(inputs.includeEaveStruts ?? true);
    if (includeEave) {
      for (const ex of [sx, sx + drawW]) {
        els.push(`<line x1="${ex}" y1="${sy}" x2="${ex}" y2="${sy + drawH}" stroke="${pal.purlin}" stroke-width="1.8"/>`);
      }
      els.push(
        `<text x="${sx + 6}" y="${sy + drawH * 0.85}" text-anchor="middle" fill="${pal.dim}" font-size="5.3" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${sx + 6} ${sy + drawH * 0.85})">EAVE STRUT ${esc(inputs.eaveStrutProfile)}</text>`
      );
    }
    const includeTie = Boolean(inputs.includeTieBeams ?? true);
    if (includeTie) {
      const tbLabel = inputs.tieBeamMode === 'custom' ? (inputs.tieBeamCustomSpec || 'SHS 100×100×4') : (inputs.tieBeamSection || 'CHS 114.3X4.5');
      const interTie = Math.max(0, Math.min(6, Math.round(inputs.intermediateTieBeamLines ?? 2)));
      const strutLines = Math.max(2, 2 + res.interiorColumnLines + interTie);
      for (let s = 0; s < strutLines; s++) {
        const tx = sx + (s / (strutLines - 1)) * drawW;
        els.push(`<line x1="${tx}" y1="${sy}" x2="${tx}" y2="${sy + drawH}" stroke="${pal.accent}" stroke-width="1.5" stroke-dasharray="6 2"/>`);
        if (s > 0 && s < strutLines - 1) {
          els.push(
            `<text x="${tx - 3}" y="${sy + drawH * 0.45}" text-anchor="middle" fill="${pal.accent}" font-size="5.5" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${tx - 3} ${sy + drawH * 0.45})">PIPE TIE ${esc(tbLabel)}</text>`
          );
        }
      }
    }

    // X-Bracing Bays (Roof + Wall)
    const segs = Math.max(2, Math.round(W / 6));
    for (let idx = 0; idx < res.resolvedBracings.length; idx++) {
      const br = res.resolvedBracings[idx];
      const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
      const yBot = sy + drawH - (bi / bays) * drawH;
      const yTop = sy + drawH - ((bi + 1) / bays) * drawH;
      const hasRoof = br.location === 'roof_and_walls' || br.location === 'roof_only';
      const hasLeft = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'left_wall';
      const hasRight = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'right_wall';

      if (hasRoof) {
        for (let s = 0; s < segs; s++) {
          const x1 = sx + (s / segs) * drawW;
          const x2 = sx + ((s + 1) / segs) * drawW;
          els.push(`<line x1="${x1}" y1="${yBot}" x2="${x2}" y2="${yTop}" stroke="${pal.bracing}" stroke-width="1.35"/>`);
          els.push(`<line x1="${x1}" y1="${yTop}" x2="${x2}" y2="${yBot}" stroke="${pal.bracing}" stroke-width="1.35"/>`);
        }
        els.push(
          cadLeader(sx + drawW * 0.25, (yBot + yTop) / 2, sx + drawW * 0.28, (yBot + yTop) / 2 - 14, 16, ['ROOF BRACING', `${br.section} (TYP)`], pal, { fontSize: 5.8, color: pal.bracing })
        );
      }
      if (hasLeft) {
        els.push(`<line x1="${sx - 3}" y1="${yBot}" x2="${sx - 3}" y2="${yTop}" stroke="${pal.bracing}" stroke-width="2.2"/>`);
        els.push(`<text x="${sx - 8}" y="${(yBot + yTop) / 2}" text-anchor="middle" fill="${pal.bracing}" font-size="5.6" font-weight="800" font-family="${CAD_FONT}" transform="rotate(-90 ${sx - 8} ${(yBot + yTop) / 2})">X-BRACING WALL</text>`);
      }
      if (hasRight) {
        els.push(`<line x1="${sx + drawW + 3}" y1="${yBot}" x2="${sx + drawW + 3}" y2="${yTop}" stroke="${pal.bracing}" stroke-width="2.2"/>`);
        els.push(`<text x="${sx + drawW + 10}" y="${(yBot + yTop) / 2}" text-anchor="middle" fill="${pal.bracing}" font-size="5.6" font-weight="800" font-family="${CAD_FONT}" transform="rotate(-90 ${sx + drawW + 10} ${(yBot + yTop) / 2})">X-BRACING WALL</text>`);
      }
    }

    // Wind Columns & Staircases in Vertical Plan
    if (res.windColumnSummary.enabled && res.windColumnSummary.perGableCount > 0) {
      const wcN = res.windColumnSummary.perGableCount;
      for (const gy of [sy, sy + drawH]) {
        for (let wIdx = 1; wIdx <= wcN; wIdx++) {
          const wx = sx + ((wIdx / (wcN + 1)) * mainW / W) * drawW;
          els.push(`<rect x="${wx - 3}" y="${gy - 3}" width="6" height="6" fill="${pal.accent}" stroke="${pal.heavy}" stroke-width="0.8"/>`);
        }
      }
    }
    if (res.staircaseSummary.enabled) {
      for (const st of inputs.staircases ?? []) {
        const bi = Math.min(bays, Math.max(1, st.bayIndex)) - 1;
        const cy = sy + drawH - ((bi + 0.5) / bays) * drawH;
        const cx =
          st.position === 'left_bay' || st.position === 'front_left'
            ? sx + drawW * 0.16
            : st.position === 'right_bay' || st.position === 'rear_right'
            ? sx + drawW * 0.84
            : sx + drawW * 0.5;
        const sw = Math.max(14, st.stairWidthM * scale * 1.4);
        const sl = Math.max(18, res.baySpacingM * scale * 0.65);
        els.push(`<rect x="${cx - sw / 2}" y="${cy - sl / 2}" width="${sw}" height="${sl}" fill="${pal.shutter}" fill-opacity="0.16" stroke="${pal.shutter}" stroke-width="1.1"/>`);
        for (let t = 1; t <= 6; t++) {
          const ty = cy - sl / 2 + (t / 7) * sl;
          els.push(`<line x1="${cx - sw / 2}" y1="${ty}" x2="${cx + sw / 2}" y2="${ty}" stroke="${pal.shutter}" stroke-width="0.65"/>`);
        }
        els.push(`<text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="${pal.shutter}" font-size="5.5" font-weight="800" font-family="${CAD_FONT}">${esc(st.label)} (${st.stepsPerFloor}T)</text>`);
      }
    }

    const planTitle =
      inputs.buildingType === 'decking' && !inputs.includeRoofCladding
        ? 'DECKING FLOOR BEAMS, STAIRCASE & BRACING PLAN'
        : Boolean(inputs.includeTieBeams ?? true)
        ? 'RAFTER, TIE BEAM & BRACING LAYOUT'
        : 'RAFTER & X-BRACING LAYOUT (NO TIE BEAM)';
    els.push(cadUnderlinedTitle(ox + w / 2, oy + h - 12, planTitle, pal, 9.5));
  } else {
    // PURLIN & SAG ROD LAYOUT (Vertical Z-Purlins + Horizontal Sag Rods + Lap Dimensions on Right)
    const purlinLines = Math.max(6, Math.ceil(W / Math.max(0.9, inputs.purlinSpacingM)));
    const includeLaps = Boolean(inputs.includePurlinLapping ?? true);
    const lapMm = inputs.purlinLapLengthMm ?? 600;
    const sagRows = inputs.sagRodRowsPerBay ?? 2;
    const sagDia = inputs.sagRodDiaMm ?? 12;

    for (let p = 1; p < purlinLines; p++) {
      const px = sx + (p / purlinLines) * drawW;
      els.push(`<line x1="${px}" y1="${sy}" x2="${px}" y2="${sy + drawH}" stroke="${pal.purlin}" stroke-width="1"/>`);
      if (includeLaps) {
        for (let b = 1; b < bays; b++) {
          const ly = sy + drawH - (b / bays) * drawH;
          els.push(`<rect x="${px - 1.5}" y="${ly - 4}" width="3" height="8" fill="${pal.heavy}" opacity="0.85"/>`);
        }
      }
    }

    // Sag Rods (Horizontal across bays) + Diagonal Ridge Ties (DET-1)
    for (let b = 0; b < bays; b++) {
      const bayBotY = sy + drawH - (b / bays) * drawH;
      const bayTopY = sy + drawH - ((b + 1) / bays) * drawH;
      for (let r = 1; r <= sagRows; r++) {
        const sgy = bayBotY + (r / (sagRows + 1)) * (bayTopY - bayBotY);
        els.push(`<line x1="${sx + 4}" y1="${sgy}" x2="${sx + drawW - 4}" y2="${sgy}" stroke="${pal.dim}" stroke-width="0.8" stroke-dasharray="3 2"/>`);
        // Diagonal Ridge Tie Sag Rods
        if (!isMono) {
          const pStep = drawW / purlinLines;
          els.push(`<line x1="${ridgeX - pStep}" y1="${sgy}" x2="${ridgeX}" y2="${(sgy + bayTopY) / 2}" stroke="${pal.bracing}" stroke-width="0.8"/>`);
          els.push(`<line x1="${ridgeX + pStep}" y1="${sgy}" x2="${ridgeX}" y2="${(sgy + bayTopY) / 2}" stroke="${pal.bracing}" stroke-width="0.8"/>`);
        }
      }
      if (b === Math.floor(bays / 2)) {
        const midSagY = (bayBotY + bayTopY) / 2;
        els.push(`<text x="${sx + drawW * 0.25}" y="${midSagY - 3}" text-anchor="middle" fill="${pal.ink}" font-size="5.6" font-weight="700" font-family="${CAD_FONT}" style="paint-order:stroke;stroke:${pal.bg};stroke-width:2.5px">SAG ROD - Ø${sagDia}, ${sagRows}Nos./BAY (TYP)</text>`);
      }
    }

    // Right Margin Lap & Purlin Callouts (matching AP-04!)
    for (let b = 0; b < Math.min(bays, 6); b++) {
      const gy = sy + drawH - ((b + 0.5) / bays) * drawH;
      els.push(`<text x="${sx + drawW + 18}" y="${gy}" text-anchor="middle" fill="${pal.ink}" font-size="5.4" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${sx + drawW + 18} ${gy})">${esc(inputs.purlinProfile)} (TYP)</text>`);
      if (includeLaps && b < bays - 1) {
        const lapY = sy + drawH - ((b + 1) / bays) * drawH;
        els.push(`<text x="${sx + drawW + 8}" y="${lapY + 2}" fill="${pal.muted}" font-size="5.5" font-weight="700" font-family="${CAD_FONT}">${lapMm}</text>`);
      }
    }

    els.push(cadUnderlinedTitle(ox + w / 2, oy + h - 12, 'PURLIN & SAG ROD LAYOUT', pal, 9.5));
  }

  return els.join('\n');
}

/**
 * Dual Stacked Side Wall Elevations (GRID - A and GRID - G) matching AP-07!
 */
export function renderDualSideElevationPanel(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const halfH = Math.round((boxH - 8) / 2);

  els.push(`<rect x="${ox}" y="${oy}" width="${boxW}" height="${halfH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  els.push(renderSingleWallElevation(inputs, res, pal, ox, oy, boxW, halfH, 'A', 'left', true));

  els.push(`<rect x="${ox}" y="${oy + halfH + 8}" width="${boxW}" height="${boxH - halfH - 8}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  els.push(renderSingleWallElevation(inputs, res, pal, ox, oy + halfH + 8, boxW, boxH - halfH - 8, 'G', 'right', false));

  return els.join('\n');
}

function renderSingleWallElevation(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number,
  gridLabel: 'A' | 'G',
  wallSide: 'left' | 'right',
  reversedGrids: boolean
): string {
  const els: string[] = [];
  const L = inputs.length;
  const H = res.totalBuildingHeightM;
  const bays = Math.max(1, Math.round(inputs.bayCount));

  const padLeft = 72;
  const padRight = 64;
  const padTop = 26;
  const padBot = 52;
  const availW = boxW - padLeft - padRight;
  const availH = boxH - padTop - padBot;
  const scale = Math.min(availW / L, availH / (H + 0.8));
  const drawW = L * scale;
  const drawH = H * scale;
  const startX = ox + padLeft + (availW - drawW) / 2;
  const baseY = oy + boxH - padBot;
  const topY = baseY - drawH;

  // Ground Line
  els.push(`<rect x="${startX - 18}" y="${baseY}" width="${drawW + 36}" height="5" fill="url(#hatchEarth)" stroke="none"/>`);
  els.push(`<line x1="${startX - 20}" y1="${baseY}" x2="${startX + drawW + 20}" y2="${baseY}" stroke="${pal.ink}" stroke-width="1.2"/>`);

  // Brick Dado Wall
  const dadoH = inputs.includeDadoWall ? Math.min(H - 0.3, inputs.dadoWallHeightM) : 0;
  const dadoHpx = dadoH * scale;
  if (dadoHpx > 0) {
    els.push(`<rect x="${startX}" y="${baseY - dadoHpx}" width="${drawW}" height="${dadoHpx}" fill="url(#hatchBrick)" fill-opacity="0.4" stroke="${pal.dado}" stroke-width="1"/>`);
    els.push(`<text x="${startX + 10}" y="${baseY - dadoHpx / 2 + 2}" fill="${pal.ink}" font-size="6.3" font-weight="700" font-family="${CAD_FONT}" style="paint-order:stroke;stroke:${pal.bg};stroke-width:2.5px">${Math.round(dadoH * 1000)}mm BRICK DADO</text>`);
  }

  // Eave Strut & Columns
  els.push(`<line x1="${startX}" y1="${topY}" x2="${startX + drawW}" y2="${topY}" stroke="${pal.heavy}" stroke-width="2"/>`);
  const bayMm = Math.round(res.baySpacingM * 1000);
  const colW = Math.max(3.5, (inputs.colFlangeWidthMm / 1000) * scale);

  for (let i = 0; i <= bays; i++) {
    const x = startX + (i / bays) * drawW;
    const gridNum = reversedGrids ? bays + 1 - i : i + 1;
    els.push(`<line x1="${x}" y1="${topY - 8}" x2="${x}" y2="${baseY + 18}" stroke="${pal.grid}" stroke-width="0.6" stroke-dasharray="9 3 2 3"/>`);
    els.push(`<rect x="${x - colW / 2}" y="${topY}" width="${colW}" height="${drawH}" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.1"/>`);
    if (bays <= 20 || i % 2 === 0 || i === bays) {
      els.push(cadGridBubble(x, baseY + 26, String(gridNum), pal, 7.2));
    }
    if (i < bays && (bays <= 16 || i % 2 === 0)) {
      const nextX = startX + ((i + 1) / bays) * drawW;
      els.push(cadDimH(x, nextX, baseY + 14, `${bayMm}`, pal, { fontSize: 6 }));
    }
  }

  // Wall Girts + Lap Marks + Sag Rods (Visible independently of cladding toggle!)
  const showWallGirts = Boolean(inputs.includeWallGirts ?? inputs.includeWallCladding) && inputs.buildingType !== 'decking';
  if (showWallGirts) {
    const sheetStartY = baseY - dadoHpx;
    const sheetSpanPx = drawH - dadoHpx;
    const sagRows = inputs.sagRodRowsPerBay ?? 2;
    const sagDia = inputs.sagRodDiaMm ?? 12;

    for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
      const gy = sheetStartY - (g / (inputs.girtLinesPerWall + 1)) * sheetSpanPx;
      els.push(`<line x1="${startX}" y1="${gy}" x2="${startX + drawW}" y2="${gy}" stroke="${pal.girt}" stroke-width="1"/>`);
      if (g === inputs.girtLinesPerWall) {
        els.push(`<text x="${startX + drawW * 0.14}" y="${gy - 3}" fill="${pal.ink}" font-size="5.6" font-weight="700" font-family="${CAD_FONT}">WALL GIRT ${esc(inputs.girtProfile)} (TYP)</text>`);
      }
    }
    if ((inputs.includeSagRods ?? true) && (inputs.includeWallSagRods ?? true)) {
      for (let b = 0; b < bays; b++) {
        for (let r = 1; r <= sagRows; r++) {
          const sx = startX + ((b + r / (sagRows + 1)) / bays) * drawW;
          els.push(`<line x1="${sx}" y1="${topY}" x2="${sx}" y2="${sheetStartY}" stroke="${pal.dim}" stroke-width="0.65" stroke-dasharray="2.5 2"/>`);
        }
        if (b === Math.floor(bays / 2)) {
          const mx = startX + ((b + 0.5) / bays) * drawW;
          els.push(`<text x="${mx}" y="${(topY + sheetStartY) / 2}" text-anchor="middle" fill="${pal.ink}" font-size="5.5" font-weight="700" font-family="${CAD_FONT}" style="paint-order:stroke;stroke:${pal.bg};stroke-width:2.5px">SAG ROD - Ø${sagDia} ${sagRows}Nos./BAY (TYP)</text>`);
        }
      }
    }
  }

  // Wall X-Bracing for this Wall (Multi-Tier Vertical Bracing + Intermediate Strut)
  const wallTiers = Math.max(1, res.wallBracingTierCount || 1);
  for (const br of res.resolvedBracings) {
    const match =
      br.location === 'roof_and_walls' ||
      br.location === 'both_walls' ||
      (wallSide === 'left' && br.location === 'left_wall') ||
      (wallSide === 'right' && br.location === 'right_wall');
    if (!match) continue;
    const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
    const visualBi = reversedGrids ? bays - 1 - bi : bi;
    const x1 = startX + (visualBi / bays) * drawW;
    const x2 = startX + ((visualBi + 1) / bays) * drawW;
    for (let tr = 0; tr < wallTiers; tr++) {
      const y0 = baseY - (tr / wallTiers) * (baseY - topY);
      const y1 = baseY - ((tr + 1) / wallTiers) * (baseY - topY);
      els.push(`<line x1="${x1}" y1="${y0}" x2="${x2}" y2="${y1}" stroke="${pal.bracing}" stroke-width="1.4"/>`);
      els.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y0}" stroke="${pal.bracing}" stroke-width="1.4"/>`);
      if (tr > 0) {
        els.push(`<line x1="${x1}" y1="${y0}" x2="${x2}" y2="${y0}" stroke="${pal.accent}" stroke-width="1.6"/>`);
      }
    }
    els.push(`<text x="${(x1 + x2) / 2}" y="${topY + 11}" text-anchor="middle" fill="${pal.bracing}" font-size="5.6" font-weight="800" font-family="${CAD_FONT}">${wallTiers}T BRACING ${esc(br.section)}</text>`);
  }

  // Rolling Shutters / Doors / Windows on this Wall
  for (const sh of inputs.shutters.filter((s) => s.wall === wallSide)) {
    const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
    const visualBi = reversedGrids ? bays - 1 - bayIdx : bayIdx;
    const cx = startX + ((visualBi + 0.5) / bays) * drawW;
    const sw = Math.max(12, sh.widthM * scale);
    const sillPx = Math.max(0, sh.sillHeightM ?? 0) * scale;
    const shH = Math.min(drawH - sillPx - 2, sh.heightM * scale);
    const botY = baseY - sillPx;
    const topShY = botY - shH;
    els.push(`<rect x="${cx - sw / 2}" y="${topShY}" width="${sw}" height="${shH}" fill="${pal.shutter}" fill-opacity="0.22" stroke="${pal.shutter}" stroke-width="1.4"/>`);
    if (sh.hasCanopy) {
      els.push(`<polygon points="${cx - sw / 2 - 4},${topShY - 5} ${cx + sw / 2 + 4},${topShY - 5} ${cx + sw / 2 + 6},${topShY} ${cx - sw / 2 - 6},${topShY}" fill="${pal.shutter}" fill-opacity="0.45" stroke="${pal.heavy}" stroke-width="0.8"/>`);
    }
    els.push(`<text x="${cx}" y="${topShY - 6}" text-anchor="middle" fill="${pal.shutter}" font-size="6" font-weight="800" font-family="${CAD_FONT}">${esc(sh.label)} (${sh.widthM}×${sh.heightM}m)</text>`);
  }

  // Staircases shown on Side Wall Elevation (in Decking & Multi-Storey)
  if (res.staircaseSummary.enabled) {
    for (const st of inputs.staircases ?? []) {
      const bayIdx = Math.min(bays, Math.max(1, st.bayIndex)) - 1;
      const visualBi = reversedGrids ? bays - 1 - bayIdx : bayIdx;
      const x1 = startX + ((visualBi + 0.15) / bays) * drawW;
      const x2 = startX + ((visualBi + 0.85) / bays) * drawW;
      els.push(`<polyline points="${x1},${baseY} ${x2},${(baseY + topY) / 2} ${x1},${topY}" fill="none" stroke="${pal.shutter}" stroke-width="1.5" stroke-dasharray="4 2"/>`);
      els.push(`<text x="${(x1 + x2) / 2}" y="${(baseY + topY) / 2 - 4}" text-anchor="middle" fill="${pal.shutter}" font-size="5.6" font-weight="800" font-family="${CAD_FONT}">${esc(st.label)} (${st.stepsPerFloor} STEPS/FL)</text>`);
    }
  }

  els.push(cadDimV(startX - 20, baseY, topY, `${Math.round(H * 1000)}`, pal, { side: 'left', fontSize: 6.4 }));
  els.push(cadUnderlinedTitle(ox + boxW / 2, oy + boxH - 8, `SIDE WALL ELEVATION ALONG GRID - ${gridLabel}`, pal, 8.6));

  return els.join('\n');
}

export function renderPlanViewport(
  mode: 'gad_roof' | 'bracing_plan' | 'purlin_plan',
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
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const isMono = isMonoSlopeFrame(inputs.frameType);
  const isMultiGable = inputs.frameType === 'multi_gable';
  const gableCount = isMultiGable ? Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2))) : 1;

  const padLeft = compact ? 64 : 84;
  const padRight = compact ? 54 : 76;
  const padTop = compact ? 42 : 52;
  const padBot = compact ? 64 : 82;

  const availW = boxW - padLeft - padRight;
  const availH = boxH - padTop - padBot;
  const scale = Math.min(availW / L, availH / W);
  const drawW = L * scale;
  const drawH = W * scale;
  const startX = ox + padLeft + (availW - drawW) / 2;
  const startY = oy + padTop + (availH - drawH) / 2;

  const bayMm = Math.round(res.baySpacingM * 1000);
  for (let i = 0; i <= bays; i++) {
    const x = startX + (i / bays) * drawW;
    els.push(`<line x1="${x}" y1="${startY - 18}" x2="${x}" y2="${startY + drawH + 18}" stroke="${pal.grid}" stroke-width="0.65" stroke-dasharray="9 3 2 3"/>`);
    els.push(`<line x1="${x}" y1="${startY}" x2="${x}" y2="${startY + drawH}" stroke="${pal.rafter}" stroke-width="${i === 0 || i === bays ? 1.5 : 2.1}"/>`);
    if (bays <= 22 || i % 2 === 0 || i === bays) {
      els.push(cadGridBubble(x, startY - 26, String(i + 1), pal, compact ? 7.2 : 8.2));
    }
    if (i < bays && (bays <= 16 || i % 2 === 0)) {
      const nextX = startX + ((i + 1) / bays) * drawW;
      els.push(cadDimH(x, nextX, startY + drawH + 18, `${bayMm}`, pal, { fontSize: compact ? 6 : 6.8 }));
    }
  }

  const colLines = getColumnGridLinesM(inputs, res);
  for (let c = 0; c < colLines.length; c++) {
    const cl = colLines[c];
    const gy = startY + (cl.x / W) * drawH;
    els.push(`<line x1="${startX - 18}" y1="${gy}" x2="${startX + drawW + 18}" y2="${gy}" stroke="${pal.grid}" stroke-width="0.65" stroke-dasharray="9 3 2 3"/>`);
    els.push(cadGridBubble(startX - 28, gy, cl.label, pal, compact ? 7.2 : 8.2));
    if (c < colLines.length - 1) {
      const nextGy = startY + (colLines[c + 1].x / W) * drawH;
      const segMm = Math.round((colLines[c + 1].x - cl.x) * 1000);
      els.push(cadDimV(startX + drawW + 18, gy, nextGy, `${segMm}`, pal, { side: 'right', fontSize: compact ? 6 : 6.8 }));
    }
  }

  els.push(`<rect x="${startX}" y="${startY}" width="${drawW}" height="${drawH}" fill="none" stroke="${pal.heavy}" stroke-width="1.6"/>`);
  for (let i = 0; i <= bays; i++) {
    const cx = startX + (i / bays) * drawW;
    for (const cl of colLines) {
      const cy = startY + (cl.x / W) * drawH;
      els.push(`<rect x="${cx - 3.2}" y="${cy - 2.6}" width="6.4" height="5.2" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="0.8"/>`);
    }
  }

  const isDeckNoRoof = inputs.buildingType === 'decking' && !inputs.includeRoofCladding;
  if (mode === 'gad_roof' && !isDeckNoRoof && inputs.includeRoofCladding) {
    els.push(`<rect x="${startX}" y="${startY}" width="${drawW}" height="${drawH}" fill="${inputs.roofSheetColor}" fill-opacity="${pal.theme === 'print' ? '0.07' : '0.18'}" stroke="none"/>`);
    const ribStep = Math.max(5, 0.45 * scale);
    for (let rx = startX + ribStep; rx < startX + drawW; rx += ribStep) {
      els.push(`<line x1="${rx.toFixed(1)}" y1="${startY}" x2="${rx.toFixed(1)}" y2="${startY + drawH}" stroke="${pal.grid}" stroke-opacity="0.22" stroke-width="0.45"/>`);
    }
    // Polycarbonate Skylight Sheets on GAD Plan (Only when enabled!)
    if ((inputs.includeSkylights ?? true) && inputs.skylightCount > 0) {
      const skyN = Math.min(24, inputs.skylightCount);
      const align = inputs.skylightAlignment ?? 'staggered';
      const skySide = inputs.skylightSide ?? 'both_slopes';
      for (let s = 0; s < skyN; s++) {
        const sx = startX + ((s + 0.5) / skyN) * drawW;
        const sideSign =
          skySide === 'left_slope' ? -1 : skySide === 'right_slope' ? 1 : s % 2 === 0 ? -1 : 1;
        const distFrac = align === 'eave_line' ? 0.38 : align === 'ridge_line' ? 0.14 : 0.25;
        const sy = startY + ((0.5 + sideSign * distFrac) * mainW / W) * drawH;
        els.push(`<rect x="${sx - 5}" y="${sy - 3}" width="10" height="6" fill="#38bdf8" fill-opacity="0.45" stroke="#0284c7" stroke-width="0.75"/>`);
      }
    }
  }

  if (!isMono) {
    if (isMultiGable) {
      for (let g = 0; g < gableCount; g++) {
        const ridgeX = ((g + 0.5) / gableCount) * mainW;
        const ry = startY + (ridgeX / W) * drawH;
        els.push(`<line x1="${startX}" y1="${ry}" x2="${startX + drawW}" y2="${ry}" stroke="${pal.heavy}" stroke-width="1.2" stroke-dasharray="8 3 2 3"/>`);
        els.push(`<text x="${startX + 8}" y="${ry - 4}" fill="${pal.ink}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">C/L RIDGE ${g + 1}</text>`);
      }
    } else {
      const ry = startY + ((mainW / 2) / W) * drawH;
      els.push(`<line x1="${startX}" y1="${ry}" x2="${startX + drawW}" y2="${ry}" stroke="${pal.heavy}" stroke-width="1.2" stroke-dasharray="8 3 2 3"/>`);
      els.push(`<text x="${startX + drawW - 8}" y="${ry - 4}" text-anchor="end" fill="${pal.ink}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">C/L OF RIDGE</text>`);
    }
  }

  if (res.roofMonitor.enabled) {
    const monWpx = (res.roofMonitor.widthM / W) * drawH;
    const monLpx = (res.roofMonitor.lengthM / L) * drawW;
    const monX = startX + (drawW - monLpx) / 2;
    const ridgeCenterY = startY + ((mainW / 2) / W) * drawH;
    els.push(`<rect x="${monX}" y="${ridgeCenterY - monWpx / 2}" width="${monLpx}" height="${monWpx}" fill="${pal.monitor}" fill-opacity="0.16" stroke="${pal.monitor}" stroke-width="1.4"/>`);
    els.push(`<text x="${monX + monLpx / 2}" y="${ridgeCenterY + 3}" text-anchor="middle" fill="${pal.monitor}" font-size="7.2" font-weight="800" font-family="${CAD_FONT}">ROOF MONITOR (${res.roofMonitor.widthM}m × ${res.roofMonitor.heightM}m H)</text>`);
  }

  if (inputs.includeRoofCladding) {
    if (inputs.gutterLeft) {
      els.push(`<rect x="${startX}" y="${startY - 5}" width="${drawW}" height="5" fill="${pal.accent}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="0.8"/>`);
    }
    if (inputs.gutterRight) {
      els.push(`<rect x="${startX}" y="${startY + drawH}" width="${drawW}" height="5" fill="${pal.accent}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="0.8"/>`);
    }
  }

  if (mode === 'gad_roof' || mode === 'purlin_plan') {
    const purlinLines = Math.max(4, Math.ceil(W / Math.max(0.8, inputs.purlinSpacingM)));
    for (let p = 1; p < purlinLines; p++) {
      const py = startY + (p / purlinLines) * drawH;
      els.push(`<line x1="${startX}" y1="${py}" x2="${startX + drawW}" y2="${py}" stroke="${pal.purlin}" stroke-width="0.75" opacity="0.88"/>`);
    }
    if (inputs.includeSagRods ?? true) {
      const sagRows = inputs.sagRodRowsPerBay ?? 2;
      for (let b = 0; b < bays; b++) {
        for (let r = 1; r <= sagRows; r++) {
          const sx = startX + ((b + r / (sagRows + 1)) / bays) * drawW;
          els.push(`<line x1="${sx}" y1="${startY + 3}" x2="${sx}" y2="${startY + drawH - 3}" stroke="${pal.dim}" stroke-width="0.65" stroke-dasharray="3 2"/>`);
        }
      }
    }
  }

  if (res.resolvedTurboVents.length > 0 && !isDeckNoRoof) {
    for (const tv of res.resolvedTurboVents.slice(0, 32)) {
      const bi = Math.min(bays, Math.max(1, tv.bayIndex)) - 1;
      const bayFrac = Math.min(0.9, Math.max(0.1, (tv.bayOffsetPct ?? 50) / 100));
      const tx = startX + ((bi + bayFrac) / bays) * drawW;
      const slopeFrac = Math.min(0.92, Math.max(0.15, (tv.slopeOffsetPct ?? 55) / 100));
      let yFrac = 0.5;
      if (tv.placement === 'left_slope') yFrac = 0.5 - 0.5 * (1 - slopeFrac * 0.85);
      else if (tv.placement === 'right_slope') yFrac = 0.5 + 0.5 * (1 - slopeFrac * 0.85);
      const ty = startY + ((yFrac * mainW) / W) * drawH;
      els.push(`<circle cx="${tx}" cy="${ty}" r="4.5" fill="${pal.monitor}" fill-opacity="0.28" stroke="${pal.monitor}" stroke-width="1.1"/>`);
      els.push(`<text x="${tx}" y="${ty - 6}" text-anchor="middle" fill="${pal.monitor}" font-size="4.8" font-weight="700" font-family="${CAD_FONT}">TV</text>`);
    }
  }

  // Wind Columns & Staircases on GAD Plan
  if (res.windColumnSummary.enabled && res.windColumnSummary.perGableCount > 0) {
    const wcN = res.windColumnSummary.perGableCount;
    for (const wx of [startX, startX + drawW]) {
      for (let wIdx = 1; wIdx <= wcN; wIdx++) {
        const wy = startY + ((wIdx / (wcN + 1)) * mainW / W) * drawH;
        els.push(`<rect x="${wx - 3}" y="${wy - 3}" width="6" height="6" fill="${pal.accent}" stroke="${pal.heavy}" stroke-width="0.8"/>`);
      }
    }
  }
  if (res.staircaseSummary.enabled) {
    for (const st of inputs.staircases ?? []) {
      const bi = Math.min(bays, Math.max(1, st.bayIndex)) - 1;
      const cx = startX + ((bi + 0.5) / bays) * drawW;
      const cy =
        st.position === 'left_bay' || st.position === 'front_left'
          ? startY + drawH * 0.18
          : st.position === 'right_bay' || st.position === 'rear_right'
          ? startY + drawH * 0.82
          : startY + drawH * 0.5;
      const sw = Math.max(16, res.baySpacingM * scale * 0.6);
      const sh = Math.max(12, st.stairWidthM * scale * 1.3);
      els.push(`<rect x="${cx - sw / 2}" y="${cy - sh / 2}" width="${sw}" height="${sh}" fill="${pal.shutter}" fill-opacity="0.2" stroke="${pal.shutter}" stroke-width="1.1"/>`);
      els.push(`<text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="${pal.shutter}" font-size="5.4" font-weight="800" font-family="${CAD_FONT}">${esc(st.label)} (${st.stepsPerFloor}T)</text>`);
    }
  }

  const segs = Math.max(2, Math.round(W / 6));
  for (const br of res.resolvedBracings) {
    const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
    const x1 = startX + (bi / bays) * drawW;
    const x2 = startX + ((bi + 1) / bays) * drawW;
    const hasRoof = br.location === 'roof_and_walls' || br.location === 'roof_only';
    if (hasRoof) {
      for (let s = 0; s < segs; s++) {
        const y1 = startY + (s / segs) * drawH;
        const y2 = startY + ((s + 1) / segs) * drawH;
        els.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${pal.bracing}" stroke-width="1.3"/>`);
        els.push(`<line x1="${x1}" y1="${y2}" x2="${x2}" y2="${y1}" stroke="${pal.bracing}" stroke-width="1.3"/>`);
      }
    }
  }

  for (const sh of inputs.shutters) {
    if (sh.wall === 'left' || sh.wall === 'right') {
      const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
      const cx = startX + ((bayIdx + 0.5) / bays) * drawW;
      const sw = Math.max(10, sh.widthM * scale);
      const sy = sh.wall === 'left' ? startY : startY + drawH;
      els.push(`<rect x="${cx - sw / 2}" y="${sy - 3}" width="${sw}" height="6" fill="${pal.shutter}" stroke="${pal.heavy}" stroke-width="0.8"/>`);
      els.push(`<text x="${cx}" y="${sy + (sh.wall === 'left' ? -8 : 14)}" text-anchor="middle" fill="${pal.shutter}" font-size="6.5" font-weight="700" font-family="${CAD_FONT}">${esc(sh.label)}</text>`);
    }
  }

  els.push(cadDimH(startX, startX + drawW, startY + drawH + 34, `${Math.round(L * 1000)} C/C OF STEEL COLUMN (${bays} BAYS @ ${bayMm}mm)`, pal, { fontSize: compact ? 6.8 : 7.4 }));
  els.push(cadDimV(startX + drawW + 34, startY, startY + drawH, `${Math.round(W * 1000)} C/C`, pal, { side: 'right', fontSize: compact ? 6.8 : 7.4 }));
  const gadPlanTitle = isDeckNoRoof
    ? `COMPOSITE DECKING FLOOR & STAIRCASE PLAN (${W}m × ${L}m)`
    : `ROOF FRAMING & X-BRACING PLAN (${W}m × ${L}m)`;
  els.push(cadUnderlinedTitle(ox + boxW / 2, oy + boxH - (compact ? 9 : 12), gadPlanTitle, pal, compact ? 8.5 : 9.8));

  return els.join('\n');
}

export function renderSideElevationViewport(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number,
  compact = false
): string {
  return renderSingleWallElevation(inputs, res, pal, ox, oy, boxW, boxH, compact ? 'A & G' as 'A' : 'A', 'left', false);
}
