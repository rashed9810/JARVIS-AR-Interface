
import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface GlobeProps {
  rotation: [number, number, number];
  scale: number;
  interacting: boolean;
}

export const Globe: React.FC<GlobeProps> = ({ rotation, scale, interacting }) => {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const wireframeRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  // Create particles
  const particles = useMemo(() => {
    const count = 1200;
    const temp = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const r = 1.55 + Math.random() * 0.35;
      temp[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      temp[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      temp[i * 3 + 2] = r * Math.cos(phi);
    }
    return temp;
  }, []);

  // Create continent data (simplified)
  const continents = useMemo(() => {
    const count = 300;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      positions[i * 3] = 1.01 * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = 1.01 * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = 1.01 * Math.cos(phi);
    }
    return positions;
  }, []);

  useFrame((state) => {
    if (groupRef.current) {
        // Smooth rotation interpolation with easing
        groupRef.current.rotation.y += (rotation[1] - groupRef.current.rotation.y) * 0.1;
        groupRef.current.rotation.x += (rotation[0] - groupRef.current.rotation.x) * 0.1;
        groupRef.current.rotation.z += (rotation[2] - groupRef.current.rotation.z) * 0.1;
        
        // Smooth scale interpolation
        const targetScale = scale;
        groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);
    }
    
    if (wireframeRef.current) {
        wireframeRef.current.rotation.y -= 0.008;
        // Pulse color with better transition
        const t = state.clock.getElapsedTime();
        const opacity = 0.2 + Math.sin(t * 1.5) * 0.08;
        (wireframeRef.current.material as THREE.MeshBasicMaterial).opacity = opacity;
    }

    if (coreRef.current) {
        coreRef.current.rotation.y += 0.003;
        // Subtle pulse
        const t = state.clock.getElapsedTime();
        const scale = 1.0 + Math.sin(t * 2) * 0.02;
        coreRef.current.scale.set(scale, scale, scale);
    }

    if (particlesRef.current) {
        particlesRef.current.rotation.y -= 0.0015;
        particlesRef.current.rotation.z += 0.0008;
    }

    if (glowRef.current) {
        // Glow pulse
        const t = state.clock.getElapsedTime();
        const glowOpacity = 0.08 + Math.sin(t * 1.2) * 0.04;
        (glowRef.current.material as THREE.MeshBasicMaterial).opacity = glowOpacity;
    }
  });

  const coreColor = interacting ? new THREE.Color("#ffa500") : new THREE.Color("#00d9ff");
  const accentColor = interacting ? new THREE.Color("#ff6b00") : new THREE.Color("#0099ff");
  const glowColor = interacting ? new THREE.Color("#ffaa00") : new THREE.Color("#00ffff");

  return (
    <group ref={groupRef} scale={[scale, scale, scale]}>
      
      {/* 0. Core Sphere - Solid center */}
      <mesh ref={coreRef}>
        <sphereGeometry args={[0.8, 32, 32]} />
        <meshBasicMaterial 
            color={coreColor}
            transparent 
            opacity={0.3}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
        />
      </mesh>

      {/* 1. Inner Wireframe Sphere */}
      <mesh ref={wireframeRef}>
        <sphereGeometry args={[1.5, 32, 32]} />
        <meshBasicMaterial 
            color={coreColor} 
            wireframe 
            transparent 
            opacity={0.2}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            linewidth={1}
        />
      </mesh>
      
      {/* 2. Outer Glow Shell */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[1.65, 32, 32]} />
        <meshBasicMaterial 
            color={glowColor}
            transparent 
            opacity={0.08} 
            blending={THREE.AdditiveBlending} 
            side={THREE.BackSide}
            depthWrite={false}
        />
      </mesh>

      {/* 3. Particles (continent points) */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={particles.length / 3}
            array={particles}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial 
            size={0.04} 
            color={interacting ? "#ffdd99" : "#88ccff"} 
            transparent 
            opacity={0.7} 
            blending={THREE.AdditiveBlending}
            sizeAttenuation={true}
            depthWrite={false}
        />
      </points>

      {/* 4. Continent surface points */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={continents.length / 3}
            array={continents}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial 
            size={0.08}
            color={interacting ? "#ffaa00" : "#00ff88"} 
            transparent 
            opacity={interacting ? 0.8 : 0.5} 
            blending={THREE.AdditiveBlending}
            sizeAttenuation={true}
            depthWrite={false}
        />
      </points>

      {/* 5. Equatorial Rings */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.8, 1.83, 64]} />
        <meshBasicMaterial 
            color={coreColor} 
            transparent 
            opacity={0.4} 
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
        />
      </mesh>

      <mesh rotation={[Math.PI / 2.3, 0, 0]}>
        <ringGeometry args={[1.92, 1.95, 64]} />
        <meshBasicMaterial 
            color={accentColor} 
            transparent 
            opacity={0.2} 
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
        />
      </mesh>

      {/* 6. Polar Rings */}
      <mesh rotation={[0, 0, Math.PI / 2.5]}>
        <ringGeometry args={[1.7, 1.73, 64]} />
        <meshBasicMaterial 
            color={glowColor} 
            transparent 
            opacity={0.25} 
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
        />
      </mesh>

    </group>
  );
};
