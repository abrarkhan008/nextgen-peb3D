import type { EstimationResult, ProjectInputs } from '../../types/peb';
import {
  CAD_FONT,
  CAD_MONO,
  cadBoltHole,
  cadDimH,
  cadDimV,
  cadGridBubble,
  cadLeader,
  cadLevelDatum,
  cadOvalTag,
  cadSpecBox,
  cadUnderlinedTitle,
  esc,
  getColumnGridLinesM,
  type CadPalette,
} from './cadPrimitives';

export function renderBasePlateSheet(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  boxW: number,
  boxH: number
): string {
  const els: string[] = [];
  const leftW = Math.round(boxW * 0.42);
  const rightX = ox + leftW + 8;
  const rightW = boxW - leftW - 8;

  // =========================================================================
  // 1. LEFT PANEL: FULL BASE PLATE & ANCHOR BOLT LAYOUT PLAN
  // =========================================================================
  els.push(
    `<rect x="${ox}" y="${oy}" width="${leftW}" height="${boxH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`
  );
  els.push(renderBasePlatePlanPanel(inputs, res, pal, ox, oy, leftW, boxH));

  // =========================================================================
  // 2. RIGHT-TOP PANEL: DETAILS OF ANCHOR BOLT + SCHEDULE TABLE
  // =========================================================================
  const topH = Math.round(boxH * 0.29);
  const midH = Math.round(boxH * 0.52);
  const botH = boxH - topH - midH - 12;
  const midY = oy + topH + 6;
  const botY = midY + midH + 6;

  els.push(renderAnchorBoltTopPanel(inputs, res, pal, rightX, oy, rightW, topH));

  // =========================================================================
  // 3. RIGHT-MIDDLE PANEL: 2x2 ENLARGED BASE PLATE CONNECTION DETAILS (A, B, C, D)
  // =========================================================================
  els.push(renderBasePlateDetailGrid(inputs, res, pal, rightX, midY, rightW, midH));

  // =========================================================================
  // 4. RIGHT-BOTTOM PANEL: 4 STIFFENER FABRICATION DETAILS (ST-1..ST-4)
  // =========================================================================
  els.push(renderStiffenerDetailsRow(inputs, pal, rightX, botY, rightW, botH));

  return els.join('\n');
}

