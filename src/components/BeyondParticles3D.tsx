import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';

interface BeyondParticles3DProps {
  targetStage: number; // 0..3
  accentColor: string;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aPos0;
  attribute vec3 aPos1;
  attribute vec3 aPos2;
  attribute vec3 aPos3;
  attribute vec3 aRand;

  uniform float uTime;
  uniform float uStage;
  uniform float uPixelRatio;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uBurst;

  varying float vDisintegrate;
  varying float vRand;
  varying float vHot;

  // Deterministic 3D curl-like turbulence vector
  vec3 turbulence(vec3 p, float t) {
    return vec3(
      sin(p.y * 2.4 + t * 1.6 + aRand.x * 6.28),
      cos(p.z * 2.4 - t * 1.3 + aRand.y * 6.28) + 0.35,
      sin(p.x * 2.4 + t * 1.5 + aRand.z * 6.28)
    );
  }

  void main() {
    float s = clamp(uStage, 0.0, 3.0);
    int idxA = int(floor(s));
    float frac = s - float(idxA);

    vec3 posA = aPos0;
    vec3 posB = aPos1;
    if (idxA == 1) {
      posA = aPos1;
      posB = aPos2;
    } else if (idxA >= 2) {
      posA = idxA == 2 ? aPos2 : aPos3;
      posB = aPos3;
      if (idxA == 3) frac = 0.0;
    }

    // Spatial sweeping disintegration wave across X + per-particle stagger
    float waveBias = (posA.x + 2.6) / 5.2 * 0.35 + aRand.x * 0.3;
    float localT = smoothstep(0.0, 1.0, clamp((frac - waveBias * 0.55) / 0.45, 0.0, 1.0));
    if (frac <= 0.001) localT = 0.0;
    if (frac >= 0.999) localT = 1.0;

    // Disintegration bell peaks at mid-transition (0 -> 1 -> 0)
    float disintegrate = sin(localT * 3.14159265);
    vec3 basePos = mix(posA, posB, localT);

    // Subtle living motion on each shape
    float breath = sin(uTime * 1.1 + aRand.y * 6.28) * 0.035;
    basePos += normalize(basePos + vec3(0.0001)) * breath;

    // Gentle swimming surface ripple when near stage 2
    float swimWeight = 1.0 - clamp(abs(s - 2.0), 0.0, 1.0);
    if (swimWeight > 0.01) {
      basePos.y += sin(basePos.x * 2.6 + uTime * 2.2) * cos(basePos.z * 2.4 - uTime * 1.7) * 0.16 * swimWeight;
    }

    // Wind-swept particle disintegration turbulence during transitions
    vec3 drift = turbulence(basePos, uTime) * (disintegrate * 1.45);
    drift.x += disintegrate * 0.55 * (aRand.z - 0.35);
    basePos += drift;

    // Slow ambient rotation
    float rotY = uTime * 0.16 + uMouse.x * 0.42;
    float rotX = uMouse.y * 0.25 + 0.18;
    float cy = cos(rotY);
    float sy = sin(rotY);
    float cx = cos(rotX);
    float sx = sin(rotX);

    vec3 p = vec3(basePos.x * cy - basePos.z * sy, basePos.y, basePos.x * sy + basePos.z * cy);
    p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);

    // Interactive Cursor Disintegration Cloud (particles scatter like dust under pointer)
    vec2 ptrWorld = uMouse * vec2(3.1, 2.2);
    vec2 toPtr = p.xy - ptrWorld;
    float dPtr = length(toPtr);
    float cursorScatter = exp(-dPtr * 1.45) * uHover;
    vec2 scatterDir = dPtr > 0.001 ? normalize(toPtr) : vec2(0.0, 1.0);
    p.xy += scatterDir * cursorScatter * 0.65;
    p.z += cursorScatter * 0.75;
    p += turbulence(p * 1.5, uTime * 2.0) * cursorScatter * 0.38;

