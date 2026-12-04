import { isCurveRoofFrame, isMonoSlopeFrame } from '../engine/pebCalculator';
import { PEB_FRAME_OPTIONS } from '../engine/presets';
import type { EstimationResult, ProjectInputs } from '../types/peb';

export type CadSheetType =
  | 'gad'
  | 'base_plate_plan'
  | 'cross_section'
  | 'bracing_plan'
  | 'purlin_plan'
  | 'side_elevation'
  | 'connections';

export type CadTheme = 'dark' | 'print';

interface Palette {
  bg: string;
  border: string;
  subBorder: string;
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
  monitor: string;
  crane: string;
  titleBg: string;
}

function getPalette(theme: CadTheme): Palette {
  if (theme === 'print') {
    return {
      bg: '#ffffff',
      border: '#0f172a',
      subBorder: '#334155',
      grid: '#cbd5e1',
      dim: '#b45309',
      text: '#0f172a',
      muted: '#475569',
      col: '#0369a1',
      rafter: '#047857',
      purlin: '#7e22ce',
      girt: '#1d4ed8',
      bracing: '#dc2626',
      decking: '#d97706',
      shutter: '#ea580c',
      dado: '#57534e',
      footing: '#475569',
      monitor: '#0f766e',
      crane: '#9333ea',
      titleBg: '#f8fafc',
    };
  }
  return {
    bg: '#08101c',
    border: '#38bdf8',
    subBorder: '#1e3a5f',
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
    monitor: '#2dd4bf',
    crane: '#c084fc',
    titleBg: '#0c1526',
  };
}

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function frameLabel(inputs: ProjectInputs): string {
  return PEB_FRAME_OPTIONS.find((f) => f.id === inputs.frameType)?.label ?? inputs.frameType.toUpperCase();
}

function dimLineH(x1: number, x2: number, y: number, label: string, color: string): string {
  const mx = (x1 + x2) / 2;
  return [
    `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}" stroke-width="0.9"/>`,
    `<line x1="${x1}" y1="${y - 4}" x2="${x1}" y2="${y + 4}" stroke="${color}" stroke-width="0.9"/>`,
    `<line x1="${x2}" y1="${y - 4}" x2="${x2}" y2="${y + 4}" stroke="${color}" stroke-width="0.9"/>`,
    `<text x="${mx}" y="${y - 3}" text-anchor="middle" fill="${color}" font-size="8.5" font-weight="600" font-family="monospace">${esc(label)}</text>`,
  ].join('\n');
}

function dimLineV(x: number, y1: number, y2: number, label: string, color: string, side: 'left' | 'right' = 'left'): string {
  const my = (y1 + y2) / 2;
  const tx = side === 'left' ? x - 6 : x + 9;
  return [
    `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${color}" stroke-width="0.9"/>`,
    `<line x1="${x - 4}" y1="${y1}" x2="${x + 4}" y2="${y1}" stroke="${color}" stroke-width="0.9"/>`,
    `<line x1="${x - 4}" y1="${y2}" x2="${x + 4}" y2="${y2}" stroke="${color}" stroke-width="0.9"/>`,
    `<text x="${tx}" y="${my}" text-anchor="middle" fill="${color}" font-size="8.5" font-weight="600" font-family="monospace" transform="rotate(-90 ${tx} ${my})">${esc(label)}</text>`,
  ].join('\n');
}

function gridBubble(cx: number, cy: number, label: string, pal: Palette, r = 9): string {
  return [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${pal.bg}" stroke="${pal.text}" stroke-width="1.1"/>`,
    `<text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="${pal.text}" font-size="8" font-weight="700" font-family="monospace">${esc(label)}</text>`,
  ].join('\n');
}

function corrugatedPath(x1: number, y1: number, x2: number, y2: number, amp: number, pitch: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return '';
  const ux = dx / len;
  const uy = dy / len;
  const nx = uy;
  const ny = -ux;
  const pt = (t: number, h: number) => `${(x1 + ux * t + nx * h).toFixed(1)} ${(y1 + uy * t + ny * h).toFixed(1)}`;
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

/**
 * Evaluates roof elevation Y (in meters above floor) at X in [0..effectiveTotalWidthM]
 */
function roofHeightAtX(xM: number, inputs: ProjectInputs, res: EstimationResult): number {
  const W = inputs.width;
  const H = res.totalBuildingHeightM;
  const ridgeH = res.ridgeHeightM;
  const ft = inputs.frameType;

  if (isMonoSlopeFrame(ft)) {
    return H + (xM / W) * (ridgeH - H);
  }
  if (isCurveRoofFrame(ft)) {
    const u = (xM - W / 2) / (W / 2); // -1..1
    return H + (ridgeH - H) * (1 - u * u);
  }
  if (ft === 'multi_gable') {
    const gCount = Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2)));
    const subW = W / gCount;
    const localX = ((xM % subW) + subW) % subW;
    const u = Math.abs(localX - subW / 2) / (subW / 2);
    return H + (ridgeH - H) * (1 - u);
  }
  if (ft === 'lean_to') {
    if (xM <= W) {
      const u = Math.abs(xM - W / 2) / (W / 2);
      return H + (ridgeH - H) * (1 - u);
    }
    const ltW = Math.max(3, inputs.leanToWidthM || 8);
    const ltEaveH = Math.max(2.6, Math.min(H - 0.5, inputs.leanToEaveHeightM || 4.2));
    const ltTopH = Math.min(H - 0.1, ltEaveH + ltW / Math.max(4, inputs.leanToSlopeRatio || 10));
    const frac = Math.min(1, (xM - W) / ltW);
    return ltTopH - frac * (ltTopH - ltEaveH);
  }
  // Standard double slope (clear_span, multi_span_1, multi_span_2, eot_crane, mezzanine, multilevel_mezzanine)
  const u = Math.abs(xM - W / 2) / (W / 2);
  return H + (ridgeH - H) * (1 - u);
}

/**
 * Computes column line X positions (in meters) across building width
 */
function getColumnGridLinesM(inputs: ProjectInputs, res: EstimationResult): Array<{ x: number; label: string }> {
  const W = inputs.width;
  const lines: Array<{ x: number; label: string }> = [{ x: 0, label: 'A' }];
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  for (let ic = 1; ic <= res.interiorColumnLines; ic++) {
    const frac = ic / (res.interiorColumnLines + 1);
    lines.push({ x: frac * W, label: letters[ic] ?? String(ic + 1) });
  }
  lines.push({ x: W, label: letters[res.interiorColumnLines + 1] ?? 'B' });
  if (inputs.frameType === 'lean_to') {
    lines.push({
      x: res.effectiveTotalWidthM,
      label: letters[res.interiorColumnLines + 2] ?? 'C',
    });
  }
  return lines;
}