function renderBasePlatePlanPanel(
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
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const colLines = getColumnGridLinesM(inputs, res);

  // Reserve margins for 3-tier left & bottom dimension chains + grid bubbles + title
  const padLeft = 96;
  const padRight = 32;
  const padTop = 36;
  const padBot = 112;
  const availW = w - padLeft - padRight;
  const availH = h - padTop - padBot;

  // Map Building Width (A..G) horizontally and Length (1..N) vertically, matching reference PDF 1
  const scaleX = availW / W;
  const scaleY = availH / L;
  // Use proportional scale when aspect isn't overly skewed, otherwise gentle fit so plan stays legible
  const scale = Math.min(scaleX, scaleY);
  const drawW = Math.max(availW * 0.58, W * scale);
  const drawH = Math.max(availH * 0.55, L * scale);
  const sx = ox + padLeft + (availW - drawW) / 2;
  const sy = oy + padTop + (availH - drawH) / 2;

  const wallOffsetPx = 5.5;
  const wallThkMm = inputs.dadoWallThkMm || 230;
  const hasWall = inputs.includeDadoWall;
  const wallOutMm = hasWall ? Math.round(wallThkMm * 2) : 450;

  // Outer Wall Perimeter (230mm Brick Wall / Building Wall Line)
  els.push(
    `<rect x="${sx - wallOffsetPx}" y="${sy - wallOffsetPx}" width="${drawW + wallOffsetPx * 2}" height="${drawH + wallOffsetPx * 2}" fill="none" stroke="${pal.dado}" stroke-width="1"/>`
  );
  if (hasWall) {
    // Wall inner face showing masonry thickness strip
    els.push(
      `<rect x="${sx - wallOffsetPx}" y="${sy - wallOffsetPx}" width="3.5" height="${drawH + wallOffsetPx * 2}" fill="url(#hatchBrick)" stroke="${pal.dado}" stroke-width="0.6"/>`
    );
    els.push(
      `<rect x="${sx + drawW + wallOffsetPx - 3.5}" y="${sy - wallOffsetPx}" width="3.5" height="${drawH + wallOffsetPx * 2}" fill="url(#hatchBrick)" stroke="${pal.dado}" stroke-width="0.6"/>`
    );
    // Callouts along left & right walls like reference PDF
    els.push(
      `<text x="${sx - wallOffsetPx - 5}" y="${sy + drawH * 0.16}" text-anchor="middle" fill="${pal.muted}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${sx - wallOffsetPx - 5} ${sy + drawH * 0.16})">${wallThkMm}mm BRICK WALL</text>`
    );
    els.push(
      `<text x="${sx + drawW + wallOffsetPx + 8}" y="${sy + drawH * 0.84}" text-anchor="middle" fill="${pal.muted}" font-size="6.4" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${sx + drawW + wallOffsetPx + 8} ${sy + drawH * 0.84})">${wallThkMm}mm BRICK WALL</text>`
    );
  }

  // Horizontal Grid Lines (1..bays+1 from bottom to top, matching reference PDF 1!)
  const maxGridTicks = bays + 1;
  for (let i = 0; i <= bays; i++) {
    const gy = sy + drawH - (i / bays) * drawH;
    els.push(
      `<line x1="${sx - 20}" y1="${gy}" x2="${sx + drawW + 12}" y2="${gy}" stroke="${pal.grid}" stroke-width="0.7" stroke-dasharray="9 3 2 3"/>`
    );
    if (bays <= 18 || i % 2 === 0 || i === bays) {
      els.push(cadGridBubble(sx - 68, gy, String(i + 1), pal, 8.2));
    }
    // Bay spacing chain dimensions along left (between Grid i and i+1)
    if (i < bays && (bays <= 16 || i % 2 === 0)) {
      const nextGy = sy + drawH - ((i + 1) / bays) * drawH;
      const bayMm = Math.round(res.baySpacingM * 1000);
      els.push(
        cadDimV(sx - 22, nextGy, gy, `${bayMm}`, pal, { side: 'left', fontSize: 6.8 })
      );
    }
  }
  // Wall offset dim at bottom & top of vertical axis
  els.push(cadDimV(sx - 22, sy + drawH, sy + drawH + wallOffsetPx, `${wallOutMm}`, pal, { side: 'left', fontSize: 6 }));
  els.push(cadDimV(sx - 22, sy - wallOffsetPx, sy, `${wallOutMm}`, pal, { side: 'left', fontSize: 6 }));

  // Vertical Grid Lines (A, B, C...)
  for (let c = 0; c < colLines.length; c++) {
    const cl = colLines[c];
    const gx = sx + (cl.x / W) * drawW;
    els.push(
      `<line x1="${gx}" y1="${sy - 12}" x2="${gx}" y2="${sy + drawH + 18}" stroke="${pal.grid}" stroke-width="0.7" stroke-dasharray="9 3 2 3"/>`
    );
    els.push(cadGridBubble(gx, sy + drawH + 68, cl.label, pal, 8.2));

    if (c < colLines.length - 1) {
      const nextGx = sx + (colLines[c + 1].x / W) * drawW;
      const segMm = Math.round((colLines[c + 1].x - cl.x) * 1000);
      els.push(
        cadDimH(gx, nextGx, sy + drawH + 22, `${segMm}`, pal, { fontSize: 6.8 })
      );
    }
  }
  els.push(cadDimH(sx - wallOffsetPx, sx, sy + drawH + 22, `${wallOutMm}`, pal, { fontSize: 6 }));
  els.push(cadDimH(sx + drawW, sx + drawW + wallOffsetPx, sy + drawH + 22, `${wallOutMm}`, pal, { fontSize: 6 }));

  // Tier 2 & Tier 3 Overall Dimensions (Left + Bottom)
  const totalColsMm = Math.round(W * 1000);
  const totalWallWidthMm = totalColsMm + wallOutMm * 2;
  const totalLenMm = Math.round(L * 1000);
  const totalWallLenMm = totalLenMm + wallOutMm * 2;

  els.push(
    cadDimV(sx - 38, sy, sy + drawH, `${totalLenMm} c/c of steel column`, pal, { side: 'left', fontSize: 7.1 })
  );
  els.push(
    cadDimV(sx - 52, sy - wallOffsetPx, sy + drawH + wallOffsetPx, `${totalWallLenMm} o/o of wall line`, pal, { side: 'left', fontSize: 7.1 })
  );

  els.push(
    cadDimH(sx, sx + drawW, sy + drawH + 37, `${totalColsMm} c/c of steel column`, pal, { fontSize: 7.1 })
  );
  els.push(
    cadDimH(sx - wallOffsetPx, sx + drawW + wallOffsetPx, sy + drawH + 51, `${totalWallWidthMm} o/o of wall line`, pal, { fontSize: 7.1 })
  );

  // Draw Base Plates + I-Beam Column Footprints + DET.-A/B/C/D Box Callouts at Grid Intersections
  const labelStep = maxGridTicks > 14 ? 2 : 1;
  for (let i = 0; i <= bays; i++) {
    const cy = sy + drawH - (i / bays) * drawH;
    const isGable = i === 0 || i === bays;

    for (let c = 0; c < colLines.length; c++) {
      const cx = sx + (colLines[c].x / W) * drawW;
      const isOuter = c === 0 || c === colLines.length - 1;
      const det = isGable ? (isOuter ? 'DET.-A' : 'DET.-D') : isOuter ? 'DET.-B' : 'DET.-C';

      // Base Plate Rectangle + I-Column Cross-Section Symbol
      els.push(
        `<rect x="${(cx - 5).toFixed(1)}" y="${(cy - 3.6).toFixed(1)}" width="10" height="7.2" fill="${pal.colFill}" fill-opacity="0.4" stroke="${pal.col}" stroke-width="0.9"/>`
      );
      els.push(`<line x1="${(cx - 3.5).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + 3.5).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${pal.heavy}" stroke-width="1.2"/>`);
      els.push(`<line x1="${(cx - 3.5).toFixed(1)}" y1="${(cy - 2).toFixed(1)}" x2="${(cx - 3.5).toFixed(1)}" y2="${(cy + 2).toFixed(1)}" stroke="${pal.heavy}" stroke-width="1.1"/>`);
      els.push(`<line x1="${(cx + 3.5).toFixed(1)}" y1="${(cy - 2).toFixed(1)}" x2="${(cx + 3.5).toFixed(1)}" y2="${(cy + 2).toFixed(1)}" stroke="${pal.heavy}" stroke-width="1.1"/>`);

      // Boxed Tag Callouts (like DET.-A, DET.-B, DET.-C, DET.-D in PDF 1)
      const showLabel = i % labelStep === 0 || isGable;
      if (showLabel) {
        const tagRight = c === 0 || (c < colLines.length - 1 && c % 2 === 1);
        const tagX = tagRight ? cx + 9 : cx - 35;
        const tagY = isGable && i === 0 ? cy - 13 : isGable && i === bays ? cy + 4 : cy - 5;
        // Connector tick
        const tickX = tagRight ? cx + 5 : cx - 5;
        const tickEndX = tagRight ? tagX : tagX + 26;
        els.push(`<line x1="${tickX.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${tickEndX.toFixed(1)}" y2="${(tagY + 4.5).toFixed(1)}" stroke="${pal.ink}" stroke-width="0.6"/>`);
        els.push(
          `<rect x="${tagX.toFixed(1)}" y="${tagY.toFixed(1)}" width="26" height="9" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.65"/>`
        );
        els.push(
          `<text x="${(tagX + 13).toFixed(1)}" y="${(tagY + 6.8).toFixed(1)}" text-anchor="middle" fill="${pal.ink}" font-size="5.8" font-weight="700" font-family="${CAD_FONT}">${det}</text>`
        );
      }
    }

    // Wind Column Base Plates & Footings along BOTH Gable Ends (Grid 1 & Grid N+1) across all spans!
    if (isGable && res.windColumnSummary.enabled && res.windColumnSummary.perGableCount > 0) {
      const wcCount = res.windColumnSummary.perGableCount;
      for (let wIdx = 1; wIdx <= wcCount; wIdx++) {
        const wxM = (wIdx / (wcCount + 1)) * inputs.width;
        const wcx = sx + (wxM / W) * drawW;
        if (inputs.includeFoundations && (inputs.includeWindColFootings ?? true)) {
          els.push(`<rect x="${(wcx - 7).toFixed(1)}" y="${(cy - 6).toFixed(1)}" width="14" height="12" fill="none" stroke="${pal.footing}" stroke-width="0.7" stroke-dasharray="2.5 1.5"/>`);
        }
        els.push(`<rect x="${(wcx - 4).toFixed(1)}" y="${(cy - 3).toFixed(1)}" width="8" height="6" fill="${pal.accent}" fill-opacity="0.35" stroke="${pal.accent}" stroke-width="0.9"/>`);
        const wcTagY = i === 0 ? cy + 8 : cy - 16;
        els.push(`<text x="${wcx.toFixed(1)}" y="${wcTagY.toFixed(1)}" text-anchor="middle" fill="${pal.accent}" font-size="5.3" font-weight="800" font-family="${CAD_FONT}">WC-${wIdx} (${res.windColumnSummary.boltsPerCol}-M${res.windColumnSummary.boltDiaMm})</text>`);
      }
    }
  }

  // Underlined Drawing Sub-title
  els.push(cadUnderlinedTitle(ox + w / 2, oy + h - 14, 'BASE PLATE & ANCHOR BOLT LAYOUT', pal, 10));

  return els.join('\n');
}

