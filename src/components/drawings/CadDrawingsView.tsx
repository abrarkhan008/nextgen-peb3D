import { useMemo, useState } from 'react';
import { Download, FileCode2, Image as ImageIcon, Moon, Sun, ZoomIn, ZoomOut } from 'lucide-react';
import { renderCadSvg, svgToPngDataUrl, type CadSheetType, type CadTheme } from '../../exporters/cadSvgRenderer';
import { downloadDxfFile } from '../../exporters/exportDxf';
import type { EstimationResult, ProjectInputs } from '../../types/peb';

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
}

const SHEETS: Array<{ id: CadSheetType; label: string }> = [
  { id: 'gad', label: 'A1 GAD Sheet' },
  { id: 'roof_plan', label: 'Roof Plan' },
  { id: 'cross_section', label: 'Cross Section' },
  { id: 'side_elevation', label: 'Side Elevation & Shutters' },
  { id: 'connections', label: 'Bolts & Base Plates' },
  { id: 'decking_detail', label: 'Decking Detail' },
];

export function CadDrawingsView({ inputs, res }: Props) {
  const [sheet, setSheet] = useState<CadSheetType>('gad');
  const [theme, setTheme] = useState<CadTheme>('dark');
  const [zoom, setZoom] = useState(1);

  const svgMarkup = useMemo(() => renderCadSvg(sheet, inputs, res, theme), [sheet, inputs, res, theme]);

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${inputs.projectCode}_${sheet}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = async () => {
    const printSvg = renderCadSvg(sheet, inputs, res, theme);
    const dataUrl = await svgToPngDataUrl(printSvg, 2000, 1366);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${inputs.projectCode}_${sheet}.png`;
    a.click();
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          {SHEETS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSheet(s.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition ${
                sheet === s.id
                  ? 'bg-sky-600 text-white shadow'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden sm:flex items-center gap-1">
            <button
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono text-slate-400 w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => setTheme((t) => (t === 'dark' ? 'print' : 'dark'))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-sky-400" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'White Sheet' : 'CAD Dark'}</span>
          </button>

          <button
            onClick={() => downloadDxfFile(inputs, res)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            .DXF
          </button>
          <button
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            .SVG
          </button>
          <button
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 text-white"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            .PNG
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto cad-grid-bg p-2 sm:p-4 flex items-center justify-center min-h-[380px]">
        <div
          className="shadow-2xl rounded-lg overflow-hidden border border-slate-700/70 transition-transform origin-center"
          style={{ width: `${Math.round(zoom * 100)}%`, maxWidth: zoom <= 1 ? '1160px' : 'none' }}
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      </div>
    </div>
  );
}
