// 3D scenes (three.js through React Three Fiber, rendered by @remotion/three; drei for grids and lines).
// Use 3D when the idea IS spatial: embeddings and vector spaces, loss surfaces, geometry of dot products and
// projections, state spaces. Not for decoration (DESIGN.md "coherence").
//
// <Space w h cam={orbit(f, …)} labels={[…]}>   …3D children…   </Space>
//   cam      camera as spherical coordinates around a target; animate it from the frame (orbit(), lerpCam())
//   labels   HTML labels pinned to 3D points: projected with the same camera, drawn in the lesson font over the
//            canvas, so text stays crisp and sizes stay true at any depth.
// Children: Arrow3, Point3, Cloud3, Line3, Floor (grid), Axes3, plus any react-three-fiber / drei element.
// Every pose comes from useCurrentFrame(): renders are deterministic and parallel-safe (never use useFrame).
import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Grid, Line } from "@react-three/drei";
import * as THREE from "three";
import { useTheme } from "./theme";
import { smootherstep } from "./motion";

export type V3 = [number, number, number];
export type Cam = { az: number; el: number; dist: number; target?: V3; fov?: number };

const camPos = ({ az, el, dist, target = [0, 0, 0] }: Cam): V3 => {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  return [target[0] + dist * Math.cos(e) * Math.sin(a), target[1] + dist * Math.sin(e), target[2] + dist * Math.cos(e) * Math.cos(a)];
};

/** A slow, constant drift around the target: gives depth without drawing attention. deg = degrees per second. */
export const orbit = (f: number, base: Cam, deg = 4): Cam => ({ ...base, az: base.az + (f / 30) * deg });
/** Blend two camera poses with minimum-jerk easing (t in 0..1). */
export const lerpCam = (a: Cam, b: Cam, t: number): Cam => {
  const k = smootherstep(Math.max(0, Math.min(1, t)));
  const m = (x: number, y: number) => x + (y - x) * k;
  const ta = a.target ?? [0, 0, 0], tb = b.target ?? [0, 0, 0];
  return { az: m(a.az, b.az), el: m(a.el, b.el), dist: m(a.dist, b.dist), fov: m(a.fov ?? 40, b.fov ?? 40), target: [m(ta[0], tb[0]), m(ta[1], tb[1]), m(ta[2], tb[2])] };
};

const Rig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree();
  const p = camPos(cam);
  camera.position.set(...p);
  (camera as THREE.PerspectiveCamera).fov = cam.fov ?? 40;
  camera.lookAt(...(cam.target ?? [0, 0, 0]));
  camera.updateProjectionMatrix();
  return null;
};

export type Label3 = { p: V3; text: React.ReactNode; color?: string; o?: number; size?: number; weight?: number; dx?: number; dy?: number; align?: "left" | "center" | "right" };

export const Space: React.FC<{ w: number; h: number; cam: Cam; labels?: Label3[]; children?: React.ReactNode; style?: React.CSSProperties }> = ({ w, h, cam, labels = [], children, style }) => {
  const { c, font } = useTheme();
  // project labels with a camera identical to the one in the canvas
  const proj = useMemo(() => new THREE.PerspectiveCamera(cam.fov ?? 40, w / h, 0.1, 200), [w, h, cam.fov]);
  proj.position.set(...camPos(cam));
  proj.fov = cam.fov ?? 40;
  proj.lookAt(...(cam.target ?? [0, 0, 0]));
  proj.updateProjectionMatrix();
  proj.updateMatrixWorld();
  return (
    <div style={{ position: "relative", width: w, height: h, flexShrink: 0, ...style }}>
      <ThreeCanvas width={w} height={h} flat linear={false} gl={{ antialias: true }} style={{ position: "absolute", inset: 0 }}>
        <Rig cam={cam} />
        <ambientLight intensity={1.4} />
        <directionalLight position={[4, 9, 6]} intensity={2.2} />
        <directionalLight position={[-6, 2, -4]} intensity={0.6} />
        {children}
      </ThreeCanvas>
      {labels.map((l, i) => {
        const v = new THREE.Vector3(...l.p).project(proj);
        if (v.z > 1 || (l.o ?? 1) <= 0.001) return null;
        const x = ((v.x + 1) / 2) * w + (l.dx ?? 18), y = ((1 - v.y) / 2) * h + (l.dy ?? 0);
        const tx = l.align === "center" ? "-50%" : l.align === "right" ? "-100%" : "0";
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, transform: `translate(${tx}, -50%)`, opacity: l.o ?? 1, fontFamily: font.sans, fontSize: l.size ?? 28, fontWeight: l.weight ?? 600, color: l.color ?? c.text, whiteSpace: "nowrap", textShadow: `0 0 10px ${c.bg}, 0 0 4px ${c.bg}` }}>
            {l.text}
          </div>
        );
      })}
    </div>
  );
};

