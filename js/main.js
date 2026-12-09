import * as THREE from "three";
import {
  DEFAULT_TINT,
  TARGET_MS,
  describeCountdown,
  spokenCountdown,
  tintFromWeather,
  verseForInstant,
} from "./logic.js";

const SANS = '"Liberation Sans", "DejaVu Sans", "Noto Sans", sans-serif';
const PIXEL = 1;
const SHOP_D = 1.7;
const GLASS = 0xffe1a8;
const SNOW_CAP = 0xf4f8ff;

const canvas = document.getElementById("view");
const readout = document.getElementById("readout");
const signRoot = document.getElementById("signs");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: "high-performance",
  preserveDrawingBuffer: true,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setPixelRatio(1);
renderer.setClearColor(DEFAULT_TINT.skyTop);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);

const geos = new Map();
const basics = new Map();

function boxGeo(w, h, d) {
  const key = `${w}x${h}x${d}`;
  let geo = geos.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    geos.set(key, geo);
  }
  return geo;
}

function basic(color) {
  const key = String(color);
  let mat = basics.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color });
    basics.set(key, mat);
  }
  return mat;
}

function addBox(parent, w, h, d, colorOrMat, x, y, z) {
  const mat = colorOrMat && colorOrMat.isMaterial ? colorOrMat : basic(colorOrMat);
  const mesh = new THREE.Mesh(boxGeo(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function makeTex(source) {
  const tex = new THREE.CanvasTexture(source);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function fitSize(ctx, text, maxWidth, start, min) {
  for (let size = start; size >= min; size -= 2) {
    ctx.font = `bold ${size}px ${SANS}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
  }
  return min;
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function paintCountdown(board, cd) {
  const ctx = board.getContext("2d");
  const w = board.width;
  const h = board.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = cd.off ? "#9d1838" : "#0e6b45";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = cd.off ? "#c42b4c" : "#14915c";
  ctx.fillRect(18, 18, w - 36, h - 36);
  ctx.fillStyle = "#f2c14b";
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);
  ctx.fillRect(0, 0, 12, h);
  ctx.fillRect(w - 12, 0, 12, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (cd.off) {
    const top = fitSize(ctx, "You're", w * 0.8, 120, 48);
    ctx.font = `bold ${top}px ${SANS}`;
    ctx.fillStyle = "#4a1020";
    ctx.fillText("You're", w / 2 + 4, h * 0.38 + 5);
    ctx.fillStyle = "#fff6df";
    ctx.fillText("You're", w / 2, h * 0.38);
    const bot = fitSize(ctx, "off!", w * 0.7, 130, 52);
    ctx.font = `bold ${bot}px ${SANS}`;
    ctx.fillStyle = "#4a1020";
    ctx.fillText("off!", w / 2 + 4, h * 0.68 + 5);
    ctx.fillStyle = "#fff6df";
    ctx.fillText("off!", w / 2, h * 0.68);
    return;
  }

  const cells = [
    [String(cd.days).padStart(2, "0"), cd.days === 1 ? "DAY" : "DAYS", 0.27, 0.32],
    [String(cd.hours).padStart(2, "0"), cd.hours === 1 ? "HOUR" : "HRS", 0.73, 0.32],
    [String(cd.minutes).padStart(2, "0"), "MIN", 0.27, 0.74],
    [String(cd.seconds).padStart(2, "0"), "SEC", 0.73, 0.74],
  ];
  for (const [num, unit, fx, fy] of cells) {
    const numSize = fitSize(ctx, num, w * 0.36, Math.floor(h * 0.34), 36);
    ctx.font = `bold ${numSize}px ${SANS}`;
    ctx.fillStyle = "#143828";
    ctx.fillText(num, w * fx + 3, h * fy + 3);
    ctx.fillStyle = "#fff6df";
    ctx.fillText(num, w * fx, h * fy);
    const unitSize = fitSize(ctx, unit, w * 0.36, Math.floor(numSize * 0.42), 18);
    ctx.font = `bold ${unitSize}px ${SANS}`;
    ctx.fillStyle = "#f2c14b";
    ctx.fillText(unit, w * fx, h * fy + numSize * 0.55);
  }
}

function paintVerse(board, verse) {
  const ctx = board.getContext("2d");
  const w = board.width;
  const h = board.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fbf3df";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#24308a";
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillRect(0, 0, 14, h);
  ctx.fillRect(w - 14, 0, 14, h);
  ctx.fillStyle = "#d4ae58";
  ctx.fillRect(14, 14, w - 28, 6);
  ctx.fillRect(14, h - 20, w - 28, 6);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#8e1534";
  const heading = `${verse.ref} · KJV`;
  const refSize = fitSize(ctx, heading, w - 48, 36, 16);
  ctx.font = `bold ${refSize}px ${SANS}`;
  ctx.fillText(heading, w / 2, 42);

  const maxW = w - 56;
  const areaTop = 68;
  const areaBottom = h - 28;
  const maxH = areaBottom - areaTop;
  let layout = null;
  for (let size = 28; size >= 11; size -= 1) {
    ctx.font = `700 ${size}px ${SANS}`;
    const lines = wrapLines(ctx, verse.text, maxW);
    const lh = Math.round(size * 1.22);
    if (lines.length * lh <= maxH) {
      layout = { lines, size, lh };
      break;
    }
  }
  if (!layout) {
    ctx.font = `700 11px ${SANS}`;
    layout = { lines: wrapLines(ctx, verse.text, maxW), size: 11, lh: 13 };
  }
  ctx.font = `700 ${layout.size}px ${SANS}`;
  ctx.fillStyle = "#2a160e";
  const block = layout.lines.length * layout.lh;
  let y = areaTop + (maxH - block) / 2 + layout.lh / 2;
  for (const line of layout.lines) {
    ctx.fillText(line, w / 2, y);
    y += layout.lh;
  }
}

function makeBrick(palette, repeatX, repeatY) {
  const board = document.createElement("canvas");
  board.width = 32;
  board.height = 16;
  const ctx = board.getContext("2d");
  ctx.fillStyle = palette.mortar;
  ctx.fillRect(0, 0, 32, 16);
  for (let row = 0; row < 2; row += 1) {
    const off = row % 2 ? 8 : 0;
    for (let col = 0; col < 3; col += 1) {
      ctx.fillStyle = palette.bricks[(row + col) % palette.bricks.length];
      const x = (col * 12 + off) % 32;
      ctx.fillRect(x, row * 8 + 1, 11, 6);
    }
  }
  const tex = makeTex(board);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return new THREE.MeshLambertMaterial({ map: tex, color: 0xb7a79c });
}

function paintCobbles() {
  const board = document.createElement("canvas");
  board.width = 32;
  board.height = 32;
  const ctx = board.getContext("2d");
  const stones = ["#c8c2ba", "#d5d0c8", "#b7b0a8", "#e0dbd4", "#aea79f"];
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      const ox = (y % 2) * 4;
      ctx.fillStyle = stones[(x + y) % stones.length];
      ctx.fillRect((x * 8 + ox) % 32, y * 8, 7, 7);
      ctx.fillStyle = "#f4f7fb";
      ctx.fillRect((x * 8 + ox) % 32, y * 8, 7, 3);
    }
  }
  const tex = makeTex(board);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 6);
  return tex;
}

const CLOUD_PUFFS = [
  [0.18, 0.16, 0.1], [0.26, 0.22, 0.062], [0.12, 0.24, 0.048],
  [0.46, 0.12, 0.055],
  [0.62, 0.15, 0.11], [0.72, 0.22, 0.07], [0.54, 0.26, 0.042],
  [0.88, 0.3, 0.075], [0.8, 0.38, 0.048], [0.08, 0.4, 0.05],
];

function paintSky(board, top, horizon) {
  const ctx = board.getContext("2d");
  const w = board.width;
  const h = board.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  const sky = new THREE.Color(top);
  const haze = new THREE.Color(horizon);
  const bands = 120;
  for (let i = 0; i < bands; i += 1) {
    const color = sky.clone().lerp(haze, (i / (bands - 1)) ** 1.35);
    ctx.fillStyle = `#${color.getHexString()}`;
    const y = Math.floor((i * h) / bands);
    const next = Math.floor(((i + 1) * h) / bands);
    ctx.fillRect(0, y, w, next - y + 1);
  }
  const shades = ["#f7f1e8", "#d4c6dc", "#675f80"];
  const step = 2;
  const lobes = [
    [0, -0.06, 1],
    [-0.42, 0.16, 0.58],
    [0.44, 0.14, 0.55],
    [0, 0.28, 0.46],
  ];
  for (const [fx, fy, fr] of CLOUD_PUFFS) {
    const cx = Math.round(fx * w);
    const cy = Math.round((w >= h ? fy : 0.28 + fy * 0.55) * h);
    const r = fr * w;
    for (const [ox, oy, scale] of lobes) {
      const rr = r * scale;
      const lx = Math.round(cx + ox * r);
      const ly = Math.round(cy + oy * r);
      const extent = Math.ceil(rr / step) * step;
      for (let y = -extent; y <= extent; y += step) {
        for (let x = -extent; x <= extent; x += step) {
          const nx = x / rr;
          let ny = y / rr;
          if (ny > 0) ny *= 1.45;
          const wobble = Math.sin(nx * 3.1 + fx * 8 + ox) * 0.045;
          if (nx * nx + ny * ny > (0.92 + wobble) ** 2) continue;
          const band = y / rr + Math.sin(nx * 3.4 + fy) * 0.1;
          let shade = shades[2];
          if (band < -0.18) shade = shades[0];
          else if (band < 0.2) shade = shades[1];
          ctx.fillStyle = shade;
          ctx.fillRect(lx + x, ly + y, step, step);
        }
      }
    }
  }
}

function ditherDisc(size, inner, rgb) {
  const board = document.createElement("canvas");
  board.width = size;
  board.height = size;
  const ctx = board.getContext("2d");
  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const dist = Math.hypot(dx, dy) * 2;
      if (dist > 1) continue;
      const thresh = bayer[y % 4][x % 4] / 16;
      const glow = dist < inner ? 1 : 1 - (dist - inner) / (1 - inner);
      if (glow <= thresh) continue;
      const alpha = dist < inner ? 0.95 : 0.35 + glow * 0.6;
      ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return makeTex(board);
}

const haloTex = ditherDisc(48, 0.18, [255, 196, 110]);
const poolTex = ditherDisc(48, 0.08, [255, 170, 80]);
const wispTex = ditherDisc(16, 0.35, [255, 255, 255]);

const skyCanvas = document.createElement("canvas");
skyCanvas.width = 2;
skyCanvas.height = 2;
let skyTopColor = DEFAULT_TINT.skyTop;
let skyHorizonColor = DEFAULT_TINT.skyHorizon;
paintSky(skyCanvas, skyTopColor, skyHorizonColor);
const skyTex = makeTex(skyCanvas);
scene.background = skyTex;
const skyCount = document.getElementById("sky-count");

function syncSky(widthPx, heightPx) {
  const w = Math.max(2, widthPx);
  const h = Math.max(2, heightPx);
  if (skyCanvas.width === w && skyCanvas.height === h) return;
  skyCanvas.width = w;
  skyCanvas.height = h;
  paintSky(skyCanvas, skyTopColor, skyHorizonColor);
  skyTex.needsUpdate = true;
}

const ambient = new THREE.AmbientLight(DEFAULT_TINT.ambient, 0.48);
const hemi = new THREE.HemisphereLight(DEFAULT_TINT.hemiSky, DEFAULT_TINT.hemiGround, 0.38);
hemi.position.set(0, 6, 2);
const fill = new THREE.DirectionalLight(DEFAULT_TINT.fill, 0.32);
fill.position.set(-4, 7, 6);
scene.add(ambient, hemi, fill);

const BRICKS = {
  grey: makeBrick({
    mortar: "#8d8680",
    bricks: ["#8a8682", "#6e6a66", "#9a948e", "#5f5b58"],
  }, 5, 4),
  cream: makeBrick({
    mortar: "#c4a888",
    bricks: ["#e4c8a4", "#efd7b6", "#d7b48e", "#f3e2c8"],
  }, 5, 4),
  red: makeBrick({
    mortar: "#a06858",
    bricks: ["#c45a3c", "#d46a48", "#b04830", "#e07858"],
  }, 5, 4),
  orange: makeBrick({
    mortar: "#a87858",
    bricks: ["#d48448", "#e09458", "#c47038", "#efb070"],
  }, 5, 4),
};

const streetMat = new THREE.MeshLambertMaterial({ map: paintCobbles(), color: 0xffffff });
const ground = new THREE.Mesh(new THREE.BoxGeometry(32, 0.4, 9.2), streetMat);
ground.position.set(0, -0.2, 3.6);
scene.add(ground);
addBox(scene, 48, 0.52, 40, 0xe7eef6, 0, -0.17, 10);
addBox(scene, 20, 0.02, 0.09, 0xc5ced8, -0.9, 0.095, 6.7);
addBox(scene, 20, 0.02, 0.09, 0xc5ced8, 1.15, 0.095, 7.05);
addBox(scene, 26, 0.05, 0.08, 0xb7b0a6, -0.3, 0.08, 7.85);

function subtractIntervals(span, holes) {
  let segs = [span];
  for (const [a, b] of holes) {
    const next = [];
    for (const [s, e] of segs) {
      if (b <= s || a >= e) {
        next.push([s, e]);
        continue;
      }
      if (a > s) next.push([s, Math.min(a, e)]);
      if (b < e) next.push([Math.max(b, s), e]);
    }
    segs = next.filter(([s, e]) => e - s > 0.04);
  }
  return segs;
}

function fillBand(g, mat, x0, x1, y0, y1, holes) {
  if (y1 - y0 < 0.04) return;
  for (const [s, e] of subtractIntervals([x0, x1], holes)) {
    addBox(g, e - s, y1 - y0, 0.26, mat, (s + e) / 2, (y0 + y1) / 2, 0);
  }
}

function addSash(g, x, y, w, h) {
  const zFrame = 0.22;
  addBox(g, w, h, 0.05, 0x24180f, x, y, zFrame);
  const paneW = Math.max(0.04, w - 0.08);
  const paneH = Math.max(0.04, h - 0.08);
  const pane = new THREE.Mesh(boxGeo(paneW, paneH, 0.02), basic(GLASS));
  pane.position.set(x, y, zFrame + 0.05);
  g.add(pane);
  if (w > 0.2) {
    const curtainW = w * 0.22;
    addBox(g, curtainW, paneH * 0.92, 0.018, 0x9a3040, x - w * 0.28, y, zFrame + 0.075);
    addBox(g, curtainW, paneH * 0.92, 0.018, 0xf3e6d0, x + w * 0.28, y, zFrame + 0.075);
    addBox(g, 0.028, paneH, 0.016, 0x3a2a1c, x, y, zFrame + 0.09);
    addBox(g, paneW * 0.72, 0.026, 0.016, 0x3a2a1c, x, y, zFrame + 0.09);
  }
  addBox(g, w + 0.04, 0.035, 0.04, SNOW_CAP, x, y - h / 2 - 0.03, zFrame + 0.02);
}

function addWreath(g, x, y) {
  addBox(g, 0.16, 0.045, 0.03, 0x1c6b32, x, y, 0.18);
  addBox(g, 0.045, 0.16, 0.03, 0x1c6b32, x, y, 0.18);
  addBox(g, 0.07, 0.05, 0.03, 0xc4233a, x, y - 0.02, 0.21);
  addBox(g, 0.04, 0.04, 0.02, 0xf2c14b, x + 0.04, y + 0.02, 0.22);
}

function addAwning(g, win) {
  const y = win.bottom + win.h + 0.08;
  const span = win.w + 0.4;
  const stripes = 7;
  for (let i = 0; i < stripes; i += 1) {
    const color = i % 2 ? 0x8e2a3a : 0xf3e6d0;
    const slice = span / stripes;
    addBox(g, slice - 0.015, 0.045, 0.42, color, -span / 2 + (i + 0.5) * slice, y, 0.26);
  }
  for (let i = 0; i < 6; i += 1) {
    addBox(g, 0.09, 0.07, 0.07, 0x8e2a3a, -span / 2 + 0.18 + i * (span / 6), y - 0.06, 0.44);
  }
}

function addBow(g, win) {
  const top = win.bottom + win.h;
  const cy = win.bottom + win.h / 2;
  for (const side of [-1, 1]) {
    const x = side * (win.w / 2 - 0.035);
    addBox(g, 0.06, win.h, 0.08, 0xf4ead8, x, cy, 0.06);
  }
  addBox(g, win.w, 0.05, 0.08, 0xf4ead8, 0, top, 0.05);
  addBox(g, win.w, 0.05, 0.08, 0xe7d3bc, 0, win.bottom, 0.05);
}

function addTimberFront(g, win) {
  const top = win.bottom + win.h;
  addBox(g, 0.1, win.h + 0.2, 0.12, 0x4a301c, -win.w / 2 - 0.02, win.bottom + win.h / 2, 0.12);
  addBox(g, 0.1, win.h + 0.2, 0.12, 0x4a301c, win.w / 2 + 0.02, win.bottom + win.h / 2, 0.12);
  addBox(g, win.w + 0.24, 0.12, 0.12, 0x4a301c, 0, top + 0.02, 0.12);
  addBox(g, win.w + 0.1, 0.08, 0.1, 0x6b4a2c, 0, win.bottom, 0.1);
    const cells = 6;
  const cell = 0.14;
  const span = cells * cell;
  for (let i = 0; i < cells; i += 1) {
    const x = -span / 2 + cell / 2 + i * cell;
    addSash(g, x, top - 0.1, cell - 0.03, cell - 0.03);
  }
}

function addArch(g, win, brick) {
  const top = win.bottom + win.h;
  const wood = 0x3a2418;
  const cuts = [0.34, 0.24, 0.15, 0.08];
  cuts.forEach((inset, i) => {
    const h = 0.075;
    const y = top - h * 0.5 - i * h;
    addBox(g, inset, h + 0.012, 0.12, brick, -win.w / 2 + inset / 2, y, 0.1);
    addBox(g, inset, h + 0.012, 0.12, brick, win.w / 2 - inset / 2, y, 0.1);
    addBox(g, 0.035, h + 0.012, 0.04, wood, -win.w / 2 + inset + 0.01, y, 0.16);
    addBox(g, 0.035, h + 0.012, 0.04, wood, win.w / 2 - inset - 0.01, y, 0.16);
  });
  addBox(g, 0.045, win.h, 0.08, wood, -win.w / 2 + 0.02, win.bottom + win.h / 2, 0.1);
  addBox(g, 0.045, win.h, 0.08, wood, win.w / 2 - 0.02, win.bottom + win.h / 2, 0.1);
  addBox(g, win.w, 0.04, 0.08, wood, 0, win.bottom, 0.1);
  const spring = top - cuts.length * 0.075;
  addBox(g, 0.03, spring - win.bottom - 0.05, 0.03, wood, -0.18, (win.bottom + spring) / 2, 0.14);
  addBox(g, 0.03, spring - win.bottom - 0.05, 0.03, wood, 0.18, (win.bottom + spring) / 2, 0.14);
  addBox(g, win.w - 0.16, 0.03, 0.03, wood, 0, spring, 0.14);
  addBakery(g, win);
}

function addBakery(g, win) {
  const y = win.bottom + 0.1;
  const z = -0.22;
  addBox(g, win.w - 0.16, 0.035, 0.14, 0x6b4a2c, 0, y, z);
  addBox(g, 0.18, 0.07, 0.08, 0xe0b172, -0.32, y + 0.07, z);
  addBox(g, 0.14, 0.05, 0.07, 0xc4864a, -0.14, y + 0.055, z);
  addBox(g, 0.12, 0.09, 0.1, 0xfff6df, 0.08, y + 0.09, z);
  addBox(g, 0.08, 0.035, 0.08, 0xf2c14b, 0.08, y + 0.15, z);
  addBox(g, 0.025, 0.04, 0.025, 0xc4233a, 0.08, y + 0.19, z);
  addBox(g, 0.07, 0.05, 0.06, 0xd7a05a, 0.28, y + 0.055, z);
  addBox(g, 0.055, 0.04, 0.05, 0xe8c090, 0.36, y + 0.05, z);
  addBox(g, 0.05, 0.035, 0.045, 0xf0d2a4, 0.22, y + 0.045, z + 0.02);
}

function addLinenDisplay(g, win) {
  const z = -0.06;
  const base = win.bottom + 0.16;
  const piles = [
    [-0.46, [0xf7f1e6, 0xd5e4f4, 0xc4233a]],
    [-0.12, [0xf2c14b, 0xf7f1e6, 0x2a6adf]],
    [0.2, [0xf4e4ee, 0xf7f1e6, 0x8e2a3a]],
  ];
  for (const [x, colors] of piles) {
    colors.forEach((color, i) => {
      addBox(g, 0.24 - i * 0.02, 0.05, 0.12, color, x, base + i * 0.055, z);
    });
  }
  addBox(g, 0.03, 0.3, 0.03, 0x6b5344, 0.52, base + 0.18, z);
  addBox(g, 0.15, 0.2, 0.06, 0xf7e6ef, 0.52, base + 0.38, z);
  addBox(g, 0.045, 0.07, 0.04, 0xf7e6ef, 0.52, base + 0.5, z);
  addBox(g, 0.025, 0.3, 0.015, 0x2a6adf, -0.28, win.bottom + win.h - 0.22, z + 0.05);
  addBox(g, 0.025, 0.22, 0.015, 0xc4233a, 0.02, win.bottom + win.h - 0.18, z + 0.05);
  addBox(g, 0.025, 0.26, 0.015, 0xf2c14b, 0.16, win.bottom + win.h - 0.2, z + 0.05);
}

function addRoof(g, spec) {
  const w = spec.width;
  const h = spec.height;
  const d = SHOP_D;
  if (spec.roof === "gable") {
    const steps = 6;
    const peak = 0.7;
    for (let i = 0; i < steps; i += 1) {
      const t = (i + 1) / steps;
      const ww = w * (1 - t * 0.88);
      const yy = h + (i + 0.5) * (peak / steps);
      addBox(g, ww, peak / steps + 0.02, 0.24, spec.brick, 0, yy, 0.04);
      addBox(g, ww + 0.08, 0.045, 0.3, SNOW_CAP, 0, yy + 0.03, 0.02);
    }
    const left = addBox(g, w * 0.58, 0.05, d * 0.62, SNOW_CAP, -w * 0.16, h + 0.34, -d * 0.22);
    left.rotation.z = 0.42;
    const right = addBox(g, w * 0.58, 0.05, d * 0.62, SNOW_CAP, w * 0.16, h + 0.34, -d * 0.22);
    right.rotation.z = -0.42;
    for (let i = -4; i <= 4; i += 1) {
      addBox(g, 0.07, 0.06, 0.08, 0xf3e6d2, i * 0.28, h - 0.01, 0.14);
    }
  } else if (spec.roof === "stepped") {
    const layers = [
      [0, 0.08, w + 0.1],
      [-0.9, 0.24, w * 0.22],
      [0.9, 0.24, w * 0.22],
      [-0.38, 0.42, w * 0.26],
      [0.38, 0.42, w * 0.26],
      [0, 0.64, w * 0.2],
    ];
    for (const [x, rise, ww] of layers) {
      addBox(g, ww, 0.12, 0.28, spec.brick, x, h + rise, 0.02);
      addBox(g, ww + 0.04, 0.045, 0.34, SNOW_CAP, x, h + rise + 0.07, 0.02);
    }
    addBox(g, w + 0.08, 0.08, 0.16, 0x24304a, 0, h + 0.02, 0.1);
  } else if (spec.roof === "pitch") {
    addBox(g, w + 0.24, 0.12, 0.28, 0xe7d3bc, 0, h + 0.02, 0.08);
    addBox(g, w + 0.1, 0.06, 0.1, 0xc4a888, 0, h + 0.1, 0.16);
    const left = addBox(g, w * 0.58, 0.07, d + 0.15, 0x6a4030, -w * 0.2, h + 0.28, -d / 2);
    left.rotation.z = 0.32;
    const right = addBox(g, w * 0.58, 0.07, d + 0.15, 0x6a4030, w * 0.2, h + 0.28, -d / 2);
    right.rotation.z = -0.32;
    addBox(g, w * 0.36, 0.06, d * 0.4, SNOW_CAP, 0, h + 0.48, -d * 0.28);
  } else {
    addBox(g, w + 0.16, 0.1, 0.22, spec.cornice, 0, h - 0.02, 0.08);
    addBox(g, w + 0.26, 0.08, d + 0.2, 0xcbb8a4, 0, h + 0.06, -d / 2);
    addBox(g, w + 0.34, 0.07, d + 0.28, SNOW_CAP, 0, h + 0.14, -d / 2);
  }
}

function addChimneys(g, spec) {
  const extra = spec.roof === "gable" ? 0.95 : spec.roof === "stepped" ? 0.62 : spec.roof === "pitch" ? 0.55 : 0.36;
  for (const cx of spec.chimneys) {
    const top = spec.height + extra;
    addBox(g, 0.22, 0.34, 0.22, spec.brick, cx, top, -SHOP_D * 0.32);
    addBox(g, 0.28, 0.05, 0.28, SNOW_CAP, cx, top + 0.18, -SHOP_D * 0.32);
    addBox(g, 0.1, 0.06, 0.1, 0x2a2420, cx, top + 0.24, -SHOP_D * 0.32);
  }
}

const windowGlows = [];
function addWindowGlow(parent, w, h, d, color, x, y, z) {
  const mat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(boxGeo(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  windowGlows.push({ mat, color });
}

function buildShop(spec) {
  const g = new THREE.Group();
  g.position.set(spec.x, 0, 0);
  scene.add(g);
  const w = spec.width;
  const h = spec.height;
  const d = SHOP_D;
  const hw = w / 2;
  const win = spec.win;
  const door = spec.door;
  const winTop = win.bottom + win.h;
  const winCy = win.bottom + win.h / 2;
  const doorL = door.x - door.w / 2;
  const doorR = door.x + door.w / 2;
  const winL = -win.w / 2;
  const winR = win.w / 2;

  addBox(g, 0.14, h, d, spec.brick, -hw + 0.07, h / 2, -d / 2);
  addBox(g, 0.14, h, d, spec.brick, hw - 0.07, h / 2, -d / 2);
  addBox(g, w, h, 0.14, spec.brick, 0, h / 2, -d + 0.07);
  addBox(g, w - 0.24, 0.06, d - 0.3, 0x5c4636, 0, 0.04, -d / 2);

  fillBand(g, spec.brick, -hw, hw, 0, win.bottom, [[doorL, doorR]]);
  const midTop = Math.min(door.h, winTop);
  fillBand(g, spec.brick, -hw, hw, win.bottom, midTop, [[winL, winR], [doorL, doorR]]);
  if (door.h < winTop) fillBand(g, spec.brick, -hw, hw, door.h, winTop, [[winL, winR]]);
  fillBand(g, spec.brick, -hw, hw, winTop, h, []);

  addWindowGlow(g, win.w - 0.08, win.h - 0.08, 0.06, spec.glow, 0, winCy, -0.9);
  addWindowGlow(g, 0.06, win.h, d * 0.55, spec.glow, winL + 0.04, winCy, -d * 0.28);
  addWindowGlow(g, 0.06, win.h, d * 0.55, spec.glow, winR - 0.04, winCy, -d * 0.28);

  addBox(g, door.w - 0.04, door.h - 0.02, 0.08, spec.doorColor, door.x, door.h / 2, -0.22);
  addBox(g, 0.06, door.h, 0.28, spec.brick, doorL, door.h / 2, -0.06);
  addBox(g, 0.06, door.h, 0.28, spec.brick, doorR, door.h / 2, -0.06);
  addBox(g, door.w, 0.06, 0.28, spec.brick, door.x, door.h, -0.06);
  addBox(g, 0.04, 0.08, 0.02, 0xf2c14b, door.x + door.w * 0.28, door.h * 0.48, -0.16);
  addWreath(g, door.x - door.w * 0.12, door.h * 0.62);

  if (spec.front === "awning") {
    addAwning(g, win);
    addLinenDisplay(g, win);
  }
  if (spec.front === "bow") addBow(g, win);
  if (spec.front === "timber") addTimberFront(g, win);
  if (spec.front === "arch") addArch(g, win, spec.brick);

  const sashY = winTop + Math.min((h - winTop) * 0.58, (h - winTop) - 0.28);
  if (spec.front === "timber") {
    const cell = 0.22;
    const cols = 5;
    const span = cols * (cell + 0.04);
    for (let i = 0; i < cols; i += 1) {
      const x = -span / 2 + cell / 2 + i * (cell + 0.04);
      addSash(g, x, sashY, cell, cell);
    }
  } else {
    for (const sx of spec.sashes) addSash(g, sx, sashY, 0.34, 0.46);
  }

  addRoof(g, spec);
  addChimneys(g, spec);

  if (spec.hang) {
    const hx = spec.hang.x;
    const hy = spec.hang.y;
    addBox(g, 0.05, 0.05, 0.46, 0x2a2118, hx, hy + 0.34, 0.28);
    addBox(g, 0.46, 0.62, 0.05, 0x24180f, hx, hy, 0.5);
    addBox(g, 0.5, 0.04, 0.06, 0xe7c56a, hx, hy + 0.28, 0.54);
  } else if (spec.fasciaY) {
    addBox(g, 1.35, 0.28, 0.06, 0x24180f, 0, spec.fasciaY, 0.18);
    addBox(g, 1.42, 0.03, 0.05, 0xe7c56a, 0, spec.fasciaY + 0.13, 0.22);
  }

  return { group: g, winCy, win };
}

const toyShop = buildShop({
  x: -1.75,
  width: 3.4,
  height: 2.85,
  brick: BRICKS.red,
  cornice: 0xf3e6d2,
  glow: 0xffb067,
  doorColor: 0x4a3018,
  door: { x: 1.28, w: 0.42, h: 1.12 },
  front: "bow",
  roof: "gable",
  fasciaY: 1.88,
  win: { w: 2.15, h: 1.28, bottom: 0.32 },
  sashes: [-0.62, 0.05, 0.72],
  chimneys: [-0.85, 0.7],
});

const bookShop = buildShop({
  x: 1.75,
  width: 3.4,
  height: 2.6,
  brick: BRICKS.cream,
  cornice: 0x24304a,
  glow: 0xffd7a1,
  doorColor: 0x4a3018,
  door: { x: -1.28, w: 0.46, h: 1.16 },
  front: "timber",
  roof: "stepped",
  fasciaY: 1.78,
  win: { w: 1.9, h: 1.18, bottom: 0.36 },
  sashes: [],
  chimneys: [0.15],
});

buildShop({
  x: -5.15,
  width: 3.4,
  height: 2.42,
  brick: BRICKS.grey,
  cornice: 0xe7e0d4,
  glow: 0xffc98a,
  doorColor: 0x3a342c,
  door: { x: -1.22, w: 0.5, h: 1.08 },
  front: "awning",
  roof: "flat",
  fasciaY: 1.58,
  win: { w: 1.7, h: 1.02, bottom: 0.4 },
  sashes: [-0.55, 0.15, 0.8],
  chimneys: [-0.45],
});

buildShop({
  x: 5.15,
  width: 3.4,
  height: 3.0,
  brick: BRICKS.orange,
  cornice: 0xe7d3bc,
  glow: 0xffb15a,
  doorColor: 0x4a2818,
  door: { x: 0.98, w: 0.56, h: 1.22 },
  front: "arch",
  roof: "pitch",
  hang: { x: 1.05, y: 2.15 },
  win: { w: 1.2, h: 1.15, bottom: 0.36 },
  sashes: [-0.85, -0.2, 0.45],
  chimneys: [-0.7, 0.85],
});

function addParty(x, h) {
  addBox(scene, 0.028, h, 0.06, 0x120e0c, x, h / 2, 0.2);
  addBox(scene, 0.055, h - 0.1, 0.055, 0x3e3a36, x + 0.08, (h - 0.1) / 2 + 0.02, 0.24);
  addBox(scene, 0.1, 0.05, 0.08, 0x3e3a36, x + 0.12, 0.1, 0.28);
}
addParty(-3.45, 2.42);
addParty(0, 2.6);
addParty(3.45, 2.6);

function shopGoods(x, colors, y, z) {
  colors.forEach((color, i) => {
    addBox(scene, 0.14, 0.18 + (i % 3) * 0.05, 0.12, color, x + i * 0.18, y, z);
  });
}
shopGoods(-2.62, [0x1f8a4c, 0xf2c14b], 0.55, -0.55);

const signAnchors = [];
function trackSign(className, text, x, y, z) {
  const el = document.createElement("div");
  el.className = `shop-sign ${className}`;
  el.textContent = text;
  signRoot.appendChild(el);
  signAnchors.push({ el, world: new THREE.Vector3(x, y, z) });
}
trackSign("fell", "Linen", -5.15, 1.58, 0.24);
trackSign("cinzel", "Toys", -1.75, 1.88, 0.24);
trackSign("playfair", "Books", 1.75, 1.78, 0.24);
trackSign("cinzel", "Baker", 6.2, 2.15, 0.56);

const toyBoard = document.createElement("canvas");
toyBoard.width = 320;
toyBoard.height = 184;
const toyTex = makeTex(toyBoard);
const toyMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(1.46, 0.96),
  new THREE.MeshBasicMaterial({ map: toyTex }),
);
toyMesh.position.set(-1.75, toyShop.winCy, -0.36);
scene.add(toyMesh);

const verseBoard = document.createElement("canvas");
verseBoard.width = 340;
verseBoard.height = 196;
const verseTex = makeTex(verseBoard);
const verseMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(1.55, 0.9),
  new THREE.MeshBasicMaterial({ map: verseTex }),
);
verseMesh.position.set(1.75, bookShop.winCy - 0.14, -0.36);
scene.add(verseMesh);

function addTree(x, z) {
  addBox(scene, 0.14, 0.08, 0.14, 0x4a3424, x, 0.06, z);
  addBox(scene, 0.11, 0.7, 0.11, 0x6b3e22, x, 0.4, z);
  const greens = [0x1d6a28, 0x217a2c, 0x2f8f34, 0x3cb043, 0x46c04c];
  for (let layer = 0; layer < 8; layer += 1) {
    const t = layer / 7;
    const y = 0.58 + layer * 0.155;
    const radius = 0.5 * (1 - t * 0.78);
    const count = Math.max(5, Math.round(radius * 26));
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + layer * 0.55;
      const size = 0.16;
      for (let ring = 0; ring < 2; ring += 1) {
        const reach = radius * (ring === 0 ? 0.48 : 1);
        const lx = x + Math.cos(angle) * reach;
        const lz = z + Math.sin(angle) * reach * 0.62;
        addBox(scene, size, 0.2, size * 0.9, greens[(i + layer + ring) % greens.length], lx, y, lz);
      }
      const tip = radius * 1.02;
      const tx = x + Math.cos(angle) * tip;
      const tz = z + Math.sin(angle) * tip * 0.62;
      addBox(scene, 0.1, 0.04, 0.09, SNOW_CAP, tx, y + 0.11, tz);
    }
  }
}
addTree(-5.9, 1.05);

function makeGlow(x, y, z, scale, color, bright) {
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: bright ? 0.95 : 0.8,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(x, y, z);
  halo.scale.set(scale, scale, 1);
  scene.add(halo);
  let bloom = null;
  if (bright) {
    const bloomMat = haloMat.clone();
    bloomMat.opacity = 0.5;
    bloom = new THREE.Sprite(bloomMat);
    bloom.position.set(x, y, z);
    bloom.scale.set(scale * 1.85, scale * 1.85, 1);
    scene.add(bloom);
  }
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: bright ? 0.62 : 0.4,
    side: THREE.DoubleSide,
  });
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(bright ? scale * 1.45 : scale * 1.15, bright ? scale * 0.9 : scale * 0.7),
    poolMat,
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, bright ? 0.12 : 0.11, z + 0.15);
  scene.add(pool);
  return { halo, bloom, pool };
}

