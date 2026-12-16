import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { tapeGlow } from "../lib/night";
import { Road, Truck } from "./Truck";

export interface NightProps {
  distance: number;
  visible: number; // metres at which this truck's tape stops being visible
  good: number | null; // same for new tape; null hides the comparison truck
  still: boolean;
}

function Scene({ distance, visible, good, still }: NightProps) {
  const trucks = useRef<THREE.Group>(null);
  const d = useRef(distance);
  const invalidate = useThree((s) => s.invalidate);
  const aim = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => invalidate(), [distance, visible, good, invalidate]);
  useFrame((_, dt) => {
    d.current = still ? distance : THREE.MathUtils.damp(d.current, distance, 6, Math.min(dt, 0.1));
    trucks.current!.position.z = -d.current;
  }, -1); // before the tape reads its glow
  return (
    <>
      <color attach="background" args={["#04060c"]} />
      <fogExp2 attach="fog" args={["#04060c", 0.0075]} />
      <hemisphereLight args={["#6d84c4", "#05070f", 0.35]} />
      <primitive object={aim} position={[0, 0, -40]} />
      {[-0.7, 0.7].map((x) => (
        <spotLight key={x} target={aim} position={[x, 0.7, 1.5]} angle={0.42} penumbra={0.8} intensity={260} decay={1.9} distance={140} color="#fff0cf" />
      ))}
      <group ref={trucks}>
        <group position-x={good ? 1.75 : 0}><Truck glow={() => tapeGlow(visible, d.current)} tape={0.16} night /></group>
        {good && <group position-x={-1.75}><Truck glow={() => tapeGlow(good, d.current)} tape={0.16} night /></group>}
      </group>
      {/* where this truck's tape disappears */}
      <mesh position={[0, 0.03, -visible]}><boxGeometry args={[9.4, 0.05, 0.5]} /><meshBasicMaterial color={[2.4, 0.3, 0.3]} toneMapped={false} fog={false} /></mesh>
      <Road width={10} length={280} z={-125} />
    </>
  );
}

export default function NightScene(p: NightProps) {
  return (
    <Canvas dpr={[1, 1.75]} frameloop={p.still ? "demand" : "always"} camera={{ position: [0, 1.5, 0], rotation: [-0.012, 0, 0], fov: 34, far: 320 }} gl={{ antialias: false, powerPreference: "high-performance" }}>
      <Scene {...p} />
      <EffectComposer multisampling={4}><Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.55} radius={0.75} /></EffectComposer>
    </Canvas>
  );
}
