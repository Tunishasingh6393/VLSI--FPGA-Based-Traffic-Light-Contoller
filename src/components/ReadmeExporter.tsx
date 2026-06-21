import React from 'react';
import { Copy, Check, Download, Github, BookOpen } from 'lucide-react';

export default function ReadmeExporter() {
  const [copied, setCopied] = React.useState(false);

  const readmeContent = `# FPGA-Based Parameterizable Traffic Light Controller

[![Language](https://img.shields.io/badge/Language-Verilog%20%2F%20SystemVerilog-blue.svg)](https://en.wikipedia.org/wiki/Verilog)
[![FPGA Target](https://img.shields.io/badge/FPGA-Xilinx%20Artix--7%20%7C%20iCE40-purple.svg)](#)
[![Simulation](https://img.shields.io/badge/Simulation-Icarus%20Verilog%25/ModelSim-green.svg)](#)
[![Linter](https://img.shields.io/badge/Linter-Verilator-orange.svg)](#)
[![License](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)

A complete, industry-oriented digital design and verification project for a **Parameterizable 4-Way Traffic Light Controller (TLC) with safe state interlocks, multi-stage input conditioners, and low-skew clocking.** This repository is structured to fulfill modern VLSI engineering standards, serving as solid proof-of-work for digital design portfolios.

---

## 🚀 Key Architectural Features

- **Double-Flop Synchronizers:** Resolves metastability for raw, asynchronous user inputs (pedestrian push button, emergency switches, sensor loops).
- **Contact Debounce Integration:** Employs low-pass temporal integration counters to filter mechanical switch contact bounces completely.
- **Clock-Enable Divider:** Conserves power and minimizes clock-skew by driving logic updates via 10 Hz strobe cycles, completely avoiding generated/gated clock networks onto FFs.
- **Robust 10-State Moore FSM:** Fully parameterizable phase sequences equipped with explicit transition buffers (\`S_ALL_RED1\`, \`S_ALL_RED2\`) to protect vehicular safety lanes.
- **Preemption & Warning Modes:** Incorporates a level-sensitive Emergency Vehicle priority override (forces absolute RED) and dynamic low-power Night Warning Flash routines (blinking Yellow on mains, blinking Red on sides).
- **Self-Checking Verification:** Automated testbench checking safety assertions synchronously on clock edges to prove conflicting greens are mathematically impossible.

---

## 📁 Repository Directory Structure

\`\`\`text
FPGA-Traffic-Light-Controller/
│
├── rtl/                          # Synthesizable RTL Verilog Models
│   ├── params.vh                 # Timing intervals centralization block
│   ├── clk_en.v                  # 10 Hz Clock enable pulse generator
│   ├── debounce_sync.v           # Metastability synchronizer & debouncer
│   ├── timer.v                   # Programmable down-counter manager 
│   ├── traffic_fsm.v             # Primary Moore State Machine core logic
│   └── top.v                     # Complete physical wrapper integration
│   
├── tb/                           # Verification Testbenches
│   └── traffic_tb.v              # Automated self-checking verification testbench
│   
├── constraints/                  # Physical Board Pin Mapping Constraints
│   ├── top_nexys_a7.xdc          # Pinout constraints map for Digilent Nexys A7
│   └── top_ice40.pcf             # PCF configuration mapping for iCE40 FPGAs
│   
├── simulation/                   # Simulation Tool Configurations & Scripts
│   └── testbench_run.sh          # Sim compilation shell scripts
│
├── waveforms/                    # Logic Analyzer Waveform Captures
│   └── traffic_sim.vcd           # Output digital waveform dump file
│
├── images/                       # Architectural Drawings & Portfolio Graphics
│   ├── board_layout.png          # Physical I/O switch assignment layout
│   └── fsm_architecture.png      # Hardware block schematics
│
├── reports/                      # Synthesis, Timing & Verification Logs
│   ├── synthesis_report.txt      # Gate level report output
│   └── timing_sta.txt            # Static Timing Analysis (STA) constraint checks
│
├── docs/                         # Technical Spec Manuals & Lab Notebooks
│   └── specifications.pdf        # FSM state space specifications handbook
│
├── README.md                     # Engineering Project Overview Handbook
└── .gitignore                    # Build artifact and VCD exclude rules
\`\`\`

---

## ⚙️ FSM Controller Transition Protocol

The controller uses an explicit **Moore FSM Model** (10-state binary mapping). State movements are regulated by programmable counter variables:

\`\`\`text
                 +-------------+
                 |   S_NS_G    | <-------------+
                 | (NS_Green)  |               |
                 +------+------+               |
                        |                      |
                        | veh_ew / ped         |
                        v                      |
                 +-------------+               |
                 |   S_NS_Y    |               |
                 | (NS_Yellow) |               |
                 +------+------+               | T_clear done
                        |                      |
                        | T_Y done             |
                        |                      |
                 +------+------+        +------+------+
                 | S_ALL_RED1  | ---->  | S_PED_CLEAR |
                 | (Safe Red)  |        | (Ped Clear) |
                 +---+-----+---+        +------+------+
                     |     |                   ^
      ped_req latched|     | no ped            |
                     |     v                   | T_walk done
                     | +--------+       +------+------+
                     | | S_EW_G |       |  S_PED_WALK |
                     | | (EW_G) |       | (Ped Walk)  |
                     | +---+----+       +------+------+
                     |     |                   ^
                     |     | veh_ns / ped      | ped_req latched
                     v     v                   | (on exit path)
                 +---------+----+              |
                 |  S_ALL_RED2  | -------------+
                 |  (Safe Red)  |
                 +--------------+
\`\`\`

---

## 🖥️ RTL Logic Gate Level Architecture Schematics

Below is the synthesizable gate-level design flow implemented inside the top-wrapper (\`rtl/top.v\`):

\`\`\`text
                                      +------------------------------------+
                                      |             Timer Core             |
                                      |  +------------------------------+  |
                                      |  | Updates when FSM transition   |  |
                                      |  +------------------------------+  |
                                      +--------^-----------------+---------+
                                               |                 |
Asynchronous                                   | load            | done
Inputs                                         |                 v
ped_btn_raw  ----> [ Debouncer ]  ------------+-------------> [ FSM ] --------> NS Roads Red/Yellow/Green
veh_ns_raw   ----> [   & Sync  ]  =========================> [ State ] --------> EW Roads Red/Yellow/Green
veh_ew_raw   ----> [ Dual Flop ]  =========================> [ Machine] -------> Walk / Don't Walk Indicators
                                                                 ^
                                                                 | clk_en (10Hz)
Primary Clock ---> [ Clock Enable Divider ] ---------------------+
(100 MHz oscillator)
\`\`\`

---

## 📊 Timing Diagram Waveform Diagram Profile

Perfect timeline alignment verifying cross-road lock protection (All-Red clearance period):

\`\`\`text
Clock (10Hz)     _||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_
State            S_NS_G ---->< S_NS_Y >< S_ALL_RED1 ><     S_EW_G     >< S_EW_Y >< S_ALL_RED2
NS Signal Output  GREEN       YELLOW       RED              RED            RED       RED
EW Signal Output   RED         RED         RED             GREEN          YELLOW     RED
Pedestrian Latch   [   OFF   ]===========================================>[    LATCHED    ]   
\`\`\`

---

## 🛠️ Simulation & Verification Instructions

### Method A: Icarus Verilog + GTKWave (Open-Source Workflow)

1. Ensure \`iverilog\` and \`gtkwave\` are installed.
2. Compile and synthesize the testbench:
   \`\`\`bash
   iverilog -o sim.vvp rtl/clk_en.v rtl/debounce_sync.v rtl/timer.v rtl/traffic_fsm.v rtl/top.v tb/traffic_tb.v
   \`\`\`
3. Run the compiled VVP logic simulation to check assertions:
   \`\`\`bash
   vvp sim.vvp
   \`\`\`
4. View the recorded timing waves on logic analyzer traces:
   \`\`\`bash
   gtkwave waveforms/traffic_sim.vcd
   \`\`\`

### Method B: ModelSim / QuestaSim (Standard Desktop Tools)

1. Launch ModelSim and construct a New Project.
2. Add all synthesizable models from \`rtl/\` and the testbench file inside \`tb/\`.
3. Compile all designs.
4. Execute simulation on module \`traffic_tb\`.
5. Insert outputs to Waves view: \`add wave -r /*\`. Run simulation for \`200ms\`.

---

## 🚀 FPGA Hardware Synthesis & Deployment

1. Create a raw HDL Project targeting your board (such as the target **Digilent Nexys A7-100T**).
2. Load all module files residing under \`rtl/\`. Define \`params.vh\` as a global design header.
3. Incorporate the constraints configuration mapper file \`constraints/top_nexys_a7.xdc\`.
4. Click **Run Synthesis** inside Vivado to map logic gates.
5. Click **Run Implementation** to verify setup/hold Static Timing Analysis limits.
6. Generate bitstream file (e.g. \`top.bit\`).
7. Open Hardware Manager and program the connected FPGA card.

---

## 📜 Licensing
This project is open-sourced under the terms of the MIT License - see [LICENSE](LICENSE) for details.
`;

  const handleCopy = () => {
    navigator.clipboard.writeText(readmeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([readmeContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'README.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl w-full" id="readme-exporter-dock">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="bg-cyan-500/10 p-2 rounded-lg border border-cyan-500/20">
            <Github className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h4 className="font-display font-semibold text-lg text-slate-200">
              Interactive GitHub README Generator
            </h4>
            <p className="text-xs text-slate-400">
              Export a robust, professionally-formatted <code>README.md</code> to represent your portfolio on GitHub.
            </p>
          </div>
        </div>

        <div className="flex gap-2 w-full md:w-auto">
          <button
            onClick={handleCopy}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs px-3 py-2 rounded-lg border border-slate-700 font-semibold cursor-pointer transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copy README Source' : 'Copy README.md'}</span>
          </button>
          <button
            onClick={handleDownload}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs px-3 py-2 rounded-lg font-semibold cursor-pointer transition"
          >
            <Download className="w-4 h-4" />
            <span>Download README.md</span>
          </button>
        </div>
      </div>

      <div className="bg-slate-950 p-5 rounded-xl border border-slate-900 overflow-y-auto max-h-[380px] text-slate-300">
        <div className="flex justify-between items-center mb-3 text-[10px] font-mono text-slate-500">
          <span>MARKDOWN PREVIEW</span>
          <span>MIT LICENSE MAPPED</span>
        </div>
        <pre className="text-xs text-slate-400 font-mono leading-5 whitespace-pre-wrap select-text">
          {readmeContent}
        </pre>
      </div>
    </div>
  );
}