function addLamp(x, z) {
  addBox(scene, 0.1, 1.15, 0.1, 0x2a2118, x, 0.58, z);
  addBox(scene, 0.08, 0.08, 0.08, 0x1a140e, x, 0.08, z);
  addBox(scene, 0.28, 0.05, 0.28, 0x1a140e, x, 1.16, z);
  const bulb = new THREE.Mesh(boxGeo(0.18, 0.24, 0.18), new THREE.MeshBasicMaterial({ color: 0xffc56a }));
  bulb.position.set(x, 1.34, z);
  scene.add(bulb);
  addBox(scene, 0.26, 0.05, 0.26, 0x1a140e, x, 1.5, z);
  const light = new THREE.PointLight(0xffb15a, 2.6, 8, 2);
  light.position.set(x, 1.34, z);
  scene.add(light);
  const glow = makeGlow(x, 1.34, z, 1.35, 0xffc56a, false);
  return { light, mat: bulb.material, phase: x * 1.3 + z, base: 2.6, halo: glow.halo, pool: glow.pool };
}

const lamps = [addLamp(-3.5, 1.15), addLamp(0, 1.25), addLamp(3.5, 1.15)];

const bulbs = [];
function addBulb(x, y, color) {
  const mat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(boxGeo(0.07, 0.07, 0.05), mat);
  mesh.position.set(x, y, 0.2);
  scene.add(mesh);
  bulbs.push({ mat, phase: x * 2 + y, base: color });
}
for (let i = 0; i < 8; i += 1) {
  addBulb(-2.7 + i * 0.22, 1.58, i % 2 ? 0x1f8a4c : 0xf2c14b);
}

