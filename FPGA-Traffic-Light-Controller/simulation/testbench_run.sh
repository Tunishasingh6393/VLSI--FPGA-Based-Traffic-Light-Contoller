#!/bin/bash
# =============================================================================
# File: simulation/testbench_run.sh
# Description: Automated simulation and validation execution launcher.
# SPDX-License-Identifier: Apache-2.0
# =============================================================================

# Compile core modules and testbench
echo "🔨 Compiling HDL models utilizing iverilog..."
iverilog -o sim.vvp \
  ../rtl/clk_en.v \
  ../rtl/debounce_sync.v \
  ../rtl/timer.v \
  ../rtl/traffic_fsm.v \
  ../rtl/top.v \
  ../tb/traffic_tb.v

if [ $? -eq 0 ]; then
  echo "🚀 Compilation successful. Launching logic sequencer tests..."
  vvp sim.vvp
  
  if [ -f "traffic_sim.vcd" ]; then
    echo "💾 Wave dump trace captured. Moving file into waveforms/ directory."
    mv traffic_sim.vcd ../waveforms/
  fi
else
  echo "❌ Compilation failed. Check syntax rules."
fi
