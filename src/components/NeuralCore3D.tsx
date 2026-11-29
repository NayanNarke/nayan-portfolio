import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface NeuralCore3DProps {
  accentColor: string;
  frequency: number;
  amplitude: number;
  scrollSpin?: number;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uFreq;
  uniform float uAmp;
  uniform vec2 uMouse;

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vElevation;

  // Compact 3D harmonic noise for organic topographic sculpting
  float gyroid(vec3 p) {
    return dot(sin(p), cos(p.yzx));
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * gyroid(p);
      p = p * 1.92 + vec3(1.7, -2.3, 0.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 p = position * uFreq + vec3(uTime * 0.22, -uTime * 0.16, uTime * 0.12);
    p.xy += uMouse * 0.35;

    float n = fbm(p);
    vElevation = n;

    vec3 displaced = position + normal * (n * uAmp);
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vElevation;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPos);

    // Topographic contour bands echoing sculpted head layers
    float contourCoord = vElevation * 13.0 + uTime * 0.15;
    float contourLine = abs(fract(contourCoord) - 0.5) / fwidth(contourCoord);
    float band = 1.0 - smoothstep(0.0, 1.45, contourLine);

    // Studio key light + rim Fresnel
    vec3 lightDir = normalize(vec3(0.6, 0.9, 0.7));
    float diff = max(dot(normal, lightDir), 0.0);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.6);

    vec3 baseBone = vec3(0.86, 0.85, 0.82);
    vec3 deepShadow = vec3(0.09, 0.09, 0.09);

    vec3 surface = mix(deepShadow, baseBone, diff * 0.78 + 0.18);
    // Crisp carved contour grooves
    surface = mix(surface, vec3(0.14, 0.13, 0.12), band * 0.58);
    // Molten synaptic rim & highlight accents
    surface += uAccent * (fresnel * 1.15 + band * smoothstep(0.25, 0.9, vElevation) * 0.55);

    gl_FragColor = vec4(surface, 1.0);
  }