function pivotBox(parent, w, h, d, color, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const mesh = new THREE.Mesh(boxGeo(w, h, d), basic(color));
  mesh.position.set(0, -h / 2, 0);
  group.add(mesh);
  parent.add(group);
  return group;
}

function addEyes(parent, y, z) {
  addBox(parent, 0.02, 0.02, 0.015, 0x1a120e, -0.03, y, z);
  addBox(parent, 0.02, 0.02, 0.015, 0x1a120e, 0.03, y, z);
  addBox(parent, 0.016, 0.018, 0.014, 0xd89078, 0, y - 0.028, z + 0.005);
  addBox(parent, 0.038, 0.01, 0.012, 0x8a4038, 0, y - 0.05, z);
}

function makeChild() {
  const g = new THREE.Group();
  const legL = pivotBox(g, 0.07, 0.18, 0.07, 0x1c2744, -0.05, 0.2, 0);
  const legR = pivotBox(g, 0.07, 0.18, 0.07, 0x1c2744, 0.05, 0.2, 0);
  addBox(g, 0.08, 0.05, 0.1, 0x141414, -0.05, 0.04, 0.02);
  addBox(g, 0.08, 0.05, 0.1, 0x141414, 0.05, 0.04, 0.02);
  addBox(g, 0.24, 0.22, 0.14, 0xd3203c, 0, 0.38, 0);
  addBox(g, 0.04, 0.04, 0.02, 0xf2c14b, 0, 0.4, 0.08);
  addBox(g, 0.04, 0.04, 0.02, 0xf2c14b, 0, 0.32, 0.08);
  addBox(g, 0.16, 0.06, 0.08, 0x1f8a4c, 0, 0.5, 0.06);
  addBox(g, 0.14, 0.12, 0.12, 0xf0b48a, 0, 0.56, 0.02);
  addEyes(g, 0.57, 0.09);
  addBox(g, 0.16, 0.06, 0.16, 0x8e1534, 0, 0.66, 0);
  addBox(g, 0.2, 0.04, 0.18, 0xf2c14b, 0, 0.7, 0);
  addBox(g, 0.06, 0.06, 0.06, 0xf0b48a, -0.14, 0.36, 0.04);
  addBox(g, 0.05, 0.04, 0.04, 0x6b2430, -0.14, 0.34, 0.07);
  addBox(g, 0.1, 0.1, 0.1, 0x1f8a4c, 0.16, 0.32, 0.04);
  g.position.set(-0.35, 0, 1.55);
  scene.add(g);
  return { group: g, legL, legR, baseX: -0.35, baseZ: 1.55, kind: "child" };
}

