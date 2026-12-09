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
const SERIF = '"Liberation Serif", "DejaVu Serif", "Noto Serif", Georgia, serif';
const PIXEL = 2;

const canvas = document.getElementById("view");
const readout = document.getElementById("readout");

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
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 90);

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

function makeTex(source, nearest) {
  const tex = new THREE.CanvasTexture(source);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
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

function paintSign(label) {
  const board = document.createElement("canvas");
  board.width = 128;
  board.height = 32;
  const ctx = board.getContext("2d");
  ctx.fillStyle = "#2a2118";
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = "#f2c14b";
  ctx.fillRect(0, 0, 128, 4);
  ctx.fillRect(0, 28, 128, 4);
  ctx.font = `bold 18px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff6df";
  ctx.fillText(label, 64, 16);
  return makeTex(board, true);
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
  const tex = makeTex(board, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return new THREE.MeshBasicMaterial({ map: tex });
}

function paintCobbles() {
  const board = document.createElement("canvas");
  board.width = 32;
  board.height = 32;
  const ctx = board.getContext("2d");
  const stones = ["#8d847c", "#9a9088", "#7e756e", "#a89c92", "#6e6762"];
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      const ox = (y % 2) * 4;
      ctx.fillStyle = stones[(x + y) % stones.length];
      ctx.fillRect((x * 8 + ox) % 32, y * 8, 7, 7);
      ctx.fillStyle = "#d5dde6";
      ctx.fillRect((x * 8 + ox) % 32, y * 8, 7, 2);
    }
  }
  const tex = makeTex(board, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 6);
  return tex;
}

function paintSky(board, top, horizon) {
  const ctx = board.getContext("2d");
  const w = board.width;
  const h = board.height;
  const sky = new THREE.Color(top);
  const haze = new THREE.Color(horizon);
  const bands = 6;
  for (let i = 0; i < bands; i += 1) {
    const color = sky.clone().lerp(haze, i / (bands - 1) * 0.45);
    ctx.fillStyle = `#${color.getHexString()}`;
    const y = Math.floor((i * h) / bands);
    const next = Math.floor(((i + 1) * h) / bands);
    ctx.fillRect(0, y, w, next - y + 1);
  }
  ctx.fillStyle = "#f7fbff";
  const clouds = [
    [2, 4, 14, 6],
    [20, 3, 16, 7],
    [36, 8, 10, 5],
    [8, 14, 12, 5],
    [24, 16, 14, 6],
    [40, 18, 8, 4],
  ];
  for (const [x, y, cw, ch] of clouds) {
    ctx.fillStyle = "#e7eef6";
    ctx.fillRect(x, y, cw, ch);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + 1, y + 1, Math.max(2, cw - 4), Math.max(2, ch - 3));
  }
}

const skyCanvas = document.createElement("canvas");
skyCanvas.width = 48;
skyCanvas.height = 32;
paintSky(skyCanvas, DEFAULT_TINT.skyTop, DEFAULT_TINT.skyHorizon);
const skyTex = makeTex(skyCanvas, true);
scene.background = skyTex;

const ambient = new THREE.AmbientLight(DEFAULT_TINT.ambient, 0.72);
const hemi = new THREE.HemisphereLight(DEFAULT_TINT.hemiSky, DEFAULT_TINT.hemiGround, 0.55);
hemi.position.set(0, 6, 2);
const fill = new THREE.DirectionalLight(DEFAULT_TINT.fill, 0.7);
fill.position.set(-3, 6, 8);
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
addBox(scene, 26, 0.08, 6.4, 0xe7eef6, -0.3, 0.05, 3.3);
addBox(scene, 26, 0.1, 0.16, 0x4a4038, -0.3, 0.1, 6.45);

const SHOP_H = 2.42;
const SHOP_D = 1.7;

