import { useEffect, useMemo, useState } from 'react';
import { Download, Expand, FileCode2, FileText, Image as ImageIcon, Maximize2, Moon, Sun, X, ZoomIn, ZoomOut } from 'lucide-react';
import { renderCadSvg, svgToPngDataUrl, type CadSheetType, type CadTheme } from '../../exporters/cadSvgRenderer';
import { downloadDxfFile } from '../../exporters/exportDxf';
import type { PdfCadPackage } from '../../exporters/exportPdf';
import type { EstimationResult, ProjectInputs } from '../../types/peb';
import { getLogoAsPngDataUrl } from '../../utils/logoLoader';

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
  logoUrl?: string;
  onDownloadPdf?: (cadPackage?: PdfCadPackage) => void;
}

const ESTIMATION_SHEETS: Array<{ id: CadSheetType; label: string; shortLabel: string }> = [
  { id: 'gad', label: '01 · A1 GAD Overview', shortLabel: '01 GAD' },
  { id: 'base_plate_plan', label: '02 · Anchor & Base Plates', shortLabel: '02 Base' },
  { id: 'cross_section', label: '03 · Cross Section & Wind Col', shortLabel: '03 Section' },
  { id: 'bracing_plan', label: '04 · Roof, Tie Beam & Bracing', shortLabel: '04 Bracing' },
  { id: 'side_elevation', label: '05 · Side Wall & X-Bracing', shortLabel: '05 Wall' },
];

const FABRICATION_SHEETS: Array<{ id: CadSheetType; label: string; shortLabel: string }> = [
  { id: 'fab_members', label: 'FAB-01 · Cut Schedule & Base Templates', shortLabel: 'FAB-01 Members' },
  { id: 'fab_connections', label: 'FAB-02 · End Plates, Cleats & Ties', shortLabel: 'FAB-02 Conns' },
];

const ALL_EXTRA_SHEETS: Array<{ id: CadSheetType; label: string; shortLabel: string }> = [
  { id: 'purlin_plan', label: '06 · Purlin & Sag Rod', shortLabel: '06 Purlin' },
  { id: 'connections', label: '07 · Connection Details', shortLabel: '07 Details' },
];

