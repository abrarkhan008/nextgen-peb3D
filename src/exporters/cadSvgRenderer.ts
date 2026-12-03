import type { EstimationResult, ProjectInputs } from '../types/peb';

export type CadSheetType =
  | 'gad'
  | 'roof_plan'
  | 'cross_section'
  | 'side_elevation'
  | 'connections'
  | 'decking_detail';
export type CadTheme = 'dark' | 'print';

interface Palette {
  bg: string;
  border: string;
  grid: string;
  dim: string;
  text: string;
  muted: string;
  col: string;
  rafter: string;
  purlin: string;
  girt: string;
  bracing: string;
  decking: string;
  shutter: string;
  dado: string;
  footing: string;
  titleBg: string;
}

function getPalette(theme: CadTheme): Palette {
  if (theme === 'print') {
    return {
      bg: '#ffffff',
      border: '#0f172a',
      grid: '#cbd5e1',
      dim: '#b45309',
      text: '#0f172a',
      muted: '#475569',
      col: '#0284c7',
      rafter: '#047857',
      purlin: '#7e22ce',
      girt: '#1d4ed8',
      bracing: '#dc2626',
      decking: '#d97706',
      shutter: '#ea580c',
      dado: '#78716c',
      footing: '#64748b',
      titleBg: '#f8fafc',
    };
  }
  return {
    bg: '#09101d',
    border: '#38bdf8',
    grid: '#1e293b',
    dim: '#facc15',
    text: '#e2e8f0',
    muted: '#94a3b8',
    col: '#22d3ee',
    rafter: '#34d399',
    purlin: '#e879f9',
    girt: '#60a5fa',
    bracing: '#f87171',
    decking: '#fbbf24',
    shutter: '#fb923c',
    dado: '#a8a29e',
    footing: '#94a3b8',
    titleBg: '#0f172a',
  };
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderRoofPlanGroup(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const W = inputs.width;
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const isMono = inputs.frameType === 'mono_slope';

  const padX = 58;
  const padY = 46;
  const availW = boxW - padX * 2;
  const availH = boxH - padY * 2;
  const scale = Math.min(availW / L, availH / W);
  const drawW = L * scale;
  const drawH = W * scale;
  const startX = ox + (boxW - drawW) / 2;
  const startY = oy + (boxH - drawH) / 2;

  const els: string[] = [];
  els.push(`<text x="${ox + 14}" y="${oy + 20}" fill="${pal.text}" font-size="12" font-weight="700" font-family="monospace">ROOF FRAMING PLAN (${W}m × ${L}m · ${bays} BAYS @ ${res.baySpacingM}m)</text>`);

  for (let i = 0; i <= bays; i++) {
    const x = startX + (i / bays) * drawW;
    els.push(`<line x1="${x}" y1="${startY - 18}" x2="${x}" y2="${startY + drawH + 18}" stroke="${pal.grid}" stroke-width="1" stroke-dasharray="4 3"/>`);
    els.push(`<line x1="${x}" y1="${startY}" x2="${x}" y2="${startY + drawH}" stroke="${pal.rafter}" stroke-width="2"/>`);
    if (bays <= 22 || i % 2 === 0 || i === bays) {
      els.push(`<circle cx="${x}" cy="${startY - 22}" r="8" fill="${pal.bg}" stroke="${pal.text}" stroke-width="1"/>`);
      els.push(`<text x="${x}" y="${startY - 19}" text-anchor="middle" fill="${pal.text}" font-size="8" font-family="monospace">${i + 1}</text>`);
    }
  }

  els.push(`<circle cx="${startX - 24}" cy="${startY}" r="8" fill="${pal.bg}" stroke="${pal.text}" stroke-width="1"/>`);
  els.push(`<text x="${startX - 24}" y="${startY + 3}" text-anchor="middle" fill="${pal.text}" font-size="8" font-family="monospace">A</text>`);
  els.push(`<circle cx="${startX - 24}" cy="${startY + drawH}" r="8" fill="${pal.bg}" stroke="${pal.text}" stroke-width="1"/>`);
  els.push(`<text x="${startX - 24}" y="${startY + drawH + 3}" text-anchor="middle" fill="${pal.text}" font-size="8" font-family="monospace">B</text>`);

  els.push(`<rect x="${startX}" y="${startY}" width="${drawW}" height="${drawH}" fill="none" stroke="${pal.col}" stroke-width="1.8"/>`);
  if (!isMono) {
    els.push(`<line x1="${startX}" y1="${startY + drawH / 2}" x2="${startX + drawW}" y2="${startY + drawH / 2}" stroke="${pal.dim}" stroke-width="1.4" stroke-dasharray="6 3"/>`);
  }

  // Left & Right Eave Gutters on Plan
  if (inputs.includeRoofCladding && inputs.gutterLeft) {
    els.push(`<rect x="${startX}" y="${startY - 5}" width="${drawW}" height="5" fill="${pal.col}" fill-opacity="0.45" stroke="${pal.col}" stroke-width="1"/>`);
    els.push(`<text x="${startX + 8}" y="${startY - 8}" fill="${pal.col}" font-size="8" font-family="monospace">LEFT GUTTER (${inputs.gutterWidthMm}mm)</text>`);
  }
  if (inputs.includeRoofCladding && inputs.gutterRight) {
    els.push(`<rect x="${startX}" y="${startY + drawH}" width="${drawW}" height="5" fill="${pal.col}" fill-opacity="0.45" stroke="${pal.col}" stroke-width="1"/>`);
    els.push(`<text x="${startX + 8}" y="${startY + drawH + 14}" fill="${pal.col}" font-size="8" font-family="monospace">RIGHT GUTTER (${inputs.gutterWidthMm}mm)</text>`);
  }

  const purlinLines = Math.max(4, Math.ceil(W / Math.max(0.8, inputs.purlinSpacingM)));
  for (let p = 1; p < purlinLines; p++) {
    const py = startY + (p / purlinLines) * drawH;
    els.push(`<line x1="${startX}" y1="${py}" x2="${startX + drawW}" y2="${py}" stroke="${pal.purlin}" stroke-width="0.9" opacity="0.85"/>`);
  }
  // ===== ROOF SHEET (blue ribbed profile, ribs run ridge → eave) =====
  if (inputs.includeRoofCladding) {
    const sc = inputs.roofSheetColor;

    // 1. base colour of the sheets
    els.push(`<rect x="${startX}" y="${startY}" width="${drawW}" height="${drawH}" fill="${sc}" fill-opacity="0.55" stroke="${sc}" stroke-width="1"/>`);

    // 2. ribs (thin lines every 250 mm, running along the slope)
    const ribStepPx = Math.max(3, 0.25 * scale);
    for (let rx = startX; rx <= startX + drawW + 0.1; rx += ribStepPx) {
      els.push(`<line x1="${rx}" y1="${startY}" x2="${rx}" y2="${startY + drawH}" stroke="#ffffff" stroke-opacity="0.28" stroke-width="0.6"/>`);
      els.push(`<line x1="${rx + ribStepPx / 2}" y1="${startY}" x2="${rx + ribStepPx / 2}" y2="${startY + drawH}" stroke="#000000" stroke-opacity="0.22" stroke-width="0.6"/>`);
    }

    // 3. sheet overlap joints every 1.0 m (darker line)
    const lapStepPx = Math.max(8, 1.0 * scale);
    for (let lx2 = startX; lx2 <= startX + drawW + 0.1; lx2 += lapStepPx) {
      els.push(`<line x1="${lx2}" y1="${startY}" x2="${lx2}" y2="${startY + drawH}" stroke="#000000" stroke-opacity="0.5" stroke-width="1"/>`);
    }

    // 4. ridge cap in the middle (only for gable roofs)
    if (!isMono) {
      els.push(`<rect x="${startX}" y="${startY + drawH / 2 - 2.5}" width="${drawW}" height="5" fill="${sc}" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1"/>`);
      els.push(`<text x="${startX + drawW - 6}" y="${startY + drawH / 2 - 6}" text-anchor="end" fill="${pal.text}" font-size="8" font-family="monospace">RIDGE CAP</text>`);
    }

    els.push(`<text x="${startX + 8}" y="${startY + 14}" fill="#ffffff" font-size="9" font-weight="700" font-family="monospace">${esc(inputs.sheetSpec)}</text>`);
  }
  const bracedBays = Math.min(bays, Math.max(1, inputs.bracedBayPairs));
  const segs = Math.max(2, Math.round(W / 6));
  const bIndices = new Set<number>([0]);
  if (bracedBays >= 2 && bays >= 2) bIndices.add(bays - 1);
  for (const bi of bIndices) {
    const x1 = startX + (bi / bays) * drawW;
    const x2 = startX + ((bi + 1) / bays) * drawW;
    for (let s = 0; s < segs; s++) {
      const y1 = startY + (s / segs) * drawH;
      const y2 = startY + ((s + 1) / segs) * drawH;
      els.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${pal.bracing}" stroke-width="1.1"/>`);
      els.push(`<line x1="${x1}" y1="${y2}" x2="${x2}" y2="${y1}" stroke="${pal.bracing}" stroke-width="1.1"/>`);
    }
  }

  for (const sh of inputs.shutters) {
    if (sh.wall === 'left' || sh.wall === 'right') {
      const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
      const cx = startX + ((bayIdx + 0.5) / bays) * drawW;
      const sw = Math.max(10, sh.widthM * scale);
      const sy = sh.wall === 'left' ? startY : startY + drawH;
      els.push(`<rect x="${cx - sw / 2}" y="${sy - 4}" width="${sw}" height="8" fill="${pal.shutter}" stroke="${pal.bg}" stroke-width="1"/>`);
      els.push(`<text x="${cx}" y="${sy + (sh.wall === 'left' ? -8 : 14)}" text-anchor="middle" fill="${pal.shutter}" font-size="8" font-weight="700" font-family="monospace">${esc(sh.label)}</text>`);
    } else {
      const sx = sh.wall === 'front' ? startX : startX + drawW;
      const cy = startY + (Math.min(3, Math.max(1, sh.bayIndex)) / 4) * drawH;
      const shPx = Math.max(10, sh.widthM * scale);
      els.push(`<rect x="${sx - 4}" y="${cy - shPx / 2}" width="8" height="${shPx}" fill="${pal.shutter}" stroke="${pal.bg}" stroke-width="1"/>`);
      els.push(`<text x="${sx + (sh.wall === 'front' ? -14 : 14)}" y="${cy + 3}" text-anchor="middle" fill="${pal.shutter}" font-size="8" font-weight="700" font-family="monospace">${esc(sh.label)}</text>`);
    }
  }

  const dimY = startY + drawH + 22;
  els.push(`<line x1="${startX}" y1="${dimY}" x2="${startX + drawW}" y2="${dimY}" stroke="${pal.dim}" stroke-width="1"/>`);
  els.push(`<text x="${startX + drawW / 2}" y="${dimY + 12}" text-anchor="middle" fill="${pal.dim}" font-size="10" font-family="monospace">L = ${L.toFixed(2)} m (${bays} bays @ ${res.baySpacingM.toFixed(2)} m)</text>`);
  const dimX = startX + drawW + 24;
  els.push(`<line x1="${dimX}" y1="${startY}" x2="${dimX}" y2="${startY + drawH}" stroke="${pal.dim}" stroke-width="1"/>`);
  els.push(`<text x="${dimX + 8}" y="${startY + drawH / 2}" fill="${pal.dim}" font-size="10" font-family="monospace" transform="rotate(-90 ${dimX + 8} ${startY + drawH / 2})" text-anchor="middle">W = ${W.toFixed(2)} m</text>`);

  return els.join('\n');
}
function corrugatedPath(x1: number, y1: number, x2: number, y2: number, amp: number, pitch: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = uy;   // normal pointing up/outward
  const ny = -ux;
  const pt = (t: number, h: number) => `${x1 + ux * t + nx * h} ${y1 + uy * t + ny * h}`;
  let d = `M ${pt(0, 0)}`;
  for (let t = 0; t < len; t += pitch) {
    const a = Math.min(len, t + pitch * 0.25);
    const b = Math.min(len, t + pitch * 0.4);
    const c = Math.min(len, t + pitch * 0.75);
    const e = Math.min(len, t + pitch);
    d += ` L ${pt(a, 0)} L ${pt(b, amp)} L ${pt(c, amp)} L ${pt(e, 0)}`;
  }
  return d;
}
function renderCrossSectionGroup(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const W = inputs.width;
  const H = res.totalBuildingHeightM;
  const ridgeH = res.ridgeHeightM;
  const isMono = inputs.frameType === 'mono_slope';

  const padX = 56;
  const padY = 44;
  const availW = boxW - padX * 2;
  const availH = boxH - padY * 2;
  const scale = Math.min(availW / W, availH / (ridgeH + 2));
  const drawW = W * scale;
  const baseY = oy + boxH - padY;
  const startX = ox + (boxW - drawW) / 2;
  const eaveY = baseY - H * scale;
  const ridgeY = baseY - ridgeH * scale;

  const els: string[] = [];
  els.push(`<text x="${ox + 14}" y="${oy + 20}" fill="${pal.text}" font-size="12" font-weight="700" font-family="monospace">TYPICAL CROSS SECTION — FRAME (SLOPE 1:${inputs.roofSlopeRatio})</text>`);

  els.push(`<line x1="${startX - 24}" y1="${baseY}" x2="${startX + drawW + 24}" y2="${baseY}" stroke="${pal.muted}" stroke-width="1.5"/>`);
  const drawFooting = (fx: number) => {
    els.push(`<rect x="${fx - 12}" y="${baseY}" width="24" height="10" fill="none" stroke="${pal.footing}" stroke-width="1.4"/>`);
    els.push(`<rect x="${fx - 6}" y="${baseY - 4}" width="12" height="4" fill="${pal.dim}" fill-opacity="0.4" stroke="${pal.dim}" stroke-width="1"/>`);
  };
  drawFooting(startX);
  drawFooting(startX + drawW);

  // Lower Masonry Dado Wall in Cross Section
  if (inputs.includeDadoWall && inputs.dadoWallHeightM > 0) {
    const dadoHpx = Math.min(H - 0.3, inputs.dadoWallHeightM) * scale;
    els.push(`<rect x="${startX - 4}" y="${baseY - dadoHpx}" width="8" height="${dadoHpx}" fill="${pal.dado}" fill-opacity="0.65" stroke="${pal.dado}" stroke-width="1.2"/>`);
    els.push(`<rect x="${startX + drawW - 4}" y="${baseY - dadoHpx}" width="8" height="${dadoHpx}" fill="${pal.dado}" fill-opacity="0.65" stroke="${pal.dado}" stroke-width="1.2"/>`);
    els.push(`<text x="${startX + 10}" y="${baseY - dadoHpx / 2}" fill="${pal.dado}" font-size="8.5" font-family="monospace">${inputs.dadoWallHeightM.toFixed(1)}m MASONRY WALL</text>`);
  }

  const colW1 = Math.max(4, (inputs.colWebDepthStartMm / 1000) * scale);
  const colW2 = Math.max(6, (inputs.colWebDepthEndMm / 1000) * scale);
  els.push(`<polygon points="${startX},${baseY} ${startX + colW1},${baseY} ${startX + colW2},${eaveY} ${startX},${eaveY}" fill="${pal.col}" fill-opacity="0.24" stroke="${pal.col}" stroke-width="1.8"/>`);
  const rightTopY = isMono ? ridgeY : eaveY;
  els.push(`<polygon points="${startX + drawW},${baseY} ${startX + drawW - colW1},${baseY} ${startX + drawW - colW2},${rightTopY} ${startX + drawW},${rightTopY}" fill="${pal.col}" fill-opacity="0.24" stroke="${pal.col}" stroke-width="1.8"/>`);

  // Left & Right Eave Gutters + Down-take pipes in Cross Section
  if (inputs.includeRoofCladding && inputs.gutterLeft) {
    els.push(`<rect x="${startX - 9}" y="${eaveY - 4}" width="8" height="7" fill="${pal.col}" stroke="${pal.dim}" stroke-width="1"/>`);
    els.push(`<line x1="${startX - 5}" y1="${eaveY + 3}" x2="${startX - 5}" y2="${baseY}" stroke="${pal.col}" stroke-width="1.5" stroke-dasharray="3 2"/>`);
  }
  if (inputs.includeRoofCladding && inputs.gutterRight) {
    els.push(`<rect x="${startX + drawW + 1}" y="${rightTopY - 4}" width="8" height="7" fill="${pal.col}" stroke="${pal.dim}" stroke-width="1"/>`);
    els.push(`<line x1="${startX + drawW + 5}" y1="${rightTopY + 3}" x2="${startX + drawW + 5}" y2="${baseY}" stroke="${pal.col}" stroke-width="1.5" stroke-dasharray="3 2"/>`);
  }

  for (let ic = 1; ic <= res.interiorColumnLines; ic++) {
    const frac = ic / (res.interiorColumnLines + 1);
    const ix = startX + frac * drawW;
    const topY = isMono
      ? eaveY - frac * (eaveY - ridgeY)
      : eaveY - (1 - Math.abs(frac - 0.5) * 2) * (eaveY - ridgeY);
    els.push(`<line x1="${ix}" y1="${baseY}" x2="${ix}" y2="${topY}" stroke="${pal.col}" stroke-width="2.5"/>`);
    drawFooting(ix);
  }

  const rafD1 = Math.max(5, (inputs.rafWebDepthStartMm / 1000) * scale);
  const rafD2 = Math.max(4, (inputs.rafWebDepthEndMm / 1000) * scale);
  if (isMono) {
    els.push(`<polygon points="${startX},${eaveY} ${startX + drawW},${ridgeY} ${startX + drawW},${ridgeY + rafD2} ${startX},${eaveY + rafD1}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.8"/>`);
  } else {
    const midX = startX + drawW / 2;
    els.push(`<polygon points="${startX},${eaveY} ${midX},${ridgeY} ${midX},${ridgeY + rafD2} ${startX},${eaveY + rafD1}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.8"/>`);
    els.push(`<polygon points="${midX},${ridgeY} ${startX + drawW},${eaveY} ${startX + drawW},${eaveY + rafD1} ${midX},${ridgeY + rafD2}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.8"/>`);
  }
  // ===== ROOF SHEET PROFILE ON RAFTERS =====
  if (inputs.includeRoofCladding) {
    const pitchPx = Math.max(5, 0.25 * scale);
    const ampPx = 3;
    const sheetStroke = inputs.roofSheetColor;
    if (isMono) {
      els.push(`<path d="${corrugatedPath(startX, eaveY, startX + drawW, ridgeY, ampPx, pitchPx)}" fill="none" stroke="${sheetStroke}" stroke-width="2"/>`);
    } else {
      const midX = startX + drawW / 2;
      els.push(`<path d="${corrugatedPath(startX, eaveY, midX, ridgeY, ampPx, pitchPx)}" fill="none" stroke="${sheetStroke}" stroke-width="2"/>`);
      els.push(`<path d="${corrugatedPath(midX, ridgeY, startX + drawW, eaveY, ampPx, pitchPx)}" fill="none" stroke="${sheetStroke}" stroke-width="2"/>`);
    }
  }
  if (inputs.buildingType === 'multistorey') {
    for (let fl = 1; fl < inputs.floorCount; fl++) {
      const fy = baseY - fl * inputs.eaveHeight * scale;
      els.push(`<line x1="${startX}" y1="${fy}" x2="${startX + drawW}" y2="${fy}" stroke="${pal.decking}" stroke-width="2.6"/>`);
      els.push(`<text x="${startX + 10}" y="${fy - 5}" fill="${pal.decking}" font-size="9" font-family="monospace">FLOOR ${fl} · ${inputs.deckingThicknessMm}mm DECK + ${inputs.slabThicknessMm}mm SLAB</text>`);
    }
  } else if (inputs.includeDecking) {
    const fy = baseY - Math.min(H * 0.52, 3.6) * scale;
    const dw = Math.min(W, inputs.deckingWidth) * scale;
    els.push(`<line x1="${startX}" y1="${fy}" x2="${startX + dw}" y2="${fy}" stroke="${pal.decking}" stroke-width="2.6"/>`);
    els.push(`<text x="${startX + 8}" y="${fy - 5}" fill="${pal.decking}" font-size="9" font-family="monospace">MEZZANINE DECK (${inputs.deckingWidth}m)</text>`);
  }

  els.push(`<line x1="${startX - 18}" y1="${baseY}" x2="${startX - 18}" y2="${eaveY}" stroke="${pal.dim}" stroke-width="1"/>`);
  els.push(`<text x="${startX - 24}" y="${(baseY + eaveY) / 2}" text-anchor="middle" fill="${pal.dim}" font-size="9" font-family="monospace" transform="rotate(-90 ${startX - 24} ${(baseY + eaveY) / 2})">EAVE ${H.toFixed(2)} m</text>`);
  els.push(`<line x1="${startX + drawW + 18}" y1="${baseY}" x2="${startX + drawW + 18}" y2="${ridgeY}" stroke="${pal.dim}" stroke-width="1"/>`);
  els.push(`<text x="${startX + drawW + 28}" y="${(baseY + ridgeY) / 2}" text-anchor="middle" fill="${pal.dim}" font-size="9" font-family="monospace" transform="rotate(-90 ${startX + drawW + 28} ${(baseY + ridgeY) / 2})">RIDGE ${ridgeH.toFixed(2)} m</text>`);
  els.push(`<line x1="${startX}" y1="${baseY + 24}" x2="${startX + drawW}" y2="${baseY + 24}" stroke="${pal.dim}" stroke-width="1"/>`);
  els.push(`<text x="${startX + drawW / 2}" y="${baseY + 36}" text-anchor="middle" fill="${pal.dim}" font-size="10" font-family="monospace">SPAN = ${W.toFixed(2)} m · BASE PL 550×280×${inputs.basePlateThkMm}</text>`);

  return els.join('\n');
}

function renderSideElevationGroup(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const L = inputs.length;
  const H = res.totalBuildingHeightM;
  const bays = Math.max(1, Math.round(inputs.bayCount));

  const padX = 48;
  const padY = 44;
  const availW = boxW - padX * 2;
  const availH = boxH - padY * 2;
  const scale = Math.min(availW / L, availH / (H + 2));
  const drawW = L * scale;
  const drawH = H * scale;
  const startX = ox + (boxW - drawW) / 2;
  const baseY = oy + boxH - padY;
  const topY = baseY - drawH;

  const els: string[] = [];
  els.push(`<text x="${ox + 14}" y="${oy + 20}" fill="${pal.text}" font-size="12" font-weight="700" font-family="monospace">SIDE WALL ELEVATION — ${inputs.includeDadoWall ? `${inputs.dadoWallHeightM}m MASONRY WALL + PEB ABOVE` : 'FULL PEB CLADDING'}</text>`);
  els.push(`<line x1="${startX - 15}" y1="${baseY}" x2="${startX + drawW + 15}" y2="${baseY}" stroke="${pal.muted}" stroke-width="1.5"/>`);

  // Dado Wall Band in Side Elevation
  const dadoH = inputs.includeDadoWall ? Math.min(H - 0.3, inputs.dadoWallHeightM) : 0;
  const dadoHpx = dadoH * scale;
  if (dadoHpx > 0) {
    els.push(`<rect x="${startX}" y="${baseY - dadoHpx}" width="${drawW}" height="${dadoHpx}" fill="${pal.dado}" fill-opacity="0.22" stroke="${pal.dado}" stroke-width="1.4"/>`);
    els.push(`<text x="${startX + 10}" y="${baseY - dadoHpx / 2 + 3}" fill="${pal.dado}" font-size="9" font-weight="700" font-family="monospace">${dadoH.toFixed(1)}m MASONRY DADO WALL (${inputs.dadoWallThkMm}mm)</text>`);
  }

  // Eave Gutter & Down-take pipes
  els.push(`<line x1="${startX}" y1="${topY}" x2="${startX + drawW}" y2="${topY}" stroke="${pal.rafter}" stroke-width="2"/>`);
  if (inputs.includeRoofCladding && (inputs.gutterLeft || inputs.gutterRight)) {
    els.push(`<rect x="${startX}" y="${topY - 5}" width="${drawW}" height="5" fill="${pal.col}" fill-opacity="0.55" stroke="${pal.col}" stroke-width="1"/>`);
  }

  for (let i = 0; i <= bays; i++) {
    const x = startX + (i / bays) * drawW;
    els.push(`<line x1="${x}" y1="${baseY}" x2="${x}" y2="${topY}" stroke="${pal.col}" stroke-width="1.8"/>`);
    els.push(`<rect x="${x - 6}" y="${baseY}" width="12" height="6" fill="none" stroke="${pal.footing}" stroke-width="1"/>`);
    if (bays <= 20 || i % 2 === 0 || i === bays) {
      els.push(`<text x="${x}" y="${topY - 9}" text-anchor="middle" fill="${pal.text}" font-size="8" font-family="monospace">${i + 1}</text>`);
    }
  }

  // Girts shifted above masonry dado wall
  if (inputs.includeWallCladding) {
    const sheetStartY = baseY - dadoHpx;
    const sheetSpanPx = drawH - dadoHpx;
    for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
      const gy = sheetStartY - (g / (inputs.girtLinesPerWall + 1)) * sheetSpanPx;
      els.push(`<line x1="${startX}" y1="${gy}" x2="${startX + drawW}" y2="${gy}" stroke="${pal.girt}" stroke-width="1.1"/>`);
    }
  }

  const bracedBays = Math.min(bays, Math.max(1, inputs.bracedBayPairs));
  const bIndices = new Set<number>([0]);
  if (bracedBays >= 2 && bays >= 2) bIndices.add(bays - 1);
  for (const bi of bIndices) {
    const x1 = startX + (bi / bays) * drawW;
    const x2 = startX + ((bi + 1) / bays) * drawW;
    els.push(`<line x1="${x1}" y1="${baseY}" x2="${x2}" y2="${topY}" stroke="${pal.bracing}" stroke-width="1.3"/>`);
    els.push(`<line x1="${x1}" y1="${topY}" x2="${x2}" y2="${baseY}" stroke="${pal.bracing}" stroke-width="1.3"/>`);
  }

  for (const sh of inputs.shutters.filter((s) => s.wall === 'left' || s.wall === 'right')) {
    const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
    const cx = startX + ((bayIdx + 0.5) / bays) * drawW;
    const sw = Math.max(14, sh.widthM * scale);
    const shH = Math.min(drawH - 4, sh.heightM * scale);
    els.push(`<rect x="${cx - sw / 2}" y="${baseY - shH}" width="${sw}" height="${shH}" fill="${pal.shutter}" fill-opacity="0.3" stroke="${pal.shutter}" stroke-width="2"/>`);
    for (let slat = 1; slat < 6; slat++) {
      const sy = baseY - (slat / 6) * shH;
      els.push(`<line x1="${cx - sw / 2}" y1="${sy}" x2="${cx + sw / 2}" y2="${sy}" stroke="${pal.shutter}" stroke-width="0.7"/>`);
    }
    els.push(`<text x="${cx}" y="${baseY - shH - 5}" text-anchor="middle" fill="${pal.shutter}" font-size="8.5" font-weight="700" font-family="monospace">${esc(sh.label)} (${sh.widthM}×${sh.heightM}m)</text>`);
  }

  els.push(`<text x="${startX + drawW / 2}" y="${baseY + 22}" text-anchor="middle" fill="${pal.dim}" font-size="10" font-family="monospace">${bays} BAYS × ${res.baySpacingM.toFixed(2)} m = ${L.toFixed(2)} m · ${inputs.shutters.length} SHUTTER(S) · ${res.downPipeCount} DOWN-PIPES</text>`);
  return els.join('\n');
}

