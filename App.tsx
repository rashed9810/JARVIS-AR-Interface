
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { FilesetResolver, FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';
import { Globe } from './components/Globe';
import { HUD } from './components/HUD';
import { JarvisVoice } from './components/JarvisVoice';
import { Loader, Globe as GlobeIcon, AlertCircle } from 'lucide-react';

// Vision Types
interface VisionState {
  faceLandmarker: FaceLandmarker | null;
  handLandmarker: HandLandmarker | null;
  isLoaded: boolean;
}

interface Metrics {
  heartRate: number;
  bloodPressure: string;
  bodyTemp: number;
}

const App: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [vision, setVision] = useState<VisionState>({ faceLandmarker: null, handLandmarker: null, isLoaded: false });
  const [initError, setInitError] = useState<string | null>(null);
  
  // Tracking State
  const [facePosition, setFacePosition] = useState<{ x: number, y: number } | null>(null);
  const [handPosition, setHandPosition] = useState<{ x: number, y: number } | null>(null);
  const [isPinching, setIsPinching] = useState(false);
  const [metrics, setMetrics] = useState<Metrics>({ heartRate: 72, bloodPressure: "120/80", bodyTemp: 37.0 });
  
  // Globe Controls
  const [globeRotation, setGlobeRotation] = useState<[number, number, number]>([0, 0, 0]);
  const [globeScale, setGlobeScale] = useState<number>(2.0);
  const gestureStateRef = useRef({ prevDistance: 0, prevAngle: 0, gestureActive: false });

  // Initialization
  useEffect(() => {
    const initVision = async () => {
      try {
        const visionFiles = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );

        const faceLandmarker = await FaceLandmarker.createFromOptions(visionFiles, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
            delegate: "GPU"
          },
          outputFaceBlendshapes: true,
          runningMode: "VIDEO",
          numFaces: 1
        });

        const handLandmarker = await HandLandmarker.createFromOptions(visionFiles, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 2
        });

        setVision({ faceLandmarker, handLandmarker, isLoaded: true });
      } catch (error) {
        console.error("Error initializing vision:", error);
        setInitError("Failed to load AI models. Please refresh the page.");
      }
    };

    initVision();
  }, []);

  // Camera
  useEffect(() => {
    if (!videoRef.current) return;

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            facingMode: "user"
          },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch(err => console.warn("Video play error:", err));
            requestRef.current = requestAnimationFrame(predictWebcam);
          };
        }
      } catch (err) {
        console.error("Camera access error:", err);
        setInitError("Camera access denied. Please allow camera permissions.");
      }
    };

    if (vision.isLoaded) {
      startCamera();
    }

    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, [vision.isLoaded]);

  const lastVideoTime = useRef(-1);
  const requestRef = useRef<number>(0);

  const predictWebcam = useCallback(() => {
    if (!vision.isLoaded || !videoRef.current || !vision.faceLandmarker || !vision.handLandmarker) {
      requestRef.current = requestAnimationFrame(predictWebcam);
      return;
    }

    const video = videoRef.current;
    if (video.currentTime !== lastVideoTime.current) {
      lastVideoTime.current = video.currentTime;
      const startTimeMs = performance.now();

      try {
        // Face Tracking
        const faceResult = vision.faceLandmarker.detectForVideo(video, startTimeMs);
        if (faceResult.faceLandmarks && faceResult.faceLandmarks.length > 0) {
          const nose = faceResult.faceLandmarks[0][1];
          setFacePosition({ x: 1 - nose.x, y: nose.y });
          
          // Update simulated metrics based on head movement
          setMetrics(prev => ({
            heartRate: Math.round(72 + Math.sin(Date.now() / 1000) * 8),
            bloodPressure: "120/80",
            bodyTemp: 37.0 + Math.random() * 0.3
          }));
        } else {
          setFacePosition(null);
        }

        // Hand Tracking
        const handResult = vision.handLandmarker.detectForVideo(video, startTimeMs);
        if (handResult.landmarks && handResult.landmarks.length > 0) {
          const landmarks = handResult.landmarks[0];
          const indexTip = landmarks[8];
          const thumbTip = landmarks[4];
          const middleTip = landmarks[12];
          
          const cursorX = 1 - indexTip.x;
          const cursorY = indexTip.y;
          setHandPosition({ x: cursorX, y: cursorY });

          // Pinch Detection
          const dx = indexTip.x - thumbTip.x;
          const dy = indexTip.y - thumbTip.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          const pinching = dist < 0.08;
          setIsPinching(pinching);

          if (pinching) {
            // Pinch gesture: control scale with vertical position
            const normalizedY = Math.max(0, Math.min(1, 1 - cursorY));
            const targetScale = 1.2 + normalizedY * 3.0;
            setGlobeScale(prev => prev + (targetScale - prev) * 0.12);
            gestureStateRef.current.gestureActive = true;
          } else if (gestureStateRef.current.gestureActive) {
            // Two-finger gesture detection for rotation
            const wristPos = landmarks[0];
            const palmCenter = { x: (indexTip.x + thumbTip.x) / 2, y: (indexTip.y + thumbTip.y) / 2 };
            
            // Calculate rotation from hand position relative to center
            const rotationX = (cursorY - 0.5) * 0.1;
            const rotationY = (cursorX - 0.5) * 0.12;
            
            setGlobeRotation(prev => [prev[0] + rotationX * 0.15, prev[1] + rotationY * 0.15, prev[2]]);
            gestureStateRef.current.gestureActive = false;
          }
        } else {
          setHandPosition(null);
          setIsPinching(false);
          gestureStateRef.current.gestureActive = false;
          // Auto idle rotation
          setGlobeRotation(prev => [prev[0], prev[1] + 0.0015, prev[2]]);
        }
      } catch (error) {
        console.warn("Prediction error:", error);
      }
    }
    requestRef.current = requestAnimationFrame(predictWebcam);
  }, [vision]);

  useEffect(() => {
      return () => {
        if (requestRef.current) {
          cancelAnimationFrame(requestRef.current);
        }
      };
  }, []);

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-rajdhani select-none cursor-none">{initError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 p-8 border border-red-600/50 bg-black/90 rounded-lg">
            <AlertCircle className="w-12 h-12 text-red-500" />
            <p className="text-red-400 text-center max-w-sm">{initError}</p>
            <button 
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-red-600/20 border border-red-600 text-red-400 rounded hover:bg-red-600/30"
            >
              Retry
            </button>
          </div>
        </div>
      )}
      
      {/* 1. Video Layer (Mirrored) */}
      <div className="absolute inset-0 z-0">
        <video
          ref={videoRef}
          className="w-full h-full object-cover transform -scale-x-100 filter brightness-[0.6] contrast-[1.2] saturate-[0.8]"
          autoPlay
          playsInline
          muted
        />
      </div>

      {/* 2. HUD VFX Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {/* Scanlines */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-10 bg-[length:100%_4px,3px_100%] pointer-events-none"></div>
        {/* Vignette */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(0,0,0,0.8)_100%)]"></div>
        {/* Noise */}
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.05]"></div>
      </div>

      {/* 3. Loading Screen */}
      {!vision.isLoaded && !initError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black z-50">
           <div className="w-full max-w-md p-8 border border-cyan-900/50 bg-black/90 backdrop-blur-xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-600 to-cyan-400 animate-pulse"></div>
              <div className="flex items-center gap-4 mb-6">
                 <div className="w-12 h-12 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin"></div>
                 <div>
                    <h1 className="text-2xl text-cyan-400 font-mono-tech tracking-[0.3em]">INITIALIZING</h1>
                    <p className="text-xs text-cyan-700 font-mono">LOADING BIOMETRIC MODULES...</p>
                 </div>
              </div>
              <div className="space-y-1">
                  <div className="h-0.5 w-full bg-cyan-900 overflow-hidden rounded">
                     <div className="h-full bg-gradient-to-r from-cyan-500 to-cyan-400 w-2/3 animate-[shimmer_2s_infinite]"></div>
                  </div>
                  <div className="flex justify-between text-[10px] text-cyan-600 font-mono">
                     <span>MODELS: LOADING</span>
                     <span>STATUS: ONLINE</span>
                  </div>
              </div>
           </div>
        </div>
      )}

      {/* 4. Interactive Layer */}
      <div className="relative z-20 w-full h-full">
        
        {/* Hand Cursor */}
        {handPosition && (
          <div 
            className="absolute pointer-events-none will-change-transform"
            style={{ 
                left: `${handPosition.x * 100}%`, 
                top: `${handPosition.y * 100}%`,
                transform: 'translate(-50%, -50%)'
            }}
          >
            {/* Cursor Graphic */}
            <div className={`
                relative flex items-center justify-center transition-all duration-200
                ${isPinching ? 'w-8 h-8' : 'w-16 h-16'}
            `}>
                <div className={`absolute inset-0 border border-cyan-400/60 rounded-full ${isPinching ? 'scale-50 bg-cyan-400/20' : 'scale-100 rotate-45'}`}></div>
                <div className="w-1 h-1 bg-cyan-200 rounded-full shadow-[0_0_10px_white]"></div>
                
                {/* Connecting Lines */}
                {!isPinching && (
                    <>
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1px] h-2 bg-cyan-500/50"></div>
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1px] h-2 bg-cyan-500/50"></div>
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-2 h-[1px] bg-cyan-500/50"></div>
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-[1px] bg-cyan-500/50"></div>
                    </>
                )}
            </div>
            
            {/* Info Tag */}
            <div className="absolute left-8 top-[-10px] bg-black/60 border-l border-cyan-500 pl-2 pr-1 py-1 backdrop-blur-sm">
                <div className="text-[8px] text-cyan-300 font-mono-tech whitespace-nowrap leading-tight">
                    TRAJECTORY: {(handPosition.x * 100).toFixed(0)},{(handPosition.y * 100).toFixed(0)}<br/>
                    ACTUATOR: {isPinching ? 'ENGAGED' : 'IDLE'}
                </div>
            </div>
          </div>
        )}

        {/* 3D Hologram (Fixed Position) */}
        <div className="absolute left-[5%] top-1/2 transform -translate-y-1/2 w-[600px] h-[600px] pointer-events-none transition-opacity duration-500">
             {/* Label */}
             <div className="absolute top-10 left-0 flex items-center gap-2 opacity-80">
                <GlobeIcon className="w-4 h-4 text-cyan-400" />
                <span className="text-cyan-400 text-xs font-mono-tech tracking-widest">GLOBAL_SURVEILLANCE</span>
             </div>
             
             <Canvas camera={{ position: [0, 0, 6], fov: 45 }} gl={{ alpha: true, antialias: true }}>
                <ambientLight intensity={0.5} />
                <pointLight position={[10, 10, 10]} intensity={2} color="#00ffff" />
                <Globe rotation={globeRotation} scale={globeScale} interacting={isPinching} />
             </Canvas>
        </div>

        {/* Face HUD (Dynamic Position) */}
        {facePosition && (
           <HUD x={facePosition.x} y={facePosition.y} metrics={metrics} />
        )}

        {/* Voice Module (Bottom Center) */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 w-full max-w-lg z-30">
            <JarvisVoice />
        </div>

        {/* Top UI Bar */}
        <div className="absolute top-0 left-0 w-full p-6 flex justify-between items-start pointer-events-none">
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-cyan-500 animate-pulse"></div>
                    <h2 className="text-lg font-mono-tech text-cyan-100 tracking-widest">STARK INDUSTRIES</h2>
                </div>
                <div className="text-[10px] text-cyan-600 font-mono pl-4 border-l border-cyan-800">
                    SYS_VER: 85.4.2<br/>
                    ENC: AES-256
                </div>
            </div>
            
            <div className="text-right">
                 <div className="text-4xl font-bold font-mono-tech text-cyan-500/80 tracking-wider">MK-85</div>
                 <div className="text-xs text-cyan-700 font-mono mt-[-5px]">HUD INTERFACE ACTIVE</div>
            </div>
        </div>

      </div>
    </div>
  );
};

export default App;
