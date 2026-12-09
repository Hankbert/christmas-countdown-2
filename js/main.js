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

const FOCUS = new THREE.Vector3(0.26, 2.42, 0);
const BOARD_BOTTOM = 1.14;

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
renderer.setClearColor(0x160e32, 1);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);

const gradientMap = new THREE.DataTexture(new Uint8Array([96, 150, 210, 255]), 4, 1, THREE.RedFormat);
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

const geos = new Map();
const toons = new Map();

function boxGeo(w, h, d) {
  const key = `${w}x${h}x${d}`;
  let geo = geos.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    geos.set(key, geo);
  }
  return geo;
}

function toon(color) {
  const key = String(color);
  let mat = toons.get(key);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({ color, gradientMap });
    toons.set(key, mat);
  }
  return mat;
}

function addBox(parent, w, h, d, color, x, y, z) {
  const mesh = new THREE.Mesh(boxGeo(w, h, d), toon(color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function makeTex(source, nearest) {
  const tex = new THREE.CanvasTexture(source);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.generateMipmaps = !nearest;
  if (!nearest) tex.anisotropy = 4;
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
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = cd.off ? "#9d1838" : "#0e6b45";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = cd.off ? "#c42b4c" : "#14915c";
  ctx.fillRect(22, 22, w - 44, h - 44);
  ctx.fillStyle = "#f2c14b";
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillRect(0, 0, 14, h);
  ctx.fillRect(w - 14, 0, 14, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (cd.off) {
    const top = fitSize(ctx, "You're", w - 80, 150, 64);
    ctx.font = `bold ${top}px ${SANS}`;
    ctx.fillStyle = "#4a1020";
    ctx.fillText("You're", w / 2 + 6, h * 0.38 + 8);
    ctx.fillStyle = "#fff6df";
    ctx.fillText("You're", w / 2, h * 0.38);
    const bot = fitSize(ctx, "off!", w - 70, 170, 72);
    ctx.font = `bold ${bot}px ${SANS}`;
    ctx.fillStyle = "#4a1020";
    ctx.fillText("off!", w / 2 + 6, h * 0.62 + 8);
    ctx.fillStyle = "#fff6df";
    ctx.fillText("off!", w / 2, h * 0.62);
    ctx.fillStyle = "#f2c14b";
    for (let i = 0; i < 5; i += 1) star(ctx, ((i + 1) * w) / 6, h * 0.84, 18);
    return;
  }

  const rows = [
    [String(cd.days).padStart(2, "0"), cd.days === 1 ? "DAY" : "DAYS"],
    [String(cd.hours).padStart(2, "0"), cd.hours === 1 ? "HOUR" : "HOURS"],
    [String(cd.minutes).padStart(2, "0"), "MIN"],
    [String(cd.seconds).padStart(2, "0"), "SEC"],
  ];
  const band = (h * 0.88) / rows.length;
  rows.forEach((row, i) => {
    const numCy = h * 0.06 + band * i + band * 0.34;
    const unitCy = h * 0.06 + band * i + band * 0.78;
    const numSize = fitSize(ctx, row[0], w - 70, Math.floor(band * 0.5), 40);
    ctx.font = `bold ${numSize}px ${SANS}`;
    ctx.fillStyle = "#1d3d28";
    ctx.fillText(row[0], w / 2 + 4, numCy + 4);
    ctx.fillStyle = "#fff6df";
    ctx.fillText(row[0], w / 2, numCy);
    const unitSize = fitSize(ctx, row[1], w - 80, Math.floor(band * 0.28), 22);
    ctx.font = `bold ${unitSize}px ${SANS}`;
    ctx.fillStyle = "#f2c14b";
    ctx.fillText(row[1], w / 2, unitCy);
  });
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function paintVerse(board, verse) {
  const ctx = board.getContext("2d");
  const w = board.width;
  const h = board.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fbf3df";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#24308a";
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillRect(0, 0, 18, h);
  ctx.fillRect(w - 18, 0, 18, h);
  ctx.fillStyle = "#d4ae58";
  ctx.fillRect(18, 18, w - 36, 8);
  ctx.fillRect(18, h - 26, w - 36, 8);
  ctx.fillRect(18, 18, 8, h - 36);
  ctx.fillRect(w - 26, 18, 8, h - 36);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#8e1534";
  const heading = `${verse.ref} · KJV`;
  const refSize = fitSize(ctx, heading, w - 64, 46, 20);
  ctx.font = `bold ${refSize}px ${SANS}`;
  ctx.fillText(heading, w / 2, 62);

  const maxW = w - 78;
  const areaTop = 100;
  const areaBottom = h - 48;
  const maxH = areaBottom - areaTop;
  let layout = null;
  for (let size = 58; size >= 18; size -= 1) {
    ctx.font = `600 ${size}px ${SERIF}`;
    const lines = wrapLines(ctx, verse.text, maxW);
    const lh = Math.round(size * 1.26);
    if (lines.length * lh <= maxH) {
      layout = { lines, size, lh };
      break;
    }
  }
  if (!layout) {
    ctx.font = `600 18px ${SERIF}`;
    layout = { lines: wrapLines(ctx, verse.text, maxW), size: 18, lh: 23 };
  }
  ctx.font = `600 ${layout.size}px ${SERIF}`;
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
  board.width = 256;
  board.height = 80;
  const ctx = board.getContext("2d");
  ctx.fillStyle = "#3a2414";
  ctx.fillRect(0, 0, 256, 80);
  ctx.fillStyle = "#f2c14b";
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 72, 256, 8);
  ctx.font = `bold 42px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff6df";
  ctx.fillText(label, 128, 40);
  return makeTex(board, true);
}

function paintCobbles() {
  const board = document.createElement("canvas");
  board.width = 128;
  board.height = 128;
  const ctx = board.getContext("2d");
  const stones = ["#4c345f", "#3c4d6e", "#5a3148", "#2f4f4e", "#5a4632", "#3a3568"];
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const ox = (y % 2) * 8;
      const px = (x * 16 + ox) % 128;
      const py = y * 16;
      ctx.fillStyle = stones[(x + y * 3) % stones.length];
      ctx.fillRect(px, py, 15, 14);
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fillRect(px, py, 15, 3);
      ctx.fillStyle = "#f7fbff";
      ctx.fillRect(px + 2, py + 2, 8, 4);
    }
  }
  const tex = makeTex(board, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  return tex;
}

function paintSky(board, top, horizon) {
  const ctx = board.getContext("2d");
  const w = board.width;
  const h = board.height;
  const a = new THREE.Color(top);
  const b = new THREE.Color(horizon);
  const deep = a.clone().multiplyScalar(0.55);
  const under = new THREE.Color("#241428");
  for (let y = 0; y < h; y += 1) {
    const t = y / (h - 1);
    let color;
    if (t < 0.55) color = deep.clone().lerp(a, t / 0.55);
    else if (t < 0.78) color = a.clone().lerp(b, (t - 0.55) / 0.23);
    else color = b.clone().lerp(under, (t - 0.78) / 0.22);
    ctx.fillStyle = `#${color.getHexString()}`;
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = "#fff6d0";
  const stars = [[6, 8], [18, 16], [34, 7], [48, 20], [22, 28], [58, 12], [12, 40], [40, 34], [8, 22]];
  for (const [x, y] of stars) ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = "#ffe7ad";
  ctx.fillRect(46, 18, 2, 2);
}

const skyCanvas = document.createElement("canvas");
skyCanvas.width = 64;
skyCanvas.height = 96;
paintSky(skyCanvas, DEFAULT_TINT.skyTop, DEFAULT_TINT.skyHorizon);
const skyTex = makeTex(skyCanvas, true);
scene.background = skyTex;

const ambient = new THREE.AmbientLight(DEFAULT_TINT.ambient, 0.62);
const hemi = new THREE.HemisphereLight(DEFAULT_TINT.hemiSky, DEFAULT_TINT.hemiGround, 0.72);
hemi.position.set(0, 8, 0);
const fill = new THREE.DirectionalLight(DEFAULT_TINT.fill, 0.55);
fill.position.set(-2, 8, 12);
scene.add(ambient, hemi, fill);

const streetMat = new THREE.MeshToonMaterial({ map: paintCobbles(), color: 0xffffff, gradientMap });
const ground = new THREE.Mesh(new THREE.BoxGeometry(26, 0.3, 18), streetMat);
ground.position.set(0.2, -0.15, 2.4);
scene.add(ground);
addBox(scene, 18, 0.1, 2.15, 0xe9f1fb, 0.2, 0.05, 1.2);
addBox(scene, 18, 0.12, 0.14, 0x3e3450, 0.2, 0.1, 2.28);

function swag(x0, x1, y, z) {
  const colors = [0xc4233a, 0x1f8a4c, 0xf2c14b];
  const count = 8;
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0 : i / (count - 1);
    const x = x0 + (x1 - x0) * t;
    const yy = y - Math.sin(t * Math.PI) * 0.16;
    addBox(scene, 0.12, 0.1, 0.05, colors[i % colors.length], x, yy, z);
  }
}

function wreath(x, y, z) {
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    addBox(scene, 0.07, 0.07, 0.04, i % 3 === 0 ? 0xc4233a : 0x147a3a, x + Math.cos(a) * 0.14, y + Math.sin(a) * 0.14, z);
  }
}

function shopSign(text, x, y) {
  const mat = new THREE.MeshBasicMaterial({ map: paintSign(text) });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.36), mat);
  mesh.position.set(x, y, 0.2);
  scene.add(mesh);
}