    // Click Radial Disintegration Burst
    if (uBurst > 0.001) {
      vec3 burstDir = normalize(p + vec3(aRand.x - 0.5, aRand.y - 0.5, aRand.z - 0.5) * 0.25);
      p += burstDir * uBurst * 1.45;
      p += turbulence(p, uTime * 3.0) * uBurst * 0.65;
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float hot = clamp(disintegrate + cursorScatter * 0.9 + uBurst, 0.0, 1.0);
    float ptSize = (9.5 + aRand.y * 12.5 + hot * 8.0) * uPixelRatio;
    gl_PointSize = clamp(ptSize / max(1.0, -mvPos.z), 1.4, 14.0);

    vDisintegrate = disintegrate;
    vRand = aRand.z;
    vHot = hot;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAccent;
  varying float vDisintegrate;
  varying float vRand;
  varying float vHot;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;

    float radial = pow(1.0 - d * 2.0, 1.8);
    vec3 bone = vec3(0.92, 0.91, 0.89);
    vec3 gold = vec3(0.96, 0.72, 0.28);

    vec3 col = mix(bone, uAccent, smoothstep(0.35, 0.9, vRand));
    col = mix(col, gold, vHot * 0.78);

    float alpha = (0.48 + vRand * 0.45) * (1.0 - vDisintegrate * 0.22);
    gl_FragColor = vec4(col, radial * alpha);
  }
`;

export function BeyondParticles3D({ targetStage, accentColor }: BeyondParticles3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef(targetStage);
  const colorRef = useRef(new THREE.Color(accentColor));
  const burstRef = useRef(0);

  useEffect(() => {
    stageRef.current = targetStage;
  }, [targetStage]);

  useEffect(() => {
    colorRef.current.set(accentColor);
  }, [accentColor]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const COUNT = isMobile ? 7500 : 15000;

    let w = container.clientWidth || 680;
    let h = container.clientHeight || 520;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 40);
    camera.position.set(0, 0, w < 768 ? 7.6 : 6.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const pos0 = new Float32Array(COUNT * 3); // 01: Football (Geodesic Sphere + Pentagonal Seam Lines + Arc)
    const pos1 = new Float32Array(COUNT * 3); // 02: Trekking (3D Mountain Peaks & Ridge Contours)
    const pos2 = new Float32Array(COUNT * 3); // 03: Swimming (Harmonic Water Surface + Caustic Rings)
    const pos3 = new Float32Array(COUNT * 3); // 04: Curiosity (Prismatic Polyhedron + Orbiting Ideas)
    const rand = new Float32Array(COUNT * 3);

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    // Precompute 12 pentagon centers on a unit sphere for authentic football panel seams
    const phiG = (1 + Math.sqrt(5)) / 2;
    const rawDirs = [
      [0, 1, phiG], [0, -1, phiG], [0, 1, -phiG], [0, -1, -phiG],
      [1, phiG, 0], [-1, phiG, 0], [1, -phiG, 0], [-1, -phiG, 0],
      [phiG, 0, 1], [-phiG, 0, 1], [phiG, 0, -1], [-phiG, 0, -1],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

    const tmpV = new THREE.Vector3();

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      const u = i / COUNT;
      const r1 = Math.random();
      const r2 = Math.random();
      const r3 = Math.random();
      rand[i3] = r1;
      rand[i3 + 1] = r2;
      rand[i3 + 2] = r3;

      // SHAPE 0: FOOTBALL — Geodesic Sphere with subtle seam emphasis + dynamic motion arc
      if (i < COUNT * 0.84) {
        const phi = Math.acos(1 - 2 * (i / (COUNT * 0.84)));
        const theta = goldenAngle * i;
        tmpV.set(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta)
        );
        // Check angular proximity to nearest icosahedron face centers to etch crisp football seams
        let d1 = -1;
        let d2 = -1;
        for (let k = 0; k < 12; k++) {
          const dot = tmpV.dot(rawDirs[k]);
          if (dot > d1) {
            d2 = d1;
            d1 = dot;
          } else if (dot > d2) {
            d2 = dot;
          }
        }
        const seam = Math.abs(d1 - d2) < 0.055 ? 1.035 : 0.985;
        const rad = 1.62 * seam;
        pos0[i3] = tmpV.x * rad - 0.15;
        pos0[i3 + 1] = tmpV.y * rad;
        pos0[i3 + 2] = tmpV.z * rad;
      } else {
        //Sweeping kick trajectory ribbon around ball
        const t = ((i - COUNT * 0.84) / (COUNT * 0.16)) * Math.PI * 1.45 - 0.8;
        const spread = (r1 - 0.5) * 0.18;
        pos0[i3] = Math.cos(t) * 2.25 + spread;
        pos0[i3 + 1] = Math.sin(t * 1.4) * 1.05 + spread;
        pos0[i3 + 2] = Math.sin(t) * 2.15;
      }

      // SHAPE 1: TREKKING — 3D Mountain Peaks & Valley Contours
      const gridSide = Math.ceil(Math.sqrt(COUNT));
      const gx = (i % gridSide) / gridSide - 0.5;
      const gz = Math.floor(i / gridSide) / gridSide - 0.5;
      const mx = gx * 4.6 + (r1 - 0.5) * 0.08;
      const mz = gz * 3.8 + (r2 - 0.5) * 0.08;
      // Multi-peak mountain elevation profile
      const peak1 = 1.75 * Math.exp(-((mx - 0.5) * (mx - 0.5) * 1.4 + (mz + 0.1) * (mz + 0.1) * 1.6));
      const peak2 = 1.25 * Math.exp(-((mx + 1.05) * (mx + 1.05) * 1.8 + (mz - 0.4) * (mz - 0.4) * 1.8));
      const peak3 = 0.95 * Math.exp(-((mx + 0.1) * (mx + 0.1) * 1.5 + (mz - 0.95) * (mz - 0.95) * 1.7));
      const ridge = Math.abs(Math.sin(mx * 2.8 + mz * 1.6)) * 0.28;
      const my = -0.88 + peak1 + peak2 + peak3 + ridge;
      pos1[i3] = mx;
      pos1[i3 + 1] = my;
      pos1[i3 + 2] = mz;

      // SHAPE 2: SWIMMING — Fluid Layered Wave Surface + Submerged Ripple Rings
      if (i < COUNT * 0.78) {
        const sx = gx * 4.8 + (r1 - 0.5) * 0.06;
        const sz = gz * 3.8 + (r2 - 0.5) * 0.06;
        const distR = Math.hypot(sx, sz);
        const sy =
          Math.sin(sx * 2.3) * 0.28 +
          Math.cos(sz * 2.8) * 0.22 +
          Math.sin(distR * 5.0) * 0.22 * Math.exp(-distR * 0.45);
        pos2[i3] = sx;
        pos2[i3 + 1] = sy;
        pos2[i3 + 2] = sz;
      } else {
        // Ascending air/water droplets
        const ang = u * Math.PI * 14;
        const dr = 0.4 + r1 * 1.8;
        pos2[i3] = Math.cos(ang) * dr;
        pos2[i3 + 1] = -0.5 + r2 * 2.0;
        pos2[i3 + 2] = Math.sin(ang) * dr;
      }

      // SHAPE 3: CURIOSITY — Prismatic Octahedron / Crystal + Orbiting Idea Rings
      if (i < COUNT * 0.62) {
        // Sharp Octahedral Prism Faces
        const sx = r1 > 0.5 ? 1 : -1;
        const sy = r2 > 0.5 ? 1 : -1;
        const sz = r3 > 0.5 ? 1 : -1;
        const a = Math.random();
        const b = Math.random() * (1 - a);
        const c = 1 - a - b;
        const scale = 1.85;
        pos3[i3] = sx * a * scale;
        pos3[i3 + 1] = sy * b * scale * 1.25;
        pos3[i3 + 2] = sz * c * scale;
      } else {
        // 2 tilted idea orbits
        const ring = i % 2;
        const ang = u * Math.PI * 2 * 6 + r1 * 0.15;
        const rr = 2.05 + ring * 0.42 + (r2 - 0.5) * 0.08;
        const ox = Math.cos(ang) * rr;
        const oy = Math.sin(ang) * rr;
        const tilt = ring === 0 ? 0.55 : -0.68;
        pos3[i3] = ox;
        pos3[i3 + 1] = oy * Math.cos(tilt);
        pos3[i3 + 2] = oy * Math.sin(tilt);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos0, 3));
    geometry.setAttribute('aPos0', new THREE.BufferAttribute(pos0, 3));
    geometry.setAttribute('aPos1', new THREE.BufferAttribute(pos1, 3));
    geometry.setAttribute('aPos2', new THREE.BufferAttribute(pos2, 3));
    geometry.setAttribute('aPos3', new THREE.BufferAttribute(pos3, 3));
    geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 3));

    const uniforms = {
      uTime: { value: 0 },
      uStage: { value: targetStage },
      uPixelRatio: { value: dpr },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uAccent: { value: colorRef.current.clone() },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    const targetMouse = new THREE.Vector2(0, 0);
    let targetHover = 0;

    const onMove = (e: PointerEvent) => {
      const r = container.getBoundingClientRect();
      targetMouse.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      targetMouse.y = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
      targetHover = 1;
    };

    const onLeave = () => {
      targetHover = 0;
    };

    const onDown = () => {
      burstRef.current = 1.0;
      soundEngine.playThreadPluck(1.15, false);
    };

    container.addEventListener('pointermove', onMove, { passive: true });
    container.addEventListener('pointerleave', onLeave);
    container.addEventListener('pointerdown', onDown, { passive: true });

    const ro = new ResizeObserver(() => {
      w = container.clientWidth || 680;
      h = container.clientHeight || 520;
      camera.aspect = w / Math.max(1, h);
      camera.position.z = w < 768 ? 7.6 : 6.4;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let isVisible = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    let rafId = 0;
    let prev = performance.now();
    let elapsed = 0;
    let smoothStage = targetStage;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prev) / 1000, 0.04);
      prev = now;
      if (!isVisible) return;

      elapsed += dt;
      // Silky transition speed so you actually watch the particles disintegrate & reassemble
      const stageEase = 1 - Math.exp(-3.4 * dt);
      const fastEase = 1 - Math.exp(-8.5 * dt);

      smoothStage += (stageRef.current - smoothStage) * stageEase;
      burstRef.current *= Math.exp(-3.2 * dt);

      uniforms.uTime.value = elapsed;
      uniforms.uStage.value = smoothStage;
      uniforms.uMouse.value.lerp(targetMouse, fastEase);
      uniforms.uHover.value += (targetHover - uniforms.uHover.value) * fastEase;
      uniforms.uBurst.value = burstRef.current;
      uniforms.uAccent.value.lerp(colorRef.current, fastEase);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerleave', onLeave);
      container.removeEventListener('pointerdown', onDown);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-cursor="DISINTEGRATE"
      className="relative w-full h-[46vh] sm:h-[54vh] lg:h-[68vh] select-none touch-pan-y"
      aria-label="3D Particle Disintegration Sculpture"
    />
  );
}
