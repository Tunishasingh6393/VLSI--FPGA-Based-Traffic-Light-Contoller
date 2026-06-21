## =============================================================================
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
