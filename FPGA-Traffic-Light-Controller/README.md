# FPGA-Based Parameterizable 4-Way Traffic Light Controller (TLC)

[![Language](https://img.shields.io/badge/Language-Verilog%20%2F%2520SystemVerilog-blue.svg)](https://en.wikipedia.org/wiki/Verilog)
[![FPGA Target](https://img.shields.io/badge/FPGA-Xilinx%20Artix--7%2520%7C%20iCE40-purple.svg)](#)
[![Simulation](https://img.shields.io/badge/Simulation-Icarus%20Verilog%20%7C%20ModelSim-green.svg)](#)
[![Linter](https://img.shields.io/badge/Linter-Verilator-orange.svg)](#)
[![License](https://img.shields.io/badge/License-MIT-teal.svg)](#)

A high-performance, industry-grade digital design and verification project implementing a **Parameterizable 4-Way Traffic Light Controller (TLC)**. Designed for modern FPGA architectures, the design prioritizes safety, low-latency preemption, debounced input filtering, and rigorous self-checking verification testbenches.

This repository is structured to fulfill modern VLSI industry standards, serving as an exceptional proof-of-work project for digital hardware and ASIC/FPGA engineering portfolios.

---

## 📁 Repository Directory Structure

```text
FPGA-Traffic-Light-Controller/
│
├── rtl/                            # Synthesizable RTL Verilog Modules
│   ├── params.vh                   # Centralized parameter timing intervals
│   ├── clk_en.v                    # Clock divider (10 Hz strobe/enable generator)
│   ├── debounce_sync.v             # Metastability synchronizer & debouncer filters
│   ├── timer.v                     # Synchronous programmable down-counter
│   ├── traffic_fsm.v               # Core Moore State Machine logic controller
│   └── top.v                       # Structural top-level wrapper module
│   
├── tb/                             # Verification Testbenches
│   └── traffic_tb.v                # Self-checking automated testbench
│   
├── constraints/                    # Physical constraints and board pinouts
│   ├── top_nexys_a7.xdc            # Pin mapping for Digilent Nexys A7 (Xilinx Artix-7)
│   └── top_ice40.pcf               # Pin mapping for iCEbreaker Board (Lattice iCE40)
│   
├── simulation/                     # Automated synthesis & compilation automation
│   ├── synth.ys                    # Yosys RTL synthesis recipe
│   └── testbench_run.sh            # Complete simulator execution launcher
│
├── waveforms/                      # Extracted simulation logic waveform diagrams
│   └── traffic_sim.vcd             # Value Change Dump waveform trace output
│
├── images/                         # Architectural schematics, flowcharts & map graphics
│   ├── fsm_architecture.png        # Functional blocks and clock boundary schemes
│   └── state_transition_graph.png  # Detailed FSM bubble state diagram
│
├── reports/                        # Compilation, synthesis, and STA reports
│   ├── synthesis_report.txt        # Logic utilization and gate count reports
│   └── timing_sta.txt              # Timing report from Static Timing Analysis
│
├── docs/                           # Standards, specification details & handbooks
│   └── specifications.pdf          # Intersection layout blueprint guidelines
│
├── README.md                       # Comprehensive design specifications portfolio
└── .gitignore                      # Ignore simulation dumps, build outputs & temporary files
```

### Folder Explanations
*   **`rtl/`**: Contains pure, synthesizable Verilog HDL files. It follows modular design rules, isolating timing modules, input conditioners, and FSM controllers before binding them into a cohesive physical top wrapper.
*   **`tb/`**: Houses self-checking testbenches. Stimuli sequence scenarios simulate vehicular triggers, pedestrian clicks, night modes, and emergency vehicle preemption asserts.
*   **`constraints/`**: Provides logical-to-physical FPGA board mapping protocols for Xilinx Vivado (XDC) and Lattice IceStorm toolchains (PCF).
*   **`simulation/`**: Holds automated run-scripts for running command-line simulations and RTL logic gate synthesis mapping.
*   **`waveforms/`**: Contains digital waveform trace files (`.vcd`) to visualize simulated timelines in wave viewers like GTKWave or ModelSim.
*   **`images/`**: Keeps architectural maps, core schematics, and state graphs referenced across presentation readmes.
*   **`reports/`**: Logs hardware gate estimation metrics, resource consumption tables, and Static Timing Analysis (STA) constraint calculations to prove maximum operating frequencies ($f_{max}$).
*   **`docs/`**: Holds the mathematical theory, state space constraints, and technical design specs governing the layout.

---

## 🛠️ System Architecture

The design isolates high-frequency external oscillations from active state evaluation using a **Clock-Enable tick stride gating architecture**. Gated clocks on flip-flops are strictly avoided to eliminate clock skew, using instead synchronous strobes driven from a main PLL clock.

```text
                                       +-----------------------------------+
                                       |          Timer Register           |
                                       |  +-----------------------------+  |
                                       |  | Tracks active state timings |  |
                                       |  +-----------------------------+  |
                                       +--------^-----------------+--------+
                                                |                 |
Asynchronous                                    | load            | done
Inputs                                          |                 v
ped_btn_raw  ----> [ Debouncer Filter ] --------+-------------> [  FSM  ] -------> NS Road Signal (R/Y/G)
veh_ns_raw   ----> [   & Dual-Flop    ] =====================> [  State ] -------> EW Road Signal (R/Y/G)
veh_ew_raw   ----> [  Synchronizer   ] =====================> [ Machine] -------> Walk/DontWalk Mappings
                                                                  ^
                                                                  | clk_en (10Hz Tick strobe)
50 MHz clock ----> [ Clock Enable Divider (10Hz) ] ---------------F
```

---

## 🚦 FSM Controller Transition Protocol

The Traffic Light Controller utilizes a robust **10-State Moore State Machine**. It incorporates transitional dual-way absolute red clearance buffers (`S_ALL_RED1` and `S_ALL_RED2`) to prevent opposing lane high-speed collisions.

```text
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
```

### State Mappings Reference Table

| FSM State Code | North-South Light | East-West Light | Pedestrian Sign | Walk Latch Active | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `S_NS_G` | **GREEN** | **RED** | DONT_WALK | Unchanged | NS primary arterial traffic active |
| `S_NS_Y` | **YELLOW** | **RED** | DONT_WALK | Unchanged | NS phase transition warning |
| `S_ALL_RED1` | **RED** | **RED** | DONT_WALK | Unchanged | Double clearance safety interlock |
| `S_EW_G` | **RED** | **GREEN** | DONT_WALK | Unchanged | EW arterial lane traffic active |
| `S_EW_Y` | **RED** | **YELLOW** | DONT_WALK | Unchanged | EW phase transition warning |
| `S_ALL_RED2` | **RED** | **RED** | DONT_WALK | Unchanged | Double clearance safety interlock |
| `S_PED_WALK` | **RED** | **RED** | **WALK** (Green) | Active | Pedestrian crossing phase |
| `S_PED_CLEAR` | **RED** | **RED** | DONT_WALK (Flash)| Resets | Flash caution transition clear |
| `S_EMERG_ALL_RED`| **RED** | **RED** | DONT_WALK | Unchanged | Emergency preemption override |
| `S_NIGHT_FLASH` | **Yel Blink** | **Red Blink** | DONT_WALK | Unchanged | Night low-power blink caution |

---

## 📈 Visual Logic Analyzer Timing Waveforms

### Absolute Red Safety Guard Clearance Profile
This timing diagram proves that there is a mandatory clearance gap (`S_ALL_RED1`) where North-South and East-West approaches are forced to Red concurrently, eliminating structural hazard overlaps.

```text
Clock (10Hz)     _||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_||_
State            S_NS_G ---->< S_NS_Y >< S_ALL_RED1 ><     S_EW_G     >< S_EW_Y >< S_ALL_RED2
NS Signal Output  GREEN       YELLOW       RED              RED            RED       RED
EW Signal Output   RED         RED         RED             GREEN          YELLOW     RED
Pedestrian Latch   [   OFF   ]===========================================>[    LATCHED    ]   
```

---

## 🚀 Simulation & Verification Instructions

This project includes integrated assertion metrics inside the testbench (`tb/traffic_tb.v`) validating that no dual Green conditions are mathematically possible ($NS\_G \cdot EW\_G \neq 1$) at any point in time.

### Quick Command Line Simulation (iverilog + GTKWave)

1. **Verify your local toolchain is active:**
   ```bash
   iverilog -V
   gtkwave -V
   ```
2. **Compile structural models & testbenches:**
   ```bash
   iverilog -o sim.vvp rtl/clk_en.v rtl/debounce_sync.v rtl/timer.v rtl/traffic_fsm.v rtl/top.v tb/traffic_tb.v
   ```
3. **Execute Logic Verification simulation:**
   ```bash
   vvp sim.vvp
   ```
4. **Inspect simulated traces in GTKWave:**
   ```bash
   gtkwave waveforms/traffic_sim.vcd
   ```

---

## 🎨 FPGA Synthesis & Physical Deployment

### Vivado Design Flow
1. Open Xilinx Vivado and construct a new project targeting your targeted FPGA (e.g., **Artix-7 Nexys A7-100T**).
2. load synthesizable resources residing inside `rtl/`. Ensure `params.vh` is classified globally as a header.
3. Import board mappings inside `constraints/top_nexys_a7.xdc`.
4. Click **Run Synthesis** to extract gate netlists.
5. Click **Run Implementation** to verify device routing constraints and Static Timing Analysis.
6. Generate programming bitstreams (`top.bit`) and load them onto the development board.

---

## 📜 Licensing
This project is open-sourced under the terms of the MIT License.