// =============================================================================
// 1. ROOF PLAN / BRACING PLAN / PURLIN PLAN RENDERERS
// =============================================================================
function renderPlanGroup(
  mode: 'gad_roof' | 'bracing_plan' | 'purlin_plan' | 'base_plate_plan',
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const W = res.effectiveTotalWidthM;
  const mainW = inputs.width;
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const isMono = isMonoSlopeFrame(inputs.frameType);
  const isMultiGable = inputs.frameType === 'multi_gable';
  const gableCount = isMultiGable ? Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2))) : 1;

  const padX = 68;
  const padY = 58;
  const availW = boxW - padX * 2;
  const availH = boxH - padY * 2;
  const scale = Math.min(availW / L, availH / W);
  const drawW = L * scale;
  const drawH = W * scale;
  const startX = ox + (boxW - drawW) / 2;
  const startY = oy + (boxH - drawH) / 2 + 4;

  const els: string[] = [];
  const titleMap = {
    gad_roof: `ROOF FRAMING PLAN (${W}m × ${L}m · ${bays} BAYS @ ${res.baySpacingM.toFixed(2)}m)`,
    base_plate_plan: `BASE PLATE & ANCHOR BOLT LAYOUT (${W * 1000} × ${L * 1000} mm C/C)`,
    bracing_plan: `RAFTER, TIE BEAM & X-BRACING LAYOUT (${res.resolvedBracings.length} BRACED BAYS)`,
    purlin_plan: `PURLIN (${inputs.purlinProfile}) & SAG ROD (Ø12) LAYOUT`,
  };
  els.push(`<text x="${ox + 14}" y="${oy + 22}" fill="${pal.text}" font-size="11.5" font-weight="700" font-family="monospace">${esc(titleMap[mode])}</text>`);

  // Column Grid Lines (X = 1..bays+1)
  for (let i = 0; i <= bays; i++) {
    const x = startX + (i / bays) * drawW;
    els.push(`<line x1="${x}" y1="${startY - 20}" x2="${x}" y2="${startY + drawH + 18}" stroke="${pal.grid}" stroke-width="0.9" stroke-dasharray="4 3"/>`);
    if (mode !== 'base_plate_plan') {
      const rafW = i === 0 || i === bays ? 1.5 : 2.1;
      els.push(`<line x1="${x}" y1="${startY}" x2="${x}" y2="${startY + drawH}" stroke="${pal.rafter}" stroke-width="${rafW}"/>`);
    }
    if (bays <= 22 || i % 2 === 0 || i === bays) {
      els.push(gridBubble(x, startY - 24, String(i + 1), pal, 8));
    }
  }

  // Horizontal Grid Lines (A, B, C...)
  const colLines = getColumnGridLinesM(inputs, res);
  for (const cl of colLines) {
    const gy = startY + (cl.x / W) * drawH;
    els.push(`<line x1="${startX - 18}" y1="${gy}" x2="${startX + drawW + 14}" y2="${gy}" stroke="${pal.grid}" stroke-width="0.9" stroke-dasharray="4 3"/>`);
    els.push(gridBubble(startX - 24, gy, cl.label, pal, 8));
  }

  // Building Perimeter Outline
  els.push(`<rect x="${startX}" y="${startY}" width="${drawW}" height="${drawH}" fill="none" stroke="${pal.col}" stroke-width="1.6"/>`);

  // Roof Sheet shading on gad_roof only
  if (mode === 'gad_roof' && inputs.includeRoofCladding) {
    const sc = inputs.roofSheetColor;
    els.push(`<rect x="${startX}" y="${startY}" width="${drawW}" height="${drawH}" fill="${sc}" fill-opacity="0.28" stroke="${sc}" stroke-width="0.8"/>`);
    const ribStepPx = Math.max(4, 0.35 * scale);
    for (let rx = startX; rx <= startX + drawW + 0.1; rx += ribStepPx) {
      els.push(`<line x1="${rx}" y1="${startY}" x2="${rx}" y2="${startY + drawH}" stroke="#ffffff" stroke-opacity="0.16" stroke-width="0.6"/>`);
    }
  }

  // Ridge Line(s)
  if (!isMono && mode !== 'base_plate_plan') {
    if (isMultiGable) {
      for (let g = 0; g < gableCount; g++) {
        const ridgeX = ((g + 0.5) / gableCount) * mainW;
        const ry = startY + (ridgeX / W) * drawH;
        els.push(`<line x1="${startX}" y1="${ry}" x2="${startX + drawW}" y2="${ry}" stroke="${pal.dim}" stroke-width="1.3" stroke-dasharray="6 3"/>`);
        els.push(`<text x="${startX + 8}" y="${ry - 4}" fill="${pal.dim}" font-size="7.5" font-family="monospace">C/L RIDGE ${g + 1}</text>`);
      }
    } else {
      const ry = startY + ((mainW / 2) / W) * drawH;
      els.push(`<line x1="${startX}" y1="${ry}" x2="${startX + drawW}" y2="${ry}" stroke="${pal.dim}" stroke-width="1.3" stroke-dasharray="6 3"/>`);
      els.push(`<text x="${startX + drawW - 6}" y="${ry - 4}" text-anchor="end" fill="${pal.dim}" font-size="7.5" font-family="monospace">C/L OF RIDGE</text>`);
    }
  }

  // Roof Monitor Footprint on Plan
  if (res.roofMonitor.enabled && mode !== 'base_plate_plan') {
    const monWpx = (res.roofMonitor.widthM / W) * drawH;
    const monLpx = (res.roofMonitor.lengthM / L) * drawW;
    const monX = startX + (drawW - monLpx) / 2;
    const ridgeCenterY = startY + ((mainW / 2) / W) * drawH;
    els.push(`<rect x="${monX}" y="${ridgeCenterY - monWpx / 2}" width="${monLpx}" height="${monWpx}" fill="${pal.monitor}" fill-opacity="0.18" stroke="${pal.monitor}" stroke-width="1.5"/>`);
    els.push(`<text x="${monX + monLpx / 2}" y="${ridgeCenterY + 3}" text-anchor="middle" fill="${pal.monitor}" font-size="8" font-weight="700" font-family="monospace">ROOF MONITOR (${res.roofMonitor.widthM}m × ${res.roofMonitor.heightM}m H)</text>`);
  }

  // Gutters on Plan
  if (inputs.includeRoofCladding && mode !== 'base_plate_plan') {
    if (inputs.gutterLeft) {
      els.push(`<rect x="${startX}" y="${startY - 5}" width="${drawW}" height="5" fill="${pal.col}" fill-opacity="0.45" stroke="${pal.col}" stroke-width="0.9"/>`);
      els.push(`<text x="${startX + 6}" y="${startY - 7}" fill="${pal.col}" font-size="7.5" font-family="monospace">EAVE GUTTER (${inputs.gutterWidthMm}mm)</text>`);
    }
    if (inputs.gutterRight) {
      els.push(`<rect x="${startX}" y="${startY + drawH}" width="${drawW}" height="5" fill="${pal.col}" fill-opacity="0.45" stroke="${pal.col}" stroke-width="0.9"/>`);
      els.push(`<text x="${startX + 6}" y="${startY + drawH + 13}" fill="${pal.col}" font-size="7.5" font-family="monospace">EAVE GUTTER (${inputs.gutterWidthMm}mm)</text>`);
    }
  }

  // Purlin & Sag Rod Lines
  if (mode === 'gad_roof' || mode === 'purlin_plan') {
    const purlinLines = Math.max(4, Math.ceil(W / Math.max(0.8, inputs.purlinSpacingM)));
    for (let p = 1; p < purlinLines; p++) {
      const py = startY + (p / purlinLines) * drawH;
      els.push(`<line x1="${startX}" y1="${py}" x2="${startX + drawW}" y2="${py}" stroke="${pal.purlin}" stroke-width="${mode === 'purlin_plan' ? 1.15 : 0.8}" opacity="0.85"/>`);
    }
    if (mode === 'purlin_plan') {
      // Draw Sag Rods (2 rows per bay!)
      for (let b = 0; b < bays; b++) {
        const sx1 = startX + ((b + 0.33) / bays) * drawW;
        const sx2 = startX + ((b + 0.67) / bays) * drawW;
        els.push(`<line x1="${sx1}" y1="${startY + 4}" x2="${sx1}" y2="${startY + drawH - 4}" stroke="${pal.dim}" stroke-width="0.8" stroke-dasharray="2 2"/>`);
        els.push(`<line x1="${sx2}" y1="${startY + 4}" x2="${sx2}" y2="${startY + drawH - 4}" stroke="${pal.dim}" stroke-width="0.8" stroke-dasharray="2 2"/>`);
      }
      els.push(`<text x="${startX + drawW / 2}" y="${startY - 7}" text-anchor="middle" fill="${pal.dim}" font-size="7.5" font-family="monospace">SAG ROD Ø12mm — 2 NOS/BAY (TYP.) · PURLIN SPACING ≈ ${(W / purlinLines).toFixed(2)}m c/c</text>`);
    }
  }

  // Tie Beams along eaves & ridge (for Bracing Plan)
  if (mode === 'bracing_plan') {
    const strutCount = 2 + res.interiorColumnLines;
    for (let s = 0; s < strutCount; s++) {
      const ty = startY + (s / Math.max(1, strutCount - 1)) * drawH;
      els.push(`<line x1="${startX}" y1="${ty}" x2="${startX + drawW}" y2="${ty}" stroke="${pal.girt}" stroke-width="1.6"/>`);
    }
    els.push(`<text x="${startX + 8}" y="${startY + 12}" fill="${pal.girt}" font-size="8" font-weight="700" font-family="monospace">TIE BEAM: ${inputs.eaveStrutProfile}</text>`);
  }

  // Base Plate Marks (DET-A, DET-B, DET-C, DET-D) on Base Plate Plan
  if (mode === 'base_plate_plan') {
    for (let i = 0; i <= bays; i++) {
      const cx = startX + (i / bays) * drawW;
      const isGable = i === 0 || i === bays;
      for (let cIdx = 0; cIdx < colLines.length; cIdx++) {
        const cy = startY + (colLines[cIdx].x / W) * drawH;
        const isOuter = cIdx === 0 || cIdx === colLines.length - 1;
        const det = isGable ? (isOuter ? 'DET-A' : 'DET-D') : isOuter ? 'DET-B' : 'DET-C';
        els.push(`<rect x="${cx - 4.5}" y="${cy - 3.5}" width="9" height="7" fill="${pal.col}" fill-opacity="0.35" stroke="${pal.col}" stroke-width="1.1"/>`);
        if (bays <= 14 || i % 2 === 0 || i === bays) {
          els.push(`<text x="${cx + 6}" y="${cy - 4}" fill="${pal.text}" font-size="6.5" font-family="monospace">${det}</text>`);
        }
      }
    }
  }

  // User-Configured X-Bracing Bays on Plan
  if (mode !== 'purlin_plan') {
    const segs = Math.max(2, Math.round(W / 6));
    for (const br of res.resolvedBracings) {
      const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
      const x1 = startX + (bi / bays) * drawW;
      const x2 = startX + ((bi + 1) / bays) * drawW;
      const hasRoof = br.location === 'roof_and_walls' || br.location === 'roof_only';
      const hasLeft = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'left_wall';
      const hasRight = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'right_wall';

      if (hasRoof && mode !== 'base_plate_plan') {
        for (let s = 0; s < segs; s++) {
          const y1 = startY + (s / segs) * drawH;
          const y2 = startY + ((s + 1) / segs) * drawH;
          els.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${pal.bracing}" stroke-width="1.3"/>`);
          els.push(`<line x1="${x1}" y1="${y2}" x2="${x2}" y2="${y1}" stroke="${pal.bracing}" stroke-width="1.3"/>`);
        }
      }
      if (hasLeft) {
        els.push(`<line x1="${x1}" y1="${startY - 3}" x2="${x2}" y2="${startY - 3}" stroke="${pal.bracing}" stroke-width="2.4"/>`);
        els.push(`<text x="${(x1 + x2) / 2}" y="${startY - 7}" text-anchor="middle" fill="${pal.bracing}" font-size="7" font-weight="700" font-family="monospace">WALL X-BR</text>`);
      }
      if (hasRight) {
        els.push(`<line x1="${x1}" y1="${startY + drawH + 3}" x2="${x2}" y2="${startY + drawH + 3}" stroke="${pal.bracing}" stroke-width="2.4"/>`);
        els.push(`<text x="${(x1 + x2) / 2}" y="${startY + drawH + 12}" text-anchor="middle" fill="${pal.bracing}" font-size="7" font-weight="700" font-family="monospace">WALL X-BR</text>`);
      }
    }
  }

  // Rolling Shutters & Canopies on Plan
  for (const sh of inputs.shutters) {
    if (sh.wall === 'left' || sh.wall === 'right') {
      const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
      const cx = startX + ((bayIdx + 0.5) / bays) * drawW;
      const sw = Math.max(10, sh.widthM * scale);
      const sy = sh.wall === 'left' ? startY : startY + drawH;
      els.push(`<rect x="${cx - sw / 2}" y="${sy - 3.5}" width="${sw}" height="7" fill="${pal.shutter}" stroke="${pal.bg}" stroke-width="0.9"/>`);
      if (sh.hasCanopy) {
        const cp = Math.max(6, (sh.canopyProjectionM || 1.2) * scale);
        const cy = sh.wall === 'left' ? sy - cp - 3 : sy + 3;
        els.push(`<rect x="${cx - sw / 2 - 2}" y="${cy}" width="${sw + 4}" height="${cp}" fill="${pal.shutter}" fill-opacity="0.22" stroke="${pal.shutter}" stroke-width="0.9" stroke-dasharray="3 2"/>`);
      }
      els.push(`<text x="${cx}" y="${sy + (sh.wall === 'left' ? -10 : 16)}" text-anchor="middle" fill="${pal.shutter}" font-size="7.5" font-weight="700" font-family="monospace">${esc(sh.label)}</text>`);
    } else {
      const sx = sh.wall === 'front' ? startX : startX + drawW;
      const cy = startY + (Math.min(3, Math.max(1, sh.bayIndex)) / 4) * drawH;
      const shPx = Math.max(10, sh.widthM * scale);
      els.push(`<rect x="${sx - 3.5}" y="${cy - shPx / 2}" width="7" height="${shPx}" fill="${pal.shutter}" stroke="${pal.bg}" stroke-width="0.9"/>`);
      els.push(`<text x="${sx + (sh.wall === 'front' ? -14 : 14)}" y="${cy + 3}" text-anchor="middle" fill="${pal.shutter}" font-size="7.5" font-weight="700" font-family="monospace">${esc(sh.label)}</text>`);
    }
  }

  // Dimensions
  els.push(dimLineH(startX, startX + drawW, startY + drawH + 26, `L = ${(L * 1000).toFixed(0)} mm (${bays} BAYS @ ${(res.baySpacingM * 1000).toFixed(0)} mm C/C)`, pal.dim));
  els.push(dimLineV(startX + drawW + 22, startY, startY + drawH, `W = ${(W * 1000).toFixed(0)} mm C/C`, pal.dim, 'right'));

  return els.join('\n');
}

