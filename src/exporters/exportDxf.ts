import { isCurveRoofFrame, isMonoSlopeFrame } from '../engine/pebCalculator';
import type { EstimationResult, ProjectInputs } from '../types/peb';

interface DxfLine {
  layer: string;
  x1: number;
  y1: number;
  z1?: number;
  x2: number;
  y2: number;
  z2?: number;
}

interface DxfText {
  layer: string;
  x: number;
  y: number;
  height: number;
  text: string;
}

const LAYERS: Array<{ name: string; color: number }> = [
  { name: 'GRID', color: 8 },
  { name: 'COLUMNS', color: 4 },
  { name: 'RAFTERS', color: 3 },
  { name: 'PURLINS', color: 6 },
  { name: 'GIRTS', color: 5 },
  { name: 'BRACING', color: 1 },
  { name: 'DECKING', color: 2 },
  { name: 'SHUTTERS', color: 30 },
  { name: 'MONITOR', color: 140 },
  { name: 'GUTTERS', color: 4 },
  { name: 'DADO_WALL', color: 32 },
  { name: 'FOOTINGS', color: 9 },
  { name: 'SAG_RODS', color: 2 },
  { name: 'CONNECTION_PLATES', color: 30 },
  { name: 'STIFFENERS', color: 4 },
  { name: 'TURBO_FANS', color: 140 },
  { name: 'DIMENSIONS', color: 2 },
  { name: 'TEXT', color: 7 },
];

function buildDxfString(lines: DxfLine[], texts: DxfText[]): string {
  const out: string[] = [];
  out.push('0', 'SECTION', '2', 'HEADER');
  out.push('9', '$ACADVER', '1', 'AC1009');
  out.push('0', 'ENDSEC');

  out.push('0', 'SECTION', '2', 'TABLES');
  out.push('0', 'TABLE', '2', 'LAYER', '70', String(LAYERS.length));
  for (const l of LAYERS) {
    out.push('0', 'LAYER', '2', l.name, '70', '0', '62', String(l.color), '6', 'CONTINUOUS');
  }
  out.push('0', 'ENDTAB');
  out.push('0', 'ENDSEC');

  out.push('0', 'SECTION', '2', 'ENTITIES');
  for (const ln of lines) {
    out.push(
      '0', 'LINE',
      '8', ln.layer,
      '10', ln.x1.toFixed(4),
      '20', ln.y1.toFixed(4),
      '30', (ln.z1 ?? 0).toFixed(4),
      '11', ln.x2.toFixed(4),
      '21', ln.y2.toFixed(4),
      '31', (ln.z2 ?? 0).toFixed(4)
    );
  }
  for (const tx of texts) {
    out.push(
      '0', 'TEXT',
      '8', tx.layer,
      '10', tx.x.toFixed(4),
      '20', tx.y.toFixed(4),
      '30', '0.0',
      '40', tx.height.toFixed(3),
      '1', tx.text
    );
  }
  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\n');
}

