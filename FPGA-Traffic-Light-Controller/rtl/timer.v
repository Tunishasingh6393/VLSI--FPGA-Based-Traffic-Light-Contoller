// =============================================================================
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