function windowFrame(x, y, w, h, trim) {
  const t = 0.07;
  const z = 0.1;
  addBox(scene, w + t * 2, t, 0.06, trim, x, y + h / 2 + t / 2, z);
  addBox(scene, w + t * 2, t, 0.06, trim, x, y - h / 2 - t / 2, z);
  addBox(scene, t, h, 0.06, trim, x - w / 2 - t / 2, y, z);
  addBox(scene, t, h, 0.06, trim, x + w / 2 + t / 2, y, z);
}

function buildShop(spec) {
  const { x, width, wall, roof, depth, wallH } = spec;
  addBox(scene, width, wallH, depth, wall, x, wallH / 2, -depth / 2);
  addBox(scene, width + 0.28, 0.22, depth + 0.28, roof, x, wallH + 0.08, -depth / 2);
  addBox(scene, width + 0.4, 0.12, depth + 0.4, 0xf7fbff, x, wallH + 0.24, -depth / 2);
  addBox(scene, 0.28, 0.7, 0.28, 0x4a3038, x + width * 0.28, wallH + 0.55, -depth * 0.55);
  addBox(scene, 0.36, 0.1, 0.36, 0xf7fbff, x + width * 0.28, wallH + 0.92, -depth * 0.55);

  const winY = spec.winY;
  const winW = spec.winW;
  const winH = spec.winH;
  addBox(scene, winW, winH, 0.08, spec.recess, x, winY, 0.05);
  windowFrame(x, winY, winW, winH, spec.trim);
  shopSign(spec.sign, x, winY + winH / 2 + 0.4);

  const doorX = x + spec.doorSide * (width / 2 - 0.38);
  addBox(scene, 0.46, 1.02, 0.08, spec.door, doorX, 0.58, 0.06);
  addBox(scene, 0.16, 0.1, 0.03, 0xf2c14b, doorX, 0.95, 0.12);
  wreath(doorX, 0.72, 0.12);

  for (const ux of [-0.42, 0.42]) {
    addBox(scene, 0.46, 0.62, 0.06, 0x24160e, x + ux, wallH - 0.85, 0.05);
    const pane = new THREE.Mesh(
      boxGeo(0.36, 0.48, 0.04),
      new THREE.MeshBasicMaterial({ color: spec.upperGlow }),
    );
    pane.position.set(x + ux, wallH - 0.85, 0.1);
    scene.add(pane);
    addBox(scene, 0.5, 0.08, 0.06, 0xf7fbff, x + ux, wallH - 0.52, 0.1);
  }
}

