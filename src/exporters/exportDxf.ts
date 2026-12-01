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
  { name: 'GUTTERS', color: 4 },
  { name: 'DADO_WALL', color: 32 },
  { name: 'FOOTINGS', color: 9 },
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
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const bayLen = L / bays;
  const H = res.totalBuildingHeightM;
  const ridgeH = res.ridgeHeightM;
  const isMono = inputs.frameType === 'mono_slope';

  // --- 1. ROOF FRAMING PLAN ---
  texts.push({ layer: 'TEXT', x: 0, y: W + 4, height: 1.2, text: `${inputs.companyName} | ${inputs.projectCode} - ROOF FRAMING PLAN (${W}m x ${L}m)` });

  for (let i = 0; i <= bays; i++) {
    const x = i * bayLen;
    lines.push({ layer: 'GRID', x1: x, y1: -2, x2: x, y2: W + 2 });
    lines.push({ layer: 'RAFTERS', x1: x, y1: 0, x2: x, y2: W });
    texts.push({ layer: 'TEXT', x: x - 0.3, y: -3.2, height: 0.7, text: String(i + 1) });
  }

  lines.push({ layer: 'RAFTERS', x1: 0, y1: 0, x2: L, y2: 0 });
  lines.push({ layer: 'RAFTERS', x1: 0, y1: W, x2: L, y2: W });
  if (!isMono) {
    lines.push({ layer: 'GRID', x1: 0, y1: W / 2, x2: L, y2: W / 2 });
  }

  const purlinCount = Math.max(4, Math.ceil(W / Math.max(0.8, inputs.purlinSpacingM)));
  for (let p = 1; p < purlinCount; p++) {
    const y = (p / purlinCount) * W;
    lines.push({ layer: 'PURLINS', x1: 0, y1: y, x2: L, y2: y });
  }

  const bracedBays = Math.min(bays, Math.max(1, inputs.bracedBayPairs));
  const braceSegs = Math.max(2, Math.round(W / 6));
  const bracedIndices = new Set<number>([0]);
  if (bracedBays >= 2 && bays >= 2) bracedIndices.add(bays - 1);

  for (const bi of bracedIndices) {
    const x1 = bi * bayLen;
    const x2 = (bi + 1) * bayLen;
    for (let s = 0; s < braceSegs; s++) {
      const y1 = (s / braceSegs) * W;
      const y2 = ((s + 1) / braceSegs) * W;
      lines.push({ layer: 'BRACING', x1, y1, x2, y2 });
      lines.push({ layer: 'BRACING', x1, y1: y2, x2, y2: y1 });
    }
  }

  // Mark shutters in Roof Plan
  for (const sh of inputs.shutters) {
    if (sh.wall === 'left' || sh.wall === 'right') {
      const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
      const cx = (bayIdx + 0.5) * bayLen;
      const sy = sh.wall === 'left' ? 0 : W;
      lines.push({ layer: 'SHUTTERS', x1: cx - sh.widthM / 2, y1: sy - 0.4, x2: cx + sh.widthM / 2, y2: sy - 0.4 });
      lines.push({ layer: 'SHUTTERS', x1: cx - sh.widthM / 2, y1: sy + 0.4, x2: cx + sh.widthM / 2, y2: sy + 0.4 });
      texts.push({ layer: 'SHUTTERS', x: cx - 1, y: sy + (sh.wall === 'left' ? -1.4 : 1.0), height: 0.55, text: sh.label });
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
  lines.push({ layer: 'GRID', x1: -2, y1: csY, x2: W + 2, y2: csY });
  lines.push({ layer: 'COLUMNS', x1: 0, y1: csY, x2: 0, y2: csY + H });
  lines.push({ layer: 'COLUMNS', x1: W, y1: csY, x2: W, y2: csY + (isMono ? ridgeH : H) });
  for (let ic = 1; ic <= res.interiorColumnLines; ic++) {
    const ix = (ic / (res.interiorColumnLines + 1)) * W;
    const ih = isMono ? H + (ridgeH - H) * (ix / W) : H + (ridgeH - H) * (1 - Math.abs(ix - W / 2) / (W / 2));
    lines.push({ layer: 'COLUMNS', x1: ix, y1: csY, x2: ix, y2: csY + ih });
  }
  if (isMono) {
    lines.push({ layer: 'RAFTERS', x1: 0, y1: csY + H, x2: W, y2: csY + ridgeH });
  } else {
    lines.push({ layer: 'RAFTERS', x1: 0, y1: csY + H, x2: W / 2, y2: csY + ridgeH });
    lines.push({ layer: 'RAFTERS', x1: W / 2, y1: csY + ridgeH, x2: W, y2: csY + H });
  }

  if (inputs.buildingType === 'multistorey') {
    for (let fl = 1; fl < inputs.floorCount; fl++) {
      const fy = csY + fl * inputs.eaveHeight;
      lines.push({ layer: 'DECKING', x1: 0, y1: fy, x2: W, y2: fy });
    }
  } else if (inputs.includeDecking) {
    const fy = csY + Math.min(H * 0.55, 3.6);
    lines.push({ layer: 'DECKING', x1: 0, y1: fy, x2: Math.min(W, inputs.deckingWidth), y2: fy });
  }

  // --- 3. SIDE WALL ELEVATION ---
  const swX = W + 12;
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
  for (const bi of bracedIndices) {
    const x1 = swX + bi * bayLen;
    const x2 = swX + (bi + 1) * bayLen;
    lines.push({ layer: 'BRACING', x1, y1: csY, x2, y2: csY + H });
    lines.push({ layer: 'BRACING', x1, y1: csY + H, x2, y2: csY });
  }
  for (const sh of inputs.shutters.filter((s) => s.wall === 'left' || s.wall === 'right')) {
    const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
    const cx = swX + (bayIdx + 0.5) * bayLen;
    const sx1 = cx - sh.widthM / 2;
    const sx2 = cx + sh.widthM / 2;
    lines.push({ layer: 'SHUTTERS', x1: sx1, y1: csY, x2: sx1, y2: csY + sh.heightM });
    lines.push({ layer: 'SHUTTERS', x1: sx1, y1: csY + sh.heightM, x2: sx2, y2: csY + sh.heightM });
    lines.push({ layer: 'SHUTTERS', x1: sx2, y1: csY + sh.heightM, x2: sx2, y2: csY });
    texts.push({ layer: 'SHUTTERS', x: cx - 1, y: csY + sh.heightM / 2, height: 0.6, text: `${sh.label} (${sh.widthM}x${sh.heightM})` });
  }

  // --- 4. TRUE 3D WIREFRAME ---
  const isoX = L + 20;
  for (let i = 0; i <= bays; i++) {
    const x = isoX + i * bayLen;
    lines.push({ layer: 'COLUMNS', x1: x, y1: 0, z1: 0, x2: x, y2: 0, z2: H });
    lines.push({ layer: 'COLUMNS', x1: x, y1: W, z1: 0, x2: x, y2: W, z2: isMono ? ridgeH : H });
    if (isMono) {
      lines.push({ layer: 'RAFTERS', x1: x, y1: 0, z1: H, x2: x, y2: W, z2: ridgeH });
    } else {
      lines.push({ layer: 'RAFTERS', x1: x, y1: 0, z1: H, x2: x, y2: W / 2, z2: ridgeH });
      lines.push({ layer: 'RAFTERS', x1: x, y1: W / 2, z1: ridgeH, x2: x, y2: W, z2: H });
    }
  }
  lines.push({ layer: 'RAFTERS', x1: isoX, y1: 0, z1: H, x2: isoX + L, y2: 0, z2: H });
  lines.push({ layer: 'RAFTERS', x1: isoX, y1: W, z1: isMono ? ridgeH : H, x2: isoX + L, y2: W, z2: isMono ? ridgeH : H });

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
