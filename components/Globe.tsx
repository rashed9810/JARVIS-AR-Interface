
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
  const wireframeRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  // Create particles
  const particles = useMemo(() => {
    const count = 800;
    const temp = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const r = 1.55 + Math.random() * 0.3;
      temp[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      temp[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      temp[i * 3 + 2] = r * Math.cos(phi);
    }
    return temp;
  }, []);

  useFrame((state) => {
    if (groupRef.current) {
        // Smooth rotation interpolation
        groupRef.current.rotation.y += (rotation[1] - groupRef.current.rotation.y) * 0.08;
        groupRef.current.rotation.x += (rotation[0] - groupRef.current.rotation.x) * 0.08;
        groupRef.current.rotation.z += (rotation[2] - groupRef.current.rotation.z) * 0.08;
    }
    
    if (wireframeRef.current) {
        wireframeRef.current.rotation.y -= 0.005;
        // Pulse color
        const t = state.clock.getElapsedTime();
        const opacity = 0.15 + Math.sin(t * 2) * 0.05;
        (wireframeRef.current.material as THREE.MeshBasicMaterial).opacity = opacity;
    }

    if (particlesRef.current) {
        particlesRef.current.rotation.y -= 0.002;
    }
  });

  const coreColor = interacting ? new THREE.Color("#ffaa00") : new THREE.Color("#00ffff");
  const secondaryColor = interacting ? new THREE.Color("#ff5500") : new THREE.Color("#0055ff");

  return (
    <group ref={groupRef} scale={[scale, scale, scale]}>
      
      {/* 1. Inner Wireframe Sphere */}
      <mesh ref={wireframeRef}>
        <sphereGeometry args={[1.5, 32, 32]} />
        <meshBasicMaterial 
            color={coreColor} 
            wireframe 
            transparent 
            opacity={0.15}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
        />
      </mesh>
      
      {/* 2. Outer Glow Shell */}
      <mesh>
        <sphereGeometry args={[1.6, 32, 32]} />
        <meshBasicMaterial 
            color={secondaryColor}
            transparent 
            opacity={0.05} 
            blending={THREE.AdditiveBlending} 
            side={THREE.BackSide}
            depthWrite={false}
        />
      </mesh>

      {/* 3. Particles */}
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
            size={0.03} 
            color={interacting ? "#ffffff" : "#aaddff"} 
            transparent 
            opacity={0.6} 
            blending={THREE.AdditiveBlending}
            sizeAttenuation={true}
            depthWrite={false}
        />
      </points>

      {/* 4. Equatorial Rings */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.8, 1.82, 64]} />
        <meshBasicMaterial 
            color={coreColor} 
            transparent 
            opacity={0.3} 
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2.2, 0, 0]}>
        <ringGeometry args={[1.9, 1.91, 64]} />
        <meshBasicMaterial 
            color={secondaryColor} 
            transparent 
            opacity={0.15} 
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
        />
      </mesh>

    </group>
  );
};