const toyBoard = document.createElement("canvas");
toyBoard.width = 720;
toyBoard.height = 1100;
const toyTex = makeTex(toyBoard, false);
const toyMat = new THREE.MeshBasicMaterial({ map: toyTex });
const toyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 2.42), toyMat);
toyMesh.position.set(-1.25, BOARD_BOTTOM + 1.21, 0.18);
scene.add(toyMesh);

const verseBoard = document.createElement("canvas");
verseBoard.width = 860;
verseBoard.height = 1280;
const verseTex = makeTex(verseBoard, false);
const verseMat = new THREE.MeshBasicMaterial({ map: verseTex });
const verseMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.58), verseMat);
verseMesh.position.set(1.48, BOARD_BOTTOM + 1.29, 0.18);
scene.add(verseMesh);

buildShop({
  x: -4.15,
  width: 2.15,
  depth: 1.55,
  wallH: 5.5,
  wall: 0x7a2f86,
  roof: 0x4a1848,
  recess: 0x3a1848,
  trim: 0xf2c14b,
  door: 0x4a2418,
  doorSide: -1,
  sign: "LINEN",
  winW: 1.15,
  winH: 1.7,
  winY: 2.15,
  upperGlow: 0xffb45a,
});
buildShop({
  x: -1.25,
  width: 2.25,
  depth: 1.7,
  wallH: 6.15,
  wall: 0xa31838,
  roof: 0x5c1428,
  recess: 0x6e0f28,
  trim: 0x1f8a4c,
  door: 0x3d2416,
  doorSide: -1,
  sign: "TOYS",
  winW: 1.82,
  winH: 3.2,
  winY: BOARD_BOTTOM + 1.5,
  upperGlow: 0xffc56a,
});
buildShop({
  x: 1.48,
  width: 2.9,
  depth: 1.7,
  wallH: 6.35,
  wall: 0x2a2688,
  roof: 0x1b1848,
  recess: 0x1a1748,
  trim: 0xf2c14b,
  door: 0x4a2a16,
  doorSide: 1,
  sign: "BOOKS",
  winW: 2.38,
  winH: 3.15,
  winY: BOARD_BOTTOM + 1.45,
  upperGlow: 0xffd28a,
});
buildShop({
  x: 4.4,
  width: 2.15,
  depth: 1.55,
  wallH: 5.6,
  wall: 0xd06a22,
  roof: 0x6a3018,
  recess: 0x8a3a14,
  trim: 0x1f8a4c,
  door: 0x3e2418,
  doorSide: 1,
  sign: "BAKER",
  winW: 1.15,
  winH: 1.7,
  winY: 2.15,
  upperGlow: 0xff9a3a,
});