/** Arrow from `from` to `to`, drawn in as t goes 0 → 1. Solid shaft and cone, lit, so it reads as an object. */
export const Arrow3: React.FC<{ from?: V3; to: V3; color: string; t?: number; r?: number; o?: number; glow?: boolean }> = ({ from = [0, 0, 0], to, color, t = 1, r = 0.045, o = 1, glow }) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const full = b.clone().sub(a);
  const len = full.length() * Math.max(0.0001, t);
  if (len < 0.001 || o <= 0.001) return null;
  const dir = full.clone().normalize();
  const head = Math.min(r * 6, len * 0.45);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const shaftMid = a.clone().add(dir.clone().multiplyScalar((len - head) / 2));
  const headMid = a.clone().add(dir.clone().multiplyScalar(len - head / 2));
  const mat = <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow ? 0.55 : 0.18} roughness={0.45} metalness={0.05} transparent={o < 1} opacity={o} />;
  return (
    <group>
      <mesh position={shaftMid} quaternion={q}>
        <cylinderGeometry args={[r, r, Math.max(0.0001, len - head), 20]} />
        {mat}
      </mesh>
      <mesh position={headMid} quaternion={q}>
        <coneGeometry args={[r * 2.6, head, 28]} />
        {mat}
      </mesh>
    </group>
  );
};