function buildShop(spec) {
  const g = new THREE.Group();
  g.position.set(spec.x, 0, 0);
  scene.add(g);
  const w = spec.width;
  const h = SHOP_H;
  const d = SHOP_D;
  const hw = w / 2;
  const win = spec.win;
  const winCy = win.bottom + win.h / 2;
  const pier = (w - win.w) / 2;
  const upperBottom = win.bottom + win.h;
  const upperH = h - upperBottom;

  addBox(g, 0.16, h, d, spec.brick, -hw + 0.08, h / 2, -d / 2);
  addBox(g, 0.16, h, d, spec.brick, hw - 0.08, h / 2, -d / 2);
  addBox(g, w, h, 0.14, spec.brick, 0, h / 2, -d + 0.07);
  addBox(g, w - 0.2, 0.08, d - 0.2, 0x6d5844, 0, 0.04, -d / 2);
  addBox(g, w, win.bottom, 0.2, spec.brick, 0, win.bottom / 2, -0.08);
  addBox(g, w, upperH, 0.2, spec.brick, 0, upperBottom + upperH / 2, -0.08);
  addBox(g, pier, win.h, 0.42, spec.brick, -hw + pier / 2, winCy, 0.02);
  addBox(g, pier, win.h, 0.42, spec.brick, hw - pier / 2, winCy, 0.02);
  addBox(g, win.w + 0.08, 0.14, 0.1, spec.fascia, 0, upperBottom - 0.02, 0.06);
  addBox(g, w + 0.16, 0.12, 0.22, 0xefe6d8, 0, h - 0.04, 0.02);
  addBox(g, w + 0.24, 0.1, d + 0.2, 0xe7d3bc, 0, h + 0.06, -d / 2);
  addBox(g, w + 0.32, 0.08, d + 0.28, 0xf7fbff, 0, h + 0.14, -d / 2);
  addBox(g, win.w + 0.12, 0.08, 0.16, 0xf7fbff, 0, win.bottom + 0.01, 0.06);

  addBox(g, win.w - 0.12, win.h - 0.1, 0.08, spec.interior, 0, winCy, -d + 0.28);
  addBox(g, 0.08, win.h - 0.05, d * 0.72, spec.interior, -win.w / 2 + 0.06, winCy, -d * 0.38);
  addBox(g, 0.08, win.h - 0.05, d * 0.72, spec.interior, win.w / 2 - 0.06, winCy, -d * 0.38);

  const sashY = upperBottom + Math.min(upperH * 0.62, upperH - 0.28);
  for (const sx of spec.sashes) {
    addBox(g, 0.36, 0.42, 0.12, 0x2c241c, sx, sashY, 0.04);
    const pane = new THREE.Mesh(boxGeo(0.24, 0.36, 0.04), new THREE.MeshBasicMaterial({ color: spec.glass }));
    pane.position.set(sx, sashY, 0.08);
    g.add(pane);
    addBox(g, 0.4, 0.05, 0.06, 0xf7fbff, sx, sashY - 0.28, 0.1);
  }

  for (const cx of spec.chimneys) {
    addBox(g, 0.26, 0.32, 0.26, spec.brick, cx, h + 0.28, -d * 0.42);
    addBox(g, 0.32, 0.05, 0.32, 0xf7fbff, cx, h + 0.46, -d * 0.42);
  }

  if (spec.sign) {
    const mat = new THREE.MeshBasicMaterial({ map: paintSign(spec.sign) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.26), mat);
    sign.position.set(0, upperBottom + 0.02, 0.14);
    g.add(sign);
  }

  if (spec.doorSide) {
    const doorX = spec.doorSide * (win.w / 2 + pier * 0.15);
    addBox(g, Math.min(0.4, pier - 0.08), 0.78, 0.08, spec.door, doorX, 0.48, 0.06);
    addBox(g, 0.1, 0.08, 0.04, 0x1f8a4c, doorX, 0.72, 0.12);
    addBox(g, 0.08, 0.08, 0.04, 0xc4233a, doorX + 0.08, 0.66, 0.12);
  }

  return { group: g, winCy, win };
}

