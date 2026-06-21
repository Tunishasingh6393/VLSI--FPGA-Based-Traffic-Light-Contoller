// =============================================================================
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