/** A point (word, sample, state). `ring` adds a soft halo: the "look here" marker in 3D. */
export const Point3: React.FC<{ p: V3; color: string; r?: number; o?: number; ring?: number }> = ({ p, color, r = 0.11, o = 1, ring = 0 }) => (
  <group position={p}>
    <mesh>
      <sphereGeometry args={[r, 32, 32]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.35} transparent={o < 1} opacity={o} />
    </mesh>
    {ring > 0 ? (
      <mesh>
        <sphereGeometry args={[r * (1.8 + ring * 0.8), 32, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.1 * ring * o} depthWrite={false} />
      </mesh>
    ) : null}
  </group>
);

// deterministic pseudo-random (no Math.random: frames must match across render workers)
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Uncertainty as a cloud of specks around a point; spread → 0 collapses it to the point (a vague thing becoming definite). */
export const Cloud3: React.FC<{ p: V3; color: string; spread?: number; n?: number; o?: number; seed?: number }> = ({ p, color, spread = 1, n = 160, o = 1, seed = 1 }) => {
  const pts = useMemo(() => Array.from({ length: n }, (_, i) => {
    // gaussian-ish via sum of uniforms
    const g = (k: number) => (rnd(seed * 1000 + i * 7 + k) + rnd(seed * 1000 + i * 7 + k + 3) + rnd(seed * 1000 + i * 7 + k + 5) - 1.5) / 0.75;
    return [g(0), g(1), g(2)] as V3;
  }), [n, seed]);
  if (o <= 0.001) return null;
  return (
    <group position={p}>
      {pts.map((q, i) => (
        <mesh key={i} position={[q[0] * spread, q[1] * spread, q[2] * spread]}>
          <sphereGeometry args={[0.028, 8, 8]} />
          <meshBasicMaterial color={color} transparent opacity={o * (0.35 + 0.5 * rnd(i + 9))} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};

/** A line through points (drei's fat lines: constant pixel width, antialiased). `t` draws it in. */
export const Line3: React.FC<{ pts: V3[]; color: string; width?: number; o?: number; dashed?: boolean; t?: number }> = ({ pts, color, width = 2.5, o = 1, dashed, t = 1 }) => {
  if (o <= 0.001 || t <= 0.001) return null;
  let use = pts;
  if (t < 1 && pts.length === 2) {
    const [a, b] = pts;
    use = [a, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]];
  }
  return <Line points={use} color={color} lineWidth={width} transparent opacity={o} dashed={dashed} dashSize={0.12} gapSize={0.09} />;
};

/** The floor: a fading grid that gives the space depth. Quiet by design. */
export const Floor: React.FC<{ y?: number; o?: number; size?: number }> = ({ y = -1.6, o = 1, size = 1 }) => {
  const { c } = useTheme();
  return (
    <Grid position={[0, y, 0]} args={[30, 30]} cellSize={0.5 * size} cellThickness={0.7} cellColor={c.line} sectionSize={2.5 * size} sectionThickness={1.1}
      sectionColor={c.line} fadeDistance={22 * o} fadeStrength={1.6} infiniteGrid followCamera={false} side={THREE.DoubleSide} />
  );
};

/** Three short axis lines through the origin (dim), for "this is a space" without a cage of ticks. */
export const Axes3: React.FC<{ len?: number; o?: number }> = ({ len = 3.2, o = 0.5 }) => {
  const { c } = useTheme();
  return (
    <group>
      <Line3 pts={[[-len, 0, 0], [len, 0, 0]]} color={c.dim} width={1.5} o={o} />
      <Line3 pts={[[0, -len * 0.5, 0], [0, len, 0]]} color={c.dim} width={1.5} o={o} />
      <Line3 pts={[[0, 0, -len], [0, 0, len]]} color={c.dim} width={1.5} o={o} />
    </group>
  );
};

/**
 * A surface y = fn(x, z) over [-size/2, size/2]²: loss landscapes, potentials, probability densities.
 * Shaded by height from `lo` to `hi` ink (lit, so the shape reads), with a faint wire mesh for the math look.
 * `t` raises it out of the floor (0 → flat, 1 → full height).
 */
export const Surface3: React.FC<{ fn: (x: number, z: number) => number; size?: number; res?: number; lo: string; hi: string; t?: number; o?: number; wire?: number }> = ({ fn, size = 6, res = 80, lo, hi, t = 1, o = 1, wire = 0.18 }) => {
  const { c } = useTheme();
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, res, res);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [size, res]);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let min = Infinity, max = -Infinity;
  const ys: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const y = fn(pos.getX(i), pos.getZ(i));
    ys.push(y);
    min = Math.min(min, y); max = Math.max(max, y);
  }
  const cl = new THREE.Color(lo), ch = new THREE.Color(hi);
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, ys[i] * t);
    const k = (ys[i] - min) / Math.max(1e-6, max - min);
    const col = cl.clone().lerp(ch, k);
    cols.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  if (o <= 0.001) return null;
  return (
    <group>
      <mesh geometry={geo}>
        <meshStandardMaterial vertexColors roughness={0.7} metalness={0} side={THREE.DoubleSide} transparent={o < 1} opacity={o} />
      </mesh>
      {wire > 0 ? (
        <mesh geometry={geo} position={[0, 0.004, 0]}>
          <meshBasicMaterial wireframe color={c.bg} transparent opacity={wire * o} />
        </mesh>
      ) : null}
    </group>
  );
};

/** Helpers for vector arithmetic in scenes. */
export const v3 = {
  add: (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  scale: (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k],
  lerp: (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
