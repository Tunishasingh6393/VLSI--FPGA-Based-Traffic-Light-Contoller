import React from 'react';
import { TimingParams, FsmState } from './types';
import InteractiveIntersection from './components/InteractiveIntersection';
import WaveformTracer, { TracePoint } from './components/WaveformTracer';
import FsmGraph from './components/FsmGraph';
import CodeViewer from './components/CodeViewer';
import InterviewPrep from './components/InterviewPrep';
import ReportGenerator from './components/ReportGenerator';
import DocumentationTabs from './components/DocumentationTabs';
import ReadmeExporter from './components/ReadmeExporter';
import { 
  Play, Pause, RotateCcw, Cpu, Layout, HelpCircle, 
  Settings2, Flame, UserCheck, Moon, RefreshCw, FileText, BookOpen
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = React.useState<'lab' | 'code' | 'report' | 'readme' | 'interview'>('lab');

  // Multi-frequency timing parameters setup (customized via panels)
  const [timingParams, setTimingParams] = React.useState<TimingParams>({
    tGreenMin: 12, // 12 seconds
    tYellow: 3,    // 3 seconds
    tAllRed: 1,    // 1 second
    tWalk: 8,      // 8 seconds
    tFlash: 0.5,   // 500 ms toggles
  });

  // Simulator Inputs (Driving triggers representing active switches)
  const [vehicleNS, setVehicleNS] = React.useState<boolean>(false);
  const [vehicleEW, setVehicleEW] = React.useState<boolean>(false);
  const [pedBtnPulse, setPedBtnPulse] = React.useState<boolean>(false);
  const [emergencySwitch, setEmergencySwitch] = React.useState<boolean>(false);
  const [nightSwitch, setNightSwitch] = React.useState<boolean>(false);

  // FSM Sequencer Variables
  const [currentState, setCurrentState] = React.useState<FsmState>('S_NS_G');
  const [ticksElapsed, setTicksElapsed] = React.useState<number>(0);
  const [pedestrianLatched, setPedestrianLatched] = React.useState<boolean>(false);
  const [secondsCounter, setSecondsCounter] = React.useState<number>(0);
  const [isPlaying, setIsPlaying] = React.useState<boolean>(true);
  const [simSpeed, setSimSpeed] = React.useState<1 | 5 | 10>(1); // Rate multiplier
  const [blinkClock, setBlinkClock] = React.useState<boolean>(false);

  // GTKWave Trace points history
  const [traceHistory, setTraceHistory] = React.useState<TracePoint[]>([
    {
      id: 0,
      timeLabel: '0.0',
      clk: false,
      tick: false,
      state: 'S_NS_G',
      nsLight: 'GREEN',
      ewLight: 'RED',
      pedWalk: false,
      pedBtn: false,
      emergency: false,
      night: false,
    },
  ]);

  // Handle pedestrian push button pulse click
  const triggerPedestrian = () => {
    setPedestrianLatched(true);
    setPedBtnPulse(true);
    // Transient pulse high
    setTimeout(() => setPedBtnPulse(false), 200);
  };

  // Safe manual reset
  const resetSimulator = () => {
    setCurrentState('S_NS_G');
    setTicksElapsed(0);
    setPedestrianLatched(false);
    setSecondsCounter(0);
    setTraceHistory([
      {
        id: 0,
        timeLabel: '0.0',
        clk: false,
        tick: false,
        state: 'S_NS_G',
        nsLight: 'GREEN',
        ewLight: 'RED',
        pedWalk: false,
        pedBtn: false,
        emergency: false,
        night: false,
      },
    ]);
  };

  // Convert FSM State to traffic bulb labels
  const getLightOutput = (
    state: FsmState,
    road: 'NS' | 'EW' | 'PED'
  ): 'GREEN' | 'YELLOW' | 'RED' | 'WALK' | 'DONT_WALK' => {
    if (state === 'S_EMERG_ALL_RED') {
      if (road === 'PED') return 'DONT_WALK';
      return 'RED';
    }

    if (state === 'S_NIGHT_FLASH') {
      if (road === 'PED') return 'DONT_WALK';
      // Blinking yellow on primary road (NS), blinking red on side (EW)
      if (road === 'NS') {
        return blinkClock ? 'YELLOW' : 'RED';
      } else {
        return blinkClock ? 'RED' : 'RED';
      }
    }

    switch (state) {
      case 'S_NS_G':
        if (road === 'NS') return 'GREEN';
        if (road === 'EW') return 'RED';
        return 'DONT_WALK';
      case 'S_NS_Y':
        if (road === 'NS') return 'YELLOW';
        if (road === 'EW') return 'RED';
        return 'DONT_WALK';
      case 'S_ALL_RED1':
        if (road === 'NS') return 'RED';
        if (road === 'EW') return 'RED';
        return 'DONT_WALK';
      case 'S_EW_G':
        if (road === 'NS') return 'RED';
        if (road === 'EW') return 'GREEN';
        return 'DONT_WALK';
      case 'S_EW_Y':
        if (road === 'NS') return 'RED';
        if (road === 'EW') return 'YELLOW';
        return 'DONT_WALK';
      case 'S_ALL_RED2':
        if (road === 'NS') return 'RED';
        if (road === 'EW') return 'RED';
        return 'DONT_WALK';
      case 'S_PED_WALK':
        if (road === 'NS') return 'RED';
        if (road === 'EW') return 'RED';
        return 'WALK';
      case 'S_PED_CLEAR':
        if (road === 'NS') return 'RED';
        if (road === 'EW') return 'RED';
        return 'DONT_WALK';
      default:
        return 'RED';
    }
  };

  // central FSM model state sequencer ticker (evaluated at 10 Hz / 100ms cycle ticks)
  React.useEffect(() => {
    if (!isPlaying) return;

    const intervalId = setInterval(() => {
      // Advance clock tick blink (0.5s intervals)
      setBlinkClock((prev) => !prev);

      // Compute next simulated tick
      setTicksElapsed((prevTicks) => {
        let currentTicks = prevTicks + 1;
        
        let nextS: FsmState = currentState;
        let clearTicks = false;

        // Emergency Override Preemption Check (Absolute High Priority Level Trigger)
        if (emergencySwitch) {
          if (currentState !== 'S_EMERG_ALL_RED') {
            setCurrentState('S_EMERG_ALL_RED');
            return 0;
          }
          return currentTicks;
        }

        // Night Blinking Mode Check (Next highest priority)
        if (nightSwitch && currentState !== 'S_EMERG_ALL_RED') {
          if (currentState !== 'S_NIGHT_FLASH') {
            setCurrentState('S_NIGHT_FLASH');
            return 0;
          }
          return currentTicks;
        }

        // Standard Sequential FSM Routing Laws
        switch (currentState) {
          case 'S_NS_G':
            if (currentTicks >= timingParams.tGreenMin) {
              // Green cycle ended. Progress if ped wants walk OR side road vehicle wants green
              if (pedestrianLatched || vehicleEW || !vehicleNS) {
                nextS = 'S_NS_Y';
                clearTicks = true;
              }
            }
            break;

          case 'S_NS_Y':
            if (currentTicks >= timingParams.tYellow) {
              nextS = 'S_ALL_RED1';
              clearTicks = true;
            }
            break;

          case 'S_ALL_RED1':
            if (currentTicks >= timingParams.tAllRed) {
              if (pedestrianLatched) {
                nextS = 'S_PED_WALK';
              } else {
                nextS = 'S_EW_G';
              }
              clearTicks = true;
            }
            break;

          case 'S_EW_G':
            if (currentTicks >= timingParams.tGreenMin) {
              if (pedestrianLatched || vehicleNS || !vehicleEW) {
                nextS = 'S_EW_Y';
                clearTicks = true;
              }
            }
            break;

          case 'S_EW_Y':
            if (currentTicks >= timingParams.tYellow) {
              nextS = 'S_ALL_RED2';
              clearTicks = true;
            }
            break;

          case 'S_ALL_RED2':
            if (currentTicks >= timingParams.tAllRed) {
              if (pedestrianLatched) {
                nextS = 'S_PED_WALK';
              } else {
                nextS = 'S_NS_G';
              }
              clearTicks = true;
            }
            break;

          case 'S_PED_WALK':
            if (currentTicks >= timingParams.tWalk) {
              nextS = 'S_PED_CLEAR';
              clearTicks = true;
            }
            break;

          case 'S_PED_CLEAR':
            if (currentTicks >= timingParams.tAllRed) {
              setPedestrianLatched(false); // Unlatch button
              nextS = 'S_NS_G';
              clearTicks = true;
            }
            break;

          case 'S_EMERG_ALL_RED':
            if (!emergencySwitch) {
              nextS = 'S_ALL_RED2'; // Release safely into transitional buffer
              clearTicks = true;
            }
            break;

          case 'S_NIGHT_FLASH':
            if (!nightSwitch) {
              nextS = 'S_ALL_RED2';
              clearTicks = true;
            }
            break;
        }

        if (nextS !== currentState) {
          setCurrentState(nextS);
          return 0;
        }

        return currentTicks;
      });

      // Increment overall virtual operational clock seconds
      setSecondsCounter((prevSec) => {
        const nextSec = prevSec + 1;

        // Record trace points into internal GTKWave vector every 1 simulated second
        setTraceHistory((prevHist) => {
          const nsOut = getLightOutput(currentState, 'NS') as 'GREEN' | 'YELLOW' | 'RED';
          const ewOut = getLightOutput(currentState, 'EW') as 'GREEN' | 'YELLOW' | 'RED';
          const pedOut = getLightOutput(currentState, 'PED') === 'WALK';

          const newPoint: TracePoint = {
            id: nextSec,
            timeLabel: nextSec.toFixed(1),
            clk: nextSec % 2 === 0,
            tick: nextSec % 5 === 0, // Period tick simulation
            state: currentState,
            nsLight: nsOut,
            ewLight: ewOut,
            pedWalk: pedOut,
            pedBtn: pedestrianLatched,
            emergency: emergencySwitch,
            night: nightSwitch,
          };

          const sliced = prevHist.slice(-25); // Cache last 25 logs
          return [...sliced, newPoint];
        });

        return nextSec;
      });

    }, 1000 / simSpeed); // Multiply speed factor rate

    return () => clearInterval(intervalId);
  }, [currentState, isPlaying, simSpeed, timingParams, pedestrianLatched, vehicleNS, vehicleEW, emergencySwitch, nightSwitch, blinkClock]);

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 flex flex-col font-sans select-none" id="primary-applet-shell">
      {/* Upper header navigation display panel */}
      <header className="bg-slate-900 border-b border-slate-800 text-slate-200 py-4 px-6 md:px-12 flex flex-col md:flex-row justify-between items-center gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="bg-cyan-500/10 p-2.5 rounded-xl border border-cyan-500/20 shadow-inner">
            <Cpu className="w-5.5 h-5.5 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-sm md:text-base font-display font-bold uppercase tracking-wider text-slate-100">
              FPGA Traffic Light Controller
            </h1>
            <p className="text-[10px] md:text-xs text-slate-400 font-mono">
              Complete VLSI Design Project Workspace • EE-304 Core Portfolio
            </p>
          </div>
        </div>

        {/* Live Operational Counters */}
        <div className="flex items-center gap-4 flex-wrap text-center md:text-left">
          <div className="bg-slate-950 px-3.5 py-1.5 rounded-lg border border-slate-800/80">
            <span className="block text-[8px] text-slate-500 font-bold font-mono tracking-wider">UPTIME</span>
            <span className="text-xs transition-colors font-mono font-bold text-cyan-400">{secondsCounter}s</span>
          </div>
          <div className="bg-slate-950 px-3.5 py-1.5 rounded-lg border border-slate-800/80">
            <span className="block text-[8px] text-slate-500 font-bold font-mono tracking-wider">ACTIVE STATE</span>
            <span className="text-xs font-mono font-bold text-amber-500">{currentState}</span>
          </div>
          <div className="bg-slate-950 px-3.5 py-1.5 rounded-lg border border-slate-800/80">
            <span className="block text-[8px] text-slate-500 font-bold font-mono tracking-wider">TIMER SECS</span>
            <span className="text-xs font-mono font-bold text-emerald-400">{ticksElapsed}s</span>
          </div>
        </div>
      </header>

      {/* Primary Tab controls */}
      <nav className="bg-slate-900/60 border-b border-slate-800/60 py-2.5 px-6 md:px-12 flex items-center gap-2 overflow-x-auto scrollbar-none">
        {[
          { id: 'lab', label: '🔬 Interactive Simulator', icon: Layout },
          { id: 'code', label: '💻 Verilog Workspace', icon: Cpu },
          { id: 'report', label: '📝 Course Report', icon: FileText },
          { id: 'readme', label: '🌟 GitHub README', icon: BookOpen },
          { id: 'interview', label: '🎓 Interview Preparation', icon: HelpCircle },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 text-xs font-semibold py-1.5 px-3.5 rounded-lg cursor-pointer transition-all ${
                isActive
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Container Viewport */}
      <main className="flex-1 px-4 py-6 md:px-12 md:py-8 overflow-y-auto">
        {activeTab === 'lab' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            
            {/* Left Controls & Parameters Column */}
            <div className="xl:col-span-4 flex flex-col gap-6">
              
              {/* Central Controller Box */}
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl flex flex-col">
                <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-2">
                  <h3 className="font-display font-bold text-sm text-slate-200">
                    FPGA Board Input Toggles
                  </h3>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-1.5 rounded border border-slate-700 hover:text-white cursor-pointer transition"
                      title={isPlaying ? 'Pause simulation clock' : 'Play simulation clock'}
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={resetSimulator}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-1.5 rounded border border-slate-700 hover:text-white cursor-pointer transition"
                      title="Reset FSM Registrars"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Stimuli Inputs Grid */}
                <div className="space-y-4">
                  {/* Pedestrian button press request */}
                  <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <UserCheck className="w-4 h-4 text-cyan-400" />
                      <div>
                        <span className="block text-xs font-bold text-slate-300">ped_btn_raw (Push)</span>
                        <span className="text-[10px] text-slate-500">Triggers Pedestrian Walk</span>
                      </div>
                    </div>
                    <button
                      onClick={triggerPedestrian}
                      disabled={pedestrianLatched}
                      className={`text-xs font-semibold py-1.5 px-3 rounded-lg shadow cursor-pointer transition-all ${
                        pedestrianLatched
                          ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                          : 'bg-cyan-600 hover:bg-cyan-500 text-white transform hover:-translate-y-0.5 active:translate-y-0'
                      }`}
                    >
                      {pedestrianLatched ? 'Latched ✓' : 'Press Pushbutton'}
                    </button>
                  </div>

                  {/* vehicular triggers NS */}
                  <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <Settings2 className="w-4 h-4 text-emerald-400" />
                      <div>
                        <span className="block text-xs font-bold text-slate-300">veh_ns_raw (Loop)</span>
                        <span className="text-[10px] text-slate-500">NS main road vehicle loop sensor</span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={vehicleNS}
                      onChange={(e) => setVehicleNS(e.target.checked)}
                      className="w-4 h-4 cursor-pointer text-cyan-600 focus:ring-0 rounded"
                    />
                  </div>

                  {/* vehicular triggers EW */}
                  <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <Settings2 className="w-4 h-4 text-emerald-400" />
                      <div>
                        <span className="block text-xs font-bold text-slate-300">veh_ew_raw (Loop)</span>
                        <span className="text-[10px] text-slate-500">EW side road vehicle loop sensor</span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={vehicleEW}
                      onChange={(e) => setVehicleEW(e.target.checked)}
                      className="w-4 h-4 cursor-pointer text-cyan-600 focus:ring-0 rounded"
                    />
                  </div>

                  {/* Absolute emergency preemption switch */}
                  <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <Flame className="w-4 h-4 text-red-500" />
                      <div>
                        <span className="block text-xs font-bold text-slate-300">emergency_raw (Switch)</span>
                        <span className="text-[10px] text-slate-500">Forces immediate dual Red light</span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={emergencySwitch}
                      onChange={(e) => setEmergencySwitch(e.target.checked)}
                      className="w-4 h-4 cursor-pointer text-cyan-600 focus:ring-0 rounded"
                    />
                  </div>

                  {/* Night-mode blink warnings */}
                  <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <Moon className="w-4 h-4 text-purple-400" />
                      <div>
                        <span className="block text-xs font-bold text-slate-300">night_raw (Switch)</span>
                        <span className="text-[10px] text-slate-500">Flashes yellow lights</span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={nightSwitch}
                      onChange={(e) => setNightSwitch(e.target.checked)}
                      className="w-4 h-4 cursor-pointer text-cyan-600 focus:ring-0 rounded"
                    />
                  </div>
                </div>
              </div>

              {/* Timing parameters slider controller panel */}
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl flex flex-col">
                <div className="mb-4 border-b border-slate-800 pb-2">
                  <h3 className="font-display font-bold text-sm text-slate-200">
                    Parameterizable Timing Registers (seconds)
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Updates parameters in <code>params.vh</code>.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                      <span>T_GREEN_MIN (Min Green Phase)</span>
                      <span className="text-cyan-400 font-bold">{timingParams.tGreenMin}s</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="30"
                      value={timingParams.tGreenMin}
                      onChange={(e) => setTimingParams({ ...timingParams, tGreenMin: parseInt(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                      <span>T_YELLOW (Yellow Alert)</span>
                      <span className="text-cyan-400 font-bold">{timingParams.tYellow}s</span>
                    </div>
                    <input
                      type="range"
                      min="2"
                      max="6"
                      value={timingParams.tYellow}
                      onChange={(e) => setTimingParams({ ...timingParams, tYellow: parseInt(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                      <span>T_ALLRED (Interlock Clearance Buffer)</span>
                      <span className="text-cyan-400 font-bold">{timingParams.tAllRed}s</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      value={timingParams.tAllRed}
                      onChange={(e) => setTimingParams({ ...timingParams, tAllRed: parseInt(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                      <span>T_WALK (Active Pedestrian Walk)</span>
                      <span className="text-cyan-400 font-bold">{timingParams.tWalk}s</span>
                    </div>
                    <input
                      type="range"
                      min="4"
                      max="15"
                      value={timingParams.tWalk}
                      onChange={(e) => setTimingParams({ ...timingParams, tWalk: parseInt(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  {/* Acceleration clock speed multiplier (great for verification) */}
                  <div className="pt-3 border-t border-slate-800">
                    <span className="block text-xs font-mono text-slate-400 mb-2">Sim Hardware Clock Speed Override</span>
                    <div className="flex gap-2">
                      {([1, 5, 10] as const).map((spd) => (
                        <button
                          key={spd}
                          onClick={() => setSimSpeed(spd)}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded text-xs font-mono font-bold cursor-pointer transition ${
                            simSpeed === spd
                              ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/35'
                              : 'bg-slate-950 text-slate-400 hover:bg-slate-850 hover:text-slate-300 border border-slate-900'
                          }`}
                        >
                          <RefreshCw className={`w-3 h-3 ${simSpeed === spd && isPlaying ? 'animate-spin' : ''}`} />
                          {spd}x {spd === 1 ? 'Real' : spd === 5 ? 'Fast' : 'Turbo'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Middle & Right Animation/Tracer Column */}
            <div className="xl:col-span-8 flex flex-col gap-6">
              
              {/* Animation Map & State Graph Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InteractiveIntersection
                  nsLight={getLightOutput(currentState, 'NS') as any}
                  ewLight={getLightOutput(currentState, 'EW') as any}
                  pedLight={getLightOutput(currentState, 'PED') as any}
                  vehNsActive={vehicleNS}
                  vehEwActive={vehicleEW}
                  isNightMode={nightSwitch && currentState === 'S_NIGHT_FLASH'}
                  isBlinkingY={blinkClock}
                />

                <FsmGraph currentState={currentState} />
              </div>

              {/* GTKWave Waveform screen */}
              <WaveformTracer history={traceHistory} />

              {/* Theory Tab links */}
              <DocumentationTabs />
            </div>

          </div>
        )}

        {activeTab === 'code' && <CodeViewer />}

        {activeTab === 'report' && <ReportGenerator timingParams={timingParams} />}

        {activeTab === 'readme' && <ReadmeExporter />}

        {activeTab === 'interview' && <InterviewPrep />}
      </main>

      {/* Footer system details */}
      <footer className="bg-slate-950 border-t border-slate-900 py-4 px-6 md:px-12 text-center text-[10px] text-slate-500 font-mono">
        FPGA-Based Traffic Light Controller VLSI Project Platform • Designed with strict respect for RTL synthesis timing rules, Metastability-checks, and FSM sequence interlocks. Compiled for GitHub course submissions.
      </footer>
    </div>
  );
}
