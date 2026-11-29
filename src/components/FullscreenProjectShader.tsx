import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { PROJECTS } from '../data/portfolio';

interface FullscreenProjectShaderProps {
  activeIndex: number;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uMix;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uMouseVel;
  uniform vec2 uResolution;
  uniform vec2 uTexSize;

  varying vec2 vUv;

  // Cover-fit UVs so 16:10 textures never stretch on ultrawide or mobile screens
  vec2 getCoverUv(vec2 uv, vec2 res, vec2 texRes) {
    float screenAspect = res.x / max(1.0, res.y);
    float texAspect = texRes.x / max(1.0, texRes.y);
    vec2 s = uv;
    if (screenAspect > texAspect) {
      float scale = texAspect / screenAspect;
      s.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = screenAspect / texAspect;
      s.x = (uv.x - 0.5) * scale + 0.5;
    }
    return s;
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 coverUv = getCoverUv(vUv, uResolution, uTexSize);

    // Subtle breathing zoom + pointer parallax
    vec2 parallax = (uMouse - 0.5) * -0.025;
    float breathe = 1.0 - sin(uTime * 0.35) * 0.012;
    vec2 baseUv = (coverUv - 0.5) * breathe + 0.5 + parallax;

    // Interactive cursor liquid refraction wave
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 delta = (vUv - uMouse) * vec2(aspect, 1.0);
    float dist = length(delta);
    float ripple = sin(dist * 24.0 - uTime * 5.0) * exp(-dist * 3.8) * (0.004 + uMouseVel * 0.018);
    vec2 dir = dist > 0.001 ? normalize(delta) : vec2(0.0);
    vec2 distortedUv = baseUv + dir * ripple;

    // Organic liquid dissolve displacement between uTexA and uTexB
    float n = fbm(vUv * 4.5 + vec2(uTime * 0.12, -uTime * 0.08));
    float transitionIntensity = sin(uMix * 3.14159265);
    vec2 disp = vec2(n - 0.5, fbm(vUv * 4.5 + 3.7) - 0.5) * 0.14 * transitionIntensity;

    // Chromatic RGB split during liquid transition & fast pointer movement
    float rgbShift = 0.003 * transitionIntensity + uMouseVel * 0.004 * exp(-dist * 2.0);

    vec2 uvA = clamp(distortedUv + disp * (1.0 - uMix), 0.002, 0.998);
    vec2 uvB = clamp(distortedUv - disp * uMix, 0.002, 0.998);

    vec3 colA = vec3(
      texture2D(uTexA, clamp(uvA + vec2(rgbShift, 0.0), 0.002, 0.998)).r,
      texture2D(uTexA, uvA).g,
      texture2D(uTexA, clamp(uvA - vec2(rgbShift, 0.0), 0.002, 0.998)).b
    );

    vec3 colB = vec3(
      texture2D(uTexB, clamp(uvB + vec2(rgbShift, 0.0), 0.002, 0.998)).r,
      texture2D(uTexB, uvB).g,
      texture2D(uTexB, clamp(uvB - vec2(rgbShift, 0.0), 0.002, 0.998)).b
    );

    float meltMask = smoothstep(n * 0.45, n * 0.45 + 0.55, uMix);
    vec3 col = mix(colA, colB, meltMask);

    // Cinema contrast grade + edge vignette so both project artwork & typography shine
    float vig = 1.0 - smoothstep(0.28, 0.96, length(vUv - vec2(0.54, 0.48)));
    col *= 0.54 + 0.44 * vig;

    // Directional dark scrim behind left title & right index for guaranteed legibility
    float bottomScrim = smoothstep(0.45, 0.0, vUv.y);
    float leftScrim = smoothstep(0.58, 0.0, vUv.x);
    col = mix(col, vec3(0.051, 0.051, 0.047), max(bottomScrim * 0.62, leftScrim * 0.56));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function FullscreenProjectShader({ activeIndex }: FullscreenProjectShaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeIdxRef = useRef(activeIndex);
  const triggerTransitionRef = useRef<((nextIdx: number) => void) | null>(null);

  useEffect(() => {
    if (activeIndex !== activeIdxRef.current) {
      activeIdxRef.current = activeIndex;
      triggerTransitionRef.current?.(activeIndex);
    }
  }, [activeIndex]);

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

    const loader = new THREE.TextureLoader();
    const textures = PROJECTS.map((p) => {
      const tex = loader.load(p.image);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      return tex;
    });

    const uniforms = {
      uTexA: { value: textures[activeIndex] || textures[0] },
      uTexB: { value: textures[activeIndex] || textures[0] },
      uMix: { value: 0 },
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uMouseVel: { value: 0 },
      uResolution: { value: new THREE.Vector2(w, h) },
      uTexSize: { value: new THREE.Vector2(1600, 900) },
    };

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    let currentTexIdx = activeIndex;
    let targetTexIdx = activeIndex;
    let mixVal = 0;
    let isTransitioning = false;

    triggerTransitionRef.current = (nextIdx: number) => {
      if (nextIdx === targetTexIdx) return;
      if (isTransitioning && mixVal > 0.5) {
        currentTexIdx = targetTexIdx;
        uniforms.uTexA.value = textures[currentTexIdx];
      }
      targetTexIdx = nextIdx;
      uniforms.uTexB.value = textures[targetTexIdx];
      mixVal = 0;
      isTransitioning = true;
    };

    const targetMouse = new THREE.Vector2(0.5, 0.5);
    let lastX = 0.5;
    let lastY = 0.5;
    let vel = 0;

    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = 1 - (e.clientY - rect.top) / Math.max(1, rect.height);
      targetMouse.set(nx, ny);
      const d = Math.hypot(nx - lastX, ny - lastY);
      lastX = nx;
      lastY = ny;
      vel = Math.min(1.5, vel + d * 8.0);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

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
      uniforms.uMouse.value.lerp(targetMouse, 1 - Math.exp(-8 * dt));
      vel *= Math.exp(-5 * dt);
      uniforms.uMouseVel.value = vel;

      if (isTransitioning) {
        mixVal += dt * 1.95;
        if (mixVal >= 1) {
          mixVal = 0;
          isTransitioning = false;
          currentTexIdx = targetTexIdx;
          uniforms.uTexA.value = textures[currentTexIdx];
        }
        uniforms.uMix.value = mixVal;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      triggerTransitionRef.current = null;
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      geometry.dispose();
      material.dispose();
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 w-full h-full"
      aria-hidden="true"
    />
  );
}
