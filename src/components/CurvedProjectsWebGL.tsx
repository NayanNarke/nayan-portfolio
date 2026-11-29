import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { PROJECTS } from '../data/portfolio';

interface CurvedProjectsWebGLProps {
  targetIndexFloatRef: React.MutableRefObject<number>;
  onSelectCard: (index: number) => void;
  onOpenActiveStory: (index: number) => void;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uVelocity;
  uniform float uHover;
  uniform float uFocus;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Velocity-driven concave/convex bending (Aristide Benoist signature)
    float arch = sin(uv.x * 3.14159265);
    pos.z += arch * uVelocity * 0.65;
    pos.x += (uv.y - 0.5) * uVelocity * 0.22;

    // Gentle living wave on focused card hover
    pos.z += sin(uv.x * 5.0 + uTime * 2.5) * 0.03 * uHover * uFocus;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uVelocity;
  uniform float uHover;
  uniform float uFocus;
  uniform vec2 uMouse;

  varying vec2 vUv;

  float roundedBoxSDF(vec2 centerPos, vec2 size, float radius) {
    return length(max(abs(centerPos) - size + radius, 0.0)) - radius;
  }

  void main() {
    // Crisp rounded corners inside WebGL shader
    vec2 centered = vUv - 0.5;
    float d = roundedBoxSDF(centered, vec2(0.5), 0.03);
    float mask = 1.0 - smoothstep(0.0, 0.008, d);
    if (mask < 0.01) discard;

    // Subtle RGB chromatic split driven by scroll/drag velocity + cursor hover
    float distMouse = distance(vUv, uMouse);
    float shift = abs(uVelocity) * 0.014 + uHover * uFocus * 0.004 * (1.0 - distMouse * 0.5);

    vec2 rUv = clamp(vUv + vec2(shift, 0.0), 0.002, 0.998);
    vec2 gUv = clamp(vUv, 0.002, 0.998);
    vec2 bUv = clamp(vUv - vec2(shift, 0.0), 0.002, 0.998);

    float r = texture2D(uTexture, rUv).r;
    float g = texture2D(uTexture, gUv).g;
    float b = texture2D(uTexture, bUv).b;
    vec3 col = vec3(r, g, b);

    // Subtle dimming & desaturation for background side cards
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(lum) * 0.65, col, 0.35 + uFocus * 0.65);

    // Subtle vignette
    float vig = 1.0 - smoothstep(0.35, 0.78, length(centered));
    col *= 0.85 + 0.15 * vig;

    gl_FragColor = vec4(col, mask * (0.45 + 0.55 * uFocus));
  }
