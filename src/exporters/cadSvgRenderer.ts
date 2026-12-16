import type { EstimationResult, ProjectInputs } from '../types/peb';
import {
  buildCadDefs,
  CAD_FONT,
  DRAW_H,
  DRAW_W,
  DRAW_X,
  DRAW_Y,
  getPalette,
  SHEET_H,
  SHEET_W,
  SIDEBAR_W,
  SIDEBAR_X,
  type CadSheetType,
  type CadTheme,
} from './cad/cadPrimitives';
import { renderBasePlateSheet } from './cad/cadSheetBasePlate';
import { renderCrossSectionSheet, renderCrossSectionViewport } from './cad/cadSheetCrossSection';
import {
  renderBracingSheetDetailsColumn,
  renderConnectionsFullSheet,
  renderPurlinSheetDetailsColumn,
  renderSideElevationDetailsBottom,
} from './cad/cadSheetDetails';
import { renderFabConnectionsSheet, renderFabMembersSheet } from './cad/cadSheetFabrication';
import {
  renderDualSideElevationPanel,
  renderPlanViewport,
  renderSideElevationViewport,
  renderVerticalPlanPanel,
} from './cad/cadSheetPlans';
import { renderTitleBlockSidebar } from './cad/cadTitleBlock';

export type { CadSheetType, CadTheme };