function columnOf(colors, x, y0, z) {
  colors.forEach((color, i) => {
    addBox(scene, 0.16, 0.16, 0.16, color, x, y0 + i * 0.17, z);
  });
}

columnOf([0x1f8a4c, 0xf2c14b, 0x2a6adf, 0xc4233a], -2.02, 3.72, 0.14);
columnOf([0xc4233a, 0xf2c14b, 0x1f8a4c], -0.48, 3.72, 0.14);
addBox(scene, 0.26, 0.18, 0.16, 0x1f8a4c, -1.25, 3.72, 0.14);
addBox(scene, 0.16, 0.14, 0.12, 0x14924a, -1.25, 3.88, 0.14);
addBox(scene, 0.08, 0.08, 0.06, 0xf2c14b, -1.25, 4.0, 0.16);

const bookColors = [0x8e1534, 0x1f8a4c, 0xf2c14b, 0x2a6adf, 0x7a2f86, 0xc46a22, 0x143d7a, 0xa31838];
bookColors.forEach((color, i) => {
  const x = 0.62 + i * 0.22;
  addBox(scene, 0.16, 0.34, 0.12, color, x, 3.98, 0.14);
});

const loafColors = [0xf2d2a2, 0xe0b172, 0xc4864a];
loafColors.forEach((color, i) => addBox(scene, 0.28, 0.16, 0.16, color, 4.15 + (i - 1) * 0.32, 2.05, 0.14));
const cloth = [0xc4233a, 0x1f8a4c, 0xf2c14b, 0x2a6adf];
cloth.forEach((color, i) => addBox(scene, 0.16, 0.7, 0.16, color, -4.42 + i * 0.2, 2.15, 0.14));

