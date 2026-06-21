# FPGA Traffic Light Controller (TLC) System Operational Specifications

---

## 🚦 System Concept
The core design manages traffic flows securely across primary North-South (NS) and East-West (EW) road configurations with safe pedestrian crossing signals.

## ⚙️ FSM States Specification
The model manages 10 states under binary-encoded logic values:
*   `0000 (S_NS_G)`: NS green signal, EW red signal, DONT walk active.
*   `0001 (S_NS_Y)`: NS yellow warning, EW red signal, DONT walk active.
*   `0010 (S_ALL_RED1)`: NS/EW red safety clearance, DONT walk active.
*   `0011 (S_EW_G)`: NS red signal, EW green signal, DONT walk active.
*   `0100 (S_EW_Y)`: NS red signal, EW yellow warning, DONT walk active.
*   `0101 (S_ALL_RED2)`: NS/EW red safety clearance, DONT walk active.
*   `0110 (S_PED_WALK)`: NS/EW red signals locked, WALK active.
*   `0111 (S_PED_CLEAR)`: NS/EW red signals locked, DONT walk warning flashing.
*   `1000 (S_EMERG_ALL_RED)`: Override preemption forcing absolute dual-road red signals.
*   `1001 (S_NIGHT_FLASH)`: Blinking yellow warnings on mains, blinking red caution on minor sides.

---

## 🛠️ Input Conditioning
1.  **Metastability Mitigation:** Inputs are processed through 2-stage Flip-Flop shift registers.
2.  **mechanical Contact Filter:** Debouncer integrators sample outputs at 10Hz, requiring steady states before asserting logical signals.
