/**
 * The landing page's 3D scene: a floating staircase — Class 8, Matric, Inter, University, Career —
 * with a marigold marker that climbs it, one step at a time (the "next step").
 * React Three Fiber; loaded lazily so the 3D library never slows the first paint.
 * Follows the pointer gently; with prefers-reduced-motion it stays still.
 */
import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const STEPS = 5;
const RISE = 0.62;
const RUN = 0.95;
const HOP_SECONDS = 1.35;

interface Palette { paper: string; ink: string; green: string; marigold: string }

function Staircase({ still, palette }: { still: boolean; palette: Palette }) {
  const group = useRef<THREE.Group>(null);
  const marker = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const slabs = useRef<(THREE.Mesh | null)[]>([]);

  const geometry = useMemo(() => new RoundedBoxGeometry(1.05, 0.34, 1.6, 4, 0.12), []);
  const materials = useMemo(() => Array.from({ length: STEPS }, (_, i) => new THREE.MeshStandardMaterial({
    color: i === STEPS - 1 ? palette.green : new THREE.Color(palette.paper).lerp(new THREE.Color(palette.green), i / (STEPS * 2.6)),
    roughness: 0.55, metalness: 0.05,
  })), [palette]);
  const top = (i: number) => new THREE.Vector3((i - (STEPS - 1) / 2) * RUN, (i - (STEPS - 1) / 2) * RISE + 0.34, 0);

  useFrame((state) => {
    const t = still ? 0.6 * HOP_SECONDS : state.clock.elapsedTime;
    // Climb: hop from step to step, pause at the top, then start again.
    const cycle = (STEPS + 1) * HOP_SECONDS;
    const k = (t % cycle) / HOP_SECONDS;
    const i = Math.min(STEPS - 1, Math.floor(k));
    const f = Math.min(1, k - Math.floor(k));
    const from = top(i);
    const to = top(Math.min(STEPS - 1, i + 1));
    const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
    const atTop = k >= STEPS - 1;
    const p = atTop ? top(STEPS - 1) : from.clone().lerp(to, e);
    p.y += atTop ? 0.04 * Math.sin(t * 4) : Math.sin(Math.PI * f) * 0.55;
    if (marker.current) {
      marker.current.position.set(p.x, p.y + 0.22, p.z);
      const squash = atTop ? 1 : 1 - 0.18 * Math.max(0, Math.cos(Math.PI * f) * Math.sign(0.5 - f));
      marker.current.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    }
    if (halo.current) {
      halo.current.position.set(p.x, top(i).y + 0.01, p.z);
      const s = 0.8 + 0.25 * Math.sin(t * 3);
      halo.current.scale.setScalar(s);
    }
    slabs.current.forEach((m, j) => {
      if (!m) return;
      const base = top(j).y - 0.34;
      m.position.y = base + (still ? 0 : Math.sin(t * 0.9 + j * 0.7) * 0.05);
    });
    if (group.current) {
      const targetY = still ? -0.55 : -0.55 + state.pointer.x * 0.35;
      const targetX = still ? 0.32 : 0.32 - state.pointer.y * 0.18;
      group.current.rotation.y += (targetY - group.current.rotation.y) * 0.06;
      group.current.rotation.x += (targetX - group.current.rotation.x) * 0.06;
    }
  });

  return (
    <group ref={group} rotation={[0.32, -0.55, 0]} position={[0, -0.2, 0]}>
      {Array.from({ length: STEPS }, (_, j) => (
        <mesh key={j} ref={(m) => { slabs.current[j] = m; }} geometry={geometry} material={materials[j]} position={[top(j).x, top(j).y - 0.34, 0]} castShadow receiveShadow />
      ))}
      <mesh ref={marker} castShadow>
        <sphereGeometry args={[0.2, 48, 48]} />
        <meshStandardMaterial color={palette.marigold} emissive={palette.marigold} emissiveIntensity={0.35} roughness={0.3} />
      </mesh>
      <mesh ref={halo} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.26, 0.34, 48]} />
        <meshBasicMaterial color={palette.marigold} transparent opacity={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, top(0).y - 0.62, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
    </group>
  );
}

export default function HeroStairs3D({ dark = false }: { dark?: boolean }) {
  const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const palette: Palette = dark
    ? { paper: '#2a3631', ink: '#f1ece2', green: '#2fae7f', marigold: '#f0b75a' }
    : { paper: '#fbf8f2', ink: '#12201a', green: '#0f7a58', marigold: '#e3a03a' };
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 1.1, 7.2], fov: 38 }} gl={{ antialias: true, alpha: true }} aria-hidden="true">
      <hemisphereLight args={[dark ? '#33423c' : '#fff6e6', dark ? '#0b100e' : '#c9d6cf', 0.9]} />
      <directionalLight position={[4, 7, 5]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <directionalLight position={[-5, 2, -3]} intensity={0.35} color={dark ? '#7fd3b1' : '#ffd79a'} />
      <Staircase still={!!still} palette={palette} />
    </Canvas>
  );
}
