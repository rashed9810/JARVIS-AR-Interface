
import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, Activity, Power } from 'lucide-react';

// Audio Helpers
function createBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return { data: btoa(binary), mimeType: 'audio/pcm;rate=16000' };
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const JarvisVoice: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  const nextStartTimeRef = useRef(0);
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);

  // Cleanup function to stop everything
  const stopJarvis = async () => {
    console.log("Stopping Jarvis...");
    setIsActive(false);
    setIsSpeaking(false);
    setVolume(0);

    // 1. Close Gemini Session
    if (sessionRef.current) {
      try {
        await sessionRef.current.close();
      } catch (e) {
        console.warn("Error closing session:", e);
      }
      sessionRef.current = null;
    }

    // 2. Stop Microphone Stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // 3. Disconnect Audio Nodes
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    // 4. Close Audio Contexts
    if (inputContextRef.current) {
      await inputContextRef.current.close();
      inputContextRef.current = null;
    }
    if (outputContextRef.current) {
      await outputContextRef.current.close();
      outputContextRef.current = null;
    }

    // 5. Stop playing audio
    sourcesRef.current.forEach(s => {
        try { s.stop(); } catch(e) {}
    });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  };
  
  const startJarvis = async () => {
    if (!process.env.API_KEY) {
        setError("API KEY MISSING");
        return;
    }
    setError(null);
    
    try {
        // Initialize Audio Contexts
        const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        
        // Ensure contexts are running (mobile/browser policy)
        await inputCtx.resume();
        await outputCtx.resume();

        inputContextRef.current = inputCtx;
        outputContextRef.current = outputCtx;

        const outputNode = outputCtx.createGain();
        outputNode.connect(outputCtx.destination);
        
        // Get Microphone
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        // Initialize Gemini
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        setIsActive(true); // Set UI to active immediately

        const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: () => {
                    console.log("Gemini Connected");
                    // Setup Audio Pipeline
                    const source = inputCtx.createMediaStreamSource(stream);
                    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
                    
                    sourceNodeRef.current = source;
                    processorRef.current = processor;

                    processor.onaudioprocess = (e) => {
                        const inputData = e.inputBuffer.getChannelData(0);
                        
                        // Visualizer Volume
                        let sum = 0;
                        for(let i=0; i<inputData.length; i+=10) sum += Math.abs(inputData[i]);
                        const avg = sum / (inputData.length / 10);
                        setVolume(Math.min(100, avg * 800));

                        const pcmBlob = createBlob(inputData);
                        
                        // Send to Gemini
                        sessionPromise.then(session => {
                            if(sessionRef.current) { // Only send if still active
                                session.sendRealtimeInput({ media: pcmBlob });
                            }
                        });
                    };
                    
                    source.connect(processor);
                    processor.connect(inputCtx.destination);
                },
                onmessage: async (msg: LiveServerMessage) => {
                    const audioStr = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                    if (audioStr) {
                        setIsSpeaking(true);
                        
                        const startT = nextStartTimeRef.current;
                        // Ensure we don't schedule in the past
                        nextStartTimeRef.current = Math.max(startT, outputCtx.currentTime);
                        
                        const audioBuffer = await decodeAudioData(decode(audioStr), outputCtx, 24000, 1);
                        const source = outputCtx.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputNode);
                        
                        source.addEventListener('ended', () => {
                            sourcesRef.current.delete(source);
                            if (sourcesRef.current.size === 0) setIsSpeaking(false);
                        });
                        
                        source.start(nextStartTimeRef.current);
                        nextStartTimeRef.current += audioBuffer.duration;
                        sourcesRef.current.add(source);
                    }
                    
                    if (msg.serverContent?.interrupted) {
                        console.log("Interrupted");
                        sourcesRef.current.forEach(s => {
                            try { s.stop(); } catch(e){}
                        });
                        sourcesRef.current.clear();
                        nextStartTimeRef.current = 0;
                        setIsSpeaking(false);
                    }
                },
                onclose: () => {
                    console.log("Gemini Closed");
                    stopJarvis();
                },
                onerror: (e) => {
                    console.error("Gemini Error", e);
                    setError("CONNECTION LOST");
                    stopJarvis();
                }
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } } },
                systemInstruction: "You are J.A.R.V.I.S. The user is Tony Stark. You are an advanced AI HUD. Keep responses extremely concise, witty, technical, and helpful. No long monologues. Address him as Sir or Mr. Stark."
            }
        });

        // Store session ref immediately when promise resolves
        sessionPromise.then(sess => {
            sessionRef.current = sess;
        }).catch(err => {
            console.error("Connection Failed", err);
            setError("CONN FAILED");
            stopJarvis();
        });

    } catch (err) {
        console.error("Setup failed", err);
        setError("AUDIO/INIT FAIL");
        stopJarvis();
    }
  };

  return (
    <div className="relative w-full flex flex-col items-center justify-end h-48">
        
        {/* Waveform Visualization (Simulated) */}
        <div className="absolute bottom-24 w-full max-w-xs flex justify-center items-end h-12 gap-1 pointer-events-none">
            {isActive && [...Array(20)].map((_, i) => {
                // Create a symmetrical wave pattern
                const center = 10;
                const dist = Math.abs(i - center);
                const h = isSpeaking 
                    ? Math.random() * 40 + 10 
                    : Math.max(2, (volume * 2) / (dist + 1) + Math.random() * 5);
                
                return (
                    <div 
                        key={i} 
                        className={`w-1 bg-cyan-400/80 transition-all duration-75 rounded-t-sm ${isSpeaking ? 'bg-cyan-300' : 'bg-cyan-500/50'}`}
                        style={{ height: `${h}px` }}
                    />
                );
            })}
        </div>

        {/* Main Control */}
        <button 
            className="relative group outline-none" 
            onClick={isActive ? stopJarvis : startJarvis}
            disabled={!!error && error !== "API KEY MISSING" && error !== "CONNECTION LOST" && error !== "CONN FAILED"} // Allow retry on connection errors
        >
            {/* Status Ring */}
            <div className={`
                absolute inset-[-10px] rounded-full border border-cyan-500/30 
                transition-all duration-1000
                ${isActive ? 'animate-[spin_10s_linear_infinite] opacity-100 scale-110' : 'opacity-0 scale-90'}
            `} style={{ borderStyle: 'dashed' }}></div>
            
            <div className={`
                absolute inset-[-4px] rounded-full border border-cyan-400 
                transition-all duration-300
                ${isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}
            `}></div>

            {/* Core Icon */}
            <div className={`
                relative w-14 h-14 rounded-full flex items-center justify-center 
                border transition-all duration-300 backdrop-blur-md
                ${isActive 
                    ? 'bg-cyan-900/40 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.4)]' 
                    : 'bg-black/60 border-gray-600 hover:border-cyan-500 hover:shadow-[0_0_10px_rgba(34,211,238,0.2)]'
                }
                ${error ? 'border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.4)]' : ''}
            `}>
                {error ? (
                     <Power className="w-6 h-6 text-red-500" />
                ) : isActive ? (
                     <Activity className={`w-6 h-6 text-cyan-300 ${isSpeaking ? 'animate-pulse' : ''}`} />
                ) : (
                     <MicOff className="w-5 h-5 text-gray-400 group-hover:text-cyan-400" />
                )}
            </div>
        </button>

        {/* Status Text */}
        <div className="mt-4 text-center h-8">
             <div className={`font-mono-tech text-[10px] tracking-[0.2em] uppercase transition-colors ${error ? 'text-red-400' : 'text-cyan-400'}`}>
                {error ? error : (isActive ? (isSpeaking ? "TRANSMITTING" : "LISTENING") : "SYSTEM IDLE")}
             </div>
             {isActive && !error && (
                 <div className="w-24 h-[1px] bg-cyan-500/30 mx-auto mt-1 relative overflow-hidden">
                    <div className="absolute inset-0 bg-cyan-400/80 w-full animate-[shimmer_2s_infinite_linear] -translate-x-full"></div>
                 </div>
             )}
        </div>
    </div>
  );
};