function renderConnectionsDetailGroup(
  inputs: ProjectInputs,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  els.push(`<text x="${ox + 20}" y="${oy + 28}" fill="${pal.text}" font-size="14" font-weight="700" font-family="monospace">STRUCTURAL CONNECTION &amp; BASE PLATE BOLT DETAILS</text>`);

  const lx = ox + 40;
  const ly = oy + 65;
  const lw = (boxW - 110) / 2;
  const lh = boxH - 110;
  els.push(`<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" fill="none" stroke="${pal.grid}" stroke-width="1.2"/>`);
  els.push(`<text x="${lx + 14}" y="${ly + 24}" fill="${pal.col}" font-size="12" font-weight="700" font-family="monospace">1. COLUMN BASE PLATE &amp; ANCHOR BOLTS</text>`);

  const bpX = lx + lw / 2 - 90;
  const bpY = ly + 70;
  const bpW = 180;
  const bpH = 110;
  els.push(`<rect x="${bpX}" y="${bpY}" width="${bpW}" height="${bpH}" fill="${pal.col}" fill-opacity="0.15" stroke="${pal.col}" stroke-width="2"/>`);
  els.push(`<rect x="${bpX + 35}" y="${bpY + 20}" width="110" height="10" fill="${pal.rafter}"/>`);
  els.push(`<rect x="${bpX + 35}" y="${bpY + 80}" width="110" height="10" fill="${pal.rafter}"/>`);
  els.push(`<rect x="${bpX + 86}" y="${bpY + 30}" width="8" height="50" fill="${pal.rafter}"/>`);

  const boltCoords =
    inputs.anchorBoltsPerColumn === 6
      ? [
          [bpX + 18, bpY + 18],
          [bpX + bpW / 2, bpY + 14],
          [bpX + bpW - 18, bpY + 18],
          [bpX + 18, bpY + bpH - 18],
          [bpX + bpW / 2, bpY + bpH - 14],
          [bpX + bpW - 18, bpY + bpH - 18],
        ]
      : [
          [bpX + 18, bpY + 18],
          [bpX + bpW - 18, bpY + 18],
          [bpX + 18, bpY + bpH - 18],
          [bpX + bpW - 18, bpY + bpH - 18],
        ];
  for (const [bx, by] of boltCoords) {
    els.push(`<circle cx="${bx}" cy="${by}" r="7" fill="${pal.bracing}" fill-opacity="0.3" stroke="${pal.bracing}" stroke-width="2"/>`);
    els.push(`<circle cx="${bx}" cy="${by}" r="3" fill="${pal.dim}"/>`);
  }
  els.push(`<text x="${lx + lw / 2}" y="${bpY + bpH + 26}" text-anchor="middle" fill="${pal.dim}" font-size="11" font-family="monospace">BASE PLATE: PL 550×280×${inputs.basePlateThkMm} mm</text>`);
  els.push(`<text x="${lx + lw / 2}" y="${bpY + bpH + 44}" text-anchor="middle" fill="${pal.bracing}" font-size="11" font-family="monospace">ANCHOR BOLTS: ${inputs.anchorBoltsPerColumn}-M20×600 F1554 Gr36</text>`);

  const pedY = bpY + bpH + 95;
  els.push(`<rect x="${bpX - 20}" y="${pedY + 24}" width="220" height="70" fill="${pal.footing}" fill-opacity="0.2" stroke="${pal.footing}" stroke-width="1.5"/>`);
  els.push(`<rect x="${bpX}" y="${pedY + 12}" width="180" height="12" fill="${pal.dim}" fill-opacity="0.3" stroke="${pal.dim}" stroke-width="1"/>`);
  els.push(`<rect x="${bpX}" y="${pedY}" width="180" height="12" fill="${pal.col}" fill-opacity="0.4" stroke="${pal.col}" stroke-width="1.8"/>`);
  els.push(`<rect x="${bpX + 45}" y="${pedY - 70}" width="90" height="70" fill="${pal.col}" fill-opacity="0.2" stroke="${pal.col}" stroke-width="1.8"/>`);
  els.push(`<line x1="${bpX + 18}" y1="${pedY - 12}" x2="${bpX + 18}" y2="${pedY + 80}" stroke="${pal.bracing}" stroke-width="3"/>`);
  els.push(`<line x1="${bpX + bpW - 18}" y1="${pedY - 12}" x2="${bpX + bpW - 18}" y2="${pedY + 80}" stroke="${pal.bracing}" stroke-width="3"/>`);
  els.push(`<text x="${lx + lw / 2}" y="${pedY + 114}" text-anchor="middle" fill="${pal.text}" font-size="10" font-family="monospace">40mm NON-SHRINK GROUT + RCC PEDESTAL</text>`);

  const rx = lx + lw + 30;
  els.push(`<rect x="${rx}" y="${ly}" width="${lw}" height="${lh}" fill="none" stroke="${pal.grid}" stroke-width="1.2"/>`);
  els.push(`<text x="${rx + 14}" y="${ly + 24}" fill="${pal.rafter}" font-size="12" font-weight="700" font-family="monospace">2. KNEE MOMENT END-PLATE &amp; A325 BOLTS</text>`);

  const kx = rx + 110;
  const ky = ly + 170;
  els.push(`<polygon points="${kx},${ky + 200} ${kx + 65},${ky + 200} ${kx + 95},${ky} ${kx},${ky}" fill="${pal.col}" fill-opacity="0.22" stroke="${pal.col}" stroke-width="2"/>`);
  els.push(`<polygon points="${kx + 95},${ky} ${kx + 320},${ky - 45} ${kx + 320},${ky + 40} ${kx + 95},${ky + 110}" fill="${pal.rafter}" fill-opacity="0.22" stroke="${pal.rafter}" stroke-width="2"/>`);
  els.push(`<line x1="${kx + 95}" y1="${ky - 10}" x2="${kx + 95}" y2="${ky + 125}" stroke="${pal.dim}" stroke-width="5"/>`);
  els.push(`<line x1="${kx}" y1="${ky}" x2="${kx + 95}" y2="${ky}" stroke="${pal.dim}" stroke-width="4"/>`);
  els.push(`<line x1="${kx}" y1="${ky + 55}" x2="${kx + 90}" y2="${ky + 55}" stroke="${pal.purlin}" stroke-width="2.5"/>`);
  els.push(`<line x1="${kx}" y1="${ky + 105}" x2="${kx + 90}" y2="${ky + 105}" stroke="${pal.purlin}" stroke-width="2.5"/>`);
  for (let b = 0; b < 5; b++) {
    const by = ky + 8 + b * 24;
    els.push(`<rect x="${kx + 84}" y="${by}" width="22" height="7" rx="2" fill="${pal.bracing}"/>`);
  }
  els.push(`<text x="${rx + lw / 2}" y="${ky + 235}" text-anchor="middle" fill="${pal.dim}" font-size="11" font-family="monospace">END PLATE: PL ${inputs.colFlangeWidthMm - 10}×${inputs.colWebDepthEndMm + 100}×24 mm</text>`);
  els.push(`<text x="${rx + lw / 2}" y="${ky + 255}" text-anchor="middle" fill="${pal.bracing}" font-size="11" font-family="monospace">HS BOLTS: M20 / M24 A325 Gr 8.8 / 10.9</text>`);
  els.push(`<text x="${rx + lw / 2}" y="${ky + 275}" text-anchor="middle" fill="${pal.purlin}" font-size="11" font-family="monospace">STIFFENERS: 4-PL 82×14 + FLANGE BRACES L40×40×4</text>`);

  return els.join('\n');
}

