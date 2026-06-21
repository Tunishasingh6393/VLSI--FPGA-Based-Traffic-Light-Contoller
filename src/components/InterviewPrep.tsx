import React from 'react';
import { HelpCircle, ChevronDown, Award } from 'lucide-react';

interface QuestionPair {
  q: string;
  a: string | React.ReactNode;
}

export default function InterviewPrep() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  const questions: QuestionPair[] = [
    {
      q: "Explain your project.",
      a: (
        <div className="space-y-2">
          <p className="text-slate-300">
            "I designed and verified a <strong>modular, high-performance, parameterizable Traffic Light Controller (TLC) targeting FPGA architectures</strong>. It handles a multi-directional intersection incorporating pedestrian WALK demands, switch-controlled Night Warning Flash, and an asynchronous Emergency Vehicle absolute priority override system."
          </p>
          <p className="text-slate-300">
            "The design is partitioned into four major synchronous components to ensure industry-grade design hygiene:
          </p>
          <ul className="list-disc pl-5 text-slate-300 space-y-1 mt-1 text-xs font-mono">
            <li><strong>clk_en:</strong> Multi-frequency clock-enable strobe div block avoiding gated physical clocks.</li>
            <li><strong>debounce_sync:</strong> Integrates dual-stage FF synchronizers and low-pass integration counters to eliminate contact bounce and prevent metastability.</li>
            <li><strong>timer:</strong> Instantiates a programmable down-counter module to handle precise phase states.</li>
            <li><strong>traffic_fsm:</strong> A robust 10-state Moore FSM executing sequence interlocks.</li>
          </ul>
          <p className="text-slate-300 mt-2">
            "I fully verified the logic via an automated self-checking testbench with structural safety assertions to prove conflicting greens are mathematically impossible. I also synthesized the codebase using Yosys to verify gate/LUT count constraints and mapped physical board layouts under Digilent Nexys A7 environments."
          </p>
        </div>
      )
    },
    {
      q: "Why use a clock-enable ticket divider instead of a generated clock (clk_div) connected to FFs?",
      a: "Creating generated clocks (e.g., connecting a frequency divider output directly to the clock inputs of secondary registers) introduces severe clock skew and violates single-clock domain design guidelines. FPGAs are routed via dedicated low-skew clock buffers (BUFG). If you use a generated clock, Vivado/Quartus cannot optimize the clock tree, causing timing-closure failures during static timing analysis (STA). Using a 'clock-enable' (tick) lets all registers share the same low-skew pristine system clock, while running on tick cycles safely. This ensures clean clock synchronous designs and simplifies Timing Constraints."
    },
    {
      q: "How does your project handle metastability when an external button is clicked?",
      a: "External contacts, like pedestrian push buttons, are asynchronous and can transition at any point relative to the FPGA master clock edge. Doing so could violate setup/hold requirements of the input registers, causing their outputs to enter a metastable state (floating between 0 and 1). To avoid this, I passed every raw external input through a two-stage synchronizer. This synchronizer consists of two back-to-back D Flip-Flops. The first flip-flop captures the raw signal, allowing potential metastability to settle before the second flip-flop samples a stable clean level on the next clock cycle."
    },
    {
      q: "Tell us about the difference between a Mealy and a Moore FSM in digital control.",
      a: "In a Moore FSM, the outputs depend solely on the current state. In a Mealy FSM, the outputs depend on both the current state and the current inputs. For traffic light controllers, a Moore FSM structure is preferred for safety. Because Moore outputs only change on active clock transitions along with a change in state, they are completely immune to input glitches. A Mealy FSM could immediately propagate a glitch on an inputs switch (like an emergency button) directly into the light outputs before a clock cycle occurred, which is extremely dangerous in safety-critical machinery."
    },
    {
      q: "How does the Emergency Preemption mode work and recover safely?",
      a: "When the emergency button is asserted, the Synchronous sequential state controller immediate preempts the state sequence, forcing S_EMERG_ALL_RED. The combinational light outputs immediately set both approaches (North-South and East-West) to absolute RED, and block pedestrian WALK signals. When the emergency deasserts, the state progresses to the ALL_RED2 clearance buffer instead of directly to Green. This safe intermediate clearance buffer protects traffic by delaying Green activation for a critical clearance period (e.g. 1-2s) to flush any rushing vehicles."
    },
    {
      q: "What is an assertion and how did you use it in your testbench?",
      a: "An assertion is a verification construct used to define properties that must always hold true during simulation. In my testbench, I wrote a continuous self-checking property: 'always @(posedge clk) begin if (NS_G && EW_G) error() end'. This assertion continuously monitors the primary outputs and halts the simulation with a detailed warning traceback if both roads are ever assigned Green simultaneously. This guarantees that logic bugs or state machine modifications are flagged instantly during RTL simulation before synthesis."
    },
    {
      q: "What are physical constraints (XDC/PCF) and why are they necessary?",
      a: "Synthesis tools do not automatically know where to map the input/output ports of a Verilog module to the physical pins of an FPGA package. Constraints files (like Vivado .xdc or SiliconBlue .pcf) act as a mapping table. They define which internal net (e.g. NS_R) is hardwired to which physical chip ball/pin (e.g. H17, which leads to an onboard LED on the Nexys A7). They also declare timing constraints, telling the STA engine the speed of the master clock oscillator (such as 100 MHz) so the routing tool can optimize wire paths to avoid timing violations."
    },
    {
      q: "Why do we include an ALL_RED clearance buffer state between traffic phase shifts?",
      a: "In real-life intersections, motorists occasionally enter an intersection on late Yellow lights. If the opposing lane immediately received a Green signal the instant the Yellow light ended, a high-speed collision would occur. The ALL_RED state acts as a hardware-enforced safe clearance buffer where both directions are held at Red simultaneously for 1-2 seconds. This is a critical civil safety block which allows traffic currently inside the intersection to clear fully before opposing vehicles are permitted to accelerate."
    },
    {
      q: "How would you implement an automated watchdog in this FSM?",
      a: "If an FPGA suffers a cosmic bit-flip (Single Event Upset or SEU) or a clock glitch, the FSM could end up trapped in an undefined state or stuck in green indefinitely. An automated watchdog is implemented by adding an auxiliary counter. Every time the FSM transitions to a new state, the counter resets to 0. If the counter exceeds a safety threshold (such as twice the maximum expected green light timer window), the watchdog fires a trigger that asserts an internal reset, forcing the FSM into a safe default state (S_EMERG_ALL_RED) to prompt service diagnostics."
    },
    {
      q: "Describe your strategy for timing constraints and closure for this system.",
      a: "Since the entire design operates within a single clock domain driven by the onboard crystal oscillator, timing closure is straightforward. I defined a standard period constraint on the input clock block using Vivado XDC syntax. The static timing analysis (STA) engine computes setup and hold margins for every synchronous path. If a timing violation were to occur due to high congestion, I would pipeline the combinational priority logic or optimize the FSM state encoding to use grey coding or one-hot encoding, which minimizes gate delays between registers."
    }
  ];

  return (
    <div className="flex flex-col bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl w-full" id="placement-interview-prep">
      <div className="flex items-center gap-3 mb-6 border-b border-slate-800 pb-3">
        <div className="bg-yellow-500/10 p-2 rounded-lg border border-yellow-500/20">
          <Award className="w-5 h-5 text-yellow-400" />
        </div>
        <div>
          <h4 className="font-display font-semibold text-base text-slate-200">
            VLSI & Digital Placement Interview Prep
          </h4>
          <p className="text-xs text-slate-400">
            Review these core Technical QA to excel in hardware engineer and RTL designer recruitment.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {questions.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <div
              key={index}
              className={`border rounded-xl transition-all duration-200 overflow-hidden ${
                isOpen ? 'border-cyan-500 bg-slate-950/60' : 'border-slate-800 bg-slate-950/20 hover:border-slate-700'
              }`}
            >
              <button
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="w-full text-left px-5 py-3.5 flex items-center justify-between text-xs md:text-sm font-semibold text-slate-200 hover:text-white transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className={`w-4 h-4 mr-0.5 ${isOpen ? 'text-cyan-400' : 'text-slate-500'}`} />
                  {item.q}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-180 text-cyan-400' : ''}`} />
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-1 text-xs md:text-sm text-slate-400 leading-relaxed border-t border-slate-900/60 font-sans">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
