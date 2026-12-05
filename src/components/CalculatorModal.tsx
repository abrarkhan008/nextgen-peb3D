import { useState } from 'react';
import { Calculator, Delete, Ruler, X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

type CalcTab = 'standard' | 'peb_helper';

function safeEvalMath(expr: string): string {
  const cleaned = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, String(Math.PI))
    .replace(/√\(/g, 'Math.sqrt(')
    .replace(/sin\(/g, 'Math.sin((Math.PI/180)*')
    .replace(/cos\(/g, 'Math.cos((Math.PI/180)*')
    .replace(/tan\(/g, 'Math.tan((Math.PI/180)*');

  if (!/^[0-9+\-*/().\sMathsqrtPIE,]+$/.test(cleaned)) {
    return 'Error';
  }
  try {
    // eslint-disable-next-line no-new-func
    const val = Function(`"use strict"; return (${cleaned});`)() as number;
    if (typeof val !== 'number' || !Number.isFinite(val)) return 'Error';
    return String(Math.round(val * 1_000_000) / 1_000_000);
  } catch {
    return 'Error';
  }
}

export function CalculatorModal({ open, onClose }: Props) {
  const [tab, setTab] = useState<CalcTab>('standard');
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('0');
  const [history, setHistory] = useState<string[]>([]);

  // PEB Helper states
  const [plateL, setPlateL] = useState(550);
  const [plateW, setPlateW] = useState(280);
  const [plateT, setPlateT] = useState(16);
  const [rodDia, setRodDia] = useState(20);
  const [rodLenM, setRodLenM] = useState(6);
  const [slopeRatio, setSlopeRatio] = useState(10);

  if (!open) return null;

  const append = (tok: string) => {
    setExpr((prev) => prev + tok);
  };

  const evaluate = () => {
    if (!expr.trim()) return;
    const out = safeEvalMath(expr);
    setResult(out);
    if (out !== 'Error') {
      setHistory((prev) => [`${expr} = ${out}`, ...prev].slice(0, 8));
      setExpr(out);
    }
  };

  const plateKg = (plateL / 1000) * (plateW / 1000) * (plateT / 1000) * 7850;
  const rodKg = Math.PI * Math.pow(rodDia / 2000, 2) * rodLenM * 7850;
  const slopeDeg = (Math.atan(1 / Math.max(1, slopeRatio)) * 180) / Math.PI;
  const slopeFactor = Math.sqrt(1 + Math.pow(1 / Math.max(1, slopeRatio), 2));

  const keys = [
    ['C', '(', ')', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '%', '='],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-sky-400" />
            <span className="text-sm font-bold text-slate-100">PEB Engineering Calculator</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1.5 bg-slate-950/60 border-b border-slate-800">
          <button
            onClick={() => setTab('standard')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition ${
              tab === 'standard' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Calculator
          </button>
          <button
            onClick={() => setTab('peb_helper')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition inline-flex items-center justify-center gap-1 ${
              tab === 'peb_helper' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            Steel Weight Helpers
          </button>
        </div>

        {tab === 'standard' ? (
          <div className="p-3 space-y-2.5">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-right">
              <input
                type="text"
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') evaluate();
                }}
                placeholder="Type or tap..."
                className="w-full bg-transparent text-right text-xs font-mono text-slate-400 focus:outline-none"
              />
              <div className="text-2xl font-mono font-bold text-sky-300 truncate mt-1">{result}</div>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[
                { label: 'sin', tok: 'sin(' },
                { label: 'cos', tok: 'cos(' },
                { label: 'tan', tok: 'tan(' },
                { label: '√', tok: '√(' },
                { label: 'π', tok: 'π' },
              ].map((fn) => (
                <button
                  key={fn.label}
                  onClick={() => append(fn.tok)}
                  className="py-1.5 text-xs font-mono rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700"
                >
                  {fn.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              {keys.map((row, ri) => (
                <div key={ri} className="grid grid-cols-4 gap-1.5">
                  {row.map((k) => {
                    const isEq = k === '=';
                    const isClear = k === 'C';
                    const isOp = ['÷', '×', '-', '+', '%'].includes(k);
                    return (
                      <button
                        key={k}
                        onClick={() => {
                          if (isClear) {
                            setExpr('');
                            setResult('0');
                          } else if (isEq) {
                            evaluate();
                          } else if (k === '%') {
                            append('/100');
                          } else {
                            append(k);
                          }
                        }}
                        className={`py-2.5 rounded-xl font-mono text-sm font-semibold transition border ${
                          isEq
                            ? 'bg-sky-600 hover:bg-sky-500 text-white border-sky-400'
                            : isClear
                            ? 'bg-rose-950/70 hover:bg-rose-900 text-rose-300 border-rose-800'
                            : isOp
                            ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                            : 'bg-slate-950 hover:bg-slate-800 text-slate-100 border-slate-800'
                        }`}
                      >
                        {k}
                      </button>
                    );
                  })}
                </div>
              ))}
              <button
                onClick={() => setExpr((prev) => prev.slice(0, -1))}
                className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs inline-flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <Delete className="w-3.5 h-3.5" />
                Backspace
              </button>
            </div>

            {history.length > 0 && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2 max-h-24 overflow-y-auto space-y-0.5">
                {history.map((h, i) => (
                  <div key={i} className="text-[11px] font-mono text-slate-400 truncate">
                    {h}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-3 space-y-3 text-xs">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
              <div className="font-semibold text-sky-300">Steel Plate Weight (7,850 kg/m³)</div>
              <div className="grid grid-cols-3 gap-1.5">
                <label className="text-[10px] text-slate-400">
                  L (mm)
                  <input
                    type="number"
                    value={plateL}
                    onChange={(e) => setPlateL(Number(e.target.value) || 0)}
                    className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs font-mono text-white"
                  />
                </label>
                <label className="text-[10px] text-slate-400">
                  W (mm)
                  <input
                    type="number"
                    value={plateW}
                    onChange={(e) => setPlateW(Number(e.target.value) || 0)}
                    className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs font-mono text-white"
                  />
                </label>
                <label className="text-[10px] text-slate-400">
                  Thk (mm)
                  <input
                    type="number"
                    value={plateT}
                    onChange={(e) => setPlateT(Number(e.target.value) || 0)}
                    className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs font-mono text-white"
                  />
                </label>
              </div>
              <div className="text-right font-mono font-bold text-emerald-300">
                Weight = {plateKg.toFixed(2)} kg / plate
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
              <div className="font-semibold text-amber-300">Round Bar / Anchor / Sag Rod Weight</div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] text-slate-400">
                  Dia (mm)
                  <input
                    type="number"
                    value={rodDia}
                    onChange={(e) => setRodDia(Number(e.target.value) || 0)}
                    className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs font-mono text-white"
                  />
                </label>
                <label className="text-[10px] text-slate-400">
                  Length (m)
                  <input
                    type="number"
                    value={rodLenM}
                    onChange={(e) => setRodLenM(Number(e.target.value) || 0)}
                    className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs font-mono text-white"
                  />
                </label>
              </div>
              <div className="text-right font-mono font-bold text-emerald-300">
                Weight = {rodKg.toFixed(2)} kg ({(rodKg / Math.max(0.01, rodLenM)).toFixed(3)} kg/m)
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
              <div className="font-semibold text-purple-300">Roof Slope 1 : N → Angle &amp; Length Factor</div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">1 :</span>
                <input
                  type="number"
                  value={slopeRatio}
                  min={2}
                  onChange={(e) => setSlopeRatio(Number(e.target.value) || 10)}
                  className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white"
                />
                <span className="font-mono text-sky-300 ml-auto">
                  {slopeDeg.toFixed(2)}° · ×{slopeFactor.toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