const toyShop = buildShop({
  x: -1.75,
  width: 3.4,
  brick: BRICKS.red,
  fascia: 0x1f8a4c,
  interior: 0x6a1830,
  door: 0x3d2918,
  doorSide: -1,
  glass: 0xf0d8a8,
  sign: "TOYS",
  win: { w: 2.25, h: 1.32, bottom: 0.34 },
  sashes: [-0.7, 0, 0.7],
  chimneys: [-0.9, 0.7],
});

const bookShop = buildShop({
  x: 1.75,
  width: 3.4,
  brick: BRICKS.cream,
  fascia: 0x24308a,
  interior: 0x1c2048,
  door: 0x4a3018,
  doorSide: 1,
  glass: 0xf3e2c0,
  sign: "BOOKS",
  win: { w: 2.25, h: 1.32, bottom: 0.34 },
  sashes: [-0.7, 0, 0.7],
  chimneys: [0.85],
});

buildShop({
  x: -5.15,
  width: 3.4,
  brick: BRICKS.grey,
  fascia: 0x5c534c,
  interior: 0x3a3438,
  door: 0x2e2824,
  doorSide: -1,
  glass: 0xd9c8a8,
  sign: "LINEN",
  win: { w: 2.15, h: 1.22, bottom: 0.38 },
  sashes: [-0.62, 0.15, 0.85],
  chimneys: [-0.6],
});

buildShop({
  x: 5.15,
  width: 3.4,
  brick: BRICKS.orange,
  fascia: 0x2a4f86,
  interior: 0x6a3418,
  door: 0x3a2418,
  doorSide: 1,
  glass: 0xf0c890,
  sign: "BAKER",
  win: { w: 2.15, h: 1.22, bottom: 0.38 },
  sashes: [-0.7, 0, 0.7],
  chimneys: [0.8],
});

function shopGoods(x, colors, y, z) {
  colors.forEach((color, i) => {
    addBox(scene, 0.16, 0.22 + (i % 3) * 0.06, 0.14, color, x + i * 0.2, y, z);
  });
}

shopGoods(-2.55, [0x1f8a4c, 0xf2c14b, 0xc4233a], 0.78, -0.55);
shopGoods(-0.85, [0x2a6adf, 0xf2c14b, 0x1f8a4c], 0.76, -0.5);
shopGoods(0.85, [0x8e1534, 0x1f8a4c, 0xf2c14b, 0x24308a], 0.86, -0.55);
shopGoods(2.7, [0xc4233a, 0xe0b172, 0x2a6adf], 0.78, -0.5);
shopGoods(4.7, [0xf2d2a2, 0xe0b172, 0xc4864a], 0.72, -0.45);
shopGoods(-5.5, [0xc4233a, 0x1f8a4c, 0x2a6adf], 0.78, -0.5);

const toyBoard = document.createElement("canvas");
toyBoard.width = 320;
toyBoard.height = 184;
const toyTex = makeTex(toyBoard, true);
const toyMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(1.72, 1.02),
  new THREE.MeshBasicMaterial({ map: toyTex }),
);
toyMesh.position.set(-1.75, toyShop.winCy, -0.42);
scene.add(toyMesh);

const verseBoard = document.createElement("canvas");
verseBoard.width = 340;
verseBoard.height = 196;
const verseTex = makeTex(verseBoard, true);
const verseMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(1.78, 1.05),
  new THREE.MeshBasicMaterial({ map: verseTex }),
);
verseMesh.position.set(1.75, bookShop.winCy, -0.42);
scene.add(verseMesh);

function addTree(x, z) {
  addBox(scene, 0.28, 0.55, 0.28, 0x6b3e22, x, 0.28, z);
  addBox(scene, 0.34, 0.22, 0.34, 0x5a4630, x, 0.62, z);
  const blobs = [
    [0, 1.05, 0.05, 0.85, 0x2f8f34],
    [-0.4, 1.2, 0.2, 0.6, 0x3cb043],
    [0.45, 1.15, -0.1, 0.58, 0x217a2c],
    [0.05, 1.5, 0.15, 0.7, 0x46c04c],
    [-0.25, 1.65, -0.2, 0.5, 0x1d6a28],
    [0.2, 1.85, 0.05, 0.42, 0x68d25e],
  ];
  for (const [dx, y, dz, s, color] of blobs) {
    addBox(scene, s, s * 0.78, s * 0.7, color, x + dx, y, z + dz);
  }
}
addTree(-5.5, 1.05);

