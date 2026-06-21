import React from 'react';
import { FsmState } from '../types';

interface FsmGraphProps {
  currentState: FsmState;
}

interface StateNode {
  id: FsmState;
  label: string;
  x: number;
  y: number;
  color: string;
  description: string;
}

export default function FsmGraph({ currentState }: FsmGraphProps) {
  // Define positions for our states inside a 480x280 coordinate plane
  const nodes: StateNode[] = [
    { id: 'S_NS_G', label: 'NS GREEN\n(S0)', x: 90, y: 50, color: 'border-emerald-500 text-emerald-400 bg-emerald-950/40', description: 'NS Main green light active. Holds for min green, checking for demand extensions.' },
    { id: 'S_NS_Y', label: 'NS YELLOW\n(S1)', x: 210, y: 50, color: 'border-amber-500 text-amber-500 bg-amber-950/40', description: 'NS clearances. Active for yellow warning constant (3s) to clear the intersection.' },
    { id: 'S_ALL_RED1', label: 'ALL RED 1\n(S2)', x: 330, y: 50, color: 'border-red-500 text-red-500 bg-red-950/40', description: 'Transitional safety clear period. Checks if ped request is latched to divert to Ped Walk.' },
    
    { id: 'S_EW_G', label: 'EW GREEN\n(S3)', x: 330, y: 180, color: 'border-emerald-500 text-emerald-400 bg-emerald-950/40', description: 'EW Side road green light active. Holds for min green, checking for main return.' },
    { id: 'S_EW_Y', label: 'EW YELLOW\n(S4)', x: 210, y: 180, color: 'border-amber-500 text-amber-500 bg-amber-950/40', description: 'EW clearances. Active for yellow warning constant (3s) sebelum all-red.' },
    { id: 'S_ALL_RED2', label: 'ALL RED 2\n(S5)', x: 90, y: 180, color: 'border-red-500 text-red-500 bg-red-950/40', description: 'Clearance period prior to main green. Diverts to Ped Walk if requested.' },
    
    { id: 'S_PED_WALK', label: 'PED WALK\n(S6)', x: 440, y: 115, color: 'border-sky-500 text-sky-400 bg-sky-950/40', description: 'Pedestrian WALK signal active. All vehicular paths forced Red.' },
    { id: 'S_PED_CLEAR', label: 'PED CLEAR\n(S7)', x: 210, y: 115, color: 'border-teal-500 text-teal-400 bg-teal-950/40', description: 'Final pedestrian clearance block to safely flush crosswalks prior to vehicle start.' },

    { id: 'S_EMERG_ALL_RED', label: 'EMERGENCY\n(S8)', x: 90, y: 115, color: 'border-red-600 text-red-400 bg-red-950/80 font-bold animate-pulse', description: 'Emergency pre-emption. Immediate absolute red on all Approaches. Holds until clear.' },
    { id: 'S_NIGHT_FLASH', label: 'NIGHT FLASH\n(S9)', x: 210, y: 245, color: 'border-purple-500 text-purple-400 bg-purple-950/40', description: 'Nighttime safety configuration. Flashing Yellow on main road, flashing Red on side.' },
  ];

  const arrowDefs = [
    // Core cycle loop
    { from: 'S_NS_G', to: 'S_NS_Y', label: 'veh_ew / ped' },
    { from: 'S_NS_Y', to: 'S_ALL_RED1', label: 'T_Y done' },
    { from: 'S_ALL_RED1', to: 'S_EW_G', label: 'no ped' },
    { from: 'S_EW_G', to: 'S_EW_Y', label: 'veh_ns / ped' },
    { from: 'S_EW_Y', to: 'S_ALL_RED2', label: 'T_Y done' },
    { from: 'S_ALL_RED2', to: 'S_NS_G', label: 'no ped' },

    // Pedestrian path
    { from: 'S_ALL_RED1', to: 'S_PED_WALK', label: 'ped_req' },
    { from: 'S_ALL_RED2', to: 'S_PED_WALK', label: 'ped_req' },
    { from: 'S_PED_WALK', to: 'S_PED_CLEAR', label: 'T_walk done' },
    { from: 'S_PED_CLEAR', to: 'S_NS_G', label: 'T_clear done' },
  ];

  const getCoordinates = (id: FsmState) => {
    const node = nodes.find((n) => n.id === id);
    return node ? { x: node.x, y: node.y } : { x: 0, y: 0 };
  };

  const activeNode = nodes.find((n) => n.id === currentState);

  return (
    <div className="flex flex-col bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl w-full" id="fsm-grapher">
      <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping"></div>
          <h4 className="font-display font-semibold text-sm text-slate-300">
            FSM Controller State Transition Map
          </h4>
        </div>
        <span className="text-[10px] font-mono text-slate-500">Moore FSM Protocol</span>
      </div>

      {/* SVG Canvas for State Nodes & Arrows */}
      <div className="relative w-full overflow-x-auto bg-slate-950/60 rounded-xl p-2 border border-slate-900 mb-4">
        <div className="min-w-[460px] aspect-[460/260]">
          <svg className="w-full h-full" viewBox="0 0 500 270">
            {/* Arrow Marker Definitions */}
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="26"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
              </marker>
              <marker
                id="active-arrow"
                viewBox="0 0 10 10"
                refX="26"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
              </marker>
            </defs>

            {/* Static transition lines */}
            {arrowDefs.map((arr, i) => {
              const start = getCoordinates(arr.from as FsmState);
              const end = getCoordinates(arr.to as FsmState);
              const isActive = (currentState === arr.from && activeNode?.id !== arr.to);
              
              const isPedBranch = arr.from === 'S_ALL_RED1' && arr.to === 'S_PED_WALK';
              const isPedReturn = arr.from === 'S_PED_CLEAR' && arr.to === 'S_NS_G';

              // Adjust paths to look neat
              let dPath = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
              if (isPedReturn) {
                // Curved return path
                dPath = `M ${start.x} ${start.y} Q 150 140 ${end.x} ${end.y}`;
              }

              return (
                <g key={i}>
                  <path
                    d={dPath}
                    fill="none"
                    stroke={isActive ? '#22d3ee' : '#334155'}
                    strokeWidth={isActive ? '2' : '1.5'}
                    markerEnd={isActive ? 'url(#active-arrow)' : 'url(#arrow)'}
                    className="transition-colors duration-300"
                  />
                  <text
                    x={isPedReturn ? 150 : (start.x + end.x) / 2}
                    y={isPedReturn ? 120 : (start.y + end.y) / 2 - 4}
                    fill={isActive ? '#22d3ee' : '#475569'}
                    fontSize="7"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {arr.label}
                  </text>
                </g>
              );
            })}

            {/* Global Pre-emption Override indicators (Visual hints) */}
            <g opacity="0.15">
              <line x1="250" y1="20" x2="90" y2="105" stroke="#fff" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="250" y1="20" x2="210" y2="235" stroke="#fff" strokeWidth="1" strokeDasharray="3 3" />
              <text x="50" y="95" fill="#94a3b8" fontSize="6" fontFamily="monospace">Any State + [emerg] -&gt; S8</text>
              <text x="310" y="255" fill="#94a3b8" fontSize="6" fontFamily="monospace">Any State + [night] -&gt; S9</text>
            </g>

            {/* Render Nodes */}
            {nodes.map((node) => {
              const isActive = currentState === node.id;
              return (
                <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                  {/* Glowing halo for active node */}
                  {isActive && (
                    <circle
                      cx="0"
                      cy="0"
                      r="29"
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2.5"
                      className="animate-ping"
                      opacity="0.4"
                    />
                  )}
                  {/* Outer circle */}
                  <circle
                    cx="0"
                    cy="0"
                    r="24"
                    fill={isActive ? '#0f172a' : '#020617'}
                    stroke={isActive ? '#22d3ee' : '#475569'}
                    strokeWidth={isActive ? '2.5' : '1.5'}
                    className="transition-all duration-300"
                  />
                  {/* ID abbreviation text */}
                  {node.label.split('\n').map((line, lIdx) => (
                    <text
                      key={lIdx}
                      x="0"
                      y={lIdx === 0 ? -1 : 9}
                      fill={isActive ? '#22d3ee' : '#94a3b8'}
                      fontSize="7"
                      fontWeight={isActive ? 'bold' : 'normal'}
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Explanatory Node State Box */}
      {activeNode && (
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-xs font-bold font-mono tracking-tight text-slate-300">
              Active State ID: <span className="text-cyan-400 font-bold">{activeNode.id}</span>
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              Binary Mapped: {nodes.indexOf(activeNode).toString(2).padStart(4, '0')}
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed font-sans">
            {activeNode.description}
          </p>
        </div>
      )}
    </div>
  );
}
