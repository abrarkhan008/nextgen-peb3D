import { isCurveRoofFrame, isMonoSlopeFrame } from '../../engine/pebCalculator';
import { PEB_FRAME_OPTIONS } from '../../engine/presets';
import type { EstimationResult, ProjectInputs } from '../../types/peb';

export type CadSheetType =
  | 'gad'
  | 'base_plate_plan'
  | 'cross_section'
  | 'bracing_plan'
  | 'purlin_plan'
  | 'side_elevation'
  | 'connections'
  | 'fab_members'
  | 'fab_connections';

export type CadTheme = 'dark' | 'print';

export const SHEET_W = 1680;
export const SHEET_H = 1152;
export const SIDEBAR_W = 344;
export const MARGIN_X = 24;
export const MARGIN_Y = 22;
export const DRAW_X = MARGIN_X + 4;
export const DRAW_Y = MARGIN_Y + 4;
export const DRAW_W = SHEET_W - MARGIN_X * 2 - SIDEBAR_W - 10;
export const DRAW_H = SHEET_H - MARGIN_Y * 2 - 8;
export const SIDEBAR_X = DRAW_X + DRAW_W + 8;

export const CAD_FONT = "'Segoe UI', 'Arial Narrow', Arial, Helvetica, sans-serif";
export const CAD_MONO = "'Consolas', 'Courier New', monospace";

export interface CadPalette {
  theme: CadTheme;
  bg: string;
  paper: string;
  ink: string;
  heavy: string;
  border: string;
  subBorder: string;
  panelBg: string;
  grid: string;
  dim: string;
  text: string;
  muted: string;
  col: string;
  colFill: string;
  rafter: string;
  rafterFill: string;
  purlin: string;
  girt: string;
  bracing: string;
  decking: string;
  shutter: string;
  dado: string;
  footing: string;
  monitor: string;
  crane: string;
  stamp: string;
  accent: string;
  titleBg: string;
}

export function getPalette(theme: CadTheme): CadPalette {
  if (theme === 'print') {
    return {
      theme,
      bg: '#ffffff',
      paper: '#ffffff',
      ink: '#0f172a',
      heavy: '#000000',
      border: '#000000',
      subBorder: '#334155',
      panelBg: '#ffffff',
      grid: '#64748b',
      dim: '#1e293b',
      text: '#0f172a',
      muted: '#475569',
      col: '#000000',
      colFill: '#cbd5e1',
      rafter: '#000000',
      rafterFill: '#e2e8f0',
      purlin: '#1e3a8a',
      girt: '#1e40af',
      bracing: '#b91c1c',
      decking: '#92400e',
      shutter: '#9a3412',
      dado: '#334155',
      footing: '#1e293b',
      monitor: '#0f766e',
      crane: '#6b21a8',
      stamp: '#b91c1c',
      accent: '#0369a1',
      titleBg: '#ffffff',
    };
  }
  return {
    theme,
    bg: '#0a101d',
    paper: '#0d1526',
    ink: '#e2e8f0',
    heavy: '#f8fafc',
    border: '#38bdf8',
    subBorder: '#1e3a5f',
    panelBg: '#0b1322',
    grid: '#475569',
    dim: '#facc15',
    text: '#e2e8f0',
    muted: '#94a3b8',
    col: '#22d3ee',
    colFill: '#0e7490',
    rafter: '#34d399',
    rafterFill: '#047857',
    purlin: '#e879f9',
    girt: '#60a5fa',
    bracing: '#f87171',
    decking: '#fbbf24',
    shutter: '#fb923c',
    dado: '#a8a29e',
    footing: '#94a3b8',
    monitor: '#2dd4bf',
    crane: '#c084fc',
    stamp: '#f87171',
    accent: '#38bdf8',
    titleBg: '#0c1526',
  };
}

