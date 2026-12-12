import type { EstimationResult, ProjectInputs } from '../../types/peb';
import {
  CAD_FONT,
  CAD_MONO,
  cadBoltHole,
  cadDimH,
  cadDimV,
  cadLeader,
  cadLevelDatum,
  cadSpecBox,
  cadUnderlinedTitle,
  corrugatedPath,
  esc,
  type CadPalette,
} from './cadPrimitives';

// =============================================================================
// REUSABLE SUB-DETAIL DRAWING FUNCTIONS (USED BY AP-03, AP-04, AP-07)
// =============================================================================

function drawBracingWithTieBeamPanel(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const els: string[] = [];
  els.push(`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const brSpec = res.resolvedBracings[0]?.section ?? 'CHS 114.3×3.6mm';
  const tieSpec = inputs.eaveStrutProfile;

  // Left: PLAN (Rafter + Tie Beam + Diagonal Roof Bracing + Gusset Plate-1 + Cleat Plate-1)
  const px = ox + w * 0.24;
  const py = oy + h * 0.52;
  // Rafter horizontal flange + Tie Beam vertical tube
  els.push(`<rect x="${px - 88}" y="${py - 8}" width="176" height="16" fill="${pal.rafterFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${px - 10}" y="${py - 76}" width="20" height="68" fill="${pal.girt}" fill-opacity="0.22" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${px - 10}" y="${py + 8}" width="20" height="68" fill="${pal.girt}" fill-opacity="0.22" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  // Gusset Plate-1 & Diagonal Braces
  els.push(`<polygon points="${px - 44},${py - 28} ${px + 44},${py - 28} ${px + 44},${py + 8} ${px - 44},${py + 8}" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.1"/>`);
  els.push(`<line x1="${px - 36}" y1="${py - 18}" x2="${px - 96}" y2="${py - 68}" stroke="${pal.bracing}" stroke-width="2.4"/>`);
  els.push(`<line x1="${px + 36}" y1="${py - 18}" x2="${px + 96}" y2="${py - 68}" stroke="${pal.bracing}" stroke-width="2.4"/>`);
  for (const bx of [px - 32, px - 22, px + 22, px + 32]) {
    els.push(cadBoltHole(bx, py - 18, 2, pal));
  }
  els.push(cadLeader(px - 62, py - 40, px - 86, py - 10, -14, [`ROOF BRACING`, `${brSpec}`], pal, { fontSize: 5.6 }));
  els.push(cadLeader(px + 10, py + 44, px + 34, py + 54, 16, [`TIE BEAM`, `${tieSpec}`], pal, { fontSize: 5.6 }));
  els.push(`<text x="${px}" y="${oy + h - 28}" text-anchor="middle" fill="${pal.ink}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}">PLAN</text>`);

  // Middle-Top: SECTION B-B + CLEAT PLATE-1
  const sx = ox + w * 0.56;
  const sy = oy + h * 0.28;
  els.push(`<rect x="${sx - 34}" y="${sy - 14}" width="68" height="28" fill="${pal.colFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.1"/>`);
  els.push(`<rect x="${sx - 24}" y="${sy - 8}" width="48" height="16" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(cadDimH(sx - 34, sx + 34, sy - 22, '250', pal, { extFromY: sy - 14, fontSize: 5.8 }));
  els.push(cadDimV(sx - 44, sy - 14, sy + 14, '200', pal, { side: 'left', fontSize: 5.8 }));
  els.push(`<text x="${sx}" y="${sy + 26}" text-anchor="middle" fill="${pal.ink}" font-size="6" font-weight="700" font-family="${CAD_FONT}">SECTION B-B</text>`);

  // Right: CLEAT PLATE-1 & GUSSET PLATE-1 Fabrication Details
  const gx = ox + w * 0.80;
  const gy = oy + h * 0.54;
  els.push(`<rect x="${gx - 42}" y="${gy - 34}" width="84" height="68" fill="${pal.colFill}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="1.3"/>`);
  for (const bx of [gx - 26, gx, gx + 26]) {
    els.push(cadBoltHole(bx, gy - 16, 2.2, pal));
    els.push(cadBoltHole(bx, gy + 16, 2.2, pal));
  }
  els.push(cadDimH(gx - 42, gx + 42, gy - 44, '555', pal, { extFromY: gy - 34, fontSize: 6 }));
  els.push(cadDimV(gx - 54, gy - 34, gy + 34, '530', pal, { side: 'left', fontSize: 6 }));
  els.push(cadLeader(gx + 26, gy - 16, gx + 48, gy - 32, 12, ['6NOS.18Ø HOLES', 'GR.8.8 6-16Ø BOLT'], pal, { fontSize: 5.5 }));
  els.push(`<text x="${gx}" y="${gy + 46}" text-anchor="middle" fill="${pal.ink}" font-size="6" font-weight="800" font-family="${CAD_FONT}">GUSSET PLATE-1 (10mm)</text>`);

  els.push(cadUnderlinedTitle(ox + w / 2, oy + h - 10, 'TYPICAL BRACING WITH TIE BEAM CONNECTION DETAIL', pal, 8));
  return els.join('\n');
}

function drawTieBeamConnectionPanel(
  inputs: ProjectInputs,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const els: string[] = [];
  els.push(`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const tieSpec = inputs.eaveStrutProfile;

  // Left: PLAN (Rafter + Tie Beam + 4-M16 Bolts + Stiffener)
  const px = ox + w * 0.25;
  const py = oy + h * 0.52;
  els.push(`<rect x="${px - 76}" y="${py - 9}" width="152" height="18" fill="${pal.rafterFill}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${px - 11}" y="${py - 68}" width="22" height="59" fill="${pal.girt}" fill-opacity="0.22" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${px - 11}" y="${py + 9}" width="22" height="59" fill="${pal.girt}" fill-opacity="0.22" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${px - 26}" y="${py - 26}" width="52" height="17" fill="${pal.colFill}" fill-opacity="0.4" stroke="${pal.heavy}" stroke-width="1"/>`);
  for (const bx of [px - 18, px + 18]) {
    els.push(cadBoltHole(bx, py - 18, 2.2, pal));
    els.push(cadBoltHole(bx, py + 18, 2.2, pal));
  }
  els.push(cadLeader(px - 18, py - 18, px - 52, py - 52, -16, ['4NOS.18Ø HOLES', 'GR.8.8 4-16Ø BOLT (TYP)'], pal, { fontSize: 5.5 }));
  els.push(cadLeader(px + 11, py + 40, px + 34, py + 48, 16, [`TIE BEAM`, `${tieSpec}`], pal, { fontSize: 5.5 }));
  els.push(`<text x="${px}" y="${oy + h - 28}" text-anchor="middle" fill="${pal.ink}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}">PLAN</text>`);

  // Middle: SECTION E-E
  const ex = ox + w * 0.56;
  const ey = oy + h * 0.50;
  els.push(`<rect x="${ex - 42}" y="${ey - 22}" width="84" height="44" fill="${pal.rafterFill}" fill-opacity="0.22" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${ex - 16}" y="${ey - 36}" width="32" height="14" fill="${pal.girt}" fill-opacity="0.25" stroke="${pal.heavy}" stroke-width="1.1"/>`);
  els.push(`<line x1="${ex - 30}" y1="${ey - 22}" x2="${ex - 30}" y2="${ey + 22}" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<line x1="${ex + 30}" y1="${ey - 22}" x2="${ex + 30}" y2="${ey + 22}" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(cadLeader(ex + 16, ey - 29, ex + 36, ey - 52, 16, ['4NOS.18Ø HOLES', 'GR.8.8 4-16Ø BOLT'], pal, { fontSize: 5.5 }));
  els.push(`<text x="${ex}" y="${ey + 36}" text-anchor="middle" fill="${pal.ink}" font-size="6" font-weight="700" font-family="${CAD_FONT}">SECTION E-E</text>`);

  // Right: SECTION F-F (Cross-Section with Stiffener + Gusset Plate 10mm)
  const fx = ox + w * 0.84;
  const fy = oy + h * 0.50;
  els.push(`<rect x="${fx - 34}" y="${fy - 6}" width="68" height="12" fill="${pal.heavy}"/>`);
  els.push(`<rect x="${fx - 3}" y="${fy - 32}" width="6" height="64" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<rect x="${fx + 10}" y="${fy - 22}" width="32" height="16" fill="${pal.girt}" fill-opacity="0.25" stroke="${pal.heavy}" stroke-width="1.1"/>`);
  els.push(cadDimH(fx - 34, fx, fy - 38, '250', pal, { fontSize: 5.6 }));
  els.push(cadDimH(fx, fx + 34, fy - 38, '250', pal, { fontSize: 5.6 }));
  els.push(cadLeader(fx + 22, fy - 6, fx + 24, fy + 36, 12, ['GUSSET PLATE 10mm', 'STIFFENER 6mm'], pal, { fontSize: 5.5 }));
  els.push(`<text x="${fx}" y="${fy + 46}" text-anchor="middle" fill="${pal.ink}" font-size="6" font-weight="700" font-family="${CAD_FONT}">SECTION F-F</text>`);

  els.push(cadUnderlinedTitle(ox + w / 2, oy + h - 10, 'TYPICAL TIE BEAM CONNECTION DETAIL', pal, 8));
  return els.join('\n');
}

function drawCrossBracingConnectionPanel(
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const els: string[] = [];
  els.push(`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const brSpec = res.resolvedBracings[0]?.section ?? 'CHS 114.3×3.6mm';

  // Left: PLAN (Column/Rafter + Diagonal Braces + Gusset Plate-2 + Cleat Plate-2)
  const px = ox + w * 0.24;
  const py = oy + h * 0.50;
  els.push(`<rect x="${px - 14}" y="${py - 72}" width="28" height="144" fill="${pal.colFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<polygon points="${px + 14},${py - 34} ${px + 54},${py - 34} ${px + 54},${py + 34} ${px + 14},${py + 34}" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.1"/>`);
  els.push(`<line x1="${px + 34}" y1="${py - 18}" x2="${px + 94}" y2="${py - 68}" stroke="${pal.bracing}" stroke-width="2.4"/>`);
  els.push(`<line x1="${px + 34}" y1="${py + 18}" x2="${px + 94}" y2="${py + 68}" stroke="${pal.bracing}" stroke-width="2.4"/>`);
  els.push(cadBoltHole(px + 34, py - 18, 2.2, pal));
  els.push(cadBoltHole(px + 34, py + 18, 2.2, pal));
  els.push(cadLeader(px + 66, py - 46, px + 26, py - 68, -22, [`ROOF/WALL BRACING`, `${brSpec}`], pal, { fontSize: 5.5 }));
  els.push(`<text x="${px}" y="${oy + h - 28}" text-anchor="middle" fill="${pal.ink}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}">PLAN</text>`);

  // Middle: SECTION A-A (Rectangular Groove in CHS + Cleat Plate-2)
  const mx = ox + w * 0.56;
  const my = oy + h * 0.44;
  els.push(`<circle cx="${mx}" cy="${my - 26}" r="14" fill="none" stroke="${pal.heavy}" stroke-width="1.4"/>`);
  els.push(`<rect x="${mx - 2}" y="${my - 42}" width="4" height="32" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="0.9"/>`);
  els.push(`<text x="${mx}" y="${my - 4}" text-anchor="middle" fill="${pal.ink}" font-size="5.6" font-weight="700" font-family="${CAD_FONT}">SECTION A-A (GROOVE IN CHS)</text>`);

  // Cleat Plate-2
  els.push(`<rect x="${mx - 34}" y="${my + 16}" width="68" height="34" fill="${pal.colFill}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  for (const bx of [mx - 22, mx, mx + 22]) {
    els.push(cadBoltHole(bx, my + 33, 2, pal));
  }
  els.push(cadDimH(mx - 34, mx + 34, my + 8, '250', pal, { fontSize: 5.6 }));
  els.push(`<text x="${mx}" y="${my + 62}" text-anchor="middle" fill="${pal.ink}" font-size="5.8" font-weight="800" font-family="${CAD_FONT}">CLEAT PLATE-2</text>`);

  // Right: GUSSET PLATE-2
  const gx = ox + w * 0.84;
  const gy = oy + h * 0.50;
  els.push(`<rect x="${gx - 28}" y="${gy - 48}" width="56" height="96" fill="${pal.colFill}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="1.3"/>`);
  for (const by of [gy - 30, gy, gy + 30]) {
    els.push(cadBoltHole(gx - 12, by, 2.1, pal));
    els.push(cadBoltHole(gx + 12, by, 2.1, pal));
  }
  els.push(cadDimH(gx - 28, gx + 28, gy - 58, '270', pal, { extFromY: gy - 48, fontSize: 5.8 }));
  els.push(cadDimV(gx - 40, gy - 48, gy + 48, '710', pal, { side: 'left', fontSize: 5.8 }));
  els.push(cadLeader(gx + 12, gy + 30, gx + 32, gy + 44, 12, ['6NOS.18Ø HOLES', 'GR.8.8 6-16Ø BOLT'], pal, { fontSize: 5.5 }));
  els.push(`<text x="${gx}" y="${gy + 62}" text-anchor="middle" fill="${pal.ink}" font-size="6" font-weight="800" font-family="${CAD_FONT}">GUSSET PLATE-2 (10mm)</text>`);

  els.push(cadUnderlinedTitle(ox + w / 2, oy + h - 10, 'TYPICAL CROSS BRACING CONNECTION DETAIL', pal, 8));
  return els.join('\n');
}

function drawRakerAngleMiniPanel(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number,
  endbay = false
): string {
  const els: string[] = [];
  els.push(`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const cx = ox + w * 0.48;
  const py = oy + h * 0.30;
  const rTop = py + 24;
  const rBot = rTop + 56;
  const rakerProfile = res.flangeBracing.profile;

  els.push(`<rect x="${cx - 66}" y="${rTop}" width="132" height="5.5" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<rect x="${cx - 66}" y="${rBot}" width="132" height="5.5" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<rect x="${cx - 3}" y="${rTop + 5.5}" width="6" height="${rBot - rTop - 5.5}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="0.9"/>`);
  els.push(`<polyline points="${cx - 110},${py + 8} ${cx + 110},${py + 8}" fill="none" stroke="${pal.purlin}" stroke-width="2"/>`);
  els.push(`<rect x="${cx - 11}" y="${py + 2}" width="22" height="22" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="0.9"/>`);
  els.push(`<rect x="${cx - 22}" y="${rBot - 9}" width="44" height="14.5" fill="${pal.colFill}" fill-opacity="0.4" stroke="${pal.heavy}" stroke-width="0.9"/>`);

  if (!endbay) {
    els.push(`<line x1="${cx - 64}" y1="${py + 12}" x2="${cx - 10}" y2="${rBot - 2}" stroke="${pal.heavy}" stroke-width="2.2"/>`);
    els.push(`<line x1="${cx + 64}" y1="${py + 12}" x2="${cx + 10}" y2="${rBot - 2}" stroke="${pal.heavy}" stroke-width="2.2"/>`);
    els.push(cadDimH(cx - 64, cx, py + 32, '395', pal, { fontSize: 5.5 }));
    els.push(cadDimH(cx, cx + 64, py + 32, '395', pal, { fontSize: 5.5 }));
    els.push(cadLeader(cx + 8, py + 6, cx + 38, py - 18, 22, ['4Nos.-12Ø BOLT(Gr.8.8)', 'CLEAT PLATE 6mm Thk.'], pal, { fontSize: 5.4 }));
    els.push(cadLeader(cx - 40, rTop + 28, cx - 72, rBot + 6, -18, [`RAKER ${rakerProfile}`, '1Nos.-12Ø BOLT EACH END'], pal, { fontSize: 5.4 }));
  } else {
    els.push(`<line x1="${cx + 64}" y1="${py + 12}" x2="${cx + 10}" y2="${rBot - 2}" stroke="${pal.heavy}" stroke-width="2.2"/>`);
    els.push(cadLeader(cx - 4, py + 6, cx - 34, py - 18, -20, ['4Nos.-12Ø BOLT(Gr.8.8)', 'CLEAT PLATE 6mm Thk.'], pal, { fontSize: 5.4 }));
    els.push(cadLeader(cx + 42, rTop + 26, cx + 74, rTop + 34, 16, [`RAKER ${rakerProfile}`, `Z-PURLIN ${inputs.purlinProfile}`], pal, { fontSize: 5.4 }));
  }

  els.push(cadUnderlinedTitle(ox + w / 2, oy + h - 9, endbay ? 'TYPICAL RAKER ANGLE DETAIL @ ENDBAY' : 'TYPICAL RAKER ANGLE DETAILS', pal, 7.6));
  return els.join('\n');
}

// =============================================================================
// 1. AP-03 RIGHT COLUMN: BRACING & TIE BEAM DETAILS (3 STACKED PANELS)
// =============================================================================
export function renderBracingSheetDetailsColumn(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const gap = 8;
  const h1 = Math.round((boxH - gap * 2) * 0.36);
  const h2 = Math.round((boxH - gap * 2) * 0.32);
  const h3 = boxH - gap * 2 - h1 - h2;

  els.push(drawBracingWithTieBeamPanel(inputs, res, pal, ox, oy, boxW, h1));
  els.push(drawTieBeamConnectionPanel(inputs, pal, ox, oy + h1 + gap, boxW, h2));
  els.push(drawCrossBracingConnectionPanel(res, pal, ox, oy + h1 + gap + h2 + gap, boxW, h3));

  return els.join('\n');
}

// =============================================================================
// 2. AP-04 RIGHT COLUMN: PURLIN, SAG ROD, CLIP, GUTTER & DOWN-SPOUT DETAILS
// =============================================================================
export function renderPurlinSheetDetailsColumn(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const gap = 8;
  const h1 = Math.round(boxH * 0.24);
  const h2 = Math.round(boxH * 0.24);
  const h3 = Math.round(boxH * 0.26);
  const h4 = boxH - h1 - h2 - h3 - gap * 3;
  const y2 = oy + h1 + gap;
  const y3 = y2 + h2 + gap;
  const y4 = y3 + h3 + gap;
  const sagDia = inputs.sagRodDiaMm ?? 12;

  // Row 1: SAG ROD ARRANGEMENTS AT ROOF + DETAIL-1
  const r1LeftW = Math.round((boxW - gap) * 0.62);
  const r1RightX = ox + r1LeftW + gap;
  const r1RightW = boxW - r1LeftW - gap;
  els.push(`<rect x="${ox}" y="${oy}" width="${r1LeftW}" height="${h1}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const rx = ox + r1LeftW * 0.5;
  const ry = oy + 52;
  // Sloped Roof Gable Purlins + Diagonal Ridge Ties + Sag Rods
  els.push(`<polyline points="${rx - 150},${ry + 44} ${rx},${ry + 12} ${rx + 150},${ry + 44}" fill="none" stroke="${pal.heavy}" stroke-width="1.6"/>`);
  for (const pxOff of [-120, -70, -25, 25, 70, 120]) {
    const pyOff = ry + 12 + (Math.abs(pxOff) / 150) * 32;
    els.push(`<rect x="${rx + pxOff - 2}" y="${pyOff - 5}" width="4" height="5" fill="${pal.purlin}"/>`);
  }
  // Vertical Sag Rod lines + Diagonal DET-1 ties at peak
  els.push(`<line x1="${rx - 25}" y1="${ry + 62}" x2="${rx}" y2="${ry + 18}" stroke="${pal.bracing}" stroke-width="1.5"/>`);
  els.push(`<line x1="${rx + 25}" y1="${ry + 62}" x2="${rx}" y2="${ry + 18}" stroke="${pal.bracing}" stroke-width="1.5"/>`);
  els.push(`<line x1="${rx - 120}" y1="${ry + 62}" x2="${rx - 25}" y2="${ry + 62}" stroke="${pal.dim}" stroke-width="1.2" stroke-dasharray="3 2"/>`);
  els.push(`<line x1="${rx + 25}" y1="${ry + 62}" x2="${rx + 120}" y2="${ry + 62}" stroke="${pal.dim}" stroke-width="1.2" stroke-dasharray="3 2"/>`);
  els.push(cadLeader(rx - 25, ry + 18, rx - 48, ry - 18, -20, ['ROOF PURLIN', `${inputs.purlinProfile}`], pal, { fontSize: 5.5 }));
  els.push(cadLeader(rx, ry + 18, rx + 26, ry - 18, 22, [`2Nos.-${sagDia}Ø BOLT (Gr.8.8)`, 'W/14Ø HOLES EACH END'], pal, { fontSize: 5.5 }));
  els.push(cadUnderlinedTitle(ox + r1LeftW / 2, oy + h1 - 10, 'SAG ROD ARRANGEMENTS AT ROOF', pal, 7.8));

  // DETAIL-1 (Purlin Web + Sag Rod End)
  els.push(`<rect x="${r1RightX}" y="${oy}" width="${r1RightW}" height="${h1}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const d1x = r1RightX + r1RightW * 0.38;
  const d1y = oy + h1 * 0.45;
  els.push(`<polyline points="${d1x - 14},${d1y - 26} ${d1x},${d1y - 26} ${d1x},${d1y + 26} ${d1x + 14},${d1y + 26}" fill="none" stroke="${pal.purlin}" stroke-width="2.4"/>`);
  els.push(`<line x1="${d1x - 36}" y1="${d1y}" x2="${d1x + 42}" y2="${d1y}" stroke="${pal.bracing}" stroke-width="2"/>`);
  els.push(`<line x1="${d1x}" y1="${d1y}" x2="${d1x + 42}" y2="${d1y - 24}" stroke="${pal.bracing}" stroke-width="1.6"/>`);
  els.push(cadLeader(d1x + 28, d1y - 16, d1x + 42, d1y - 38, 12, [`SAG ROD ${sagDia}Ø`, `2Nos.-12Ø BOLT`], pal, { fontSize: 5.5 }));
  els.push(cadUnderlinedTitle(r1RightX + r1RightW / 2, oy + h1 - 10, 'DETAIL-1', pal, 7.8));

  // Row 2: TYPICAL RAKER ANGLE DETAILS (full width)
  els.push(drawRakerAngleMiniPanel(inputs, res, pal, ox, y2, boxW, h2, false));

  // Row 3: RAKER ANGLE @ ENDBAY + PURLIN CLIP DETAIL (CL-1 & SECTION A-A)
  const r3LeftW = Math.round((boxW - gap) * 0.54);
  const r3RightX = ox + r3LeftW + gap;
  const r3RightW = boxW - r3LeftW - gap;
  els.push(drawRakerAngleMiniPanel(inputs, res, pal, ox, y3, r3LeftW, h3, true));

  els.push(`<rect x="${r3RightX}" y="${y3}" width="${r3RightW}" height="${h3}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const clx = r3RightX + r3RightW * 0.34;
  const cly = y3 + h3 * 0.48;
  // CL-1 Detail (Purlin Clip Plate)
  els.push(`<rect x="${clx - 24}" y="${cly - 42}" width="48" height="84" fill="${pal.colFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.3"/>`);
  for (const hx of [clx - 10, clx + 10]) {
    els.push(cadBoltHole(hx, cly - 18, 2.3, pal));
    els.push(cadBoltHole(hx, cly + 18, 2.3, pal));
  }
  const isCustomCleat = inputs.purlinCleatMode === 'custom';
  const clW = isCustomCleat ? (inputs.customCleatWidthMm ?? 100) : 140;
  const clH = isCustomCleat ? (inputs.customCleatHeightMm ?? 160) : 240;
  const clT = isCustomCleat ? (inputs.customCleatThkMm ?? 6) : 6;
  els.push(cadDimH(clx - 24, clx + 24, cly - 52, `${clW}`, pal, { extFromY: cly - 42, fontSize: 5.8 }));
  els.push(cadDimV(clx - 34, cly - 42, cly + 42, `${clH}`, pal, { side: 'left', fontSize: 5.8 }));
  els.push(`<text x="${clx}" y="${cly + 56}" text-anchor="middle" fill="${pal.ink}" font-size="5.8" font-weight="800" font-family="${CAD_FONT}">CL-1 DETAIL (${clT}mm Thk.)</text>`);
  // SECTION A-A (L-clip + Stiffener)
  const sax = r3RightX + r3RightW * 0.74;
  els.push(`<polyline points="${sax - 26},${cly + 36} ${sax},${cly + 36} ${sax},${cly - 36}" fill="none" stroke="${pal.heavy}" stroke-width="2.4"/>`);
  els.push(`<polygon points="${sax},${cly + 36} ${sax - 24},${cly + 36} ${sax},${cly - 12}" fill="${pal.colFill}" fill-opacity="0.4" stroke="${pal.heavy}" stroke-width="0.9"/>`);
  els.push(cadLeader(sax - 10, cly + 12, sax + 14, cly - 24, 12, ['STIFFENER PL', '6mm (ST-1)'], pal, { fontSize: 5.4 }));
  els.push(`<text x="${sax}" y="${cly + 56}" text-anchor="middle" fill="${pal.ink}" font-size="5.8" font-weight="800" font-family="${CAD_FONT}">SECTION A-A</text>`);
  els.push(cadUnderlinedTitle(r3RightX + r3RightW / 2, y3 + h3 - 9, 'TYPICAL PURLIN CLIP DETAIL', pal, 7.6));

  // Row 4: EAVE GUTTER DETAIL + C/S OF EAVE DETAILS + DOWN SPOUT FIXING DETAIL
  const thirdW = (boxW - gap * 2) / 3;
  // 4A: EAVE GUTTER DETAIL
  els.push(`<rect x="${ox}" y="${y4}" width="${thirdW}" height="${h4}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const g1x = ox + thirdW * 0.45;
  const g1y = y4 + h4 * 0.54;
  els.push(`<polyline points="${g1x - 52},${g1y - 16} ${g1x + 56},${g1y - 42}" fill="none" stroke="${pal.ink}" stroke-width="2"/>`);
  els.push(`<polyline points="${g1x - 52},${g1y + 12} ${g1x - 32},${g1y + 24} ${g1x + 32},${g1y + 8}" fill="none" stroke="${pal.heavy}" stroke-width="2"/>`);
  els.push(cadLeader(g1x + 12, g1y - 26, g1x - 32, g1y - 54, -14, ['INSIDE FOAM CLOSURE', 'SDS 5.2×25 FASTENER'], pal, { fontSize: 5.3 }));
  els.push(cadLeader(g1x - 10, g1y + 18, g1x + 12, g1y + 42, 14, ['GUTTER STRAP @ 500 C/C', 'EAVE GUTTER'], pal, { fontSize: 5.3 }));
  els.push(cadUnderlinedTitle(ox + thirdW / 2, y4 + h4 - 9, 'EAVE GUTTER DETAIL', pal, 7.4));

  // 4B: C/S OF EAVE DETAILS
  const x4b = ox + thirdW + gap;
  els.push(`<rect x="${x4b}" y="${y4}" width="${thirdW}" height="${h4}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const g2x = x4b + thirdW * 0.42;
  const g2y = y4 + h4 * 0.48;
  els.push(`<polyline points="${g2x - 28},${g2y - 16} ${g2x - 28},${g2y + 16} ${g2x + 14},${g2y + 16} ${g2x + 14},${g2y - 8}" fill="none" stroke="${pal.heavy}" stroke-width="2.2"/>`);
  els.push(`<path d="${corrugatedPath(g2x + 4, g2y - 6, g2x + 82, g2y - 32, 2.2, 8)}" fill="none" stroke="${pal.ink}" stroke-width="1.4"/>`);
  els.push(`<line x1="${g2x + 18}" y1="${g2y + 16}" x2="${g2x + 18}" y2="${g2y + 62}" stroke="${pal.ink}" stroke-width="1.6"/>`);
  els.push(cadDimH(g2x - 28, g2x + 14, g2y + 28, `${inputs.gutterWidthMm}`, pal, { fontSize: 5.6 }));
  els.push(cadLeader(g2x + 44, g2y - 20, g2x + 36, g2y - 52, 16, ['ROOF PANEL', 'GUTTER STRAP'], pal, { fontSize: 5.3 }));
  els.push(cadUnderlinedTitle(x4b + thirdW / 2, y4 + h4 - 9, 'C/S OF EAVE DETAILS', pal, 7.4));

  // 4C: DOWN SPOUT FIXING DETAIL
  const x4c = x4b + thirdW + gap;
  els.push(`<rect x="${x4c}" y="${y4}" width="${thirdW}" height="${h4}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const d3x = x4c + thirdW * 0.48;
  const d3y = y4 + h4 * 0.48;
  els.push(`<rect x="${d3x - 28}" y="${d3y - 44}" width="16" height="96" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${d3x - 42}" y="${d3y - 56}" width="26" height="12" fill="${pal.accent}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<rect x="${d3x - 36}" y="${d3y - 44}" width="8" height="96" fill="${pal.accent}" fill-opacity="0.25" stroke="${pal.heavy}" stroke-width="1.1"/>`);
  els.push(cadDimV(d3x + 8, d3y - 16, d3y + 28, '1000 (TYP)', pal, { side: 'right', fontSize: 5.6 }));
  els.push(cadLeader(d3x - 28, d3y - 16, d3x + 14, d3y - 36, 16, ['STRAP DOWN SPOUT', `(${res.downPipeCount} NOS)`], pal, { fontSize: 5.3 }));
  els.push(cadUnderlinedTitle(x4c + thirdW / 2, y4 + h4 - 9, 'DOWN SPOUT FIXING DETAIL', pal, 7.4));

  return els.join('\n');
}

// =============================================================================
// 3. AP-07 BOTTOM HALF: 6-PANEL SIDE WALL CONNECTION & SAG ROD DETAILS
// =============================================================================
export function renderSideElevationDetailsBottom(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const gap = 8;
  const topH = Math.round((boxH - gap) * 0.50);
  const botH = boxH - gap - topH;
  const botY = oy + topH + gap;
  const thirdW = (boxW - gap * 2) / 3;
  const x2 = ox + thirdW + gap;
  const x3 = x2 + thirdW + gap;

  // Row 1: Bracing w/ Tie Beam | Tie Beam | Raker Angle Interior
  els.push(drawBracingWithTieBeamPanel(inputs, res, pal, ox, oy, thirdW, topH));
  els.push(drawTieBeamConnectionPanel(inputs, pal, x2, oy, thirdW, topH));
  els.push(drawRakerAngleMiniPanel(inputs, res, pal, x3, oy, thirdW, topH, false));

  // Row 2: Cross Bracing | Raker Angle @ Endbay | TYPICAL SAG ROD DETAIL AT WALL
  els.push(drawCrossBracingConnectionPanel(res, pal, ox, botY, thirdW, botH));
  els.push(drawRakerAngleMiniPanel(inputs, res, pal, x2, botY, thirdW, botH, true));

  // Panel 6: TYPICAL SAG ROD DETAIL AT WALL (Exact match to AP-07!)
  els.push(`<rect x="${x3}" y="${botY}" width="${thirdW}" height="${botH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const wx = x3 + thirdW * 0.44;
  const wy = botY + botH * 0.48;
  const sagDia = inputs.sagRodDiaMm ?? 12;
  // Two vertical Z-Girts + Wall Sag Rod + Steel Girt Section
  els.push(`<line x1="${wx - 34}" y1="${wy - 68}" x2="${wx - 34}" y2="${wy + 58}" stroke="${pal.heavy}" stroke-width="1.8"/>`);
  for (const gyOff of [-36, 0, 36]) {
    els.push(`<polyline points="${wx - 34},${wy + gyOff} ${wx - 14},${wy + gyOff} ${wx - 14},${wy + gyOff + 10}" fill="none" stroke="${pal.girt}" stroke-width="2.2"/>`);
  }
  els.push(`<line x1="${wx - 24}" y1="${wy - 48}" x2="${wx - 24}" y2="${wy + 46}" stroke="${pal.bracing}" stroke-width="2"/>`);
  els.push(cadLeader(wx - 14, wy - 36, wx + 22, wy - 54, 18, ['SIDE WALL GIRT', `${inputs.girtProfile}`], pal, { fontSize: 5.5 }));
  els.push(cadLeader(wx - 24, wy - 12, wx + 22, wy - 16, 18, [`SAG ROD ${sagDia}Ø`, `2Nos./BAY`], pal, { fontSize: 5.5 }));
  els.push(cadLeader(wx - 14, wy + 36, wx + 22, wy + 34, 18, ['STEEL GIRT', 'BOLTED CONNECTION'], pal, { fontSize: 5.5 }));
  els.push(cadUnderlinedTitle(x3 + thirdW / 2, botY + botH - 9, 'TYPICAL SAG ROD DETAIL AT WALL', pal, 7.6));

  return els.join('\n');
}

// =============================================================================
// 4. SHEET 6 (CONNECTIONS FULL SHEET)
// =============================================================================
export function renderConnectionsFullSheet(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const halfW = (boxW - 8) / 2;
  const topH = Math.round((boxH - 8) * 0.54);
  const botH = boxH - 8 - topH;
  const botY = oy + topH + 8;

  const cp1 = inputs.connColToRaf1!;
  const sp1 = inputs.connRaf1ToRaf2!;
  const sp2 = inputs.connRaf2ToCenter!;
  const stfThk = inputs.stiffenerThkMm ?? 10;

  // ===========================================================================
  // TOP-LEFT: KNEE HAUNCH & MOMENT END-PLATE ELEVATION + FRONT VIEW (CP-1)
  // ===========================================================================
  els.push(`<rect x="${ox}" y="${oy}" width="${halfW}" height="${topH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const kx = ox + 58;
  const ky = oy + 106;
  const colBotY = ky + 286;
  const colTopY = ky + 12;
  const colOutW = 66;
  const colTopW = 104;
  const epX1 = kx + colTopW;
  const epX2 = epX1 + 7; // Column end-plate
  const epX3 = epX2 + 7; // Rafter end-plate
  const haunchBotY = ky + 148;
  const rafEndX = kx + 332;
  const rafTopEndY = ky - 14;
  const rafBotEndY = ky + 56;

  const kneeType = res.rafterChain.kneeJointType;
  const isTopMount = kneeType === 'top_mount';

  if (isTopMount) {
    // TOP-MOUNT KNEE JOINT: Rafter sits ON TOP of horizontal Column Cap Plate!
    const colTopCapY = ky + 96;
    els.push(
      `<polygon points="${kx},${colBotY} ${kx + colOutW},${colBotY} ${epX1},${colTopCapY} ${kx},${colTopCapY}" fill="${pal.colFill}" fill-opacity="0.24" stroke="${pal.heavy}" stroke-width="1.2"/>`
    );
    els.push(`<rect x="${kx}" y="${colTopCapY}" width="7" height="${colBotY - colTopCapY}" fill="${pal.heavy}"/>`);
    els.push(`<polygon points="${kx + colOutW - 7},${colBotY} ${kx + colOutW},${colBotY} ${epX1},${colTopCapY} ${epX1 - 7},${colTopCapY}" fill="${pal.heavy}"/>`);
    // Double Bolted Horizontal Cap & Haunch Seat Plates
    els.push(`<rect x="${kx - 6}" y="${colTopCapY - 7}" width="${colTopW + 20}" height="7" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1.3"/>`);
    els.push(`<rect x="${kx - 6}" y="${colTopCapY - 14}" width="${colTopW + 20}" height="7" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.3"/>`);
    // Column Web & Continuity Stiffeners
    els.push(`<line x1="${kx + 7}" y1="${colTopCapY + 26}" x2="${kx + 88}" y2="${colTopCapY + 26}" stroke="${pal.ink}" stroke-width="1.2"/>`);
    els.push(`<line x1="${kx + 7}" y1="${colTopCapY + 96}" x2="${kx + 78}" y2="${colTopCapY + 96}" stroke="${pal.ink}" stroke-width="1.1"/>`);
    // Top-Mounted Haunched Rafter sitting above cap plate
    const tmTopStartY = colTopCapY - 104;
    const tmTopEndY = tmTopStartY - 26;
    const tmBotEndY = tmTopStartY + 48;
    const tmHaunchX = kx + 238;
    els.push(
      `<polygon points="${kx},${tmTopStartY} ${rafEndX},${tmTopEndY} ${rafEndX},${tmBotEndY} ${tmHaunchX},${colTopCapY - 46} ${epX1 + 10},${colTopCapY - 14} ${kx},${colTopCapY - 14}" fill="${pal.rafterFill}" fill-opacity="0.24" stroke="${pal.heavy}" stroke-width="1.2"/>`
    );
    els.push(`<polygon points="${kx},${tmTopStartY} ${rafEndX},${tmTopEndY} ${rafEndX},${tmTopEndY + 7} ${kx},${tmTopStartY + 7}" fill="${pal.heavy}"/>`);
    els.push(`<polygon points="${kx},${colTopCapY - 21} ${epX1 + 10},${colTopCapY - 21} ${tmHaunchX},${colTopCapY - 53} ${rafEndX},${tmBotEndY - 7} ${rafEndX},${tmBotEndY} ${tmHaunchX},${colTopCapY - 46} ${epX1 + 10},${colTopCapY - 14} ${kx},${colTopCapY - 14}" fill="${pal.heavy}"/>`);
    // Vertical stiffeners inside top-mount rafter
    els.push(`<line x1="${kx + 7}" y1="${tmTopStartY}" x2="${kx + 7}" y2="${colTopCapY - 14}" stroke="${pal.ink}" stroke-width="1.3"/>`);
    els.push(`<line x1="${epX1}" y1="${tmTopStartY - 8}" x2="${epX1}" y2="${colTopCapY - 14}" stroke="${pal.ink}" stroke-width="1.3"/>`);
    els.push(`<line x1="${tmHaunchX}" y1="${tmTopStartY - 18}" x2="${tmHaunchX}" y2="${colTopCapY - 46}" stroke="${pal.ink}" stroke-width="1.1"/>`);
    // Vertical HSFG Bolts through horizontal cap plates
    for (const bx of [kx + 14, kx + 38, kx + 68, kx + 94]) {
      els.push(`<line x1="${bx}" y1="${colTopCapY - 24}" x2="${bx}" y2="${colTopCapY + 12}" stroke="${pal.heavy}" stroke-width="1.8"/>`);
      els.push(`<rect x="${bx - 3.5}" y="${colTopCapY - 22}" width="7" height="5" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.7"/>`);
      els.push(`<rect x="${bx - 3.5}" y="${colTopCapY + 2}" width="7" height="5" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.7"/>`);
    }
    els.push(
      cadLeader(epX1, colTopCapY - 10, epX1 + 30, colTopCapY - 46, 22, [
        `TOP-MOUNT KNEE PLATE CP-1`,
        `PL ${cp1.plateWidthMm}×${cp1.plateHeightMm}×${cp1.plateThkMm}mm`,
        `${cp1.boltCount}-M${cp1.boltDiaMm} HSFG Gr ${inputs.boltGrade ?? '8.8'}`,
      ], pal, { fontSize: 6.1 })
    );
    els.push(
      cadLeader(kx + 46, colTopCapY + 26, kx + 142, colTopCapY + 56, 22, [
        `COLUMN & RAFTER STIFFENERS`,
        `${stfThk}mm THK · 6mm FILLET WELD`,
      ], pal, { fontSize: 6 })
    );
  } else {
    // SIDE-MOUNT KNEE JOINT: Tapered Column Web & Heavy Flanges + Cap Plate + Flush End-Plates
    els.push(
      `<polygon points="${kx},${colBotY} ${kx + colOutW},${colBotY} ${epX1},${haunchBotY} ${epX1},${colTopY} ${kx},${colTopY}" fill="${pal.colFill}" fill-opacity="0.24" stroke="${pal.heavy}" stroke-width="1.2"/>`
    );
    els.push(`<rect x="${kx}" y="${colTopY}" width="7" height="${colBotY - colTopY}" fill="${pal.heavy}"/>`);
    els.push(`<polygon points="${kx + colOutW - 7},${colBotY} ${kx + colOutW},${colBotY} ${epX1},${haunchBotY} ${epX1 - 7},${haunchBotY}" fill="${pal.heavy}"/>`);
    els.push(`<rect x="${kx - 4}" y="${colTopY - 7}" width="${colTopW + 11}" height="7" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
    els.push(`<line x1="${kx + 7}" y1="${colTopY}" x2="${epX1 - 4}" y2="${haunchBotY}" stroke="${pal.ink}" stroke-width="1.4"/>`);
    els.push(`<line x1="${kx + 7}" y1="${haunchBotY}" x2="${epX1 - 7}" y2="${haunchBotY}" stroke="${pal.ink}" stroke-width="1.3"/>`);
    els.push(`<line x1="${kx + 7}" y1="${haunchBotY + 76}" x2="${kx + 80}" y2="${haunchBotY + 76}" stroke="${pal.ink}" stroke-width="1.1"/>`);

    els.push(`<rect x="${epX1}" y="${colTopY - 7}" width="7" height="${haunchBotY - colTopY + 19}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1.3"/>`);
    els.push(`<rect x="${epX2}" y="${colTopY - 7}" width="7" height="${haunchBotY - colTopY + 19}" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.3"/>`);

    const haunchKneeX = kx + 246;
    const haunchKneeBotY = ky + 66;
    els.push(
      `<polygon points="${epX3},${colTopY} ${rafEndX},${rafTopEndY} ${rafEndX},${rafBotEndY} ${haunchKneeX},${haunchKneeBotY} ${epX3},${haunchBotY}" fill="${pal.rafterFill}" fill-opacity="0.24" stroke="${pal.heavy}" stroke-width="1.2"/>`
    );
    els.push(`<polygon points="${epX3},${colTopY} ${rafEndX},${rafTopEndY} ${rafEndX},${rafTopEndY + 7} ${epX3},${colTopY + 7}" fill="${pal.heavy}"/>`);
    els.push(`<polygon points="${epX3},${haunchBotY - 7} ${haunchKneeX},${haunchKneeBotY - 7} ${rafEndX},${rafBotEndY - 7} ${rafEndX},${rafBotEndY} ${haunchKneeX},${haunchKneeBotY} ${epX3},${haunchBotY}" fill="${pal.heavy}"/>`);
    els.push(`<line x1="${kx + 188}" y1="${colTopY - 1}" x2="${kx + 188}" y2="${ky + 102}" stroke="${pal.ink}" stroke-width="1.1"/>`);
    els.push(`<line x1="${haunchKneeX}" y1="${ky - 5}" x2="${haunchKneeX}" y2="${haunchKneeBotY - 5}" stroke="${pal.ink}" stroke-width="1.1"/>`);

    els.push(`<polyline points="${kx + 206},${colTopY - 9} ${kx + 206},${colTopY - 25} ${kx + 220},${colTopY - 25}" fill="none" stroke="${pal.purlin}" stroke-width="2.2"/>`);

    const boltYsKnee = [colTopY + 10, colTopY + 34, colTopY + 60, colTopY + 86, colTopY + 112, haunchBotY - 8];
    for (const by of boltYsKnee) {
      els.push(`<line x1="${epX1 - 9}" y1="${by}" x2="${epX3 + 12}" y2="${by}" stroke="${pal.heavy}" stroke-width="1.8"/>`);
      els.push(`<rect x="${epX1 - 7}" y="${by - 3.5}" width="6" height="7" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.7"/>`);
      els.push(`<rect x="${epX3}" y="${by - 4.5}" width="2.5" height="9" fill="${pal.heavy}"/>`);
      els.push(`<rect x="${epX3 + 2.5}" y="${by - 3.5}" width="6" height="7" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.7"/>`);
    }

    els.push(cadDimV(kx - 16, colTopY - 7, haunchBotY + 12, `${cp1.plateHeightMm}`, pal, { extFromX: kx, side: 'left', fontSize: 6.4 }));
    els.push(cadDimH(kx, epX1, colBotY + 14, `${inputs.colWebDepthEndMm}mm`, pal, { extFromY: colBotY, fontSize: 6.4 }));
    els.push(cadDimH(epX3, haunchKneeX, haunchBotY + 24, `HAUNCH LENGTH`, pal, { extFromY: haunchBotY, fontSize: 6.1 }));
    els.push(
      cadLeader(epX2, colTopY - 7, epX2 + 28, colTopY - 46, 22, [
        `SIDE-MOUNT KNEE PLATE CP-1`,
        `PL ${cp1.plateWidthMm}×${cp1.plateHeightMm}×${cp1.plateThkMm}mm`,
        `${cp1.boltCount}-M${cp1.boltDiaMm} HSFG Gr ${inputs.boltGrade ?? '8.8'}`,
      ], pal, { fontSize: 6.1 })
    );
    els.push(
      cadLeader(kx + 46, ky + 66, kx + 142, haunchBotY + 58, 22, [
        `DIAGONAL & HORIZ. STIFFENERS`,
        `${stfThk}mm THK · 6mm FILLET WELD`,
      ], pal, { fontSize: 6 })
    );
    els.push(
      cadLeader(kx + 210, colTopY - 24, kx + 258, colTopY - 56, 18, [
        `ROOF PURLIN ${inputs.purlinProfile}`,
      ], pal, { fontSize: 5.9 })
    );
  }

  // Right Side of Panel 1: Front View of CP-1 End-Plate + Spec Box
  els.push(
    cadSpecBox(ox + halfW - 154, oy + 14, [
      `BOLT DIA. - Ø ${cp1.boltDiaMm} mm`,
      `HOLE DIA. - Ø ${cp1.boltDiaMm + 2} mm`,
      `PLT. THK. - ${cp1.plateThkMm} mm`,
    ], pal, 138)
  );
  const px2 = ox + halfW - 146;
  const py2 = oy + 106;
  const p2w = 94;
  const p2h = 204;
  els.push(`<rect x="${px2}" y="${py2}" width="${p2w}" height="${p2h}" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1.5"/>`);
  els.push(`<rect x="${px2 + 16}" y="${py2 + 26}" width="${p2w - 32}" height="5.5" fill="${pal.heavy}"/>`);
  els.push(`<rect x="${px2 + 16}" y="${py2 + p2h - 32}" width="${p2w - 32}" height="5.5" fill="${pal.heavy}"/>`);
  els.push(`<rect x="${px2 + p2w / 2 - 2.5}" y="${py2 + 31.5}" width="5" height="${p2h - 63.5}" fill="${pal.heavy}"/>`);
  els.push(`<rect x="${px2 + p2w / 2 - 2}" y="${py2 + 3}" width="4" height="23" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.7"/>`);
  els.push(`<rect x="${px2 + p2w / 2 - 2}" y="${py2 + p2h - 26.5}" width="4" height="23.5" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.7"/>`);

  const cpRows = Math.max(4, Math.min(7, Math.ceil(cp1.boltCount / 2)));
  const bYs2: number[] = [];
  for (let r = 0; r < cpRows; r++) {
    const by = py2 + 14 + (r / (cpRows - 1)) * (p2h - 28);
    bYs2.push(by);
    els.push(cadBoltHole(px2 + 22, by, 2.7, pal));
    els.push(cadBoltHole(px2 + p2w - 22, by, 2.7, pal));
  }
  els.push(cadDimH(px2, px2 + p2w, py2 - 18, `${cp1.plateWidthMm}`, pal, { extFromY: py2, fontSize: 6.5 }));
  els.push(cadDimH(px2 + 22, px2 + p2w - 22, py2 - 8, `${Math.max(80, cp1.plateWidthMm - 90)}`, pal, { fontSize: 5.6 }));
  els.push(cadDimV(px2 + p2w + 22, py2, py2 + p2h, `${cp1.plateHeightMm}`, pal, { extFromX: px2 + p2w, side: 'right', fontSize: 6.5 }));
  const pitchCp = Math.round((cp1.plateHeightMm - 90) / Math.max(1, cpRows - 1));
  for (let r = 0; r < bYs2.length - 1; r++) {
    els.push(cadDimV(px2 + p2w + 9, bYs2[r], bYs2[r + 1], `${pitchCp}`, pal, { side: 'right', fontSize: 5.4 }));
  }
  els.push(cadUnderlinedTitle(px2 + p2w / 2, py2 + p2h + 18, 'DETAIL OF CP-1', pal, 7.6));
  els.push(cadUnderlinedTitle(ox + halfW / 2, oy + topH - 12, `1. MOMENT KNEE HAUNCH & END-PLATE (${isTopMount ? 'TOP MOUNT' : 'SIDE MOUNT'})`, pal, 8.6));

  // ===========================================================================
  // TOP-RIGHT: CONNECTION SCHEDULE TABLE + ENLARGED SP-1 & CP-2 MINI-DETAILS
  // ===========================================================================
  const rx = ox + halfW + 8;
  els.push(`<rect x="${rx}" y="${oy}" width="${halfW}" height="${topH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const tbX = rx + 18;
  const tbY = oy + 16;
  const tbW = halfW - 36;
  const rowH = 31;
  const cols = [0, 68, 178, 302, 400, 492, tbW];
  const rowsData: Array<string[]> = [
    ['MARK', 'JOINT LOCATION', 'PLATE SIZE (mm)', 'BOLTS', 'GRADE', 'STIFFENER'],
    ['CP-1', 'COLUMN → RAFTER R1', `${cp1.plateWidthMm}×${cp1.plateHeightMm}×${cp1.plateThkMm}`, `${cp1.boltCount}-M${cp1.boltDiaMm}`, `HSFG ${inputs.boltGrade ?? '8.8'}`, `${stfThk}mm`],
    ['SP-1', 'RAFTER R1 → R2 SPLICE', `${sp1.plateWidthMm}×${sp1.plateHeightMm}×${sp1.plateThkMm}`, `${sp1.boltCount}-M${sp1.boltDiaMm}`, `HSFG ${inputs.boltGrade ?? '8.8'}`, `${stfThk}mm`],
    ['SP-2/CP-2', res.rafterChain.includeCenterRafter ? 'R2 → CENTER RAFTER' : 'RIDGE CROWN', `${sp2.plateWidthMm}×${sp2.plateHeightMm}×${sp2.plateThkMm}`, `${sp2.boltCount}-M${sp2.boltDiaMm}`, `HSFG ${inputs.boltGrade ?? '8.8'}`, `${Math.max(8, stfThk - 2)}mm`],
    ['BP-1', 'MAIN COL BASE PLATE', `${inputs.basePlateLengthMm ?? 550}×${inputs.basePlateWidthMm ?? 320}×${inputs.basePlateThkMm}`, `${inputs.anchorBoltsPerColumn}-M${inputs.anchorBoltDiaMm ?? 20}`, 'F1554 Gr36', `${stfThk}mm`],
    ['CL-1', 'PURLIN / GIRT CLEAT', inputs.purlinCleatMode === 'custom' ? `PL${inputs.customCleatWidthMm ?? 100}×${inputs.customCleatHeightMm ?? 160}×${inputs.customCleatThkMm ?? 6}` : (inputs.purlinCleatSpec ?? 'PL100×160×6'), `${inputs.purlinCleatBoltsEach ?? 4}-M12`, 'Gr 8.8', '6mm'],
  ];

  const tbH = rowsData.length * rowH;
  els.push(`<rect x="${tbX}" y="${tbY}" width="${tbW}" height="${tbH}" fill="none" stroke="${pal.ink}" stroke-width="1.2"/>`);
  rowsData.forEach((row, rIdx) => {
    const ry = tbY + rIdx * rowH;
    if (rIdx === 0) {
      els.push(`<rect x="${tbX}" y="${ry}" width="${tbW}" height="${rowH}" fill="${pal.colFill}" fill-opacity="0.35"/>`);
    } else {
      els.push(`<line x1="${tbX}" y1="${ry}" x2="${tbX + tbW}" y2="${ry}" stroke="${rIdx === 1 ? pal.ink : pal.subBorder}" stroke-width="${rIdx === 1 ? 1.1 : 0.75}"/>`);
    }
    row.forEach((cell, cIdx) => {
      const cxCell = tbX + (cols[cIdx] + cols[cIdx + 1]) / 2;
      els.push(
        `<text x="${cxCell}" y="${ry + 20}" text-anchor="middle" fill="${rIdx === 0 ? pal.ink : pal.ink}" font-size="${rIdx === 0 ? 7.2 : 7.4}" font-weight="${rIdx === 0 || cIdx === 0 ? '800' : '600'}" font-family="${cIdx >= 2 ? CAD_MONO : CAD_FONT}">${esc(cell)}</text>`
      );
    });
  });
  for (let c = 1; c < cols.length - 1; c++) {
    els.push(`<line x1="${tbX + cols[c]}" y1="${tbY}" x2="${tbX + cols[c]}" y2="${tbY + tbH}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  }
  els.push(`<text x="${rx + halfW / 2}" y="${tbY + tbH + 17}" text-anchor="middle" fill="${pal.ink}" font-size="7.4" font-weight="700" font-family="${CAD_FONT}">RAFTER CHAIN: ${esc(res.rafterChain.sequenceLabel)}  ·  SHOP WELDED (SAW) / SITE BOLTED</text>`);

  // Bottom half of Panel 2: SP-1 & CP-2 End-Plate Detail Previews side-by-side
  const subY = tbY + tbH + 26;
  const subH = oy + topH - subY - 30;
  const subW = (tbW - 10) / 2;
  const subItems = [
    { title: 'DETAIL OF SP-1 (RAFTER SPLICE)', spec: sp1, x0: tbX },
    { title: res.rafterChain.includeCenterRafter ? 'DETAIL OF SP-2 (CENTER SPLICE)' : 'DETAIL OF CP-2 (RIDGE CROWN)', spec: sp2, x0: tbX + subW + 10 },
  ];
  for (const si of subItems) {
    els.push(`<rect x="${si.x0}" y="${subY}" width="${subW}" height="${subH}" fill="${pal.bg}" fill-opacity="0.4" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
    els.push(
      cadSpecBox(si.x0 + 8, subY + 8, [
        `BOLT - Ø ${si.spec.boltDiaMm} mm`,
        `HOLE - Ø ${si.spec.boltDiaMm + 2} mm`,
        `PLT. THK. - ${si.spec.plateThkMm} mm`,
      ], pal, 92)
    );
    const pw = 58;
    const ph = Math.min(130, subH - 44);
    const px = si.x0 + subW * 0.66 - pw / 2;
    const py = subY + 24;
    els.push(`<rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1.3"/>`);
    els.push(`<rect x="${px + 10}" y="${py + 18}" width="${pw - 20}" height="4" fill="${pal.heavy}"/>`);
    els.push(`<rect x="${px + 10}" y="${py + ph - 22}" width="${pw - 20}" height="4" fill="${pal.heavy}"/>`);
    els.push(`<rect x="${px + pw / 2 - 1.5}" y="${py + 22}" width="3" height="${ph - 44}" fill="${pal.heavy}"/>`);
    const sRows = Math.max(3, Math.min(6, Math.ceil(si.spec.boltCount / 2)));
    for (let r = 0; r < sRows; r++) {
      const by = py + 10 + (r / (sRows - 1)) * (ph - 20);
      els.push(cadBoltHole(px + 14, by, 2.2, pal));
      els.push(cadBoltHole(px + pw - 14, by, 2.2, pal));
    }
    els.push(cadDimH(px, px + pw, py - 9, `${si.spec.plateWidthMm}`, pal, { fontSize: 5.8 }));
    els.push(cadDimV(px + pw + 12, py, py + ph, `${si.spec.plateHeightMm}`, pal, { side: 'right', fontSize: 5.8 }));
    els.push(cadUnderlinedTitle(si.x0 + subW / 2, subY + subH - 8, si.title, pal, 7.1));
  }
  els.push(cadUnderlinedTitle(rx + halfW / 2, oy + topH - 12, '2. CONNECTION PLATES, BOLT SCHEDULE & SPLICE DETAILS', pal, 8.8));

  // ===========================================================================
  // BOTTOM-LEFT: FLANGE BRACING (RAKER ANGLE) DETAIL + BORDERED DESIGN TABLE
  // ===========================================================================
  els.push(`<rect x="${ox}" y="${botY}" width="${halfW}" height="${botH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const fb = res.flangeBracing;
  const fx = ox + 150;
  const fy = botY + 112;
  const rTopY = fy + 28;
  const rBotY = rTopY + 104;

  // True Detailed Raker Angle Cross-Section on Left
  els.push(`<rect x="${fx - 86}" y="${rTopY}" width="172" height="7" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${fx - 86}" y="${rBotY}" width="172" height="7" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  els.push(`<rect x="${fx - 4}" y="${rTopY + 7}" width="8" height="${rBotY - rTopY - 7}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1"/>`);
  // Z-Purlin + Cleat Plate + Gusset Plate
  els.push(`<polyline points="${fx - 120},${fy + 8} ${fx + 120},${fy + 8}" fill="none" stroke="${pal.purlin}" stroke-width="2.4"/>`);
  els.push(`<rect x="${fx - 14}" y="${fy + 2}" width="28" height="26" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1"/>`);
  els.push(`<rect x="${fx - 28}" y="${rBotY - 12}" width="56" height="19" fill="${pal.colFill}" fill-opacity="0.4" stroke="${pal.heavy}" stroke-width="1"/>`);
  // Paired Raker Angles
  const lX = fx - 72;
  const rX = fx + 72;
  els.push(`<line x1="${lX}" y1="${fy + 14}" x2="${fx - 12}" y2="${rBotY - 3}" stroke="${pal.heavy}" stroke-width="2.6"/>`);
  els.push(`<line x1="${rX}" y1="${fy + 14}" x2="${fx + 12}" y2="${rBotY - 3}" stroke="${pal.heavy}" stroke-width="2.6"/>`);
  for (const [bx, by] of [[lX, fy + 14], [rX, fy + 14], [fx - 12, rBotY - 3], [fx + 12, rBotY - 3]]) {
    els.push(`<circle cx="${bx}" cy="${by}" r="2.2" fill="${pal.bracing}" stroke="${pal.heavy}" stroke-width="0.6"/>`);
  }
  els.push(cadDimH(lX, fx, fy + 40, '395', pal, { fontSize: 5.8 }));
  els.push(cadDimH(fx, rX, fy + 40, '395', pal, { fontSize: 5.8 }));
  els.push(cadLeader(fx + 10, fy + 6, fx + 36, fy - 24, 18, ['4Nos.-12Ø BOLT(Gr.8.8)', 'CLEAT PLATE 6mm Thk.'], pal, { fontSize: 5.6 }));
  els.push(cadLeader(fx - 46, rTopY + 46, fx - 76, rBotY + 18, -16, [`RAKER ${fb.profile}`, '1Nos.-12Ø BOLT EACH END'], pal, { fontSize: 5.6 }));
  els.push(cadLeader(fx + 20, rBotY - 4, fx + 46, rBotY + 18, 16, ['GUSSET PL 6mm Thk.'], pal, { fontSize: 5.6 }));

  // Right Side of Panel 3: Bordered Engineering Calculation Table
  const ftX = ox + 306;
  const ftY = botY + 42;
  const ftW = halfW - 322;
  const ftRowH = 30;
  const fbRows: Array<[string, string]> = [
    ['FLANGE BRACE PARAMETER', 'DESIGN SPECIFICATION'],
    ['BRACE PROFILE', `${fb.profile} (${fb.kgPerM} kg/m)`],
    ['RAFTER RULE', `Every ${fb.rafterInterval === 1 ? '1st' : fb.rafterInterval === 2 ? '2nd (Alt)' : '3rd'} Purlin (${fb.rafterBracesPerFrame} nos/frame)`],
    ['COLUMN GIRT RULE', `${fb.colBracesPerCol} Girts × 2 Cols × 2 = ${fb.colBracesPerFrame} nos/frame`],
    ['UNIT LENGTH', `Rafter ${fb.rafterBraceLengthM}m  |  Column ${fb.colBraceLengthM}m`],
    ['TOTAL QUANTITY', `${fb.totalQty} Nos (${fb.totalBracesPerFrame}/frame × ${res.frameCount} frames)`],
    ['TOTAL WEIGHT', `${fb.totalWeightKg} kg (${fb.totalLengthM} m) + ${fb.gussetPlatesKg} kg Gussets`],
    ['HS BOLTS (M12)', `${fb.boltsQty} Nos Gr 8.8 (w/ 14Ø Holes)`],
  ];
  const ftH = fbRows.length * ftRowH;
  const splitCol = ftX + Math.round(ftW * 0.42);
  els.push(`<rect x="${ftX}" y="${ftY}" width="${ftW}" height="${ftH}" fill="none" stroke="${pal.ink}" stroke-width="1.1"/>`);
  fbRows.forEach(([k, v], idx) => {
    const ry = ftY + idx * ftRowH;
    if (idx === 0) {
      els.push(`<rect x="${ftX}" y="${ry}" width="${ftW}" height="${ftRowH}" fill="${pal.colFill}" fill-opacity="0.35"/>`);
    } else {
      els.push(`<line x1="${ftX}" y1="${ry}" x2="${ftX + ftW}" y2="${ry}" stroke="${idx === 1 ? pal.ink : pal.subBorder}" stroke-width="${idx === 1 ? 1 : 0.7}"/>`);
    }
    els.push(`<text x="${ftX + 8}" y="${ry + 19}" fill="${pal.ink}" font-size="${idx === 0 ? 6.8 : 6.9}" font-weight="800" font-family="${CAD_FONT}">${esc(k)}</text>`);
    els.push(`<text x="${splitCol + 8}" y="${ry + 19}" fill="${idx === 6 ? pal.accent : pal.ink}" font-size="${idx === 0 ? 6.8 : 7.1}" font-weight="${idx === 0 || idx === 6 ? '800' : '600'}" font-family="${idx === 0 ? CAD_FONT : CAD_MONO}">${esc(v)}</text>`);
  });
  els.push(`<line x1="${splitCol}" y1="${ftY}" x2="${splitCol}" y2="${ftY + ftH}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  els.push(cadUnderlinedTitle(ox + halfW / 2, botY + botH - 12, '3. FLANGE BRACING (RAKER ANGLE) DETAIL & QUANTITY SCHEDULE', pal, 8.8));

  // ===========================================================================
  // BOTTOM-RIGHT: CONTEXTUAL DETAIL (CRANE / DECKING / FULL PEDESTAL & BASE PLATE)
  // ===========================================================================
  els.push(`<rect x="${rx}" y="${botY}" width="${halfW}" height="${botH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  if (inputs.frameType === 'eot_crane') {
    const dx = rx + halfW * 0.44;
    const dy = botY + 128;
    els.push(`<rect x="${dx - 76}" y="${dy - 60}" width="38" height="210" fill="${pal.colFill}" fill-opacity="0.32" stroke="${pal.heavy}" stroke-width="1.4"/>`);
    els.push(`<polygon points="${dx - 38},${dy} ${dx + 88},${dy} ${dx + 88},${dy + 18} ${dx - 38},${dy + 94}" fill="${pal.crane}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="1.4"/>`);
    els.push(`<rect x="${dx + 22}" y="${dy - 54}" width="52" height="54" fill="${pal.rafterFill}" fill-opacity="0.32" stroke="${pal.heavy}" stroke-width="1.4"/>`);
    els.push(`<rect x="${dx + 40}" y="${dy - 68}" width="16" height="14" fill="${pal.heavy}"/>`);
    els.push(cadDimH(dx - 38, dx + 88, dy - 84, 'BRACKET PROJECTION', pal, { fontSize: 6.4 }));
    els.push(cadLeader(dx + 48, dy - 62, dx + 96, dy - 84, 24, [`CRANE RAIL (${inputs.craneCapacityTon || 10}T EOT)`, `GIRDER @ +${inputs.craneRailHeightM || 5}m LVL`], pal, { fontSize: 6.4 }));
    els.push(cadUnderlinedTitle(rx + halfW / 2, botY + botH - 12, '4. EOT CRANE BRACKET & RUNWAY GIRDER DETAIL', pal, 8.8));
  } else if (inputs.includeDecking || inputs.buildingType !== 'peb' || inputs.frameType === 'mezzanine' || inputs.frameType === 'multilevel_mezzanine') {
    const dx = rx + halfW * 0.48;
    const dy = botY + 146;
    els.push(`<rect x="${dx - 36}" y="${dy + 28}" width="72" height="106" fill="${pal.colFill}" fill-opacity="0.25" stroke="${pal.heavy}" stroke-width="1.4"/>`);
    els.push(`<rect x="${dx - 72}" y="${dy + 18}" width="144" height="10" fill="${pal.heavy}"/>`);
    els.push(`<path d="${corrugatedPath(dx - 150, dy + 18, dx + 150, dy + 18, -14, 34)}" fill="none" stroke="${pal.decking}" stroke-width="2.6"/>`);
    els.push(`<rect x="${dx - 150}" y="${dy - 46}" width="300" height="64" fill="url(#hatchConcrete)" fill-opacity="0.4" stroke="${pal.heavy}" stroke-width="1.2"/>`);
    for (const sx of [-72, 0, 72]) {
      els.push(`<line x1="${dx + sx}" y1="${dy + 18}" x2="${dx + sx}" y2="${dy - 18}" stroke="${pal.heavy}" stroke-width="3.2"/>`);
      els.push(`<rect x="${dx + sx - 6}" y="${dy - 22}" width="12" height="4" fill="${pal.heavy}"/>`);
    }
    els.push(cadDimV(dx + 164, dy - 46, dy + 18, `${inputs.slabThicknessMm}mm RCC`, pal, { side: 'right', fontSize: 6.6 }));
    els.push(cadLeader(dx, dy - 20, dx + 52, dy - 76, 26, [`SHEAR STUD Ø19×100mm`, `${res.shearStudCount} NOS TOTAL`], pal, { fontSize: 6.3 }));
    els.push(cadLeader(dx - 92, dy + 10, dx - 122, dy - 68, -22, [`${inputs.deckingThicknessMm}mm GI PROFILE DECK`, `LIVE LOAD ${inputs.deckingLiveLoadKpa} kPa`], pal, { fontSize: 6.3 }));
    els.push(cadUnderlinedTitle(rx + halfW / 2, botY + botH - 12, '4. COMPOSITE DECKING & SHEAR STUD DETAIL', pal, 8.8));
  } else {
    // Full Scaled Pedestal + Hooked Anchor Bolts + Grout + Base Plate Plan (BP-1)
    const cxP = rx + 166;
    const pedTop = botY + 148;
    const pedW = 148;
    const pedH = 172;
    const groutH = 16;
    const bpH = 12;
    const bpW = 116;

    // Concrete Pedestal + Rebar Cage
    els.push(`<rect x="${cxP - pedW / 2}" y="${pedTop}" width="${pedW}" height="${pedH}" fill="url(#hatchConcrete)" stroke="${pal.footing}" stroke-width="1.3"/>`);
    els.push(`<rect x="${cxP - pedW / 2 + 12}" y="${pedTop + 10}" width="${pedW - 24}" height="${pedH - 20}" fill="none" stroke="${pal.muted}" stroke-width="0.9" stroke-dasharray="5 3"/>`);
    // GP2 Grout + Base Plate + Column Shaft + Stiffeners
    els.push(`<rect x="${cxP - bpW / 2}" y="${pedTop - groutH}" width="${bpW}" height="${groutH}" fill="url(#hatchGrout)" stroke="${pal.ink}" stroke-width="1"/>`);
    const bpTop = pedTop - groutH - bpH;
    els.push(`<rect x="${cxP - bpW / 2}" y="${bpTop}" width="${bpW}" height="${bpH}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1.5"/>`);
    els.push(`<rect x="${cxP - 28}" y="${bpTop - 68}" width="56" height="68" fill="url(#hatchSteel)" stroke="${pal.heavy}" stroke-width="1.4"/>`);
    els.push(`<polygon points="${cxP - bpW / 2 + 6},${bpTop} ${cxP - 28},${bpTop} ${cxP - 28},${bpTop - 32}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1"/>`);
    els.push(`<polygon points="${cxP + bpW / 2 - 6},${bpTop} ${cxP + 28},${bpTop} ${cxP + 28},${bpTop - 32}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1"/>`);

    // L-Hooked Anchor Bolts + Nuts + Washers
    const aDia = inputs.anchorBoltDiaMm ?? 20;
    const aLen = inputs.anchorBoltLengthMm ?? 600;
    for (const dir of [-1, 1]) {
      const bx = cxP + dir * 42;
      els.push(`<polyline points="${bx},${bpTop - 36} ${bx},${pedTop + pedH - 28} ${bx + dir * 16},${pedTop + pedH - 28}" fill="none" stroke="${pal.bracing}" stroke-width="2.6"/>`);
      els.push(`<rect x="${bx - 6}" y="${bpTop - 6}" width="12" height="5" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="0.9"/>`);
      els.push(`<rect x="${bx - 6}" y="${bpTop - 12}" width="12" height="5" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="0.9"/>`);
      els.push(`<rect x="${bx - 7}" y="${bpTop + bpH}" width="14" height="3.5" fill="${pal.heavy}"/>`);
    }
    els.push(cadDimV(cxP - bpW / 2 - 16, bpTop - 36, bpTop, '150 PROJ.', pal, { side: 'left', fontSize: 6.2 }));
    els.push(cadDimV(cxP + bpW / 2 + 14, pedTop - groutH, pedTop, '50', pal, { side: 'right', fontSize: 6.2 }));
    els.push(cadDimV(cxP - pedW / 2 - 16, pedTop, pedTop + pedH - 28, `L=${aLen}`, pal, { side: 'left', fontSize: 6.2 }));
    els.push(cadLevelDatum(cxP + pedW / 2 + 12, pedTop - groutH, 'B.O.BP +0.50', 'FROM NGL', pal));
    els.push(cadLevelDatum(cxP + pedW / 2 + 12, pedTop + 16, 'F.F.L +0.45', 'FROM NGL', pal));
    els.push(cadLeader(cxP + 36, bpTop - 16, cxP + 66, bpTop - 52, 18, [`BASE STIFFENER ${stfThk}mm`], pal, { fontSize: 5.9 }));
    els.push(cadLeader(cxP - 42, bpTop - 28, cxP - 66, bpTop - 66, -16, [`${inputs.anchorBoltsPerColumn}-M${aDia} F1554`, `(2) NUT+WASHER+LOCK`], pal, { fontSize: 5.9 }));

    // Right side of Panel 4: Base Plate Plan BP-1
    const bpL = inputs.basePlateLengthMm ?? inputs.colWebDepthStartMm + 180;
    const bpWmm = inputs.basePlateWidthMm ?? inputs.colFlangeWidthMm + 140;
    els.push(
      cadSpecBox(rx + halfW - 184, botY + 34, [
        `BOLT DIA. - Ø ${aDia} mm`,
        `HOLE DIA. - Ø ${aDia + 2} mm`,
        `PLT. THK. - ${inputs.basePlateThkMm} mm`,
      ], pal, 152)
    );
    const p4x = rx + halfW - 182;
    const p4y = botY + 132;
    const p4w = 136;
    const p4h = 94;
    els.push(`<rect x="${p4x}" y="${p4y}" width="${p4w}" height="${p4h}" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1.5"/>`);
    els.push(`<rect x="${p4x + 28}" y="${p4y + 20}" width="6" height="${p4h - 40}" fill="${pal.heavy}"/>`);
    els.push(`<rect x="${p4x + p4w - 34}" y="${p4y + 20}" width="6" height="${p4h - 40}" fill="${pal.heavy}"/>`);
    els.push(`<rect x="${p4x + 34}" y="${p4y + p4h / 2 - 2.5}" width="${p4w - 68}" height="5" fill="${pal.heavy}"/>`);
    const nBolts = Math.max(4, inputs.anchorBoltsPerColumn);
    const perRow = Math.ceil(nBolts / 2);
    let bDone = 0;
    for (let i = 0; i < perRow; i++) {
      const bx = perRow === 1 ? p4x + p4w / 2 : p4x + 14 + (i / (perRow - 1)) * (p4w - 28);
      for (const by of [p4y + 12, p4y + p4h - 12]) {
        if (bDone >= nBolts) break;
        bDone++;
        els.push(cadBoltHole(bx, by, 2.8, pal));
      }
    }
    els.push(cadDimH(p4x, p4x + p4w, p4y - 14, `${bpL}`, pal, { extFromY: p4y, fontSize: 6.4 }));
    els.push(cadDimV(p4x + p4w + 14, p4y, p4y + p4h, `${bpWmm}`, pal, { extFromX: p4x + p4w, side: 'right', fontSize: 6.4 }));
    els.push(cadUnderlinedTitle(p4x + p4w / 2, p4y + p4h + 20, 'BASE PLATE PLAN (BP-1)', pal, 7.6));
    els.push(cadUnderlinedTitle(rx + halfW / 2, botY + botH - 12, '4. TYPICAL BASE PLATE & ANCHOR BOLT PEDESTAL DETAIL', pal, 8.8));
  }

  return els.join('\n');
}