function makeLamplighter() {
  const g = new THREE.Group();
  const legL = pivotBox(g, 0.08, 0.22, 0.08, 0x24180f, -0.05, 0.24, 0);
  const legR = pivotBox(g, 0.08, 0.22, 0.08, 0x24180f, 0.05, 0.24, 0);
  addBox(g, 0.09, 0.05, 0.11, 0x141414, -0.05, 0.04, 0.02);
  addBox(g, 0.09, 0.05, 0.11, 0x141414, 0.05, 0.04, 0.02);
  addBox(g, 0.26, 0.32, 0.14, 0x1c2a4a, 0, 0.48, 0);
  addBox(g, 0.04, 0.04, 0.02, 0xd7c4a0, 0, 0.52, 0.08);
  addBox(g, 0.04, 0.04, 0.02, 0xd7c4a0, 0, 0.44, 0.08);
  addBox(g, 0.18, 0.07, 0.08, 0x8e2a3a, 0, 0.64, 0.05);
  addBox(g, 0.05, 0.12, 0.05, 0xc4a46a, 0.05, 0.56, 0.07);
  addBox(g, 0.14, 0.12, 0.12, 0xe8b08a, 0, 0.7, 0.02);
  addEyes(g, 0.72, 0.09);
  addBox(g, 0.18, 0.1, 0.16, 0x141414, 0, 0.84, 0);
  addBox(g, 0.22, 0.04, 0.2, 0x2a2118, 0, 0.9, 0.02);
  const arm = pivotBox(g, 0.06, 0.2, 0.06, 0x1c2a4a, 0.16, 0.56, 0);
  addBox(g, 0.06, 0.05, 0.05, 0xc4a46a, 0.16, 0.36, 0.02);
  g.position.set(0.45, 0, 1.6);
  scene.add(g);
  return { group: g, legL, legR, arm, baseX: 0.45, baseZ: 1.6, kind: "lamp" };
}

