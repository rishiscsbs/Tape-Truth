import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const BODY_W = 2.5;
const BODY_H = 2.7;
const FLOOR = 1.05; // height of the cargo box above the road
const PIECE = 0.25; // length of one red or white block

type Piece = { pos: [number, number, number]; size: [number, number, number]; red: boolean };

/** Red / white blocks around the rear outline and along both sides. */
function tapePieces(length: number, TAPE: number): Piece[] {
  const out: Piece[] = [];
  const run = (n: number, at: (i: number) => [number, number, number], size: [number, number, number]) => {
    for (let i = 0; i < n; i++) out.push({ pos: at(i), size, red: i % 2 === 0 });
  };
  const z = 0.02;
  const nx = Math.round(BODY_W / PIECE);
  const ny = Math.floor((BODY_H - 2 * TAPE) / PIECE);
  const nz = Math.floor(length / PIECE);
  for (const y of [FLOOR + TAPE / 2, FLOOR + BODY_H - TAPE / 2])
    run(nx, (i) => [-BODY_W / 2 + PIECE * (i + 0.5), y, z], [PIECE, TAPE, 0.01]);
  for (const s of [-1, 1]) {
    run(ny, (i) => [s * (BODY_W / 2 - TAPE / 2), FLOOR + TAPE + PIECE * (i + 0.5), z], [TAPE, PIECE, 0.01]);
    run(nz, (i) => [s * (BODY_W / 2 + 0.01), FLOOR + TAPE / 2, -PIECE * (i + 0.5)], [0.01, TAPE, PIECE]);
  }
  return out;
}

/** One instanced mesh per colour, so the whole tape costs two draw calls. */
function Tape({ pieces, color, base = color, glow }: { pieces: Piece[]; color: string; base?: string; glow: () => number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useEffect(() => {
    const o = new THREE.Object3D();
    pieces.forEach((p, i) => {
      o.position.set(...p.pos);
      o.scale.set(...p.size);
      o.updateMatrix();
      mesh.current!.setMatrixAt(i, o.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    mesh.current!.computeBoundingSphere();
  }, [pieces]);
  useFrame(() => {
    mat.current!.emissiveIntensity = glow();
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, pieces.length]}>
      <boxGeometry />
      <meshStandardMaterial ref={mat} color={base} emissive={color} emissiveIntensity={0} roughness={0.6} toneMapped={false} />
    </instancedMesh>
  );
}

/** Low-poly truck seen from behind; the rear face is at z = 0. `glow` is read every frame. */
// Colour per part: the night scene keeps the original paint, the hero renders the truck in black and white.
const PAINT = {
  colour: { body: "#26375c", seam: "#0b1120", metal: "#8592ad", chassis: "#111827", bumper: "#3a455e", lamp: "#5a1016", plate: "#d9c24a", tyre: "#0a0c12", cab: "#7a2a22" },
  mono: { body: "#f3f1ec", seam: "#0d0d0d", metal: "#6e6e6e", chassis: "#0d0d0d", bumper: "#1f1f1f", lamp: "#151515", plate: "#ececec", tyre: "#080808", cab: "#262626" },
};

export function Truck({ glow, length = 6, tape = 0.09, night, mono }: { glow: () => number; length?: number; tape?: number; night?: boolean; mono?: boolean }) {
  const c = PAINT[mono ? "mono" : "colour"];
  const [red, white] = useMemo(() => {
    const all = tapePieces(length, tape);
    return [all.filter((p) => p.red), all.filter((p) => !p.red)];
  }, [length, tape]);
  return (
    <group>
      <mesh position={[0, FLOOR + BODY_H / 2, -length / 2]}>
        <boxGeometry args={[BODY_W, BODY_H, length]} />
        <meshStandardMaterial color={c.body} roughness={0.75} metalness={0.2} />
      </mesh>
      {/* door seam, hinges and handles */}
      <mesh position={[0, FLOOR + BODY_H / 2, 0.006]}><boxGeometry args={[0.03, BODY_H - 0.3, 0.01]} /><meshStandardMaterial color={c.seam} /></mesh>
      {[-0.18, 0.18].map((x) => (
        <mesh key={x} position={[x, FLOOR + BODY_H / 2, 0.03]}><boxGeometry args={[0.05, BODY_H - 0.5, 0.04]} /><meshStandardMaterial color={c.metal} metalness={0.7} roughness={0.4} /></mesh>
      ))}
      {/* chassis and bumper */}
      <mesh position={[0, 0.85, -length / 2]}><boxGeometry args={[1, 0.3, length]} /><meshStandardMaterial color={c.chassis} /></mesh>
      <mesh position={[0, 0.62, -0.1]}><boxGeometry args={[2.3, 0.18, 0.14]} /><meshStandardMaterial color={c.bumper} metalness={0.4} roughness={0.5} /></mesh>
      {/* unlit tail lamps and plate */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.95, 0.85, 0.01]}><boxGeometry args={[0.34, 0.14, 0.04]} /><meshStandardMaterial color={c.lamp} roughness={0.3} /></mesh>
      ))}
      <mesh position={[0, 0.85, 0.01]}><boxGeometry args={[0.6, 0.16, 0.02]} /><meshStandardMaterial color={c.plate} /></mesh>
      {[-0.95, 0.95].flatMap((x) => [-1.1, -length + 1].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.5, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.5, 0.5, 0.45, 14]} /><meshStandardMaterial color={c.tyre} roughness={1} />
        </mesh>
      )))}
      <mesh position={[0, 1.75, -length - 0.9]}><boxGeometry args={[2.3, 2.2, 1.6]} /><meshStandardMaterial color={c.cab} /></mesh>
      <Tape pieces={red} color="#ff2a2a" base={night ? "#1c0606" : undefined} glow={glow} />
      <Tape pieces={white} color="#ffffff" base={night ? "#1c1c1c" : undefined} glow={glow} />
    </group>
  );
}

/** Asphalt with edge lines and a dashed centre line, centred on x = 0. */
export function Road({ length = 80, z = -20, width = 8 }: { length?: number; z?: number; width?: number }) {
  const dashes = useRef<THREE.InstancedMesh>(null);
  const n = Math.floor(length / 6);
  useEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) dashes.current!.setMatrixAt(i, m.makeTranslation(0, 0.012, z + length / 2 - 3 - i * 6));
    dashes.current!.instanceMatrix.needsUpdate = true;
    dashes.current!.computeBoundingSphere();
  }, [n, length, z]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]}><planeGeometry args={[width, length]} /><meshStandardMaterial color="#1a2030" roughness={0.95} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, z]}><planeGeometry args={[160, length]} /><meshStandardMaterial color="#080c14" roughness={1} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[s * (width / 2 - 0.25), 0.01, z]}><planeGeometry args={[0.12, length]} /><meshStandardMaterial color="#9aa3b5" /></mesh>
      ))}
      <instancedMesh ref={dashes} args={[undefined, undefined, n]}><boxGeometry args={[0.14, 0.01, 2.6]} /><meshStandardMaterial color="#9aa3b5" /></instancedMesh>
    </group>
  );
}
