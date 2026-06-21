import React from 'react';
import { FsmState } from '../types';

export interface TracePoint {
  id: number;
  timeLabel: string;
  clk: boolean;
  tick: boolean;
  state: FsmState;
  nsLight: 'GREEN' | 'YELLOW' | 'RED';
  ewLight: 'GREEN' | 'YELLOW' | 'RED';
  pedWalk: boolean;
  pedBtn: boolean;
  emergency: boolean;
  night: boolean;
}

interface WaveformTracerProps {
  history: TracePoint[];
}

export default function WaveformTracer({ history }: WaveformTracerProps) {
  // We'll render an SVG showing waveforms of the last 15 points
  const pointsToRender = history.slice(-15);
  const totalPoints = pointsToRender.length;

  const width = 500;
  const height = 300;
  const paddingLeft = 100;
  const paddingRight = 10;
  const paddingTop = 20;
  const paddingBottom = 20;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const signalHeight = 22; // Height allocated for each digital wave row
  const rowSpacing = 6;    // Space between signal rows

  // Signals list to layout
  const signals = [
    { label: 'clk_50m', key: 'clk', type: 'digital' },
    { label: 'tick_10hz', key: 'tick', type: 'digital' },
    { label: 'current_state', key: 'state', type: 'state' },
    { label: 'NS_G / Y / R', key: 'nsLight', type: 'color' },
    { label: 'EW_G / Y / R', key: 'ewLight', type: 'color' },
    { label: 'PED_WALK', key: 'pedWalk', type: 'digital' },
    { label: 'ped_pulse', key: 'pedBtn', type: 'digital' },
    { label: 'emergency', key: 'emergency', type: 'digital' },
    { label: 'night_raw', key: 'night', type: 'digital' },
  ];

  const getX = (index: number) => {
    if (totalPoints <= 1) return paddingLeft;
    return paddingLeft + (index / (15 - 1)) * chartWidth;
  };

  const getRowY = (rowIndex: number) => {
    return paddingTop + rowIndex * (signalHeight + rowSpacing);
  };

  // Build digital signal paths
  const renderDigitalPath = (rowIndex: number, points: TracePoint[], key: keyof TracePoint) => {
    const rowY = getRowY(rowIndex);
    const yHigh = rowY;
    const yLow = rowY + signalHeight;

    if (points.length === 0) return '';

    let path = `M ${getX(0)} ${points[0][key] ? yHigh : yLow}`;

    for (let i = 1; i < points.length; i++) {
      const prevVal = points[i - 1][key];
      const val = points[i][key];
      const xPrev = getX(i - 1);
      const xCurrent = getX(i);

      if (prevVal !== val) {
        // Draw vertical transition edge (90-degree step)
        path += ` L ${xCurrent} ${prevVal ? yHigh : yLow}`;
      }
      path += ` L ${xCurrent} ${val ? yHigh : yLow}`;
    }

    return path;
  };

  // Special fast system clock generator for clk waveform since it toggles high-speed
  const renderClockPath = (rowIndex: number) => {
    const rowY = getRowY(rowIndex);
    const yHigh = rowY;
    const yLow = rowY + signalHeight;

    let path = `M ${paddingLeft} ${yLow}`;
    const steps = 15;
    const cyclesMultiplier = 4; // Toggles per horizontal unit

    for (let i = 0; i < steps; i++) {
      const xStart = getX(i);
      const xEnd = getX(i + 1);
      const stepWidth = xEnd - xStart;
      
      if (isNaN(stepWidth) || stepWidth <= 0) continue;

      for (let c = 0; c < cyclesMultiplier; c++) {
        const cx1 = xStart + (c / cyclesMultiplier) * stepWidth;
        const cxHalf = xStart + ((c + 0.5) / cyclesMultiplier) * stepWidth;
        const cxNext = xStart + ((c + 1) / cyclesMultiplier) * stepWidth;

        path += ` L ${cx1} ${yHigh} L ${cxHalf} ${yHigh} L ${cxHalf} ${yLow} L ${cxNext} ${yLow}`;
      }
    }
    return path;
  };

  return (
    <div className="flex flex-col bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-xl w-full" id="logic-analyzer-tracer">
      <div className="flex justify-between items-center mb-3 border-b border-slate-800 pb-1">
        <h4 className="font-display font-semibold text-sm text-slate-300">
          GTKWave Logic Analyzer Screen (Virtual VCD)
        </h4>
        <span className="text-[10px] bg-slate-950 font-mono text-cyan-400 px-2 py-0.5 rounded border border-cyan-500/20">
          VCD Simulation Active
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[480px]">
          <svg className="w-full h-auto select-none" viewBox="0 0 500 320">
            {/* Grid background rails */}
            {signals.map((_, idx) => {
              const rowY = getRowY(idx);
              return (
                <rect
                  key={idx}
                  x={paddingLeft}
                  y={rowY}
                  width={chartWidth}
                  height={signalHeight}
                  fill="#020617"
                  fillOpacity="0.4"
                  stroke="#1e293b"
                  strokeWidth="0.5"
                />
              );
            })}

            {/* Vertical grid lines representing timing cycles */}
            {Array.from({ length: 15 }).map((_, colIdx) => {
              const xValue = getX(colIdx);
              return (
                <line
                  key={colIdx}
                  x1={xValue}
                  y1={paddingTop - 5}
                  x2={xValue}
                  y2={height - paddingBottom}
                  stroke="#334155"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
              );
            })}

            {/* Signal Names labels on the left rail */}
            {signals.map((sig, idx) => {
              const rowY = getRowY(idx);
              return (
                <g key={sig.label}>
                  <text
                    x={paddingLeft - 10}
                    y={rowY + signalHeight / 2 + 4}
                    fill="#94a3b8"
                    fontSize="10"
                    fontFamily="monospace"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    {sig.label}
                  </text>
                  <line
                    x1={paddingLeft - 6}
                    y1={rowY + signalHeight / 2}
                    x2={paddingLeft}
                    y2={rowY + signalHeight / 2}
                    stroke="#1e293b"
                  />
                </g>
              );
            })}

            {/* Render Waveforms */}
            {signals.map((sig, idx) => {
              const rowY = getRowY(idx);

              if (sig.key === 'clk') {
                return (
                  <path
                    key={sig.key}
                    d={renderClockPath(idx)}
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="1.5"
                  />
                );
              }

              if (sig.type === 'digital') {
                return (
                  <path
                    key={sig.key}
                    d={renderDigitalPath(idx, pointsToRender, sig.key as keyof TracePoint)}
                    fill="none"
                    stroke={sig.key === 'tick' ? '#38bdf8' : sig.key === 'pedWalk' ? '#4ade80' : '#ea580c'}
                    strokeWidth="2"
                  />
                );
              }

              if (sig.type === 'state') {
                return (
                  <g key={sig.key}>
                    {pointsToRender.map((p, pIdx) => {
                      const startX = getX(pIdx);
                      const endX = getX(pIdx + 1);
                      if (pIdx === 14) return null; // Edge boundary
                      return (
                        <g key={pIdx}>
                          <rect
                            x={startX}
                            y={rowY}
                            width={endX - startX}
                            height={signalHeight}
                            fill="#1e1b4b"
                            stroke="#4338ca"
                            strokeWidth="1"
                          />
                          <text
                            x={startX + 4}
                            y={rowY + 14}
                            fill="#cbd5e1"
                            fontSize="8"
                            fontFamily="monospace"
                            className="truncate select-none pointer-events-none"
                          >
                            {p.state.replace('S_', '').substring(0, 7)}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              }

              if (sig.type === 'color') {
                const isNS = sig.key === 'nsLight';
                return (
                  <g key={sig.key}>
                    {pointsToRender.map((p, pIdx) => {
                      const startX = getX(pIdx);
                      const endX = getX(pIdx + 1);
                      if (pIdx === 14) return null;

                      const lightColor = isNS ? p.nsLight : p.ewLight;
                      let fillCol = '#ef4444'; // Red
                      let textCol = '#fee2e2';
                      if (lightColor === 'GREEN') {
                        fillCol = '#10b981';
                        textCol = '#ecfdf5';
                      } else if (lightColor === 'YELLOW') {
                        fillCol = '#f59e0b';
                        textCol = '#fef3c7';
                      }

                      return (
                        <g key={pIdx}>
                          <rect
                            x={startX}
                            y={rowY}
                            width={endX - startX}
                            height={signalHeight}
                            fill={fillCol}
                            fillOpacity="0.8"
                            stroke="#0f172a"
                            strokeWidth="1"
                          />
                          <text
                            x={startX + (endX - startX) / 2}
                            y={rowY + 14}
                            fill={textCol}
                            fontSize="8"
                            fontFamily="monospace"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            {lightColor[0]}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              }

              return null;
            })}

            {/* Horizontal Timeline labels */}
            {pointsToRender.map((p, pIdx) => {
              const xPos = getX(pIdx);
              return (
                <text
                  key={pIdx}
                  x={xPos}
                  y={height - 2}
                  fill="#64748b"
                  fontSize="7"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {p.timeLabel}s
                </text>
              );
            })}
          </svg>
        </div>
      </div>
      <p className="text-[10px] text-slate-500 font-sans mt-2">
        ℹ️ <strong>Analysis note:</strong> Green curves correspond to critical vehicle indicators. The vertical dashed timing rules correspond to ticks driven by <code>clk_en.v</code> logic checking state bounds. No conflicting greens are verified synchronously.
      </p>
    </div>
  );
}