// =============================================================================
// 2. CROSS SECTION RENDERER (SUPPORTS ALL 13 PEB OPTIONS + MONITOR + CRANE + MEZZANINE)
// =============================================================================
function renderCrossSectionGroup(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const W = res.effectiveTotalWidthM;
  const mainW = inputs.width;
  const H = res.totalBuildingHeightM;
  const ridgeH = res.ridgeHeightM;
  const monExtraH = res.roofMonitor.enabled ? res.roofMonitor.heightM + 0.5 : 0;
  const ft = inputs.frameType;
  const isMono = isMonoSlopeFrame(ft);
  const isCurve = isCurveRoofFrame(ft);
  const isMultiGable = ft === 'multi_gable';
  const isLeanTo = ft === 'lean_to';
  const isEotCrane = ft === 'eot_crane';

  const padX = 58;
  const padY = 48;
  const availW = boxW - padX * 2;
  const availH = boxH - padY * 2;
  const scale = Math.min(availW / W, availH / (ridgeH + monExtraH + 1.8));
  const drawW = W * scale;
  const mainDrawW = mainW * scale;
  const baseY = oy + boxH - padY;
  const startX = ox + (boxW - drawW) / 2;
  const eaveY = baseY - H * scale;
  const ridgeY = baseY - ridgeH * scale;

  const els: string[] = [];
  els.push(`<text x="${ox + 14}" y="${oy + 20}" fill="${pal.text}" font-size="11.5" font-weight="700" font-family="monospace">MAIN FRAME CROSS SECTION — ${esc(frameLabel(inputs))}</text>`);

  // Ground line & Footings
  els.push(`<line x1="${startX - 24}" y1="${baseY}" x2="${startX + drawW + 24}" y2="${baseY}" stroke="${pal.muted}" stroke-width="1.4"/>`);
  const drawFooting = (fx: number) => {
    els.push(`<rect x="${fx - 11}" y="${baseY}" width="22" height="9" fill="none" stroke="${pal.footing}" stroke-width="1.2"/>`);
    els.push(`<rect x="${fx - 6}" y="${baseY - 3.5}" width="12" height="3.5" fill="${pal.dim}" fill-opacity="0.35" stroke="${pal.dim}" stroke-width="0.9"/>`);
  };

  // Columns along grid
  const colLines = getColumnGridLinesM(inputs, res);
  const colW1 = Math.max(4, (inputs.colWebDepthStartMm / 1000) * scale);
  const colW2 = Math.max(6, (inputs.colWebDepthEndMm / 1000) * scale);

  // Left outer column
  els.push(`<polygon points="${startX},${baseY} ${startX + colW1},${baseY} ${startX + colW2},${eaveY} ${startX},${eaveY}" fill="${pal.col}" fill-opacity="0.25" stroke="${pal.col}" stroke-width="1.7"/>`);
  drawFooting(startX);

  // Right outer column of main frame
  const mainRightX = startX + mainDrawW;
  const mainRightTopY = isMono ? ridgeY : eaveY;
  els.push(`<polygon points="${mainRightX},${baseY} ${mainRightX - colW1},${baseY} ${mainRightX - colW2},${mainRightTopY} ${mainRightX},${mainRightTopY}" fill="${pal.col}" fill-opacity="0.25" stroke="${pal.col}" stroke-width="1.7"/>`);
  drawFooting(mainRightX);

  // Interior columns
  for (let ic = 1; ic < colLines.length - (isLeanTo ? 2 : 1); ic++) {
    const ix = startX + colLines[ic].x * scale;
    const topY = baseY - roofHeightAtX(colLines[ic].x, inputs, res) * scale;
    els.push(`<line x1="${ix}" y1="${baseY}" x2="${ix}" y2="${topY}" stroke="${pal.col}" stroke-width="2.6"/>`);
    drawFooting(ix);
  }

  // Lean-to extension frame
  if (isLeanTo) {
    const ltEaveH = Math.max(2.6, Math.min(H - 0.5, inputs.leanToEaveHeightM || 4.2));
    const ltW = Math.max(3, inputs.leanToWidthM || 8);
    const ltTopH = Math.min(H - 0.1, ltEaveH + ltW / Math.max(4, inputs.leanToSlopeRatio || 10));
    const ltEndX = startX + drawW;
    const ltTopY = baseY - ltTopH * scale;
    const ltEaveY = baseY - ltEaveH * scale;
    els.push(`<polygon points="${ltEndX},${baseY} ${ltEndX - colW1 * 0.8},${baseY} ${ltEndX - colW2 * 0.8},${ltEaveY} ${ltEndX},${ltEaveY}" fill="${pal.col}" fill-opacity="0.25" stroke="${pal.col}" stroke-width="1.6"/>`);
    drawFooting(ltEndX);
    const rafD = Math.max(4, (inputs.rafWebDepthEndMm / 1000) * scale * 0.8);
    els.push(`<polygon points="${mainRightX},${ltTopY} ${ltEndX},${ltEaveY} ${ltEndX},${ltEaveY + rafD} ${mainRightX},${ltTopY + rafD}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.6"/>`);
    if (inputs.includeRoofCladding) {
      els.push(`<path d="${corrugatedPath(mainRightX, ltTopY, ltEndX, ltEaveY, 2.5, Math.max(5, 0.25 * scale))}" fill="none" stroke="${inputs.roofSheetColor}" stroke-width="1.8"/>`);
    }
    els.push(`<text x="${(mainRightX + ltEndX) / 2}" y="${ltEaveY - 12}" text-anchor="middle" fill="${pal.rafter}" font-size="8" font-family="monospace">LEAN-TO (${ltW}m)</text>`);
  }

  // Lower Masonry Dado Wall
  if (inputs.includeDadoWall && inputs.dadoWallHeightM > 0) {
    const dadoHpx = Math.min(H - 0.3, inputs.dadoWallHeightM) * scale;
    els.push(`<rect x="${startX - 4}" y="${baseY - dadoHpx}" width="7" height="${dadoHpx}" fill="${pal.dado}" fill-opacity="0.65" stroke="${pal.dado}" stroke-width="1.1"/>`);
    els.push(`<rect x="${mainRightX - 3}" y="${baseY - dadoHpx}" width="7" height="${dadoHpx}" fill="${pal.dado}" fill-opacity="0.65" stroke="${pal.dado}" stroke-width="1.1"/>`);
    els.push(`<text x="${startX + 10}" y="${baseY - dadoHpx / 2}" fill="${pal.dado}" font-size="8" font-family="monospace">${inputs.dadoWallHeightM.toFixed(1)}m MASONRY WALL</text>`);
  }

  // Rafters & Roof Cladding Profile
  const rafD1 = Math.max(5, (inputs.rafWebDepthStartMm / 1000) * scale);
  const rafD2 = Math.max(4, (inputs.rafWebDepthEndMm / 1000) * scale);

  if (isCurve) {
    const segs = 16;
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
    els.push(`<polygon points="${topPts.join(' ')} ${botPts.join(' ')}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.7"/>`);
    if (inputs.includeRoofCladding) {
      els.push(`<polyline points="${topPts.join(' ')}" fill="none" stroke="${inputs.roofSheetColor}" stroke-width="2.4"/>`);
    }
  } else if (isMultiGable) {
    const gCount = Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2)));
    const subDrawW = mainDrawW / gCount;
    for (let g = 0; g < gCount; g++) {
      const gx1 = startX + g * subDrawW;
      const gxMid = gx1 + subDrawW / 2;
      const gx2 = gx1 + subDrawW;
      els.push(`<polygon points="${gx1},${eaveY} ${gxMid},${ridgeY} ${gxMid},${ridgeY + rafD2} ${gx1},${eaveY + rafD1}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.6"/>`);
      els.push(`<polygon points="${gxMid},${ridgeY} ${gx2},${eaveY} ${gx2},${eaveY + rafD1} ${gxMid},${ridgeY + rafD2}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.6"/>`);
      if (inputs.includeRoofCladding) {
        els.push(`<path d="${corrugatedPath(gx1, eaveY, gxMid, ridgeY, 2.5, Math.max(5, 0.25 * scale))}" fill="none" stroke="${inputs.roofSheetColor}" stroke-width="1.8"/>`);
        els.push(`<path d="${corrugatedPath(gxMid, ridgeY, gx2, eaveY, 2.5, Math.max(5, 0.25 * scale))}" fill="none" stroke="${inputs.roofSheetColor}" stroke-width="1.8"/>`);
      }
    }
  } else if (isMono) {
    els.push(`<polygon points="${startX},${eaveY} ${mainRightX},${ridgeY} ${mainRightX},${ridgeY + rafD2} ${startX},${eaveY + rafD1}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.7"/>`);
    if (inputs.includeRoofCladding) {
      els.push(`<path d="${corrugatedPath(startX, eaveY, mainRightX, ridgeY, 2.8, Math.max(5, 0.25 * scale))}" fill="none" stroke="${inputs.roofSheetColor}" stroke-width="2"/>`);
    }
  } else {
    const midX = startX + mainDrawW / 2;
    els.push(`<polygon points="${startX},${eaveY} ${midX},${ridgeY} ${midX},${ridgeY + rafD2} ${startX},${eaveY + rafD1}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.7"/>`);
    els.push(`<polygon points="${midX},${ridgeY} ${mainRightX},${eaveY} ${mainRightX},${eaveY + rafD1} ${midX},${ridgeY + rafD2}" fill="${pal.rafter}" fill-opacity="0.24" stroke="${pal.rafter}" stroke-width="1.7"/>`);
    if (inputs.includeRoofCladding) {
      els.push(`<path d="${corrugatedPath(startX, eaveY, midX, ridgeY, 2.8, Math.max(5, 0.25 * scale))}" fill="none" stroke="${inputs.roofSheetColor}" stroke-width="2"/>`);
      els.push(`<path d="${corrugatedPath(midX, ridgeY, mainRightX, eaveY, 2.8, Math.max(5, 0.25 * scale))}" fill="none" stroke="${inputs.roofSheetColor}" stroke-width="2"/>`);
    }
  }

  // PEB Roof Monitor in Cross Section
  if (res.roofMonitor.enabled) {
    const monWpx = res.roofMonitor.widthM * scale;
    const monHpx = res.roofMonitor.heightM * scale;
    const monCenterX = startX + mainDrawW / 2;
    const mx1 = monCenterX - monWpx / 2;
    const mx2 = monCenterX + monWpx / 2;
    const monRoofRisePx = (monWpx / 2) * 0.16;
    const mBaseY = ridgeY + 2;
    const mEaveY = mBaseY - monHpx;
    const mPeakY = mEaveY - monRoofRisePx;

    els.push(`<line x1="${mx1}" y1="${mBaseY}" x2="${mx1}" y2="${mEaveY}" stroke="${pal.monitor}" stroke-width="2"/>`);
    els.push(`<line x1="${mx2}" y1="${mBaseY}" x2="${mx2}" y2="${mEaveY}" stroke="${pal.monitor}" stroke-width="2"/>`);
    els.push(`<polyline points="${mx1 - 4},${mEaveY} ${monCenterX},${mPeakY} ${mx2 + 4},${mEaveY}" fill="none" stroke="${pal.monitor}" stroke-width="2.2"/>`);
    if (res.roofMonitor.louvered) {
      for (let lv = 1; lv <= 3; lv++) {
        const ly = mBaseY - (lv / 4) * monHpx;
        els.push(`<line x1="${mx1}" y1="${ly}" x2="${mx1 + 5}" y2="${ly - 3}" stroke="${pal.monitor}" stroke-width="1.1"/>`);
        els.push(`<line x1="${mx2}" y1="${ly}" x2="${mx2 - 5}" y2="${ly - 3}" stroke="${pal.monitor}" stroke-width="1.1"/>`);
      }
    }
    els.push(`<text x="${monCenterX}" y="${mPeakY - 6}" text-anchor="middle" fill="${pal.monitor}" font-size="8" font-weight="700" font-family="monospace">MONITOR ${res.roofMonitor.widthM}m×${res.roofMonitor.heightM}m</text>`);
  }

  // EOT Crane Bracket + Runway Girder + Bridge Silhouette
  if (isEotCrane) {
    const crH = Math.min(H - 1.0, Math.max(3.0, inputs.craneRailHeightM || 5.0));
    const crY = baseY - crH * scale;
    const brkW = Math.max(12, 0.75 * scale);
    els.push(`<polygon points="${startX + colW2},${crY} ${startX + colW2 + brkW},${crY} ${startX + colW2},${crY + brkW * 0.9}" fill="${pal.crane}" fill-opacity="0.4" stroke="${pal.crane}" stroke-width="1.5"/>`);
    els.push(`<polygon points="${mainRightX - colW2},${crY} ${mainRightX - colW2 - brkW},${crY} ${mainRightX - colW2},${crY + brkW * 0.9}" fill="${pal.crane}" fill-opacity="0.4" stroke="${pal.crane}" stroke-width="1.5"/>`);
    els.push(`<rect x="${startX + colW2 + brkW * 0.45}" y="${crY - 9}" width="${mainDrawW - (colW2 + brkW * 0.45) * 2}" height="7" fill="${pal.crane}" fill-opacity="0.25" stroke="${pal.crane}" stroke-width="1.3" stroke-dasharray="5 3"/>`);
    els.push(`<text x="${startX + mainDrawW / 2}" y="${crY - 13}" text-anchor="middle" fill="${pal.crane}" font-size="8.5" font-weight="700" font-family="monospace">EOT CRANE (${inputs.craneCapacityTon || 10}T) @ +${crH.toFixed(2)}m RAIL LVL</text>`);
  }

  // Mezzanine / Multi-Storey Decking Levels
  if (inputs.buildingType === 'multistorey') {
    for (let fl = 1; fl < inputs.floorCount; fl++) {
      const fy = baseY - fl * inputs.eaveHeight * scale;
      els.push(`<line x1="${startX}" y1="${fy}" x2="${mainRightX}" y2="${fy}" stroke="${pal.decking}" stroke-width="2.4"/>`);
      els.push(`<text x="${startX + 10}" y="${fy - 4}" fill="${pal.decking}" font-size="8" font-family="monospace">FLOOR ${fl} · ${inputs.deckingThicknessMm}mm DECK + ${inputs.slabThicknessMm}mm SLAB</text>`);
    }
  } else if (ft === 'mezzanine' || ft === 'multilevel_mezzanine' || inputs.includeDecking) {
    const levels = ft === 'multilevel_mezzanine' ? Math.max(2, Math.min(5, Math.round(inputs.mezzanineLevels || 3))) : 1;
    const dw = Math.min(mainW, inputs.deckingWidth) * scale;
    const spacingH = Math.min((H - 1.2) / (levels + 0.5), 3.3);
    for (let lv = 1; lv <= levels; lv++) {
      const fy = baseY - lv * spacingH * scale;
      els.push(`<line x1="${startX}" y1="${fy}" x2="${startX + dw}" y2="${fy}" stroke="${pal.decking}" stroke-width="2.4"/>`);
      els.push(`<text x="${startX + 10}" y="${fy - 4}" fill="${pal.decking}" font-size="7.5" font-family="monospace">MEZZ LVL ${lv} (${inputs.deckingWidth}m)</text>`);
    }
  }

  // Eave Gutters & Down-take Pipes
  if (inputs.includeRoofCladding && inputs.gutterLeft) {
    els.push(`<rect x="${startX - 8}" y="${eaveY - 4}" width="7" height="6" fill="${pal.col}" stroke="${pal.dim}" stroke-width="0.9"/>`);
    els.push(`<line x1="${startX - 4.5}" y1="${eaveY + 2}" x2="${startX - 4.5}" y2="${baseY}" stroke="${pal.col}" stroke-width="1.3" stroke-dasharray="3 2"/>`);
  }
  if (inputs.includeRoofCladding && inputs.gutterRight) {
    const rightGutterX = isLeanTo ? startX + drawW : mainRightX;
    const rightGutterY = isLeanTo ? baseY - (inputs.leanToEaveHeightM || 4.2) * scale : mainRightTopY;
    els.push(`<rect x="${rightGutterX + 1}" y="${rightGutterY - 4}" width="7" height="6" fill="${pal.col}" stroke="${pal.dim}" stroke-width="0.9"/>`);
    els.push(`<line x1="${rightGutterX + 4.5}" y1="${rightGutterY + 2}" x2="${rightGutterX + 4.5}" y2="${baseY}" stroke="${pal.col}" stroke-width="1.3" stroke-dasharray="3 2"/>`);
  }

  // Connection Marks (CP-1, SP-1, CP-2) & Member Callouts
  els.push(`<text x="${startX + 12}" y="${eaveY + 18}" fill="${pal.col}" font-size="7.5" font-family="monospace">CP-1</text>`);
  els.push(`<text x="${startX + mainDrawW * 0.25}" y="${(eaveY + ridgeY) / 2 + 16}" fill="${pal.rafter}" font-size="7.5" font-family="monospace">SP-1 (SPLICE)</text>`);
  if (!isMono) {
    els.push(`<text x="${startX + mainDrawW / 2}" y="${ridgeY + 20}" text-anchor="middle" fill="${pal.rafter}" font-size="7.5" font-family="monospace">CP-2 (RIDGE)</text>`);
  }

  // Dimensions
  els.push(dimLineV(startX - 20, baseY, eaveY, `EAVE ${H.toFixed(2)}m`, pal.dim, 'left'));
  els.push(dimLineV(startX + drawW + 20, baseY, ridgeY, `RIDGE ${ridgeH.toFixed(2)}m`, pal.dim, 'right'));
  els.push(dimLineH(startX, startX + drawW, baseY + 22, `SPAN = ${(W * 1000).toFixed(0)} mm · COL ${inputs.colWebDepthStartMm}~${inputs.colWebDepthEndMm} · RAF ${inputs.rafWebDepthStartMm}~${inputs.rafWebDepthEndMm}`, pal.dim));

  return els.join('\n');
}

