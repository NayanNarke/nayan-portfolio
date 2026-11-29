import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface FluidLabShaderProps {
  mode: number;
  onPointerTelemetry?: (nx: number, ny: number) => void;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uMode;
  uniform vec2 uMouse;
  uniform float uMouseVel;
  uniform float uShock;
  uniform vec2 uShockPos;
  uniform vec2 uResolution;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);
    vec2 sc = (uShockPos - 0.5) * vec2(aspect, 1.0);

    float dMouse = length(p - m);
    float ptrPull = exp(-dMouse * 2.6) * (0.28 + uMouseVel * 0.45);

    // Click shockwave ring
    float shockWave = 0.0;
    if (uShock > 0.0 && uShock < 1.5) {
      float dS = length(p - sc);
      shockWave = exp(-pow((dS - uShock * 1.1) * 8.0, 2.0)) * (1.0 - uShock / 1.5);
    }

    vec3 bone = vec3(0.918, 0.910, 0.890);      // #EAE8E3
    vec3 ink = vec3(0.055, 0.055, 0.051);       // #0D0D0C
    vec3 saffron = vec3(0.851, 0.365, 0.141);   // #D95D24
    vec3 gold = vec3(0.910, 0.640, 0.240);      // #E5A03D

    vec3 col = bone;

    if (uMode < 0.5) {
      // MODE 0: Liquid Domain-Warped Fluid Currents
      vec2 q = vec2(
        fbm(p * 2.1 + vec2(uTime * 0.14, -uTime * 0.1)),
        fbm(p * 2.1 + vec2(5.2, 1.3) - uTime * 0.12)
      );
      vec2 warp = p * 2.2 + 2.4 * q + normalize(p - m + 0.0001) * (ptrPull * 0.8 + shockWave * 0.5);
      float f = fbm(warp + uTime * 0.08);
      col = mix(bone, vec3(0.84, 0.82, 0.78), smoothstep(0.25, 0.65, f));
      col = mix(col, saffron, smoothstep(0.58, 0.82, f) * 0.85);
      col = mix(col, gold, smoothstep(0.76, 0.96, f) * 0.7);
      col = mix(col, ink, smoothstep(0.45, 0.15, f) * 0.22);
    } else if (uMode < 1.5) {
      // MODE 1: Kinetic Topographic Contours bending around cursor
      vec2 warped = p + normalize(p - m + 0.0001) * (ptrPull * 0.38 - shockWave * 0.25);
      float elev = fbm(warped * 2.4 + vec2(uTime * 0.07, -uTime * 0.05));
      float lines = abs(fract(elev * 14.0) - 0.5) / fwidth(elev * 14.0);
      float band = 1.0 - smoothstep(0.0, 1.5, lines);
      col = mix(bone, ink, band * 0.78);
      col = mix(col, saffron, band * smoothstep(0.48, 0.78, elev));
      col += gold * ptrPull * 0.45;
    } else if (uMode < 2.5) {
      // MODE 2: Chromatic Prism Refraction Waves
      vec2 dir = p - m;
      float rWave = sin(length(dir) * 24.0 - uTime * 3.8 + shockWave * 8.0) * exp(-dMouse * 1.4);
      float gWave = sin(length(dir) * 24.0 - uTime * 3.8 + 0.45 + shockWave * 8.0) * exp(-dMouse * 1.4);
      float bWave = sin(length(dir) * 24.0 - uTime * 3.8 + 0.9 + shockWave * 8.0) * exp(-dMouse * 1.4);
      vec3 prism = vec3(rWave, gWave, bWave) * 0.5 + 0.5;
      float ringGlow = exp(-dMouse * 2.2) + shockWave;
      col = mix(bone, mix(saffron, gold, prism.r), ringGlow * 0.65);
      col = mix(col, ink, smoothstep(0.75, 0.98, prism.b) * 0.14);
    } else {
      // MODE 3: Warped Spacetime Coordinate Fabric
      vec2 gridUv = p * 9.0 - normalize(p - m + 0.0001) * (ptrPull * 1.8 + shockWave * 1.2);
      vec2 gv = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
      float line = 1.0 - min(min(gv.x, gv.y), 1.0);
      col = mix(bone, ink, line * 0.42);
      col = mix(col, saffron, line * clamp(ptrPull * 2.4 + shockWave, 0.0, 1.0));
      col += gold * exp(-dMouse * 3.2) * 0.35;
    }

    // Soft readability gradient behind left typography & top header
    float leftFade = smoothstep(0.55, 0.02, vUv.x);
    col = mix(col, bone, leftFade * 0.55);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function FluidLabShader({ mode, onPointerTelemetry }: FluidLabShaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let w = container.clientWidth || window.innerWidth;
    let h = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const uniforms = {
      uTime: { value: 0 },
      uMode: { value: modeRef.current },
      uMouse: { value: new THREE.Vector2(0.62, 0.5) },
      uMouseVel: { value: 0 },
      uShock: { value: -1 },
      uShockPos: { value: new THREE.Vector2(0.5, 0.5) },
      uResolution: { value: new THREE.Vector2(w, h) },
    };

    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(geo, mat));

    const targetMouse = new THREE.Vector2(0.62, 0.5);
    let lastX = 0.62;
    let lastY = 0.5;
    let vel = 0;

    const onMove = (e: PointerEvent) => {
      const r = container.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      const ny = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      targetMouse.set(nx, ny);
      const d = Math.hypot(nx - lastX, ny - lastY);
      lastX = nx;
      lastY = ny;
      vel = Math.min(2.0, vel + d * 12);
      onPointerTelemetry?.(nx, 1 - ny);
    };

    const onDown = (e: PointerEvent) => {
      const r = container.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      const ny = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      uniforms.uShockPos.value.set(nx, ny);
      uniforms.uShock.value = 0.001;
    };

    container.addEventListener('pointermove', onMove, { passive: true });
    container.addEventListener('pointerdown', onDown, { passive: true });

    const ro = new ResizeObserver(() => {
      w = container.clientWidth || window.innerWidth;
      h = container.clientHeight || window.innerHeight;
      uniforms.uResolution.value.set(w, h);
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

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - prev) / 1000, 0.04);
      prev = now;
      if (!isVisible) return;

      elapsed += dt;
      uniforms.uTime.value = elapsed;
      uniforms.uMode.value = modeRef.current;
      uniforms.uMouse.value.lerp(targetMouse, 1 - Math.exp(-9 * dt));
      vel *= Math.exp(-5.5 * dt);
      uniforms.uMouseVel.value = vel;

      if (uniforms.uShock.value > 0) {
        uniforms.uShock.value += dt * 1.4;
        if (uniforms.uShock.value >= 1.5) uniforms.uShock.value = -1;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerdown', onDown);
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onPointerTelemetry]);

  return (
    <div
      ref={containerRef}
      data-cursor="EXPERIMENT"
      className="absolute inset-0 w-full h-full"
      aria-label="Interactive WebGL GLSL Creative Lab Shader Canvas"
    />
  );
}
