"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { butterfly } from "./Butterfly";
import {
  ArrowRight,
  ArrowUpRight,
  Pause,
  Play,
  ChevronRight,
  ChevronLeft,
  Volume2,
  VolumeX,
} from "lucide-react";

/**
 * Generates an 8x7 procedural botanical sprite atlas (1024x896) with zero external fetches.
 * Rows 0-4: hanging peach clusters, rose blossoms, lilac wisteria racemes, violet wisteria.
 * Row 5: emerald/sage/plum foliage leaves + cell 7 golden warm bokeh sparkle.
 * Row 6: upper ceiling canopy blossoms and trailing botanical foliage.
 */
function buildBotanicalAtlas(mirrored = false): HTMLCanvasElement {
  const cols = 8;
  const rows = 7;
  const cell = 128;
  const canvas = document.createElement("canvas");
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const drawCluster = (
    cx: number,
    cy: number,
    colors: string[],
    kind: "raceme" | "blossom" | "grape" | "leaf" | "sparkle",
    variant: number,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    if (mirrored) ctx.scale(-1, 1);

    if (kind === "sparkle") {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
      grad.addColorStop(0, "rgba(255, 240, 210, 1)");
      grad.addColorStop(0.24, "rgba(255, 196, 140, 0.72)");
      grad.addColorStop(0.65, "rgba(156, 123, 224, 0.2)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (kind === "leaf") {
      // Conservatory botanical foliage: emerald, sage, deep forest, plum highlight
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + variant * 0.4;
        const len = 24 + (i % 3) * 10;
        ctx.save();
        ctx.rotate(a);
        const lg = ctx.createLinearGradient(0, 0, len, 0);
        lg.addColorStop(0, colors[0]);
        lg.addColorStop(1, colors[1] || colors[0]);
        ctx.fillStyle = lg;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.5, -13, len, 0);
        ctx.quadraticCurveTo(len * 0.5, 13, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (kind === "raceme") {
      // Stored inverted so scaleY(-1) on canvas makes wisteria drape downward
      const count = 20;
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const y = -48 + t * 94; // base at -48 (top once flipped), tapers toward +46
        const spread = (1 - t * 0.65) * 26;
        const x = Math.sin(i * 2.1 + variant) * spread;
        const r = 6.5 + (1 - t) * 7.5;
        const c = colors[i % colors.length];
        const rg = ctx.createRadialGradient(x - 1.5, y - 1.5, 1, x, y, r);
        rg.addColorStop(0, "#f5efe2");
        rg.addColorStop(0.35, c);
        rg.addColorStop(1, "rgba(20, 16, 30, 0.2)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === "grape") {
      const rowsG = [4, 4, 3, 2, 1];
      const yOff = -36;
      rowsG.forEach((n, rowIdx) => {
        for (let k = 0; k < n; k++) {
          const x = (k - (n - 1) / 2) * 14 + (variant % 2 === 0 ? 2 : -2);
          const y = yOff + rowIdx * 14;
          const r = 8.5 - rowIdx * 0.6;
          const rg = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, r);
          rg.addColorStop(0, "#fff2df");
          rg.addColorStop(0.45, colors[rowIdx % colors.length]);
          rg.addColorStop(1, "rgba(40,20,10,0.35)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();
      return;
    }

    // Blossom sprays
    for (let b = 0; b < 5; b++) {
      const bx = Math.cos(b * 1.4 + variant) * 24;
      const by = Math.sin(b * 1.7 + variant) * 24;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const px = bx + Math.cos(pa) * 10;
        const py = by + Math.sin(pa) * 10;
        ctx.fillStyle = colors[(b + p) % colors.length];
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.arc(px, py, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#ffc48c";
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = c * cell + cell / 2;
      const cy = r * cell + cell / 2;

      if (r === 0) {
        drawCluster(
          cx,
          cy,
          c % 2 === 0
            ? ["#F0A060", "#FFD8A8"]
            : ["#FF7FB0", "#FFC2DE", "#D8466E"],
          c % 2 === 0 ? "grape" : "blossom",
          c,
        );
      } else if (r === 1) {
        drawCluster(cx, cy, ["#D8466E", "#FF7FB0", "#FFC2DE"], "blossom", c);
      } else if (r === 2) {
        drawCluster(cx, cy, ["#9C7BE0", "#DCC8FF", "#B89AF0"], "raceme", c);
      } else if (r === 3) {
        drawCluster(
          cx,
          cy,
          c % 2 === 0
            ? ["#FF7FB0", "#FFC2DE"]
            : ["#6E4FC8", "#9C7BE0", "#DCC8FF"],
          c % 2 === 0 ? "blossom" : "raceme",
          c,
        );
      } else if (r === 4) {
        drawCluster(
          cx,
          cy,
          ["#DCC8FF", "#f5efe2", "#95D5B2"],
          c % 3 === 0 ? "grape" : "raceme",
          c,
        );
      } else if (r === 5) {
        if (c === 7) {
          drawCluster(cx, cy, ["#FFC48C"], "sparkle", c);
        } else {
          const leafSets = [
            ["#1B4332", "#40916C"],
            ["#2D6A4F", "#52B788"],
            ["#386641", "#95D5B2"],
            ["#4E2860", "#762648"],
            ["#2D6A4F", "#74C69D"],
            ["#1B4332", "#52B788"],
            ["#588157", "#A3B18A"],
          ];
          drawCluster(cx, cy, leafSets[c % leafSets.length], "leaf", c);
        }
      } else {
        drawCluster(
          cx,
          cy,
          c % 2 === 0
            ? ["#52B788", "#95D5B2", "#2D6A4F"]
            : ["#9C7BE0", "#FF7FB0", "#DCC8FF"],
          c % 2 === 0 ? "leaf" : "raceme",
          c,
        );
      }
    }
  }

  return canvas;
}

interface Petal {
  x: number;
  y: number;
  z: number;
  size: number;
  speed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  flip: number;
  flipSpeed: number;
  vx: number;
  vy: number;
  spriteIdx: number;
}

export default function CanopyHero({
  onExploreClick,
}: {
  onExploreClick?: () => void;
}) {
  const valleyRef = useRef<HTMLDivElement | null>(null);
  const petalsRef = useRef<HTMLCanvasElement | null>(null);
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const scenes = [
    [
      "dawn",
      "Monstera",
      "monstera",
      "Bring home",
      "a little wild.",
      "Tropical foliage",
    ],
    [
      "lily",
      "Peace lily",
      "peace-lily",
      "Make room",
      "for calm.",
      "Indoor blooms",
    ],
    ["rose", "Desi rose", "rose-desi", "Wake up", "to roses.", "Garden blooms"],
  ];
  const [loaded, setLoaded] = useState(false);
  const [uiOn, setUiOn] = useState(false);
  const [isHoveringGo, setIsHoveringGo] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const hoverStateRef = useRef(false);
  const audioCtxRef = useRef<{
    ctx: AudioContext;
    master: GainNode;
    filter: BiquadFilterNode;
  } | null>(null);

  useEffect(() => {
    hoverStateRef.current = isHoveringGo;
    if (audioCtxRef.current && soundOn) {
      const { ctx, filter } = audioCtxRef.current;
      filter.frequency.setTargetAtTime(
        isHoveringGo ? 340 : 1200,
        ctx.currentTime,
        0.2,
      );
    }
  }, [isHoveringGo, soundOn]);

  useEffect(
    () => () => {
      void audioCtxRef.current?.ctx.close();
      audioCtxRef.current = null;
    },
    [],
  );
  const toggleSound = () => {
    if (!soundOn) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!audioCtxRef.current) {
          const ctx = new AudioCtx();
          const master = ctx.createGain();
          master.gain.value = 0.05;
          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.value = 1200;
          filter.connect(master);
          master.connect(ctx.destination);

          // Soft ambient botanical chord drone (C4, G4, D5, E5)
          const freqs = [130.81, 196.0, 293.66, 329.63];
          freqs.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            osc.type = idx % 2 === 0 ? "sine" : "triangle";
            osc.frequency.value = f;
            const g = ctx.createGain();
            g.gain.value = 0.22 / freqs.length;
            osc.connect(g);
            g.connect(filter);
            osc.start();
          });
          audioCtxRef.current = { ctx, master, filter };
        } else {
          audioCtxRef.current.ctx.resume();
          audioCtxRef.current.master.gain.setTargetAtTime(
            0.05,
            audioCtxRef.current.ctx.currentTime,
            0.3,
          );
        }
        setSoundOn(true);
      } catch {
        setSoundOn(false);
      }
    } else {
      if (audioCtxRef.current) {
        audioCtxRef.current.master.gain.setTargetAtTime(
          0.0001,
          audioCtxRef.current.ctx.currentTime,
          0.25,
        );
      }
      setSoundOn(false);
    }
  };

  useEffect(() => {
    const container = valleyRef.current;
    const petalCanvas = petalsRef.current;
    if (!container || !petalCanvas) return;

    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let atlasA: THREE.CanvasTexture | null = null;
    let atlasB: THREE.CanvasTexture | null = null;
    let pointsGeo: THREE.BufferGeometry | null = null;
    let pointsMat: THREE.ShaderMaterial | null = null;

    const pointer = { x: 0.72, y: 0.25, animX: 0.72, animY: 0.25 };
    let scrollProgress = 0;
    let targetScrollProgress = 0;
    let hoverProgress = 0;
    let autoDrift = 0;

    // Build 3D WebGL Botanical Canopy
    try {
      if (
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !window.WebGL2RenderingContext
      )
        throw new Error("Static scene");
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      renderer.setSize(width, height);
      renderer.setClearColor(0x070a08, 0);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(27, width / height, 1, 80);
      const breathGroup = new THREE.Group();
      breathGroup.add(camera);
      scene.add(breathGroup);

      // Spline path through the botanical conservatory corridor
      const spline = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 1.5, 22),
          new THREE.Vector3(1.1, 1.8, 12),
          new THREE.Vector3(-0.9, 1.4, 2),
          new THREE.Vector3(0.7, 1.7, -8),
          new THREE.Vector3(-0.6, 1.5, -18),
          new THREE.Vector3(0, 1.5, -28),
        ],
        true,
      );

      atlasA = new THREE.CanvasTexture(buildBotanicalAtlas(false));
      atlasB = new THREE.CanvasTexture(buildBotanicalAtlas(true));
      atlasA.flipY = false;
      atlasB.flipY = false;

      const POINT_COUNT = width < 700 ? 1100 : 2800;
      const positions = new Float32Array(POINT_COUNT * 3);
      const dispersed = new Float32Array(POINT_COUNT * 3);
      const seeds = new Float32Array(POINT_COUNT);
      const pools = new Float32Array(POINT_COUNT);
      const scales = new Float32Array(POINT_COUNT);

      for (let i = 0; i < POINT_COUNT; i++) {
        const z = (Math.random() - 0.5) * 62;
        const archAngle = (Math.random() - 0.5) * Math.PI * 1.15; // arches top & sides
        const radiusX = 4.2 + Math.random() * 8.4;
        const radiusY = 2.6 + Math.random() * 6.5;

        // Open dark middle corridor behind hero text
        const x = Math.sin(archAngle) * radiusX;
        const y = -Math.cos(archAngle) * radiusY + 1.1; // inverted so scaleY(-1) hangs over top & sides

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        dispersed[i * 3] = (Math.random() - 0.5) * 46;
        dispersed[i * 3 + 1] = (Math.random() - 0.5) * 32;
        dispersed[i * 3 + 2] = (Math.random() - 0.5) * 26;

        seeds[i] = Math.random();
        const r = Math.random();
        // pool: 0 (grapes/pink), 1 (lilac wisteria), 2 (violet/pink), 3 (leaves/sparkles), 4 (ceiling)
        if (r < 0.14) pools[i] = 0;
        else if (r < 0.38) pools[i] = 1;
        else if (r < 0.54) pools[i] = 2;
        else if (r < 0.88) pools[i] = 3;
        else pools[i] = 4;

        scales[i] = 0.7 + Math.random() * 0.9;
      }

      pointsGeo = new THREE.BufferGeometry();
      pointsGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3),
      );
      pointsGeo.setAttribute(
        "aDispersed",
        new THREE.BufferAttribute(dispersed, 3),
      );
      pointsGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
      pointsGeo.setAttribute("aPool", new THREE.BufferAttribute(pools, 1));
      pointsGeo.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));

      pointsMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uAtlasA: { value: atlasA },
          uAtlasB: { value: atlasB },
          uMouse: { value: new THREE.Vector2(0.7, 0.25) },
          uHover: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.35) },
          uIntro: { value: 0 },
        },
        vertexShader: `
          attribute vec3 aDispersed;
          attribute float aSeed;
          attribute float aPool;
          attribute float aScale;
          uniform float uTime;
          uniform vec2 uMouse;
          uniform float uHover;
          uniform float uPixelRatio;
          uniform float uIntro;
          varying float vSeed;
          varying float vPool;
          varying float vHoverGlow;
          varying float vFog;
          varying float vDisperse;

          void main() {
            vSeed = aSeed;
            vPool = aPool;
            float smoothH = uHover * uHover * (3.0 - 2.0 * uHover);
            vDisperse = smoothH;

            vec3 pos = mix(position, position + aDispersed, smoothH);

            // Subtle botanical sway
            pos.x += sin(uTime * 0.65 + aSeed * 18.0) * 0.18;
            pos.y += cos(uTime * 0.55 + aSeed * 14.0) * 0.12;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            vec4 projected = projectionMatrix * mvPosition;
            vec2 ndc = projected.xy / max(0.001, projected.w);
            vec2 screenUv = ndc * 0.5 + 0.5;

            // Cursor repulsion & glow
            float dist = distance(screenUv, uMouse);
            float touch = smoothstep(0.24, 0.0, dist);
            vec2 away = normalize(screenUv - uMouse + vec2(0.0001));
            mvPosition.xy += away * touch * 1.15 * (1.0 - smoothH);
            vHoverGlow = touch;

            float depth = max(1.0, -mvPosition.z);
            float baseSize = (aPool == 3.0) ? 185.0 : 250.0;
            float bokehShrink = mix(1.0, 0.28, smoothH);
            gl_PointSize = clamp((baseSize * aScale * uIntro * bokehShrink * uPixelRatio) / depth, 2.0, 96.0);

            vFog = smoothstep(52.0, 12.0, depth);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform sampler2D uAtlasA;
          uniform sampler2D uAtlasB;
          uniform float uTime;
          varying float vSeed;
          varying float vPool;
          varying float vHoverGlow;
          varying float vFog;
          varying float vDisperse;

          void main() {
            // Soft bokeh glow orb mode during CTA hover dispersal
            vec2 pUv = gl_PointCoord - vec2(0.5);
            float radial = length(pUv);
            if (vDisperse > 0.65) {
              float orb = smoothstep(0.5, 0.05, radial);
              vec3 orbCol = mix(vec3(0.61, 0.48, 0.88), vec3(0.32, 0.72, 0.53), fract(vSeed * 3.7));
              orbCol = mix(orbCol, vec3(1.0, 0.77, 0.55), step(0.7, vSeed));
              float leafFade = (vPool == 3.0) ? (1.0 - (vDisperse - 0.65) * 1.6) : 1.0;
              gl_FragColor = vec4(orbCol * 1.35, orb * vFog * max(0.25, leafFade));
              return;
            }

            float row = 2.0;
            if (vPool == 0.0) row = floor(fract(vSeed * 7.1) * 2.0);
            else if (vPool == 1.0) row = 2.0;
            else if (vPool == 2.0) row = 3.0 + floor(fract(vSeed * 5.3) * 2.0);
            else if (vPool == 3.0) row = 5.0;
            else row = 6.0;

            float col = floor(fract(vSeed * 13.7) * 8.0);

            // Rotate leaves slightly; keep hanging wisteria upright with gentle sway
            float isLeaf = step(2.5, vPool) * step(vPool, 3.5);
            float sway = sin(vSeed * 6.28 + uTime * (0.4 + vSeed * 0.4)) * 0.16;
            float angle = isLeaf * (vSeed * 6.28 - 3.14) + sway;

            vec2 centered = gl_PointCoord - 0.5;
            float s = sin(angle);
            float c = cos(angle);
            vec2 rotUv = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;
            rotUv = clamp(rotUv, 0.02, 0.98);

            vec2 atlasUv = vec2((col + rotUv.x) / 8.0, (row + rotUv.y) / 7.0);
            vec4 texA = texture2D(uAtlasA, atlasUv);
            vec4 texB = texture2D(uAtlasB, atlasUv);
            float mixSheet = step(0.5, fract(vSeed * 19.3));
            vec4 tex = mix(texA, texB, mixSheet);

            if (tex.a < 0.04) discard;

            // Brighten flowers under cursor & add botanical twilight sheen
            vec3 rgb = tex.rgb * (1.0 + (1.0 - isLeaf) * vHoverGlow * 1.35);
            rgb += vec3(0.06, 0.12, 0.08) * isLeaf;
            gl_FragColor = vec4(rgb, tex.a * vFog * 0.92);
          }
        `,
      });

      const points = new THREE.Points(pointsGeo, pointsMat);
      scene.add(points);
      const flight = new THREE.Scene();
      const flightCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 10);
      flightCamera.position.z = 2.6;
      const visitor = butterfly();
      const sun = new THREE.DirectionalLight(0xffe5b0, 2.3);
      sun.position.set(2, -3, 3);
      flight.add(
        visitor.root,
        sun,
        new THREE.HemisphereLight(0xfff6da, 0x708866, 1.65),
      );
      renderer.autoClear = false;
      let clock = 0;

      // 2D Falling Petals setup
      const pCtx = petalCanvas.getContext("2d")!;
      const petalColors: [string, string][] = [
        ["#999a32", "#fff2b3"],
        ["#af7322", "#ffd39d"],
        ["#8ba242", "#f5ffcf"],
        ["#e2804a", "#ffdcb4"],
        ["#40916c", "#d8f3dc"],
      ];

      const makePetalSprite = (deep: string, light: string, blur: number) => {
        const off = document.createElement("canvas");
        off.width = 96;
        off.height = 96;
        const octx = off.getContext("2d")!;
        octx.translate(48, 48);
        if (blur > 0) octx.filter = `blur(${blur}px)`;
        const s = 26;
        const grad = octx.createLinearGradient(0, -s, 0, s);
        grad.addColorStop(0, light);
        grad.addColorStop(1, deep);
        octx.fillStyle = grad;
        octx.beginPath();
        octx.moveTo(0, s * 0.9);
        octx.bezierCurveTo(
          s * 0.95,
          s * 0.2,
          s * 0.85,
          -s * 0.75,
          0.08 * s,
          -s * 0.9,
        );
        octx.lineTo(0, -s * 0.72);
        octx.lineTo(-0.08 * s, -s * 0.9);
        octx.bezierCurveTo(
          -s * 0.85,
          -s * 0.75,
          -s * 0.95,
          s * 0.2,
          0,
          s * 0.9,
        );
        octx.fill();
        return off;
      };

      const petalSprites = petalColors.map(([d, l]) => [
        makePetalSprite(d, l, 0),
        makePetalSprite(d, l, 1.5),
        makePetalSprite(d, l, 3.5),
      ]);

      let cw = window.innerWidth;
      let ch = window.innerHeight;
      const resizeAll = () => {
        cw = window.innerWidth;
        ch = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
        petalCanvas.width = cw * dpr;
        petalCanvas.height = ch * dpr;
        pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const vw = container.clientWidth || cw;
        const vh = container.clientHeight || ch;
        camera.aspect = vw / vh;
        flightCamera.aspect = vw / vh;
        flightCamera.updateProjectionMatrix();
        camera.updateProjectionMatrix();
        renderer?.setSize(vw, vh);
      };
      resizeAll();

      const petalCount = Math.min(
        42,
        Math.max(14, Math.floor((cw * ch) / 35000)),
      );
      const petals: Petal[] = Array.from({ length: petalCount }, () => {
        const z = Math.random();
        return {
          x: Math.random() * cw,
          y: Math.random() * ch,
          z,
          size: 4 + z * z * 20,
          speed: 18 + z * 42 + Math.random() * 10,
          swayAmp: 14 + Math.random() * 26,
          swayFreq: 0.5 + Math.random() * 0.9,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 1.4,
          flip: Math.random() * Math.PI * 2,
          flipSpeed: 1.2 + Math.random() * 2.1,
          vx: 0,
          vy: 0,
          spriteIdx: Math.floor(Math.random() * petalColors.length),
        };
      });

      const onPointerMove = (e: PointerEvent) => {
        pointer.x = e.clientX / Math.max(1, window.innerWidth);
        // Y is inverted because WebGL canvas uses scaleY(-1)
        pointer.y = 1 - e.clientY / Math.max(1, window.innerHeight);
      };

      const onScroll = () => {
        const sy = window.scrollY;
        const maxH = Math.max(1, window.innerHeight * 1.2);
        targetScrollProgress = Math.max(0, Math.min(1.2, sy / maxH));
      };

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", resizeAll);

      // Trigger intro reveal cleanly
      const loadTimer = setTimeout(() => setLoaded(true), 50);
      const showTimer = setTimeout(() => setUiOn(true), 140);

      const depth =
        container.parentElement?.querySelector<HTMLElement>(".hero-depth");
      let lastTs = performance.now();
      let introScale = 0.05;
      let petalAlpha = 0;

      const tick = (now: number) => {
        if (
          pausedRef.current ||
          document.hidden ||
          window.scrollY > window.innerHeight + 100
        ) {
          rafId = requestAnimationFrame(tick);
          return;
        }
        const dt = Math.max(0, Math.min(0.05, (now - lastTs) / 1000));
        lastTs = now;
        clock += dt;
        const elapsed = clock;

        introScale += (1 - introScale) * Math.min(1, dt * 2.2);
        pointer.animX += (pointer.x - pointer.animX) * Math.min(1, dt * 6);
        pointer.animY += (pointer.y - pointer.animY) * Math.min(1, dt * 6);

        const targetHover = hoverStateRef.current ? 1 : 0;
        hoverProgress +=
          (targetHover - hoverProgress) *
          Math.min(1, dt * (targetHover ? 2.5 : 3.0));

        if (!hoverStateRef.current) {
          autoDrift += dt * 0.014;
        }
        scrollProgress +=
          (targetScrollProgress - scrollProgress) * Math.min(1, dt * 5);

        const splineU = (autoDrift + scrollProgress * 0.45) % 1;
        const camPos = spline.getPointAt(splineU);
        const lookAtPos = spline.getPointAt((splineU + 0.035) % 1);
        camera.position.copy(camPos);
        camera.lookAt(lookAtPos);
        camera.fov = 27 * (1 + hoverProgress * 0.85);
        camera.updateProjectionMatrix();

        breathGroup.rotation.x = Math.sin(elapsed * 0.45) * 0.025;
        breathGroup.rotation.y = Math.cos(elapsed * 0.35) * 0.02;

        if (pointsMat) {
          pointsMat.uniforms.uTime.value = elapsed;
          pointsMat.uniforms.uMouse.value.set(pointer.animX, pointer.animY);
          pointsMat.uniforms.uHover.value = hoverProgress;
          pointsMat.uniforms.uIntro.value = introScale;
        }

        renderer?.clear();
        renderer?.render(scene, camera);
        visitor.fly(
          clock,
          scrollProgress,
          pointer.animX,
          pointer.animY,
          camera.aspect,
        );
        renderer?.clearDepth();
        renderer?.render(flight, flightCamera);
        if (depth)
          depth.style.transform =
            "translate3d(" +
            (pointer.animX - 0.5) * -21 +
            "px," +
            ((pointer.animY - 0.5) * 18 + scrollProgress * ch * 0.23) +
            "px,0) scale(" +
            (1.03 + scrollProgress * 0.09) +
            ")";

        // Render 2D Falling Petals
        pCtx.clearRect(0, 0, cw, ch);
        petalAlpha += (1 - petalAlpha) * Math.min(1, dt * 1.2);
        const gust = hoverProgress;

        for (const p of petals) {
          if (gust > 0.02) {
            const dx = p.x - cw / 2;
            const dy = p.y - ch / 2;
            const len = Math.max(40, Math.hypot(dx, dy));
            p.vx += (dx / len) * 240 * (0.3 + p.z) * gust * dt;
            p.vy += (dy / len) * 140 * gust * dt;
          }
          p.vx *= 0.96;
          p.vy *= 0.96;

          p.y += p.speed * (1 + gust * 0.6) * dt + p.vy * dt;
          p.x +=
            Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp * dt +
            p.vx * dt;
          p.rot += p.rotSpeed * dt;
          p.flip += p.flipSpeed * dt;

          const repelX = -(pointer.animX - 0.5) * 58 * (0.2 + p.z);
          const repelY = (pointer.animY - 0.5) * 34 * (0.2 + p.z);

          if (p.y > ch + 60 || p.x < -80 || p.x > cw + 80) {
            p.y = -60 - Math.random() * 240;
            p.x = Math.random() * cw;
            p.vx = 0;
            p.vy = 0;
          }

          const blurLevel = p.z > 0.8 ? 2 : p.z < 0.25 ? 1 : 0;
          const sprite = petalSprites[p.spriteIdx][blurLevel];
          const flipCos = Math.abs(Math.cos(p.flip));
          const alpha =
            petalAlpha * (0.58 + p.z * 0.42) * (0.55 + 0.45 * flipCos);

          pCtx.save();
          pCtx.globalAlpha = alpha;
          pCtx.translate(p.x + repelX, p.y + repelY);
          pCtx.rotate(p.rot);
          pCtx.scale(0.25 + 0.75 * flipCos, 1);
          pCtx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
          pCtx.restore();
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(loadTimer);
        clearTimeout(showTimer);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", resizeAll);
        visitor.dispose();
        pointsGeo?.dispose();
        pointsMat?.dispose();
        atlasA?.dispose();
        atlasB?.dispose();
        renderer?.dispose();
      };
    } catch {
      const t = setTimeout(() => {
        setLoaded(true);
        setUiOn(true);
      }, 0);
      return () => {
        clearTimeout(t);
        cancelAnimationFrame(rafId);
      };
    }
  }, []);

  const handleGoClick = () => {
    if (onExploreClick) {
      onExploreClick();
      return;
    }
    const target = document.getElementById("catalog");
    if (target) {
      target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  };

  return (
    <section
      id="hero-canopy"
      data-paused={paused}
      data-scene={scene}
      className="relative isolate h-[100svh] min-h-[640px] w-full overflow-hidden bg-[#060907]"
    >
      <div className="hero-depth" aria-hidden>
        {scenes.map(([key], i) => (
          <div
            key={key}
            data-active={scene === i}
            className="hero-photo"
            style={{ backgroundImage: "url(/catalog/" + key + ".webp)" }}
          />
        ))}
      </div>
      {/* Preloader Curtain */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/30 transition-opacity duration-500 ${
          loaded ? "opacity-0" : "opacity-100"
        }`}
      >
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#f5efe2]" />
      </div>

      {/* 3D WebGL Botanical Canopy (flipped vertically so valley becomes hanging conservatory canopy) */}
      <div
        ref={valleyRef}
        aria-hidden="true"
        className="canopy pointer-events-none absolute inset-0 z-[2] [&_canvas]:h-full [&_canvas]:w-full [&_canvas]:scale-y-[-1]"
      />

      {/* Atmospheric vignette keeping central editorial typography crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] hero-shade"
      />

      {/* 2D Falling Petals Overlay */}
      <canvas
        ref={petalsRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] h-full w-full"
      />

      <div className="hero-copy">
        <p className="eyebrow">
          <i /> Botanical nursery
        </p>
        <h1 key={scene} aria-live="polite">
          {scenes[scene][3]}
          <br />
          <em>{scenes[scene][4]}</em>
        </h1>
        <p className="intro">
          From trailing greens to courtyard blooms, find plants that feel at
          home in your space.
        </p>
        <div className="hero-actions">
          <button
            type="button"
            className="shop-action"
            onClick={handleGoClick}
            onMouseEnter={() => setIsHoveringGo(true)}
            onMouseLeave={() => setIsHoveringGo(false)}
          >
            Explore the nursery <ArrowRight size={18} />
          </button>
          <a href="#finder">
            Find my plant <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
      <div className="scene-picker">
        <div className="scene-line">
          <span>
            0{scene + 1} <i /> 03
          </span>
          <div>
            {scenes.map(([key, title], i) => (
              <button
                key={key}
                aria-label={"Show " + title}
                aria-pressed={scene === i}
                onClick={() => setScene(i)}
                style={{ backgroundImage: "url(/catalog/" + key + ".webp)" }}
              />
            ))}
          </div>
        </div>
        <div className="scene-title">
          <a key={scene} href={"/plants/" + scenes[scene][2]}>
            <small>{scenes[scene][5]}</small>
            {scenes[scene][1]} <ArrowUpRight size={18} />
          </a>
          <button
            type="button"
            aria-label="Previous scene"
            onClick={() => setScene((scene + 2) % 3)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Next scene"
            onClick={() => setScene((scene + 1) % 3)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className={"hero-controls " + (uiOn ? "opacity-100" : "opacity-0")}>
        <button
          className="motion-toggle"
          type="button"
          aria-label={paused ? "Resume animation" : "Pause animation"}
          onClick={() => {
            pausedRef.current = !paused;
            setPaused(!paused);
          }}
        >
          {paused ? <Play size={13} /> : <Pause size={13} />}
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label="Toggle ambient night garden chime"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#f5efe2]/30 text-[#f5efe2] transition hover:border-[#f5efe2] hover:bg-[#f5efe2]/10"
        >
          {soundOn ? (
            <Volume2 className="h-4 w-4 text-[#95d5b2]" />
          ) : (
            <VolumeX className="h-4 w-4 opacity-75" />
          )}
        </button>
      </div>
    </section>
  );
}
