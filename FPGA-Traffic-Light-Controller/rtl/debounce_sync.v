// =============================================================================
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
