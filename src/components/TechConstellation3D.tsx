import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import { TECH_DOMAINS } from '../data/portfolio';

interface TechConstellation3DProps {
  activeDomain: string;
  hoveredTool: string | null;
  onHoverTool: (tool: string | null, domainId: string | null) => void;
  onSelectDomain: (domainId: string) => void;
}

const DOMAIN_COLORS: Record<string, string> = {
  frontend: '#D95D24',
  backend: '#2E9E6B',
  database: '#3B7AD9',
  ai: '#E5A03D',
  creative: '#C84B61',
  infra: '#EAE8E3',
};

function createLabelTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, c.width, c.height);

  // Subtle glowing dot under text
  const grad = ctx.createRadialGradient(256, 98, 0, 256, 98, 22);
  grad.addColorStop(0, colorHex);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(256, 98, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.arc(256, 98, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '600 34px "Satoshi", "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#EAE8E3';
  ctx.fillText(label, 256, 52);

  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function TechConstellation3D({
  activeDomain,
  hoveredTool,
  onHoverTool,
  onSelectDomain,
}: TechConstellation3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeDomainRef = useRef(activeDomain);
  const externalHoverRef = useRef(hoveredTool);

  useEffect(() => {
    activeDomainRef.current = activeDomain;
  }, [activeDomain]);

  useEffect(() => {
    externalHoverRef.current = hoveredTool;
  }, [hoveredTool]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let w = container.clientWidth || 800;
    let h = container.clientHeight || 560;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, w / Math.max(1, h), 0.1, 60);
    camera.position.set(0, 0, w < 768 ? 10.6 : 8.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Flatten all tools from the 6 domains
    const flatItems = TECH_DOMAINS.flatMap((dom) =>
      dom.items.map((label) => ({
        label,
        domainId: dom.id,
        color: DOMAIN_COLORS[dom.id] ?? '#D95D24',
      }))
    );

    const total = flatItems.length;
    const RADIUS = 3.25;

    interface NodeRuntime {
      label: string;
      domainId: string;
      color: THREE.Color;
      sprite: THREE.Sprite;
      sphere: THREE.Mesh;
      anchor: THREE.Vector3;
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      tex: THREE.CanvasTexture;
      mat: THREE.SpriteMaterial;
      sphereMat: THREE.MeshBasicMaterial;
    }

    const sphereGeo = new THREE.SphereGeometry(0.06, 12, 12);
    const nodes: NodeRuntime[] = [];
    const hitTargets: THREE.Object3D[] = [];

    flatItems.forEach((item, i) => {
      const phi = Math.acos(-1 + (2 * (i + 0.5)) / total);
      const theta = Math.sqrt(total * Math.PI) * phi;

      const x = RADIUS * Math.cos(theta) * Math.sin(phi);
      const y = RADIUS * Math.sin(theta) * Math.sin(phi);
      const z = RADIUS * Math.cos(phi);

      const tex = createLabelTexture(item.label, item.color);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x, y, z);
      sprite.scale.set(1.55, 0.39, 1);
      sprite.userData = { nodeIndex: i };

      const sphereMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(item.color),
        transparent: true,
        opacity: 0.85,
      });
      const sphere = new THREE.Mesh(sphereGeo, sphereMat);
      sphere.position.set(x, y - 0.14, z);
      sphere.userData = { nodeIndex: i };

      rootGroup.add(sprite);
      rootGroup.add(sphere);
      hitTargets.push(sprite);

      nodes.push({
        label: item.label,
        domainId: item.domainId,
        color: new THREE.Color(item.color),
        sprite,
        sphere,
        anchor: new THREE.Vector3(x, y, z),
        pos: new THREE.Vector3(x, y, z),
        vel: new THREE.Vector3(),
        tex,
        mat,
        sphereMat,
      });
    });

    // Build Dynamic Constellation Edges (connect tools within same domain + close spatial neighbors)
    const edges: { a: number; b: number; sameDomain: boolean }[] = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const sameDomain = nodes[i].domainId === nodes[j].domainId;
        const dist = nodes[i].anchor.distanceTo(nodes[j].anchor);
        if ((sameDomain && dist < 4.5) || dist < 1.95) {
          edges.push({ a: i, b: j, sameDomain });
        }
      }
    }

    const linePositions = new Float32Array(edges.length * 6);
    const lineColors = new Float32Array(edges.length * 6);
    const lineGeo = new THREE.BufferGeometry();
    const linePosAttr = new THREE.BufferAttribute(linePositions, 3);
    const lineColAttr = new THREE.BufferAttribute(lineColors, 3);
    linePosAttr.setUsage(THREE.DynamicDrawUsage);
    lineColAttr.setUsage(THREE.DynamicDrawUsage);
    lineGeo.setAttribute('position', linePosAttr);
    lineGeo.setAttribute('color', lineColAttr);

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lineSegments = new THREE.LineSegments(lineGeo, lineMat);
    rootGroup.add(lineSegments);

    // Subtle ambient wireframe reference sphere inside constellation
    const cageGeo = new THREE.IcosahedronGeometry(RADIUS * 0.62, 1);
    const cageMat = new THREE.MeshBasicMaterial({
      color: '#D95D24',
      wireframe: true,
      transparent: true,
      opacity: 0.08,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    rootGroup.add(cageMesh);

    // Raycaster & Drag / Orbit Physics
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2(-99, -99);
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hitPoint = new THREE.Vector3();

    let isDraggingOrbit = false;
    let draggedNodeIdx = -1;
    let hoveredIdx = -1;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let rotVelX = 0.0;
    let rotVelY = 0.22;
    let pointerDownTime = 0;
    let pointerMoved = false;

    const updateNDC = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNDC.y = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNDC(e);

      if (draggedNodeIdx !== -1) {
        pointerMoved = true;
        raycaster.setFromCamera(pointerNDC, camera);
        if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
          rootGroup.worldToLocal(hitPoint);
          nodes[draggedNodeIdx].pos.copy(hitPoint);
          nodes[draggedNodeIdx].vel.set(0, 0, 0);
        }
        return;
      }

      if (isDraggingOrbit) {
        const dx = e.clientX - lastPtrX;
        const dy = e.clientY - lastPtrY;
        if (Math.hypot(dx, dy) > 3) pointerMoved = true;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        rotVelY = dx * 0.045;
        rotVelX = dy * 0.045;
        rootGroup.rotation.y += dx * 0.0055;
        rootGroup.rotation.x += dy * 0.0045;
        return;
      }

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(hitTargets);
      if (hits.length > 0) {
        const nextHover = hits[0].object.userData.nodeIndex as number;
        if (nextHover !== hoveredIdx) {
          hoveredIdx = nextHover;
          soundEngine.playHover();
          onHoverTool(nodes[hoveredIdx].label, nodes[hoveredIdx].domainId);
        }
      } else if (hoveredIdx !== -1) {
        hoveredIdx = -1;
        onHoverTool(null, null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      updateNDC(e);
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      pointerDownTime = performance.now();
      pointerMoved = false;

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(hitTargets);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.nodeIndex as number;
        draggedNodeIdx = idx;
        const worldPos = new THREE.Vector3();
        nodes[idx].sprite.getWorldPosition(worldPos);
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), worldPos);
        soundEngine.playThreadPluck(0.9, false);
      } else {
        isDraggingOrbit = true;
      }
    };

    const onPointerUp = () => {
      if (draggedNodeIdx !== -1 && !pointerMoved && performance.now() - pointerDownTime < 260) {
        const dom = nodes[draggedNodeIdx].domainId;
        soundEngine.playMorph(TECH_DOMAINS.findIndex((d) => d.id === dom));
        onSelectDomain(dom);
      }
      draggedNodeIdx = -1;
      isDraggingOrbit = false;
    };

    const onPointerLeave = () => {
      draggedNodeIdx = -1;
      isDraggingOrbit = false;
      if (hoveredIdx !== -1) {
        hoveredIdx = -1;
        onHoverTool(null, null);
      }
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave);

    const ro = new ResizeObserver(() => {
      w = container.clientWidth || 800;
      h = container.clientHeight || 560;
      camera.aspect = w / Math.max(1, h);
      camera.position.z = w < 768 ? 10.6 : 8.8;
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

    const tmpDiff = new THREE.Vector3();
    const tmpWorld = new THREE.Vector3();
    let rafId = 0;
    let prev = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prev) / 1000, 0.04);
      prev = now;
      if (!isVisible) return;

      elapsed += dt;

      if (!isDraggingOrbit && draggedNodeIdx === -1) {
        rotVelX *= Math.exp(-3.5 * dt);
        rotVelY += (0.18 - rotVelY) * (1 - Math.exp(-2.2 * dt));
        rootGroup.rotation.y += rotVelY * dt;
        rootGroup.rotation.x += rotVelX * dt;
      }

      cageMesh.rotation.y = -elapsed * 0.14;
      cageMesh.rotation.x = Math.sin(elapsed * 0.3) * 0.2;

      const curDomain = activeDomainRef.current;
      const extHover = externalHoverRef.current;
      const effectiveHoverIdx =
        hoveredIdx !== -1
          ? hoveredIdx
          : extHover
            ? nodes.findIndex((n) => n.label === extHover)
            : -1;

      const damping = Math.exp(-5.5 * dt);
      const ease = 1 - Math.exp(-8 * dt);

      // Update node spring physics & domain focus
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const isDomMatch = curDomain === 'all' || n.domainId === curDomain;
        const isHot = i === effectiveHoverIdx;

        if (i !== draggedNodeIdx) {
          // Gentle organic breathing around Fibonacci sphere anchor
          const breath = Math.sin(elapsed * 1.3 + i * 0.5) * 0.08;
          const targetScale = isDomMatch ? 1.0 : 1.18;
          tmpDiff.copy(n.anchor).multiplyScalar(targetScale + breath * 0.04).sub(n.pos);
          n.vel.addScaledVector(tmpDiff, 14 * dt);

          // Repulsion when another node is dragged nearby
          if (draggedNodeIdx !== -1) {
            const dNode = nodes[draggedNodeIdx];
            tmpDiff.subVectors(n.pos, dNode.pos);
            const dist = tmpDiff.length();
            if (dist < 1.8 && dist > 0.01) {
              n.vel.addScaledVector(tmpDiff.normalize(), (1.8 - dist) * 8 * dt);
            }
          }

          n.vel.multiplyScalar(damping);
          n.pos.addScaledVector(n.vel, dt);
        }

        n.sprite.position.copy(n.pos);
        n.sphere.position.set(n.pos.x, n.pos.y - 0.14, n.pos.z);

        // Depth-aware opacity & scale
        n.sprite.getWorldPosition(tmpWorld);
        const depthNorm = THREE.MathUtils.clamp((tmpWorld.z + RADIUS) / (RADIUS * 2), 0.15, 1.0);
        const baseOp = isDomMatch ? 0.32 + depthNorm * 0.68 : 0.12;
        const targetOp = isHot ? 1.0 : baseOp;
        n.mat.opacity += (targetOp - n.mat.opacity) * ease;
        n.sphereMat.opacity = n.mat.opacity;

        const targetS = isHot ? 2.05 : isDomMatch ? 1.35 + depthNorm * 0.4 : 1.05;
        const sX = n.sprite.scale.x + (targetS - n.sprite.scale.x) * ease;
        n.sprite.scale.set(sX, sX * 0.25, 1);
      }

      // Update constellation line segments
      for (let e = 0; e < edges.length; e++) {
        const edge = edges[e];
        const na = nodes[edge.a];
        const nb = nodes[edge.b];
        const idx6 = e * 6;

        linePositions[idx6] = na.pos.x;
        linePositions[idx6 + 1] = na.pos.y - 0.14;
        linePositions[idx6 + 2] = na.pos.z;
        linePositions[idx6 + 3] = nb.pos.x;
        linePositions[idx6 + 4] = nb.pos.y - 0.14;
        linePositions[idx6 + 5] = nb.pos.z;

        const touchesHot =
          effectiveHoverIdx !== -1 &&
          (edge.a === effectiveHoverIdx || edge.b === effectiveHoverIdx);
        const domainActive =
          curDomain === 'all'
            ? edge.sameDomain
            : na.domainId === curDomain && nb.domainId === curDomain;

        const intensity = touchesHot ? 1.0 : domainActive ? 0.42 : 0.06;
        const c = touchesHot ? na.color : edge.sameDomain ? na.color : nb.color;

        lineColors[idx6] = c.r * intensity;
        lineColors[idx6 + 1] = c.g * intensity;
        lineColors[idx6 + 2] = c.b * intensity;
        lineColors[idx6 + 3] = c.r * intensity;
        lineColors[idx6 + 4] = c.g * intensity;
        lineColors[idx6 + 5] = c.b * intensity;
      }
      linePosAttr.needsUpdate = true;
      lineColAttr.needsUpdate = true;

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
      sphereGeo.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      nodes.forEach((n) => {
        n.tex.dispose();
        n.mat.dispose();
        n.sphereMat.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onHoverTool, onSelectDomain]);

  return (
    <div
      ref={containerRef}
      data-cursor="DRAG / GRAB"
      className="relative w-full h-[430px] sm:h-[520px] lg:h-[600px] select-none touch-pan-y"
      aria-label="Interactive 3D Tech Constellation"
    />
  );
}