const figures = [makeChild(), makeLamplighter()];

function makeVendor(x, z) {
  const g = new THREE.Group();
  addBox(g, 0.08, 0.22, 0.08, 0x3a2a1c, -0.05, 0.14, 0);
  addBox(g, 0.08, 0.22, 0.08, 0x3a2a1c, 0.05, 0.14, 0);
  addBox(g, 0.1, 0.05, 0.12, 0x1a140e, -0.05, 0.04, 0.02);
  addBox(g, 0.1, 0.05, 0.12, 0x1a140e, 0.05, 0.04, 0.02);
  addBox(g, 0.28, 0.32, 0.16, 0x1f2f55, 0, 0.46, 0);
  addBox(g, 0.22, 0.24, 0.06, 0xefe2c8, 0, 0.4, 0.08);
  addBox(g, 0.035, 0.28, 0.1, 0xffc25a, 0.15, 0.46, 0.04);
  addBox(g, 0.2, 0.08, 0.1, 0x8e2a3a, 0, 0.64, 0.05);
  addBox(g, 0.07, 0.14, 0.06, 0xc4a46a, -0.02, 0.54, 0.08);
  addBox(g, 0.14, 0.12, 0.12, 0xe0a888, 0, 0.72, 0.02);
  addEyes(g, 0.74, 0.09);
  addBox(g, 0.16, 0.07, 0.14, 0x3a2a1c, 0, 0.84, 0);
  addBox(g, 0.24, 0.035, 0.18, 0x2a2118, 0, 0.8, 0.03);
  addBox(g, 0.06, 0.16, 0.06, 0x1f2f55, -0.16, 0.48, 0.04);
  addBox(g, 0.07, 0.05, 0.05, 0xe0a888, -0.16, 0.38, 0.06);
  addBox(g, 0.06, 0.03, 0.04, 0x5a4038, -0.16, 0.36, 0.08);
  addBox(g, 0.06, 0.14, 0.06, 0x1f2f55, 0.16, 0.5, 0);
  addBox(g, 0.07, 0.05, 0.05, 0xe0a888, 0.16, 0.4, 0.02);
  g.position.set(x, 0, z);
  scene.add(g);
}

