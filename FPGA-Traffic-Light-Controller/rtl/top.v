// =============================================================================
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