function addLamp(x, z) {
  addBox(scene, 0.1, 1.15, 0.1, 0x2a2118, x, 0.58, z);
  addBox(scene, 0.28, 0.06, 0.28, 0x1a140e, x, 1.16, z);
  const bulb = new THREE.Mesh(boxGeo(0.2, 0.26, 0.2), new THREE.MeshBasicMaterial({ color: 0xffc56a }));
  bulb.position.set(x, 1.34, z);
  scene.add(bulb);
  addBox(scene, 0.26, 0.06, 0.26, 0x1a140e, x, 1.5, z);
  const light = new THREE.PointLight(0xffb15a, 4.5, 6.5, 2);
  light.position.set(x, 1.34, z);
  scene.add(light);
  return { light, mat: bulb.material, phase: x * 1.3 + z, base: 4.5 };
}

const lamps = [addLamp(-3.5, 1.15), addLamp(0, 1.25), addLamp(3.5, 1.15)];

const bulbs = [];
function addBulb(x, y, color) {
  const mat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(boxGeo(0.08, 0.08, 0.06), mat);
  mesh.position.set(x, y, 0.08);
  scene.add(mesh);
  bulbs.push({ mat, phase: x * 2 + y, base: color });
}
for (let i = 0; i < 7; i += 1) {
  addBulb(-2.55 + i * 0.26, 1.46, i % 2 ? 0x1f8a4c : 0xf2c14b);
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

function makeChild() {
  const g = new THREE.Group();
  const legL = pivotBox(g, 0.08, 0.18, 0.08, 0x1c2744, -0.05, 0.2, 0);
  const legR = pivotBox(g, 0.08, 0.18, 0.08, 0x1c2744, 0.05, 0.2, 0);
  addBox(g, 0.24, 0.22, 0.14, 0xd3203c, 0, 0.38, 0);
  addBox(g, 0.14, 0.14, 0.14, 0xf0b48a, 0, 0.54, 0);
  addBox(g, 0.16, 0.08, 0.16, 0x14243f, 0, 0.64, 0);
  addBox(g, 0.1, 0.1, 0.1, 0x1f8a4c, 0.16, 0.32, 0.04);
  g.position.set(-0.35, 0, 1.35);
  scene.add(g);
  return { group: g, legL, legR, baseX: -0.35, baseZ: 1.35, kind: "child" };
}

function makeLamplighter() {
  const g = new THREE.Group();
  const legL = pivotBox(g, 0.08, 0.2, 0.08, 0x24180f, -0.05, 0.22, 0);
  const legR = pivotBox(g, 0.08, 0.2, 0.08, 0x24180f, 0.05, 0.22, 0);
  addBox(g, 0.26, 0.32, 0.14, 0x1c2a4a, 0, 0.46, 0);
  addBox(g, 0.14, 0.14, 0.14, 0xe8b08a, 0, 0.68, 0);
  addBox(g, 0.16, 0.16, 0.16, 0x141414, 0, 0.82, 0);
  const arm = pivotBox(g, 0.06, 0.2, 0.06, 0x1c2a4a, 0.16, 0.52, 0);
  g.position.set(0.4, 0, 1.4);
  scene.add(g);
  return { group: g, legL, legR, arm, baseX: 0.4, baseZ: 1.4, kind: "lamp" };
}

const figures = [makeChild(), makeLamplighter()];

addBox(scene, 0.55, 0.16, 0.32, 0x6b3e22, 0.05, 0.2, 1.85);
addBox(scene, 0.12, 0.12, 0.12, 0xc4233a, -0.1, 0.32, 1.85);
addBox(scene, 0.12, 0.14, 0.12, 0x1f8a4c, 0.08, 0.34, 1.85);
addBox(scene, 0.12, 0.1, 0.12, 0xf2c14b, 0.22, 0.3, 1.85);
addBox(scene, 0.28, 0.48, 0.28, 0xc4233a, 2.55, 0.28, 1.55);
addBox(scene, 0.32, 0.06, 0.32, 0x1a120e, 2.55, 0.54, 1.55);

const SNOW_COUNT = 520;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowSpeed = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i += 1) {
  snowPos[i * 3] = (Math.random() - 0.5) * 18;
  snowPos[i * 3 + 1] = Math.random() * 6;
  snowPos[i * 3 + 2] = -1 + Math.random() * 12;
  snowSpeed[i] = 0.35 + Math.random() * 0.9;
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
  size: 0.16,
  map: makeTex(flakeCanvas, true),
  transparent: true,
  alphaTest: 0.5,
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
  paintSky(skyCanvas, tint.skyTop, tint.skyHorizon);
  skyTex.needsUpdate = true;
  renderer.setClearColor(tint.skyTop);
  scene.fog = tint.fog ? new THREE.FogExp2(tint.fog, tint.fogDensity) : null;
}