function makeCustomer(x, z) {
  const g = new THREE.Group();
  addBox(g, 0.08, 0.2, 0.08, 0x2a3148, -0.04, 0.12, 0);
  addBox(g, 0.08, 0.2, 0.08, 0x2a3148, 0.04, 0.12, 0);
  addBox(g, 0.22, 0.26, 0.14, 0x1f4a38, 0, 0.4, 0);
  addBox(g, 0.12, 0.1, 0.12, 0xf0c2a0, 0, 0.6, 0.02);
  addEyes(g, 0.62, 0.09);
  addBox(g, 0.14, 0.08, 0.14, 0x6a3038, 0, 0.7, 0);
  addBox(g, 0.16, 0.05, 0.08, 0x8e2a3a, 0, 0.52, 0.06);
  addBox(g, 0.05, 0.12, 0.04, 0xc4a46a, 0.04, 0.44, 0.08);
  addBox(g, 0.16, 0.04, 0.16, 0x2a2118, 0, 0.76, 0.02);
  addBox(g, 0.08, 0.14, 0.06, 0xf7f1e4, 0.12, 0.32, 0.06);
  addBox(g, 0.06, 0.08, 0.06, 0xe7c56a, 0.12, 0.24, 0.08);
  g.position.set(x, 0, z);
  scene.add(g);
}

function makeBonnet(x, z) {
  const g = new THREE.Group();
  addBox(g, 0.07, 0.2, 0.07, 0x3a2a38, -0.04, 0.12, 0);
  addBox(g, 0.07, 0.2, 0.07, 0x3a2a38, 0.04, 0.12, 0);
  addBox(g, 0.22, 0.28, 0.14, 0x6a3048, 0, 0.4, 0);
  addBox(g, 0.16, 0.06, 0.08, 0x2a4a6a, 0, 0.54, 0.05);
  addBox(g, 0.05, 0.1, 0.04, 0xe7c56a, 0, 0.46, 0.08);
  addBox(g, 0.12, 0.1, 0.11, 0xf0c2a0, 0, 0.6, 0.02);
  addEyes(g, 0.62, 0.09);
  addBox(g, 0.18, 0.1, 0.14, 0xf2e6c8, 0, 0.72, -0.01);
  addBox(g, 0.16, 0.08, 0.04, 0xf2e6c8, 0, 0.66, 0.08);
  addBox(g, 0.04, 0.04, 0.02, 0xc4233a, 0, 0.66, 0.11);
  g.position.set(x, 0, z);
  scene.add(g);
}

function makeCartChild(x, z) {
  const g = new THREE.Group();
  addBox(g, 0.08, 0.22, 0.08, 0x24180f, -0.05, 0.13, 0);
  addBox(g, 0.08, 0.22, 0.08, 0x24180f, 0.05, 0.13, 0);
  addBox(g, 0.24, 0.26, 0.14, 0xc8323c, 0, 0.38, 0);
  addBox(g, 0.16, 0.06, 0.08, 0xf2c14b, 0, 0.5, 0.05);
  addBox(g, 0.14, 0.12, 0.12, 0xf0b48a, 0, 0.58, 0.02);
  addEyes(g, 0.6, 0.09);
  addBox(g, 0.17, 0.08, 0.16, 0x6a3030, 0, 0.7, 0);
  addBox(g, 0.07, 0.14, 0.05, 0xf7f1e4, 0.16, 0.32, 0.06);
  addBox(g, 0.05, 0.08, 0.05, 0xe7c56a, 0.16, 0.24, 0.08);
  g.position.set(x, 0, z);
  scene.add(g);
}