export function esc(s: string | number | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function frameLabel(inputs: ProjectInputs): string {
  return PEB_FRAME_OPTIONS.find((f) => f.id === inputs.frameType)?.label ?? inputs.frameType.toUpperCase();
}

export function buildCadDefs(pal: CadPalette): string {
  const hatchStroke = pal.theme === 'print' ? '#475569' : '#64748b';
  const groutColor = pal.theme === 'print' ? '#334155' : '#94a3b8';
  return `
<defs>
  <marker id="cadArrowEnd" viewBox="0 0 10 4" refX="9" refY="2" markerWidth="6.5" markerHeight="4" orient="auto">
    <path d="M0,0.3 L9.5,2 L0,3.7 Z" fill="${pal.dim}"/>
  </marker>
  <marker id="cadArrowStart" viewBox="0 0 10 4" refX="1" refY="2" markerWidth="6.5" markerHeight="4" orient="auto">
    <path d="M10,0.3 L0.5,2 L10,3.7 Z" fill="${pal.dim}"/>
  </marker>
  <marker id="cadLeaderTip" viewBox="0 0 10 4" refX="9.5" refY="2" markerWidth="6.5" markerHeight="4" orient="auto">
    <path d="M0,0.3 L9.5,2 L0,3.7 Z" fill="${pal.ink}"/>
  </marker>
  <pattern id="hatchBrick" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <line x1="0" y1="0" x2="0" y2="6" stroke="${hatchStroke}" stroke-width="0.65"/>
    <line x1="0" y1="0" x2="6" y2="0" stroke="${hatchStroke}" stroke-width="0.45"/>
  </pattern>
  <pattern id="hatchSteel" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <line x1="0" y1="0" x2="0" y2="5" stroke="${hatchStroke}" stroke-width="0.6"/>
  </pattern>
  <pattern id="hatchConcrete" width="12" height="12" patternUnits="userSpaceOnUse">
    <polygon points="2,3 5,2 4,5" fill="none" stroke="${hatchStroke}" stroke-width="0.6"/>
    <polygon points="8,9 11,8 9.5,11" fill="none" stroke="${hatchStroke}" stroke-width="0.6"/>
    <circle cx="9" cy="3" r="0.6" fill="${hatchStroke}"/>
    <circle cx="3" cy="9.5" r="0.6" fill="${hatchStroke}"/>
  </pattern>
  <pattern id="hatchGrout" width="4" height="4" patternUnits="userSpaceOnUse">
    <circle cx="1" cy="1" r="0.55" fill="${groutColor}"/>
    <circle cx="3" cy="3" r="0.55" fill="${groutColor}"/>
  </pattern>
  <pattern id="hatchEarth" width="10" height="8" patternUnits="userSpaceOnUse">
    <line x1="0" y1="8" x2="6" y2="0" stroke="${hatchStroke}" stroke-width="0.6"/>
    <line x1="4" y1="8" x2="10" y2="0" stroke="${hatchStroke}" stroke-width="0.6"/>
  </pattern>
</defs>`;
}

export interface DimOpts {
  extFromY?: number;
  extFromX?: number;
  textSide?: 'above' | 'below';
  side?: 'left' | 'right';
  fontSize?: number;
  color?: string;
  bgHalo?: string;
}

export function cadDimH(
  x1: number,
  x2: number,
  y: number,
  label: string,
  pal: CadPalette,
  opts: DimOpts = {}
): string {
  const left = Math.min(x1, x2);
  const right = Math.max(x1, x2);
  const span = right - left;
  const color = opts.color ?? pal.dim;
  const fs = opts.fontSize ?? 8;
  const mx = (left + right) / 2;
  const ty = opts.textSide === 'below' ? y + fs + 2 : y - 3.5;
  const halo = opts.bgHalo ?? pal.bg;
  const els: string[] = [];

  if (opts.extFromY !== undefined) {
    const dir = y >= opts.extFromY ? 1 : -1;
    const gapY = opts.extFromY + dir * 2.5;
    const overY = y + dir * 4;
    els.push(`<line x1="${left.toFixed(1)}" y1="${gapY.toFixed(1)}" x2="${left.toFixed(1)}" y2="${overY.toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
    els.push(`<line x1="${right.toFixed(1)}" y1="${gapY.toFixed(1)}" x2="${right.toFixed(1)}" y2="${overY.toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
  } else {
    els.push(`<line x1="${left.toFixed(1)}" y1="${(y - 3.5).toFixed(1)}" x2="${left.toFixed(1)}" y2="${(y + 3.5).toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
    els.push(`<line x1="${right.toFixed(1)}" y1="${(y - 3.5).toFixed(1)}" x2="${right.toFixed(1)}" y2="${(y + 3.5).toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
  }

  if (span >= 14) {
    els.push(
      `<line x1="${left.toFixed(1)}" y1="${y.toFixed(1)}" x2="${right.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="0.75" marker-start="url(#cadArrowStart)" marker-end="url(#cadArrowEnd)"/>`
    );
  } else {
    // Tight segment: draw extension ticks + exterior arrows
    els.push(`<line x1="${(left - 8).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(right + 8).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="0.7"/>`);
    els.push(`<circle cx="${left.toFixed(1)}" cy="${y.toFixed(1)}" r="1.1" fill="${color}"/>`);
    els.push(`<circle cx="${right.toFixed(1)}" cy="${y.toFixed(1)}" r="1.1" fill="${color}"/>`);
  }

  els.push(
    `<text x="${mx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" fill="${color}" font-size="${fs}" font-weight="700" font-family="${CAD_FONT}" style="paint-order:stroke;stroke:${halo};stroke-width:3px;stroke-linejoin:round">${esc(label)}</text>`
  );
  return els.join('\n');
}

export function cadDimV(
  x: number,
  y1: number,
  y2: number,
  label: string,
  pal: CadPalette,
  opts: DimOpts = {}
): string {
  const top = Math.min(y1, y2);
  const bot = Math.max(y1, y2);
  const span = bot - top;
  const color = opts.color ?? pal.dim;
  const fs = opts.fontSize ?? 8;
  const my = (top + bot) / 2;
  const side = opts.side ?? 'left';
  const tx = side === 'left' ? x - 4.5 : x + fs + 1.5;
  const halo = opts.bgHalo ?? pal.bg;
  const els: string[] = [];

  if (opts.extFromX !== undefined) {
    const dir = x >= opts.extFromX ? 1 : -1;
    const gapX = opts.extFromX + dir * 2.5;
    const overX = x + dir * 4;
    els.push(`<line x1="${gapX.toFixed(1)}" y1="${top.toFixed(1)}" x2="${overX.toFixed(1)}" y2="${top.toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
    els.push(`<line x1="${gapX.toFixed(1)}" y1="${bot.toFixed(1)}" x2="${overX.toFixed(1)}" y2="${bot.toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
  } else {
    els.push(`<line x1="${(x - 3.5).toFixed(1)}" y1="${top.toFixed(1)}" x2="${(x + 3.5).toFixed(1)}" y2="${top.toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
    els.push(`<line x1="${(x - 3.5).toFixed(1)}" y1="${bot.toFixed(1)}" x2="${(x + 3.5).toFixed(1)}" y2="${bot.toFixed(1)}" stroke="${color}" stroke-width="0.65"/>`);
  }

  if (span >= 14) {
    els.push(
      `<line x1="${x.toFixed(1)}" y1="${top.toFixed(1)}" x2="${x.toFixed(1)}" y2="${bot.toFixed(1)}" stroke="${color}" stroke-width="0.75" marker-start="url(#cadArrowStart)" marker-end="url(#cadArrowEnd)"/>`
    );
  } else {
    els.push(`<line x1="${x.toFixed(1)}" y1="${(top - 6).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(bot + 6).toFixed(1)}" stroke="${color}" stroke-width="0.7"/>`);
    els.push(`<circle cx="${x.toFixed(1)}" cy="${top.toFixed(1)}" r="1.1" fill="${color}"/>`);
    els.push(`<circle cx="${x.toFixed(1)}" cy="${bot.toFixed(1)}" r="1.1" fill="${color}"/>`);
  }

  els.push(
    `<text x="${tx.toFixed(1)}" y="${my.toFixed(1)}" text-anchor="middle" fill="${color}" font-size="${fs}" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${tx.toFixed(1)} ${my.toFixed(1)})" style="paint-order:stroke;stroke:${halo};stroke-width:3px;stroke-linejoin:round">${esc(label)}</text>`
  );
  return els.join('\n');
}

export function cadLeader(
  tipX: number,
  tipY: number,
  elbowX: number,
  elbowY: number,
  shoulderLen: number,
  lines: string[],
  pal: CadPalette,
  opts: { fontSize?: number; color?: string; boldFirst?: boolean; boxed?: boolean } = {}
): string {
  const dir = shoulderLen >= 0 ? 1 : -1;
  const endX = elbowX + shoulderLen;
  const fs = opts.fontSize ?? 7.4;
  const color = opts.color ?? pal.ink;
  const anchor = dir > 0 ? 'start' : 'end';
  const textX = dir > 0 ? endX + 3 : endX - 3;
  const lineH = fs + 2.2;
  const els: string[] = [];

  els.push(
    `<polyline points="${endX.toFixed(1)},${elbowY.toFixed(1)} ${elbowX.toFixed(1)},${elbowY.toFixed(1)} ${tipX.toFixed(1)},${tipY.toFixed(1)}" fill="none" stroke="${pal.ink}" stroke-width="0.75" marker-end="url(#cadLeaderTip)"/>`
  );

  if (opts.boxed && lines.length > 0) {
    const maxChars = Math.max(...lines.map((l) => l.length));
    const boxW = Math.max(42, maxChars * fs * 0.56 + 10);
    const boxH = lines.length * lineH + 6;
    const bx = dir > 0 ? endX : endX - boxW;
    const by = elbowY - boxH / 2;
    els.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.8"/>`);
    lines.forEach((ln, idx) => {
      els.push(
        `<text x="${(bx + boxW / 2).toFixed(1)}" y="${(by + 3 + (idx + 0.8) * lineH).toFixed(1)}" text-anchor="middle" fill="${color}" font-size="${fs}" font-weight="${idx === 0 && (opts.boldFirst ?? true) ? '700' : '600'}" font-family="${CAD_FONT}">${esc(ln)}</text>`
      );
    });
  } else {
    const startY = elbowY - ((lines.length - 1) * lineH) / 2 + fs * 0.35;
    lines.forEach((ln, idx) => {
      els.push(
        `<text x="${textX.toFixed(1)}" y="${(startY + idx * lineH).toFixed(1)}" text-anchor="${anchor}" fill="${color}" font-size="${fs}" font-weight="${idx === 0 && (opts.boldFirst ?? true) ? '700' : '500'}" font-family="${CAD_FONT}" style="paint-order:stroke;stroke:${pal.bg};stroke-width:2.5px">${esc(ln)}</text>`
      );
    });
  }
  return els.join('\n');
}

export function cadGridBubble(cx: number, cy: number, label: string, pal: CadPalette, r = 9.5): string {
  return [
    `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="1.15"/>`,
    `<text x="${cx.toFixed(1)}" y="${(cy + 3.2).toFixed(1)}" text-anchor="middle" fill="${pal.ink}" font-size="${r >= 9 ? 8.5 : 7.5}" font-weight="700" font-family="${CAD_FONT}">${esc(label)}</text>`,
  ].join('\n');
}

export function cadOvalTag(cx: number, cy: number, label: string, pal: CadPalette, w = 52): string {
  return [
    `<rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - 8.5).toFixed(1)}" width="${w}" height="17" rx="8.5" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.9"/>`,
    `<text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" fill="${pal.ink}" font-size="7.5" font-weight="700" font-family="${CAD_FONT}">${esc(label)}</text>`,
  ].join('\n');
}

export function cadSpecBox(x: number, y: number, lines: string[], pal: CadPalette, minW = 112): string {
  const fs = 7.2;
  const lineH = 10;
  const maxChars = Math.max(...lines.map((l) => l.length));
  const w = Math.max(minW, maxChars * 4.3 + 12);
  const h = lines.length * lineH + 7;
  const els = [
    `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.85"/>`,
  ];
  lines.forEach((ln, idx) => {
    els.push(
      `<text x="${(x + 5).toFixed(1)}" y="${(y + 10.5 + idx * lineH).toFixed(1)}" fill="${pal.ink}" font-size="${fs}" font-weight="700" font-family="${CAD_FONT}">${esc(ln)}</text>`
    );
  });
  return els.join('\n');
}

export function cadUnderlinedTitle(cx: number, y: number, title: string, pal: CadPalette, fontSize = 9.5): string {
  const lineW = Math.max(54, title.length * fontSize * 0.56);
  return [
    `<text x="${cx.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" fill="${pal.ink}" font-size="${fontSize}" font-weight="800" font-family="${CAD_FONT}" letter-spacing="0.4">${esc(title)}</text>`,
    `<line x1="${(cx - lineW / 2).toFixed(1)}" y1="${(y + 2.5).toFixed(1)}" x2="${(cx + lineW / 2).toFixed(1)}" y2="${(y + 2.5).toFixed(1)}" stroke="${pal.ink}" stroke-width="0.9"/>`,
  ].join('\n');
}

export function cadBoltHole(cx: number, cy: number, r: number, pal: CadPalette, filled = false): string {
  const cr = r + 2.4;
  return [
    `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${filled ? pal.ink : pal.bg}" stroke="${pal.ink}" stroke-width="0.9"/>`,
    `<line x1="${(cx - cr).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + cr).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${pal.ink}" stroke-width="0.55"/>`,
    `<line x1="${cx.toFixed(1)}" y1="${(cy - cr).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + cr).toFixed(1)}" stroke="${pal.ink}" stroke-width="0.55"/>`,
  ].join('\n');
}

export function cadLevelDatum(x: number, y: number, line1: string, line2: string, pal: CadPalette, alignRight = false): string {
  const tx = alignRight ? x - 8 : x + 8;
  const anchor = alignRight ? 'end' : 'start';
  const barX2 = alignRight ? x - 62 : x + 62;
  return [
    `<polygon points="${x.toFixed(1)},${y.toFixed(1)} ${(x - 4).toFixed(1)},${(y - 6).toFixed(1)} ${(x + 4).toFixed(1)},${(y - 6).toFixed(1)}" fill="${pal.ink}"/>`,
    `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${barX2.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${pal.ink}" stroke-width="0.75"/>`,
    `<text x="${tx.toFixed(1)}" y="${(y - 2.5).toFixed(1)}" text-anchor="${anchor}" fill="${pal.ink}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">${esc(line1)}</text>`,
    line2
      ? `<text x="${tx.toFixed(1)}" y="${(y + 7.5).toFixed(1)}" text-anchor="${anchor}" fill="${pal.muted}" font-size="6.4" font-weight="600" font-family="${CAD_FONT}">${esc(line2)}</text>`
      : '',
  ].join('\n');
}

export function corrugatedPath(x1: number, y1: number, x2: number, y2: number, amp: number, pitch: number): string {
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

export function roofHeightAtX(xM: number, inputs: ProjectInputs, res: EstimationResult): number {
  const W = inputs.width;
  const H = res.totalBuildingHeightM;
  const ridgeH = res.ridgeHeightM;
  const ft = inputs.frameType;

  if (isMonoSlopeFrame(ft)) {
    return H + (xM / W) * (ridgeH - H);
  }
  if (isCurveRoofFrame(ft)) {
    const u = (xM - W / 2) / (W / 2);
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
  const u = Math.abs(xM - W / 2) / (W / 2);
  return H + (ridgeH - H) * (1 - u);
}

export function getColumnGridLinesM(inputs: ProjectInputs, res: EstimationResult): Array<{ x: number; label: string }> {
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
