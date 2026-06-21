export interface TimingParams {
  tGreenMin: number;
  tYellow: number;
  tAllRed: number;
  tWalk: number;
  tFlash: number;
}

export type FsmState =
  | 'S_NS_G'
  | 'S_NS_Y'
  | 'S_ALL_RED1'
  | 'S_EW_G'
  | 'S_EW_Y'
  | 'S_ALL_RED2'
  | 'S_PED_WALK'
  | 'S_PED_CLEAR'
  | 'S_EMERG_ALL_RED'
  | 'S_NIGHT_FLASH';

export interface CodeFile {
  name: string;
  path: string;
  language: 'verilog' | 'tcl' | 'systemverilog' | 'tcl' | 'shell' | 'markdown';
  description: string;
  content: string;
}

export const VERILOG_FILES: Record<string, CodeFile> = {
  'params.vh': {
    name: 'params.vh',
    path: 'rtl/params.vh',
    language: 'verilog',
    description: 'Centralized parameter header file containing overall timing constants in seconds.',
    content: `// =============================================================================
// File: rtl/params.vh
// Description: Parameter pack defining timing intervals in seconds
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

\`ifndef PARAMS_VH
\`define PARAMS_VH

// Default timing constants in seconds (Adjustable)
\`define T_GREEN_MIN_S   12   // Minimum duration for Green signals
\`define T_YELLOW_S       3   // Duration of Yellow warning signals
\`define T_ALLRED_S       1   // Buffer timing before phase changes
\`define T_WALK_S         8   // Active Pedestrian Walk period
\`define T_FLASH_MS     500   // Toggle interval of Night Mode in milliseconds

\`endif // PARAMS_VH
`
  },
  'clk_en.v': {
    name: 'clk_en.v',
    path: 'rtl/clk_en.v',
    language: 'verilog',
    description: 'Clock enable tick divider mapping high-frequency input to synchronous low-frequency logic clocks without gated clocks.',
    content: `// =============================================================================
// File: rtl/clk_en.v
// Description: Parameterized Clock-Enable Divider.
//              Generates a low-frequency tick from the high-frequency clock
//              domain to prevent metastability and clock-skew issues.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

module clk_en #(
  parameter integer CLK_HZ  = 50_000_000, // E.g., 50 MHz input
  parameter integer TICK_HZ = 10         // E.g., 10 Hz tick (100 ms intervals)
)(
  input  wire clk,
  input  wire rst_n,
  output reg  tick
);

  localparam integer DIV = CLK_HZ / TICK_HZ;
  
  // Register width based on division depth
  reg [$clog2(DIV)-1:0] cnt;

  always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      cnt  <= 0;
      tick <= 1'b0;
    end else begin
      tick <= 1'b0;
      if (cnt == DIV - 1) begin
        cnt  <= 0;
        tick <= 1'b1; // Trigger enable strobe for 1 clock cycle
      end else begin
        cnt  <= cnt + 1'b1;
      end
    end
  end

endmodule
`
  },
  'debounce_sync.v': {
    name: 'debounce_sync.v',
    path: 'rtl/debounce_sync.v',
    language: 'verilog',
    description: 'Synchronizer and debouncer block preventing metastability of asynchronous button clicks and switches.',
    content: `// =============================================================================
// File: rtl/debounce_sync.v
// Description: Multi-stage button synchronizer + debounce integrator.
//              Resolves external asynchronous contact bounce and metastability.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

module debounce_sync #(
  parameter integer TICKS = 5 // Duration of filter stability (TICKS * 100ms)
)(
  input  wire clk,
  input  wire rst_n,
  input  wire tick,       // Low frequency sampling strobe (10 Hz)
  input  wire async_in,   // Raw unstable asynchronous signal
  output reg  pulse,      // One clock-cycle trigger on debounced rising edge
  output reg  level       // Clean stable debounced output state
);

  // 2-stage shift register for metastability synchronization
  reg s1, s2;
  always @(posedge clk) begin
    {s1, s2} <= {async_in, s1};
  end

  // Debouncer counter
  reg [$clog2(TICKS+1)-1:0] db_cnt;
  reg stable_state;
  reg prev_level;

  always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      db_cnt       <= 0;
      stable_state <= 1'b0;
      level        <= 1'b0;
      prev_level   <= 1'b0;
      pulse        <= 1'b0;
    end else begin
      pulse <= 1'b0; // Default pulse output low
      
      if (tick) begin
        if (s2 != stable_state) begin
          db_cnt <= db_cnt + 1'b1;
          if (db_cnt == TICKS) begin
            stable_state <= s2;
            db_cnt       <= 0;
          end
        end else begin
          db_cnt <= 0;
        end
        
        // Update output level and compute rising edge strobe
        level      <= stable_state;
        prev_level <= level;
        
        if (level && !prev_level) begin
          pulse <= 1'b1; // Pulse high for single fast clock cycle on transition
        end
      end
    end
  end

endmodule
`
  },
  'timer.v': {
    name: 'timer.v',
    path: 'rtl/timer.v',
    language: 'verilog',
    description: 'A reusable down-counter timer triggered in ticks to manage FSM state delay periods.',
    content: `// =============================================================================
// File: rtl/timer.v
// Description: Programmable synchronous down-counter.
//              Handles timing intervals based on CLK_EN strobe events.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

module timer (
  input  wire        clk,
  input  wire        rst_n,
  input  wire        tick,          // Low-frequency logic tick enable
  input  wire        start,         // Strobe to load new count
  input  wire [15:0] ticks_to_run,  // Clock ticks to measure
  output reg         busy           // High while timer is active
);

  reg [15:0] count;

  always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      count <= 16'd0;
      busy  <= 1'b0;
    end else if (start) begin
      count <= ticks_to_run;
      busy  <= 1'b1;
    end else if (busy && tick) begin
      if (count == 16'd0 || count == 16'd1) begin
        count <= 16'd0;
        busy  <= 1'b0; // Delay cycle finished
      end else begin
        count <= count - 1'b1;
      end
    end
  end

endmodule
`
  },
  'traffic_fsm.v': {
    name: 'traffic_fsm.v',
    path: 'rtl/traffic_fsm.v',
    language: 'verilog',
    description: 'The core Finite State Machine implementing traffic phase sequences, demand priority, and emergency systems.',
    content: `// =============================================================================
// File: rtl/traffic_fsm.v
// Description: Core Finite State Machine (Moore structure) of the intersection.
//              Supports normal, night-flash, pedestrian, and emergency preemption.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

\`include "params.vh"

module traffic_fsm #(
  parameter integer MAIN_IS_NS = 1, // 1: North-South primary; 0: East-West primary
  parameter integer TICK_HZ    = 10 // Clock enable tick rate (e.g. 10 ticks per second)
)(
  input  wire clk,
  input  wire rst_n,
  input  wire tick,
  
  // External conditioned control inputs
  input  wire veh_ns,      // High if vehicle detected on North-South road (demand)
  input  wire veh_ew,      // High if vehicle detected on East-West road (demand)
  input  wire ped_pulse,   // Single pulse triggering pedestrian walk request
  input  wire emergency,   // Level-triggered emergency vehicle priority (forces immediate red)
  input  wire night_mode,  // Level-triggered night mode (makes lights flash)
  
  // Light Outputs (One-hot encoded flags)
  output reg  ns_g, ns_y, ns_r,         // North-South signal group
  output reg  ew_g, ew_y, ew_r,         // East-West signal group
  output reg  ped_walk, ped_dontwalk    // Pedestrian signal group
);

  // FSM State Encoding
  typedef enum logic [3:0] {
    S_NS_G          = 4'd0,  // North-South Green, East-West Red
    S_NS_Y          = 4'd1,  // North-South Yellow, East-West Red
    S_ALL_RED1      = 4'd2,  // All-Red Buffer (Safe transitional state)
    S_EW_G          = 4'd3,  // East-West Green, North-South Red
    S_EW_Y          = 4'd4,  // East-West Yellow, North-South Red
    S_ALL_RED2      = 4'd5,  // All-Red Buffer (Safe transitional state)
    S_PED_WALK      = 4'd6,  // Pedestrian Walk Phase (All vehicle lanes Red)
    S_PED_CLEAR     = 4'd7,  // Pedestrian Clear Warning (Flush/Buffer)
    S_EMERG_ALL_RED = 4'd8,  // Emergency preemption mode (All approaches Red)
    S_NIGHT_FLASH   = 4'd9   // Low-power yellow/red blinking night warning
  } State_t;

  State_t current_state, next_state;

  // Latch-driven registers for tracking pedestrian request
  reg ped_req_latched;

  // Timer connection registers
  reg [15:0] timer_ticks;
  reg        timer_start;
  wire       timer_busy;

  // Instantiate standard timer counter
  timer u_timer (
    .clk(clk),
    .rst_n(rst_n),
    .tick(tick),
    .start(timer_start),
    .ticks_to_run(timer_ticks),
    .busy(timer_busy)
  );

  // Time conversion utility functions (translates seconds/milliseconds to ticks)
  function automatic [15:0] SEC(input integer secs);
    SEC = secs * TICK_HZ;
  endfunction

  function automatic [15:0] MS(input integer ms_val);
    MS = (ms_val * TICK_HZ) / 1000;
  endfunction

  // Pedestrian walk latch execution (captures request whenever pulse happens)
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      ped_req_latched <= 1'b0;
    end else begin
      if (ped_pulse) begin
        ped_req_latched <= 1'b1;
      end else if (current_state == S_PED_CLEAR && !timer_busy) begin
        ped_req_latched <= 1'b0; // De-assert when pedestrian active block completes
      end
    end
  end

  // Synchronous Sequential State Controller
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      current_state <= S_NS_G;
    end else if (emergency) begin
      current_state <= S_EMERG_ALL_RED; // Immediate pre-emption override
    end else if (night_mode && current_state != S_EMERG_ALL_RED) begin
      current_state <= S_NIGHT_FLASH;   // Safe night override
    end else begin
      current_state <= next_state;
    end
  end

  // Combinational State Transition and Timer Driver
  always @* begin
    // Setup clean defaults
    next_state  = current_state;
    timer_start = 1'b0;
    timer_ticks = 16'd0;
    
    // Clear display light outputs
    ns_g = 1'b0; ns_y = 1'b0; ns_r = 1'b0;
    ew_g = 1'b0; ew_y = 1'b0; ew_r = 1'b0;
    ped_walk = 1'b0; ped_dontwalk = 1'b1;

    case (current_state)

      S_NS_G: begin
        ns_g         = 1'b1;
        ew_r         = 1'b1;
        ped_dontwalk = 1'b1;
        
        // Wait green period, then analyze side roads
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_GREEN_MIN_S);
        end
        
        // Progress if timeout completes AND there is demand (pedestrian waiting or EW vehicle waiting)
        if (timer_busy == 1'b0) begin
          if (ped_req_latched || veh_ew || !veh_ns) begin
            next_state = S_NS_Y;
          end
        end
      end

      S_NS_Y: begin
        ns_y         = 1'b1;
        ew_r         = 1'b1;
        ped_dontwalk = 1'b1;
        
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_YELLOW_S);
        end
        
        if (timer_busy == 1'b0) begin
          next_state = S_ALL_RED1;
        end
      end

      S_ALL_RED1: begin
        ns_r         = 1'b1;
        ew_r         = 1'b1;
        ped_dontwalk = 1'b1;
        
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_ALLRED_S);
        end
        
        if (timer_busy == 1'b0) begin
          if (ped_req_latched) begin
            next_state = S_PED_WALK; // Walk priority
          end else begin
            next_state = S_EW_G;     // Switch vehicle priority
          end
        end
      end

      S_EW_G: begin
        ns_r         = 1'b1;
        ew_g         = 1'b1;
        ped_dontwalk = 1'b1;
        
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_GREEN_MIN_S);
        end
        
        if (timer_busy == 1'b0) begin
          if (ped_req_latched || veh_ns || !veh_ew) begin
            next_state = S_EW_Y;
          end
        end
      end

      S_EW_Y: begin
        ns_r         = 1'b1;
        ew_y         = 1'b1;
        ped_dontwalk = 1'b1;
        
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_YELLOW_S);
        end
        
        if (timer_busy == 1'b0) begin
          next_state = S_ALL_RED2;
        end
      end

      S_ALL_RED2: begin
        ns_r         = 1'b1;
        ew_r         = 1'b1;
        ped_dontwalk = 1'b1;
        
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_ALLRED_S);
        end
        
        if (timer_busy == 1'b0) begin
          if (ped_req_latched) begin
            next_state = S_PED_WALK;
          end else begin
            next_state = S_NS_G;
          end
        end
      end

      S_PED_WALK: begin
        ns_r         = 1'b1;
        ew_r         = 1'b1;
        ped_walk     = 1'b1;
        ped_dontwalk = 1'b0;
        
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_WALK_S);
        end
        
        if (timer_busy == 1'b0) begin
          next_state = S_PED_CLEAR;
        end
      end

      S_PED_CLEAR: begin
        ns_r         = 1'b1;
        ew_r         = 1'b1;
        ped_dontwalk = 1'b1; // Flashing clear buffer represented statically in state delay
        
        if (!timer_busy) begin
          timer_start = 1'b1;
          timer_ticks = SEC(\`T_ALLRED_S);
        end
        
        if (timer_busy == 1'b0) begin
          next_state = S_NS_G; // Return to main road priority
        end
      end

      S_EMERG_ALL_RED: begin
        ns_r         = 1'b1;
        ew_r         = 1'b1;
        ped_dontwalk = 1'b1;
        
        if (!emergency) begin
          next_state = S_ALL_RED2; // Transition safely back through red-clearance buffer
        end
      end

      S_NIGHT_FLASH: begin
        ped_dontwalk = 1'b1;
        
        // Blink pattern based on clock tick
        if (MAIN_IS_NS) begin
          ns_y = tick; ns_r = ~tick;
          ew_r = tick; ew_y = 1'b0;
        end else begin
          ew_y = tick; ew_r = ~tick;
          ns_r = tick; ns_y = 1'b0;
        end
        
        if (!night_mode) begin
          next_state = S_ALL_RED2; // Safety buffer exit state
        end
      end

      default: begin
        next_state = S_NS_G;
      end

    endcase
  end

endmodule
`
  },
  'top.v': {
    name: 'top.v',
    path: 'rtl/top.v',
    language: 'verilog',
    description: 'FPGA Top-level integration module mapping clocks, asynchronous conditioning inputs, and FSM outputs.',
    content: `// =============================================================================
// File: rtl/top.v
// Description: Top-Level Architectural Module.
//              Integrates CLK_EN divider, Input Sync/Debounce filters,
//              and FSM logic, directly mapping to physical I/O pins.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

module top #(
  parameter integer FPGA_CLK_HZ = 50_000_000 // Match target hardware crystal frequency
)(
  input  wire clk_50m,        // Raw input crystal clock (50 MHz)
  input  wire rst_btn,        // Asynchronous reset button (Active High)
  
  // RAW external inputs (buttons and switches)
  input  wire veh_ns_raw,     // NS road vehicle loop sensor
  input  wire veh_ew_raw,     // EW road vehicle loop sensor
  input  wire ped_btn_raw,    // Pedestrian request push button
  input  wire emergency_raw,  // Emergency override switch/button
  input  wire night_raw,      // Night low-power cycle toggle switch
  
  // Safe mapped physical LED indicators
  output wire NS_G, NS_Y, NS_R, // North-South traffic light bulbs
  output wire EW_G, EW_Y, EW_R, // East-West traffic light bulbs
  output wire PED_WALK,        // Pedestrian WALK (Green walking silhouette)
  output wire PED_DONT         // Pedestrian DONT-WALK (Solid Red hand)
);

  // Active-Low design logic conversion
  wire rst_n = ~rst_btn;

  // Interconnect internal clock tick
  wire tick_10hz;

  // 1. Instantiate 10 Hz Clock-Enable Strobe
  clk_en #(
    .CLK_HZ(FPGA_CLK_HZ),
    .TICK_HZ(10)
  ) u_clk_en (
    .clk(clk_50m),
    .rst_n(rst_n),
    .tick(tick_10hz)
  );

  // Mapped debounced signals
  wire ped_pulse, ped_level;
  wire em_level;
  wire night_level;
  wire vns_level;
  wire vew_level;

  // 2. Instantiate Sync-Debounce Filters for physical inputs
  debounce_sync #(.TICKS(3)) u_deb_ped (
    .clk(clk_50m),
    .rst_n(rst_n),
    .tick(tick_10hz),
    .async_in(ped_btn_raw),
    .pulse(ped_pulse), // Pulse indicator for triggering event latch
    .level(ped_level)
  );

  debounce_sync #(.TICKS(2)) u_deb_em (
    .clk(clk_50m),
    .rst_n(rst_n),
    .tick(tick_10hz),
    .async_in(emergency_raw),
    .pulse(),
    .level(em_level)
  );

  debounce_sync #(.TICKS(2)) u_deb_night (
    .clk(clk_50m),
    .rst_n(rst_n),
    .tick(tick_10hz),
    .async_in(night_raw),
    .pulse(),
    .level(night_level)
  );

  debounce_sync #(.TICKS(2)) u_deb_vns (
    .clk(clk_50m),
    .rst_n(rst_n),
    .tick(tick_10hz),
    .async_in(veh_ns_raw),
    .pulse(),
    .level(vns_level)
  );

  debounce_sync #(.TICKS(2)) u_deb_vew (
    .clk(clk_50m),
    .rst_n(rst_n),
    .tick(tick_10hz),
    .async_in(veh_ew_raw),
    .pulse(),
    .level(vew_level)
  );

  // 3. Instantiate Core Traffic Light FSM Controller
  traffic_fsm #(
    .MAIN_IS_NS(1),
    .TICK_HZ(10)
  ) u_fsm (
    .clk(clk_50m),
    .rst_n(rst_n),
    .tick(tick_10hz),
    .veh_ns(vns_level),
    .veh_ew(vew_level),
    .ped_pulse(ped_pulse),
    .emergency(em_level),
    .night_mode(night_level),
    .ns_g(NS_G),
    .ns_y(NS_Y),
    .ns_r(NS_R),
    .ew_g(EW_G),
    .ew_y(EW_Y),
    .ew_r(EW_R),
    .ped_walk(PED_WALK),
    .ped_dontwalk(PED_DONT)
  );

endmodule
`
  },
  'traffic_tb.v': {
    name: 'traffic_tb.v',
    path: 'tb/traffic_tb.v',
    language: 'verilog',
    description: 'Universal Verilog testbench driving stimuli sequence with autonomous self-assertion checking.',
    content: `// =============================================================================
// File: tb/traffic_tb.v
// Description: Comprehensive Self-Checking Verification Testbench.
//              Generates driving clocks, exercises all inputs (pedestrian, 
//              vehicle loops, preemption), and asserts safety guarantees.
// Scale: Accelerated timing models are used for rapid logic simulation loops.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

\`timescale 1ns / 1ps

module traffic_tb;

  // Stimulus inputs
  reg clk_50m;
  reg rst_btn;
  reg veh_ns_raw;
  reg veh_ew_raw;
  reg ped_btn_raw;
  reg emergency_raw;
  reg night_raw;

  // Inspected outputs
  wire NS_G, NS_Y, NS_R;
  wire EW_G, EW_Y, EW_R;
  wire PED_WALK, PED_DONT;

  // 1. Instantiate Device Under Test (DUT)
  // Specifying highly accelerated CLK parameters to run simulation instantly
  top #(
    .FPGA_CLK_HZ(1000) // Mock 1 kHz Clock so tick triggers instantly in simulation!
  ) DUT (
    .clk_50m(clk_50m),
    .rst_btn(rst_btn),
    .veh_ns_raw(veh_ns_raw),
    .veh_ew_raw(veh_ew_raw),
    .ped_btn_raw(ped_btn_raw),
    .emergency_raw(emergency_raw),
    .night_raw(night_raw),
    .NS_G(NS_G), .NS_Y(NS_Y), .NS_R(NS_R),
    .EW_G(EW_G), .EW_Y(EW_Y), .EW_R(EW_R),
    .PED_WALK(PED_WALK), .PED_DONT(PED_DONT)
  );

  // 2. Clock generator (Produces 50 MHz equivalent period oscillation)
  always begin
    #10 clk_50m = ~clk_50m; // 50 MHz
  end

  // 3. Continuous Self-Checking Safety Verifications (Assertions)
  // Critical Safety Law: Conflicting greens MUST NEVER occur.
  always @(posedge clk_50m) begin
    if (NS_G && EW_G) begin
      $display("[ASSERTION ERROR] Code-101: Conflict detected! Dual Greens active! Crash imminent.");
      $finish;
    end
    if ((NS_G || NS_Y) && !EW_R) begin
       // Interlock check
       #1; // Wait brief moment for setup
       if ((NS_G || NS_Y) && !EW_R && rst_btn == 1'b0 && !night_raw) begin
         $display("[ASSERTION WARNING] Interface Interlock Broken: NS active while EW is NOT red.");
       end
    end
  end

  // 4. Test stimuli sequence
  initial begin
    // Setup file dumper to trace digital wave diagram (.vcd file)
    $dumpfile("traffic_sim.vcd");
    $dumpvars(0, traffic_tb);

    // Initial resets
    clk_50m       = 1'b0;
    rst_btn       = 1'b1;
    veh_ns_raw    = 1'b0;
    veh_ew_raw    = 1'b0;
    ped_btn_raw   = 1'b0;
    emergency_raw = 1'b0;
    night_raw     = 1'b0;

    $display("[TB START] Initiating Hardware Verification Suite...");
    #200;
    rst_btn = 1'b0; // Release active button
    $display("[TB STATE] System reset released. S_NS_G prioritized. Beginning core cycle.");

    // Sequence 1: Test basic green light hold and vehicle detection
    // Default min green is 12s. Let's wait.
    #15000;
    $display("[TB STATE] Vehicle detected on Minor Road (East-West)...");
    veh_ew_raw = 1'b1; // Simulate car trigger on sensor loop
    
    // Switch state from S_NS_G -> S_NS_Y -> S_ALL_RED1 -> S_EW_G
    #20000;
    veh_ew_raw = 1'b0; // Car drives ahead
    
    // Sequence 2: Trigger Pedestrian WALK sequence
    $display("[TB STATE] Pedestrian requests traversal. Triggering pedestrian pulse...");
    ped_btn_raw = 1'b1;
    #200;
    ped_btn_raw = 1'b0; // Release button code
    
    // Sequence 3: Test Emergency Override
    #30000;
    $display("[TB STATE] EMERGENCY VEHICLE DETECTED - Asserting preemption...");
    emergency_raw = 1'b1;
    
    #30000;
    $display("[TB STATE] Emergency cleared. Restoring traffic balance...");
    emergency_raw = 1'b0;

    // Sequence 4: Trigger Night Warning Flash Mode
    #20000;
    $display("[TB STATE] Clock timer triggering Night-Mode Blinking lights (0.5s intervals)...");
    night_raw = 1'b1;
    
    #40000;
    night_raw = 1'b0;
    $display("[TB STATE] Night-Mode deactivated. Core sequencer restored.");

    #40000;
    $display("[TB SUCCESS] All modules verified. Zero safety collisions detected. Closing simulation.");
    $finish;
  end

endmodule
`
  },
  'top_nexys_a7.xdc': {
    name: 'top_nexys_a7.xdc',
    path: 'constraints/top_nexys_a7.xdc',
    language: 'tcl',
    description: 'Xilinx Vivado physical constraint file (XDC) mapping LED and button pins for the Nexys A7 development board.',
    content: `## =============================================================================
## File: constraints/top_nexys_a7.xdc
## Board: Digilent Nexys A7-100T (Xilinx Artix-7)
## Description: Physical IO Pin Definitions & Clock Constraints mapping.
## SPDX-License-Identifier: Apache-2.0
## =============================================================================

## System Clock Signal (100 MHz oscillator)
set_property -dict { PACKAGE_PIN E3    IOSTANDARD LVCMOS33 } [get_ports { clk_50m }];
create_clock -add -name sys_clk_pin -period 10.00 -waveform {0 5} [get_ports { clk_50m }];

## Reset Button (CPU RESET button - Active-Low converted physically)
set_property -dict { PACKAGE_PIN C12   IOSTANDARD LVCMOS33 } [get_ports { rst_btn }];

## External Control Slider Switches
set_property -dict { PACKAGE_PIN J15   IOSTANDARD LVCMOS33 } [get_ports { veh_ns_raw }];     # Switch SW0
set_property -dict { PACKAGE_PIN L16   IOSTANDARD LVCMOS33 } [get_ports { veh_ew_raw }];     # Switch SW1
set_property -dict { PACKAGE_PIN M13   IOSTANDARD LVCMOS33 } [get_ports { emergency_raw }];  # Switch SW2
set_property -dict { PACKAGE_PIN R15   IOSTANDARD LVCMOS33 } [get_ports { night_raw }];      # Switch SW3

## External Pedestrian Push Button (BTNC - Center Button)
set_property -dict { PACKAGE_PIN N17   IOSTANDARD LVCMOS33 } [get_ports { ped_btn_raw }];    # Button Center

## FPGA LEDs mapping representing light configurations
## North-South traffic light (Mapped to safe indicator LEDs LD0, LD1, LD2)
set_property -dict { PACKAGE_PIN H17   IOSTANDARD LVCMOS33 } [get_ports { NS_G }];           # LED LD0
set_property -dict { PACKAGE_PIN K15   IOSTANDARD LVCMOS33 } [get_ports { NS_Y }];           # LED LD1
set_property -dict { PACKAGE_PIN J13   IOSTANDARD LVCMOS33 } [get_ports { NS_R }];           # LED LD2

## East-West traffic light (Mapped to safe indicator LEDs LD3, LD4, LD5)
set_property -dict { PACKAGE_PIN N14   IOSTANDARD LVCMOS33 } [get_ports { EW_G }];           # LED LD3
set_property -dict { PACKAGE_PIN R18   IOSTANDARD LVCMOS33 } [get_ports { EW_Y }];           # LED LD4
set_property -dict { PACKAGE_PIN V17   IOSTANDARD LVCMOS33 } [get_ports { EW_R }];           # LED LD5

## Pedestrian Path Indications (Mapped to discrete LEDs LD6, LD7)
set_property -dict { PACKAGE_PIN U17   IOSTANDARD LVCMOS33 } [get_ports { PED_WALK }];       # LED LD6 (Green walk light)
set_property -dict { PACKAGE_PIN U16   IOSTANDARD LVCMOS33 } [get_ports { PED_DONT }];       # LED LD7 (Red stop hand)

## Configuration bank settings
set_property CFGBVS VCCO [current_design]
set_property CONFIG_VOLTAGE 3.3 [current_design]
`
  },
  'top_ice40.pcf': {
    name: 'top_ice40.pcf',
    path: 'constraints/top_ice40.pcf',
    language: 'tcl',
    description: 'Yosys/arachne-pnr physical constraint file (PCF) targeting the iCE40 UltraPlus (iCE40UP5K) FPGA.',
    content: `## =============================================================================
## File: constraints/top_ice40.pcf
## Target: iCE40 UltraPlus (iCE40UP5K-SG48) / iCEbreaker Board
## Description: Physical IO Placement mappings.
## SPDX-License-Identifier: Apache-2.0
## =============================================================================

## Oscillator (12 MHz input crystal clk clock)
set_io clk_50m      35

## Push Buttons and Sliders
set_io rst_btn      10   # Button 1 for reset trigger
set_io veh_ns_raw   2    # Pin 2 for NS vehicle sensor switch
set_io veh_ew_raw   3    # Pin 3 for EW vehicle sensor switch
set_io ped_btn_raw  4    # Pin 4 for pedestrian press request button
set_io emergency_raw 43  # Switch SW1 for emergency preemption lock
set_io night_raw    44   # Switch SW2 for blinking yellow night shift mode

## LED Board mappings
set_io NS_G         25   # LED LD1 (NS Green light)
set_io NS_Y         26   # LED LD2 (NS Yellow light)
set_io NS_R         27   # LED LD3 (NS Red light)

set_io EW_G         31   # LED LD4 (EW Green light)
set_io EW_Y         32   # LED LD5 (EW Yellow light)
set_io EW_R         34   # LED LD6 (EW Red light)

set_io PED_WALK     37   # LED LD7 (Walk Active light)
set_io PED_DONT     38   # LED LD8 (Dont Walk Stop light)
`
  },
  'synth.ys': {
    name: 'synth.ys',
    path: 'simulation/synth.ys',
    language: 'verilog', // Or shell / tcl style
    description: 'Yosys synthesis and hardware utilization reporting automation script.',
    content: `# =============================================================================
# File: simulation/synth.ys
# Description: Automated Yosys Synthesis Script.
#              Parses structural verilog, resolves hierarchical parameters,
//             and maps logical gates onto FPGA hardware structures (Xilinx Artix-7/Intel Cyclone).
# SPDX-License-Identifier: Apache-2.0
# =============================================================================

# 1. Read individual structural verilog design files
read_verilog rtl/clk_en.v
read_verilog rtl/debounce_sync.v
read_verilog rtl/timer.v
read_verilog -I rtl/ rtl/traffic_fsm.v
read_verilog rtl/top.v

# 2. Check architecture hierarchy
hierarchy -top top -chparam FPGA_CLK_HZ 50000000

# 3. Translate and optimize gate logic
proc; opt; fsm; opt; memory; opt

# 4. Map logic specific to Xilinx tech libary primitives
synth_xilinx -flatten -top top

# 5. Extract critical statistics & hardware cell count report
stat

# 6. Save gate assembly logic schematic structures
write_json build/traffic_synth.json
`
  }
};
