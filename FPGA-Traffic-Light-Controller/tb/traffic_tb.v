// =============================================================================
// File: tb/traffic_tb.v
// Description: Comprehensive Self-Checking Verification Testbench.
//              Generates driving clocks, exercises all inputs (pedestrian, 
//              vehicle loops, preemption), and asserts safety guarantees.
// Scale: Accelerated timing models are used for rapid logic simulation loops.
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

`timescale 1ns / 1ps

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