swag(-2.05, -0.45, 4.55, 0.22);
swag(0.5, 2.5, 4.85, 0.22);

function addChurch() {
  const x = -5.05;
  const z = -1.15;
  addBox(scene, 1.5, 4.2, 1.5, 0x31498a, x, 2.1, z);
  addBox(scene, 1.15, 2.4, 1.15, 0x243872, x, 5.3, z);
  addBox(scene, 0.7, 1.8, 0.7, 0x1c2e66, x, 7.2, z);
  addBox(scene, 0.28, 0.7, 0.12, 0xf2c14b, x, 8.35, z);
  addBox(scene, 0.7, 0.12, 0.12, 0xf2c14b, x, 8.15, z);
  addBox(scene, 0.85, 0.16, 0.9, 0xf7fbff, x, 4.28, z);
  const rose = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 8),
    new THREE.MeshBasicMaterial({ color: 0xf2c14b }),
  );
  rose.position.set(x, 3.1, z + 0.76);
  scene.add(rose);
  addBox(scene, 0.12, 0.7, 0.08, 0xfff6df, x, 3.1, z + 0.8);
  addBox(scene, 0.5, 0.1, 0.06, 0xfff6df, x, 3.1, z + 0.82);
}
addChurch();

function addLamp(x, z) {
  addBox(scene, 0.1, 1.85, 0.1, 0x2a2118, x, 0.92, z);
  addBox(scene, 0.32, 0.08, 0.32, 0x1a140e, x, 1.86, z);
  const bulb = new THREE.Mesh(
    boxGeo(0.24, 0.32, 0.24),
    new THREE.MeshBasicMaterial({ color: 0xffc56a }),
  );
  bulb.position.set(x, 2.08, z);
  scene.add(bulb);
  addBox(scene, 0.3, 0.08, 0.3, 0x1a140e, x, 2.28, z);
  const light = new THREE.PointLight(0xffb15a, 6, 7.5, 2);
  light.position.set(x, 2.08, z);
  scene.add(light);
  return { light, mat: bulb.material, phase: x * 1.7 + z, base: 6 };
}

const lamps = [
  addLamp(-2.55, 1.55),
  addLamp(0.05, 1.65),
  addLamp(2.85, 1.55),
];

const bulbs = [];
function addBulb(x, y, color) {
  const mat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(boxGeo(0.08, 0.08, 0.08), mat);
  mesh.position.set(x, y, 0.24);
  scene.add(mesh);
  bulbs.push({ mat, phase: x * 3 + y, base: color });
}
for (let i = 0; i < 8; i += 1) {
  const x = -1.95 + i * 0.2;
  addBulb(x, 3.72, i % 2 === 0 ? 0xf2c14b : 0x1f8a4c);
}

function pivotBox(parent, w, h, d, color, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const mesh = new THREE.Mesh(boxGeo(w, h, d), toon(color));
  mesh.position.set(0, -h / 2, 0);
  group.add(mesh);
  parent.add(group);
  return group;
}