const cartX = 4.25;
const cartZ = 3.45;
const CART_GREEN = 0x1f7a4d;
const CART_GOLD = 0xf2c14b;
const CART_INK = 0x1a120e;
addBox(scene, 0.9, 0.32, 0.34, CART_INK, cartX, 0.42, cartZ - 0.06);
addBox(scene, 0.74, 0.22, 0.46, CART_GREEN, cartX, 0.42, cartZ + 0.05);
addBox(scene, 0.78, 0.028, 0.02, CART_GOLD, cartX, 0.54, cartZ + 0.29);
addBox(scene, 0.78, 0.028, 0.02, CART_GOLD, cartX, 0.3, cartZ + 0.29);
addBox(scene, 0.028, 0.24, 0.02, CART_GOLD, cartX - 0.37, 0.42, cartZ + 0.29);
addBox(scene, 0.028, 0.24, 0.02, CART_GOLD, cartX + 0.37, 0.42, cartZ + 0.29);
addBox(scene, 0.02, 0.18, 0.016, CART_GOLD, cartX, 0.42, cartZ + 0.3);
for (const [dx, dz] of [[-0.32, 0.16], [0.32, 0.16], [-0.32, -0.12], [0.32, -0.12]]) {
  addBox(scene, 0.1, 0.16, 0.07, CART_INK, cartX + dx, 0.12, cartZ + dz);
  addBox(scene, 0.045, 0.045, 0.08, CART_GOLD, cartX + dx, 0.12, cartZ + dz);
}
addBox(scene, 0.48, 0.05, 0.26, CART_INK, cartX, 0.64, cartZ + 0.04);
addBox(scene, 0.42, 0.028, 0.2, CART_GOLD, cartX, 0.67, cartZ + 0.06);
const coalMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
const coal = new THREE.Mesh(boxGeo(0.3, 0.045, 0.18), coalMat);
coal.position.set(cartX, 0.7, cartZ);
scene.add(coal);
const coalCore = new THREE.Mesh(boxGeo(0.12, 0.04, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
coalCore.position.set(cartX, 0.73, cartZ);
scene.add(coalCore);
addBox(scene, 0.06, 0.045, 0.05, 0x6a3e22, cartX - 0.1, 0.76, cartZ + 0.02);
addBox(scene, 0.05, 0.04, 0.045, 0x8a5430, cartX + 0.08, 0.75, cartZ - 0.02);
addBox(scene, 0.045, 0.035, 0.04, 0xc47a3a, cartX + 0.01, 0.755, cartZ + 0.05);
addBox(scene, 0.05, 0.95, 0.05, CART_INK, cartX, 1.15, cartZ - 0.02);
const canopyStripes = 7;
const canopySpan = 1.2;
const canopyY = 1.62;
for (let i = 0; i < canopyStripes; i += 1) {
  const color = i % 2 ? 0xc8323c : 0xf6efe0;
  const slice = canopySpan / canopyStripes;
  const x = cartX - canopySpan / 2 + (i + 0.5) * slice;
  addBox(scene, slice + 0.012, 0.04, 0.78, color, x, canopyY, cartZ);
  addBox(scene, slice * 0.7, 0.07, 0.1, color, x, canopyY - 0.05, cartZ + 0.36);
  addBox(scene, slice * 0.7, 0.07, 0.1, color, x, canopyY - 0.05, cartZ - 0.36);
}
addBox(scene, canopySpan + 0.04, 0.025, 0.03, CART_INK, cartX, canopyY - 0.04, cartZ + 0.4);
addBox(scene, canopySpan + 0.04, 0.025, 0.03, CART_INK, cartX, canopyY - 0.04, cartZ - 0.4);
addBox(scene, canopySpan * 0.9, 0.045, 0.66, SNOW_CAP, cartX, canopyY + 0.045, cartZ);
const signY = 1.28;
addBox(scene, 1.22, 0.22, 0.04, CART_INK, cartX - 0.05, signY, cartZ + 0.42);
addBox(scene, 1.12, 0.15, 0.025, 0xf3e2c0, cartX - 0.05, signY, cartZ + 0.45);
addBox(scene, 1.16, 0.02, 0.016, CART_GOLD, cartX - 0.05, signY + 0.09, cartZ + 0.47);
addBox(scene, 1.16, 0.02, 0.016, CART_GOLD, cartX - 0.05, signY - 0.09, cartZ + 0.47);
const coalGlow = makeGlow(cartX, 0.74, cartZ + 0.05, 1.15, 0xffc25a, true);
const vendorRim = new THREE.PointLight(0xffc25a, 1.7, 4.2, 2);
vendorRim.position.set(cartX - 0.2, 0.9, cartZ + 0.12);
scene.add(vendorRim);
makeVendor(cartX - 0.62, cartZ + 0.02);
makeCustomer(cartX + 0.66, cartZ + 0.18);
makeCartChild(cartX + 1.02, cartZ + 0.22);
makeBonnet(-3.85, 1.85);
trackSign("chestnut", "Hot Chestnuts", cartX - 0.05, signY, cartZ + 0.52);

function addShadow(parent, x, y, z, w, d) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({
      color: 0x243044,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
}
addShadow(scene, cartX, 0.105, cartZ, 1.15, 0.85);
addShadow(scene, cartX - 0.62, 0.105, cartZ + 0.02, 0.38, 0.26);
addShadow(scene, cartX + 0.66, 0.105, cartZ + 0.18, 0.34, 0.24);
addShadow(scene, cartX + 1.02, 0.105, cartZ + 0.22, 0.32, 0.24);
addShadow(scene, -3.85, 0.105, 1.85, 0.32, 0.22);
addShadow(figures[0].group, 0, 0.105, 0, 0.32, 0.22);
addShadow(figures[1].group, 0, 0.105, 0, 0.34, 0.24);

const wisps = [];
for (let i = 0; i < 4; i += 1) {
  const mat = new THREE.SpriteMaterial({
    map: wispTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
    color: 0xffffff,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.08, 0.08, 0.08);
  scene.add(sprite);
  wisps.push({ sprite, age: i * 0.22 });
}

const smokeTex = ditherDisc(8, 0.2, [196, 192, 186]);
const chimneySmoke = [
  { x: -2.6, y: 4.12, z: -0.5 },
  { x: 6.0, y: 3.84, z: -0.5 },
];
const smokes = [];
for (const src of chimneySmoke) {
  for (let i = 0; i < 3; i += 1) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.2,
      color: 0xc8c2ba,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.06, 0.08, 1);
    scene.add(sprite);
    smokes.push({ sprite, src, age: i * 0.34 });
  }
}

function stepSmoke(dt, calm) {
  for (const puff of smokes) {
    if (!calm) puff.age += dt * 0.18;
    const t = puff.age % 1;
    puff.sprite.position.set(
      puff.src.x + Math.sin(t * 6.2) * 0.035,
      puff.src.y + 0.06 + t * 0.48,
      puff.src.z,
    );
    puff.sprite.material.opacity = (1 - t) * 0.28;
    puff.sprite.scale.set(0.045 + t * 0.05, 0.06 + t * 0.07, 1);
  }
}

const CONFETTI_COUNT = 84;
const confettiPos = new Float32Array(CONFETTI_COUNT * 3);
const confettiColor = new Float32Array(CONFETTI_COUNT * 3);
const confettiBits = [];
const confettiPalette = [
  [0.78, 0.196, 0.235],
  [0.949, 0.757, 0.294],
  [0.122, 0.541, 0.298],
  [0.965, 0.937, 0.878],
  [0.165, 0.416, 0.875],
];
for (let i = 0; i < CONFETTI_COUNT; i += 1) {
  const color = confettiPalette[i % confettiPalette.length];
  confettiColor[i * 3] = color[0];
  confettiColor[i * 3 + 1] = color[1];
  confettiColor[i * 3 + 2] = color[2];
  confettiBits.push({
    x: -6 + (i % 12) * 1.15,
    y: 2.4 + (i % 5) * 0.45,
    z: 0.6 + (i % 7) * 0.35,
    vx: ((i % 5) - 2) * 0.35,
    vy: 1.1 + (i % 4) * 0.35,
  });
}
const confettiGeo = new THREE.BufferGeometry();
confettiGeo.setAttribute("position", new THREE.BufferAttribute(confettiPos, 3));
confettiGeo.setAttribute("color", new THREE.BufferAttribute(confettiColor, 3));
const confetti = new THREE.Points(
  confettiGeo,
  new THREE.PointsMaterial({
    size: 0.11,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  }),
);
confetti.frustumCulled = false;
confetti.visible = false;
scene.add(confetti);

let burstStartedAt = null;
let burstFinished = false;
const BURST_MS = 4000;

function burstAmount(now, off, calm) {
  if (!off || calm) return 0;
  if (burstFinished) return 0;
  if (burstStartedAt == null) burstStartedAt = now;
  const t = (now - burstStartedAt) / BURST_MS;
  if (t >= 1) {
    burstFinished = true;
    return 0;
  }
  return 1 - t;
}

function stepWindows(burst) {
  const lift = new THREE.Color(0xfff1c9);
  for (const glow of windowGlows) {
    glow.mat.color.setHex(glow.color);
    if (burst > 0) glow.mat.color.lerp(lift, burst * 0.5);
  }
}

function stepConfetti(burst) {
  confetti.visible = burst > 0;
  if (burst <= 0) return;
  const fallen = 1 - burst;
  for (let i = 0; i < CONFETTI_COUNT; i += 1) {
    const bit = confettiBits[i];
    confettiPos[i * 3] = bit.x + bit.vx * fallen * 1.6;
    confettiPos[i * 3 + 1] = bit.y + 1.1 * (1 - fallen) - bit.vy * fallen * 2.4;
    confettiPos[i * 3 + 2] = bit.z;
  }
  confettiGeo.attributes.position.needsUpdate = true;
  confetti.material.opacity = Math.min(1, burst * 1.4);
}

addBox(scene, 0.22, 0.42, 0.22, 0x9a2030, -4.55, 0.24, 1.7);
addBox(scene, 0.26, 0.05, 0.26, 0x1a120e, -4.55, 0.48, 1.7);

const SNOW_COUNT = 420;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowSpeed = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i += 1) {
  snowPos[i * 3] = (Math.random() - 0.5) * 20;
  snowPos[i * 3 + 1] = Math.random() * 6.5;
  snowPos[i * 3 + 2] = -1 + Math.random() * 12;
  snowSpeed[i] = 0.22 + Math.random() * 0.45;
}
snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
const flakeCanvas = document.createElement("canvas");
flakeCanvas.width = 4;
flakeCanvas.height = 4;
{
  const ctx = flakeCanvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(1, 0, 2, 4);
  ctx.fillRect(0, 1, 4, 2);
}
const snowMat = new THREE.PointsMaterial({
  color: DEFAULT_TINT.snow,
  size: 0.12,
  map: makeTex(flakeCanvas),
  transparent: true,
  alphaTest: 0.4,
  depthWrite: false,
  opacity: DEFAULT_TINT.flake,
});
const snow = new THREE.Points(snowGeo, snowMat);
snow.frustumCulled = false;
scene.add(snow);

let lampScale = 1;
let fallScale = 1;
let tintLabel = DEFAULT_TINT.label;
let reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
  reduceMotion = event.matches;
});

function applyTint(tint) {
  tintLabel = tint.label;
  lampScale = tint.lamp;
  fallScale = tint.fall;
  ambient.color.set(tint.ambient);
  hemi.color.set(tint.hemiSky);
  hemi.groundColor.set(tint.hemiGround);
  fill.color.set(tint.fill);
  snowMat.color.set(tint.snow);
  snowMat.opacity = tint.flake;
  skyTopColor = tint.skyTop;
  skyHorizonColor = tint.skyHorizon;
  paintSky(skyCanvas, skyTopColor, skyHorizonColor);
  skyTex.needsUpdate = true;
  renderer.setClearColor(tint.skyTop);
  scene.fog = tint.fog ? new THREE.FogExp2(tint.fog, tint.fogDensity) : null;
}

function placeSigns() {
  camera.updateMatrixWorld();
  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  for (const sign of signAnchors) {
    const v = sign.world.clone().project(camera);
    if (v.z < -1 || v.z > 1) {
      sign.el.style.visibility = "hidden";
      continue;
    }
    sign.el.style.visibility = "visible";
    sign.el.style.left = `${(v.x * 0.5 + 0.5) * width}px`;
    sign.el.style.top = `${(-v.y * 0.5 + 0.5) * height}px`;
    const dist = camera.position.distanceTo(sign.world);
    const scale = THREE.MathUtils.clamp(12.2 / dist, 0.55, 1.7);
    sign.el.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }
}

function frameCamera() {
  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  const aspect = width / height;
  const portrait = aspect < 1;
  camera.aspect = aspect;
  if (portrait) {
    const cam = new THREE.Vector3(-0.15, 1.22, 16);
    camera.position.copy(cam);
    const look = new THREE.Vector3(-0.15, 3.35, -0.2);
    const fit = [
      new THREE.Vector3(-7.35, 1.5, 0.3),
      new THREE.Vector3(7.55, 2.5, 0.35),
      new THREE.Vector3(-6.6, 1.9, 1.2),
      new THREE.Vector3(cartX - 0.85, 1.5, cartZ + 0.55),
      new THREE.Vector3(cartX + 0.85, 1.65, cartZ + 0.5),
    ];
    for (let pass = 0; pass < 6; pass += 1) {
      camera.lookAt(look);
      camera.updateMatrixWorld();
      const camRight = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      let maxTan = 0.2;
      for (const point of fit) {
        const rel = point.clone().sub(cam);
        const depth = rel.dot(forward);
        if (depth < 0.3) continue;
        maxTan = Math.max(maxTan, Math.abs(rel.dot(camRight)) / depth);
      }
      const hFov = 2 * Math.atan(maxTan / 0.8);
      const vFov = 2 * Math.atan(Math.tan(hFov / 2) / aspect);
      camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vFov), 32, 100);
      camera.updateProjectionMatrix();
      const roofN = new THREE.Vector3(0.2, 2.95, 0.2).project(camera).y;
      const snowN = new THREE.Vector3(0.2, 0.08, 3.4).project(camera).y;
      let delta = (roofN - (-0.62)) * 3.2;
      if (snowN < -0.9) delta += (snowN + 0.9) * 4;
      if (Math.abs(delta) < 0.03) break;
      look.y += delta;
    }
    camera.lookAt(look);
  } else {
    // Same yaw and pitch as dfc78b7, pulled back and recentered so the row fits.
    camera.fov = 38;
    const look = new THREE.Vector3(-1.25 + 2.2, 1.9, -0.28);
    const offset = new THREE.Vector3(2.6, -0.48, 8.98).multiplyScalar(1.38);
    camera.position.copy(look).add(offset);
    camera.lookAt(look);
  }
  camera.updateProjectionMatrix();
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  const bufW = Math.max(80, Math.round((width * dpr) / PIXEL));
  const bufH = Math.max(80, Math.round((height * dpr) / PIXEL));
  renderer.setPixelRatio(1);
  renderer.setSize(bufW, bufH, false);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  syncSky(bufW, bufH);
  if (skyCount) skyCount.hidden = !portrait;
  placeSigns();
}