`;

export function CurvedProjectsWebGL({
  targetIndexFloatRef,
  onSelectCard,
  onOpenActiveStory,
}: CurvedProjectsWebGLProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let w = container.clientWidth || window.innerWidth;
    let h = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 40);
    camera.position.set(0, 0.15, w < 768 ? 6.8 : 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const loader = new THREE.TextureLoader();
    const geometry = new THREE.PlaneGeometry(3.2, 2.0, 28, 20);

    interface CardRuntime {
      mesh: THREE.Mesh;
      material: THREE.ShaderMaterial;
      texture: THREE.Texture;
      index: number;
    }

    const cards: CardRuntime[] = PROJECTS.map((proj, index) => {
      const texture = loader.load(proj.image);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;

      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        uniforms: {
          uTexture: { value: texture },
          uVelocity: { value: 0 },
          uHover: { value: 0 },
          uFocus: { value: index === 0 ? 1 : 0 },
          uTime: { value: 0 },
          uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        },
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.projectIndex = index;
      scene.add(mesh);

      return { mesh, material, texture, index };
    });

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let hoveredIndex = -1;
    let smoothIndexFloat = targetIndexFloatRef.current;
    let prevIndexFloat = smoothIndexFloat;

    // Drag / click state
    let isDragging = false;
    let dragStartX = 0;
    let dragMoved = false;
    let dragOffset = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      pointerNDC.set(nx, ny);

      if (isDragging) {
        const dx = e.clientX - dragStartX;
        if (Math.abs(dx) > 6) dragMoved = true;
        dragOffset = -dx * 0.0045;
      }

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(cards.map((c) => c.mesh));
      if (hits.length > 0) {
        const hit = hits[0];
        hoveredIndex = hit.object.userData.projectIndex as number;
        if (hit.uv) {
          cards[hoveredIndex].material.uniforms.uMouse.value.copy(hit.uv);
        }
      } else {
        hoveredIndex = -1;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragOffset = 0;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;

      if (dragMoved) {
        const snapped = Math.min(
          PROJECTS.length - 1,
          Math.max(0, Math.round(smoothIndexFloat + dragOffset * 1.6))
        );
        dragOffset = 0;
        onSelectCard(snapped);
        return;
      }

      // Click hit-test
      const rect = container.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNDC.y = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(cards.map((c) => c.mesh));
      if (hits.length > 0) {
        const clickedIdx = hits[0].object.userData.projectIndex as number;
        const currentCentered = Math.round(smoothIndexFloat);
        if (clickedIdx === currentCentered) {
          onOpenActiveStory(clickedIdx);
        } else {
          onSelectCard(clickedIdx);
        }
      }
    };

    const onPointerLeave = () => {
      hoveredIndex = -1;
      isDragging = false;
      dragOffset = 0;
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave);

    const ro = new ResizeObserver(() => {
      w = container.clientWidth || window.innerWidth;
      h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.position.z = w < 768 ? 6.8 : 5.2;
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
    let prevNow = performance.now();
    let elapsed = 0;
    let smoothVelocity = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevNow) / 1000, 0.04);
      prevNow = now;
      if (!isVisible) return;

      elapsed += dt;
      const ease = 1 - Math.exp(-9 * dt);

      const target = targetIndexFloatRef.current + dragOffset;
      smoothIndexFloat += (target - smoothIndexFloat) * ease;

      const rawVel = (smoothIndexFloat - prevIndexFloat) / Math.max(0.001, dt);
      prevIndexFloat = smoothIndexFloat;
      const clampedVel = Math.max(-2.5, Math.min(2.5, rawVel * 0.25));
      smoothVelocity += (clampedVel - smoothVelocity) * ease;

      const spacingX = w < 768 ? 3.25 : 3.75;

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const diff = i - smoothIndexFloat;
        const absDiff = Math.abs(diff);

        // Sweeping 3D curved arc positioning
        const x = diff * spacingX;
        const z = -Math.pow(absDiff, 1.45) * 0.95;
        const rotY = -diff * 0.26;
        const scale = Math.max(0.72, 1.0 - absDiff * 0.12);

        card.mesh.position.set(x, 0.14, z);
        card.mesh.rotation.y = rotY;
        card.mesh.scale.set(scale, scale, 1);

        // Subtle pointer tilt on focused card
        const focus = Math.max(0, 1 - absDiff * 0.85);
        if (focus > 0.25) {
          card.mesh.rotation.x = -pointerNDC.y * 0.06 * focus;
          card.mesh.rotation.y += pointerNDC.x * 0.08 * focus;
        } else {
          card.mesh.rotation.x = 0;
        }

        const isCardHovered = hoveredIndex === i ? 1 : 0;
        card.material.uniforms.uTime.value = elapsed;
        card.material.uniforms.uVelocity.value = smoothVelocity;
        card.material.uniforms.uFocus.value = focus;
        card.material.uniforms.uHover.value +=
          (isCardHovered - card.material.uniforms.uHover.value) * ease;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointerleave', onPointerLeave);
      geometry.dispose();
      cards.forEach((c) => {
        c.material.dispose();
        c.texture.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [targetIndexFloatRef, onSelectCard, onOpenActiveStory]);

  return (
    <div
      ref={containerRef}
      data-cursor="DRAG / VIEW"
      className="relative w-full h-[46vh] sm:h-[52vh] lg:h-[56vh] select-none touch-pan-y"
      aria-label="Curved 3D WebGL Selected Projects Gallery"
    />
  );
}
