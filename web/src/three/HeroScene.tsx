import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Road, Truck } from "./Truck";

const PERIOD = 5; // seconds per headlight pass

/** A car passes behind the viewer: its beam sweeps across and the tape flashes back. */
function Scene({ still }: { still: boolean }) {
  const light = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const glow = useRef(0.8);
  useFrame(({ clock }) => {
    if (still) return;
    const x = -9 + ((clock.elapsedTime % PERIOD) / PERIOD) * 18;
    target.position.set(x, 1.4, 0);
    light.current!.position.x = x * 0.35;
    glow.current = 0.12 + 3.4 * Math.exp(-(x * x) / 5);
  });
  return (
    <>
      <color attach="background" args={["#05070f"]} />
      <fog attach="fog" args={["#05070f", 12, 42]} />
      <hemisphereLight args={["#8fa8e8", "#1a2036", 2.4]} />
      <directionalLight position={[-6, 9, 5]} intensity={1.6} color="#8fb0ff" />
      <primitive object={target} position={[0, 1.4, 0]} />
      <spotLight ref={light} target={target} position={[0, 1, 11]} angle={0.3} penumbra={0.9} intensity={700} distance={30} color="#fff1d0" />
      <Truck glow={() => glow.current} />
      <Road />
      <OrbitControls
        target={[0, 1.7, -1]} enableZoom={false} enablePan={false} enableDamping={!still}
        minPolarAngle={1.05} maxPolarAngle={1.52} minAzimuthAngle={-1.2} maxAzimuthAngle={1.2}
      />
    </>
  );
}

export default function HeroScene({ still }: { still: boolean }) {
  return (
    <Canvas dpr={[1, 1.75]} frameloop={still ? "demand" : "always"} camera={{ position: [3.6, 2.1, 8], fov: 42 }} gl={{ antialias: false, powerPreference: "high-performance" }}>
      <Scene still={still} />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.9} radius={0.7} />
      </EffectComposer>
    </Canvas>
  );
}
