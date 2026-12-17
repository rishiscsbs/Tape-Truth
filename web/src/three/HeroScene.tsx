import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Truck } from "./Truck";

const PERIOD = 6; // seconds per slow headlight pass across the tape

/** The truck in black and white, lit like a studio photograph; only the tape carries colour. */
function Scene({ still }: { still: boolean }) {
  const glow = useRef(1.4);
  // Narrow screens pull the camera back so the truck covers only the middle letters of the word behind it.
  const { camera, size } = useThree();
  useEffect(() => {
    const back = size.width / size.height < 0.8 ? 1.75 : size.width / size.height < 1.2 ? 1.3 : 1;
    camera.position.set(2.6 * back, 2.3 + (back - 1) * 0.6, 8.5 * back);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  useFrame(({ clock }) => {
    if (still) return;
    const p = ((clock.elapsedTime % PERIOD) / PERIOD) * 2 - 1; // -1..1
    glow.current = 0.9 + 1.8 * Math.exp(-(p * p) * 9);
  });
  return (
    <>
      <ambientLight intensity={0.45} /><hemisphereLight args={["#fff3e2", "#2a3440", 0.6]} />
      <directionalLight position={[-2.5, 7, 10]} intensity={3.6} color="#fff1dc" />
      <directionalLight position={[-6, 3, -2]} intensity={0.35} />
      <group position={[0, -0.2, 0]}>
        <Truck mono glow={() => glow.current} />
        <ContactShadows position={[0, 0.001, -3]} scale={[9, 12]} blur={2.2} opacity={0.55} far={4} frames={1} />
      </group>
      <OrbitControls
        target={[0, 1.6, -2]} enableZoom={false} enablePan={false} enableDamping={!still}
        minPolarAngle={1.2} maxPolarAngle={1.5} minAzimuthAngle={-0.9} maxAzimuthAngle={0.9}
      />
    </>
  );
}

export default function HeroScene({ still }: { still: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.75]} frameloop={still ? "demand" : "always"} camera={{ position: [2.6, 2.3, 8.5], fov: 34 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} style={{ background: "transparent" }}
    >
      <Scene still={still} />
    </Canvas>
  );
}
