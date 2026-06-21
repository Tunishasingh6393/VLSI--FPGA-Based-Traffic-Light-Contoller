import React from 'react';
import { Cpu, Milestone, Footprints, ClipboardList, Info } from 'lucide-react';

export default function DocumentationTabs() {
  const [activeTab, setActiveTab] = React.useState<string>('concepts');

  const tabs = [
    { id: 'concepts', label: 'Design Concepts', icon: Cpu },
    { id: 'architecture', label: 'Block Architecture', icon: Milestone },
    { id: 'roadmap', label: '10-Phase Roadmap', icon: ClipboardList },
    { id: 'hardware', label: 'Vivado & Board Steps', icon: Footprints },
  ];

  return (
    <div className="flex flex-col bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl w-full" id="curated-docs-tabs">
      <div className="flex border-b border-slate-800 overflow-x-auto gap-2 pb-2 mb-6 scrollbar-none">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 text-xs md:text-sm font-semibold px-4 py-2 rounded-lg cursor-pointer whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-bold'
                  : 'text-slate-400 hover:text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'concepts' && (
        <div className="space-y-6 text-xs md:text-sm text-slate-300">
          <div>
            <h5 className="font-display font-bold text-base text-slate-100 mb-2">FPGA digital design concepts</h5>
            <p className="leading-relaxed text-slate-400">
              A <strong>Traffic Light Controller (TLC)</strong> is a classical real-time digital system demonstrating finite-state machine sequencing, timing-delay subdivisions, signal interlocks, and asynchronous input conditioning. Designing it on an FPGA (Field Programmable Gate Array) allows us to build hardware-level logic gates that run concurrently, completely bypassing operating system overhead and latency.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <h6 className="font-mono text-cyan-400 font-bold text-xs mb-1.5 uppercase">1. Single-Clock Domain Timing (clk_en)</h6>
              <p className="text-slate-400 text-xs leading-relaxed">
                Using gated or divided clocks on FPGA flip-flops violates synchronous routing criteria, leading to massive clock skew. To preserve timing safety, we build a **Clock-Enable Divider** that generates a low-frequency 10 Hz enable strobe pulse ('tick') lasting exactly one clock cycle. This strobe gates register updates while letting all components stay synchronous to the master 50 MHz crystal clock.
              </p>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <h6 className="font-mono text-cyan-400 font-bold text-xs mb-1.5 uppercase">2. Address-Bounce Filter & Metastability Sync</h6>
              <p className="text-slate-400 text-xs leading-relaxed">
                External mechanical button clicks are asynchronous, violating setup/hold times of internal logic blocks and triggering **metastability**.
                To solve this, our design applies a **dual-stage flip-flop synchronizer** followed by an integration accumulator counter. An input signal must remain stable for multiple cycles before propagating to the state controller, filtering spikes.
              </p>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <h6 className="font-mono text-cyan-400 font-bold text-xs mb-1.5 uppercase">3. Safe Moore State Machine Layout</h6>
              <p className="text-slate-400 text-xs leading-relaxed">
                Our traffic controller implements a **Moore State Machine**. Because state outputs depend solely on register values, output transitions are cleanly aligned with clock cycles. This eliminates glitches in active vehicular phases, which could otherwise declare illegal green/yellow combinations and endanger local motorists.
              </p>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <h6 className="font-mono text-cyan-400 font-bold text-xs mb-1.5 uppercase">4. Verification & Hardware Constraints</h6>
              <p className="text-slate-400 text-xs leading-relaxed">
                To guarantee safety, we write a self-checking testbench driving multiple scenarios (pedestrian calls, emergency preemptions, night bleeps). The testbench includes **safety assertions** to immediately flag illegal states. Physical design then maps these to safe pins on a board using physical constraints (.xdc or .pcf files).
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'architecture' && (
        <div className="space-y-6 text-xs md:text-sm text-slate-300 font-sans">
          <div>
            <h5 className="font-display font-bold text-base text-slate-100 mb-2">Systems Level Block Architecture</h5>
            <p className="text-slate-400 leading-relaxed mb-4">
              The project is structured hierarchically. The wrapper module <code>top.v</code> receives raw clocks and switches, conditions them, handles FSM processing, and updates LED drivers.
            </p>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-900 overflow-x-auto">
            <pre className="text-[10px] text-cyan-400 font-mono leading-tight whitespace-pre select-text">
{`=============================================================================
                       TOP wrapper (top.v)
=============================================================================

                   +-------------------------------------------------+
                   |                                                 |
  clk_50m  ------> |     +-------------------------------------+     |
                   |     |           clk_en.v (DIV)            |     |
  rst_btn  ------> |     |   (Generates 10 Hz synchronous tick) |     |
                   |     +------------------+------------------+     |
                   |                        |                        |
                   |                        | tick_10hz              |
                   |                        v                        |
                   |     +-------------------------------------+     |
  veh_ns_raw ----> |     |                                     |     |
  veh_ew_raw ----> |     |        debounce_sync.v              |     |
  ped_btn_raw ---> |     | (Double-Flop Sync + Bounce Filters) |     |
  emerg_raw -----> |     +------------------+------------------+     |
  night_raw -----> |                        |                        |
                   |                        | stable inputs          |
                   |                        v                        |
                   |     +-------------------------------------+     |
                   |     |          traffic_fsm.v (FSM)        |     |
                   |     |                                     |     |
                   |     |    +---------------------------+    |     |
                   |     |    |        timer.v            |    |     | ---> NS_R / Y / G
                   |     |    | (Low-level Ticks Counter) |    |     | ---> EW_R / Y / G
                   |     |    +---------------------------+    |     | ---> PED_WALK / DONT
                   |     +-------------------------------------+     |
                   +-------------------------------------------------+`}
            </pre>
          </div>

          <div>
            <h5 className="font-display font-bold text-[13px] text-slate-100 mt-4 mb-2">FSM Binary Output Encodings</h5>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono border-collapse border border-slate-800 text-left">
                <thead>
                  <tr className="bg-slate-950 text-cyan-400 border-b border-slate-800">
                    <th className="p-2 border-r border-slate-800">State Code (ID)</th>
                    <th className="p-2 border-r border-slate-800">State Name</th>
                    <th className="p-2 border-r border-slate-800">North-South Lanes (R-Y-G)</th>
                    <th className="p-2 border-r border-slate-800">East-West Lanes (R-Y-G)</th>
                    <th className="p-2">Pedestrian Walk / Dont</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850">
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd0</td>
                    <td className="p-2 border-r border-slate-800">S_NS_G</td>
                    <td className="p-2 border-r border-slate-800 text-emerald-400">0 - 0 - 1 (GREEN)</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 text-red-500">DONT_WALK (1)</td>
                  </tr>
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd1</td>
                    <td className="p-2 border-r border-slate-800">S_NS_Y</td>
                    <td className="p-2 border-r border-slate-800 text-amber-500">0 - 1 - 0 (YELLOW)</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 text-red-500">DONT_WALK (1)</td>
                  </tr>
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd2</td>
                    <td className="p-2 border-r border-slate-800">S_ALL_RED1</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 text-red-500">DONT_WALK (1)</td>
                  </tr>
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd3</td>
                    <td className="p-2 border-r border-slate-800">S_EW_G</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 border-r border-slate-800 text-emerald-400">0 - 0 - 1 (GREEN)</td>
                    <td className="p-2 text-red-500">DONT_WALK (1)</td>
                  </tr>
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd4</td>
                    <td className="p-2 border-r border-slate-800">S_EW_Y</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 border-r border-slate-800 text-amber-500">0 - 1 - 0 (YELLOW)</td>
                    <td className="p-2 text-red-500">DONT_WALK (1)</td>
                  </tr>
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd5</td>
                    <td className="p-2 border-r border-slate-800">S_ALL_RED2</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 text-red-500">DONT_WALK (1)</td>
                  </tr>
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd6</td>
                    <td className="p-2 border-r border-slate-800">S_PED_WALK</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 text-emerald-400">WALK_ACTIVE (1)</td>
                  </tr>
                  <tr className="hover:bg-slate-950/20">
                    <td className="p-2 border-r border-slate-800 text-cyan-400">4'd8</td>
                    <td className="p-2 border-r border-slate-800">S_EMERG_ALL_RED</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 border-r border-slate-800 text-red-500">1 - 0 - 0 (RED)</td>
                    <td className="p-2 text-red-500">DONT_WALK (1)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'roadmap' && (
        <div className="space-y-4 text-xs md:text-sm text-slate-300">
          <h5 className="font-display font-bold text-base text-slate-100 mb-2">10-Phase Project Implementation roadmap</h5>
          <div className="space-y-3">
            {[
              { phase: 'Phase 1: Tool Setup & Setup Specs', d: 'Configure Icarus Verilog or Xilinx Vivado on local workstation. Set clock variables and compile files.' },
              { phase: 'Phase 2: FSM Timing Transitions state diagrams', d: 'Draft visual state transition path loops. Group safety clearing states before Green transitions.' },
              { phase: 'Phase 3: Module Logic partitioning', d: 'Organize design into distinct leaf blocks: timers, clocking enables, filters, and controller FSM.' },
              { phase: 'Phase 4: Parameterized Clock Divider verification', d: 'Ensure clk_en produces single-cycle enable pulses mapped synchronously to system edge controls.' },
              { phase: 'Phase 5: Output Signal structures', d: 'Map FSM current status outputs to vehicular Red-Yellow-Green and pedestrian Walk signals.' },
              { phase: 'Phase 6: Automated Self-Checking Testbench creation', d: 'Build stimulus wrappers with self-asserting check blocks flagging dual-green collisions.' },
              { phase: 'Phase 7: Logic Simulation & wave tracing runtime', d: 'Simulate waveforms in GTKWave or ModelSim, verifying emergency preempt routines.' },
              { phase: 'Phase 8: FPGA Target Constraints writing', d: 'Write .xdc or .pcf constraint files detailing boards led indicator pin addresses.' },
              { phase: 'Phase 9: Compilation, Synthesis & static timing reports', d: 'Compile using Yosys or Vivado. Analyze register usage, gate mappings, and timing closure margin.' },
              { phase: 'Phase 10: Git Publication & Portfolio hosting', d: 'Deploy code files, screenshots, wave diagrams, and reports to GitHub repository.' },
            ].map((p, pIdx) => (
              <div key={pIdx} className="bg-slate-950 p-3 rounded-lg border border-slate-850 flex items-start gap-2">
                <span className="bg-cyan-500/10 text-cyan-400 font-mono text-[10px] w-6 h-6 rounded-full flex items-center justify-center border border-cyan-500/20 shrink-0 font-bold">
                  {pIdx + 1}
                </span>
                <div>
                  <span className="block font-semibold text-xs text-slate-200">{p.phase}</span>
                  <span className="text-[11px] text-slate-400 font-sans">{p.d}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'hardware' && (
        <div className="space-y-4 text-xs md:text-sm text-slate-300">
          <h5 className="font-display font-bold text-base text-slate-100 mb-2">Physical Board Mapping & Programming (Vivado)</h5>
          
          <div className="bg-slate-950/40 border border-slate-800 p-4 rounded-xl flex items-start gap-3">
            <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-xs font-bold font-mono text-cyan-400 uppercase">Step-by-Step FPGA synthesis handbook</span>
              <p className="text-slate-400 text-xs leading-relaxed">
                If you have access to a real development board, follow these steps to deploy and test the traffic controller:
              </p>
            </div>
          </div>

          <ol className="list-decimal pl-5 space-y-3.5 text-xs text-slate-300 leading-relaxed">
            <li>
              <strong>Create a New Project in Vivado:</strong> Launch Vivado, customize project name to <code>FPGA_Traffic_Light_Controller</code>, select RTL Project as template, and target card <code>Artix-7 Nexey A7-100T</code> (part: <code>xc7a100tcsg324-1</code>).
            </li>
            <li>
              <strong>Import RTL Source Files:</strong> Add all Verilog code modules (<code>params.vh</code>, <code>clk_en.v</code>, <code>debounce_sync.v</code>, <code>timer.v</code>, <code>traffic_fsm.v</code>, <code>top.v</code>) as design files. Ensure <code>params.vh</code> is imported as 'Global Header'.
            </li>
            <li>
              <strong>Import Constraint File:</strong> Under Constraints section, add a new file and copy content of <code>top_nexys_a7.xdc</code>. This maps input clock and LED indicators.
            </li>
            <li>
              <strong>Run Synthesis:</strong> Click 'Run Synthesis' in the Flow Navigator. This parses Verilog syntax and translates RTL logic into hardware LUT primitives. Inspect synthesis logic logs for errors.
            </li>
            <li>
              <strong>Run Implementation:</strong> Click 'Run Implementation'. This maps, places, and routes circuit gates to minimize wiring delays. Verify that "Timing Constraints" are fully met with positive slack.
            </li>
            <li>
              <strong>Generate Bitstream:</strong> Select 'Generate Bitstream'. Vivado compiles the routed gates configuration into a binary <code>top.bit</code>.
            </li>
            <li>
              <strong>Program the FPGA:</strong> Connect your Nexys A7 board to your PC via Micro-USB. Turn on power, open Hardware Manager, choose 'Auto Connect', select your Artix-7 target, right-click, select 'Program Device', and navigate to your <code>top.bit</code> file.
            </li>
            <li>
              <strong>Operate and Test:</strong>
              <ul className="list-disc pl-5 mt-1 text-[11px] text-slate-400 space-y-1">
                <li><strong>LEDs LD0, LD1, LD2:</strong> Display NS Lane lights (Green, Yellow, Red).</li>
                <li><strong>LEDs LD3, LD4, LD5:</strong> Display EW Lane lights (Green, Yellow, Red).</li>
                <li><strong>LEDs LD6, LD7:</strong> Display Pedestrian walking outputs (Green = WALK, Red = DONT-WALK).</li>
                <li><strong>Center Button (BTNC):</strong> Push to trigger pedestrian crossing requests.</li>
                <li><strong>Slide Switch SW2:</strong> Flick ON to trigger absolute Emergency RED preemption.</li>
                <li><strong>Slide Switch SW3:</strong> Flick ON to make lights blink in low-power Night Warning Flash.</li>
              </ul>
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
