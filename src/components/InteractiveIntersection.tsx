import React from 'react';

interface InteractiveIntersectionProps {
  nsLight: 'RED' | 'YELLOW' | 'GREEN';
  ewLight: 'RED' | 'YELLOW' | 'GREEN';
  pedLight: 'WALK' | 'DONT_WALK';
  vehNsActive: boolean;
  vehEwActive: boolean;
  isNightMode: boolean;
  isBlinkingY: boolean; // night mode status
}

export default function InteractiveIntersection({
  nsLight,
  ewLight,
  pedLight,
  vehNsActive,
  vehEwActive,
  isNightMode,
  isBlinkingY,
}: InteractiveIntersectionProps) {
  // Let's draw a beautiful 4-way intersection map
  // Width/Height: 480x480
  
  // Animation coordinates: we can animate a small car on NS and EW
  // If light is red, the car stops near stop-line. If green, it flows!
  const [carNsOffset, setCarNsOffset] = React.useState(70);
  const [carEwOffset, setCarEwOffset] = React.useState(70);
  const [pedestrianOffset, setPedestrianOffset] = React.useState(60);

  React.useEffect(() => {
    let animId: number;
    let lastTime = 0;

    const animate = (timestamp: number) => {
      if (!lastTime) lastTime = timestamp;
      const dt = (timestamp - lastTime) / 1000;
      lastTime = timestamp;

      // Animate NS Road Car (starts north, travels south)
      setCarNsOffset((prev) => {
        const stopLine = 160;
        // If NS light is red or yellow, and car is north of stop-line, stop it.
        const lightIsStop = nsLight === 'RED' || nsLight === 'YELLOW';
        
        let targetSpeed = 80; // pixels per second
        if (isNightMode) {
          // Night mode: blinking yellow on main (NS), blinking red on side (EW)
          // NS flows slowly
          targetSpeed = 40;
        }

        if (lightIsStop && prev >= 50 && prev < stopLine) {
          // Slow down and stop before stopLine
          const dist = stopLine - prev;
          if (dist < 4) return stopLine - 4;
          return prev + targetSpeed * dt * (dist / 110);
        } else {
          // Drive ahead
          let nextVal = prev + targetSpeed * dt;
          if (nextVal > 430) {
            return vehNsActive ? 10 : -50; // loop or hide
          }
          return nextVal;
        }
      });

      // Animate EW Road Car (starts west, travels east)
      setCarEwOffset((prev) => {
        const stopLine = 160;
        const lightIsStop = ewLight === 'RED' || ewLight === 'YELLOW';
        
        let targetSpeed = 80;
        if (isNightMode) {
          // Side road must yield (stop/slow at flashing red)
          targetSpeed = 15;
        }

        if (lightIsStop && prev >= 50 && prev < stopLine) {
          const dist = stopLine - prev;
          if (dist < 4) return stopLine - 4;
          return prev + targetSpeed * dt * (dist / 110);
        } else {
          let nextVal = prev + targetSpeed * dt;
          if (nextVal > 430) {
            return vehEwActive ? 10 : -50; // loop or hide
          }
          return nextVal;
        }
      });

      // Animate Pedestrian on East Crosswalk (crosses W to E or back)
      setPedestrianOffset((prev) => {
        const walkActive = pedLight === 'WALK';
        if (walkActive) {
          // Moves across crosswalk (from 170 to 310)
          let nextVal = prev + 50 * dt;
          if (nextVal > 310) return 175; // cycle back
          return nextVal;
        } else {
          // Retreats back to safety corners or waits near coordinate 170
          if (prev > 180) {
            return prev - 60 * dt;
          }
          return 170;
        }
      });

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [nsLight, ewLight, pedLight, vehNsActive, vehEwActive, isNightMode]);

  // Determine light states
  const nsR_on = isNightMode ? !isBlinkingY : nsLight === 'RED';
  const nsY_on = isNightMode ? isBlinkingY : nsLight === 'YELLOW';
  const nsG_on = isNightMode ? false : nsLight === 'GREEN';

  const ewR_on = isNightMode ? isBlinkingY : ewLight === 'RED';
  const ewY_on = isNightMode ? false : ewLight === 'YELLOW';
  const ewG_on = isNightMode ? false : ewLight === 'GREEN';

  const pW_on = pedLight === 'WALK';
  const pDW_on = pedLight === 'DONT_WALK';

  return (
    <div className="flex flex-col items-center bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl w-full max-w-[500px]" id="intersection-widget">
      <div className="flex justify-between items-center w-full mb-3 pb-1 border-b border-slate-800">
        <h4 className="font-display font-semibold text-sm text-slate-300">
          Intersection Display Map
        </h4>
        <div className="flex gap-2 items-center">
          <span className="inline-flex rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-400 border border-emerald-500/20">
            {isNightMode ? 'Night Mode' : 'Normal Cycle'}
          </span>
          <span className="text-[10px] font-mono text-slate-500">50 MHz Simulated</span>
        </div>
      </div>

      <div className="relative w-full aspect-square bg-[#1e293b] rounded-xl overflow-hidden shadow-inner border border-slate-950">
        <svg className="w-full h-full select-none" viewBox="0 0 480 480">
          {/* Background Sidewalk Corners */}
          <rect x="0" y="0" width="160" height="160" fill="#475569" rx="8" />
          <rect x="320" y="0" width="160" height="160" fill="#475569" rx="8" />
          <rect x="0" y="320" width="160" height="160" fill="#475569" rx="8" />
          <rect x="320" y="320" width="160" height="160" fill="#475569" rx="8" />

          {/* Sidewalk Borders/Curbs */}
          <line x1="160" y1="0" x2="160" y2="480" stroke="#64748b" strokeWidth="4" />
          <line x1="320" y1="0" x2="320" y2="480" stroke="#64748b" strokeWidth="4" />
          <line x1="0" y1="160" x2="480" y2="160" stroke="#64748b" strokeWidth="4" />
          <line x1="0" y1="320" x2="480" y2="320" stroke="#64748b" strokeWidth="4" />

          {/* Asphalt Road beds */}
          <rect x="162" y="0" width="156" height="480" fill="#334155" />
          <rect x="0" y="162" width="480" height="156" fill="#334155" />

          {/* Yellow Double Center Lines */}
          <line x1="238" y1="0" x2="238" y2="480" stroke="#eab308" strokeWidth="2" strokeDasharray="6 4" />
          <line x1="242" y1="0" x2="242" y2="480" stroke="#eab308" strokeWidth="2" strokeDasharray="6 4" />
          
          <line x1="0" y1="238" x2="480" y2="238" stroke="#eab308" strokeWidth="2" strokeDasharray="6 4" />
          <line x1="0" y1="242" x2="480" y2="242" stroke="#eab308" strokeWidth="2" strokeDasharray="6 4" />

          {/* Stop boundaries */}
          <line x1="160" y1="160" x2="240" y2="160" stroke="#ffffff" strokeWidth="5" /> {/* North Stop */}
          <line x1="240" y1="320" x2="320" y2="320" stroke="#ffffff" strokeWidth="5" /> {/* South Stop */}
          <line x1="160" y1="240" x2="160" y2="320" stroke="#ffffff" strokeWidth="5" /> {/* West Stop */}
          <line x1="320" y1="160" x2="320" y2="240" stroke="#ffffff" strokeWidth="5" /> {/* East Stop */}

          {/* Pedestrian Zebra Crosswalks */}
          {/* North Zebra */}
          <g stroke="#ffffff" strokeWidth="4" opacity="0.8">
            <line x1="170" y1="130" x2="170" y2="150" />
            <line x1="190" y1="130" x2="190" y2="150" />
            <line x1="210" y1="130" x2="210" y2="150" />
            <line x1="230" y1="130" x2="230" y2="150" />
            <line x1="250" y1="130" x2="250" y2="150" />
            <line x1="270" y1="130" x2="270" y2="150" />
            <line x1="290" y1="130" x2="290" y2="150" />
            <line x1="310" y1="130" x2="310" y2="150" />
          </g>

          {/* South Zebra */}
          <g stroke="#ffffff" strokeWidth="4" opacity="0.8">
            <line x1="170" y1="330" x2="170" y2="350" />
            <line x1="190" y1="330" x2="190" y2="350" />
            <line x1="210" y1="330" x2="210" y2="350" />
            <line x1="230" y1="330" x2="230" y2="350" />
            <line x1="250" y1="330" x2="250" y2="350" />
            <line x1="270" y1="330" x2="270" y2="350" />
            <line x1="290" y1="330" x2="290" y2="350" />
            <line x1="310" y1="330" x2="310" y2="350" />
          </g>

          {/* East Zebra (The one our animated pedestrian actually crosses!) */}
          <g stroke="#ffffff" strokeWidth="4" opacity="0.8">
            <line x1="330" y1="170" x2="350" y2="170" />
            <line x1="330" y1="190" x2="350" y2="190" />
            <line x1="330" y1="210" x2="350" y2="210" />
            <line x1="330" y1="230" x2="350" y2="230" />
            <line x1="330" y1="250" x2="350" y2="250" />
            <line x1="330" y1="270" x2="350" y2="270" />
            <line x1="330" y1="290" x2="350" y2="290" />
            <line x1="330" y1="310" x2="350" y2="310" />
          </g>

          {/* West Zebra */}
          <g stroke="#ffffff" strokeWidth="4" opacity="0.8">
            <line x1="130" y1="170" x2="150" y2="170" />
            <line x1="130" y1="190" x2="150" y2="190" />
            <line x1="130" y1="210" x2="150" y2="210" />
            <line x1="130" y1="230" x2="150" y2="230" />
            <line x1="130" y1="250" x2="150" y2="250" />
            <line x1="130" y1="270" x2="150" y2="270" />
            <line x1="130" y1="290" x2="150" y2="290" />
            <line x1="130" y1="310" x2="150" y2="310" />
          </g>

          {/* Lane dividers (dashed white) */}
          <line x1="198" y1="0" x2="198" y2="160" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />
          <line x1="282" y1="0" x2="282" y2="160" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />
          <line x1="198" y1="320" x2="198" y2="480" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />
          <line x1="282" y1="320" x2="282" y2="480" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />

          <line x1="0" y1="198" x2="160" y2="198" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />
          <line x1="320" y1="198" x2="480" y2="198" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />
          <line x1="0" y1="282" x2="160" y2="282" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />
          <line x1="320" y1="282" x2="480" y2="282" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="5 5" />

          {/* ANIMATED CAR NS (Moving South, coordinates: X=210 (Southbound lane)) */}
          {carNsOffset > 0 && (
            <g transform={`translate(205, ${carNsOffset})`}>
              {/* Car Body */}
              <rect x="0" y="0" width="22" height="38" rx="5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
              {/* Windshield */}
              <rect x="2" y="8" width="18" height="8" rx="1.5" fill="#93c5fd" opacity="0.8" />
              {/* Roof */}
              <rect x="3" y="16" width="16" height="15" rx="2" fill="#b91c1c" />
              {/* Headlights */}
              <circle cx="4" cy="4" r="2.5" fill="#fef08a" />
              <circle cx="18" cy="4" r="2.5" fill="#fef08a" />
              {/* Tail Lights */}
              <rect x="2" y="36" width="4" height="2" fill="#ef4444" />
              <rect x="16" y="36" width="4" height="2" fill="#ef4444" />
            </g>
          )}

          {/* ANIMATED CAR EW (Moving East, coordinates: Y=255 (Eastbound lane)) */}
          {carEwOffset > 0 && (
            <g transform={`translate(${carEwOffset}, 250)`}>
              {/* Car Body */}
              <rect x="0" y="0" width="38" height="22" rx="5" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="1.5" />
              {/* Windshield */}
              <rect x="22" y="2" width="8" height="18" rx="1.5" fill="#93c5fd" opacity="0.8" />
              {/* Roof */}
              <rect x="7" y="3" width="15" height="16" rx="2" fill="#1d4ed8" />
              {/* Headlights */}
              <circle cx="34" cy="4" r="2.5" fill="#fef08a" />
              <circle cx="34" cy="18" r="2.5" fill="#fef08a" />
              {/* Tail Lights */}
              <rect x="0" y="2" width="2" height="4" fill="#ef4444" />
              <rect x="0" y="16" width="2" height="4" fill="#ef4444" />
            </g>
          )}

          {/* ANIMATED PEDESTRIAN (Crossing East Zebra: X=340, Y=pedestrianOffset) */}
          <g transform={`translate(334, ${pedestrianOffset})`}>
            {/* Outer shadow */}
            <circle cx="6" cy="6" r="8" fill="#000000" opacity="0.3" />
            {/* Person representation */}
            <circle cx="6" cy="6" r="5" fill={pedLight === 'WALK' ? '#4ade80' : '#f87171'} stroke="#0f172a" strokeWidth="1.5" />
            {/* Backpack/torso indicator */}
            <rect x="3" y="4" width="6" height="4" rx="1" fill="#1e293b" />
          </g>

          {/* PHYSICAL DESIGN WORKINGS: Traffic Light Physical Heads */}
          
          {/* North-South Traffic Light Box (Located at South-West Corner of top sidewalk, facing North traffic: X=135, Y=135) */}
          <g transform="translate(130, 120)">
            <rect x="0" y="0" width="24" height="44" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
            {/* Red Light */}
            <circle cx="12" cy="10" r="4.5" fill={nsR_on ? '#ef4444' : '#1e293b'} stroke="#0f172a" strokeWidth="0.5" />
            <circle cx="12" cy="10" r="3.5" fill={nsR_on ? '#fca5a5' : 'transparent'} opacity="0.6" />
            {/* Yellow Light */}
            <circle cx="12" cy="22" r="4.5" fill={nsY_on ? '#f59e0b' : '#1e293b'} stroke="#0f172a" strokeWidth="0.5" />
            <circle cx="12" cy="22" r="3.5" fill={nsY_on ? '#fde047' : 'transparent'} opacity="0.6" />
            {/* Green Light */}
            <circle cx="12" cy="34" r="4.5" fill={nsG_on ? '#10b981' : '#1e293b'} stroke="#0f172a" strokeWidth="0.5" />
            <circle cx="12" cy="34" r="3.5" fill={nsG_on ? '#6ee7b7' : 'transparent'} opacity="0.6" />
          </g>
          {/* Label NS */}
          <text x="142" y="112" fill="#94a3b8" fontSize="10" fontFamily="monospace" textAnchor="middle" fontWeight="bold">NS</text>

          {/* East-West Traffic Light Box (Located at South-West Corner facing East/West traffic: X=326, Y=326) */}
          <g transform="translate(326, 316)">
            <rect x="0" y="0" width="24" height="44" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
            {/* Red Light */}
            <circle cx="12" cy="10" r="4.5" fill={ewR_on ? '#ef4444' : '#1e293b'} stroke="#0f172a" strokeWidth="0.5" />
            <circle cx="12" cy="10" r="3.5" fill={ewR_on ? '#fca5a5' : 'transparent'} opacity="0.6" />
            {/* Yellow Light */}
            <circle cx="12" cy="22" r="4.5" fill={ewY_on ? '#f59e0b' : '#1e293b'} stroke="#0f172a" strokeWidth="0.5" />
            <circle cx="12" cy="22" r="3.5" fill={ewY_on ? '#fde047' : 'transparent'} opacity="0.6" />
            {/* Green Light */}
            <circle cx="12" cy="34" r="4.5" fill={ewG_on ? '#10b981' : '#1e293b'} stroke="#0f172a" strokeWidth="0.5" />
            <circle cx="12" cy="34" r="3.5" fill={ewG_on ? '#6ee7b7' : 'transparent'} opacity="0.6" />
          </g>
          {/* Label EW */}
          <text x="338" y="372" fill="#94a3b8" fontSize="10" fontFamily="monospace" textAnchor="middle" fontWeight="bold">EW</text>

          {/* North Pedestrian Signal Box (X=330, Y=125) */}
          <g transform="translate(332, 125)">
            <rect x="0" y="0" width="16" height="26" rx="2" fill="#1e293b" stroke="#475569" strokeWidth="1" />
            {/* Hand (Red/Dont Walk) */}
            <circle cx="8" cy="6" r="3" fill={pDW_on ? '#ea580c' : '#0f172a'} />
            {/* Walking Silhoutte (Walk Green) */}
            <polygon points="6,21 10,21 8,16" fill={pW_on ? '#22c55e' : '#0f172a'} />
            <circle cx="8" cy="14" r="1.5" fill={pW_on ? '#22c55e' : '#0f172a'} />
          </g>
          {/* Pedestrian Sign Marker Label */}
          <text x="340" y="118" fill="#94a3b8" fontSize="9" fontFamily="monospace" textAnchor="middle">PED</text>
        </svg>

        {/* Dynamic street label overlay icons for clarity */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-slate-900/80 px-2 py-0.5 rounded text-[10px] font-semibold text-slate-400 border border-slate-700 pointer-events-none select-none">
          NORTH-SOUTH MAIN ROAD
        </div>
        <div className="absolute left-1 top-1/2 -translate-y-1/2 bg-slate-900/80 px-2 py-0.5 rounded text-[10px] font-semibold text-slate-400 border border-slate-700 pointer-events-none select-none rotate-90 origin-left">
          EAST-WEST SIDE
        </div>

        {/* Quick color legend in overlay */}
        <div className="absolute bottom-2 right-2 flex flex-col gap-1 bg-slate-900/80 p-2 rounded text-[10px] font-mono text-slate-400 border border-slate-700 pointer-events-none select-none">
          <div className="flex gap-1.5 items-center">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Active Green
          </div>
          <div className="flex gap-1.5 items-center">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span> Clearance Yellow
          </div>
          <div className="flex gap-1.5 items-center">
            <span className="w-2 h-2 rounded-full bg-red-500"></span> Interlock Red
          </div>
        </div>
      </div>
    </div>
  );
}
