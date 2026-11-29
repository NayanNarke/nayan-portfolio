import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import { subscribeScroll } from '../hooks/useLenisScroll';

const THREAD_COUNT = 16;
const LENGTH_SEGMENTS = 52;
const RADIAL_SEGMENTS = 10;

const TUBE_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  varying float vProgress;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vProgress = aProgress;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const TUBE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uPulse;
  uniform float uPulseActive;
  uniform float uHover;
  uniform float uOnLight;

  varying float vProgress;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);

    vec3 keyDir = normalize(vec3(-0.55, 0.78, 0.85));
    vec3 fillDir = normalize(vec3(0.72, -0.45, 0.4));
    vec3 halfVec = normalize(keyDir + V);

    float diffKey = max(dot(N, keyDir), 0.0);
    float diffFill = max(dot(N, fillDir), 0.0);
    float spec = pow(max(dot(N, halfVec), 0.0), 38.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    float tailFade = smoothstep(0.0, 0.14, vProgress);

    // Sculpted Porcelain-Bone Body
    vec3 boneHighlight = vec3(0.97, 0.96, 0.94);
    vec3 boneShadow = mix(vec3(0.22, 0.21, 0.20), vec3(0.42, 0.40, 0.37), uOnLight);
    vec3 bodyCol = mix(boneShadow, boneHighlight, diffKey * 0.78 + diffFill * 0.22 + 0.13);
    bodyCol += vec3(1.0, 0.99, 0.96) * spec * 0.36;
    bodyCol += vec3(0.95, 0.86, 0.72) * fresnel * 0.28;

    // Warm golden subsurface bounce near tip
    float bounceMask = smoothstep(0.74, 0.90, vProgress);
    bodyCol = mix(bodyCol, bodyCol + vec3(0.34, 0.19, 0.04), bounceMask * 0.65);

    // Metallic Brushed Gold Ferrule Collar
    float collarMask = smoothstep(0.882, 0.896, vProgress) * (1.0 - smoothstep(0.940, 0.952, vProgress));
    vec3 goldDark = vec3(0.46, 0.27, 0.05);
    vec3 goldBright = vec3(0.98, 0.78, 0.34);
    float goldSpec = pow(max(dot(N, halfVec), 0.0), 18.0);
    vec3 collarCol = mix(goldDark, goldBright, diffKey * 0.8 + 0.2) + vec3(1.0, 0.92, 0.65) * goldSpec * 0.68;

    // Incandescent White-Gold Filament Tip
    float tipMask = smoothstep(0.944, 0.964, vProgress);
    vec3 tipCol = vec3(1.0, 0.96, 0.84) * (1.38 + uHover * 0.45);

    vec3 finalCol = mix(bodyCol, collarCol, collarMask);
    finalCol = mix(finalCol, tipCol, tipMask);

    if (uPulseActive > 0.5) {
      float wave = exp(-pow((vProgress - uPulse) * 14.0, 2.0));
      finalCol += vec3(1.0, 0.72, 0.24) * wave * 1.45;
    }

    finalCol += vec3(0.95, 0.62, 0.18) * uHover * 0.24 * smoothstep(0.4, 1.0, vProgress);

    gl_FragColor = vec4(finalCol, tailFade);
  }
