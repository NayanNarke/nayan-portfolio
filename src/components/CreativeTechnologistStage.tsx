import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';

interface CreativeTechnologistStageProps {
  stageProgressRef: React.MutableRefObject<number>;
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
  uniform float uHoverEnergy;
  uniform float uShockTime;
  uniform vec2 uShockCenter;

  varying float vColorMix;
  varying float vAlpha;
  varying float vHot;

  void main() {
    // Stagger morph slightly per particle for cascading wave transitions
    float stagger = aRand.x * 0.22;
    float s = clamp(uStage - stagger + 0.11, 0.0, 3.0);

    vec3 targetPos;
    if (s < 1.0) {
      float t = smoothstep(0.0, 1.0, s);
      targetPos = mix(aPos0, aPos1, t);
    } else if (s < 2.0) {
      float t = smoothstep(0.0, 1.0, s - 1.0);
      targetPos = mix(aPos1, aPos2, t);
    } else {
      float t = smoothstep(0.0, 1.0, s - 2.0);
      targetPos = mix(aPos2, aPos3, t);
    }

    // Living organic drift
    float phase = uTime * (0.55 + aRand.y * 0.45) + aRand.z * 6.2831;
    targetPos.x += sin(phase) * 0.065;
    targetPos.y += cos(phase * 0.85) * 0.065;
    targetPos.z += sin(phase * 0.65) * 0.065;

    // Gentle global orbital tilt
    float rotY = uTime * 0.14 + uMouse.x * 0.45 + uStage * 0.55;
    float rotX = uMouse.y * 0.32 + sin(uTime * 0.2) * 0.08;
    float cy = cos(rotY);
    float sy = sin(rotY);
    float cx = cos(rotX);
    float sx = sin(rotX);

    vec3 p = targetPos;
    p = vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy);
    p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);

    // Cursor magnetic vortex repulsion in projected space
    vec2 ptr3D = uMouse * vec2(4.2, 2.6);
    vec2 toPt = p.xy - ptr3D;
    float dPtr = length(toPt);
    float pushMask = exp(-dPtr * 1.15) * uHoverEnergy;
    vec2 pushDir = dPtr > 0.001 ? normalize(toPt) : vec2(1.0, 0.0);
    // Tangential swirl + gentle push
    vec2 swirlDir = vec2(-pushDir.y, pushDir.x);
    p.xy += (pushDir * 0.48 + swirlDir * 0.35) * pushMask;
    p.z += pushMask * 0.45;

    // Click Shockwave Ripple
    float shockHot = 0.0;
    if (uShockTime > 0.0 && uShockTime < 1.6) {
      vec2 sc = uShockCenter * vec2(4.2, 2.6);
      float dShock = length(p.xy - sc);
      float ringRadius = uShockTime * 4.5;
      float ring = exp(-pow((dShock - ringRadius) * 2.2, 2.0)) * (1.0 - uShockTime / 1.6);
      p.z += ring * 0.85;
      p.xy += normalize(p.xy - sc + vec2(0.0001)) * ring * 0.32;
      shockHot = ring;
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float baseSize = (11.0 + aRand.y * 16.0 + pushMask * 14.0 + shockHot * 18.0) * uPixelRatio;
    gl_PointSize = clamp(baseSize / max(1.0, -mvPos.z), 1.5, 16.0);

    vColorMix = aRand.z;
    vHot = clamp(pushMask + shockHot, 0.0, 1.0);
    vAlpha = clamp(0.45 + aRand.y * 0.45 + vHot * 0.4, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  varying float vColorMix;
  varying float vAlpha;
  varying float vHot;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;

    float radial = pow(1.0 - d * 2.0, 1.85);
    vec3 bone = vec3(0.93, 0.92, 0.89);
    vec3 accent = mix(uAccentA, uAccentB, vColorMix);
    vec3 col = mix(bone, accent, smoothstep(0.42, 0.92, vColorMix));
    col = mix(col, vec3(1.0, 0.95, 0.82), vHot * 0.85);

    gl_FragColor = vec4(col, radial * vAlpha);
  }
`;

const CORE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uStage;
  varying vec3 vNorm;
  varying float vElev;

  void main() {
    float wave = sin(position.x * 3.5 + uTime * 0.9) *
                 cos(position.y * 3.5 - uTime * 0.7) *
                 sin(position.z * 3.5 + uStage * 1.4);
    vElev = wave;
    vec3 displaced = position + normal * (wave * 0.14);
    vNorm = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  varying vec3 vNorm;
  varying float vElev;

  void main() {
    float contour = abs(fract(vElev * 10.0) - 0.5) / fwidth(vElev * 10.0);
    float line = 1.0 - smoothstep(0.0, 1.35, contour);
    float rim = pow(1.0 - abs(vNorm.z), 2.2);
    vec3 col = mix(vec3(0.06, 0.06, 0.06), vec3(0.86, 0.84, 0.80), line * 0.45);
    col += uAccent * (rim * 0.85 + line * 0.35);
    gl_FragColor = vec4(col, 0.92);
  }
`;

export function CreativeTechnologistStage({
  stageProgressRef,
}: CreativeTechnologistStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const COUNT = isMobile ? 6500 : 13500;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 40);
    camera.position.set(0, 0, 7.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    // Precompute 4 distinct 3D story formations
    const pos0 = new Float32Array(COUNT * 3); // 01: Curiosity Nebula Sphere
    const pos1 = new Float32Array(COUNT * 3); // 02: Precision Architectural Torus-Cube
    const pos2 = new Float32Array(COUNT * 3); // 03: AI Neural Wave & Helix
    const pos3 = new Float32Array(COUNT * 3); // 04: Unified Astrolabe Rings
    const rand = new Float32Array(COUNT * 3);

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      const u = i / COUNT;
      const r1 = Math.random();
      const r2 = Math.random();
      const r3 = Math.random();
      rand[i3] = r1;
      rand[i3 + 1] = r2;
      rand[i3 + 2] = r3;

      // Shape 0: Swirling Organic Nebula + Fibonacci Core
      const phi = Math.acos(1 - 2 * u);
      const theta = goldenAngle * i;
      const rad0 = r3 > 0.35 ? 1.55 + r1 * 2.2 : 1.15 + r2 * 0.25;
      const armTwist = rad0 * 0.65;
      pos0[i3] = Math.sin(phi) * Math.cos(theta + armTwist) * rad0 * 1.15;
      pos0[i3 + 1] = Math.cos(phi) * rad0 * 0.85;
      pos0[i3 + 2] = Math.sin(phi) * Math.sin(theta + armTwist) * rad0;

      // Shape 1: Precision Architectural Torus-Knot + Lattice Cube
      if (i % 3 === 0) {
        // Sharp wireframe cube lattice shell
        const side = 2.65;
        const axis = i % 3;
        const a = (Math.floor(r1 * 12) / 11 - 0.5) * side;
        const b = (Math.floor(r2 * 12) / 11 - 0.5) * side;
        const c = (r3 > 0.5 ? 0.5 : -0.5) * side;
        if (axis === 0) {
          pos1[i3] = a;
          pos1[i3 + 1] = b;
          pos1[i3 + 2] = c;
        } else {
          pos1[i3] = c;
          pos1[i3 + 1] = a;
          pos1[i3 + 2] = b;
        }
      } else {
        // Parametric (3,2) Torus Knot
        const t = u * Math.PI * 2 * 3.0;
        const tubeAngle = r1 * Math.PI * 2;
        const tubeR = 0.26 * Math.sqrt(r2);
        const R = 1.65;
        const rKnot = R + 0.65 * Math.cos(3 * t);
        const kx = rKnot * Math.cos(2 * t);
        const ky = rKnot * Math.sin(2 * t);
        const kz = 0.75 * Math.sin(3 * t);
        pos1[i3] = kx + Math.cos(tubeAngle) * tubeR;
        pos1[i3 + 1] = ky + Math.sin(tubeAngle) * tubeR;
        pos1[i3 + 2] = kz + Math.sin(tubeAngle + t) * tubeR;
      }

      // Shape 2: Harmonic DNA Wave + Neural Filaments
      if (i < COUNT * 0.7) {
        const strand = i % 2 === 0 ? 1 : -1;
        const x = (u / 0.7 - 0.5) * 6.4;
        const waveAngle = x * 2.2;
        const spread = (r1 - 0.5) * 0.28;
        pos2[i3] = x;
        pos2[i3 + 1] = Math.sin(waveAngle) * 1.15 * strand + spread;
        pos2[i3 + 2] = Math.cos(waveAngle) * 1.15 * strand + (r2 - 0.5) * 0.28;
      } else {
        // Radiating synaptic bursts
        const rayIdx = i % 24;
        const rayPhi = Math.acos(1 - 2 * ((rayIdx + 0.5) / 24));
        const rayTheta = goldenAngle * rayIdx * 3.1;
        const dist = 0.9 + r1 * 2.6;
        pos2[i3] = Math.sin(rayPhi) * Math.cos(rayTheta) * dist;
        pos2[i3 + 1] = Math.cos(rayPhi) * dist;
        pos2[i3 + 2] = Math.sin(rayPhi) * Math.sin(rayTheta) * dist;
      }

      // Shape 3: Unified Creative Astrolabe (3 tilted concentric rings + core)
      const ringIdx = i % 4;
      const ringA = u * Math.PI * 2 * 5 + r1 * 0.2;
      if (ringIdx === 0) {
        const rr = 0.82 + r2 * 0.25;
        pos3[i3] = Math.sin(phi) * Math.cos(theta) * rr;
        pos3[i3 + 1] = Math.cos(phi) * rr;
        pos3[i3 + 2] = Math.sin(phi) * Math.sin(theta) * rr;
      } else {
        const radRing = 1.45 + ringIdx * 0.58 + (r2 - 0.5) * 0.14;
        const x0 = Math.cos(ringA) * radRing;
        const y0 = Math.sin(ringA) * radRing;
        const tilt = ringIdx * 0.75;
        pos3[i3] = x0;
        pos3[i3 + 1] = y0 * Math.cos(tilt);
        pos3[i3 + 2] = y0 * Math.sin(tilt);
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
      uStage: { value: 0 },
      uPixelRatio: { value: dpr },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uHoverEnergy: { value: 0 },
      uShockTime: { value: -1 },
      uShockCenter: { value: new THREE.Vector2(0, 0) },
      uAccentA: { value: new THREE.Color('#D95D24') },
      uAccentB: { value: new THREE.Color('#E8B14A') },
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

    // Subtle Inner Sculpted Topographic Core
    const coreGeo = new THREE.IcosahedronGeometry(0.72, 32);
    const coreMat = new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uStage: { value: 0 },
        uAccent: { value: new THREE.Color('#D95D24') },
      },
      transparent: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    scene.add(coreMesh);

    const stageColors = [
      new THREE.Color('#D95D24'), // Imagine: Saffron
      new THREE.Color('#E5A03D'), // Design & Build: Molten Gold
      new THREE.Color('#2E9E6B'), // Integrate & Amplify: Emerald
      new THREE.Color('#D95D24'), // Explore: Saffron
    ];

    let targetMouseX = 0;
    let targetMouseY = 0;
    let targetHover = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      targetMouseX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      targetMouseY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      targetHover = 1;
    };

    const onPointerLeave = () => {
      targetHover = 0;
    };

    const onPointerDown = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      uniforms.uShockCenter.value.set(nx, ny);
      uniforms.uShockTime.value = 0.001;
      soundEngine.playMorph(Math.round(stageProgressRef.current));
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave);
    container.addEventListener('pointerdown', onPointerDown, { passive: true });

    const ro = new ResizeObserver(() => {
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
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
    let smoothStage = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prev) / 1000, 0.04);
      prev = now;
      if (!isVisible) return;

      elapsed += dt;
      const ease = 1 - Math.exp(-8 * dt);

      const targetStage = stageProgressRef.current;
      smoothStage += (targetStage - smoothStage) * ease;

      uniforms.uTime.value = elapsed;
      uniforms.uStage.value = smoothStage;
      uniforms.uMouse.value.lerp(new THREE.Vector2(targetMouseX, targetMouseY), ease);
      uniforms.uHoverEnergy.value += (targetHover - uniforms.uHoverEnergy.value) * ease;

      if (uniforms.uShockTime.value > 0) {
        uniforms.uShockTime.value += dt * 1.45;
        if (uniforms.uShockTime.value >= 1.6) {
          uniforms.uShockTime.value = -1;
        }
      }

      if (!Number.isFinite(smoothStage)) smoothStage = 0;
      const cIdx = Math.max(0, Math.min(3, Math.floor(smoothStage)));
      const cNext = Math.min(3, cIdx + 1);
      const cFrac = Math.max(0, Math.min(1, smoothStage - cIdx));
      const blendedColor = stageColors[cIdx].clone().lerp(stageColors[cNext], cFrac);
      uniforms.uAccentA.value.lerp(blendedColor, ease);

      coreMat.uniforms.uTime.value = elapsed;
      coreMat.uniforms.uStage.value = smoothStage;
      coreMat.uniforms.uAccent.value.lerp(blendedColor, ease);
      coreMesh.rotation.y = elapsed * 0.25 + uniforms.uMouse.value.x * 0.6;
      coreMesh.rotation.x = uniforms.uMouse.value.y * 0.4;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      container.removeEventListener('pointerdown', onPointerDown);
      geometry.dispose();
      material.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [stageProgressRef]);

  return (
    <div
      ref={containerRef}
      data-cursor="SHOCKWAVE"
      className="absolute inset-0 w-full h-full"
      aria-label="Interactive 3D Creative Technologist Particle Universe"
    />
  );
}
