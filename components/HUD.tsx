
import React, { useState, useEffect, useRef } from 'react';

interface Metrics {
  heartRate: number;
  bloodPressure: string;
  bodyTemp: number;
}

interface HUDProps {
  x: number;
  y: number;
  metrics: Metrics;
}

export const HUD: React.FC<HUDProps> = ({ x, y, metrics }) => {
  const pos = useRef({ x, y });
  const requestRef = useRef<number>(0);
  const [renderPos, setRenderPos] = useState({ x, y });
  const [booted, setBooted] = useState(false);
  const [targetMetrics, setTargetMetrics] = useState(metrics);

  // Animation Loop for Smooth Movement
  const animate = () => {
    const dx = x - pos.current.x;
    const dy = y - pos.current.y;
    
    // Easing factor
    pos.current.x += dx * 0.14; 
    pos.current.y += dy * 0.14;

    setRenderPos({ ...pos.current });
    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    // Startup sequence
    const timer = setTimeout(() => setBooted(true), 100);
    requestRef.current = requestAnimationFrame(animate);
    return () => {
        cancelAnimationFrame(requestRef.current);
        clearTimeout(timer);
    };
  }, [x, y]);

  useEffect(() => {
    setTargetMetrics(metrics);
  }, [metrics]);

  // Simulate scanning data
  const [scanData, setScanData] = useState<string[]>([]);
  useEffect(() => {
      const interval = setInterval(() => {
          const hex = Math.floor(Math.random()*16777215).toString(16).toUpperCase().padStart(6, '0');
          setScanData(prev => [`0x${hex}`, ...prev.slice(0, 4)]);
      }, 200);
      return () => clearInterval(interval);
  }, []);

  // Offset HUD to the right of the face
  const style = {
    left: `calc(${renderPos.x * 100}% + 180px)`, 
    top: `${renderPos.y * 100}%`,
    transform: 'translate(-50%, -50%)'
  };

  return (
    <div 
      className={`absolute pointer-events-none z-20 transition-opacity duration-500 ${booted ? 'opacity-100' : 'opacity-0'}`}
      style={style}
    >
      {/* HUD Container */}
      <div className="relative w-80 h-80 flex items-center justify-center scale-75 md:scale-100">
         
         {/* 1. Rotating Rings */}
         <div className="absolute inset-0 animate-[spin_30s_linear_infinite]">
             <svg viewBox="0 0 400 400" className="w-full h-full opacity-40">
                 <circle cx="200" cy="200" r="180" fill="none" stroke="#06b6d4" strokeWidth="1" strokeDasharray="50 20" />
                 <circle cx="200" cy="200" r="175" fill="none" stroke="#06b6d4" strokeWidth="0.5" />
             </svg>
         </div>

         <div className="absolute inset-0 animate-[spin_20s_linear_infinite_reverse]">
             <svg viewBox="0 0 400 400" className="w-full h-full opacity-50">
                 <path d="M 200 40 A 160 160 0 0 1 360 200" fill="none" stroke="#0ea5e9" strokeWidth="2" />
                 <path d="M 200 360 A 160 160 0 0 1 40 200" fill="none" stroke="#06b6d4" strokeWidth="2" />
             </svg>
         </div>

         {/* 2. Central Locking Mechanism */}
         <div className="absolute inset-0 flex items-center justify-center">
             {/* Triangle Reticle */}
             <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[15px] border-t-cyan-400 opacity-80 translate-y-[-60px]"></div>
             <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[15px] border-b-cyan-400 opacity-80 translate-y-[60px]"></div>
             
             {/* Center Circle */}
             <div className="absolute w-32 h-32 border border-cyan-500/60 rounded-full flex items-center justify-center animate-pulse">
                 <div className="w-1.5 h-1.5 bg-cyan-200 rounded-full shadow-[0_0_8px_#00ffff]"></div>
                 <div className="absolute w-full h-[1px] bg-cyan-500/30 rotate-45"></div>
                 <div className="absolute w-full h-[1px] bg-cyan-500/30 -rotate-45"></div>
             </div>
         </div>

         {/* 3. Connector Line to Face */}
         <div className="absolute right-[62%] top-1/2 w-32 h-[1px] bg-gradient-to-r from-transparent to-cyan-500/70 origin-right rotate-12">
             <div className="absolute right-0 top-[-2px] w-1 h-1 bg-cyan-400 rounded-full shadow-[0_0_5px_#00ffff]"></div>
         </div>

         {/* 4. Data Panels */}
         <div className="absolute -right-4 top-1/3 flex flex-col gap-3 w-36">
             {/* Panel 1: Biometrics */}
             <div className="bg-black/50 backdrop-blur-md border-l-2 border-cyan-400 p-2.5 transform skew-x-[-10deg] rounded-sm">
                 <h3 className="text-[11px] font-mono-tech text-cyan-300 border-b border-cyan-700/50 mb-2 uppercase tracking-wider">VITALS</h3>
                 <div className="flex justify-between text-[10px] text-cyan-500 font-mono mb-1.5">
                     <span>HR:</span>
                     <span className="text-cyan-200">{targetMetrics.heartRate} BPM</span>
                 </div>
                 <div className="flex justify-between text-[10px] text-cyan-500 font-mono mb-1.5">
                     <span>BP:</span>
                     <span className="text-cyan-200">{targetMetrics.bloodPressure}</span>
                 </div>
                 <div className="flex justify-between text-[10px] text-cyan-500 font-mono">
                     <span>TEMP:</span>
                     <span className="text-cyan-200">{targetMetrics.bodyTemp.toFixed(1)}°C</span>
                 </div>
                 <div className="w-full h-1.5 bg-cyan-900/40 mt-2 rounded-full overflow-hidden">
                     <div className="h-full bg-gradient-to-r from-cyan-500 to-cyan-300 w-3/4 shadow-[0_0_8px_#06b6d4]"></div>
                 </div>
             </div>

             {/* Panel 2: Status Code */}
             <div className="bg-black/50 backdrop-blur-md border-r-2 border-cyan-400 p-2.5 text-right transform skew-x-[10deg] rounded-sm">
                 <div className="text-[9px] font-mono text-cyan-600 leading-relaxed">
                     {scanData.map((code, i) => (
                         <div key={i} style={{opacity: 1 - i*0.18}} className="text-cyan-500">{code}</div>
                     ))}
                 </div>
             </div>

             {/* Panel 3: System Status */}
             <div className="bg-black/50 backdrop-blur-md border-l-2 border-cyan-400 p-2.5 transform skew-x-[-10deg] rounded-sm">
                 <div className="text-[9px] font-mono text-cyan-600 space-y-0.5">
                     <div className="flex justify-between">
                         <span>SYS:</span>
                         <span className="text-green-400">ACTIVE</span>
                     </div>
                     <div className="flex justify-between">
                         <span>ENC:</span>
                         <span className="text-cyan-300">AES-256</span>
                     </div>
                 </div>
             </div>
         </div>

      </div>
    </div>
  );
};
