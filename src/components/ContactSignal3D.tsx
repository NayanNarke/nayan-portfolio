import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ContactSignal3DProps {
  activityPulse: number; // Increments on typing / scope toggle / submit
}

const VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    float wave = sin(position.x * 4.0 + uTime * 1.8) * cos(position.y * 4.0 - uTime * 1.4);
    vWave = wave;
    vec3 displaced = position + normal * (wave * (0.045 + uPulse * 0.11));
    vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mv.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uPulse;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    vec3 L = normalize(vec3(0.7, 0.9, 0.8));
    float diff = max(dot(N, L), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

    vec3 darkInk = vec3(0.08, 0.08, 0.075);
    vec3 warmStone = vec3(0.32, 0.30, 0.27);
    vec3 saffron = vec3(0.851, 0.365, 0.141);
    vec3 gold = vec3(0.91, 0.64, 0.24);

    vec3 col = mix(darkInk, warmStone, diff * 0.75 + 0.15);
    col = mix(col, saffron, fresnel * (0.85 + uPulse * 0.6));
    col += gold * smoothstep(0.35, 0.9, vWave) * (0.25 + uPulse * 0.55);

    gl_FragColor = vec4(col, 0.92);
  }
`;

export function ContactSignal3D({ activityPulse }: ContactSignal3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pulseEnergyRef = useRef(0);

  useEffect(() => {
    if (activityPulse > 0) {
      pulseEnergyRef.current = Math.min(1.4, pulseEnergyRef.current + 0.55);
    }
  }, [activityPulse]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let w = container.clientWidth || 420;
    let h = container.clientHeight || 420;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / Math.max(1, h), 0.1, 30);
    camera.position.set(0, 0, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    // Sculpted Möbius-style TorusKnot reacting to typing & cursor
    const knotGeo = new THREE.TorusKnotGeometry(1.12, 0.28, 160, 28, 2, 3);
    const knotUniforms = {
      uTime: { value: 0 },
      uPulse: { value: 0 },
    };
    const knotMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: knotUniforms,
      transparent: true,
    });
    const knotMesh = new THREE.Mesh(knotGeo, knotMat);
    group.add(knotMesh);

    // Architectural drafting wireframe ring around knot
    const ringGeo = new THREE.TorusGeometry(1.95, 0.008, 8, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#D95D24',
      transparent: true,
      opacity: 0.45,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.35;
    group.add(ringMesh);

    let ptrX = 0;
    let ptrY = 0;
    const onMove = (e: PointerEvent) => {
      const r = container.getBoundingClientRect();
      ptrX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      ptrY = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const ro = new ResizeObserver(() => {
      w = container.clientWidth || 420;
      h = container.clientHeight || 420;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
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
    let smoothRx = 0;
    let smoothRy = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - prev) / 1000, 0.04);
      prev = now;
      if (!isVisible) return;

      elapsed += dt;
      pulseEnergyRef.current *= Math.exp(-3.4 * dt);

      knotUniforms.uTime.value = elapsed;
      knotUniforms.uPulse.value = pulseEnergyRef.current;

      const ease = 1 - Math.exp(-6 * dt);
      smoothRx += (ptrY * 0.35 - smoothRx) * ease;
      smoothRy += (ptrX * 0.45 - smoothRy) * ease;

      group.rotation.y = elapsed * (0.22 + pulseEnergyRef.current * 0.4) + smoothRy;
      group.rotation.x = Math.sin(elapsed * 0.3) * 0.15 + smoothRx;
      ringMesh.rotation.z = -elapsed * 0.35;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      knotGeo.dispose();
      knotMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-cursor="SIGNAL"
      className="relative w-full h-[280px] sm:h-[360px] lg:h-[440px]"
      aria-label="Reactive 3D Signal Sculpture"
    />
  );
}
