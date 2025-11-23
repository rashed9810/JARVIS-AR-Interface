
import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, Activity, AlertTriangle } from 'lucide-react';

// Audio Helpers
function createBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = Math.max(-1, Math.min(1, data[i])) * 32767;
  }
  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return { data: btoa(binary), mimeType: 'audio/pcm;rate=16000' };
}

function decode(base64: string): Uint8Array {
  try {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  } catch (e) {
    console.warn("Decode error:", e);
    return new Uint8Array();
  }
}

async function decodeAudioData(
  data: Uint8Array, 
  ctx: AudioContext, 
  sampleRate: number, 
  numChannels: number
): Promise<AudioBuffer> {
  try {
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
  } catch (e) {
    console.warn("Audio decode error:", e);
    return ctx.createBuffer(numChannels, sampleRate, sampleRate);
  }
}

export const JarvisVoice: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  
  const nextStartTimeRef = useRef(0);
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const retryCountRef = useRef(0);
  const maxRetries = 3;

  // Check API Key on mount
  useEffect(() => {
    const hasApiKey = !!process.env.GEMINI_API_KEY || !!process.env.API_KEY;
    setApiKeyMissing(!hasApiKey);
  }, []);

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
      streamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch (e) {
          console.warn("Error stopping track:", e);
        }
      });
      streamRef.current = null;
    }

    // 3. Disconnect Audio Nodes
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch (e) {
        console.warn("Error disconnecting source:", e);
      }
      sourceNodeRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch (e) {
        console.warn("Error disconnecting processor:", e);
      }
      processorRef.current = null;
    }

    // 4. Close Audio Contexts
    if (inputContextRef.current && inputContextRef.current.state !== 'closed') {
      try {
        await inputContextRef.current.close();
      } catch (e) {
        console.warn("Error closing input context:", e);
      }
      inputContextRef.current = null;
    }
    if (outputContextRef.current && outputContextRef.current.state !== 'closed') {
      try {
        await outputContextRef.current.close();
      } catch (e) {
        console.warn("Error closing output context:", e);
      }
      outputContextRef.current = null;
    }

    // 5. Stop playing audio
    sourcesRef.current.forEach(s => {
        try { 
          s.stop(); 
        } catch(e) {
          console.warn("Error stopping audio source:", e);
        }
    });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopJarvis();
    };
  }, []);
  
  const startJarvis = async () => {
    if (apiKeyMissing) {
        setError("API_KEY_NOT_SET");
        return;
    }
    
    if (retryCountRef.current >= maxRetries) {
        setError("MAX_RETRIES");
        return;
    }

    setError(null);
    retryCountRef.current += 1;
    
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
        outputNode.gain.value = 0.7; // Limit output volume
        outputNode.connect(outputCtx.destination);
        
        // Get Microphone
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
        streamRef.current = stream;

        // Initialize Gemini
        const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
        const ai = new GoogleGenAI({ apiKey: apiKey! });
        
        setIsActive(true); // Set UI to active immediately

        const sessionPromise = ai.live.connect({
            model: 'gemini-2.0-flash-exp',
            callbacks: {
                onopen: () => {
                    console.log("Gemini Connected");
                    retryCountRef.current = 0; // Reset retry count on success
                    
                    // Setup Audio Pipeline
                    const source = inputCtx.createMediaStreamSource(stream);
                    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
                    
                    sourceNodeRef.current = source;
                    processorRef.current = processor;

                    processor.onaudioprocess = (e) => {
                        try {
                          const inputData = e.inputBuffer.getChannelData(0);
                          
                          // Visualizer Volume
                          let sum = 0;
                          for(let i=0; i<inputData.length; i+=10) sum += Math.abs(inputData[i]);
                          const avg = sum / (inputData.length / 10);
                          setVolume(Math.min(100, avg * 800));

                          const pcmBlob = createBlob(inputData);
                          
                          // Send to Gemini
                          if(sessionRef.current) {
                              sessionRef.current.sendRealtimeInput({ media: pcmBlob });
                          }
                        } catch (err) {
                          console.warn("Audio processing error:", err);
                        }
                    };
                    
                    source.connect(processor);
                    processor.connect(inputCtx.destination);
                },
                onmessage: async (msg: LiveServerMessage) => {
                    try {
                      const audioStr = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                      if (audioStr && audioStr.length > 0) {
                          setIsSpeaking(true);
                          
                          const startT = nextStartTimeRef.current;
                          nextStartTimeRef.current = Math.max(startT, outputCtx.currentTime + 0.01);
                          
                          const audioData = decode(audioStr);
                          if (audioData.length > 0) {
                            const audioBuffer = await decodeAudioData(audioData, outputCtx, 24000, 1);
                            const source = outputCtx.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputNode);
                            
                            source.addEventListener('ended', () => {
                                sourcesRef.current.delete(source);
                                if (sourcesRef.current.size === 0) setIsSpeaking(false);
                            }, { once: true });
                            
                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += audioBuffer.duration;
                            sourcesRef.current.add(source);
                          }
                      }
                      
                      if (msg.serverContent?.interrupted) {
                          console.log("Session interrupted");
                          sourcesRef.current.forEach(s => {
                              try { s.stop(); } catch(e){}
                          });
                          sourcesRef.current.clear();
                          nextStartTimeRef.current = 0;
                          setIsSpeaking(false);
                      }
                    } catch (err) {
                      console.warn("Message handling error:", err);
                    }
                },
                onclose: () => {
                    console.log("Gemini Closed");
                    stopJarvis();
                },
                onerror: (e: any) => {
                    console.error("Gemini Error", e);
                    const errorMsg = e?.message || String(e);
                    if (errorMsg.includes('API') || errorMsg.includes('authentication')) {
                      setError("INVALID_API_KEY");
                    } else {
                      setError("CONN_ERROR");
                    }
                    stopJarvis();
                }
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Falcon' } } },
                systemInstruction: "You are J.A.R.V.I.S., an advanced AI interface. Keep responses extremely concise, witty, and technical. Be helpful and efficient. Address the user respectfully."
            }
        });

        // Store session ref when promise resolves
        sessionPromise.then(sess => {
            sessionRef.current = sess;
        }).catch(err => {
            console.error("Connection Failed", err);
            const errorMsg = String(err);
            if (errorMsg.includes('API')) {
              setError("INVALID_API_KEY");
            } else {
              setError("CONN_ERROR");
            }
            stopJarvis();
        });

    } catch (err) {
        console.error("Setup failed", err);
        const errorMsg = String(err);
        if (errorMsg.includes('NotAllowedError')) {
          setError("MIC_DENIED");
        } else if (errorMsg.includes('API')) {
          setError("INVALID_API_KEY");
        } else {
          setError("INIT_ERROR");
        }
        stopJarvis();
    }
  };

  const retryJarvis = () => {
    retryCountRef.current = 0;
    setError(null);
    startJarvis();
  };

  return (
    <div className="relative w-full flex flex-col items-center justify-end h-48">
        
        {/* Waveform Visualization */}
        <div className="absolute bottom-24 w-full max-w-xs flex justify-center items-end h-12 gap-1 pointer-events-none">
            {isActive && [...Array(20)].map((_, i) => {
                const center = 10;
                const dist = Math.abs(i - center);
                const h = isSpeaking 
                    ? Math.random() * 40 + 15 
                    : Math.max(2, (volume * 2) / (dist + 1) + Math.random() * 5);
                
                return (
                    <div 
                        key={i} 
                        className={`w-1.5 transition-all duration-75 rounded-full ${isSpeaking ? 'bg-cyan-300 shadow-lg shadow-cyan-400/50' : 'bg-cyan-500/60'}`}
                        style={{ height: `${h}px` }}
                    />
                );
            })}
        </div>

        {/* Error Message */}
        {error && (
          <div className="absolute bottom-32 px-3 py-1.5 bg-red-900/40 border border-red-600/50 rounded text-[9px] text-red-300 font-mono whitespace-nowrap">
            {error === "API_KEY_NOT_SET" && "API key not configured"}
            {error === "MAX_RETRIES" && "Max retries exceeded"}
            {error === "INVALID_API_KEY" && "Invalid API key"}
            {error === "MIC_DENIED" && "Mic access denied"}
            {error === "INIT_ERROR" && "Initialization failed"}
            {error === "CONN_ERROR" && "Connection error"}
          </div>
        )}

        {/* Main Control */}
        <button 
            className="relative group outline-none cursor-pointer" 
            onClick={error ? retryJarvis : (isActive ? stopJarvis : startJarvis)}
            disabled={apiKeyMissing}
            title={apiKeyMissing ? "API key not configured" : ""}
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
                    : error
                    ? 'bg-red-900/40 border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]'
                    : apiKeyMissing
                    ? 'bg-gray-900/40 border-gray-600 cursor-not-allowed opacity-50'
                    : 'bg-black/60 border-gray-600 hover:border-cyan-500 hover:shadow-[0_0_10px_rgba(34,211,238,0.2)]'
                }
            `}>
                {error ? (
                     <AlertTriangle className="w-6 h-6 text-red-400" />
                ) : isActive ? (
                     <Activity className={`w-6 h-6 text-cyan-300 ${isSpeaking ? 'animate-pulse' : ''}`} />
                ) : (
                     <Mic className="w-5 h-5 text-gray-400 group-hover:text-cyan-400" />
                )}
            </div>
        </button>

        {/* Status Text */}
        <div className="mt-4 text-center h-8">
             <div className={`font-mono-tech text-[10px] tracking-[0.2em] uppercase transition-colors ${error ? 'text-red-400' : 'text-cyan-400'}`}>
                {apiKeyMissing 
                  ? "API_KEY_MISSING" 
                  : error 
                  ? error 
                  : (isActive ? (isSpeaking ? "TRANSMITTING" : "LISTENING") : "STANDBY")}
             </div>
             {isActive && !error && (
                 <div className="w-24 h-[1px] bg-cyan-500/30 mx-auto mt-1 relative overflow-hidden rounded-full">
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-400 to-transparent w-1/3 animate-[shimmer_2s_infinite_linear]"></div>
                 </div>
             )}
        </div>
    </div>
  );
};
