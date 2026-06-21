// =============================================================================
// File: rtl/traffic_fsm.v
// Description: Core Finite State Machine (Moore structure) of the intersection.
//              Supports normal, night-flash, pedestrian, and emergency preemption.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

`include "params.vh"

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
          timer_ticks = SEC(`T_GREEN_MIN_S);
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
          timer_ticks = SEC(`T_YELLOW_S);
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
          timer_ticks = SEC(`T_ALLRED_S);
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
          timer_ticks = SEC(`T_GREEN_MIN_S);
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
          timer_ticks = SEC(`T_YELLOW_S);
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
          timer_ticks = SEC(`T_ALLRED_S);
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
          timer_ticks = SEC(`T_WALK_S);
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
          timer_ticks = SEC(`T_ALLRED_S);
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