`;

export function NeuralCore3D({
  accentColor,
  frequency,
  amplitude,
}: NeuralCore3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetParamsRef = useRef({
    color: new THREE.Color(accentColor),
    freq: frequency,
    amp: amplitude,
  });

  useEffect(() => {
    targetParamsRef.current.color.set(accentColor);
    targetParamsRef.current.freq = frequency;
    targetParamsRef.current.amp = amplitude;
  }, [accentColor, frequency, amplitude]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 0, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Core Topographic Shader Sculpture
    const coreGeo = new THREE.IcosahedronGeometry(1.12, 48);
    const coreUniforms = {
      uTime: { value: 0 },
      uFreq: { value: targetParamsRef.current.freq },
      uAmp: { value: targetParamsRef.current.amp },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uAccent: { value: targetParamsRef.current.color.clone() },
    };
    const coreMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: coreUniforms,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    // 2. Radiating Neural Fiber Cables & Glowing Synaptic Tips
    const cableGroup = new THREE.Group();
    rootGroup.add(cableGroup);

    const cableMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#EAE8E3'),
      roughness: 0.35,
      metalness: 0.1,
    });

    const tipMat = new THREE.MeshBasicMaterial({
      color: targetParamsRef.current.color.clone(),
    });

    const disposables: { dispose: () => void }[] = [
      coreGeo,
      coreMat,
      cableMat,
      tipMat,
    ];

    const tipGeo = new THREE.SphereGeometry(0.036, 12, 12);
    disposables.push(tipGeo);

    const CABLE_COUNT = 26;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < CABLE_COUNT; i++) {
      const y = 1 - (i / (CABLE_COUNT - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const dir = new THREE.Vector3(
        Math.cos(theta) * radiusAtY,
        y,
        Math.sin(theta) * radiusAtY
      ).normalize();

      const ortho = new THREE.Vector3(-dir.z, dir.x * 0.5, dir.y).normalize();
      const len = 1.85 + (i % 5) * 0.16;

      const p0 = dir.clone().multiplyScalar(0.85);
      const p1 = dir
        .clone()
        .multiplyScalar(1.35)
        .addScaledVector(ortho, 0.22 * ((i % 2) * 2 - 1));
      const p2 = dir
        .clone()
        .multiplyScalar(len * 0.85)
        .addScaledVector(ortho, -0.18 * ((i % 3) - 1));
      const p3 = dir.clone().multiplyScalar(len);

      const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.015, 7, false);
      disposables.push(tubeGeo);

      const tube = new THREE.Mesh(tubeGeo, cableMat);
      cableGroup.add(tube);

      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.copy(p3);
      cableGroup.add(tip);
    }

    // 3. Orbiting Spatial Particle Dust
    const PARTICLE_COUNT = 130;
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const r = 1.7 + Math.random() * 1.45;
      const phi = Math.acos(2 * Math.random() - 1);
      const lam = Math.random() * Math.PI * 2;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(lam);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(lam);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.032,
      color: targetParamsRef.current.color.clone(),
      transparent: true,
      opacity: 0.8,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    rootGroup.add(particles);
    disposables.push(particleGeo, particleMat);

    // 4. Studio Lighting for Cables
    const ambient = new THREE.AmbientLight('#ffffff', 0.75);
    const keyLight = new THREE.DirectionalLight('#fff5e6', 1.6);
    keyLight.position.set(4, 5, 4);
    const rimLight = new THREE.DirectionalLight('#D95D24', 0.9);
    rimLight.position.set(-4, -3, -2);
    scene.add(ambient, keyLight, rimLight);

    // Interactive Drag + Cursor Tilt
    let targetRotX = 0.15;
    let targetRotY = -0.25;
    let currentRotX = 0.15;
    let currentRotY = -0.25;
    let isDragging = false;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let mouseNX = 0;
    let mouseNY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      mouseNX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      mouseNY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);

      if (isDragging) {
        const dx = e.clientX - lastPtrX;
        const dy = e.clientY - lastPtrY;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        targetRotY += dx * 0.008;
        targetRotX += dy * 0.008;
      }
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 500;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Pause WebGL render when scrolled offscreen -> 0% idle GPU usage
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

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      if (!isVisible) return;

      elapsed += dt;
      const ease = 1 - Math.exp(-6 * dt);

      // Smoothly morph shader uniforms to active Identity Pillar
      coreUniforms.uTime.value = elapsed;
      coreUniforms.uFreq.value +=
        (targetParamsRef.current.freq - coreUniforms.uFreq.value) * ease;
      coreUniforms.uAmp.value +=
        (targetParamsRef.current.amp - coreUniforms.uAmp.value) * ease;
      coreUniforms.uAccent.value.lerp(targetParamsRef.current.color, ease);
      coreUniforms.uMouse.value.lerp(new THREE.Vector2(mouseNX, mouseNY), ease);

      tipMat.color.lerp(targetParamsRef.current.color, ease);
      particleMat.color.lerp(targetParamsRef.current.color, ease);

      if (!isDragging) {
        targetRotY += dt * 0.22;
      }

      const pointerOffsetX = mouseNY * 0.22;
      const pointerOffsetY = mouseNX * 0.28;

      currentRotX += (targetRotX + pointerOffsetX - currentRotX) * ease;
      currentRotY += (targetRotY + pointerOffsetY - currentRotY) * ease;

      rootGroup.rotation.x = currentRotX;
      rootGroup.rotation.y = currentRotY;
      particles.rotation.y = -elapsed * 0.14;
      particles.rotation.z = elapsed * 0.06;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-cursor="DRAG 3D"
      className="relative w-full h-[380px] sm:h-[460px] lg:h-[580px] select-none touch-pan-y"
      aria-label="Interactive 3D Topographic Neural Sculpture"
    />
  );
}
