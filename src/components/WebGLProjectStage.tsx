import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface WebGLProjectStageProps {
  imageUrl: string;
  accentColor: string;
}

const VERTEX = /* glsl */ `
  uniform float uHover;
  uniform float uVelocity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(uv.y * 5.0 + uTime * 3.0) * 0.035 * (uHover + abs(uVelocity) * 0.8);
    pos.z += wave;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uHover;
  uniform float uVelocity;
  uniform float uTime;
  uniform vec2 uMouse;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float dist = distance(uv, uMouse);
    float ripple = sin(dist * 18.0 - uTime * 4.0) * 0.006 * uHover * exp(-dist * 3.5);
    float shift = (0.004 * uHover + abs(uVelocity) * 0.012) * (1.0 - dist * 0.4);

    vec2 rUv = uv + vec2(shift + ripple, ripple);
    vec2 gUv = uv + vec2(ripple * 0.5, ripple);
    vec2 bUv = uv - vec2(shift - ripple, -ripple);

    float r = texture2D(uTexture, clamp(rUv, 0.001, 0.999)).r;
    float g = texture2D(uTexture, clamp(gUv, 0.001, 0.999)).g;
    float b = texture2D(uTexture, clamp(bUv, 0.001, 0.999)).b;

    gl_FragColor = vec4(r, g, b, 1.0);
  }
`;

export function WebGLProjectStage({ imageUrl }: WebGLProjectStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textureLoaderRef = useRef<THREE.TextureLoader | null>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const texturesCacheRef = useRef<Map<string, THREE.Texture>>(new Map());

  // Swap texture seamlessly when active project changes
  useEffect(() => {
    const mat = materialRef.current;
    const loader = textureLoaderRef.current;
    if (!mat || !loader) return;

    const cached = texturesCacheRef.current.get(imageUrl);
    if (cached) {
      mat.uniforms.uTexture.value = cached;
      return;
    }

    loader.load(imageUrl, (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      texturesCacheRef.current.set(imageUrl, tex);
      if (materialRef.current) {
        materialRef.current.uniforms.uTexture.value = tex;
      }
    });
  }, [imageUrl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 400;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 20);
    camera.position.z = 2.65;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const loader = new THREE.TextureLoader();
    textureLoaderRef.current = loader;

    const initialTex = loader.load(imageUrl);
    initialTex.minFilter = THREE.LinearFilter;
    initialTex.magFilter = THREE.LinearFilter;
    texturesCacheRef.current.set(imageUrl, initialTex);

    const geometry = new THREE.PlaneGeometry(2.55, 1.59, 28, 28);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uTexture: { value: initialTex },
        uHover: { value: 0 },
        uVelocity: { value: 0 },
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      },
    });
    materialRef.current = material;

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    let targetHover = 0;
    let lastPtrX = 0;
    let velX = 0;
    const targetMouse = new THREE.Vector2(0.5, 0.5);

    const onEnter = () => {
      targetHover = 1;
    };
    const onLeave = () => {
      targetHover = 0;
      velX = 0;
    };
    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      targetMouse.x = (e.clientX - rect.left) / Math.max(1, rect.width);
      targetMouse.y = 1 - (e.clientY - rect.top) / Math.max(1, rect.height);
      const dx = e.clientX - lastPtrX;
      lastPtrX = e.clientX;
      velX = Math.max(-1, Math.min(1, dx * 0.03));
    };

    container.addEventListener('pointerenter', onEnter);
    container.addEventListener('pointerleave', onLeave);
    container.addEventListener('pointermove', onMove, { passive: true });

    const ro = new ResizeObserver(() => {
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 400;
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
      { threshold: 0.02 }
    );
    io.observe(container);

    let rafId = 0;
    let prev = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      if (!isVisible) return;

      elapsed += dt;
      const ease = 1 - Math.exp(-8 * dt);

      material.uniforms.uTime.value = elapsed;
      material.uniforms.uHover.value += (targetHover - material.uniforms.uHover.value) * ease;
      material.uniforms.uVelocity.value += (velX - material.uniforms.uVelocity.value) * ease;
      velX *= 0.9;
      material.uniforms.uMouse.value.lerp(targetMouse, ease);

      mesh.rotation.y = (material.uniforms.uMouse.value.x - 0.5) * 0.08 * material.uniforms.uHover.value;
      mesh.rotation.x = -(material.uniforms.uMouse.value.y - 0.5) * 0.06 * material.uniforms.uHover.value;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointerenter', onEnter);
      container.removeEventListener('pointerleave', onLeave);
      container.removeEventListener('pointermove', onMove);
      geometry.dispose();
      material.dispose();
      texturesCacheRef.current.forEach((t) => t.dispose());
      texturesCacheRef.current.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      materialRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-[16/10] bg-[#121210] overflow-hidden"
    />
  );
}
