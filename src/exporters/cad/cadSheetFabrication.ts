import type { EstimationResult, ProjectInputs } from '../../types/peb';
import {
  CAD_FONT,
  CAD_MONO,
  cadBoltHole,
  cadDimH,
  cadDimV,
  cadLeader,
  cadSpecBox,
  cadUnderlinedTitle,
  esc,
  type CadPalette,
} from './cadPrimitives';
import { renderEndPlateDetailsCluster } from './cadSheetCrossSection';

/**
 * FAB-01: SHOP FABRICATION SHEET 1 (2-Page Fabrication Package)
 * Cut-length & built-up plate schedule (Columns, End Frames, Rafters, Wind Cols, Tie Beams, Stiffeners)
 * + Base Plate, Wind Column Cap & Member Profile Fabrication Templates.
 */
export function renderFabMembersSheet(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const leftW = Math.round((boxW - 8) * 0.56);
  const rightX = ox + leftW + 8;
  const rightW = boxW - leftW - 8;

  const topH = Math.round((boxH - 8) * 0.56);
  const botY = oy + topH + 8;
  const botH = boxH - topH - 8;

  // 1. TOP-LEFT: SHOP CUT-LENGTH & BUILT-UP PLATE FABRICATION SCHEDULE
  els.push(`<rect x="${ox}" y="${oy}" width="${leftW}" height="${topH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);

  const tieSpec =
    inputs.tieBeamMode === 'custom'
      ? inputs.tieBeamCustomSpec || 'SHS 100×100×4 mm'
      : inputs.tieBeamSection || 'CHS 114.3X4.5';
  const includeStf = Boolean(inputs.includeWebStiffeners ?? true);

  const fabRows: Array<[string, string, string, string, string]> = [
    ['MARK', 'MEMBER DESCRIPTION', 'CUT PROFILE / PLATE SIZE (mm)', 'CUT LEN (m)', 'QTY'],
    [
      'C1 (MAIN)',
      'Main Frame Outer Columns',
      `WEB ${inputs.colWebDepthStartMm}→${inputs.colWebDepthEndMm}×${inputs.colWebThkMm} | FLG ${inputs.colFlangeWidthMm}×${inputs.colFlangeThkMm}`,
      res.totalBuildingHeightM.toFixed(2),
      String(Math.max(2, (inputs.customEndFrameCols ? res.frameCount - 2 : res.frameCount) * 2)),
    ],
  ];

  if (inputs.customEndFrameCols) {
    fabRows.push([
      'EF-COL',
      'Custom End Frame Columns (F1 & N)',
      `WEB ${inputs.endColWebDepthStartMm}→${inputs.endColWebDepthEndMm}×${inputs.endColWebThkMm} | FLG ${inputs.endColFlangeWidthMm}×${inputs.endColFlangeThkMm}`,
      res.totalBuildingHeightM.toFixed(2),
      '4',
    ]);
  }

  fabRows.push([
    'R1 (EAVE)',
    'Tapered Rafter R1',
    `WEB ${inputs.rafWebDepthStartMm}→${inputs.rafWebDepthEndMm}×${inputs.rafWebThkMm} | FLG ${inputs.rafFlangeWidthMm}×${inputs.rafFlangeThkMm}`,
    (res.rafterChain.sidePartLengthsM[0] ?? res.rafterSlopeLengthM).toFixed(2),
    String((inputs.customEndFrameRafters ? Math.max(1, res.frameCount - 2) : res.frameCount) * 2),
  ]);

  if ((res.rafterChain.partsPerSide ?? 1) >= 2) {
    const r2D2 =
      (inputs.raf2ProfileType ?? 'equal') === 'equal'
        ? inputs.raf2WebDepthStartMm ?? inputs.rafWebDepthEndMm
        : inputs.raf2WebDepthEndMm ?? inputs.rafWebDepthEndMm;
    fabRows.push([
      'R2 (MID)',
      `Mid Rafter R2 (${(inputs.raf2ProfileType ?? 'equal').toUpperCase()})`,
      `WEB ${inputs.raf2WebDepthStartMm ?? inputs.rafWebDepthEndMm}→${r2D2}×${inputs.raf2WebThkMm ?? inputs.rafWebThkMm} | FLG ${inputs.raf2FlangeWidthMm ?? inputs.rafFlangeWidthMm}×${inputs.raf2FlangeThkMm ?? inputs.rafFlangeThkMm}`,
      (res.rafterChain.sidePartLengthsM[1] ?? 0).toFixed(2),
      String((inputs.customEndFrameRafters ? Math.max(1, res.frameCount - 2) : res.frameCount) * 2),
    ]);
  }

  if (inputs.customEndFrameRafters) {
    fabRows.push([
      'EF-RAF',
      'Custom End Frame Rafters (F1 & N)',
      `WEB ${inputs.endRafWebDepthStartMm}→${inputs.endRafWebDepthEndMm}×${inputs.endRafWebThkMm} | FLG ${inputs.endRafFlangeWidthMm}×${inputs.endRafFlangeThkMm}`,
      res.rafterChain.totalRafterLengthPerSideM.toFixed(2),
      '4',
    ]);
  }

  if (res.windColumnSummary.enabled) {
    fabRows.push([
      'WC-COL',
      'Gable Wind Cols (Rafter Conn.)',
      `${res.windColumnSummary.section} + WC-CAP Top Plate`,
      ((res.totalBuildingHeightM + res.ridgeHeightM) / 2).toFixed(2),
      String(res.windColumnSummary.totalCount),
    ]);
  }

  if (inputs.includeEaveStruts ?? true) {
    fabRows.push([
      'ES-1',
      'Eave Struts (C-Section)',
      inputs.eaveStrutProfile,
      res.baySpacingM.toFixed(2),
      String(inputs.bayCount * 2),
    ]);
  }

  if (inputs.includeTieBeams ?? true) {
    fabRows.push([
      'TIE-BM',
      'Pipe / Tube Tie Beams',
      `${tieSpec} (Hollow Pipe/Tube)`,
      res.baySpacingM.toFixed(2),
      String(inputs.bayCount * (2 + res.interiorColumnLines + (inputs.intermediateTieBeamLines ?? 2))),
    ]);
  }

  fabRows.push([
    'PUR',
    'Roof Purlins (ON TOP of Rafter)',
    `${inputs.purlinProfile} + Cleat`,
    res.baySpacingM.toFixed(2),
    String(inputs.bayCount * Math.max(4, Math.ceil(res.rafterSlopeLengthM * 2 / Math.max(0.8, inputs.purlinSpacingM)))),
  ]);

  fabRows.push([
    'STF / BR',
    'Web Stiffeners & Wall X-Bracing',
    `${includeStf ? `${inputs.stiffenerThkMm ?? 10}mm Stiffeners ON` : 'Web Stiffeners OFF'} | ${res.wallBracingTierCount}-Tier Wall Brace`,
    res.totalBuildingHeightM.toFixed(2),
    `${res.wallBracingTierCount} Tiers`,
  ]);

  const tx = ox + 16;
  const ty = oy + 22;
  const tw = leftW - 32;
  const rowH = Math.min(34, Math.floor((topH - 72) / fabRows.length));
  const colXs = [tx, tx + 68, tx + 216, tx + tw - 110, tx + tw - 48, tx + tw];

  els.push(`<rect x="${tx}" y="${ty}" width="${tw}" height="${rowH * fabRows.length}" fill="none" stroke="${pal.ink}" stroke-width="1.2"/>`);
  fabRows.forEach((row, rIdx) => {
    const ry = ty + rIdx * rowH;
    if (rIdx === 0) {
      els.push(`<rect x="${tx}" y="${ry}" width="${tw}" height="${rowH}" fill="${pal.heavy}"/>`);
    } else if (rIdx % 2 === 1) {
      els.push(`<rect x="${tx}" y="${ry}" width="${tw}" height="${rowH}" fill="${pal.colFill}" fill-opacity="0.1"/>`);
    }
    els.push(`<line x1="${tx}" y1="${ry + rowH}" x2="${tx + tw}" y2="${ry + rowH}" stroke="${pal.subBorder}" stroke-width="0.7"/>`);
    const fillTxt = rIdx === 0 ? pal.bg : pal.ink;
    const fw = rIdx === 0 ? '800' : '600';
    els.push(`<text x="${colXs[0] + 6}" y="${ry + rowH * 0.65}" fill="${rIdx === 0 ? pal.bg : pal.accent}" font-size="6.4" font-weight="800" font-family="${CAD_MONO}">${esc(row[0])}</text>`);
    els.push(`<text x="${colXs[1] + 6}" y="${ry + rowH * 0.65}" fill="${fillTxt}" font-size="6.4" font-weight="${fw}" font-family="${CAD_FONT}">${esc(row[1])}</text>`);
    els.push(`<text x="${colXs[2] + 6}" y="${ry + rowH * 0.65}" fill="${fillTxt}" font-size="6.2" font-weight="${fw}" font-family="${CAD_MONO}">${esc(row[2])}</text>`);
    els.push(`<text x="${(colXs[3] + colXs[4]) / 2}" y="${ry + rowH * 0.65}" text-anchor="middle" fill="${fillTxt}" font-size="6.4" font-weight="${fw}" font-family="${CAD_MONO}">${esc(row[3])}</text>`);
    els.push(`<text x="${(colXs[4] + colXs[5]) / 2}" y="${ry + rowH * 0.65}" text-anchor="middle" fill="${fillTxt}" font-size="6.4" font-weight="800" font-family="${CAD_MONO}">${esc(row[4])}</text>`);
  });
  for (let c = 1; c < colXs.length - 1; c++) {
    els.push(`<line x1="${colXs[c]}" y1="${ty}" x2="${colXs[c]}" y2="${ty + rowH * fabRows.length}" stroke="${pal.subBorder}" stroke-width="0.7"/>`);
  }
  els.push(cadUnderlinedTitle(ox + leftW / 2, oy + topH - 12, '1. SHOP MEMBER CUT-LENGTH & PLATE SCHEDULE', pal, 8.8));

  // 2. BOTTOM-LEFT: TAPERED BUILT-UP GIRDER PROFILE & WIND COLUMN TOP CAP (WC-CAP)
  els.push(`<rect x="${ox}" y="${botY}" width="${leftW}" height="${botH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const gx0 = ox + 46;
  const gy0 = botY + botH * 0.44;
  const gSpan = leftW * 0.50;
  const d1Px = 56;
  const d2Px = 88;
  els.push(`<polygon points="${gx0},${gy0 - d1Px / 2} ${gx0 + gSpan},${gy0 - d2Px / 2} ${gx0 + gSpan},${gy0 + d2Px / 2} ${gx0},${gy0 + d1Px / 2}" fill="${pal.colFill}" fill-opacity="0.28" stroke="${pal.heavy}" stroke-width="1.6"/>`);
  if (includeStf) {
    const nStf = Math.max(2, inputs.colStiffenersPerCol ?? 3);
    for (let s = 1; s <= nStf; s++) {
      const f = s / (nStf + 1);
      const sx = gx0 + f * gSpan;
      const sd = d1Px + f * (d2Px - d1Px);
      els.push(`<line x1="${sx}" y1="${gy0 - sd / 2}" x2="${sx}" y2="${gy0 + sd / 2}" stroke="${pal.ink}" stroke-width="1.3"/>`);
    }
    els.push(cadLeader(gx0 + gSpan * 0.5, gy0 - 10, gx0 + gSpan * 0.48, gy0 - 66, 20, [`WEB STIFFENERS (${inputs.stiffenerThkMm ?? 10}mm)`], pal, { fontSize: 5.8 }));
  } else {
    els.push(`<text x="${gx0 + gSpan / 2}" y="${gy0 + 4}" text-anchor="middle" fill="${pal.muted}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}">UNSTIFFENED WEB (STIFFENERS OFF)</text>`);
  }
  els.push(cadDimV(gx0 - 16, gy0 - d1Px / 2, gy0 + d1Px / 2, `D1=${inputs.colWebDepthStartMm}`, pal, { side: 'left', fontSize: 5.8 }));
  els.push(cadDimV(gx0 + gSpan + 16, gy0 - d2Px / 2, gy0 + d2Px / 2, `D2=${inputs.colWebDepthEndMm}`, pal, { side: 'right', fontSize: 5.8 }));
  els.push(cadDimH(gx0, gx0 + gSpan, gy0 + d2Px / 2 + 22, `L=${Math.round(res.totalBuildingHeightM * 1000)} mm`, pal, { fontSize: 6 }));

  // Wind Column Top Connection to End Rafter Detail (WC-CAP)
  const wcx = ox + leftW * 0.78;
  const wcy = botY + botH * 0.46;
  els.push(`<polygon points="${wcx - 56},${wcy - 18} ${wcx + 56},${wcy - 36} ${wcx + 56},${wcy - 10} ${wcx - 56},${wcy + 8}" fill="${pal.rafterFill}" fill-opacity="0.32" stroke="${pal.heavy}" stroke-width="1.4"/>`);
  els.push(`<rect x="${wcx - 14}" y="${wcy}" width="28" height="72" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.4"/>`);
  els.push(`<rect x="${wcx - 24}" y="${wcy - 8}" width="48" height="9" fill="${pal.heavy}"/>`);
  els.push(cadBoltHole(wcx - 16, wcy - 4, 2.2, pal));
  els.push(cadBoltHole(wcx + 16, wcy - 4, 2.2, pal));
  els.push(cadLeader(wcx, wcy - 8, wcx - 20, wcy - 54, -22, ['WC-CAP PLATE 12mm', '4-M16 HSFG TO RAFTER'], pal, { fontSize: 5.6 }));
  els.push(`<text x="${wcx}" y="${wcy + 86}" text-anchor="middle" fill="${pal.accent}" font-size="6.4" font-weight="800" font-family="${CAD_FONT}">WIND COL: ${esc(res.windColumnSummary.section)}</text>`);
  els.push(cadUnderlinedTitle(ox + leftW / 2, botY + botH - 12, '2. BUILT-UP WEB PROFILE & WIND COL RAFTER CONNECTION', pal, 8.8));

  // 3. RIGHT COLUMN: MAIN COLUMN BASE PLATE & WIND COL BASE PLATE DRILL PATTERNS
  els.push(`<rect x="${rightX}" y="${oy}" width="${rightW}" height="${boxH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);

  const bpLen = inputs.basePlateLengthMm ?? inputs.colWebDepthStartMm + 180;
  const bpWid = inputs.basePlateWidthMm ?? inputs.colFlangeWidthMm + 140;
  const bpThk = inputs.basePlateThkMm;
  const bpDia = inputs.anchorBoltDiaMm ?? 20;
  const bpBolts = Math.max(4, inputs.anchorBoltsPerColumn || 4);

  const bpx = rightX + rightW / 2;
  const bpy = oy + boxH * 0.28;
  const pw = 210;
  const ph = 140;
  els.push(cadSpecBox(rightX + 18, oy + 20, [`MAIN BASE PL: ${bpLen}×${bpWid}×${bpThk}mm`, `ANCHOR: ${bpBolts}-M${bpDia} (${bpDia + 4}Ø HOLES)`, `STIFFENERS: ${(inputs.includeBaseStiffeners ?? true) ? '4 GUSSETS 120×220' : 'NONE'}`], pal, 220));
  els.push(`<rect x="${bpx - pw / 2}" y="${bpy - ph / 2}" width="${pw}" height="${ph}" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1.8"/>`);
  // Column footprint inside base plate
  els.push(`<rect x="${bpx - 56}" y="${bpy - 36}" width="112" height="72" fill="none" stroke="${pal.col}" stroke-width="1.4"/>`);
  els.push(`<rect x="${bpx - 56}" y="${bpy - 36}" width="8" height="72" fill="${pal.heavy}"/>`);
  els.push(`<rect x="${bpx + 48}" y="${bpy - 36}" width="8" height="72" fill="${pal.heavy}"/>`);
  els.push(`<rect x="${bpx - 48}" y="${bpy - 3}" width="96" height="6" fill="${pal.heavy}"/>`);
  const perSide = Math.ceil(bpBolts / 2);
  for (let i = 0; i < perSide; i++) {
    const bx = bpx - pw * 0.36 + (perSide === 1 ? 0 : (i / (perSide - 1)) * (pw * 0.72));
    els.push(cadBoltHole(bx, bpy - ph * 0.36, 3.2, pal));
    els.push(cadBoltHole(bx, bpy + ph * 0.36, 3.2, pal));
  }
  els.push(cadDimH(bpx - pw / 2, bpx + pw / 2, bpy - ph / 2 - 18, `${bpLen}`, pal, { extFromY: bpy - ph / 2, fontSize: 6.5 }));
  els.push(cadDimV(bpx + pw / 2 + 18, bpy - ph / 2, bpy + ph / 2, `${bpWid}`, pal, { extFromX: bpx + pw / 2, side: 'right', fontSize: 6.5 }));
  els.push(`<text x="${bpx}" y="${bpy + ph / 2 + 24}" text-anchor="middle" fill="${pal.ink}" font-size="7.2" font-weight="800" font-family="${CAD_FONT}">SHOP DRILL TEMPLATE: BASE-PL</text>`);

  // Wind Column Base Plate (WC-BP)
  const wbpLen = inputs.windColBasePlateLengthMm ?? 380;
  const wbpWid = inputs.windColBasePlateWidthMm ?? 260;
  const wbpThk = inputs.windColBasePlateThkMm ?? 16;
  const wbpDia = inputs.windColAnchorBoltDiaMm ?? 20;
  const wbpBolts = Math.max(4, inputs.windColAnchorBoltsPerCol ?? 4);
  const wby = oy + boxH * 0.70;
  const wpw = 165;
  const wph = 115;

  els.push(cadSpecBox(rightX + 18, oy + boxH * 0.50, [`WIND COL PL: ${wbpLen}×${wbpWid}×${wbpThk}mm`, `ANCHOR: ${wbpBolts}-M${wbpDia} (${wbpDia + 4}Ø HOLES)`, `QTY: ${res.windColumnSummary.totalCount} NOS (BOTH GABLES)`], pal, 220));
  els.push(`<rect x="${bpx - wpw / 2}" y="${wby - wph / 2}" width="${wpw}" height="${wph}" fill="${pal.bg}" stroke="${pal.heavy}" stroke-width="1.6"/>`);
  els.push(`<rect x="${bpx - 32}" y="${wby - 22}" width="64" height="44" fill="none" stroke="${pal.accent}" stroke-width="1.3"/>`);
  const wcSide = Math.ceil(wbpBolts / 2);
  for (let i = 0; i < wcSide; i++) {
    const bx = bpx - wpw * 0.34 + (wcSide === 1 ? 0 : (i / (wcSide - 1)) * (wpw * 0.68));
    els.push(cadBoltHole(bx, wby - wph * 0.34, 2.8, pal));
    els.push(cadBoltHole(bx, wby + wph * 0.34, 2.8, pal));
  }
  els.push(cadDimH(bpx - wpw / 2, bpx + wpw / 2, wby - wph / 2 - 16, `${wbpLen}`, pal, { extFromY: wby - wph / 2, fontSize: 6.2 }));
  els.push(cadDimV(bpx + wpw / 2 + 16, wby - wph / 2, wby + wph / 2, `${wbpWid}`, pal, { extFromX: bpx + wpw / 2, side: 'right', fontSize: 6.2 }));
  els.push(`<text x="${bpx}" y="${wby + wph / 2 + 22}" text-anchor="middle" fill="${pal.accent}" font-size="7.2" font-weight="800" font-family="${CAD_FONT}">SHOP DRILL TEMPLATE: WC-BP</text>`);

  els.push(cadUnderlinedTitle(rightX + rightW / 2, oy + boxH - 12, '3. ANCHOR & BASE PLATE SHOP DRILL TEMPLATES', pal, 8.8));
  return els.join('\n');
}

/**
 * FAB-02: SHOP FABRICATION SHEET 2 (2-Page Fabrication Package)
 * Left: Moment End-Plate Fabrication Details (CP-1, SP-1, SP-2 / CP-2)
 * Right: Purlin Top-Chord Cleat, Pipe/SHS Tie Beam Joint & Multi-Tier X-Bracing Gussets
 */
export function renderFabConnectionsSheet(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const leftW = Math.round((boxW - 8) * 0.48);
  const rightX = ox + leftW + 8;
  const rightW = boxW - leftW - 8;

  // Left: Full height CP-1, SP-1, SP-2 / CP-2 Shop Drilling Plates
  els.push(renderEndPlateDetailsCluster(inputs, res, pal, ox, oy, leftW, boxH));

  // Right: 3 Stacked Shop Sub-Fabrication Details
  const h1 = Math.round((boxH - 16) * 0.34);
  const h2 = Math.round((boxH - 16) * 0.33);
  const h3 = boxH - 16 - h1 - h2;
  const y1 = oy;
  const y2 = y1 + h1 + 8;
  const y3 = y2 + h2 + 8;

  // Panel 1: Purlin Seated ON TOP of Rafter Top Flange via Cleat Plate
  els.push(`<rect x="${rightX}" y="${y1}" width="${rightW}" height="${h1}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const px = rightX + rightW * 0.45;
  const py = y1 + h1 * 0.56;
  // Rafter Top Flange & Web
  els.push(`<rect x="${px - 140}" y="${py}" width="280" height="10" fill="${pal.rafterFill}" stroke="${pal.heavy}" stroke-width="1.4"/>`);
  els.push(`<rect x="${px - 5}" y="${py + 10}" width="10" height="58" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
  // Cleat Plate welded/bolted ON TOP of rafter flange
  const cleatLbl =
    inputs.purlinCleatMode === 'custom'
      ? `PL ${inputs.customCleatWidthMm ?? 110}×${inputs.customCleatHeightMm ?? 170}×${inputs.customCleatThkMm ?? 8}`
      : inputs.purlinCleatSpec || 'PL 100×160×6';
  els.push(`<rect x="${px - 18}" y="${py - 46}" width="36" height="46" fill="${pal.colFill}" fill-opacity="0.45" stroke="${pal.heavy}" stroke-width="1.3"/>`);
  // Z-Purlin seated squarely ABOVE rafter top flange!
  els.push(`<polyline points="${px - 125},${py - 56} ${px - 4},${py - 56} ${px - 4},${py - 14} ${px + 125},${py - 14}" fill="none" stroke="${pal.purlin}" stroke-width="2.8"/>`);
  els.push(cadBoltHole(px - 8, py - 24, 2.2, pal));
  els.push(cadBoltHole(px - 8, py - 42, 2.2, pal));
  els.push(cadLeader(px + 65, py - 14, px + 115, py - 48, 22, ['Z-PURLIN ON TOP OF RAFTER', inputs.purlinProfile], pal, { fontSize: 5.8 }));
  els.push(cadLeader(px + 18, py - 28, px + 55, py + 24, 20, ['PURLIN CLEAT (SHOP WELDED)', cleatLbl, `${inputs.purlinCleatBoltsEach ?? 2}-M12 HOLES`], pal, { fontSize: 5.8 }));
  els.push(cadUnderlinedTitle(rightX + rightW / 2, y1 + h1 - 10, '1. PURLIN TOP-CHORD CLEAT DETAIL (PURLIN ABOVE RAFTER)', pal, 8.2));

  // Panel 2: Pipe / Tube Tie Beam End Plate Connection Detail (TIE-BM — Separate from Eave Strut)
  els.push(`<rect x="${rightX}" y="${y2}" width="${rightW}" height="${h2}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const tx = rightX + rightW * 0.45;
  const ty = y2 + h2 * 0.50;
  const tieSpec =
    inputs.tieBeamMode === 'custom'
      ? inputs.tieBeamCustomSpec || 'SHS 100×100×4 mm'
      : inputs.tieBeamSection || 'CHS 114.3X4.5';
  els.push(`<rect x="${tx - 16}" y="${ty - 52}" width="32" height="104" fill="${pal.colFill}" fill-opacity="0.3" stroke="${pal.heavy}" stroke-width="1.3"/>`);
  els.push(`<rect x="${tx + 16}" y="${ty - 24}" width="10" height="48" fill="${pal.heavy}"/>`);
  els.push(`<rect x="${tx + 26}" y="${ty - 14}" width="130" height="28" fill="${pal.accent}" fill-opacity="0.22" stroke="${pal.accent}" stroke-width="1.5"/>`);
  els.push(`<line x1="${tx + 26}" y1="${ty}" x2="${tx + 156}" y2="${ty}" stroke="${pal.accent}" stroke-width="0.9" stroke-dasharray="5 3"/>`);
  els.push(cadBoltHole(tx + 21, ty - 14, 2.2, pal));
  els.push(cadBoltHole(tx + 21, ty + 14, 2.2, pal));
  els.push(cadLeader(tx + 95, ty - 14, tx + 115, ty - 44, 20, ['PIPE / TUBE TIE BEAM', tieSpec, 'W/ 10mm END PLATE + 4-M16'], pal, { fontSize: 5.8, color: pal.accent }));
  els.push(`<text x="${tx - 95}" y="${ty + 4}" text-anchor="middle" fill="${pal.ink}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}">EAVE STRUT: ${esc(inputs.eaveStrutProfile)}</text>`);
  els.push(cadUnderlinedTitle(rightX + rightW / 2, y2 + h2 - 10, '2. PIPE / TUBE TIE BEAM CONNECTION (SEPARATE FROM EAVE STRUT)', pal, 8.2));

  // Panel 3: Wall X-Bracing Multi-Tier Gusset & Intermediate Strut Shop Detail
  els.push(`<rect x="${rightX}" y="${y3}" width="${rightW}" height="${h3}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
  const bx = rightX + rightW * 0.34;
  const by = y3 + h3 * 0.50;
  const tiers = Math.max(1, res.wallBracingTierCount || 1);
  els.push(`<polygon points="${bx - 30},${by - 32} ${bx + 36},${by - 32} ${bx + 36},${by + 32} ${bx - 30},${by + 32}" fill="${pal.colFill}" fill-opacity="0.32" stroke="${pal.heavy}" stroke-width="1.3"/>`);
  els.push(`<line x1="${bx}" y1="${by}" x2="${bx + 92}" y2="${by - 46}" stroke="${pal.bracing}" stroke-width="2.2"/>`);
  els.push(`<line x1="${bx}" y1="${by}" x2="${bx + 92}" y2="${by + 46}" stroke="${pal.bracing}" stroke-width="2.2"/>`);
  els.push(`<line x1="${bx}" y1="${by}" x2="${bx + 124}" y2="${by}" stroke="${pal.accent}" stroke-width="2.4"/>`);
  els.push(cadBoltHole(bx + 18, by - 12, 2.2, pal));
  els.push(cadBoltHole(bx + 18, by + 12, 2.2, pal));
  els.push(cadLeader(bx + 62, by - 30, bx + 115, by - 44, 18, [`${tiers}-TIER WALL X-BRACING`, `${res.resolvedBracings[0]?.section ?? 'ROD20'} (${(res.totalBuildingHeightM / tiers).toFixed(2)}m/tier)`], pal, { fontSize: 5.7, color: pal.bracing }));
  els.push(cadLeader(bx + 88, by, bx + 135, by + 28, 16, ['INTERMEDIATE STRUT (BR-STRUT)', 'SHS 100×100 / 10mm GUSSET'], pal, { fontSize: 5.7 }));
  els.push(cadUnderlinedTitle(rightX + rightW / 2, y3 + h3 - 10, '3. MULTI-TIER SIDE WALL X-BRACING GUSSET DETAIL', pal, 8.2));

  return els.join('\n');
}
