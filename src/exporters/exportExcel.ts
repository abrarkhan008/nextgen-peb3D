import ExcelJS from 'exceljs';
import type { EstimationResult, ProjectInputs } from '../types/peb';
import { getLogoAsPngDataUrl } from '../utils/logoLoader';

export async function downloadExcelReport(inputs: ProjectInputs, res: EstimationResult): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = inputs.companyName;
  wb.created = new Date();

  const currSym = inputs.currency === 'INR' ? '₹' : '$';
  const logoPng = await getLogoAsPngDataUrl(120);
  let logoId: number | null = null;
  if (logoPng && logoPng.base64) {
    logoId = wb.addImage({
      base64: logoPng.base64,
      extension: 'png',
    });
  }

  // =========================================================================
  // SHEET 1: COST ESTIMATE & QUOTATION
  // =========================================================================
  const wsCost = wb.addWorksheet('Cost Estimate');
  wsCost.columns = [
    { width: 6 },
    { width: 64 },
    { width: 8 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
    { width: 36 },
  ];

  // Top Banner with Logo
  wsCost.getRow(1).height = 24;
  wsCost.getRow(2).height = 20;
  wsCost.getRow(3).height = 20;
  if (logoId !== null && logoPng) {
    const ratio = logoPng.width / logoPng.height;
    wsCost.addImage(logoId, {
      tl: { col: 0, row: 0 },
      ext: { width: Math.min(200, Math.round(52 * ratio)), height: 52 },
    });
  }

  wsCost.mergeCells('C1:G1');
  const titleCell = wsCost.getCell('C1');
  titleCell.value = `${inputs.companyName.toUpperCase()} — COST ESTIMATE (${inputs.projectCode})`;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FF0F172A' } };

  wsCost.mergeCells('C2:G2');
  const subCell = wsCost.getCell('C2');
  subCell.value = `Project: ${inputs.projectName} | Client: ${inputs.clientName} (${inputs.clientLocation})`;
  subCell.font = { size: 10, color: { argb: 'FF334155' } };

  wsCost.mergeCells('C3:G3');
  const metaCell = wsCost.getCell('C3');
  metaCell.value = `Plan: ${res.planAreaSqm} m² | Built-up: ${res.builtUpAreaSqm} m² | Steel: ${res.totalSteelTonnes} MT (${res.steelIntensityKgPerSqm} kg/m²) | Generated: ${res.generatedAt}`;
  metaCell.font = { size: 9, italic: true, color: { argb: 'FF475569' } };

  wsCost.addRow([]);

  const headRow = wsCost.addRow([
    'Sl',
    'Description',
    'Unit',
    'Quantity',
    `Rate (${currSym})`,
    `Amount (${currSym})`,
    'Basis',
  ]);
  headRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin' },
      bottom: { style: 'thin' },
      left: { style: 'thin' },
      right: { style: 'thin' },
    };
  });

  const sections: Array<EstimationResult['costLines'][number]['section']> = [
    'STRUCTURAL STEEL',
    'SURFACE PAINTING & COATING',
    'DECKING & FLOOR SLAB',
    'ROOF, WALL SHEETING & SHUTTERS',
    'MASONRY DADO WALL & FOUNDATIONS',
  ];

  for (const sec of sections) {
    const items = res.costLines.filter((c) => c.section === sec);
    if (items.length === 0) continue;

    const secRow = wsCost.addRow(['', sec, '', '', '', '', '']);
    secRow.getCell(2).font = { bold: true, color: { argb: 'FF0369A1' }, size: 10 };
    secRow.eachCell((c) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };
    });

    for (const item of items) {
      const r = wsCost.addRow([
        item.sl ?? '',
        item.description,
        item.unit,
        item.quantity,
        item.rate,
        item.amount,
        item.basis,
      ]);
      r.getCell(1).alignment = { horizontal: 'center' };
      r.getCell(3).alignment = { horizontal: 'center' };
      r.getCell(4).numFmt = '#,##0.00';
      r.getCell(5).numFmt = `#,##0`;
      r.getCell(6).numFmt = `#,##0`;
      r.eachCell((c) => {
        c.border = {
          top: { style: 'hair', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'hair', color: { argb: 'FFCBD5E1' } },
        };
      });
    }

    const secTotal = items.reduce((a, b) => a + b.amount, 0);
    const totRow = wsCost.addRow(['', `Total — ${sec}`, '', '', '', secTotal, '']);
    totRow.getCell(2).font = { bold: true };
    totRow.getCell(6).font = { bold: true };
    totRow.getCell(6).numFmt = `#,##0`;
    totRow.eachCell((c) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    });
  }

  wsCost.addRow([]);
  const subRow = wsCost.addRow(['', 'Subtotal', '', '', '', res.subtotal, '']);
  subRow.getCell(2).font = { bold: true };
  subRow.getCell(6).font = { bold: true };
  subRow.getCell(6).numFmt = `#,##0`;

  const contRow = wsCost.addRow(['', `Contingency (${inputs.contingencyPct}%)`, '', '', '', res.contingencyAmount, '']);
  contRow.getCell(6).numFmt = `#,##0`;

  const gstRow = wsCost.addRow(['', `GST (${inputs.gstPct}%)`, '', '', '', res.gstAmount, '']);
  gstRow.getCell(6).numFmt = `#,##0`;

  const grandRow = wsCost.addRow([
    '',
    'GRAND TOTAL (Incl. GST)',
    '',
    '',
    '',
    res.grandTotal,
    `${currSym}${res.costPerSqm}/m² · ${currSym}${res.costPerSqft}/sft`,
  ]);
  grandRow.eachCell((c) => {
    c.font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
  });
  grandRow.getCell(6).numFmt = `#,##0`;

  // =========================================================================
  // SHEET 2: BILL OF MATERIALS
  // =========================================================================
  const wsBom = wb.addWorksheet('Bill of Materials');
  wsBom.columns = [
    { width: 16 },
    { width: 38 },
    { width: 38 },
    { width: 10 },
    { width: 16 },
    { width: 12 },
    { width: 14 },
  ];

  wsBom.getRow(1).height = 24;
  wsBom.getRow(2).height = 20;
  if (logoId !== null && logoPng) {
    const ratio = logoPng.width / logoPng.height;
    wsBom.addImage(logoId, {
      tl: { col: 0, row: 0 },
      ext: { width: Math.min(180, Math.round(46 * ratio)), height: 46 },
    });
  }
  wsBom.mergeCells('C1:G1');
  wsBom.getCell('C1').value = `${inputs.companyName.toUpperCase()} — BILL OF MATERIALS (${inputs.projectCode})`;
  wsBom.getCell('C1').font = { bold: true, size: 13 };
  wsBom.mergeCells('C2:G2');
  wsBom.getCell('C2').value = `Design code ${inputs.designCode} · Plan area ${res.planAreaSqm} m² · Generated ${res.generatedAt}`;

  wsBom.addRow([]);
  const sumHdr = wsBom.addRow(['Category', 'Weight (kg)', 'Tonnes (MT)', 'kg/m² plan']);
  sumHdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  });
  for (const cat of res.categorySummaries) {
    wsBom.addRow([cat.label, cat.weightKg, cat.tonnes, cat.kgPerSqm]);
  }
  const totSteelRow = wsBom.addRow(['TOTAL STEEL', res.totalSteelKg, res.totalSteelTonnes, res.steelIntensityKgPerSqm]);
  totSteelRow.font = { bold: true };

  wsBom.addRow([]);
  const bomHdr = wsBom.addRow(['Mark / Group', 'Item', 'Specification', 'Qty', 'Length each (m)', 'kg each', 'Total kg']);
  bomHdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  });
  for (const b of res.bomItems) {
    wsBom.addRow([b.mark, b.item, b.specification, b.qty, b.lengthEachM, b.kgEach, b.totalKg]);
  }

  // =========================================================================
  // SHEET 3: BOLTS & SHUTTERS SCHEDULE
  // =========================================================================
  const wsBolts = wb.addWorksheet('Bolts & Shutters');
  wsBolts.columns = [{ width: 42 }, { width: 34 }, { width: 14 }, { width: 14 }, { width: 16 }];
  wsBolts.addRow([`${inputs.companyName} — FASTENERS, ANCHOR BOLTS & ROLLING SHUTTERS`]).font = { bold: true, size: 12 };
  wsBolts.addRow([]);
  const bHdr = wsBolts.addRow(['Bolt / Anchor Item', 'Specification', 'Quantity (nos)', `Rate (${currSym})`, `Amount (${currSym})`]);
  bHdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  });
  for (const b of res.boltItems) {
    wsBolts.addRow([b.item, b.specification, b.quantity, b.unitRate, b.amount]);
  }

  if (inputs.shutters.length > 0) {
    wsBolts.addRow([]);
    const shHdr = wsBolts.addRow(['Shutter Label', 'Wall & Bay Location', 'Width (m)', 'Height (m)', 'Type & Canopy']);
    shHdr.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0369A1' } };
    });
    for (const s of inputs.shutters) {
      wsBolts.addRow([
        s.label,
        `${s.wall.toUpperCase()} wall · Bay/Pos ${s.bayIndex}`,
        s.widthM,
        s.heightM,
        `${s.type}${s.hasCanopy ? ` + Canopy (${s.canopyProjectionM ?? 1.2}m)` : ''}`,
      ]);
    }
  }

  wsBolts.addRow([]);
  const fbHdr = wsBolts.addRow(['Flange Bracing (Raker Angle) Calculation', 'Value', 'Unit', 'Basis', 'Notes']);
  fbHdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF581C87' } };
  });
  const fb = res.flangeBracing;
  wsBolts.addRow(['Profile & Unit Weight', fb.profile, `${fb.kgPerM} kg/m`, 'Raker angle', fb.formulaNote]);
  wsBolts.addRow(['Rafter + Column Braces / Frame', fb.totalBracesPerFrame, 'nos/frame', `${fb.rafterBracesPerFrame} raf + ${fb.colBracesPerFrame} col`, `Every ${fb.rafterInterval} purlin`]);
  wsBolts.addRow(['Total Flange Bracing Qty & Weight', fb.totalQty, 'nos', `${fb.totalLengthM} m`, `${fb.totalWeightKg} kg + ${fb.gussetPlatesKg} kg gussets`]);

  if (res.resolvedBracings.length > 0) {
    wsBolts.addRow([]);
    const brHdr = wsBolts.addRow(['X-Bracing Bay', 'Location', 'Section', 'Bay Span (m)', 'Status']);
    brHdr.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF991B1B' } };
    });
    for (const br of res.resolvedBracings) {
      wsBolts.addRow([`Bay ${br.bayIndex}`, br.location, br.section, res.baySpacingM, 'Active']);
    }
  }

  // Generate & Download .xlsx
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${inputs.projectCode || 'NextGen-Prefab'}_Quotation_BOM.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
