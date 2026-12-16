import type { EstimationResult, ProjectInputs } from '../../types/peb';
import {
  CAD_FONT,
  CAD_MONO,
  esc,
  type CadPalette,
  type CadSheetType,
} from './cadPrimitives';

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + (cur ? ' ' : '') + w).length <= maxChars) {
      cur = cur ? `${cur} ${w}` : w;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function renderTitleBlockSidebar(
  sheet: CadSheetType,
  inputs: ProjectInputs,
  res: EstimationResult,
  pal: CadPalette,
  tx: number,
  ty: number,
  tw: number,
  th: number,
  logoDataUrl?: string
): string {
  const els: string[] = [];

  const sheetMeta: Record<CadSheetType, { title: string; dwgNo: string; scale: string }> = {
    gad: {
      title: 'GENERAL ARRANGEMENT DRAWING (A1)',
      dwgNo: `${inputs.projectCode}-SS-AP-00-R0`,
      scale: '1:150 / NTS',
    },
    base_plate_plan: {
      title: 'BASE PLATE & ANCHOR BOLT LAYOUT',
      dwgNo: `${inputs.projectCode}-SS-AP-01-R0`,
      scale: '1:150 / 1:15',
    },
    cross_section: {
      title: 'MAIN FRAME CROSS SECTION & DETAILS',
      dwgNo: `${inputs.projectCode}-SS-AP-02-R0`,
      scale: '1:150 / 1:10',
    },
    bracing_plan: {
      title: 'RAFTER, TIE BEAM & X-BRACING LAYOUT',
      dwgNo: `${inputs.projectCode}-SS-AP-03-R0`,
      scale: '1:150 / NTS',
    },
    purlin_plan: {
      title: 'PURLIN & SAG ROD LAYOUT & DETAILS',
      dwgNo: `${inputs.projectCode}-SS-AP-04-R0`,
      scale: '1:150 / 1:10',
    },
    side_elevation: {
      title: 'SIDE WALL FRAMING ELEVATION',
      dwgNo: `${inputs.projectCode}-SS-AP-05-R0`,
      scale: '1:150 / NTS',
    },
    connections: {
      title: 'CONNECTIONS & FLANGE BRACING DETAILS',
      dwgNo: `${inputs.projectCode}-SS-AP-06-R0`,
      scale: '1:10 / NTS',
    },
    fab_members: {
      title: 'SHOP FABRICATION 01 — MEMBERS, WIND COLS & BASE PLATES',
      dwgNo: `${inputs.projectCode}-FAB-01-R0`,
      scale: '1:50 / 1:10',
    },
    fab_connections: {
      title: 'SHOP FABRICATION 02 — CONNECTION PLATES, CLEATS & BRACING',
      dwgNo: `${inputs.projectCode}-FAB-02-R0`,
      scale: '1:10 / NTS',
    },
  };
  const meta = sheetMeta[sheet];

  // Outer Sidebar Box
  els.push(
    `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="${pal.titleBg}" stroke="${pal.border}" stroke-width="1.6"/>`
  );

  // 1. GENERAL NOTES SECTION (Top of sidebar, exact reference PDF convention)
  const notesHeaderH = 24;
  const notesBodyH = 434;
  const notesEndY = ty + notesHeaderH + notesBodyH;

  els.push(
    `<text x="${tx + 10}" y="${ty + 16}" fill="${pal.ink}" font-size="9.5" font-weight="800" font-family="${CAD_FONT}" letter-spacing="0.4">GENERAL NOTES :</text>`
  );
  els.push(
    `<line x1="${tx}" y1="${ty + notesHeaderH}" x2="${tx + tw}" y2="${ty + notesHeaderH}" stroke="${pal.border}" stroke-width="1"/>`
  );

  const boltGrade = inputs.boltGrade ?? '8.8';
  const anchorDia = inputs.anchorBoltDiaMm ?? 20;
  const anchorLen = inputs.anchorBoltLengthMm ?? 600;
  const stfThk = inputs.stiffenerThkMm ?? 10;
  const defaultNotes: string[] = [
    'ALL DIMENSIONS ARE IN MILLIMETER (mm) UNLESS NOTED.',
    `ANCHOR BOLT (${inputs.anchorBoltsPerColumn}-M${anchorDia}×${anchorLen}mm) MUST BE SET STRAIGHT TO GIVEN DIMENSION WITH MAX 5mm TOLERANCE.`,
    'HIGH STRENGTH BOLTS TO BE FREE FROM DEBRIS & LUBRICATED; TIGHTEN BY TURN-OF-NUT PER CODE.',
    'STRUCTURAL ROLLED STEEL GRADE 250 N/mm², BUILT-UP PLATE GRADE 345 N/mm², PURLIN GRADE 345 N/mm².',
    `CONNECTION BOLT GRADE ${boltGrade} (HSFG), ANCHOR BOLT GRADE 4.6 / ASTM F1554, STRUT TUBE 310 N/mm².`,
    'WELDS: PLATE THK UPTO 20mm: 6mm FILLET; 25-32mm: 8mm FILLET; BUILT-UP WEBS/FLANGES BY AUTOMATIC SAW FULL PENETRATION.',
    `SECONDARY MEMBERS (Z PURLINS ${inputs.purlinProfile} & GIRTS ${inputs.girtProfile}) ROLL FORMED FROM HR/CR COILS.`,
    `RAFTER CHAIN: ${res.rafterChain.sequenceLabel} · KNEE: ${res.rafterChain.kneeJointType === 'top_mount' ? 'TOP MOUNT' : 'SIDE MOUNT'} · STIFFENERS: ${stfThk}mm THK.`,
    `FLANGE BRACING: ${res.flangeBracing.profile} (${res.flangeBracing.totalQty} NOS) · SAG RODS: Ø${inputs.sagRodDiaMm ?? 12}mm.`,
    `NET STEEL: ${res.totalSteelTonnes.toFixed(2)} MT (${res.totalSteelKg.toLocaleString('en-IN')} kg) · GROSS W/ WASTAGE: ${res.grossBilledSteelTonnes.toFixed(2)} MT.`,
    `ALL FABRICATION TOLERANCE SHALL COMPLY WITH IS:7215; ERECTION & DESIGN PER ${inputs.designCode} / IS:800.`,
    'ONUS OF CONSTRUCTION SAFETY & SITE LEVEL VERIFICATION LIES WITH THE CONTRACTOR.',
  ];
  const noteSource =
    inputs.customGeneralNotes && inputs.customGeneralNotes.some((n) => n.trim().length > 0)
      ? inputs.customGeneralNotes.filter((n) => n.trim().length > 0)
      : defaultNotes;
  const rawNotes: Array<{ num: string; text: string }> = noteSource.map((text, idx) => ({
    num: `${idx + 1}.`,
    text: text.trim(),
  }));

  let ny = ty + notesHeaderH + 14;
  const maxYNotes = notesEndY - 8;
  for (const item of rawNotes) {
    if (ny > maxYNotes) break;
    const wrapped = wrapLines(item.text, 54);
    els.push(
      `<text x="${tx + 8}" y="${ny}" fill="${pal.ink}" font-size="7.1" font-weight="700" font-family="${CAD_FONT}">${esc(item.num)}</text>`
    );
    wrapped.forEach((line, idx) => {
      if (ny + idx * 9.6 <= maxYNotes) {
        els.push(
          `<text x="${tx + 23}" y="${ny + idx * 9.6}" fill="${pal.text}" font-size="6.95" font-weight="500" font-family="${CAD_FONT}">${esc(line)}</text>`
        );
      }
    });
    ny += wrapped.length * 9.6 + 4.2;
  }

  // 2. FOR APPROVAL STAMP BOX
  const appY = notesEndY;
  const appH = 54;
  els.push(`<line x1="${tx}" y1="${appY}" x2="${tx + tw}" y2="${appY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(
    `<rect x="${tx + 72}" y="${appY + 12}" width="${tw - 144}" height="28" fill="none" stroke="${pal.stamp}" stroke-width="1.3"/>`
  );
  els.push(
    `<text x="${tx + tw / 2}" y="${appY + 30}" text-anchor="middle" fill="${pal.stamp}" font-size="10.5" font-weight="800" font-family="${CAD_FONT}" letter-spacing="0.8">FOR APPROVAL</text>`
  );

  // 3. REVISIONS TABLE (Exact 4-column Reference Grid)
  const revY = appY + appH;
  const revH = 74;
  const c1 = tx + 44;
  const c2 = tx + 196;
  const c3 = tx + 276;
  els.push(`<line x1="${tx}" y1="${revY}" x2="${tx + tw}" y2="${revY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(`<line x1="${tx}" y1="${revY + 18}" x2="${tx + tw}" y2="${revY + 18}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  els.push(`<line x1="${tx}" y1="${revY + 36}" x2="${tx + tw}" y2="${revY + 36}" stroke="${pal.subBorder}" stroke-width="0.6"/>`);
  els.push(`<line x1="${tx}" y1="${revY + 54}" x2="${tx + tw}" y2="${revY + 54}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  els.push(`<line x1="${c1}" y1="${revY}" x2="${c1}" y2="${revY + 54}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  els.push(`<line x1="${c2}" y1="${revY}" x2="${c2}" y2="${revY + 54}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);
  els.push(`<line x1="${c3}" y1="${revY}" x2="${c3}" y2="${revY + 54}" stroke="${pal.subBorder}" stroke-width="0.8"/>`);

  els.push(`<text x="${(tx + c1) / 2}" y="${revY + 12}" text-anchor="middle" fill="${pal.muted}" font-size="7" font-weight="700" font-family="${CAD_FONT}">REF</text>`);
  els.push(`<text x="${(c1 + c2) / 2}" y="${revY + 12}" text-anchor="middle" fill="${pal.muted}" font-size="7" font-weight="700" font-family="${CAD_FONT}">DESCRIPTION</text>`);
  els.push(`<text x="${(c2 + c3) / 2}" y="${revY + 12}" text-anchor="middle" fill="${pal.muted}" font-size="7" font-weight="700" font-family="${CAD_FONT}">DATE</text>`);
  els.push(`<text x="${(c3 + tx + tw) / 2}" y="${revY + 12}" text-anchor="middle" fill="${pal.muted}" font-size="7" font-weight="700" font-family="${CAD_FONT}">SIGN</text>`);

  const shortDate = res.generatedAt.split(',')[0] ?? res.generatedAt;
  els.push(`<text x="${(tx + c1) / 2}" y="${revY + 30}" text-anchor="middle" fill="${pal.ink}" font-size="7.2" font-weight="700" font-family="${CAD_MONO}">R0</text>`);
  els.push(`<text x="${c1 + 6}" y="${revY + 30}" fill="${pal.ink}" font-size="7.1" font-weight="600" font-family="${CAD_FONT}">ISSUED FOR APPROVAL</text>`);
  els.push(`<text x="${(c2 + c3) / 2}" y="${revY + 30}" text-anchor="middle" fill="${pal.ink}" font-size="7.1" font-family="${CAD_MONO}">${esc(shortDate)}</text>`);
  els.push(`<text x="${(c3 + tx + tw) / 2}" y="${revY + 30}" text-anchor="middle" fill="${pal.ink}" font-size="7.1" font-weight="700" font-family="${CAD_MONO}">${esc(inputs.drawnBy || 'NGP')}</text>`);
  els.push(`<text x="${tx + tw / 2}" y="${revY + 67}" text-anchor="middle" fill="${pal.ink}" font-size="8" font-weight="800" font-family="${CAD_FONT}" letter-spacing="3.5">REVISIONS</text>`);

  // 4. PROJECT & CLIENT BLOCK
  const projY = revY + revH;
  const projH = 66;
  els.push(`<line x1="${tx}" y1="${projY}" x2="${tx + tw}" y2="${projY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(
    `<text x="${tx + 10}" y="${projY + 15}" fill="${pal.ink}" font-size="8.6" font-weight="800" font-family="${CAD_FONT}">PROPOSED ${esc(inputs.projectName.slice(0, 32).toUpperCase())}</text>`
  );
  els.push(
    `<text x="${tx + 10}" y="${projY + 31}" fill="${pal.ink}" font-size="8.2" font-weight="700" font-family="${CAD_FONT}">FOR M/S ${esc(inputs.clientName.slice(0, 34).toUpperCase())}</text>`
  );
  els.push(
    `<text x="${tx + 10}" y="${projY + 47}" fill="${pal.muted}" font-size="7.5" font-weight="600" font-family="${CAD_FONT}">SITE: ${esc(inputs.clientLocation.slice(0, 42))}</text>`
  );
  els.push(
    `<text x="${tx + 10}" y="${projY + 59}" fill="${pal.accent}" font-size="7.2" font-weight="700" font-family="${CAD_MONO}">BUILDING: ${inputs.width}m(W) × ${inputs.length}m(L) × ${res.totalBuildingHeightM}m(H) · ${inputs.bayCount} BAYS</text>`
  );

  // 5. CONTRACTOR BLOCK
  const contY = projY + projH;
  const contH = 44;
  els.push(`<line x1="${tx}" y1="${contY}" x2="${tx + tw}" y2="${contY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(`<text x="${tx + 10}" y="${contY + 14}" fill="${pal.muted}" font-size="7.2" font-weight="600" font-family="${CAD_FONT}">Contractor / PEB Fabricator:</text>`);
  els.push(
    `<text x="${tx + 10}" y="${contY + 32}" fill="${pal.ink}" font-size="9.2" font-weight="800" font-family="${CAD_FONT}">${esc((inputs.contractorName || inputs.companyName).slice(0, 38).toUpperCase())}</text>`
  );

  // 6. DRAWING TITLE BLOCK
  const titleY = contY + contH;
  const titleH = 44;
  els.push(`<line x1="${tx}" y1="${titleY}" x2="${tx + tw}" y2="${titleY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(
    `<text x="${tx + tw / 2}" y="${titleY + 26}" text-anchor="middle" fill="${pal.ink}" font-size="9.8" font-weight="800" font-family="${CAD_FONT}" letter-spacing="0.3">${esc(meta.title)}</text>`
  );

  // 7. STRUCTURAL ENGINEER & BOTTOM-RIGHT LOGO BRANDING BLOCK
  const gridMetaH = 92;
  const engY = titleY + titleH;
  const gmY = ty + th - gridMetaH;

  els.push(`<line x1="${tx}" y1="${engY}" x2="${tx + tw}" y2="${engY}" stroke="${pal.border}" stroke-width="1"/>`);
  els.push(`<text x="${tx + 10}" y="${engY + 15}" fill="${pal.muted}" font-size="7.2" font-weight="700" font-family="${CAD_FONT}">STRUCTURAL ENGINEER / CONSULTANT:</text>`);
  els.push(
    `<text x="${tx + 10}" y="${engY + 30}" fill="${pal.ink}" font-size="9" font-weight="800" font-family="${CAD_FONT}">${esc((inputs.structuralEngineer || inputs.companyName).slice(0, 38).toUpperCase())}</text>`
  );
  els.push(
    `<text x="${tx + 10}" y="${engY + 43}" fill="${pal.muted}" font-size="7.2" font-family="${CAD_FONT}">PEB Design &amp; Detailing Division (${inputs.designCode})</text>`
  );

  // Crisp White Brand Card inside Bottom-Right Title Block
  const cardY = engY + 52;
  const cardH = Math.max(66, gmY - cardY - 8);
  els.push(
    `<rect x="${tx + 10}" y="${cardY}" width="${tw - 20}" height="${cardH}" rx="3" fill="#ffffff" stroke="${pal.subBorder}" stroke-width="0.9"/>`
  );

  if (logoDataUrl) {
    const imgW = Math.min(148, tw - 40);
    const imgH = Math.min(54, cardH - 42);
    els.push(
      `<image href="${logoDataUrl}" x="${tx + (tw - imgW) / 2}" y="${cardY + 6}" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMid meet"/>`
    );
  } else {
    const ex = tx + tw / 2 - 44;
    const ey = cardY + 10;
    els.push(`<path d="M${ex} ${ey + 30} V${ey + 12} L${ex + 44} ${ey + 2} L${ex + 88} ${ey + 12} V${ey + 30}" fill="none" stroke="#0284c7" stroke-width="2.8"/>`);
    els.push(`<line x1="${ex + 18}" y1="${ey + 30}" x2="${ex + 70}" y2="${ey + 14}" stroke="#dc2626" stroke-width="2.2"/>`);
  }

  const brandTextY = cardY + cardH - 22;
  els.push(
    `<text x="${tx + tw / 2}" y="${brandTextY}" text-anchor="middle" fill="#0f172a" font-size="13.5" font-weight="800" font-family="Georgia, serif" font-style="italic">${esc(inputs.companyName)}</text>`
  );
  els.push(
    `<text x="${tx + tw / 2}" y="${brandTextY + 13}" text-anchor="middle" fill="#0369a1" font-size="7.4" font-weight="700" font-family="${CAD_MONO}">— ${esc(inputs.companyTagline.slice(0, 42))} —</text>`
  );

  // 8. BOTTOM METADATA GRID (DRAWN | DATE, CHECKED | SCALE, DWG NO)
  const colSplit1 = tx + 68;
  const colSplit2 = tx + 132;
  const colSplit3 = tx + 216;
  els.push(`<line x1="${tx}" y1="${gmY}" x2="${tx + tw}" y2="${gmY}" stroke="${pal.border}" stroke-width="1.2"/>`);
  els.push(`<line x1="${tx}" y1="${gmY + 30}" x2="${tx + tw}" y2="${gmY + 30}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
  els.push(`<line x1="${tx}" y1="${gmY + 60}" x2="${tx + tw}" y2="${gmY + 60}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
  els.push(`<line x1="${colSplit1}" y1="${gmY}" x2="${colSplit1}" y2="${ty + th}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
  els.push(`<line x1="${colSplit2}" y1="${gmY}" x2="${colSplit2}" y2="${gmY + 60}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);
  els.push(`<line x1="${colSplit3}" y1="${gmY}" x2="${colSplit3}" y2="${gmY + 60}" stroke="${pal.subBorder}" stroke-width="0.9"/>`);

  els.push(`<text x="${tx + 8}" y="${gmY + 19}" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="${CAD_FONT}">DRAWN</text>`);
  els.push(`<text x="${(colSplit1 + colSplit2) / 2}" y="${gmY + 19}" text-anchor="middle" fill="${pal.ink}" font-size="8.2" font-weight="700" font-family="${CAD_MONO}">${esc(inputs.drawnBy || 'NGP')}</text>`);
  els.push(`<text x="${(colSplit2 + colSplit3) / 2}" y="${gmY + 19}" text-anchor="middle" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="${CAD_FONT}">DATE</text>`);
  els.push(`<text x="${(colSplit3 + tx + tw) / 2}" y="${gmY + 19}" text-anchor="middle" fill="${pal.ink}" font-size="8" font-weight="700" font-family="${CAD_MONO}">${esc(shortDate)}</text>`);

  els.push(`<text x="${tx + 8}" y="${gmY + 49}" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="${CAD_FONT}">CHECKED</text>`);
  els.push(`<text x="${(colSplit1 + colSplit2) / 2}" y="${gmY + 49}" text-anchor="middle" fill="${pal.ink}" font-size="8.2" font-weight="700" font-family="${CAD_MONO}">${esc(inputs.checkedBy || 'SE')}</text>`);
  els.push(`<text x="${(colSplit2 + colSplit3) / 2}" y="${gmY + 49}" text-anchor="middle" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="${CAD_FONT}">SCALE</text>`);
  els.push(`<text x="${(colSplit3 + tx + tw) / 2}" y="${gmY + 49}" text-anchor="middle" fill="${pal.ink}" font-size="7.6" font-weight="700" font-family="${CAD_MONO}">${esc(meta.scale)}</text>`);

  els.push(`<text x="${tx + 8}" y="${gmY + 79}" fill="${pal.muted}" font-size="7.5" font-weight="700" font-family="${CAD_FONT}">DWG NO</text>`);
  els.push(`<text x="${colSplit1 + 10}" y="${gmY + 79}" fill="${pal.accent}" font-size="9.5" font-weight="800" font-family="${CAD_MONO}">${esc(meta.dwgNo)}</text>`);

  return els.join('\n');
}