function frameCamera() {
  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  const aspect = width / height;
  const portrait = aspect < 0.95;
  camera.aspect = aspect;
  // Front view with a yaw that shows the window reveals and the end of the row.
  // The look point sits above the eaves so spare height becomes sky, and the
  // pavement is only the strip under the shopfronts.
  if (portrait) {
    camera.fov = 58;
    camera.position.set(0.42, 1.12, 11.4);
    camera.lookAt(0.02, 4.05, -0.2);
  } else {
    camera.fov = 38;
    camera.position.set(1.35, 1.42, 8.7);
    camera.lookAt(-1.25, 1.9, -0.28);
  }
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);
  renderer.setSize(Math.max(80, Math.round(width / PIXEL)), Math.max(80, Math.round(height / PIXEL)), false);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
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

function stepSnow(dt) {
  for (let i = 0; i < SNOW_COUNT; i += 1) {
    const i3 = i * 3;
    snowPos[i3 + 1] -= snowSpeed[i] * fallScale * dt;
    snowPos[i3] += Math.sin(snowPos[i3 + 1] * 0.8 + i) * 0.12 * dt;
    if (snowPos[i3 + 1] < 0) {
      snowPos[i3 + 1] = 5.2 + Math.random();
      snowPos[i3] = (Math.random() - 0.5) * 18;
      snowPos[i3 + 2] = -1 + Math.random() * 12;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;
}

function stepLamps(time, calm) {
  for (const lamp of lamps) {
    const warmth = calm ? 0.72 : 0.5 + 0.5 * Math.sin(time * 0.45 + lamp.phase);
    const flicker = calm ? 1 : 0.9 + Math.sin(time * 1.6 + lamp.phase) * 0.06;
    const r = 1;
    const g = 0.58 + warmth * 0.32;
    const b = 0.16 + (1 - warmth) * 0.28;
    lamp.light.color.setRGB(r, g, b);
    lamp.mat.color.setRGB(r, Math.min(1, g + 0.05), b * 0.85);
    lamp.light.intensity = lamp.base * flicker * lampScale;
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

function stepBulbs(time, off, calm) {
  for (const bulb of bulbs) {
    const gain = !off ? 0.4 : (calm ? 0.95 : 0.55 + 0.45 * Math.sin(time * 3 + bulb.phase));
    bulb.mat.color.setHex(bulb.base).multiplyScalar(Math.min(1, Math.max(0.2, gain)));
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const time = now / 1000;
  const dt = Math.min(0.05, (now - (animate.last || now)) / 1000);
  animate.last = now;
  if (!reduceMotion) stepSnow(dt);
  stepLamps(time, reduceMotion);
  stepFigures(time, reduceMotion);
  stepBulbs(time, latest ? latest.cd.off : false, reduceMotion);
  refreshBoards(false);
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