export function renderCadSvg(
  sheet: CadSheetType,
  inputs: ProjectInputs,
  res: EstimationResult,
  theme: CadTheme = 'print',
  responsive = false,
  logoDataUrl?: string
): string {
  const pal = getPalette(theme);
  const els: string[] = [];

  els.push(buildCadDefs(pal));

  // Crisp AutoCAD Double Sheet Border + Zone Grid Reference Markers (1..6, A..D)
  els.push(`<rect x="0" y="0" width="${SHEET_W}" height="${SHEET_H}" fill="${pal.bg}"/>`);
  els.push(
    `<rect x="10" y="10" width="${SHEET_W - 20}" height="${SHEET_H - 20}" fill="none" stroke="${pal.border}" stroke-width="2.2"/>`
  );
  els.push(
    `<rect x="18" y="18" width="${SHEET_W - 36}" height="${SHEET_H - 36}" fill="none" stroke="${pal.subBorder}" stroke-width="0.9"/>`
  );

  for (let c = 1; c <= 6; c++) {
    const zx = 18 + ((c - 0.5) / 6) * (SHEET_W - 36);
    const tickX = 18 + (c / 6) * (SHEET_W - 36);
    if (c < 6) {
      els.push(`<line x1="${tickX}" y1="10" x2="${tickX}" y2="18" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
      els.push(`<line x1="${tickX}" y1="${SHEET_H - 18}" x2="${tickX}" y2="${SHEET_H - 10}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
    }
    els.push(`<text x="${zx}" y="16.5" text-anchor="middle" fill="${pal.muted}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">${c}</text>`);
    els.push(`<text x="${zx}" y="${SHEET_H - 11.5}" text-anchor="middle" fill="${pal.muted}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">${c}</text>`);
  }

  const rowLetters = ['A', 'B', 'C', 'D'];
  for (let r = 0; r < 4; r++) {
    const zy = 18 + ((r + 0.5) / 4) * (SHEET_H - 36);
    const tickY = 18 + ((r + 1) / 4) * (SHEET_H - 36);
    if (r < 3) {
      els.push(`<line x1="10" y1="${tickY}" x2="18" y2="${tickY}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
      els.push(`<line x1="${SHEET_W - 18}" y1="${tickY}" x2="${SHEET_W - 10}" y2="${tickY}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
    }
    els.push(`<text x="14" y="${zy + 2.5}" text-anchor="middle" fill="${pal.muted}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">${rowLetters[r]}</text>`);
    els.push(`<text x="${SHEET_W - 14}" y="${zy + 2.5}" text-anchor="middle" fill="${pal.muted}" font-size="6.8" font-weight="700" font-family="${CAD_FONT}">${rowLetters[r]}</text>`);
  }

  // Main Drawing Area Content by Sheet Type
  if (sheet === 'gad') {
    const topH = Math.round((DRAW_H - 8) * 0.52);
    const botH = DRAW_H - 8 - topH;
    const planW = Math.round((DRAW_W - 8) * 0.57);
    const csW = DRAW_W - 8 - planW;

    els.push(`<rect x="${DRAW_X}" y="${DRAW_Y}" width="${planW}" height="${topH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
    els.push(renderPlanViewport('gad_roof', inputs, res, pal, DRAW_X, DRAW_Y, planW, topH, true));

    els.push(`<rect x="${DRAW_X + planW + 8}" y="${DRAW_Y}" width="${csW}" height="${topH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
    els.push(renderCrossSectionViewport(inputs, res, pal, DRAW_X + planW + 8, DRAW_Y, csW, topH, true));

    els.push(`<rect x="${DRAW_X}" y="${DRAW_Y + topH + 8}" width="${DRAW_W}" height="${botH}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
    els.push(renderSideElevationViewport(inputs, res, pal, DRAW_X, DRAW_Y + topH + 8, DRAW_W, botH, true));
  } else if (sheet === 'base_plate_plan') {
    els.push(renderBasePlateSheet(inputs, res, pal, DRAW_X, DRAW_Y, DRAW_W, DRAW_H));
  } else if (sheet === 'cross_section') {
    els.push(renderCrossSectionSheet(inputs, res, pal, DRAW_X, DRAW_Y, DRAW_W, DRAW_H));
  } else if (sheet === 'bracing_plan') {
    // AP-03 Layout: Left Vertical Plan + Right Stacked Connection Details
    const leftW = Math.round((DRAW_W - 8) * 0.43);
    const rightX = DRAW_X + leftW + 8;
    const rightW = DRAW_W - leftW - 8;
    els.push(`<rect x="${DRAW_X}" y="${DRAW_Y}" width="${leftW}" height="${DRAW_H}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
    els.push(renderVerticalPlanPanel('bracing_plan', inputs, res, pal, DRAW_X, DRAW_Y, leftW, DRAW_H));
    els.push(renderBracingSheetDetailsColumn(inputs, res, pal, rightX, DRAW_Y, rightW, DRAW_H));
  } else if (sheet === 'purlin_plan') {
    // AP-04 Layout: Left Vertical Purlin & Sag Rod Plan + Right Multi-Detail Grid
    const leftW = Math.round((DRAW_W - 8) * 0.43);
    const rightX = DRAW_X + leftW + 8;
    const rightW = DRAW_W - leftW - 8;
    els.push(`<rect x="${DRAW_X}" y="${DRAW_Y}" width="${leftW}" height="${DRAW_H}" fill="${pal.panelBg}" stroke="${pal.subBorder}" stroke-width="1"/>`);
    els.push(renderVerticalPlanPanel('purlin_plan', inputs, res, pal, DRAW_X, DRAW_Y, leftW, DRAW_H));
    els.push(renderPurlinSheetDetailsColumn(inputs, res, pal, rightX, DRAW_Y, rightW, DRAW_H));
  } else if (sheet === 'side_elevation') {
    // AP-07 Layout: Top Dual Stacked Side Elevations (Grid A & G) + Bottom 6-Panel Connection Details
    const topH = Math.round((DRAW_H - 8) * 0.52);
    const botH = DRAW_H - 8 - topH;
    els.push(renderDualSideElevationPanel(inputs, res, pal, DRAW_X, DRAW_Y, DRAW_W, topH));
    els.push(renderSideElevationDetailsBottom(inputs, res, pal, DRAW_X, DRAW_Y + topH + 8, DRAW_W, botH));
  } else if (sheet === 'fab_members') {
    els.push(renderFabMembersSheet(inputs, res, pal, DRAW_X, DRAW_Y, DRAW_W, DRAW_H));
  } else if (sheet === 'fab_connections') {
    els.push(renderFabConnectionsSheet(inputs, res, pal, DRAW_X, DRAW_Y, DRAW_W, DRAW_H));
  } else {
    els.push(renderConnectionsFullSheet(inputs, res, pal, DRAW_X, DRAW_Y, DRAW_W, DRAW_H));
  }

  // Right-Hand Engineering Sidebar (General Notes, Revisions, Project, Logo, DWG Meta)
  els.push(renderTitleBlockSidebar(sheet, inputs, res, pal, SIDEBAR_X, DRAW_Y, SIDEBAR_W, DRAW_H, logoDataUrl));

  const sizeAttrs = responsive
    ? `width="100%" height="100%" preserveAspectRatio="xMidYMid meet"`
    : `width="${SHEET_W}" height="${SHEET_H}"`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET_W} ${SHEET_H}" ${sizeAttrs} style="background:${pal.bg};display:block;width:100%;height:auto">${els.join('\n')}</svg>`;
}

export async function svgToPngDataUrl(svgString: string, width = 3600, height = 2468): Promise<string> {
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
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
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