`;

function smoothBell(x: number, start: number, peakStart: number, peakEnd: number, end: number): number {
  if (x <= start || x >= end) return 0;
  if (x < peakStart) {
    const t = (x - start) / Math.max(0.0001, peakStart - start);
    return t * t * (3 - 2 * t);
  }
  if (x > peakEnd) {
    const t = 1 - (x - peakEnd) / Math.max(0.0001, end - peakEnd);
    return t * t * (3 - 2 * t);
  }
  return 1;
}

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 253, 240, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 224, 132, 0.88)');
  grad.addColorStop(0.45, 'rgba(235, 146, 42, 0.36)');
  grad.addColorStop(1, 'rgba(217, 93, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

interface ThreadRuntime {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  tipSprite: THREE.Sprite;
  posAttr: THREE.BufferAttribute;
  normAttr: THREE.BufferAttribute;
  baseRadius: number;
  radialOffset: number;
  braidAngle: number;
  braidFreq: number;
  leadOffset: number;
  spanLength: number;
  scatterVec: THREE.Vector3;
  cascadeLag: number;
  hoverHeat: number;
  pulseActive: boolean;
  pulseProgress: number;
  ox: Float32Array;
  oy: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  tipWorld: THREE.Vector3;
  spineWorld: THREE.Vector3[];
}

interface SparkParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

function buildMasterPath(): THREE.CatmullRomCurve3 {
  const waypoints = [
    new THREE.Vector3(-0.88, 0.0, 0.25),   // Emerge top-left margin
    new THREE.Vector3(0.88, 0.14, 0.40),   // Sweep across to right margin
    new THREE.Vector3(0.92, 0.28, -0.25),  // Glide along right edge
    new THREE.Vector3(-0.88, 0.44, 0.50),  // Cross into Services along outer perimeter
    new THREE.Vector3(-0.92, 0.58, -0.20), // Keep Selected Work center typography clear
    new THREE.Vector3(0.90, 0.70, 0.45),   // Sweep right flank cleanly
    new THREE.Vector3(0.88, 0.82, -0.20),  // Curve around Arsenal & Process
    new THREE.Vector3(-0.84, 0.92, 0.35),  // Sweep left across Lab -> Beyond
    new THREE.Vector3(0.0, 1.02, 0.30),    // Lotus burst at Contact Footer
  ];
  return new THREE.CatmullRomCurve3(waypoints, false, 'catmullrom', 0.5);
}

function createReusableTubeGeometry(): {
  geometry: THREE.BufferGeometry;
  posAttr: THREE.BufferAttribute;
  normAttr: THREE.BufferAttribute;
} {
  const ringVerts = RADIAL_SEGMENTS + 1;
  const totalVerts = (LENGTH_SEGMENTS + 1) * ringVerts;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const progressAttr = new Float32Array(totalVerts);
  const indices: number[] = [];

  for (let i = 0; i <= LENGTH_SEGMENTS; i++) {
    const p = i / LENGTH_SEGMENTS;
    for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
      progressAttr[i * ringVerts + j] = p;
    }
  }

  for (let i = 0; i < LENGTH_SEGMENTS; i++) {
    for (let j = 0; j < RADIAL_SEGMENTS; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = (i + 1) * ringVerts + (j + 1);
      const d = i * ringVerts + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  normAttr.setUsage(THREE.DynamicDrawUsage);

  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('normal', normAttr);
  geometry.setAttribute('aProgress', new THREE.BufferAttribute(progressAttr, 1));
  geometry.setIndex(indices);

  return { geometry, posAttr, normAttr };
}

export function LivingThreadsOverlay() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let w = window.innerWidth;
    let h = window.innerHeight;

    const FOV = 42;
    const CAM_Z = 14;
    const frustumH = 2 * Math.tan((FOV * Math.PI) / 360) * CAM_Z;
    let frustumW = frustumH * (w / Math.max(1, h));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, w / Math.max(1, h), 0.1, 100);
    camera.position.set(0, 0, CAM_Z);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const masterCurve = buildMasterPath();
    const glowTex = createGlowTexture();

    // Subtle Architectural Travel Track
    const PATH_SAMPLES = 220;
    const guidePositions = new Float32Array((PATH_SAMPLES + 1) * 3);
    const guideGeo = new THREE.BufferGeometry();
    const guidePosAttr = new THREE.BufferAttribute(guidePositions, 3);
    guidePosAttr.setUsage(THREE.DynamicDrawUsage);
    guideGeo.setAttribute('position', guidePosAttr);

    const guideMat = new THREE.LineDashedMaterial({
      color: new THREE.Color('#D95D24'),
      transparent: true,
      opacity: 0.22,
      dashSize: 0.22,
      gapSize: 0.18,
    });
    const guideLine = new THREE.Line(guideGeo, guideMat);
    scene.add(guideLine);

    const threads: ThreadRuntime[] = [];
    const ringVerts = RADIAL_SEGMENTS + 1;
    const cosTable = new Float32Array(ringVerts);
    const sinTable = new Float32Array(ringVerts);
    for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
      const a = (j / RADIAL_SEGMENTS) * Math.PI * 2;
      cosTable[j] = Math.cos(a);
      sinTable[j] = Math.sin(a);
    }

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let k = 0; k < THREAD_COUNT; k++) {
      const { geometry, posAttr, normAttr } = createReusableTubeGeometry();
      const material = new THREE.ShaderMaterial({
        vertexShader: TUBE_VERTEX_SHADER,
        fragmentShader: TUBE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: true,
        uniforms: {
          uPulse: { value: 0 },
          uPulseActive: { value: 0 },
          uHover: { value: 0 },
          uOnLight: { value: 0 },
        },
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      scene.add(mesh);

      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color('#ffe09e'),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tipSprite = new THREE.Sprite(spriteMat);
      tipSprite.scale.set(0.75, 0.75, 1);
      scene.add(tipSprite);

      // Unique organic 3D scatter direction per thread
      const scatterTheta = goldenAngle * k;
      const scatterPhi = ((k % 5) - 2) * 0.42;
      const scatterVec = new THREE.Vector3(
        Math.cos(scatterTheta) * (1.8 + (k % 3) * 0.85),
        Math.sin(scatterTheta) * (1.35 + (k % 4) * 0.45),
        Math.sin(scatterPhi) * 1.4
      );

      threads.push({
        mesh,
        geometry,
        material,
        tipSprite,
        posAttr,
        normAttr,
        baseRadius: 0.044 + (k % 3) * 0.013,
        radialOffset: 0.12 + (k % 4) * 0.09,
        braidAngle: (k / THREAD_COUNT) * Math.PI * 2,
        braidFreq: 16 + (k % 4) * 4,
        leadOffset: (k - THREAD_COUNT * 0.5) * 0.0085,
        spanLength: 0.125 + (k % 4) * 0.02,
        scatterVec,
        cascadeLag: (k / THREAD_COUNT) * 0.045,
        hoverHeat: 0,
        pulseActive: false,
        pulseProgress: 0,
        ox: new Float32Array(LENGTH_SEGMENTS + 1),
        oy: new Float32Array(LENGTH_SEGMENTS + 1),
        vx: new Float32Array(LENGTH_SEGMENTS + 1),
        vy: new Float32Array(LENGTH_SEGMENTS + 1),
        tipWorld: new THREE.Vector3(),
        spineWorld: Array.from({ length: LENGTH_SEGMENTS + 1 }, () => new THREE.Vector3()),
      });
    }

    // 3D Click Spark Pool
    const MAX_SPARKS = 80;
    const sparks: SparkParticle[] = [];
    const sparkPositions = new Float32Array(MAX_SPARKS * 3);
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPosAttr = new THREE.BufferAttribute(sparkPositions, 3);
    sparkPosAttr.setUsage(THREE.DynamicDrawUsage);
    sparkGeo.setAttribute('position', sparkPosAttr);
    const sparkMat = new THREE.PointsMaterial({
      map: glowTex,
      size: 0.44,
      color: new THREE.Color('#ffd980'),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    scene.add(sparkPoints);

    let scrollY = window.scrollY;
    let smoothScrollY = scrollY;
    let docHeight = Math.max(1, document.documentElement.scrollHeight);
    let heroEndY = window.innerHeight * 4.15;

    const measureDoc = () => {
      docHeight = Math.max(1, document.documentElement.scrollHeight);
      heroEndY = window.innerHeight * 4.15;
    };
    measureDoc();

    const ro = new ResizeObserver(() => {
      w = window.innerWidth;
      h = window.innerHeight;
      frustumW = frustumH * (w / Math.max(1, h));
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      measureDoc();
    });
    ro.observe(document.body);

    const unsubScroll = subscribeScroll((s) => {
      scrollY = s.scrollY;
    });

    let ptrWorldX = 9999;
    let ptrWorldY = 9999;
    let prevPtrWorldX = 9999;
    let ptrSpeed = 0;

    const clientToWorld = (cx: number, cy: number): [number, number] => {
      const nx = (cx / Math.max(1, w)) * 2 - 1;
      const ny = -((cy / Math.max(1, h)) * 2 - 1);
      return [nx * (frustumW * 0.5), ny * (frustumH * 0.5)];
    };

    const onPointerMove = (e: PointerEvent) => {
      const [wx, wy] = clientToWorld(e.clientX, e.clientY);
      if (prevPtrWorldX < 9000) {
        ptrSpeed = Math.min(2.6, Math.hypot(wx - ptrWorldX, wy - ptrWorldY));
      }
      prevPtrWorldX = ptrWorldX;
      ptrWorldX = wx;
      ptrWorldY = wy;
    };

    const onPointerLeave = () => {
      ptrWorldX = 9999;
      ptrWorldY = 9999;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (container.style.opacity === '0') return;
      const [wx, wy] = clientToWorld(e.clientX, e.clientY);

      let hitThread = false;
      for (const th of threads) {
        let minD = Infinity;
        for (let i = 0; i <= LENGTH_SEGMENTS; i++) {
          const sp = th.spineWorld[i];
          const d = Math.hypot(sp.x - wx, sp.y - wy);
          if (d < minD) minD = d;
          if (d < 2.8) {
            const falloff = 1 - d / 2.8;
            const ang = Math.atan2(sp.y - wy, sp.x - wx);
            th.vx[i] += Math.cos(ang) * falloff * 14.5;
            th.vy[i] += Math.sin(ang) * falloff * 14.5;
          }
        }
        if (minD < 1.4) {
          hitThread = true;
          th.pulseActive = true;
          th.pulseProgress = 0;
          th.hoverHeat = 1;
        }
      }

      soundEngine.playThreadPluck(hitThread ? 1.25 : 0.65, false);

      if (!hitThread) {
        const sorted = [...threads].sort(
          (a, b) =>
            Math.hypot(a.tipWorld.x - wx, a.tipWorld.y - wy) -
            Math.hypot(b.tipWorld.x - wx, b.tipWorld.y - wy)
        );
        sorted.slice(0, 5).forEach((t) => {
          t.pulseActive = true;
          t.pulseProgress = 0;
        });
      }

      const count = hitThread ? 18 : 10;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 4.4;
        sparks.push({
          x: wx,
          y: wy,
          z: 0.5,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 0.6,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.42,
        });
      }
      if (sparks.length > MAX_SPARKS) sparks.splice(0, sparks.length - MAX_SPARKS);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    // Pre-allocated temp vectors for zero-GC 120fps render loop
    const tmpPt = new THREE.Vector3();
    const tmpAnchor = new THREE.Vector3();
    const tmpShapePt = new THREE.Vector3();
    const tmpTangent = new THREE.Vector3();
    const tmpNormal = new THREE.Vector3();
    const tmpBinormal = new THREE.Vector3();
    const upVec = new THREE.Vector3(0, 0, 1);

    const pathPointToWorld = (pt: THREE.Vector3, out: THREE.Vector3, currentScroll: number) => {
      const postHeroSpan = Math.max(1, docHeight - heroEndY);
      const docY = heroEndY + pt.y * postHeroSpan;
      const screenYNorm = (docY - (currentScroll + h * 0.5)) / h;
      out.set(pt.x * (frustumW * 0.46), -screenYNorm * frustumH, pt.z);
      return out;
    };

    let rafId = 0;
    let prevNow = performance.now();
    let elapsed = 0;
    let overlayAlpha = 0;
    let smoothTravelP = 0.02;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevNow) / 1000, 0.04);
      prevNow = now;
      elapsed += dt;
      ptrSpeed *= 0.9;

      // Silky scroll damping
      smoothScrollY += (scrollY - smoothScrollY) * (1 - Math.exp(-11 * dt));

      const heroP = smoothScrollY / Math.max(1, heroEndY);
      const targetAlpha = heroP < 0.72 ? 0 : Math.min(1, (heroP - 0.72) / 0.24);
      overlayAlpha += (targetAlpha - overlayAlpha) * (1 - Math.exp(-8 * dt));
      container.style.opacity = overlayAlpha.toFixed(3);

      if (overlayAlpha < 0.01) return;

      const servicesEl = document.getElementById('services');
      const workEl = document.getElementById('work');
      const labEl = document.getElementById('lab');
      const beyondEl = document.getElementById('beyond');
      let onLight = 0;
      if (servicesEl && workEl) {
        const sR = servicesEl.getBoundingClientRect();
        const wR = workEl.getBoundingClientRect();
        if (sR.top < h * 0.5 && wR.top > h * 0.5) onLight = 1;
      }
      if (labEl && beyondEl) {
        const lR = labEl.getBoundingClientRect();
        const bR = beyondEl.getBoundingClientRect();
        if (lR.top < h * 0.5 && bR.top > h * 0.5) onLight = 1;
      }

      const postHeroSpan = Math.max(1, docHeight - heroEndY - h * 0.4);
      const targetTravelP = Math.min(
        1.03,
        Math.max(0.02, (smoothScrollY + h * 0.52 - heroEndY) / postHeroSpan)
      );
      smoothTravelP += (targetTravelP - smoothTravelP) * (1 - Math.exp(-8.5 * dt));

      // Update subtle guide path
      for (let i = 0; i <= PATH_SAMPLES; i++) {
        const u = i / PATH_SAMPLES;
        masterCurve.getPoint(u, tmpPt);
        pathPointToWorld(tmpPt, tmpNormal, smoothScrollY);
        guidePositions[i * 3] = tmpNormal.x;
        guidePositions[i * 3 + 1] = tmpNormal.y;
        guidePositions[i * 3 + 2] = tmpNormal.z - 0.35;
      }
      guidePosAttr.needsUpdate = true;
      guideLine.computeLineDistances();
      guideMat.color.set(onLight > 0.5 ? '#0D0D0C' : '#D95D24');
      guideMat.opacity = onLight > 0.5 ? 0.13 : 0.22;

      const responsiveScale = Math.min(1.15, Math.max(0.65, w / 1280));

      for (let k = 0; k < threads.length; k++) {
        const th = threads[k];

        // Cascading staggered progress per thread creates lush organic waves between states
        const p = Math.min(1.03, Math.max(0.0, smoothTravelP - th.cascadeLag));

        // 5-Stage Choreography Weights along the scroll journey:
        // 1) Scatter Burst 1 (Identity): 0.10 -> 0.32
        // 2) Vortex Ring Shape (Services): 0.28 -> 0.50
        // 3) Scatter + Double Helix (Work): 0.48 -> 0.72
        // 4) Infinity Lemniscate Shape (Stack): 0.68 -> 0.87
        // 5) Tight Combine -> Radial Lotus Bloom (Contact): 0.85 -> 1.03
        const wScatter1 = smoothBell(p, 0.08, 0.16, 0.25, 0.34);
        const wVortex = smoothBell(p, 0.27, 0.35, 0.44, 0.53);
        const wScatter2 = smoothBell(p, 0.46, 0.52, 0.58, 0.65);
        const wHelix = smoothBell(p, 0.55, 0.61, 0.68, 0.75);
        const wInfinity = smoothBell(p, 0.69, 0.75, 0.82, 0.89);
        const wLotus = smoothBell(p, 0.89, 0.95, 1.03, 1.15);

        // Tightness factor (1 = braided together, 0 = widely fanned)
        const totalShape = Math.min(1, wVortex + wHelix + wInfinity + wLotus);
        const scatterTotal = Math.min(1, wScatter1 + wScatter2 * 0.85);

        const headU = Math.min(1.0, Math.max(0.03, smoothTravelP + th.leadOffset));
        const tailU = Math.max(0.0, headU - th.spanLength * (1 + scatterTotal * 0.25));

        // Anchor center along path for geometric formations
        masterCurve.getPoint(Math.min(1, Math.max(0, headU - 0.03)), tmpPt);
        pathPointToWorld(tmpPt, tmpAnchor, smoothScrollY);

        const posArr = th.posAttr.array as Float32Array;
        const normArr = th.normAttr.array as Float32Array;
        let closestDist = Infinity;

        const strandGroup = k % 2 === 0 ? 1 : -1;
        const ringRadius = (1.65 + (k % 3) * 0.24) * responsiveScale;
        const lotusAngle = (k / THREAD_COUNT) * Math.PI * 2 + elapsed * 0.14;

        for (let i = 0; i <= LENGTH_SEGMENTS; i++) {
          const frac = i / LENGTH_SEGMENTS;
          const u = tailU + (headU - tailU) * frac;

          // Base path coordinate (Braided Stream)
          masterCurve.getPoint(Math.min(1, Math.max(0, u)), tmpPt);
          pathPointToWorld(tmpPt, th.spineWorld[i], smoothScrollY);

          const ang = th.braidAngle + u * th.braidFreq - elapsed * 0.9;
          const sway = Math.sin(elapsed * 1.4 + k * 0.7 - frac * 3.8) * 0.13 * frac;
          const braidTightness = 1 - totalShape * 0.65;
          th.spineWorld[i].x += (Math.cos(ang) * th.radialOffset + sway) * braidTightness;
          th.spineWorld[i].y += Math.sin(ang) * th.radialOffset * 0.72 * braidTightness;
          th.spineWorld[i].z += Math.sin(ang * 0.8 + k) * th.radialOffset * 1.4 * braidTightness;

          // A) Scatter Offset: threads fan apart gracefully in 3D space
          if (scatterTotal > 0.005) {
            const scatterProfile = Math.sin(frac * Math.PI * 0.85);
            const curlX = Math.sin(elapsed * 1.1 + k + frac * 3.0) * 0.38;
            const curlY = Math.cos(elapsed * 0.9 + k * 1.3 + frac * 2.5) * 0.28;
            th.spineWorld[i].x += (th.scatterVec.x * scatterProfile + curlX) * scatterTotal;
            th.spineWorld[i].y += (th.scatterVec.y * scatterProfile + curlY) * scatterTotal;
            th.spineWorld[i].z += th.scatterVec.z * scatterProfile * scatterTotal;
          }

          // B) Shape 1: Rotating 3D Vortex Ring (echoing frame_235.webp)
          if (wVortex > 0.005) {
            const theta = th.braidAngle + frac * Math.PI * 1.45 - elapsed * 0.85;
            tmpShapePt.set(
              tmpAnchor.x * 0.65 + Math.cos(theta) * ringRadius,
              tmpAnchor.y * 0.55 + Math.sin(theta) * ringRadius * 0.88,
              Math.sin(theta * 2 + k * 0.5) * 0.65
            );
            th.spineWorld[i].lerp(tmpShapePt, wVortex * 0.88);
          }

          // C) Shape 2: Interlocking 3D Double-Helix
          if (wHelix > 0.005) {
            const helixPhase = frac * Math.PI * 3.2 - elapsed * 1.4 + (k % 8) * 0.18;
            const helixRadius = (0.72 + (k % 4) * 0.09) * responsiveScale;
            const helixY = tmpAnchor.y + (0.5 - frac) * 4.4 * responsiveScale;
            tmpShapePt.set(
              tmpAnchor.x * 0.85 + strandGroup * Math.cos(helixPhase) * helixRadius,
              helixY,
              strandGroup * Math.sin(helixPhase) * helixRadius
            );
            th.spineWorld[i].lerp(tmpShapePt, wHelix * 0.86);
          }

          // D) Shape 3: 3D Lemniscate (∞ Infinity Loop)
          if (wInfinity > 0.005) {
            const infT = th.braidAngle * 0.35 + frac * Math.PI * 2.1 - elapsed * 0.75;
            const denom = 1 + Math.sin(infT) * Math.sin(infT);
            const scaleInf = 2.65 * responsiveScale;
            const lx = (scaleInf * Math.cos(infT)) / denom;
            const ly = (scaleInf * 0.85 * Math.sin(infT) * Math.cos(infT)) / denom;
            const lz = Math.sin(infT * 2 + k * 0.4) * 0.55;
            tmpShapePt.set(tmpAnchor.x * 0.55 + lx, tmpAnchor.y * 0.55 + ly, lz);
            th.spineWorld[i].lerp(tmpShapePt, wInfinity * 0.88);
          }

          // E) Shape 4: Radial Lotus / Starburst Crown at Footer
          if (wLotus > 0.005) {
            const rSpan = (0.35 + frac * 2.55) * responsiveScale;
            const arch = Math.sin(frac * Math.PI) * 0.55;
            tmpShapePt.set(
              Math.cos(lotusAngle) * rSpan,
              tmpAnchor.y * 0.4 + Math.sin(lotusAngle) * rSpan * 0.72 + arch * 0.4,
              Math.cos(frac * 3 + k) * 0.65
            );
            th.spineWorld[i].lerp(tmpShapePt, wLotus * 0.9);
          }

          // Hover repulsion + spring physics
          const wx = th.spineWorld[i].x + th.ox[i];
          const wy = th.spineWorld[i].y + th.oy[i];
          const dx = wx - ptrWorldX;
          const dy = wy - ptrWorldY;
          const dist = Math.hypot(dx, dy);
          if (dist < closestDist) closestDist = dist;

          if (dist < 2.3 && dist > 0.01) {
            const push = Math.pow(1 - dist / 2.3, 2) * (1.85 + ptrSpeed * 2.6) * frac;
            th.vx[i] += (dx / dist) * push * dt * 22;
            th.vy[i] += (dy / dist) * push * dt * 22;
          }

          const damp = Math.exp(-6.5 * dt);
          th.vx[i] += -th.ox[i] * 32 * dt;
          th.vy[i] += -th.oy[i] * 32 * dt;
          th.vx[i] *= damp;
          th.vy[i] *= damp;
          th.ox[i] += th.vx[i] * dt;
          th.oy[i] += th.vy[i] * dt;

          th.spineWorld[i].x += th.ox[i];
          th.spineWorld[i].y += th.oy[i];
        }

        // Build cylindrical cross-sections along morphed 3D spine
        for (let i = 0; i <= LENGTH_SEGMENTS; i++) {
          const frac = i / LENGTH_SEGMENTS;
          const pCurr = th.spineWorld[i];
          const pPrev = th.spineWorld[Math.max(0, i - 1)];
          const pNext = th.spineWorld[Math.min(LENGTH_SEGMENTS, i + 1)];

          tmpTangent.subVectors(pNext, pPrev).normalize();
          if (tmpTangent.lengthSq() < 0.0001) tmpTangent.set(0, -1, 0);

          tmpNormal.crossVectors(tmpTangent, upVec);
          if (tmpNormal.lengthSq() < 0.0001) tmpNormal.set(1, 0, 0);
          tmpNormal.normalize();
          tmpBinormal.crossVectors(tmpTangent, tmpNormal).normalize();

          const tipTaper = frac > 0.945 ? 1 - (frac - 0.945) * 4.5 : 1;
          const r = Math.max(0.005, th.baseRadius * Math.pow(frac, 0.72) * tipTaper);

          for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
            const c = cosTable[j];
            const s = sinTable[j];
            const nx = tmpNormal.x * c + tmpBinormal.x * s;
            const ny = tmpNormal.y * c + tmpBinormal.y * s;
            const nz = tmpNormal.z * c + tmpBinormal.z * s;

            const idx = (i * ringVerts + j) * 3;
            posArr[idx] = pCurr.x + nx * r;
            posArr[idx + 1] = pCurr.y + ny * r;
            posArr[idx + 2] = pCurr.z + nz * r;

            normArr[idx] = nx;
            normArr[idx + 1] = ny;
            normArr[idx + 2] = nz;
          }
        }

        th.posAttr.needsUpdate = true;
        th.normAttr.needsUpdate = true;

        const tipPt = th.spineWorld[LENGTH_SEGMENTS];
        th.tipWorld.copy(tipPt);
        th.tipSprite.position.set(tipPt.x, tipPt.y, tipPt.z + 0.04);

        const targetHeat = closestDist < 1.85 ? Math.min(1, 1 - closestDist / 1.85) : 0;
        if (targetHeat > 0.72 && th.hoverHeat <= 0.72 && ptrSpeed > 0.12) {
          soundEngine.playThreadPluck(0.7, true);
        }
        th.hoverHeat += (targetHeat - th.hoverHeat) * (1 - Math.exp(-9 * dt));

        if (th.pulseActive) {
          th.pulseProgress += dt * 1.55;
          if (th.pulseProgress >= 1.15) {
            th.pulseActive = false;
            th.pulseProgress = 0;
          }
        }

        const glowScale = 0.68 + th.hoverHeat * 0.52 + (th.pulseActive ? 0.36 : 0);
        th.tipSprite.scale.set(glowScale, glowScale, 1);
        (th.tipSprite.material as THREE.SpriteMaterial).opacity =
          onLight > 0.5 ? 0.82 : 0.96;

        th.material.uniforms.uHover.value = th.hoverHeat;
        th.material.uniforms.uOnLight.value = onLight;
        th.material.uniforms.uPulseActive.value = th.pulseActive ? 1 : 0;
        th.material.uniforms.uPulse.value = th.pulseProgress;
      }

      // Sparks update
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy -= 2.4 * dt;
        sp.vx *= 0.96;
      }
      for (let i = 0; i < MAX_SPARKS; i++) {
        if (i < sparks.length) {
          sparkPositions[i * 3] = sparks[i].x;
          sparkPositions[i * 3 + 1] = sparks[i].y;
          sparkPositions[i * 3 + 2] = sparks[i].z;
        } else {
          sparkPositions[i * 3] = 9999;
          sparkPositions[i * 3 + 1] = 9999;
          sparkPositions[i * 3 + 2] = -50;
        }
      }
      sparkPosAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      unsubScroll();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      guideGeo.dispose();
      guideMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      glowTex.dispose();
      threads.forEach((th) => {
        th.geometry.dispose();
        th.material.dispose();
        (th.tipSprite.material as THREE.SpriteMaterial).dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{ opacity: 0 }}
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}