function renderDeckingDetailGroup(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  els.push(`<text x="${ox + 20}" y="${oy + 28}" fill="${pal.text}" font-size="14" font-weight="700" font-family="monospace">COMPOSITE DECKING SHEET &amp; SLAB DETAIL</text>`);

  const cx = ox + 80;
  const cy = oy + boxH * 0.56;
  const w = boxW - 160;
  const ribW = w / 6;
  const ribH = 44;
  const slabH = 74;

  els.push(`<rect x="${cx}" y="${cy - slabH}" width="${w}" height="${slabH}" fill="${pal.muted}" fill-opacity="0.18" stroke="${pal.text}" stroke-width="1.2"/>`);

  let d = `M ${cx} ${cy}`;
  for (let i = 0; i < 6; i++) {
    const sx = cx + i * ribW;
    d += ` L ${sx + ribW * 0.25} ${cy} L ${sx + ribW * 0.35} ${cy - ribH} L ${sx + ribW * 0.65} ${cy - ribH} L ${sx + ribW * 0.75} ${cy} L ${sx + ribW} ${cy}`;
  }
  els.push(`<path d="${d}" fill="none" stroke="${pal.decking}" stroke-width="3"/>`);

  const beamX = cx + w * 0.5;
  els.push(`<rect x="${beamX - 36}" y="${cy}" width="72" height="8" fill="${pal.col}" fill-opacity="0.35" stroke="${pal.col}" stroke-width="1.5"/>`);
  els.push(`<rect x="${beamX - 6}" y="${cy + 8}" width="12" height="68" fill="${pal.col}" fill-opacity="0.35" stroke="${pal.col}" stroke-width="1.5"/>`);
  els.push(`<rect x="${beamX - 36}" y="${cy + 76}" width="72" height="8" fill="${pal.col}" fill-opacity="0.35" stroke="${pal.col}" stroke-width="1.5"/>`);

  els.push(`<line x1="${beamX}" y1="${cy}" x2="${beamX}" y2="${cy - 54}" stroke="${pal.bracing}" stroke-width="4"/>`);
  els.push(`<rect x="${beamX - 8}" y="${cy - 58}" width="16" height="5" fill="${pal.bracing}"/>`);
  els.push(`<text x="${beamX + 16}" y="${cy - 50}" fill="${pal.bracing}" font-size="11" font-family="monospace">Ø19×100mm SHEAR STUD (${res.shearStudCount} nos)</text>`);

  els.push(`<line x1="${cx + 10}" y1="${cy - slabH + 18}" x2="${cx + w - 10}" y2="${cy - slabH + 18}" stroke="${pal.rafter}" stroke-width="1.6" stroke-dasharray="8 4"/>`);
  els.push(`<text x="${cx + 14}" y="${cy - slabH + 12}" fill="${pal.rafter}" font-size="10" font-family="monospace">BRC WIRE MESH + M25 CONCRETE TOPPING (${inputs.slabThicknessMm} mm TOTAL)</text>`);
  els.push(`<text x="${cx}" y="${cy + 26}" fill="${pal.decking}" font-size="11" font-family="monospace">DECK PROFILE: ${inputs.deckingThicknessMm.toFixed(1)} mm TCT GI 275 GSM · AREA = ${res.deckingAreaSqm} m² (${res.deckingSheetCount} SHEETS)</text>`);
  els.push(`<text x="${cx}" y="${cy + 44}" fill="${pal.dim}" font-size="11" font-family="monospace">CONCRETE VOLUME: ${res.slabConcreteCum} m³ · LIVE LOAD: ${inputs.deckingLiveLoadKpa} kN/m²</text>`);

  return els.join('\n');
}