export function CadDrawingsView({ inputs, res, logoUrl, onDownloadPdf }: Props) {
  const [cadPurpose, setCadPurpose] = useState<'estimation' | 'fabrication' | 'all'>('estimation');
  const [sheet, setSheet] = useState<CadSheetType>('gad');
  const [theme, setTheme] = useState<CadTheme>('dark');
  const [zoom, setZoom] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1.5);
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);

  const isDeckNoRoof = inputs.buildingType === 'decking' && !inputs.includeRoofCladding;
  const sheetsList = useMemo(() => {
    if (cadPurpose === 'fabrication') return FABRICATION_SHEETS;
    if (cadPurpose === 'estimation') return ESTIMATION_SHEETS;
    return [
      ...ESTIMATION_SHEETS,
      ...(isDeckNoRoof ? ALL_EXTRA_SHEETS.filter((s) => s.id !== 'purlin_plan') : ALL_EXTRA_SHEETS),
      ...FABRICATION_SHEETS,
    ];
  }, [cadPurpose, isDeckNoRoof]);

  useEffect(() => {
    if (!sheetsList.some((s) => s.id === sheet)) {
      setSheet(sheetsList[0]?.id ?? 'gad');
    }
  }, [sheetsList, sheet]);

  useEffect(() => {
    let active = true;
    getLogoAsPngDataUrl(140).then((png) => {
      if (active) setLogoDataUrl(png?.dataUrl);
    });
    return () => {
      active = false;
    };
  }, [logoUrl]);

  const svgMarkup = useMemo(
    () => renderCadSvg(sheet, inputs, res, theme, true, logoDataUrl),
    [sheet, inputs, res, theme, logoDataUrl]
  );

  const handleDownloadSvg = () => {
    const exportSvg = renderCadSvg(sheet, inputs, res, theme, false, logoDataUrl);
    const blob = new Blob([exportSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${inputs.projectCode}_${sheet}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = async () => {
    const printSvg = renderCadSvg(sheet, inputs, res, theme, false, logoDataUrl);
    const dataUrl = await svgToPngDataUrl(printSvg, 3800, 2605);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${inputs.projectCode}_${sheet}_HD.png`;
    a.click();
  };

  return (
    <div className="flex flex-col h-full min-h-[420px] bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
      {/* Top Toolbar (Responsive Mobile/Tablet/Desktop) */}
      <div className="flex flex-col gap-2 px-2.5 sm:px-4 py-2 bg-slate-900 border-b border-slate-800 shrink-0">
        {/* Package Mode Selector + Scrollable Sheet Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-700 shrink-0">
            {[
              { id: 'estimation' as const, label: 'Estimation (5 Pages)' },
              { id: 'fabrication' as const, label: 'Fabrication (2 Pages)' },
              { id: 'all' as const, label: 'All Sheets' },
            ].map((pm) => (
              <button
                key={pm.id}
                onClick={() => setCadPurpose(pm.id)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition whitespace-nowrap cursor-pointer ${
                  cadPurpose === pm.id
                    ? pm.id === 'fabrication'
                      ? 'bg-amber-600 text-white'
                      : 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {pm.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1">
            {sheetsList.map((s) => (
              <button
                key={s.id}
                onClick={() => setSheet(s.id)}
                className={`px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                  sheet === s.id
                    ? 'bg-sky-600 text-white shadow'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <span className="sm:hidden">{s.shortLabel}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Zoom, Theme & Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.25).toFixed(2)))}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1)}
              className={`px-2 py-1 text-[11px] font-mono rounded border transition ${
                zoom === 1
                  ? 'bg-sky-600/20 border-sky-500/50 text-sky-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
              title="Fit to Screen"
            >
              {zoom === 1 ? 'Fit' : `${Math.round(zoom * 100)}%`}
            </button>
            <button
              onClick={() => setZoom((z) => Math.min(5.0, +(z + 0.35).toFixed(2)))}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setPreviewZoom(1.75);
                setPreviewOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-amber-600/25 hover:bg-amber-600/40 text-amber-300 border border-amber-500/40"
              title="Open Large Fullscreen Preview & Big Zoom"
            >
              <Expand className="w-3.5 h-3.5" />
              <span>Big Preview &amp; Zoom</span>
            </button>
            <button
              onClick={() => setZoom((z) => (z >= 1.75 ? 1 : 2))}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 sm:hidden"
              title="Toggle 200% Detail View"
            >
              <Maximize2 className="w-3 h-3" />
              {zoom >= 1.75 ? 'Fit' : '2x'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setTheme((t) => (t === 'dark' ? 'print' : 'dark'))}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-sky-400" />
              )}
              <span className="hidden sm:inline">{theme === 'dark' ? 'White CAD' : 'Dark CAD'}</span>
            </button>

            <button
              onClick={() => downloadDxfFile(inputs, res)}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] sm:text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              .DXF
            </button>
            <button
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              .SVG
            </button>
            {onDownloadPdf && (
              <>
                <button
                  onClick={() => onDownloadPdf('estimation')}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] sm:text-xs font-semibold rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                  title="Download Estimation PDF (5 CAD Drawings)"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Est. PDF (5p)</span>
                </button>
                <button
                  onClick={() => onDownloadPdf('fabrication')}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] sm:text-xs font-semibold rounded bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                  title="Download Shop Fabrication PDF (2 CAD Drawings)"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Fab PDF (2p)</span>
                </button>
              </>
            )}
            <button
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 text-white"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              .PNG
            </button>
          </div>
        </div>
      </div>

      {/* Pan & Zoom Drawing Canvas — never clips left/top on mobile/tablet when zoomed */}
      <div className="flex-1 overflow-auto cad-grid-bg p-2 sm:p-4 touch-pan-x touch-pan-y cursor-crosshair">
        <div
          className="m-auto shadow-2xl rounded-lg overflow-hidden border border-slate-700/80 aspect-[1680/1152]"
          style={{
            width: zoom === 1 ? '100%' : `${Math.round(zoom * 100)}%`,
            maxWidth: zoom === 1 ? '1440px' : 'none',
            minWidth: zoom > 1 ? `${Math.round(zoom * 960)}px` : '280px',
          }}
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      </div>

      {/* BIG FULLSCREEN PREVIEW & ZOOM MODAL */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col">
          <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto">
              <span className="text-xs font-bold text-sky-300 uppercase tracking-wide shrink-0">CAD Preview</span>
              {sheetsList.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSheet(s.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition whitespace-nowrap ${
                    sheet === s.id ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 1.5, 2.5, 4].map((z) => (
                <button
                  key={z}
                  onClick={() => setPreviewZoom(z)}
                  className={`px-2 py-1 text-xs font-mono rounded border ${
                    Math.abs(previewZoom - z) < 0.1
                      ? 'bg-amber-600 text-white border-amber-400'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
              <button
                onClick={() => setTheme((t) => (t === 'dark' ? 'print' : 'dark'))}
                className="px-2.5 py-1 text-xs rounded bg-slate-800 text-slate-200 border border-slate-700"
              >
                {theme === 'dark' ? 'White Print' : 'AutoCAD Dark'}
              </button>
              {onDownloadPdf && (
                <button
                  onClick={() =>
                    onDownloadPdf(
                      cadPurpose === 'fabrication' ? 'fabrication' : cadPurpose === 'all' ? 'all' : 'estimation'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-rose-600 hover:bg-rose-500 text-white"
                >
                  <FileText className="w-3.5 h-3.5" />
                  HD PDF ({cadPurpose === 'fabrication' ? '2p Fab' : cadPurpose === 'all' ? 'All' : '5p Est'})
                </button>
              )}
              <button
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200"
                title="Close Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto cad-grid-bg p-4 cursor-crosshair">
            <div
              className="m-auto shadow-2xl border border-slate-700 aspect-[1680/1152]"
              style={{
                width: `${Math.round(previewZoom * 100)}%`,
                minWidth: `${Math.round(previewZoom * 1100)}px`,
              }}
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