// =============================================================================
// 3. SIDE WALL ELEVATION RENDERER (SHOWS GIRTS, SAG RODS, X-BRACING, SHUTTERS + CANOPIES, MONITOR)
// =============================================================================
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
  const monExtraH = res.roofMonitor.enabled ? res.roofMonitor.heightM + 0.4 : 0;
  const bays = Math.max(1, Math.round(inputs.bayCount));

  const padX = 52;
  const padY = 48;
  const availW = boxW - padX * 2;
  const availH = boxH - padY * 2;
  const scale = Math.min(availW / L, availH / (H + monExtraH + 1.8));
  const drawW = L * scale;
  const drawH = H * scale;
  const startX = ox + (boxW - drawW) / 2;
  const baseY = oy + boxH - padY;
  const topY = baseY - drawH;

  const els: string[] = [];
  els.push(`<text x="${ox + 14}" y="${oy + 20}" fill="${pal.text}" font-size="11.5" font-weight="700" font-family="monospace">SIDE WALL FRAMING ELEVATION — ${inputs.includeDadoWall ? `${inputs.dadoWallHeightM}m MASONRY DADO + PEB SHEETING` : 'FULL HEIGHT PEB CLADDING'}</text>`);
  els.push(`<line x1="${startX - 16}" y1="${baseY}" x2="${startX + drawW + 16}" y2="${baseY}" stroke="${pal.muted}" stroke-width="1.4"/>`);

  // Roof Monitor Silhouette on Side Elevation
  if (res.roofMonitor.enabled) {
    const monLpx = (res.roofMonitor.lengthM / L) * drawW;
    const monHpx = res.roofMonitor.heightM * scale;
    const mx = startX + (drawW - monLpx) / 2;
    els.push(`<rect x="${mx}" y="${topY - monHpx}" width="${monLpx}" height="${monHpx}" fill="${pal.monitor}" fill-opacity="0.16" stroke="${pal.monitor}" stroke-width="1.5"/>`);
    els.push(`<text x="${mx + monLpx / 2}" y="${topY - monHpx - 4}" text-anchor="middle" fill="${pal.monitor}" font-size="7.5" font-weight="700" font-family="monospace">ROOF MONITOR (${res.roofMonitor.lengthM}m L × ${res.roofMonitor.heightM}m H)</text>`);
  }

  // Dado Wall
  const dadoH = inputs.includeDadoWall ? Math.min(H - 0.3, inputs.dadoWallHeightM) : 0;
  const dadoHpx = dadoH * scale;
  if (dadoHpx > 0) {
    els.push(`<rect x="${startX}" y="${baseY - dadoHpx}" width="${drawW}" height="${dadoHpx}" fill="${pal.dado}" fill-opacity="0.22" stroke="${pal.dado}" stroke-width="1.3"/>`);
    els.push(`<text x="${startX + 10}" y="${baseY - dadoHpx / 2 + 3}" fill="${pal.dado}" font-size="8.5" font-weight="700" font-family="monospace">${dadoH.toFixed(1)}m MASONRY DADO WALL (${inputs.dadoWallThkMm}mm)</text>`);
  }

  // Eave Strut / Gutter
  els.push(`<line x1="${startX}" y1="${topY}" x2="${startX + drawW}" y2="${topY}" stroke="${pal.rafter}" stroke-width="2"/>`);
  if (inputs.includeRoofCladding && (inputs.gutterLeft || inputs.gutterRight)) {
    els.push(`<rect x="${startX}" y="${topY - 5}" width="${drawW}" height="5" fill="${pal.col}" fill-opacity="0.5" stroke="${pal.col}" stroke-width="0.9"/>`);
  }

  // Columns along Grid 1..N
  for (let i = 0; i <= bays; i++) {
    const x = startX + (i / bays) * drawW;
    els.push(`<line x1="${x}" y1="${baseY}" x2="${x}" y2="${topY}" stroke="${pal.col}" stroke-width="1.7"/>`);
    els.push(`<rect x="${x - 5}" y="${baseY}" width="10" height="5" fill="none" stroke="${pal.footing}" stroke-width="0.9"/>`);
    if (bays <= 22 || i % 2 === 0 || i === bays) {
      els.push(gridBubble(x, topY - 14, String(i + 1), pal, 7.5));
    }
  }

  // Girts + Wall Sag Rods
  if (inputs.includeWallCladding) {
    const sheetStartY = baseY - dadoHpx;
    const sheetSpanPx = drawH - dadoHpx;
    for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
      const gy = sheetStartY - (g / (inputs.girtLinesPerWall + 1)) * sheetSpanPx;
      els.push(`<line x1="${startX}" y1="${gy}" x2="${startX + drawW}" y2="${gy}" stroke="${pal.girt}" stroke-width="1.1"/>`);
    }
    for (let b = 0; b < bays; b++) {
      const sx1 = startX + ((b + 0.35) / bays) * drawW;
      const sx2 = startX + ((b + 0.65) / bays) * drawW;
      els.push(`<line x1="${sx1}" y1="${topY}" x2="${sx1}" y2="${sheetStartY}" stroke="${pal.dim}" stroke-width="0.7" stroke-dasharray="2 2"/>`);
      els.push(`<line x1="${sx2}" y1="${topY}" x2="${sx2}" y2="${sheetStartY}" stroke="${pal.dim}" stroke-width="0.7" stroke-dasharray="2 2"/>`);
    }
  }

  // User-Configured Wall X-Bracing Bays
  for (const br of res.resolvedBracings) {
    if (br.location === 'roof_only') continue;
    const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
    const x1 = startX + (bi / bays) * drawW;
    const x2 = startX + ((bi + 1) / bays) * drawW;
    els.push(`<line x1="${x1}" y1="${baseY}" x2="${x2}" y2="${topY}" stroke="${pal.bracing}" stroke-width="1.5"/>`);
    els.push(`<line x1="${x1}" y1="${topY}" x2="${x2}" y2="${baseY}" stroke="${pal.bracing}" stroke-width="1.5"/>`);
    els.push(`<text x="${(x1 + x2) / 2}" y="${topY + 12}" text-anchor="middle" fill="${pal.bracing}" font-size="7" font-weight="700" font-family="monospace">${br.section}</text>`);
  }

  // Rolling Shutters & Rolling Shutter Canopies
  for (const sh of inputs.shutters.filter((s) => s.wall === 'left' || s.wall === 'right')) {
    const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
    const cx = startX + ((bayIdx + 0.5) / bays) * drawW;
    const sw = Math.max(14, sh.widthM * scale);
    const shH = Math.min(drawH - 4, sh.heightM * scale);
    els.push(`<rect x="${cx - sw / 2}" y="${baseY - shH}" width="${sw}" height="${shH}" fill="${pal.shutter}" fill-opacity="0.28" stroke="${pal.shutter}" stroke-width="1.8"/>`);
    for (let slat = 1; slat < 6; slat++) {
      const sy = baseY - (slat / 6) * shH;
      els.push(`<line x1="${cx - sw / 2}" y1="${sy}" x2="${cx + sw / 2}" y2="${sy}" stroke="${pal.shutter}" stroke-width="0.6"/>`);
    }
    if (sh.hasCanopy) {
      const canH = Math.max(5, 0.35 * scale);
      els.push(`<polygon points="${cx - sw / 2 - 4},${baseY - shH - canH} ${cx + sw / 2 + 4},${baseY - shH - canH} ${cx + sw / 2 + 6},${baseY - shH} ${cx - sw / 2 - 6},${baseY - shH}" fill="${pal.shutter}" fill-opacity="0.55" stroke="${pal.dim}" stroke-width="1.2"/>`);
      els.push(`<text x="${cx}" y="${baseY - shH - canH - 4}" text-anchor="middle" fill="${pal.shutter}" font-size="7.5" font-weight="700" font-family="monospace">${esc(sh.label)} + CANOPY (${sh.canopyProjectionM || 1.2}m)</text>`);
    } else {
      els.push(`<text x="${cx}" y="${baseY - shH - 5}" text-anchor="middle" fill="${pal.shutter}" font-size="7.5" font-weight="700" font-family="monospace">${esc(sh.label)} (${sh.widthM}×${sh.heightM}m)</text>`);
    }
  }

  els.push(dimLineH(startX, startX + drawW, baseY + 22, `${bays} BAYS × ${(res.baySpacingM * 1000).toFixed(0)} mm = ${(L * 1000).toFixed(0)} mm · ${res.downPipeCount} DOWN-PIPES`, pal.dim));
  els.push(dimLineV(startX - 18, baseY, topY, `${H.toFixed(2)}m`, pal.dim, 'left'));

  return els.join('\n');
}