function makeChild() {
  const g = new THREE.Group();
  addBox(g, 0.12, 0.08, 0.16, 0x2a1810, -0.07, 0.04, 0);
  addBox(g, 0.12, 0.08, 0.16, 0x2a1810, 0.07, 0.04, 0);
  const legL = pivotBox(g, 0.1, 0.28, 0.1, 0x1c2744, -0.07, 0.38, 0);
  const legR = pivotBox(g, 0.1, 0.28, 0.1, 0x1c2744, 0.07, 0.38, 0);
  addBox(g, 0.34, 0.36, 0.2, 0xd3203c, 0, 0.62, 0);
  addBox(g, 0.26, 0.07, 0.22, 0x1f8a4c, 0, 0.78, 0.02);
  addBox(g, 0.2, 0.2, 0.2, 0xf0b48a, 0, 0.96, 0);
  addBox(g, 0.24, 0.06, 0.24, 0x14243f, 0, 1.08, 0);
  addBox(g, 0.16, 0.14, 0.16, 0x14243f, 0, 1.16, 0);
  addBox(g, 0.16, 0.05, 0.16, 0xf7fbff, 0, 1.24, 0);
  addBox(g, 0.16, 0.14, 0.14, 0x1f8a4c, 0.24, 0.58, 0.06);
  addBox(g, 0.04, 0.16, 0.04, 0xf2c14b, 0.24, 0.58, 0.14);
  g.position.set(-1.55, 0, 1.45);
  g.scale.setScalar(0.86);
  scene.add(g);
  return { group: g, legL, legR, baseX: -1.55, baseZ: 1.45, kind: "child" };
}

function makeLamplighter() {
  const g = new THREE.Group();
  addBox(g, 0.14, 0.08, 0.18, 0x1a120e, -0.08, 0.04, 0);
  addBox(g, 0.14, 0.08, 0.18, 0x1a120e, 0.08, 0.04, 0);
  const legL = pivotBox(g, 0.1, 0.34, 0.1, 0x24180f, -0.08, 0.44, 0);
  const legR = pivotBox(g, 0.1, 0.34, 0.1, 0x24180f, 0.08, 0.44, 0);
  addBox(g, 0.38, 0.52, 0.22, 0x1c2a4a, 0, 0.78, 0);
  addBox(g, 0.1, 0.1, 0.04, 0xf2c14b, 0, 0.7, 0.12);
  addBox(g, 0.2, 0.2, 0.2, 0xe8b08a, 0, 1.14, 0);
  addBox(g, 0.28, 0.06, 0.28, 0x141414, 0, 1.26, 0);
  addBox(g, 0.18, 0.28, 0.18, 0x141414, 0, 1.42, 0);
  const arm = pivotBox(g, 0.08, 0.32, 0.08, 0x1c2a4a, 0.24, 0.98, 0);
  addBox(arm, 0.05, 0.55, 0.05, 0x6b4a28, 0.02, -0.2, 0.08);
  g.position.set(0.85, 0, 1.4);
  g.scale.setScalar(0.7);
  scene.add(g);
  return { group: g, legL, legR, arm, baseX: 0.85, baseZ: 1.4, kind: "lamp" };
}

const figures = [makeChild(), makeLamplighter()];

function addCart() {
  addBox(scene, 0.7, 0.22, 0.4, 0x6b3e22, 0.15, 0.32, 2.15);
  addBox(scene, 0.16, 0.16, 0.16, 0xc4233a, -0.05, 0.5, 2.15);
  addBox(scene, 0.16, 0.18, 0.16, 0x1f8a4c, 0.16, 0.51, 2.15);
  addBox(scene, 0.16, 0.14, 0.16, 0xf2c14b, 0.34, 0.48, 2.15);
  addBox(scene, 0.08, 0.08, 0.08, 0x2a2118, -0.18, 0.16, 1.98);
  addBox(scene, 0.08, 0.08, 0.08, 0x2a2118, 0.42, 0.16, 1.98);
  addBox(scene, 0.08, 0.08, 0.08, 0x2a2118, -0.18, 0.16, 2.32);
  addBox(scene, 0.08, 0.08, 0.08, 0x2a2118, 0.42, 0.16, 2.32);
}
addCart();

addBox(scene, 0.42, 0.85, 0.42, 0xc4233a, 2.15, 0.48, 1.85);
addBox(scene, 0.48, 0.1, 0.48, 0x1a120e, 2.15, 0.94, 1.85);
addBox(scene, 0.2, 0.06, 0.04, 0xf2c14b, 2.15, 0.62, 2.08);

