import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Float,
  Lightformer,
  RoundedBox,
} from "@react-three/drei";
import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";

/** Feel constants — tune these, not the maths. */
const PAGE_SPEED = 0.55;
const PAGE_LIFETIME = 6.2;
const PAGE_COUNT = 7;
const CAMERA_EASE = 2.4;

function Paper({ offset }: { offset: number }) {
  const group = useRef<THREE.Group>(null);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (!group.current) return;
    const t = (state.clock.elapsedTime * PAGE_SPEED + offset) % PAGE_LIFETIME;
    const p = t / PAGE_LIFETIME;

    // slides out of the tray, then lifts and drifts away
    group.current.position.set(
      0.15 + p * 1.25,
      0.62 + Math.pow(p, 2.2) * 2.1,
      Math.sin(p * 3.1 + offset) * 0.35,
    );
    group.current.rotation.set(
      -Math.PI / 2 + Math.pow(p, 1.6) * 1.25,
      Math.sin(p * 2.2 + offset) * 0.5,
      Math.cos(p * 1.8 + offset) * 0.35,
    );
    const material = (group.current.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
    material.opacity = Math.min(1, p * 6) * (1 - Math.pow(p, 3));
    group.current.scale.setScalar(1 + p * 0.05 * delta * 60 * 0.016);
  });

  return (
    <group ref={group}>
      <mesh castShadow>
        <planeGeometry args={[0.78, 1.05, 12, 12]} />
        <meshPhysicalMaterial
          color="#ffffff"
          side={THREE.DoubleSide}
          transparent
          roughness={0.85}
          sheen={0.4}
          sheenColor="#cfe0ff"
          clearcoat={0.15}
        />
      </mesh>
    </group>
  );
}

function Printer() {
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const body = useRef<THREE.Group>(null);

  useFrame((state) => {
    const pulse = 0.55 + Math.sin(state.clock.elapsedTime * 2.4) * 0.45;
    if (led.current) led.current.emissiveIntensity = 1.5 + pulse * 3.5;
    if (body.current) body.current.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.02;
  });

  return (
    <group ref={body}>
      {/* main chassis */}
      <RoundedBox args={[2.5, 1.15, 1.7]} radius={0.16} smoothness={6} castShadow receiveShadow>
        <meshPhysicalMaterial color="#1b2434" roughness={0.35} metalness={0.55} clearcoat={0.6} />
      </RoundedBox>

      {/* top lid */}
      <RoundedBox
        args={[2.3, 0.22, 1.5]}
        radius={0.09}
        smoothness={6}
        position={[0, 0.63, 0]}
        castShadow
      >
        <meshPhysicalMaterial color="#243044" roughness={0.25} metalness={0.7} clearcoat={1} />
      </RoundedBox>

      {/* paper exit slot */}
      <mesh position={[0.85, 0.45, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[1.25, 0.1]} />
        <meshStandardMaterial color="#05070c" />
      </mesh>

      {/* output tray */}
      <RoundedBox
        args={[0.9, 0.06, 1.3]}
        radius={0.03}
        smoothness={4}
        position={[1.42, 0.34, 0]}
        rotation-z={-0.12}
        castShadow
      >
        <meshPhysicalMaterial color="#2c3a52" roughness={0.4} metalness={0.4} />
      </RoundedBox>

      {/* control panel */}
      <RoundedBox
        args={[0.75, 0.05, 0.42]}
        radius={0.02}
        smoothness={4}
        position={[-0.65, 0.7, 0.45]}
        rotation-x={-0.35}
      >
        <meshPhysicalMaterial color="#0d1420" roughness={0.15} metalness={0.2} clearcoat={1} />
      </RoundedBox>
      <mesh position={[-0.65, 0.74, 0.47]} rotation-x={-0.35}>
        <planeGeometry args={[0.6, 0.3]} />
        <meshStandardMaterial
          color="#3b82f6"
          emissive="#3b82f6"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>

      {/* status LED */}
      <mesh position={[0.78, 0.7, 0.6]}>
        <sphereGeometry args={[0.055, 24, 24]} />
        <meshStandardMaterial
          ref={led}
          color="#fbbf24"
          emissive="#fbbf24"
          emissiveIntensity={3}
          toneMapped={false}
        />
      </mesh>

      {/* front paper cassette line */}
      <mesh position={[0, -0.28, 0.86]}>
        <planeGeometry args={[2.1, 0.36]} />
        <meshPhysicalMaterial color="#111a28" roughness={0.3} metalness={0.6} />
      </mesh>

      {/* feet */}
      {[
        [-1.0, -0.62, 0.65],
        [1.0, -0.62, 0.65],
        [-1.0, -0.62, -0.65],
        [1.0, -0.62, -0.65],
      ].map((position, index) => (
        <mesh key={index} position={position as [number, number, number]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.12, 20]} />
          <meshStandardMaterial color="#0b111c" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function Scene() {
  const rig = useRef<THREE.Group>(null);
  const pages = useMemo(
    () => Array.from({ length: PAGE_COUNT }, (_, i) => (i * PAGE_LIFETIME) / PAGE_COUNT),
    [],
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (!rig.current) return;
    const targetY = state.pointer.x * 0.35 + 0.35;
    const targetX = -state.pointer.y * 0.18 + 0.05;
    const k = 1 - Math.exp(-CAMERA_EASE * delta);
    rig.current.rotation.y += (targetY - rig.current.rotation.y) * k;
    rig.current.rotation.x += (targetX - rig.current.rotation.x) * k;
  });

  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={2.1}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[-4, 2, -3]} intensity={22} color="#3b82f6" distance={14} />
      <pointLight position={[3.5, 1.2, 3]} intensity={14} color="#fbbf24" distance={12} />

      <Environment>
        <Lightformer intensity={2.2} position={[0, 5, 2]} scale={[8, 8, 1]} />
        <Lightformer
          intensity={1.4}
          color="#7ab6ff"
          position={[-5, 1, -1]}
          rotation-y={Math.PI / 2}
          scale={[16, 2, 1]}
        />
        <Lightformer
          intensity={1}
          color="#ffd18c"
          position={[5, 0.5, 1]}
          rotation-y={-Math.PI / 2}
          scale={[14, 2, 1]}
        />
      </Environment>

      <group ref={rig} position={[-0.15, -0.2, 0]} scale={0.82}>
        <Float speed={1.4} rotationIntensity={0.18} floatIntensity={0.55}>
          <Printer />
          {pages.map((offset) => (
            <Paper key={offset} offset={offset} />
          ))}
        </Float>
      </group>

      <ContactShadows
        position={[0, -1.15, 0]}
        opacity={0.55}
        scale={11}
        blur={2.6}
        far={4}
        color="#000814"
      />
    </>
  );
}

export default function PrinterScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      camera={{ position: [0.2, 1.5, 7.4], fov: 40 }}
      gl={{ antialias: true, alpha: true }}
    >
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  );
}