// =============================================================================
// 4. ENGINEERING DETAIL BLOCKS (MATCHING THE UPLOADED PDFs!)
// =============================================================================
function renderBasePlateAnchorSchedule(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  els.push(`<rect x="${ox}" y="${oy}" width="${boxW}" height="${boxH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
  els.push(`<text x="${ox + 12}" y="${oy + 18}" fill="${pal.col}" font-size="10.5" font-weight="700" font-family="monospace">ANCHOR BOLT DETAIL &amp; SCHEDULE (F1554 Gr36)</text>`);

  // Left: Pedestal + Bolt Section
  const px = ox + 30;
  const py = oy + 40;
  els.push(`<rect x="${px + 10}" y="${py + 46}" width="110" height="58" fill="${pal.footing}" fill-opacity="0.18" stroke="${pal.footing}" stroke-width="1.2"/>`);
  els.push(`<rect x="${px + 20}" y="${py + 38}" width="90" height="8" fill="${pal.dim}" fill-opacity="0.3" stroke="${pal.dim}" stroke-width="0.9"/>`);
  els.push(`<rect x="${px + 20}" y="${py + 30}" width="90" height="8" fill="${pal.col}" fill-opacity="0.4" stroke="${pal.col}" stroke-width="1.4"/>`);
  els.push(`<rect x="${px + 42}" y="${py}" width="46" height="30" fill="${pal.col}" fill-opacity="0.2" stroke="${pal.col}" stroke-width="1.4"/>`);
  els.push(`<polyline points="${px + 30},${py + 22} ${px + 30},${py + 90} ${px + 20},${py + 90}" fill="none" stroke="${pal.bracing}" stroke-width="2.2"/>`);
  els.push(`<polyline points="${px + 100},${py + 22} ${px + 100},${py + 90} ${px + 110},${py + 90}" fill="none" stroke="${pal.bracing}" stroke-width="2.2"/>`);
  els.push(`<text x="${px + 65}" y="${py + 120}" text-anchor="middle" fill="${pal.text}" font-size="8" font-family="monospace">40mm NON-SHRINK GP2 GROUT</text>`);

  // Middle: Schedule Table
  const tx = ox + 190;
  const ty = oy + 36;
  const tw = boxW * 0.45;
  els.push(`<rect x="${tx}" y="${ty}" width="${tw}" height="96" fill="none" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(`<line x1="${tx}" y1="${ty + 24}" x2="${tx + tw}" y2="${ty + 24}" stroke="${pal.border}" stroke-width="0.9"/>`);
  els.push(`<line x1="${tx}" y1="${ty + 60}" x2="${tx + tw}" y2="${ty + 60}" stroke="${pal.border}" stroke-width="0.7"/>`);
  els.push(`<text x="${tx + 8}" y="${ty + 15}" fill="${pal.dim}" font-size="8.5" font-weight="700" font-family="monospace">QTY         DIA(D)  THREAD(B)  L(mm)  TOTAL   ACCESSORIES</text>`);
  const boltQty = res.totalColumns * inputs.anchorBoltsPerColumn;
  const boltDia = inputs.buildingType === 'multistorey' || inputs.frameType === 'eot_crane' ? 24 : 20;
  els.push(`<text x="${tx + 8}" y="${ty + 44}" fill="${pal.text}" font-size="8.5" font-family="monospace">${String(boltQty).padEnd(6)} Nos   M${boltDia}     150 mm     600    700     2 NUT + 1 WASHER + LOCK NUT</text>`);
  els.push(`<text x="${tx + 8}" y="${ty + 80}" fill="${pal.muted}" font-size="8" font-family="monospace">BASE PLATE: PL 550×280×${inputs.basePlateThkMm}mm (${inputs.anchorBoltsPerColumn}-BOLT PATTERN) · ${res.totalColumns} PLATES</text>`);

  // Right: Base Plate Plan DET-A / DET-B
  const rx = ox + 205 + tw + 16;
  const rw = Math.max(150, ox + boxW - rx - 14);
  els.push(`<rect x="${rx}" y="${ty}" width="${rw}" height="96" fill="none" stroke="${pal.grid}" stroke-width="0.9"/>`);
  els.push(`<text x="${rx + rw / 2}" y="${ty + 14}" text-anchor="middle" fill="${pal.col}" font-size="8.5" font-weight="700" font-family="monospace">BASE PLATE DET-A/B</text>`);
  const bx = rx + rw / 2 - 42;
  const by = ty + 24;
  els.push(`<rect x="${bx}" y="${by}" width="84" height="52" fill="${pal.col}" fill-opacity="0.16" stroke="${pal.col}" stroke-width="1.4"/>`);
  els.push(`<rect x="${bx + 18}" y="${by + 10}" width="48" height="5" fill="${pal.rafter}"/>`);
  els.push(`<rect x="${bx + 18}" y="${by + 37}" width="48" height="5" fill="${pal.rafter}"/>`);
  els.push(`<rect x="${bx + 40}" y="${by + 15}" width="4" height="22" fill="${pal.rafter}"/>`);
  const bpts = inputs.anchorBoltsPerColumn === 6
    ? [[bx + 9, by + 9], [bx + 42, by + 7], [bx + 75, by + 9], [bx + 9, by + 43], [bx + 42, by + 45], [bx + 75, by + 43]]
    : [[bx + 9, by + 9], [bx + 75, by + 9], [bx + 9, by + 43], [bx + 75, by + 43]];
  for (const [cx, cy] of bpts) {
    els.push(`<circle cx="${cx}" cy="${cy}" r="3.5" fill="${pal.bracing}" stroke="${pal.dim}" stroke-width="0.9"/>`);
  }
  els.push(`<text x="${rx + rw / 2}" y="${ty + 90}" text-anchor="middle" fill="${pal.dim}" font-size="7.5" font-family="monospace">PL 550×280×${inputs.basePlateThkMm} THK</text>`);

  return els.join('\n');
}

function renderFlangeBracingAndEndPlateStrip(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const halfW = (boxW - 14) / 2;

  // LEFT BOX: Typical Flange Bracing (Raker Angle) Detail & Calculation
  els.push(`<rect x="${ox}" y="${oy}" width="${halfW}" height="${boxH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
  els.push(`<text x="${ox + 12}" y="${oy + 18}" fill="${pal.purlin}" font-size="10.5" font-weight="700" font-family="monospace">TYPICAL FLANGE BRACING (RAKER ANGLE) &amp; CALCULATION</text>`);

  const fx = ox + 36;
  const fy = oy + 46;
  // Rafter I-section cross view + Z-Purlin + Diagonal Raker Angle
  els.push(`<rect x="${fx}" y="${fy + 16}" width="72" height="7" fill="${pal.rafter}"/>`);
  els.push(`<rect x="${fx}" y="${fy + 92}" width="72" height="7" fill="${pal.rafter}"/>`);
  els.push(`<rect x="${fx + 33}" y="${fy + 23}" width="6" height="69" fill="${pal.rafter}"/>`);
  // Z-Purlin on top
  els.push(`<polyline points="${fx + 36},${fy + 16} ${fx + 36},${fy - 8} ${fx + 56},${fy - 8} ${fx + 56},${fy - 2}" fill="none" stroke="${pal.purlin}" stroke-width="2.5"/>`);
  // Diagonal Raker Angles both sides
  els.push(`<line x1="${fx + 36}" y1="${fy + 2}" x2="${fx + 10}" y2="${fy + 92}" stroke="${pal.dim}" stroke-width="2.5"/>`);
  els.push(`<line x1="${fx + 36}" y1="${fy + 2}" x2="${fx + 62}" y2="${fy + 92}" stroke="${pal.dim}" stroke-width="2.5"/>`);
  els.push(`<text x="${fx + 36}" y="${fy + 116}" text-anchor="middle" fill="${pal.dim}" font-size="8" font-family="monospace">${esc(res.flangeBracing.profile)} (BOTH SIDES)</text>`);

  // Calculation summary right of graphic
  const cx = ox + 150;
  const fb = res.flangeBracing;
  const fbLines = [
    `PROFILE      : ${fb.profile} (${fb.kgPerM} kg/m)`,
    `RAFTER RULE  : Every ${fb.rafterInterval === 1 ? '1st' : fb.rafterInterval === 2 ? '2nd (Alt)' : '3rd'} Purlin (${fb.rafterBracesPerFrame} nos/frame)`,
    `COLUMN RULE  : ${fb.colBracesPerCol} Girts × 2 Cols × 2 = ${fb.colBracesPerFrame} nos/frame`,
    `UNIT LENGTH  : Raf ${fb.rafterBraceLengthM}m | Col ${fb.colBraceLengthM}m`,
    `TOTAL QTY    : ${fb.totalQty} Nos (${fb.totalBracesPerFrame}/frame × ${res.frameCount} frames)`,
    `TOTAL WEIGHT : ${fb.totalWeightKg} kg (${fb.totalLengthM} m) + ${fb.gussetPlatesKg} kg Gussets`,
    `BOLTS (M12)  : ${fb.boltsQty} Nos Gr 8.8`,
  ];
  fbLines.forEach((ln, idx) => {
    els.push(`<text x="${cx}" y="${oy + 42 + idx * 17}" fill="${idx === 5 ? pal.dim : pal.text}" font-size="8.5" font-weight="${idx === 5 ? '700' : '400'}" font-family="monospace">${esc(ln)}</text>`);
  });

  // RIGHT BOX: Knee / Splice End-Plate Detail (CP-1 / SP-1)
  const rx = ox + halfW + 14;
  els.push(`<rect x="${rx}" y="${oy}" width="${halfW}" height="${boxH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
  els.push(`<text x="${rx + 12}" y="${oy + 18}" fill="${pal.rafter}" font-size="10.5" font-weight="700" font-family="monospace">DETAIL OF CP-1 / SP-1 (MOMENT END-PLATE)</text>`);

  const kx = rx + 30;
  const ky = oy + 52;
  els.push(`<polygon points="${kx},${ky + 95} ${kx + 38},${ky + 95} ${kx + 56},${ky} ${kx},${ky}" fill="${pal.col}" fill-opacity="0.22" stroke="${pal.col}" stroke-width="1.5"/>`);
  els.push(`<polygon points="${kx + 56},${ky} ${kx + 180},${ky - 20} ${kx + 180},${ky + 24} ${kx + 56},${ky + 62}" fill="${pal.rafter}" fill-opacity="0.22" stroke="${pal.rafter}" stroke-width="1.5"/>`);
  els.push(`<line x1="${kx + 56}" y1="${ky - 6}" x2="${kx + 56}" y2="${ky + 72}" stroke="${pal.dim}" stroke-width="3.5"/>`);
  for (let b = 0; b < 4; b++) {
    els.push(`<rect x="${kx + 49}" y="${ky + 4 + b * 15}" width="14" height="5" rx="1" fill="${pal.bracing}"/>`);
  }
  const px2 = rx + 245;
  els.push(`<rect x="${px2}" y="${oy + 38}" width="76" height="106" fill="${pal.rafter}" fill-opacity="0.14" stroke="${pal.rafter}" stroke-width="1.4"/>`);
  for (let row = 0; row < 5; row++) {
    els.push(`<circle cx="${px2 + 20}" cy="${oy + 52 + row * 19}" r="3.2" fill="${pal.bracing}"/>`);
    els.push(`<circle cx="${px2 + 56}" cy="${oy + 52 + row * 19}" r="3.2" fill="${pal.bracing}"/>`);
  }
  els.push(`<text x="${rx + halfW / 2}" y="${oy + boxH - 14}" text-anchor="middle" fill="${pal.dim}" font-size="8.5" font-family="monospace">END PL ${inputs.colFlangeWidthMm - 10}×${inputs.colWebDepthEndMm + 100}×24mm · M20/M24 A325 Gr 8.8/10.9</text>`);

  return els.join('\n');
}

function renderBracingAndPurlinDetailsStrip(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const thirdW = (boxW - 20) / 3;

  // Box 1: Cross Bracing Gusset Detail
  els.push(`<rect x="${ox}" y="${oy}" width="${thirdW}" height="${boxH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
  els.push(`<text x="${ox + 10}" y="${oy + 18}" fill="${pal.bracing}" font-size="9.5" font-weight="700" font-family="monospace">1. TYPICAL X-BRACING CONNECTION</text>`);
  const cx1 = ox + thirdW * 0.45;
  const cy1 = oy + boxH * 0.56;
  els.push(`<rect x="${cx1 - 48}" y="${cy1 - 24}" width="96" height="48" fill="${pal.col}" fill-opacity="0.15" stroke="${pal.col}" stroke-width="1.3"/>`);
  els.push(`<line x1="${cx1 - 65}" y1="${cy1 - 42}" x2="${cx1 + 65}" y2="${cy1 + 42}" stroke="${pal.bracing}" stroke-width="2.6"/>`);
  els.push(`<line x1="${cx1 - 65}" y1="${cy1 + 42}" x2="${cx1 + 65}" y2="${cy1 - 42}" stroke="${pal.bracing}" stroke-width="2.6"/>`);
  els.push(`<circle cx="${cx1}" cy="${cy1}" r="5" fill="${pal.dim}"/>`);
  els.push(`<text x="${ox + thirdW / 2}" y="${oy + boxH - 12}" text-anchor="middle" fill="${pal.muted}" font-size="8" font-family="monospace">GUSSET PL 250×220×10 + CLEAT PL</text>`);

  // Box 2: Eave Gutter & Down-Spout Detail
  const x2 = ox + thirdW + 10;
  els.push(`<rect x="${x2}" y="${oy}" width="${thirdW}" height="${boxH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
  els.push(`<text x="${x2 + 10}" y="${oy + 18}" fill="${pal.col}" font-size="9.5" font-weight="700" font-family="monospace">2. EAVE GUTTER &amp; DOWN-SPOUT</text>`);
  const gx = x2 + 65;
  const gy = oy + 78;
  els.push(`<polyline points="${gx},${gy} ${gx},${gy + 32} ${gx + 46},${gy + 32} ${gx + 46},${gy + 6}" fill="none" stroke="${pal.col}" stroke-width="2.5"/>`);
  els.push(`<line x1="${gx + 46}" y1="${gy + 6}" x2="${gx + 135}" y2="${gy - 18}" stroke="${inputs.roofSheetColor}" stroke-width="2.5"/>`);
  els.push(`<line x1="${gx + 23}" y1="${gy + 32}" x2="${gx + 23}" y2="${gy + 82}" stroke="${pal.muted}" stroke-width="4"/>`);
  els.push(`<text x="${x2 + thirdW / 2}" y="${oy + boxH - 12}" text-anchor="middle" fill="${pal.dim}" font-size="8" font-family="monospace">BOX GUTTER ${inputs.gutterWidthMm}×${inputs.gutterDepthMm} · ${res.downPipeCount} PIPES</text>`);

  // Box 3: Purlin Clip & Sag Rod Detail
  const x3 = x2 + thirdW + 10;
  els.push(`<rect x="${x3}" y="${oy}" width="${thirdW}" height="${boxH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
  els.push(`<text x="${x3 + 10}" y="${oy + 18}" fill="${pal.purlin}" font-size="9.5" font-weight="700" font-family="monospace">3. PURLIN CLIP &amp; SAG ROD</text>`);
  const px = x3 + 85;
  const py = oy + 62;
  els.push(`<rect x="${px}" y="${py + 35}" width="110" height="8" fill="${pal.rafter}"/>`);
  els.push(`<polyline points="${px + 25},${py + 35} ${px + 25},${py} ${px + 55},${py} ${px + 55},${py + 12}" fill="none" stroke="${pal.purlin}" stroke-width="2.6"/>`);
  els.push(`<rect x="${px + 12}" y="${py + 12}" width="13" height="23" fill="${pal.dim}" fill-opacity="0.45" stroke="${pal.dim}" stroke-width="1"/>`);
  els.push(`<line x1="${px + 30}" y1="${py + 18}" x2="${px + 95}" y2="${py + 18}" stroke="${pal.bracing}" stroke-width="2"/>`);
  els.push(`<text x="${x3 + thirdW / 2}" y="${oy + boxH - 12}" text-anchor="middle" fill="${pal.muted}" font-size="8" font-family="monospace">CLEAT PL 100×160×6 · Ø12 SAG ROD</text>`);

  return els.join('\n');
}

function renderConnectionsDetailGroup(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  els.push(`<text x="${ox + 16}" y="${oy + 22}" fill="${pal.text}" font-size="12" font-weight="700" font-family="monospace">STRUCTURAL CONNECTIONS, FLANGE BRACING &amp; DECKING DETAILS</text>`);

  const topH = Math.round((boxH - 60) * 0.56);
  const botH = boxH - 60 - topH;

  els.push(renderBasePlateAnchorSchedule(inputs, res, pal, ox + 12, oy + 32, boxW - 24, topH));
  els.push(renderFlangeBracingAndEndPlateStrip(inputs, res, pal, ox + 12, oy + 42 + topH, boxW - 24, botH));

  return els.join('\n');
}

// =============================================================================
// 5. PROFESSIONAL AUTOCAD RIGHT-SIDE TITLE BLOCK + BOTTOM-RIGHT NEXTGEN LOGO
// =============================================================================
function renderTitleBlockSidebar(
  sheet: CadSheetType,
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: Palette,
  tx: number,
  ty: number,
  tw: number,
  th: number,
  logoDataUrl?: string
): string {
  const els: string[] = [];

  const sheetMeta: Record<CadSheetType, { title: string; dwgNo: string }> = {
    gad: { title: 'GENERAL ARRANGEMENT DRAWING (A1)', dwgNo: `${inputs.projectCode}-SS-AP-00-R0` },
    base_plate_plan: { title: 'BASE PLATE & ANCHOR BOLT LAYOUT', dwgNo: `${inputs.projectCode}-SS-AP-01-R0` },
    cross_section: { title: 'MAIN FRAME CROSS SECTION & DETAILS', dwgNo: `${inputs.projectCode}-SS-AP-02-R0` },
    bracing_plan: { title: 'RAFTER, TIE BEAM & BRACING LAYOUT', dwgNo: `${inputs.projectCode}-SS-AP-03-R0` },
    purlin_plan: { title: 'PURLIN & SAG ROD LAYOUT & DETAILS', dwgNo: `${inputs.projectCode}-SS-AP-04-R0` },
    side_elevation: { title: 'SIDE WALL FRAMING ELEVATION', dwgNo: `${inputs.projectCode}-SS-AP-05-R0` },
    connections: { title: 'CONNECTIONS & FLANGE BRACING', dwgNo: `${inputs.projectCode}-SS-AP-06-R0` },
  };
  const meta = sheetMeta[sheet];

  // Outer Sidebar Box
  els.push(`<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="${pal.titleBg}" stroke="${pal.border}" stroke-width="1.5"/>`);

  // 1. GENERAL NOTES SECTION (Top of right sidebar, matching uploaded PDFs)
  const notesH = 315;
  els.push(`<text x="${tx + 10}" y="${ty + 18}" fill="${pal.col}" font-size="9.5" font-weight="700" font-family="monospace">GENERAL NOTES :</text>`);
  els.push(`<line x1="${tx}" y1="${ty + 24}" x2="${tx + tw}" y2="${ty + 24}" stroke="${pal.border}" stroke-width="0.9"/>`);

  const notes = [
    `1. ALL DIMENSIONS ARE IN MM UNLESS NOTED.`,
    `2. DESIGN CODE: ${inputs.designCode} · STEEL FY=345/250 MPa.`,
    `3. FRAME: ${frameLabel(inputs).slice(0, 34).toUpperCase()}`,
    `4. ANCHOR BOLTS: ${inputs.anchorBoltsPerColumn}-M20/24 F1554 Gr36.`,
    `5. HS BOLTS: A325 Gr 8.8/10.9; CLEATS: Gr 4.6/8.8.`,
    `6. WELDS: UPTO 25mm=6mm FILLET; >25mm=8mm FILLET.`,
    `7. FLANGE BRACING: ${res.flangeBracing.profile} (${res.flangeBracing.totalQty} NOS).`,
    `8. PAINT: ${inputs.paintSystem.toUpperCase()} (${inputs.paintDftMicrons || 100}u DFT).`,
    `9. ROOF SHEET: ${inputs.sheetSpec.slice(0, 34).toUpperCase()}`,
    `10. TOTAL STEEL: ${res.totalSteelTonnes.toFixed(2)} MT (${res.steelIntensityKgPerSqm} kg/m2).`,
    `11. FABRICATION & ERECTION PER IS:7215 / IS:800.`,
  ];
  notes.forEach((n, idx) => {
    els.push(`<text x="${tx + 8}" y="${ty + 40 + idx * 23}" fill="${pal.text}" font-size="7.8" font-family="monospace">${esc(n)}</text>`);
  });

  // 2. FOR APPROVAL STAMP BOX
  const appY = ty + notesH;
  els.push(`<line x1="${tx}" y1="${appY}" x2="${tx + tw}" y2="${appY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(`<rect x="${tx + 65}" y="${appY + 12}" width="${tw - 130}" height="24" fill="none" stroke="${pal.bracing}" stroke-width="1.2"/>`);
  els.push(`<text x="${tx + tw / 2}" y="${appY + 28}" text-anchor="middle" fill="${pal.bracing}" font-size="10" font-weight="700" font-family="monospace">FOR APPROVAL</text>`);

  // 3. REVISIONS TABLE
  const revY = appY + 46;
  els.push(`<line x1="${tx}" y1="${revY}" x2="${tx + tw}" y2="${revY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(`<text x="${tx + 8}" y="${revY + 14}" fill="${pal.muted}" font-size="8" font-weight="700" font-family="monospace">REF | DESCRIPTION           | DATE       | SIGN</text>`);
  els.push(`<line x1="${tx}" y1="${revY + 20}" x2="${tx + tw}" y2="${revY + 20}" stroke="${pal.grid}" stroke-width="0.8"/>`);
  els.push(`<text x="${tx + 8}" y="${revY + 34}" fill="${pal.text}" font-size="8" font-family="monospace">R0  | ISSUED FOR APPROVAL   | ${esc(res.generatedAt.split(',')[0])} | ${esc(inputs.drawnBy || 'NGP')}</text>`);
  els.push(`<line x1="${tx}" y1="${revY + 46}" x2="${tx + tw}" y2="${revY + 46}" stroke="${pal.border}" stroke-width="1"/>`);

  // 4. PROJECT / CLIENT / CONTRACTOR
  const projY = revY + 46;
  els.push(`<text x="${tx + 8}" y="${projY + 16}" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="monospace">PROJECT:</text>`);
  els.push(`<text x="${tx + 8}" y="${projY + 30}" fill="${pal.text}" font-size="9" font-weight="700" font-family="monospace">${esc(inputs.projectName.slice(0, 34).toUpperCase())}</text>`);
  els.push(`<text x="${tx + 8}" y="${projY + 44}" fill="${pal.text}" font-size="8" font-family="monospace">CLIENT: ${esc(inputs.clientName.slice(0, 32))}</text>`);
  els.push(`<text x="${tx + 8}" y="${projY + 57}" fill="${pal.muted}" font-size="7.8" font-family="monospace">SITE: ${esc(inputs.clientLocation.slice(0, 34))}</text>`);
  els.push(`<line x1="${tx}" y1="${projY + 66}" x2="${tx + tw}" y2="${projY + 66}" stroke="${pal.border}" stroke-width="1"/>`);

  const contY = projY + 66;
  els.push(`<text x="${tx + 8}" y="${contY + 14}" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="monospace">CONTRACTOR / FABRICATOR:</text>`);
  els.push(`<text x="${tx + 8}" y="${contY + 28}" fill="${pal.text}" font-size="8.5" font-weight="700" font-family="monospace">${esc((inputs.contractorName || inputs.companyName).slice(0, 36))}</text>`);
  els.push(`<line x1="${tx}" y1="${contY + 36}" x2="${tx + tw}" y2="${contY + 36}" stroke="${pal.border}" stroke-width="1"/>`);

  // 5. DRAWING TITLE
  const drgTitleY = contY + 36;
  els.push(`<text x="${tx + 8}" y="${drgTitleY + 14}" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="monospace">DRAWING TITLE:</text>`);
  els.push(`<text x="${tx + 8}" y="${drgTitleY + 29}" fill="${pal.col}" font-size="9" font-weight="700" font-family="monospace">${esc(meta.title)}</text>`);
  els.push(`<text x="${tx + 8}" y="${drgTitleY + 43}" fill="${pal.dim}" font-size="8" font-family="monospace">${inputs.width}m(W) × ${inputs.length}m(L) × ${res.totalBuildingHeightM}m(H) · ${inputs.bayCount} BAYS</text>`);
  els.push(`<line x1="${tx}" y1="${drgTitleY + 52}" x2="${tx + tw}" y2="${drgTitleY + 52}" stroke="${pal.border}" stroke-width="1"/>`);

  // 6. BOTTOM-RIGHT NEXTGEN PREFAB LOGO + BRANDING BLOCK (Downside Right Side!)
  const gridMetaH = 88;
  const logoY = drgTitleY + 52;
  const logoBoxH = Math.max(85, ty + th - gridMetaH - logoY);

  // Crisp White Brand Card inside Bottom-Right Title Block so the NextGen-Prefab logo pops cleanly
  els.push(`<rect x="${tx + 6}" y="${logoY + 6}" width="${tw - 12}" height="${logoBoxH - 12}" rx="4" fill="#ffffff" stroke="${pal.border}" stroke-width="1"/>`);

  if (logoDataUrl) {
    const imgW = Math.min(130, tw - 28);
    const imgH = Math.min(54, logoBoxH - 54);
    els.push(`<image href="${logoDataUrl}" x="${tx + (tw - imgW) / 2}" y="${logoY + 10}" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMid meet"/>`);
  } else {
    // Clean Vector Emblem Fallback
    const ex = tx + tw / 2 - 42;
    const ey = logoY + 14;
    els.push(`<path d="M${ex} ${ey + 30} V${ey + 12} L${ex + 42} ${ey + 2} L${ex + 84} ${ey + 12} V${ey + 30}" fill="none" stroke="#0284c7" stroke-width="2.8"/>`);
    els.push(`<line x1="${ex + 18}" y1="${ey + 30}" x2="${ex + 66}" y2="${ey + 14}" stroke="#dc2626" stroke-width="2.2"/>`);
  }

  const brandTextY = logoY + logoBoxH - 30;
  els.push(`<text x="${tx + tw / 2}" y="${brandTextY}" text-anchor="middle" fill="#0f172a" font-size="14" font-weight="800" font-family="Georgia, serif" font-style="italic">${esc(inputs.companyName)}</text>`);
  els.push(`<text x="${tx + tw / 2}" y="${brandTextY + 13}" text-anchor="middle" fill="#0369a1" font-size="7.5" font-weight="700" font-family="monospace">— ${esc(inputs.companyTagline.slice(0, 38))} —</text>`);

  // 7. BOTTOM METADATA GRID: DRAWN | CHECKED | DATE | SCALE | DWG NO
  const gmY = ty + th - gridMetaH;
  const midX = tx + tw / 2;
  els.push(`<line x1="${tx}" y1="${gmY}" x2="${tx + tw}" y2="${gmY}" stroke="${pal.border}" stroke-width="1.2"/>`);
  els.push(`<line x1="${tx}" y1="${gmY + 28}" x2="${tx + tw}" y2="${gmY + 28}" stroke="${pal.grid}" stroke-width="0.9"/>`);
  els.push(`<line x1="${tx}" y1="${gmY + 56}" x2="${tx + tw}" y2="${gmY + 56}" stroke="${pal.grid}" stroke-width="0.9"/>`);
  els.push(`<line x1="${midX}" y1="${gmY}" x2="${midX}" y2="${gmY + 56}" stroke="${pal.grid}" stroke-width="0.9"/>`);

  els.push(`<text x="${tx + 8}" y="${gmY + 18}" fill="${pal.muted}" font-size="7.5" font-family="monospace">DRAWN: <tspan fill="${pal.text}" font-weight="700">${esc(inputs.drawnBy || 'NGP')}</tspan></text>`);
  els.push(`<text x="${midX + 8}" y="${gmY + 18}" fill="${pal.muted}" font-size="7.5" font-family="monospace">DATE: <tspan fill="${pal.text}" font-weight="700">${esc(res.generatedAt.split(',')[0])}</tspan></text>`);
  els.push(`<text x="${tx + 8}" y="${gmY + 46}" fill="${pal.muted}" font-size="7.5" font-family="monospace">CHECKED: <tspan fill="${pal.text}" font-weight="700">${esc(inputs.checkedBy || 'SE')}</tspan></text>`);
  els.push(`<text x="${midX + 8}" y="${gmY + 46}" fill="${pal.muted}" font-size="7.5" font-family="monospace">SCALE: <tspan fill="${pal.text}" font-weight="700">NTS / 1:150</tspan></text>`);
  els.push(`<text x="${tx + 8}" y="${gmY + 75}" fill="${pal.muted}" font-size="8" font-family="monospace">DWG NO: <tspan fill="${pal.col}" font-weight="700">${esc(meta.dwgNo)}</tspan></text>`);

  return els.join('\n');
}

// =============================================================================
// MAIN ENTRYPOINT
// =============================================================================
export function renderCadSvg(
  sheet: CadSheetType,
  inputs: ProjectInputs,
  res: EstimationResult,
  theme: CadTheme = 'dark',
  responsive = false,
  logoDataUrl?: string
): string {
  const pal = getPalette(theme);
  const W = 1400;
  const H = 960;
  const drawAreaX = 24;
  const drawAreaY = 24;
  const sidebarW = 294;
  const drawAreaW = W - drawAreaX * 2 - sidebarW - 8;
  const drawAreaH = H - drawAreaY * 2;
  const sidebarX = drawAreaX + drawAreaW + 8;

  const els: string[] = [];

  // Double AutoCAD Sheet Border + Zone Ticks
  els.push(`<rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="none" stroke="${pal.border}" stroke-width="2"/>`);
  els.push(`<rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
  for (let c = 1; c <= 6; c++) {
    const zx = 16 + ((c - 0.5) / 6) * (W - 32);
    els.push(`<text x="${zx}" y="14" text-anchor="middle" fill="${pal.muted}" font-size="7" font-family="monospace">${c}</text>`);
    els.push(`<text x="${zx}" y="${H - 10}" text-anchor="middle" fill="${pal.muted}" font-size="7" font-family="monospace">${c}</text>`);
  }

  // Drawing Area Content by Sheet Type
  if (sheet === 'gad') {
    const topH = Math.round((drawAreaH - 10) * 0.52);
    const botH = drawAreaH - 10 - topH;
    const planW = Math.round((drawAreaW - 10) * 0.58);
    const csW = drawAreaW - 10 - planW;

    els.push(`<rect x="${drawAreaX}" y="${drawAreaY}" width="${planW}" height="${topH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderPlanGroup('gad_roof', inputs, res, pal, drawAreaX, drawAreaY, planW, topH));

    els.push(`<rect x="${drawAreaX + planW + 10}" y="${drawAreaY}" width="${csW}" height="${topH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderCrossSectionGroup(inputs, res, pal, drawAreaX + planW + 10, drawAreaY, csW, topH));

    els.push(`<rect x="${drawAreaX}" y="${drawAreaY + topH + 10}" width="${drawAreaW}" height="${botH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderSideElevationGroup(inputs, res, pal, drawAreaX, drawAreaY + topH + 10, drawAreaW, botH));
  } else if (sheet === 'base_plate_plan') {
    const planH = Math.round((drawAreaH - 10) * 0.62);
    const detH = drawAreaH - 10 - planH;
    els.push(`<rect x="${drawAreaX}" y="${drawAreaY}" width="${drawAreaW}" height="${planH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderPlanGroup('base_plate_plan', inputs, res, pal, drawAreaX, drawAreaY, drawAreaW, planH));
    els.push(renderBasePlateAnchorSchedule(inputs, res, pal, drawAreaX, drawAreaY + planH + 10, drawAreaW, detH));
  } else if (sheet === 'cross_section') {
    const secH = Math.round((drawAreaH - 10) * 0.64);
    const detH = drawAreaH - 10 - secH;
    els.push(`<rect x="${drawAreaX}" y="${drawAreaY}" width="${drawAreaW}" height="${secH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderCrossSectionGroup(inputs, res, pal, drawAreaX, drawAreaY, drawAreaW, secH));
    els.push(renderFlangeBracingAndEndPlateStrip(inputs, res, pal, drawAreaX, drawAreaY + secH + 10, drawAreaW, detH));
  } else if (sheet === 'bracing_plan') {
    const planH = Math.round((drawAreaH - 10) * 0.65);
    const detH = drawAreaH - 10 - planH;
    els.push(`<rect x="${drawAreaX}" y="${drawAreaY}" width="${drawAreaW}" height="${planH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderPlanGroup('bracing_plan', inputs, res, pal, drawAreaX, drawAreaY, drawAreaW, planH));
    els.push(renderBracingAndPurlinDetailsStrip(inputs, res, pal, drawAreaX, drawAreaY + planH + 10, drawAreaW, detH));
  } else if (sheet === 'purlin_plan') {
    const planH = Math.round((drawAreaH - 10) * 0.65);
    const detH = drawAreaH - 10 - planH;
    els.push(`<rect x="${drawAreaX}" y="${drawAreaY}" width="${drawAreaW}" height="${planH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderPlanGroup('purlin_plan', inputs, res, pal, drawAreaX, drawAreaY, drawAreaW, planH));
    els.push(renderBracingAndPurlinDetailsStrip(inputs, res, pal, drawAreaX, drawAreaY + planH + 10, drawAreaW, detH));
  } else if (sheet === 'side_elevation') {
    const elH = Math.round((drawAreaH - 10) * 0.64);
    const detH = drawAreaH - 10 - elH;
    els.push(`<rect x="${drawAreaX}" y="${drawAreaY}" width="${drawAreaW}" height="${elH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderSideElevationGroup(inputs, res, pal, drawAreaX, drawAreaY, drawAreaW, elH));
    els.push(renderBracingAndPurlinDetailsStrip(inputs, res, pal, drawAreaX, drawAreaY + elH + 10, drawAreaW, detH));
  } else {
    els.push(`<rect x="${drawAreaX}" y="${drawAreaY}" width="${drawAreaW}" height="${drawAreaH}" fill="none" stroke="${pal.grid}" stroke-width="1"/>`);
    els.push(renderConnectionsDetailGroup(inputs, res, pal, drawAreaX, drawAreaY, drawAreaW, drawAreaH));
  }

  // Right-Hand Engineering Sidebar & Bottom-Right NextGen-Prefab Logo
  els.push(renderTitleBlockSidebar(sheet, inputs, res, pal, sidebarX, drawAreaY, sidebarW, drawAreaH, logoDataUrl));

  const sizeAttrs = responsive
    ? `width="100%" height="100%" preserveAspectRatio="xMidYMid meet"`
    : `width="${W}" height="${H}"`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${sizeAttrs} style="background:${pal.bg};display:block;width:100%;height:auto">${els.join('\n')}</svg>`;
}

export async function svgToPngDataUrl(svgString: string, width = 2100, height = 1440): Promise<string> {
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
