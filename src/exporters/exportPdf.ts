import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PAINT_SYSTEMS } from '../engine/presets';
import type { EstimationResult, ProjectInputs } from '../types/peb';
import { formatMoneyPlain } from '../utils/format';
import { getLogoAsPngDataUrl } from '../utils/logoLoader';
import { renderCadSvg, svgToPngDataUrl, type CadSheetType } from './cadSvgRenderer';

export type PdfCadPackage = 'estimation' | 'fabrication' | 'all';

export async function downloadPdfQuotation(
  inputs: ProjectInputs,
  res: EstimationResult,
  snapshot3dDataUrl?: string | null,
  cadPackage: PdfCadPackage = 'estimation'
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const money = (n: number) => formatMoneyPlain(n, inputs.currency);
  const pageW = doc.internal.pageSize.getWidth();

  const logoPng = await getLogoAsPngDataUrl(140);

  // =========================================================================
  // PAGE 1: EXECUTIVE QUOTATION & PROJECT SUMMARY
  // =========================================================================
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 36, 'F');

  let textX = 14;
  if (logoPng && logoPng.dataUrl) {
    const ratio = logoPng.width / logoPng.height;
    const logoH = 18;
    const logoW = Math.min(48, logoH * ratio);
    // White pill backing so any dark/transparent logo looks crisp on dark banner
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(12, 7, logoW + 4, logoH + 4, 2, 2, 'F');
    doc.addImage(logoPng.dataUrl, 'PNG', 14, 9, logoW, logoH);
    textX = 14 + logoW + 8;
  }

  doc.setTextColor(56, 189, 248);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(inputs.companyName.toUpperCase(), textX, 15);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(inputs.companyTagline, textX, 22);
  doc.text(`Design Code: ${inputs.designCode}  |  Generated: ${res.generatedAt}`, textX, 29);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`QUOTE #${inputs.projectCode}`, pageW - 14, 15, { align: 'right' });
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Valid ${inputs.quotationValidityDays} days`, pageW - 14, 22, { align: 'right' });

  // Client & Project Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 42, pageW - 28, 38, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PREPARED FOR:', 18, 49);
  doc.text('BUILDING SPECIFICATIONS:', 106, 49);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Client: ${inputs.clientName}`, 18, 55);
  doc.text(`Site: ${inputs.clientLocation}`, 18, 61);
  doc.text(`Project: ${inputs.projectName}`, 18, 67);
  const paintLabel =
    inputs.paintSystem === 'universal'
      ? inputs.customPaintName || PAINT_SYSTEMS.universal.label
      : (PAINT_SYSTEMS[inputs.paintSystem]?.label ?? 'Universal Paint');
  doc.text(`Paint: ${paintLabel.slice(0, 42)}`, 18, 73);

  doc.text(`Size: ${inputs.width} m (W) x ${inputs.length} m (L) | ${inputs.bayCount} Bays`, 106, 55);
  doc.text(`Height: Eave ${res.totalBuildingHeightM} m | Ridge ${res.ridgeHeightM} m (1:${inputs.roofSlopeRatio})`, 106, 61);
  doc.text(`Net Steel: ${res.totalSteelTonnes.toFixed(2)} MT | Total w/ Wastage: ${res.grossBilledSteelTonnes.toFixed(2)} MT`, 106, 67);
  doc.text(`Base Plate: PL ${inputs.basePlateLengthMm ?? 550}x${inputs.basePlateWidthMm ?? 320}x${inputs.basePlateThkMm} (${inputs.anchorBoltsPerColumn}-M${inputs.anchorBoltDiaMm ?? 20})`, 106, 73);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('COMMERCIAL COST SUMMARY', 14, 89);

  const summaryBody: Array<Array<string>> = [
    ['1', 'Structural Steel Works (Frames, Purlins, Girts, Bracing, Base Plates & Bolts)', money(res.steelSubtotal)],
  ];
  if (res.fabricationSubtotal > 0) {
    summaryBody.push([
      String(summaryBody.length + 1),
      'Fabrication Charges, Erection Labour & Custom Accessories',
      money(res.fabricationSubtotal),
    ]);
  }
  summaryBody.push([
    String(summaryBody.length + 1),
    `Surface Preparation & Painting (${res.paintSurfaceAreaSqm} m2)`,
    money(res.paintSubtotal),
  ]);
  if (res.deckingSubtotal > 0) {
    summaryBody.push([
      String(summaryBody.length + 1),
      `Composite Decking Sheet (${inputs.deckingThicknessMm}mm) & RCC Topping (${res.deckingAreaSqm} m2)`,
      money(res.deckingSubtotal),
    ]);
  }
  if (res.claddingSubtotal > 0) {
    summaryBody.push([
      String(summaryBody.length + 1),
      `Roof & Wall Sheeting, Rolling Shutters (${inputs.shutters.length}), Flashings & Gutters`,
      money(res.claddingSubtotal),
    ]);
  }
  if (res.foundationSubtotal > 0) {
    summaryBody.push([
      String(summaryBody.length + 1),
      inputs.includeDadoWall
        ? `Masonry Dado Wall (${inputs.dadoWallHeightM}m) & Civil Foundations`
        : `Civil Foundations (Excavation, PCC, RCC Footings & Pedestals, Grout)`,
      money(res.foundationSubtotal),
    ]);
  }

  autoTable(doc, {
    startY: 93,
    head: [['Sl', 'Package / Cost Head', `Amount (${inputs.currency})`]],
    body: summaryBody,
    foot: [
      ['', 'Subtotal', money(res.subtotal)],
      ['', `Contingency (${inputs.contingencyPct}%)`, money(res.contingencyAmount)],
      ['', `GST (${inputs.gstPct}%)`, money(res.gstAmount)],
      ['', 'GRAND TOTAL (Incl. GST)', money(res.grandTotal)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9.5 },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      2: { cellWidth: 46, halign: 'right' },
    },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  doc.setFillColor(224, 242, 254);
  doc.setDrawColor(14, 165, 233);
  doc.roundedRect(14, afterSummaryY, pageW - 28, 17, 2, 2, 'FD');
  doc.setTextColor(3, 105, 161);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `TOTAL STEEL WEIGHT: ${res.grossBilledSteelKg.toLocaleString('en-IN')} kg (${res.grossBilledSteelTonnes.toFixed(2)} MT)  [Net ${res.totalSteelKg.toLocaleString('en-IN')} kg + ${res.wastageSteelKg.toLocaleString('en-IN')} kg wastage]`,
    pageW / 2,
    afterSummaryY + 6.5,
    { align: 'center' }
  );
  doc.setFontSize(8.5);
  doc.text(
    `All-In Rate per m2: ${money(res.costPerSqm)}   |   Rate per Sq.Ft: ${money(res.costPerSqft)}   |   Rafter Chain: ${res.rafterChain.sequenceLabel}`,
    pageW / 2,
    afterSummaryY + 13,
    { align: 'center' }
  );

  let termsY = afterSummaryY + 23;
  if (snapshot3dDataUrl && termsY < 205) {
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text('3D STRUCTURAL PERSPECTIVE', 14, termsY);
    doc.addImage(snapshot3dDataUrl, 'PNG', 14, termsY + 2.5, pageW - 28, 56);
    termsY += 64;
  }

  if (termsY < 270) {
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(`COMMERCIAL TERMS — ${inputs.companyName.toUpperCase()}:`, 14, termsY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const terms = [
      `1. Structural design per ${inputs.designCode}; density 7,850 kg/m3 with ${inputs.wastageMainPct}% weld/wastage allowance.`,
      '2. Payment: 30% advance with PO, 40% against fabrication progress, 20% prior to dispatch, 10% on erection.',
      `3. Quotation valid for ${inputs.quotationValidityDays} days from issue date.`,
    ];
    terms.forEach((t, idx) => doc.text(t, 14, termsY + 4.5 + idx * 4.2));
  }

  // =========================================================================
  // PAGE 2: DETAILED ITEMIZED COST ESTIMATE (BOQ)
  // =========================================================================
  doc.addPage('a4', 'portrait');
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`${inputs.companyName} | ${inputs.projectCode} — DETAILED ITEMIZED BOQ`, 14, 12);

  const boqRows: Array<Array<string>> = [];
  const sections: Array<EstimationResult['costLines'][number]['section']> = [
    'STRUCTURAL STEEL',
    'FABRICATION, LABOUR & ACCESSORIES',
    'SURFACE PAINTING & COATING',
    'DECKING & FLOOR SLAB',
    'ROOF, WALL SHEETING & SHUTTERS',
    'MASONRY DADO WALL & FOUNDATIONS',
  ];

  for (const sec of sections) {
    const items = res.costLines.filter((c) => c.section === sec);
    if (items.length === 0) continue;
    boqRows.push(['', sec, '', '', '', '', '']);
    for (const item of items) {
      boqRows.push([
        String(item.sl ?? ''),
        item.description,
        item.unit,
        item.quantity.toLocaleString('en-IN'),
        money(item.rate),
        money(item.amount),
        item.basis,
      ]);
    }
    const secTotal = items.reduce((a, b) => a + b.amount, 0);
    boqRows.push(['', `Total — ${sec}`, '', '', '', money(secTotal), '']);
  }

  autoTable(doc, {
    startY: 23,
    head: [['Sl', 'Description', 'Unit', 'Qty', 'Rate', 'Amount', 'Basis']],
    body: boqRows,
    foot: [
      [
        '',
        `TOTAL STEEL WEIGHT (Net + Wastage): ${res.grossBilledSteelKg.toLocaleString('en-IN')} kg (${res.grossBilledSteelTonnes.toFixed(2)} MT)`,
        'MT',
        res.grossBilledSteelTonnes.toFixed(2),
        '',
        money(res.grandTotal),
        'Incl. GST & Contingency',
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.4, textColor: [30, 41, 59] },
    footStyles: { fillColor: [224, 242, 254], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 68 },
      2: { cellWidth: 11, halign: 'center' },
      3: { cellWidth: 18, halign: 'right' },
      4: { cellWidth: 20, halign: 'right' },
      5: { cellWidth: 25, halign: 'right' },
      6: { cellWidth: 32 },
    },
    didParseCell(data) {
      const rowRaw = data.row.raw as string[];
      if (rowRaw && rowRaw[0] === '' && rowRaw[1]) {
        if (rowRaw[1].startsWith('Total —')) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        } else {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [224, 242, 254];
          data.cell.styles.textColor = [3, 105, 161];
        }
      }
    },
  });

  // =========================================================================
  // HD LANDSCAPE AUTOCAD DRAWING PACKAGE (Estimation = 5 Pages | Fabrication = 2 Pages)
  // =========================================================================
  const isDeckNoRoof = inputs.buildingType === 'decking' && !inputs.includeRoofCladding;
  const estimationSheets: CadSheetType[] = isDeckNoRoof
    ? ['gad', 'base_plate_plan', 'cross_section', 'bracing_plan', 'side_elevation']
    : ['gad', 'base_plate_plan', 'cross_section', 'bracing_plan', 'side_elevation'];
  const fabricationSheets: CadSheetType[] = ['fab_members', 'fab_connections'];
  const allSheets: CadSheetType[] = isDeckNoRoof
    ? ['gad', 'base_plate_plan', 'cross_section', 'bracing_plan', 'side_elevation', 'connections', 'fab_members', 'fab_connections']
    : ['gad', 'base_plate_plan', 'cross_section', 'bracing_plan', 'purlin_plan', 'side_elevation', 'connections', 'fab_members', 'fab_connections'];

  const cadSheets: CadSheetType[] =
    cadPackage === 'fabrication'
      ? fabricationSheets
      : cadPackage === 'all'
        ? allSheets
        : estimationSheets;
  for (const sheetType of cadSheets) {
    doc.addPage('a4', 'landscape');
    const landW = doc.internal.pageSize.getWidth();
    const landH = doc.internal.pageSize.getHeight();
    const sheetSvg = renderCadSvg(sheetType, inputs, res, 'print', false, logoPng?.dataUrl);
    const sheetPng = await svgToPngDataUrl(sheetSvg, 3800, 2605);
    doc.addImage(sheetPng, 'PNG', 5, 5, landW - 10, landH - 10, undefined, 'FAST');
  }

  // =========================================================================
  // FINAL PAGE: BILL OF MATERIALS (BOM), FLANGE BRACING & BOLTS SCHEDULE
  // =========================================================================
  doc.addPage('a4', 'portrait');
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`${inputs.companyName} | ${inputs.projectCode} — BOM & BOLTS SCHEDULE`, 14, 12);

  autoTable(doc, {
    startY: 23,
    head: [['Steel Category', 'Weight (kg)', 'Tonnes (MT)', 'kg/m2 Plan']],
    body: [
      ...res.categorySummaries.map((c) => [
        c.label,
        c.weightKg.toLocaleString('en-IN'),
        c.tonnes.toFixed(3),
        c.kgPerSqm.toFixed(2),
      ]),
      [
        'NET STRUCTURAL STEEL (BOM)',
        res.totalSteelKg.toLocaleString('en-IN'),
        res.totalSteelTonnes.toFixed(3),
        res.steelIntensityKgPerSqm.toFixed(2),
      ],
      [
        `WASTAGE & ROLLING ALLOWANCE (${Math.max(5, inputs.wastageMainPct)}% / ${Math.max(5, inputs.wastageSecondaryPct)}%)`,
        res.wastageSteelKg.toLocaleString('en-IN'),
        (res.wastageSteelKg / 1000).toFixed(3),
        (res.wastageSteelKg / Math.max(1, res.planAreaSqm)).toFixed(2),
      ],
      [
        'TOTAL GROSS STEEL WEIGHT (BILLED)',
        res.grossBilledSteelKg.toLocaleString('en-IN'),
        res.grossBilledSteelTonnes.toFixed(3),
        (res.grossBilledSteelKg / Math.max(1, res.planAreaSqm)).toFixed(2),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
  });

  const afterBomSumY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  autoTable(doc, {
    startY: afterBomSumY,
    head: [['Fastener / Anchor Bolt Item', 'Specification', 'Qty (nos)', 'Rate', 'Amount']],
    body: res.boltItems.map((b) => [
      b.item,
      b.specification,
      b.quantity.toLocaleString('en-IN'),
      money(b.unitRate),
      money(b.amount),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
  });

  const afterBoltsY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  const fb = res.flangeBracing;
  autoTable(doc, {
    startY: afterBoltsY,
    head: [['Flange Bracing (Raker Angle) Parameter', 'Calculated Value', 'Engineering Basis']],
    body: [
      ['Angle Profile & Unit Weight', `${fb.profile} (${fb.kgPerM} kg/m)`, 'Inner compression flange lateral restraint'],
      ['Rafter Braces / Frame', `${fb.rafterBracesPerFrame} nos`, `${fb.purlinCountPerFrame} purlins (every ${fb.rafterInterval === 1 ? '1st' : fb.rafterInterval === 2 ? '2nd' : '3rd'} purlin)`],
      ['Column Braces / Frame', `${fb.colBracesPerFrame} nos`, `${fb.colBracesPerCol} girts x 2 cols x 2 sides`],
      ['Total Flange Bracing Weight', `${fb.totalQty} nos | ${fb.totalLengthM} m | ${fb.totalWeightKg} kg`, `Avg len ${fb.avgBraceLengthM}m + ${fb.gussetPlatesKg} kg gussets + ${fb.boltsQty} M12 bolts`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [88, 28, 135], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
  });

  const afterFbY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  autoTable(doc, {
    startY: afterFbY,
    head: [['Painting Surface Area Group', 'Calculation Basis', 'Area (m2)']],
    body: [
      ...res.paintBreakdown.map((pb) => [pb.memberGroup, pb.formulaNote, pb.areaSqm.toFixed(1)]),
      ['TOTAL PAINTING SURFACE AREA', inputs.paintAreaMode === 'manual' ? 'Manual override' : 'Auto formula', res.paintSurfaceAreaSqm.toFixed(1)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [3, 105, 161], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
  });

  const afterPaintY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  autoTable(doc, {
    startY: afterPaintY,
    head: [['Mark', 'Member / Component', 'Specification', 'Qty', 'Len (m)', 'kg/ea', 'Total kg']],
    body: res.bomItems.map((b) => [
      b.mark,
      b.item,
      b.specification,
      String(b.qty),
      b.lengthEachM.toFixed(2),
      b.kgEach.toFixed(1),
      b.totalKg.toFixed(1),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7 },
  });

  const suffix =
    cadPackage === 'fabrication'
      ? 'Fabrication_2_Pages'
      : cadPackage === 'all'
        ? 'Complete_Drawings'
        : 'Estimation_5_Pages';
  doc.save(`${inputs.projectCode || 'NextGen-Prefab'}_${suffix}.pdf`);
}