export function renderCadSvg(
  sheet: CadSheetType,
  inputs: ProjectInputs,
  res: EstimationResult,
  theme: CadTheme = 'dark',
  responsive = false
): string {
  const pal = getPalette(theme);
  const W = 1200;
  const H = 820;

  let body = '';
  if (sheet === 'gad') {
    body += `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${pal.border}" stroke-width="2"/>`;
    body += `<rect x="18" y="18" width="760" height="420" fill="none" stroke="${pal.grid}" stroke-width="1"/>`;
    body += renderRoofPlanGroup(inputs, res, pal, 18, 18, 760, 420);

    body += `<rect x="786" y="18" width="396" height="420" fill="none" stroke="${pal.grid}" stroke-width="1"/>`;
    body += renderCrossSectionGroup(inputs, res, pal, 786, 18, 396, 420);

    body += `<rect x="18" y="446" width="760" height="356" fill="none" stroke="${pal.grid}" stroke-width="1"/>`;
    body += renderSideElevationGroup(inputs, res, pal, 18, 446, 760, 356);

    const tx = 786;
    const ty = 446;
    const tw = 396;
    const th = 356;
    body += `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="${pal.titleBg}" stroke="${pal.border}" stroke-width="1.4"/>`;
    body += `<text x="${tx + 14}" y="${ty + 24}" fill="${pal.col}" font-size="13" font-weight="700" font-family="monospace">${esc(inputs.companyName)} — TITLE BLOCK</text>`;
    body += `<line x1="${tx}" y1="${ty + 34}" x2="${tx + tw}" y2="${ty + 34}" stroke="${pal.border}" stroke-width="1"/>`;

    const gutterTxt = `${inputs.gutterLeft ? 'L' : '-'}/${inputs.gutterRight ? 'R' : '-'} (${res.gutterTotalLengthM}m)`;
    const metaLines = [
      `PROJECT : ${esc(inputs.projectCode)} — ${esc(inputs.projectName.slice(0, 30))}`,
      `CLIENT  : ${esc(inputs.clientName.slice(0, 38))}`,
      `SITE    : ${esc(inputs.clientLocation.slice(0, 38))}`,
      `SIZE    : ${inputs.width}m (W) × ${inputs.length}m (L) × ${res.totalBuildingHeightM}m (H)`,
      `STEEL   : ${res.totalSteelTonnes} MT (${res.steelIntensityKgPerSqm} kg/m²)`,
      `GUTTERS : ${gutterTxt} · ${res.downPipeCount} pipes`,
      `DADO    : ${inputs.includeDadoWall ? `${inputs.dadoWallHeightM}m Masonry (${res.dadoWallAreaSqm} m²)` : 'None (Full PEB)'}`,
      `SHUTTERS: ${inputs.shutters.length} opening(s) (${res.shutterAreaSqm} m²)`,
      `DECKING : ${res.deckingAreaSqm > 0 ? `${res.deckingAreaSqm} m² (${inputs.deckingThicknessMm}mm)` : 'N/A'}`,
    ];
    metaLines.forEach((line, idx) => {
      body += `<text x="${tx + 14}" y="${ty + 56 + idx * 21}" fill="${pal.text}" font-size="10" font-family="monospace">${line}</text>`;
    });

    const ly = ty + 266;
    body += `<line x1="${tx}" y1="${ly}" x2="${tx + tw}" y2="${ly}" stroke="${pal.border}" stroke-width="1"/>`;
    body += `<text x="${tx + 14}" y="${ly + 18}" fill="${pal.dim}" font-size="10" font-weight="700" font-family="monospace">LAYER LEGEND:</text>`;
    const leg = [
      { label: 'COLUMNS', c: pal.col, x: tx + 14, y: ly + 36 },
      { label: 'RAFTERS', c: pal.rafter, x: tx + 115, y: ly + 36 },
      { label: 'PURLINS', c: pal.purlin, x: tx + 215, y: ly + 36 },
      { label: 'GIRTS', c: pal.girt, x: tx + 310, y: ly + 36 },
      { label: 'X-BRACING', c: pal.bracing, x: tx + 14, y: ly + 56 },
      { label: 'DADO WALL', c: pal.dado, x: tx + 115, y: ly + 56 },
      { label: 'SHUTTERS', c: pal.shutter, x: tx + 215, y: ly + 56 },
    ];
    for (const l of leg) {
      body += `<line x1="${l.x}" y1="${l.y - 3}" x2="${l.x + 16}" y2="${l.y - 3}" stroke="${l.c}" stroke-width="3"/>`;
      body += `<text x="${l.x + 22}" y="${l.y}" fill="${pal.text}" font-size="9" font-family="monospace">${l.label}</text>`;
    }
    body += `<text x="${tx + 14}" y="${ty + th - 12}" fill="${pal.muted}" font-size="9" font-family="monospace">${esc(inputs.companyName)} · ${res.generatedAt}</text>`;
  } else if (sheet === 'roof_plan') {
    body += `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${pal.border}" stroke-width="2"/>`;
    body += renderRoofPlanGroup(inputs, res, pal, 20, 20, W - 40, H - 60);
  } else if (sheet === 'cross_section') {
    body += `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${pal.border}" stroke-width="2"/>`;
    body += renderCrossSectionGroup(inputs, res, pal, 20, 20, W - 40, H - 60);
  } else if (sheet === 'side_elevation') {
    body += `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${pal.border}" stroke-width="2"/>`;
    body += renderSideElevationGroup(inputs, res, pal, 20, 20, W - 40, H - 60);
  } else if (sheet === 'connections') {
    body += `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${pal.border}" stroke-width="2"/>`;
    body += renderConnectionsDetailGroup(inputs, pal, 20, 20, W - 40, H - 40);
  } else {
    body += `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${pal.border}" stroke-width="2"/>`;
    body += renderDeckingDetailGroup(inputs, res, pal, 20, 20, W - 40, H - 60);
  }

  const sizeAttrs = responsive
    ? `width="100%" height="100%" preserveAspectRatio="xMidYMid meet"`
    : `width="${W}" height="${H}"`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${sizeAttrs} style="background:${pal.bg};display:block;max-width:100%;height:auto">${body}</svg>`;
}

export async function svgToPngDataUrl(svgString: string, width = 1800, height = 1230): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}