function renderAnchorBoltTopPanel(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const els: string[] = [];
  const leftW = Math.round(w * 0.37);
  const tableX = ox + leftW + 8;
  const tableW = w - leftW - 8;

  // --- LEFT: DETAILS OF ANCHOR BOLT SECTION ---
  els.push(
    `<rect x="${ox}" y="${oy}" width="${leftW}" height="${h}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`
  );
  const cx = ox + leftW * 0.43;
  const pedTopY = oy + 116;
  const pedW = 112;
  const pedH = 128;
  const groutH = 14;
  const bpH = 10;
  const bpW = 94;

  // Concrete Pedestal
  els.push(
    `<rect x="${cx - pedW / 2}" y="${pedTopY}" width="${pedW}" height="${pedH}" fill="url(#hatchConcrete)" stroke="${pal.ink}" stroke-width="1.2"/>`
  );
  // NGL / FFL Floor Slab Lines extending right
  els.push(`<line x1="${cx - pedW / 2 - 22}" y1="${pedTopY - groutH}" x2="${cx - pedW / 2}" y2="${pedTopY - groutH}" stroke="${pal.ink}" stroke-width="0.8"/>`);
  els.push(`<line x1="${cx + pedW / 2}" y1="${pedTopY - groutH + 8}" x2="${cx + pedW / 2 + 46}" y2="${pedTopY - groutH + 8}" stroke="${pal.ink}" stroke-width="0.8"/>`);

  // Non-Shrinkable GP2 Grout
  els.push(
    `<rect x="${cx - bpW / 2}" y="${pedTopY - groutH}" width="${bpW}" height="${groutH}" fill="url(#hatchGrout)" stroke="${pal.ink}" stroke-width="0.9"/>`
  );
  // Base Plate
  const bpTopY = pedTopY - groutH - bpH;
  els.push(
    `<rect x="${cx - bpW / 2}" y="${bpTopY}" width="${bpW}" height="${bpH}" fill="${pal.colFill}" stroke="${pal.heavy}" stroke-width="1.4"/>`
  );
  // Column Shaft + Stiffener gussets
  const colW = 40;
  els.push(
    `<rect x="${cx - colW / 2}" y="${bpTopY - 46}" width="${colW}" height="46" fill="url(#hatchSteel)" stroke="${pal.heavy}" stroke-width="1.3"/>`
  );
  if (inputs.includeBaseStiffeners ?? true) {
    els.push(`<polygon points="${cx - bpW / 2 + 4},${bpTopY} ${cx - colW / 2},${bpTopY} ${cx - colW / 2},${bpTopY - 22}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.9"/>`);
    els.push(`<polygon points="${cx + bpW / 2 - 4},${bpTopY} ${cx + colW / 2},${bpTopY} ${cx + colW / 2},${bpTopY - 22}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.9"/>`);
  }

  // Two L-Hooked Anchor Bolts + Nuts + Washers + Lock Nuts
  for (const dir of [-1, 1]) {
    const bx = cx + dir * 32;
    const hookX = bx + dir * 13;
    const boltBotY = pedTopY + pedH - 22;
    const boltTopY = bpTopY - 30;
    els.push(
      `<polyline points="${bx},${boltTopY} ${bx},${boltBotY} ${hookX},${boltBotY}" fill="none" stroke="${pal.bracing}" stroke-width="2.4"/>`
    );
    // Double Nut + Washer + Lock Nut
    els.push(`<rect x="${bx - 5}" y="${bpTopY - 5}" width="10" height="4.5" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.9"/>`);
    els.push(`<rect x="${bx - 5}" y="${bpTopY - 10}" width="10" height="4.5" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.9"/>`);
    els.push(`<rect x="${bx - 6.5}" y="${bpTopY + bpH}" width="13" height="3" fill="${pal.ink}"/>`);
    els.push(`<rect x="${bx - 5}" y="${bpTopY + bpH + 3}" width="10" height="4" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.8"/>`);
  }

  // Callout Leaders & Dimensions
  els.push(cadLeader(cx - 8, bpTopY, cx - 28, bpTopY - 62, -26, ['BASE PLATE'], pal, { fontSize: 6.8 }));
  els.push(cadLeader(cx + 32, bpTopY - 24, cx + 48, bpTopY - 56, 20, ['ANCHOR BOLT'], pal, { fontSize: 6.8 }));
  els.push(cadLeader(cx + 12, pedTopY - 7, cx + 42, pedTopY + 34, 24, ['NON SHRINKABLE', 'GP2 GROUT'], pal, { fontSize: 6.4 }));
  els.push(cadDimV(cx - bpW / 2 - 14, bpTopY - 30, bpTopY, '150', pal, { side: 'left', fontSize: 6.8 }));
  els.push(
    `<text x="${cx - bpW / 2 - 24}" y="${bpTopY - 15}" text-anchor="middle" fill="${pal.muted}" font-size="5.8" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${cx - bpW / 2 - 24} ${bpTopY - 15})">PROJECTION</text>`
  );
  els.push(cadDimV(cx + bpW / 2 + 12, pedTopY - groutH, pedTopY, '50', pal, { side: 'right', fontSize: 6.8 }));

  // Elevation Datum Symbols
  els.push(cadLevelDatum(cx + pedW / 2 + 26, pedTopY - groutH, 'B.O.BP +0.50', 'FROM NGL', pal));
  els.push(cadLevelDatum(cx + pedW / 2 + 26, pedTopY + 12, 'F.F.L +0.45', 'FROM NGL', pal));

  els.push(cadUnderlinedTitle(ox + leftW / 2, oy + h - 14, 'DETAILS OF ANCHOR BOLT', pal, 9));

  // --- RIGHT: ANCHOR BOLT SCHEDULE TABLE + BOLT SCHEMATIC ---
  els.push(
    `<rect x="${tableX}" y="${oy}" width="${tableW}" height="${h}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`
  );

  const tbX = tableX + 12;
  const tbY = oy + 20;
  const tbW = tableW - 24;
  const tbH = h - 42;
  const colWidths = [84, 72, 54, 54, 58, 66, 66, tbW - 454];
  const colX: number[] = [tbX];
  for (let i = 0; i < colWidths.length; i++) {
    colX.push(colX[i] + colWidths[i]);
  }
  const headH = 44;
  const row1Y = tbY + headH;
  const rowH = (tbH - headH) / 2;

  // Table Grid
  els.push(`<rect x="${tbX}" y="${tbY}" width="${tbW}" height="${tbH}" fill="none" stroke="${pal.ink}" stroke-width="1.1"/>`);
  els.push(`<line x1="${colX[1]}" y1="${row1Y}" x2="${tbX + tbW}" y2="${row1Y}" stroke="${pal.ink}" stroke-width="1"/>`);
  els.push(`<line x1="${colX[1]}" y1="${row1Y + rowH}" x2="${tbX + tbW}" y2="${row1Y + rowH}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  for (let i = 1; i < colX.length - 1; i++) {
    const topStart = i === 1 ? tbY : tbY;
    els.push(`<line x1="${colX[i]}" y1="${topStart}" x2="${colX[i]}" y2="${tbY + tbH}" stroke="${pal.subBorder}" stroke-width="0.85"/>`);
  }

  // Column 0: Anchor Bolt Schematic Diagram (matching PDF 1!)
  const schCx = (colX[0] + colX[1]) / 2 + 8;
  const schTop = tbY + 26;
  const schBot = tbY + tbH - 36;
  els.push(`<polyline points="${schCx},${schTop} ${schCx},${schBot} ${schCx + 16},${schBot}" fill="none" stroke="${pal.ink}" stroke-width="2.2"/>`);
  // Threads & nut at top
  els.push(`<rect x="${schCx - 4}" y="${schTop + 8}" width="8" height="4" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="0.8"/>`);
  els.push(`<line x1="${schCx - 2}" y1="${schTop + 2}" x2="${schCx - 2}" y2="${schTop + 24}" stroke="${pal.ink}" stroke-width="0.6"/>`);
  els.push(cadDimV(schCx - 16, schTop, schBot, 'VERTICAL LENGTH L', pal, { side: 'left', fontSize: 5.5 }));
  els.push(cadDimV(schCx + 14, schTop, schTop + 34, 'B', pal, { side: 'right', fontSize: 5.8 }));
  els.push(cadDimH(schCx, schCx + 16, schBot + 11, 'A', pal, { fontSize: 5.8, textSide: 'below' }));
  els.push(
    `<text x="${(colX[0] + colX[1]) / 2}" y="${tbY + tbH - 7}" text-anchor="middle" fill="${pal.ink}" font-size="6" font-weight="800" font-family="${CAD_FONT}">ANCHOR BOLT DETAIL</text>`
  );

  // Headers (Columns 1..7)
  const headers = [
    ['ASSEMBLY', 'QUANTITY'],
    ['DIAMETER', 'D (mm)'],
    ['THREAD', 'B (mm)'],
    ['LEG LENGTH', 'A=4D (mm)'],
    ['VERTICAL', 'LENGTH L (mm)'],
    ['TOTAL LENGTH', 'A+L (mm)'],
    ['ACCESSORIES', ''],
  ];
  headers.forEach((hd, idx) => {
    const hx = (colX[idx + 1] + colX[idx + 2]) / 2;
    els.push(`<text x="${hx}" y="${tbY + 18}" text-anchor="middle" fill="${pal.ink}" font-size="6.4" font-weight="800" font-family="${CAD_FONT}">${esc(hd[0])}</text>`);
    if (hd[1]) {
      els.push(`<text x="${hx}" y="${tbY + 30}" text-anchor="middle" fill="${pal.ink}" font-size="6.4" font-weight="800" font-family="${CAD_FONT}">${esc(hd[1])}</text>`);
    }
  });

  // Dynamic Schedule Rows from inputs & res (Main Columns + Wind Columns)
  const mainDia = inputs.anchorBoltDiaMm ?? 20;
  const mainLen = inputs.anchorBoltLengthMm ?? 600;
  const mainLeg = mainDia * 4;
  const wcEnabled = res.windColumnSummary.enabled;
  const secDia = wcEnabled ? res.windColumnSummary.boltDiaMm : Math.max(16, mainDia - 4);
  const secLen = Math.max(450, mainLen - 150);
  const secLeg = secDia * 4;

  const totalCols = res.totalColumns;
  const mainBoltQty = totalCols * inputs.anchorBoltsPerColumn;
  const wcBoltQty = wcEnabled ? res.windColumnSummary.totalBolts : 0;

  const rows: Array<string[]> = [
    [
      wcEnabled ? `${wcBoltQty} Nos. (WC)` : `${Math.round(mainBoltQty * 0.25)} Nos.`,
      `${secDia}`,
      '150',
      `${secLeg}`,
      `${secLen}`,
      `${secLen + secLeg}`,
      '(2) NUT + (1) WASHER + (1) LOCK NUT',
    ],
    [
      `${mainBoltQty} Nos. (MAIN)`,
      `${mainDia}`,
      '150',
      `${mainLeg}`,
      `${mainLen}`,
      `${mainLen + mainLeg}`,
      '(2) NUT + (1) WASHER + (1) LOCK NUT',
    ],
  ];

  rows.forEach((row, rIdx) => {
    const ry = row1Y + rIdx * rowH + rowH * 0.56;
    row.forEach((val, cIdx) => {
      const cxCell = (colX[cIdx + 1] + colX[cIdx + 2]) / 2;
      els.push(
        `<text x="${cxCell}" y="${ry}" text-anchor="middle" fill="${pal.ink}" font-size="${cIdx === 6 ? 6.4 : 7.8}" font-weight="${cIdx === 0 ? '800' : '600'}" font-family="${CAD_MONO}">${esc(val)}</text>`
      );
    });
  });

  els.push(
    `<text x="${tableX + tableW / 2}" y="${oy + h - 8}" text-anchor="middle" fill="${pal.muted}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">TOTAL ANCHOR BOLTS: ${mainBoltQty + wcBoltQty} NOS · MAIN: ${inputs.anchorBoltsPerColumn}-M${mainDia}${wcEnabled ? ` · WIND COL: ${res.windColumnSummary.boltsPerCol}-M${secDia} (${res.windColumnSummary.footingCount} WC FOOTINGS)` : ''}</text>`
  );

  return els.join('\n');
}

function renderBasePlateDetailGrid(
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const els: string[] = [];
  const halfW = (w - 8) / 2;
  const halfH = (h - 8) / 2;

  const bpL = inputs.basePlateLengthMm ?? inputs.colWebDepthStartMm + 180;
  const bpW = inputs.basePlateWidthMm ?? inputs.colFlangeWidthMm + 140;
  const bpThk = inputs.basePlateThkMm;
  const boltDia = inputs.anchorBoltDiaMm ?? 20;
  const holeDia = boltDia + 2;
  const stfThk = inputs.stiffenerThkMm ?? 10;
  const wallThk = inputs.dadoWallThkMm || 230;
  const nBolts = Math.max(4, inputs.anchorBoltsPerColumn);

  const panels: Array<{
    x: number;
    y: number;
    title: string;
    boltDia: number;
    holeDia: number;
    pltThk: number;
    stiffLabel: string[];
    boltCount: number;
    hasWallLeft?: boolean;
    hasWallBot?: boolean;
    ovalTag: string;
    note1: string;
    note2: string;
    plateWmm: number;
    plateHmm: number;
    rotated?: boolean;
  }> = [
    {
      x: ox,
      y: oy,
      title: 'DETAIL-A',
      boltDia: Math.max(16, boltDia - 4),
      holeDia: Math.max(18, boltDia - 2),
      pltThk: Math.max(16, bpThk - 4),
      stiffLabel: ['STIFFENER ST-4', `108×150×${Math.max(8, stfThk - 2)}mm Thk.`, '(TYP)'],
      boltCount: Math.max(4, Math.min(nBolts, 6)),
      hasWallLeft: true,
      hasWallBot: true,
      ovalTag: 'A&G',
      note1: 'GL-A AS DRAWN',
      note2: 'GL-G OPP. HAND',
      plateWmm: Math.max(400, bpL - 40),
      plateHmm: Math.max(320, bpW - 20),
    },
    {
      x: ox + halfW + 8,
      y: oy,
      title: 'DETAIL-B',
      boltDia,
      holeDia,
      pltThk: bpThk,
      stiffLabel: ['STIFFENER ST-1', `107×150×${stfThk}mm Thk.`, '(TYP)'],
      boltCount: nBolts,
      hasWallLeft: true,
      ovalTag: 'A&G',
      note1: 'GL-A AS DRAWN',
      note2: 'GL-G OPP. HAND',
      plateWmm: bpL,
      plateHmm: bpW,
    },
    {
      x: ox,
      y: oy + halfH + 8,
      title: 'DETAIL-C',
      boltDia,
      holeDia,
      pltThk: bpThk + 4,
      stiffLabel: ['STIFFENER ST-2 / ST-3', `222×200×${stfThk}mm Thk.`, '(TYP)'],
      boltCount: Math.max(6, nBolts),
      ovalTag: res.interiorColumnLines > 0 ? 'B TO F (INT)' : 'FRAME INT',
      note1: 'INTERIOR / MOMENT',
      note2: 'COL BASE PLATE',
      plateWmm: bpL + 60,
      plateHmm: bpW + 40,
    },
    {
      x: ox + halfW + 8,
      y: oy + halfH + 8,
      title: 'DETAIL-D',
      boltDia: Math.max(16, boltDia - 4),
      holeDia: Math.max(18, boltDia - 2),
      pltThk: Math.max(16, bpThk - 4),
      stiffLabel: ['STIFFENER ST-4', `108×150×${Math.max(8, stfThk - 2)}mm Thk.`, '(TYP)'],
      boltCount: 4,
      hasWallBot: true,
      ovalTag: 'B TO F',
      note1: 'GL-1 AS DRAWN',
      note2: `GL-${Math.round(inputs.bayCount) + 1} OPP. HAND`,
      plateWmm: Math.max(300, bpW),
      plateHmm: Math.max(400, bpL - 40),
      rotated: true,
    },
  ];

  for (const p of panels) {
    els.push(
      `<rect x="${p.x}" y="${p.y}" width="${halfW}" height="${halfH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`
    );

    // Spec Box (top-left)
    els.push(
      cadSpecBox(
        p.x + 10,
        p.y + 8,
        [
          `BOLT DIA. - Ø ${p.boltDia} mm`,
          `HOLE DIA. - Ø ${p.holeDia} mm`,
          `PLT. THK. - ${p.pltThk} mm`,
        ],
        pal,
        110
      )
    );

    // Scaled Base Plate Rectangle centered in lower-middle of sub-panel
    const platePxW = p.rotated ? 84 : 118;
    const platePxH = p.rotated ? 108 : 76;
    const px = p.x + halfW * 0.52 - platePxW / 2;
    const py = p.y + halfH * 0.57 - platePxH / 2;

    // Optional 230mm Brick Wall along left / bottom
    if (p.hasWallLeft && inputs.includeDadoWall) {
      els.push(
        `<rect x="${px - 22}" y="${py - 18}" width="22" height="${platePxH + 36}" fill="url(#hatchBrick)" stroke="${pal.dado}" stroke-width="0.8"/>`
      );
      els.push(
        `<text x="${px - 26}" y="${py + platePxH / 2}" text-anchor="middle" fill="${pal.muted}" font-size="6" font-weight="700" font-family="${CAD_FONT}" transform="rotate(-90 ${px - 26} ${py + platePxH / 2})">${wallThk}mm BRICK WALL</text>`
      );
    }
    if (p.hasWallBot && inputs.includeDadoWall) {
      els.push(
        `<rect x="${px - 22}" y="${py + platePxH}" width="${platePxW + 44}" height="18" fill="url(#hatchBrick)" stroke="${pal.dado}" stroke-width="0.8"/>`
      );
      if (!p.hasWallLeft) {
        els.push(
          `<text x="${px + platePxW / 2}" y="${py + platePxH + 26}" text-anchor="middle" fill="${pal.muted}" font-size="6" font-weight="700" font-family="${CAD_FONT}">${wallThk}mm BRICK WALL</text>`
        );
      }
    }

    // Centerlines through plate
    const pcx = px + platePxW / 2;
    const pcy = py + platePxH / 2;
    els.push(`<line x1="${px - 10}" y1="${pcy}" x2="${px + platePxW + 10}" y2="${pcy}" stroke="${pal.grid}" stroke-width="0.6" stroke-dasharray="7 2 1.5 2"/>`);
    els.push(`<line x1="${pcx}" y1="${py - 10}" x2="${pcx}" y2="${py + platePxH + 10}" stroke="${pal.grid}" stroke-width="0.6" stroke-dasharray="7 2 1.5 2"/>`);

    // Base Plate Perimeter
    els.push(
      `<rect x="${px}" y="${py}" width="${platePxW}" height="${platePxH}" fill="${pal.bg}" fill-opacity="0.7" stroke="${pal.heavy}" stroke-width="1.5"/>`
    );

    // I-Section Column Outline in Plan
    if (!p.rotated) {
      const flgW = platePxW * 0.62;
      const flgH = platePxH * 0.56;
      const fx = pcx - flgW / 2;
      const fy = pcy - flgH / 2;
      // Left & Right flanges + horizontal web
      els.push(`<rect x="${fx}" y="${fy}" width="5" height="${flgH}" fill="${pal.heavy}"/>`);
      els.push(`<rect x="${fx + flgW - 5}" y="${fy}" width="5" height="${flgH}" fill="${pal.heavy}"/>`);
      els.push(`<rect x="${fx + 5}" y="${pcy - 2}" width="${flgW - 10}" height="4" fill="${pal.heavy}"/>`);
      // Stiffeners on flanges/web
      els.push(`<rect x="${fx - 12}" y="${pcy - 2}" width="12" height="4" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
      els.push(`<rect x="${fx + flgW}" y="${pcy - 2}" width="12" height="4" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
      els.push(`<rect x="${pcx - 2}" y="${py + 3}" width="4" height="${fy - py - 3}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
      els.push(`<rect x="${pcx - 2}" y="${fy + flgH}" width="4" height="${py + platePxH - (fy + flgH) - 3}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
    } else {
      const flgW = platePxW * 0.58;
      const flgH = platePxH * 0.58;
      const fx = pcx - flgW / 2;
      const fy = pcy - flgH / 2;
      els.push(`<rect x="${fx}" y="${fy}" width="${flgW}" height="5" fill="${pal.heavy}"/>`);
      els.push(`<rect x="${fx}" y="${fy + flgH - 5}" width="${flgW}" height="5" fill="${pal.heavy}"/>`);
      els.push(`<rect x="${pcx - 2}" y="${fy + 5}" width="4" height="${flgH - 10}" fill="${pal.heavy}"/>`);
      els.push(`<rect x="${pcx - 2}" y="${py + 3}" width="4" height="${fy - py - 3}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
      els.push(`<rect x="${pcx - 2}" y="${fy + flgH}" width="4" height="${py + platePxH - (fy + flgH) - 3}" fill="${pal.colFill}" stroke="${pal.ink}" stroke-width="0.8"/>`);
    }

    // Bolt Holes with Crosshairs (supports 4, 6, 8, 10, 12 bolts cleanly)
    const perRow = Math.ceil(p.boltCount / 2);
    const boltXs: number[] = [];
    for (let i = 0; i < perRow; i++) {
      const bx = perRow === 1 ? pcx : px + 11 + (i / (perRow - 1)) * (platePxW - 22);
      boltXs.push(bx);
    }
    let bDrawn = 0;
    for (const bx of boltXs) {
      for (const by of [py + 10, py + platePxH - 10]) {
        if (bDrawn >= p.boltCount) break;
        bDrawn++;
        els.push(cadBoltHole(bx, by, 2.7, pal));
      }
    }

    // Top Chained Pitch Dimensions & Overall Plate Length
    const edgeMm = 50;
    const innerSpanMm = Math.max(100, p.plateWmm - edgeMm * 2);
    const pitchMm = Math.round(innerSpanMm / Math.max(1, perRow - 1));
    els.push(cadDimH(px, px + platePxW, py - 24, `${p.plateWmm}`, pal, { extFromY: py, fontSize: 6.8 }));
    if (perRow >= 2) {
      els.push(cadDimH(px, boltXs[0], py - 11, `${edgeMm}`, pal, { fontSize: 6 }));
      for (let i = 0; i < perRow - 1; i++) {
        els.push(cadDimH(boltXs[i], boltXs[i + 1], py - 11, `${pitchMm}`, pal, { fontSize: 6 }));
      }
      els.push(cadDimH(boltXs[perRow - 1], px + platePxW, py - 11, `${edgeMm}`, pal, { fontSize: 6 }));
    }

    // Right Chained Gauge Dimensions & Overall Plate Width
    const gEdgeMm = 50;
    const gPitchMm = Math.max(100, p.plateHmm - gEdgeMm * 2);
    els.push(cadDimV(px + platePxW + 25, py, py + platePxH, `${p.plateHmm}`, pal, { extFromX: px + platePxW, side: 'right', fontSize: 6.8 }));
    els.push(cadDimV(px + platePxW + 11, py, py + 10, `${gEdgeMm}`, pal, { side: 'right', fontSize: 5.8 }));
    els.push(cadDimV(px + platePxW + 11, py + 10, py + platePxH - 10, `${gPitchMm}`, pal, { side: 'right', fontSize: 5.8 }));
    els.push(cadDimV(px + platePxW + 11, py + platePxH - 10, py + platePxH, `${gEdgeMm}`, pal, { side: 'right', fontSize: 5.8 }));

    // Stiffener Leader Arrow (upper-right)
    els.push(
      cadLeader(
        pcx + 2,
        py + 8,
        pcx + 36,
        py - 32,
        14,
        p.stiffLabel,
        pal,
        { fontSize: 6.3 }
      )
    );

    // Bottom Oval Grid Bubble + GL Notes + Underlined Title
    const footY = p.y + halfH - 28;
    els.push(cadOvalTag(pcx, footY, p.ovalTag, pal, Math.max(46, p.ovalTag.length * 5.2 + 16)));
    els.push(
      `<text x="${p.x + 14}" y="${footY - 2}" fill="${pal.muted}" font-size="6.1" font-weight="600" font-family="${CAD_FONT}">${esc(p.note1)}</text>`
    );
    els.push(
      `<text x="${p.x + 14}" y="${footY + 7}" fill="${pal.muted}" font-size="6.1" font-weight="600" font-family="${CAD_FONT}">${esc(p.note2)}</text>`
    );
    els.push(cadUnderlinedTitle(p.x + halfW / 2, p.y + halfH - 9, p.title, pal, 8.8));
  }

  return els.join('\n');
}

function renderStiffenerDetailsRow(
  inputs: ProjectInputs,
  pal: CadPalette,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const els: string[] = [];
  const gap = 8;
  const cardW = (w - gap * 3) / 4;
  const stfThk = inputs.stiffenerThkMm ?? 10;

  const stiffs = [
    { name: 'DETAIL OF ST-1', width: 107, height: 150, thk: Math.max(8, stfThk - 2), notched: true },
    { name: 'DETAIL OF ST-2', width: 222, height: 200, thk: stfThk, notched: true, doubleChamfer: true },
    { name: 'DETAIL OF ST-3', width: 111, height: 200, thk: stfThk, notched: false },
    { name: 'DETAIL OF ST-4', width: 108, height: 150, thk: Math.max(8, stfThk - 2), notched: true },
  ];

  stiffs.forEach((st, idx) => {
    const sx = ox + idx * (cardW + gap);
    els.push(
      `<rect x="${sx}" y="${oy}" width="${cardW}" height="${h}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`
    );

    const plateW = st.doubleChamfer ? 78 : 54;
    const plateH = st.height >= 200 ? 74 : 62;
    const px = sx + cardW * 0.5 - plateW / 2;
    const py = oy + 36;

    if (st.doubleChamfer) {
      // Trapezoidal / double-chamfered center flange stiffener ST-2
      els.push(
        `<polygon points="${px},${py} ${px + plateW},${py} ${px + plateW},${py + plateH} ${px + plateW - 14},${py + plateH} ${px + plateW - 14},${py + plateH - 18} ${px + 14},${py + plateH - 18} ${px + 14},${py + plateH} ${px},${py + plateH}" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.4"/>`
      );
      els.push(cadDimH(px, px + plateW / 2, py - 9, `${Math.round(st.width / 2)}`, pal, { fontSize: 6 }));
      els.push(cadDimH(px + plateW / 2, px + plateW, py - 9, `${Math.round(st.width / 2)}`, pal, { fontSize: 6 }));
    } else if (st.notched) {
      // Chamfered corner base stiffener ST-1 / ST-4
      els.push(
        `<polygon points="${px},${py} ${px + plateW - 16},${py} ${px + plateW},${py + 18} ${px + plateW},${py + plateH} ${px},${py + plateH}" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.4"/>`
      );
      els.push(cadDimH(px, px + plateW - 16, py - 9, `${st.width - 25}`, pal, { fontSize: 6 }));
      els.push(cadDimH(px + plateW - 16, px + plateW, py - 9, `25`, pal, { fontSize: 6 }));
    } else {
      els.push(
        `<rect x="${px}" y="${py}" width="${plateW}" height="${plateH}" fill="${pal.colFill}" fill-opacity="0.35" stroke="${pal.heavy}" stroke-width="1.4"/>`
      );
    }

    els.push(cadDimH(px, px + plateW, py - 21, `${st.width}`, pal, { extFromY: py, fontSize: 6.5 }));
    els.push(cadDimV(px - 12, py, py + plateH, `${st.height}`, pal, { extFromX: px, side: 'left', fontSize: 6.5 }));
    els.push(cadDimV(px + plateW + 12, py + 18, py + plateH, `${st.height - 25}`, pal, { side: 'right', fontSize: 5.8 }));

    els.push(
      `<text x="${sx + cardW / 2}" y="${oy + h - 25}" text-anchor="middle" fill="${pal.muted}" font-size="6.8" font-weight="600" font-family="${CAD_FONT}">(${st.thk}mm Thk.)</text>`
    );
    els.push(cadUnderlinedTitle(sx + cardW / 2, oy + h - 10, st.name, pal, 8.2));
  });

  return els.join('\n');
}
