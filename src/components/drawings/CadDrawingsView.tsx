import { useEffect, useMemo, useState } from 'react';
import { Download, Expand, FileCode2, FileText, Image as ImageIcon, Maximize2, Moon, Sun, X, ZoomIn, ZoomOut } from 'lucide-react';
import { renderCadSvg, svgToPngDataUrl, type CadSheetType, type CadTheme } from '../../exporters/cadSvgRenderer';
import { downloadDxfFile } from '../../exporters/exportDxf';
import type { EstimationResult, ProjectInputs } from '../../types/peb';
import { getLogoAsPngDataUrl } from '../../utils/logoLoader';

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
  logoUrl?: string;
  onDownloadPdf?: () => void;
}

const SHEETS: Array<{ id: CadSheetType; label: string; shortLabel: string }> = [
  { id: 'gad', label: 'A1 GAD Sheet', shortLabel: 'A1 GAD' },
  { id: 'base_plate_plan', label: '01 · Base Plate & Bolts', shortLabel: '01 Base Plate' },
  { id: 'cross_section', label: '02 · Cross Section', shortLabel: '02 Section' },
  { id: 'bracing_plan', label: '03 · Bracing & Tie Beam', shortLabel: '03 Bracing' },
  { id: 'purlin_plan', label: '04 · Purlin & Sag Rod', shortLabel: '04 Purlin' },
  { id: 'side_elevation', label: '05 · Side Wall & Shutters', shortLabel: '05 Side Wall' },
  { id: 'connections', label: '06 · Connections & Flange Bracing', shortLabel: '06 Details' },
];

export function CadDrawingsView({ inputs, res, logoUrl, onDownloadPdf }: Props) {
  const [sheet, setSheet] = useState<CadSheetType>('gad');
  const [theme, setTheme] = useState<CadTheme>('dark');
  const [zoom, setZoom] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1.5);
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);

  const isDeckNoRoof = inputs.buildingType === 'decking' && !inputs.includeRoofCladding;
  const sheetsList = useMemo(() => {
    if (isDeckNoRoof) {
      return [
        { id: 'gad' as const, label: 'A1 Decking GAD', shortLabel: 'Deck GAD' },
        { id: 'base_plate_plan' as const, label: '01 · Base Plate & Footings', shortLabel: '01 Base Plate' },
        { id: 'cross_section' as const, label: '02 · Deck Section & Stairs', shortLabel: '02 Deck Sec' },
        { id: 'bracing_plan' as const, label: '03 · Floor Beams & Bracing', shortLabel: '03 Beams' },
        { id: 'side_elevation' as const, label: '04 · Side Framing & Stairs', shortLabel: '04 Side Elev' },
        { id: 'connections' as const, label: '05 · Decking & Stud Details', shortLabel: '05 Deck Detail' },
      ];
    }
    return SHEETS;
  }, [isDeckNoRoof]);

  useEffect(() => {
    if (!sheetsList.some((s) => s.id === sheet)) {
      setSheet('gad');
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
        {/* Scrollable Sheet Selector */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
              {isDeckNoRoof ? 'Decking CAD' : inputs.buildingType === 'multistorey' ? 'Multi-Storey CAD' : 'PEB AutoCAD'}
            </span>
            {sheetsList.map((s) => (
              <button
                key={s.id}
                onClick={() => setSheet(s.id)}
                className={`px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition whitespace-nowrap shrink-0 ${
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
                  onClick={onDownloadPdf}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-rose-600 hover:bg-rose-500 text-white"
                >
                  <FileText className="w-3.5 h-3.5" />
                  HD PDF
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