addBox(scene, 0.7, 0.18, 0.4, 0xf7fbff, -2.7, 0.1, 1.7);
addBox(scene, 0.5, 0.14, 0.35, 0xf7fbff, 2.55, 0.08, 1.9);

const SNOW_COUNT = 760;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowSpeed = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i += 1) {
  snowPos[i * 3] = (Math.random() - 0.5) * 16;
  snowPos[i * 3 + 1] = Math.random() * 10;
  snowPos[i * 3 + 2] = -2 + Math.random() * 10;
  snowSpeed[i] = 0.45 + Math.random() * 1.15;
}
snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
const flakeCanvas = document.createElement("canvas");
flakeCanvas.width = 8;
flakeCanvas.height = 8;
{
  const ctx = flakeCanvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(3, 0, 2, 8);
  ctx.fillRect(0, 3, 8, 2);
}
const snowMat = new THREE.PointsMaterial({
  color: DEFAULT_TINT.snow,
  size: 0.2,
  map: makeTex(flakeCanvas, true),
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
  paintSky(skyCanvas, tint.skyTop, tint.skyHorizon);
  skyTex.needsUpdate = true;
  scene.fog = tint.fog ? new THREE.FogExp2(tint.fog, tint.fogDensity) : null;
}

function frameCamera() {
  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  const aspect = width / height;
  const portrait = aspect < 0.95;
  let viewW;
  let viewH;
  if (portrait) {
    viewW = 5.15;
    viewH = viewW / aspect;
  } else {
    viewH = 7.05;
    viewW = Math.max(11.2, viewH * aspect);
    viewH = viewW / aspect;
  }
  camera.left = -viewW / 2;
  camera.right = viewW / 2;
  camera.top = viewH / 2;
  camera.bottom = -viewH / 2;
  const look = FOCUS.clone();
  // Extra portrait height is sky above the roofs. The pavement stays on the bottom edge.
  look.y = portrait ? viewH / 2 - 0.08 : Math.min(3.15, viewH / 2 - 0.35);
  const shift = portrait ? new THREE.Vector3(0.2, 0.55, 14) : new THREE.Vector3(4.4, 2.8, 14);
  camera.position.copy(look).add(shift);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  canvas.style.width = "100vw";
  canvas.style.height = "100dvh";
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
    snowPos[i3] += Math.sin(snowPos[i3 + 1] * 0.65 + i) * 0.18 * dt;
    if (snowPos[i3 + 1] < 0) {
      snowPos[i3 + 1] = 9.5 + Math.random() * 1.5;
      snowPos[i3] = (Math.random() - 0.5) * 16;
      snowPos[i3 + 2] = -2 + Math.random() * 10;
    }
    if (snowPos[i3] > 8.5) snowPos[i3] = -8.5;
    if (snowPos[i3] < -8.5) snowPos[i3] = 8.5;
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
      if (figure.arm) figure.arm.rotation.z = -0.2;
      continue;
    }
    if (figure.kind === "child") {
      figure.group.position.set(figure.baseX + Math.sin(time * 0.45) * 0.28, Math.abs(Math.sin(time * 4.2)) * 0.04, figure.baseZ);
      figure.legL.rotation.x = Math.sin(time * 4.2) * 0.45;
      figure.legR.rotation.x = Math.sin(time * 4.2 + Math.PI) * 0.45;
    } else {
      figure.group.position.set(figure.baseX, 0, figure.baseZ);
      figure.legL.rotation.x = 0;
      figure.legR.rotation.x = 0;
      figure.arm.rotation.z = -0.35 + Math.sin(time * 0.8) * 0.22;
    }
  }
}

function stepBulbs(time, off, calm) {
  for (const bulb of bulbs) {
    const gain = !off ? 0.35 : (calm ? 0.95 : 0.55 + 0.45 * Math.sin(time * 3 + bulb.phase));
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