export function generateDxfContent(inputs: ProjectInputs, res: EstimationResult): string {
  const lines: DxfLine[] = [];
  const texts: DxfText[] = [];

  const W = inputs.width;
  const totalW = res.effectiveTotalWidthM;
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const bayLen = L / bays;
  const H = res.totalBuildingHeightM;
  const ridgeH = res.ridgeHeightM;
  const ft = inputs.frameType;
  const isMono = isMonoSlopeFrame(ft);
  const isCurve = isCurveRoofFrame(ft);
  const isMultiGable = ft === 'multi_gable';
  const isLeanTo = ft === 'lean_to';
  const gableCount = isMultiGable ? Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2))) : 1;

  // --- 1. ROOF FRAMING PLAN ---
  texts.push({
    layer: 'TEXT',
    x: 0,
    y: totalW + 4,
    height: 1.2,
    text: `${inputs.companyName} | ${inputs.projectCode} - ROOF FRAMING PLAN (${totalW}m x ${L}m)`,
  });

  for (let i = 0; i <= bays; i++) {
    const x = i * bayLen;
    lines.push({ layer: 'GRID', x1: x, y1: -2, x2: x, y2: totalW + 2 });
    lines.push({ layer: 'RAFTERS', x1: x, y1: 0, x2: x, y2: totalW });
    texts.push({ layer: 'TEXT', x: x - 0.3, y: -3.2, height: 0.7, text: String(i + 1) });
  }

  lines.push({ layer: 'RAFTERS', x1: 0, y1: 0, x2: L, y2: 0 });
  lines.push({ layer: 'RAFTERS', x1: 0, y1: totalW, x2: L, y2: totalW });
  if (!isMono) {
    lines.push({ layer: 'GRID', x1: 0, y1: W / 2, x2: L, y2: W / 2 });
  }

  const purlinCount = Math.max(4, Math.ceil(totalW / Math.max(0.8, inputs.purlinSpacingM)));
  for (let p = 1; p < purlinCount; p++) {
    const y = (p / purlinCount) * totalW;
    lines.push({ layer: 'PURLINS', x1: 0, y1: y, x2: L, y2: y });
  }

  // Sag Rods on Plan
  if (inputs.includeSagRods ?? true) {
    const sagRows = inputs.sagRodRowsPerBay ?? 2;
    for (let b = 0; b < bays; b++) {
      for (let r = 1; r <= sagRows; r++) {
        const sx = (b + r / (sagRows + 1)) * bayLen;
        lines.push({ layer: 'SAG_RODS', x1: sx, y1: 0, x2: sx, y2: totalW });
      }
    }
  }

  // Turbo Fans on Plan
  if (inputs.turboVentCount > 0) {
    const tvCount = Math.min(24, inputs.turboVentCount);
    const bStart = Math.max(1, Math.min(bays, inputs.turboVentStartBay ?? 1));
    const bEnd = Math.max(bStart, Math.min(bays, inputs.turboVentEndBay ?? bays));
    const xMin = (bStart - 1) * bayLen;
    const xMax = bEnd * bayLen;
    for (let v = 0; v < tvCount; v++) {
      const tx = xMin + ((v + 0.5) / tvCount) * Math.max(1, xMax - xMin);
      const ty = W / 2;
      lines.push({ layer: 'TURBO_FANS', x1: tx - 0.35, y1: ty - 0.35, x2: tx + 0.35, y2: ty + 0.35 });
      lines.push({ layer: 'TURBO_FANS', x1: tx - 0.35, y1: ty + 0.35, x2: tx + 0.35, y2: ty - 0.35 });
    }
  }

  // Roof Monitor Footprint
  if (res.roofMonitor.enabled) {
    const mw = res.roofMonitor.widthM;
    const ml = res.roofMonitor.lengthM;
    const mx1 = (L - ml) / 2;
    const mx2 = mx1 + ml;
    const my1 = W / 2 - mw / 2;
    const my2 = W / 2 + mw / 2;
    lines.push({ layer: 'MONITOR', x1: mx1, y1: my1, x2: mx2, y2: my1 });
    lines.push({ layer: 'MONITOR', x1: mx1, y1: my2, x2: mx2, y2: my2 });
    lines.push({ layer: 'MONITOR', x1: mx1, y1: my1, x2: mx1, y2: my2 });
    lines.push({ layer: 'MONITOR', x1: mx2, y1: my1, x2: mx2, y2: my2 });
    texts.push({ layer: 'MONITOR', x: mx1 + 1, y: W / 2, height: 0.6, text: `MONITOR ${mw}x${res.roofMonitor.heightM}m` });
  }

  // User-configured X-Bracing on Plan
  const braceSegs = Math.max(2, Math.round(W / 6));
  for (const br of res.resolvedBracings) {
    const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
    const x1 = bi * bayLen;
    const x2 = (bi + 1) * bayLen;
    if (br.location === 'roof_and_walls' || br.location === 'roof_only') {
      for (let s = 0; s < braceSegs; s++) {
        const y1 = (s / braceSegs) * W;
        const y2 = ((s + 1) / braceSegs) * W;
        lines.push({ layer: 'BRACING', x1, y1, x2, y2 });
        lines.push({ layer: 'BRACING', x1, y1: y2, x2, y2: y1 });
      }
    }
  }

  // Shutters & Canopies in Roof Plan
  for (const sh of inputs.shutters) {
    if (sh.wall === 'left' || sh.wall === 'right') {
      const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
      const cx = (bayIdx + 0.5) * bayLen;
      const sy = sh.wall === 'left' ? 0 : totalW;
      lines.push({ layer: 'SHUTTERS', x1: cx - sh.widthM / 2, y1: sy - 0.4, x2: cx + sh.widthM / 2, y2: sy - 0.4 });
      lines.push({ layer: 'SHUTTERS', x1: cx - sh.widthM / 2, y1: sy + 0.4, x2: cx + sh.widthM / 2, y2: sy + 0.4 });
      if (sh.hasCanopy) {
        const proj = sh.canopyProjectionM ?? 1.2;
        const cy = sh.wall === 'left' ? sy - proj : sy + proj;
        lines.push({ layer: 'SHUTTERS', x1: cx - sh.widthM / 2 - 0.3, y1: cy, x2: cx + sh.widthM / 2 + 0.3, y2: cy });
      }
      texts.push({ layer: 'SHUTTERS', x: cx - 1, y: sy + (sh.wall === 'left' ? -1.8 : 1.2), height: 0.55, text: sh.label });
    } else {
      const sx = sh.wall === 'front' ? 0 : L;
      const cy = (Math.min(3, Math.max(1, sh.bayIndex)) / 4) * W;
      lines.push({ layer: 'SHUTTERS', x1: sx - 0.4, y1: cy - sh.widthM / 2, x2: sx - 0.4, y2: cy + sh.widthM / 2 });
      lines.push({ layer: 'SHUTTERS', x1: sx + 0.4, y1: cy - sh.widthM / 2, x2: sx + 0.4, y2: cy + sh.widthM / 2 });
      texts.push({ layer: 'SHUTTERS', x: sx + (sh.wall === 'front' ? -2.2 : 0.8), y: cy, height: 0.55, text: sh.label });
    }
  }

  // --- 2. TYPICAL CROSS SECTION ---
  const csY = -(ridgeH + 14);
  texts.push({ layer: 'TEXT', x: 0, y: csY + ridgeH + 2.5, height: 1.2, text: `TYPICAL CROSS SECTION (EAVE ${H}m / RIDGE ${ridgeH}m)` });
  lines.push({ layer: 'GRID', x1: -2, y1: csY, x2: totalW + 2, y2: csY });
  lines.push({ layer: 'COLUMNS', x1: 0, y1: csY, x2: 0, y2: csY + H });
  lines.push({ layer: 'COLUMNS', x1: W, y1: csY, x2: W, y2: csY + (isMono ? ridgeH : H) });

  for (let ic = 1; ic <= res.interiorColumnLines; ic++) {
    const ix = (ic / (res.interiorColumnLines + 1)) * W;
    const ih = isMono ? H + (ridgeH - H) * (ix / W) : H + (ridgeH - H) * (1 - Math.abs(ix - W / 2) / (W / 2));
    lines.push({ layer: 'COLUMNS', x1: ix, y1: csY, x2: ix, y2: csY + ih });
  }

  if (isCurve) {
    const segs = 12;
    for (let s = 0; s < segs; s++) {
      const x1 = (s / segs) * W;
      const x2 = ((s + 1) / segs) * W;
      const u1 = (x1 - W / 2) / (W / 2);
      const u2 = (x2 - W / 2) / (W / 2);
      lines.push({
        layer: 'RAFTERS',
        x1,
        y1: csY + H + (ridgeH - H) * (1 - u1 * u1),
        x2,
        y2: csY + H + (ridgeH - H) * (1 - u2 * u2),
      });
    }
  } else if (isMultiGable) {
    const subW = W / gableCount;
    for (let g = 0; g < gableCount; g++) {
      const gx = g * subW;
      lines.push({ layer: 'RAFTERS', x1: gx, y1: csY + H, x2: gx + subW / 2, y2: csY + ridgeH });
      lines.push({ layer: 'RAFTERS', x1: gx + subW / 2, y1: csY + ridgeH, x2: gx + subW, y2: csY + H });
    }
  } else if (isMono) {
    lines.push({ layer: 'RAFTERS', x1: 0, y1: csY + H, x2: W, y2: csY + ridgeH });
  } else {
    lines.push({ layer: 'RAFTERS', x1: 0, y1: csY + H, x2: W / 2, y2: csY + ridgeH });
    lines.push({ layer: 'RAFTERS', x1: W / 2, y1: csY + ridgeH, x2: W, y2: csY + H });
    // Connection Plates & Splice Marks on Cross Section
    lines.push({ layer: 'CONNECTION_PLATES', x1: 0.15, y1: csY + H - 0.8, x2: 0.15, y2: csY + H + 0.1 });
    lines.push({ layer: 'CONNECTION_PLATES', x1: W - 0.15, y1: csY + H - 0.8, x2: W - 0.15, y2: csY + H + 0.1 });
    const parts = res.rafterChain.partsPerSide;
    for (let p = 1; p < parts; p++) {
      const sx1 = (p / parts) * (W / 2);
      const sy1 = csY + H + (p / parts) * (ridgeH - H);
      lines.push({ layer: 'CONNECTION_PLATES', x1: sx1, y1: sy1 - 0.6, x2: sx1, y2: sy1 + 0.1 });
      lines.push({ layer: 'CONNECTION_PLATES', x1: W - sx1, y1: sy1 - 0.6, x2: W - sx1, y2: sy1 + 0.1 });
    }
    if (res.rafterChain.includeCenterRafter) {
      const crH = res.rafterChain.centerRafterSpanM / 2;
      const crY = csY + ridgeH - (crH / (W / 2)) * (ridgeH - H);
      lines.push({ layer: 'CONNECTION_PLATES', x1: W / 2 - crH, y1: crY - 0.55, x2: W / 2 - crH, y2: crY + 0.1 });
      lines.push({ layer: 'CONNECTION_PLATES', x1: W / 2 + crH, y1: crY - 0.55, x2: W / 2 + crH, y2: crY + 0.1 });
    }
  }

  if (isLeanTo) {
    const ltEaveH = inputs.leanToEaveHeightM || 4.2;
    const ltTopH = Math.min(H - 0.1, ltEaveH + (inputs.leanToWidthM || 8) / Math.max(4, inputs.leanToSlopeRatio || 10));
    lines.push({ layer: 'COLUMNS', x1: totalW, y1: csY, x2: totalW, y2: csY + ltEaveH });
    lines.push({ layer: 'RAFTERS', x1: W, y1: csY + ltTopH, x2: totalW, y2: csY + ltEaveH });
  }

  if (res.roofMonitor.enabled) {
    const mw = res.roofMonitor.widthM;
    const mh = res.roofMonitor.heightM;
    const mx1 = W / 2 - mw / 2;
    const mx2 = W / 2 + mw / 2;
    lines.push({ layer: 'MONITOR', x1: mx1, y1: csY + ridgeH, x2: mx1, y2: csY + ridgeH + mh });
    lines.push({ layer: 'MONITOR', x1: mx2, y1: csY + ridgeH, x2: mx2, y2: csY + ridgeH + mh });
    lines.push({ layer: 'MONITOR', x1: mx1, y1: csY + ridgeH + mh, x2: W / 2, y2: csY + ridgeH + mh + mw * 0.12 });
    lines.push({ layer: 'MONITOR', x1: W / 2, y1: csY + ridgeH + mh + mw * 0.12, x2: mx2, y2: csY + ridgeH + mh });
  }

  // --- 3. SIDE WALL ELEVATION ---
  const swX = totalW + 12;
  texts.push({ layer: 'TEXT', x: swX, y: csY + ridgeH + 2.5, height: 1.2, text: `SIDE WALL FRAMING ELEVATION (${L}m)` });
  lines.push({ layer: 'GRID', x1: swX - 2, y1: csY, x2: swX + L + 2, y2: csY });
  for (let i = 0; i <= bays; i++) {
    const x = swX + i * bayLen;
    lines.push({ layer: 'COLUMNS', x1: x, y1: csY, x2: x, y2: csY + H });
  }
  lines.push({ layer: 'RAFTERS', x1: swX, y1: csY + H, x2: swX + L, y2: csY + H });
  for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
    const gy = csY + (g / (inputs.girtLinesPerWall + 1)) * H;
    lines.push({ layer: 'GIRTS', x1: swX, y1: gy, x2: swX + L, y2: gy });
  }
  for (const br of res.resolvedBracings) {
    if (br.location === 'roof_only') continue;
    const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
    const x1 = swX + bi * bayLen;
    const x2 = swX + (bi + 1) * bayLen;
    lines.push({ layer: 'BRACING', x1, y1: csY, x2, y2: csY + H });
    lines.push({ layer: 'BRACING', x1, y1: csY + H, x2, y2: csY });
  }

  return buildDxfString(lines, texts);
}

export function downloadDxfFile(inputs: ProjectInputs, res: EstimationResult): void {
  const dxf = generateDxfContent(inputs, res);
  const blob = new Blob([dxf], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${inputs.projectCode || 'NextGen-Prefab'}_GAD_Drawing.dxf`;
  a.click();
  URL.revokeObjectURL(url);
}
