// =============================================================================
// File: rtl/params.vh
// Description: Parameter pack defining timing intervals in seconds
// SPDX-License-Identifier: Apache-2.0
// =============================================================================

`ifndef PARAMS_VH
`define PARAMS_VH

// Default timing constants in seconds (Adjustable)
`define T_GREEN_MIN_S   12   // Minimum duration for Green signals
`define T_YELLOW_S       3   // Duration of Yellow warning signals
`define T_ALLRED_S       1   // Buffer timing before phase changes
`define T_WALK_S         8   // Active Pedestrian Walk period
`define T_FLASH_MS     500   // Toggle interval of Night Mode in milliseconds

`endif // PARAMS_VH