let frozenNow = null;
const queryTime = new URLSearchParams(window.location.search).get("t");
if (queryTime) {
  const parsed = Date.parse(queryTime);
  if (!Number.isNaN(parsed)) frozenNow = parsed;
}

function currentNow() {
  return frozenNow == null ? Date.now() : frozenNow;
}

let shownSecond = null;
let shownDate = null;
let lastSpokenMinute = null;
let latest = null;

function paintSkyCount(cd) {
  if (!skyCount) return;
  if (cd.off) {
    skyCount.innerHTML = `<div class="sky-off">You're off!</div>`;
    return;
  }
  const cells = [
    [cd.days, "Days"],
    [cd.hours, "Hours"],
    [cd.minutes, "Mins"],
    [cd.seconds, "Secs"],
  ];
  skyCount.innerHTML = cells
    .map(([n, label]) => `<div class="sky-cell"><div class="sky-num">${String(n).padStart(2, "0")}</div><div class="sky-label">${label}</div></div>`)
    .join("");
}

function refreshBoards(force) {
  const now = currentNow();
  const second = Math.floor(now / 1000);
  const cd = describeCountdown(now, TARGET_MS);
  const verse = verseForInstant(now);
  latest = { cd, verse, now };
  if (force || second !== shownSecond) {
    shownSecond = second;
    paintCountdown(toyBoard, cd);
    toyTex.needsUpdate = true;
    paintSkyCount(cd);
  }
  if (verse.dateKey !== shownDate) {
    shownDate = verse.dateKey;
    paintVerse(verseBoard, verse);
    verseTex.needsUpdate = true;
  }
  const minuteKey = cd.off ? `off-${verse.dateKey}` : `${cd.days}-${cd.hours}-${cd.minutes}-${verse.dateKey}`;
  readout.dataset.off = cd.off ? "1" : "0";
  readout.dataset.days = String(cd.days);
  readout.dataset.hours = String(cd.hours);
  readout.dataset.minutes = String(cd.minutes);
  readout.dataset.seconds = String(cd.seconds);
  readout.dataset.ref = verse.ref;
  readout.dataset.verse = verse.text;
  readout.dataset.date = verse.dateKey;
  if (minuteKey !== lastSpokenMinute) {
    lastSpokenMinute = minuteKey;
    readout.textContent = spokenCountdown(cd, verse);
  }
}

function stepSnow(dt, time, burst) {
  const fall = fallScale * (burst > 0 ? 1 + burst * 0.8 : 1);
  const sway = burst > 0 ? 0.34 : 0.2;
  for (let i = 0; i < SNOW_COUNT; i += 1) {
    const i3 = i * 3;
    snowPos[i3 + 1] -= snowSpeed[i] * fall * dt;
    snowPos[i3] += Math.sin(time * 0.55 + i * 0.37) * sway * dt;
    snowPos[i3 + 2] += Math.cos(time * 0.32 + i * 0.21) * 0.05 * dt;
    if (snowPos[i3 + 1] < 0) {
      snowPos[i3 + 1] = 5.4 + Math.random();
      snowPos[i3] = (Math.random() - 0.5) * 20;
      snowPos[i3 + 2] = -1 + Math.random() * 12;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;
}

function stepLamps(time, calm) {
  for (const lamp of lamps) {
    const warmth = calm ? 0.72 : 0.5 + 0.5 * Math.sin(time * 0.45 + lamp.phase);
    const flicker = calm ? 1 : 0.88 + Math.sin(time * 1.6 + lamp.phase) * 0.07 + Math.sin(time * 8.2 + lamp.phase) * 0.04;
    const r = 1;
    const g = 0.55 + warmth * 0.28;
    const b = 0.14 + (1 - warmth) * 0.2;
    lamp.light.color.setRGB(r, g, b);
    lamp.mat.color.setRGB(r, Math.min(1, g + 0.08), b * 0.7);
    lamp.light.intensity = lamp.base * flicker * lampScale;
    lamp.halo.material.opacity = 0.55 * flicker;
    lamp.pool.material.opacity = 0.42 * flicker;
  }
  const coalFlicker = calm ? 1 : 0.82 + Math.sin(time * 6.4) * 0.12 + Math.sin(time * 2.2) * 0.06;
  coalMat.color.setRGB(1, 0.58 + 0.14 * coalFlicker, 0.2);
  coalGlow.halo.material.opacity = 0.9 * coalFlicker;
  coalGlow.bloom.material.opacity = 0.45 * coalFlicker;
  coalGlow.pool.material.opacity = 0.55 * coalFlicker;
  vendorRim.intensity = 1.65 * coalFlicker;
}

function stepWisps(dt, calm) {
  for (const wisp of wisps) {
    if (!calm) wisp.age += dt * 0.35;
    const t = wisp.age % 1;
    wisp.sprite.position.set(cartX + 0.05, 0.8 + t * 0.48, cartZ + 0.04);
    wisp.sprite.material.opacity = (1 - t) * 0.5;
    wisp.sprite.scale.setScalar(0.08 + t * 0.08);
  }
}

function stepFigures(time, calm) {
  for (const figure of figures) {
    if (calm) {
      figure.group.position.set(figure.baseX, 0, figure.baseZ);
      figure.legL.rotation.x = 0;
      figure.legR.rotation.x = 0;
      if (figure.arm) figure.arm.rotation.z = -0.15;
      continue;
    }
    if (figure.kind === "child") {
      figure.group.position.set(
        figure.baseX + Math.sin(time * 0.45) * 0.18,
        Math.abs(Math.sin(time * 4.2)) * 0.03,
        figure.baseZ,
      );
      figure.legL.rotation.x = Math.sin(time * 4.2) * 0.4;
      figure.legR.rotation.x = Math.sin(time * 4.2 + Math.PI) * 0.4;
    } else {
      figure.group.position.set(figure.baseX, 0, figure.baseZ);
      figure.legL.rotation.x = 0;
      figure.legR.rotation.x = 0;
      figure.arm.rotation.z = -0.3 + Math.sin(time * 0.8) * 0.2;
    }
  }
}

function stepBulbs(time, off, calm, burst) {
  for (const bulb of bulbs) {
    let gain = 0.55;
    if (off && calm) gain = 1;
    else if (off && burst > 0) gain = 0.9 + 0.55 * Math.sin(time * 11 + bulb.phase);
    else if (off) gain = 0.55 + 0.45 * Math.sin(time * 3 + bulb.phase);
    bulb.mat.color.setHex(bulb.base).multiplyScalar(Math.min(1.35, Math.max(0.25, gain)));
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const time = now / 1000;
  const dt = Math.min(0.05, (now - (animate.last || now)) / 1000);
  animate.last = now;
  const off = latest ? latest.cd.off : false;
  const burst = burstAmount(now, off, reduceMotion);
  if (!reduceMotion) stepSnow(dt, time, burst);
  stepLamps(time, reduceMotion);
  stepWisps(dt, reduceMotion);
  stepSmoke(dt, reduceMotion);
  stepFigures(time, reduceMotion);
  stepBulbs(time, off, reduceMotion, burst);
  stepWindows(burst);
  stepConfetti(burst);
  refreshBoards(false);
  placeSigns();
  renderer.render(scene, camera);
}
animate.last = 0;

frameCamera();
refreshBoards(true);
requestAnimationFrame(animate);
window.addEventListener("resize", frameCamera);

loadWeather();

async function loadWeather() {
  const url = "https://api.open-meteo.com/v1/forecast?latitude=43.10&longitude=-81.15&current=temperature_2m,weather_code,cloud_cover&timezone=America%2FToronto";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    applyTint(tintFromWeather(data.current));
  } catch {
    applyTint(tintFromWeather(null));
  } finally {
    clearTimeout(timer);
  }
}

window.__highStreet = {
  targetMs: TARGET_MS,
  snapshot() {
    return {
      camera: {
        position: camera.position.toArray(),
        quaternion: camera.quaternion.toArray(),
      },
      snow: Array.from(snowPos.slice(0, 6)),
      lamp: lamps[0].light.color.getHexString(),
      lampIntensity: lamps[0].light.intensity,
      weather: tintLabel,
      reduced: reduceMotion,
      off: latest ? latest.cd.off : null,
      verse: latest ? latest.verse.ref : null,
    };
  },
};
