'use strict';
/* Saltwind Atlas — Relight the Seven Beacons.
   A complete open-world game in one canvas: cross a hand-built coast on foot
   or by sail-skiff, follow the dotted route on the map, fight ember slimes,
   gather star shards and relight seven landmark beacons before dusk. */

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const WORLD_W = 3400, WORLD_H = 2500;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';

/* ---------- deterministic random ---------- */
let seed = 20261224;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function lerp(a, b, t) { return a + (b - a) * t; }

/* ---------- world data ---------- */
const LANDMARKS = [
  { id: 'lighthouse', name: 'Gullcry Lighthouse', x: 470,  y: 600,  kind: 'lighthouse' },
  { id: 'harbor',     name: 'Saltwind Harbor',    x: 560,  y: 1500, kind: 'harbor' },
  { id: 'town',       name: 'Saltwind Town',      x: 1080, y: 1360, kind: 'town' },
  { id: 'windmill',   name: 'Barley Windmill',    x: 1500, y: 820,  kind: 'windmill' },
  { id: 'observatory',name: 'Starfall Observatory',x: 1820, y: 430, kind: 'observatory' },
  { id: 'castle',     name: 'Castle Brinewatch',  x: 2320, y: 980,  kind: 'castle' },
  { id: 'snowpeak',   name: 'Pale Crown Peak',    x: 2560, y: 330,  kind: 'peak' },
  { id: 'oasis',      name: 'Amber Oasis',        x: 2960, y: 820,  kind: 'oasis' },
  { id: 'volcano',    name: 'Mount Cindervow',    x: 2920, y: 1880, kind: 'volcano' },
  { id: 'crystal',    name: 'Crystal Hollow',     x: 1960, y: 2020, kind: 'crystal' },
  { id: 'farm',       name: 'Sunpatch Farm',      x: 1420, y: 1820, kind: 'farm' },
];
const BEACON_ORDER = ['lighthouse', 'windmill', 'observatory', 'castle', 'oasis', 'volcano', 'crystal'];
const beacons = BEACON_ORDER.map((id, i) => {
  const lm = LANDMARKS.find(l => l.id === id);
  return { id, name: lm.name, x: lm.x + 95, y: lm.y - 40, lit: false, order: i + 1 };
});
const ROADS = [
  [[560,1500],[820,1430],[1080,1360],[1280,1120],[1500,820],[1660,620],[1820,430]],
  [[1080,1360],[760,1080],[560,820],[470,600]],
  [[1500,820],[1900,880],[2320,980],[2640,900],[2960,820]],
  [[2320,980],[2440,640],[2560,330]],
  [[1080,1360],[1240,1620],[1420,1820],[1680,1960],[1960,2020],[2380,1960],[2920,1880]],
  [[2320,980],[2520,1400],[2920,1880]],
  [[1820,430],[2200,380],[2560,330]],
];
const HOUSES = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  HOUSES.push({ x: 1080 + Math.cos(a) * rr(150, 300), y: 1360 + Math.sin(a) * rr(110, 215),
    w: rr(58, 86), h: rr(44, 62), roof: pick(['#c94f38','#d97b3f','#a83e4e','#e0a458','#8c4a6b']),
    wall: pick(['#f6e3c2','#f2d5a7','#eecfae','#f9ecd4']) });
}
HOUSES.push({x:620,y:1420,w:76,h:56,roof:'#c94f38',wall:'#f6e3c2'});
HOUSES.push({x:700,y:1560,w:64,h:50,roof:'#d97b3f',wall:'#f2d5a7'});
HOUSES.push({x:1460,y:1760,w:70,h:52,roof:'#a83e4e',wall:'#f9ecd4'});
HOUSES.push({x:1360,y:1900,w:62,h:48,roof:'#e0a458',wall:'#f6e3c2'});

const TREES = [];
function scatterTrees(cx, cy, rx, ry, n, kind) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
    TREES.push({ x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r,
      s: rr(0.75, 1.35), kind, tone: rnd() });
  }
}
scatterTrees(820, 520, 430, 330, 150, 'pine');
scatterTrees(1150, 700, 520, 300, 90, 'oak');
scatterTrees(2050, 1250, 560, 420, 110, 'oak');
scatterTrees(1650, 2150, 620, 260, 80, 'pine');
scatterTrees(700, 1950, 330, 330, 70, 'oak');
scatterTrees(2500, 1550, 420, 360, 55, 'pine');
for (let i = 0; i < 26; i++) TREES.push({ x: rr(2680, 3280), y: rr(520, 1180), s: rr(0.8, 1.3), kind: 'cactus', tone: rnd() });
for (let i = 0; i < 30; i++) TREES.push({ x: rr(2100, 3050), y: rr(120, 520), s: rr(0.8, 1.3), kind: 'snowpine', tone: rnd() });
for (let i = 0; i < 34; i++) TREES.push({ x: rr(470, 760), y: rr(260, 2250), s: rr(0.8, 1.25), kind: 'palm', tone: rnd() });

const ROCKS = [];
for (let i = 0; i < 130; i++) ROCKS.push({ x: rr(430, 3330), y: rr(90, 2420), s: rr(6, 26), tone: rnd() });
const FLOWERS = [];
for (let i = 0; i < 700; i++) FLOWERS.push({ x: rr(460, 3320), y: rr(80, 2440),
  c: pick(['#ffd166','#ff8fab','#ffffff','#c77dff','#ff9f6e']), s: rr(2, 4.5) });

const NPCS = [
  { name: 'Mara the Cartographer', x: 1010, y: 1290, coat: '#7b2d8b', line: 'Seven beacons, one atlas. Follow the gold route!' },
  { name: 'Old Fenwick', x: 640, y: 1470, coat: '#1d6f8e', line: 'Mind the ember slimes past the farm.' },
  { name: 'Pippa', x: 1160, y: 1440, coat: '#d1495b', line: 'Your skiff is faster than any horse here.' },
  { name: 'Brother Ansel', x: 2260, y: 1040, coat: '#3d5a80', line: 'Brinewatch has waited ten dark years.' },
  { name: 'Sef of the Oasis', x: 2900, y: 900, coat: '#e07a2f', line: 'Water, shade, and one very tall beacon.' },
];
const SHARDS = [];
for (let i = 0; i < 24; i++) {
  const lm = pick(LANDMARKS);
  SHARDS.push({ x: lm.x + rr(-260, 260), y: lm.y + rr(-200, 200), taken: false, ph: rnd() * 6.28 });
}
const SLIMES = [];
function spawnSlimes() {
  SLIMES.length = 0;
  const dens = [[1500,1100],[2050,1500],[2550,1250],[1750,1850],[2750,1650],[950,900],[2300,600]];
  for (const [cx, cy] of dens) for (let i = 0; i < 4; i++)
    SLIMES.push({ x: cx + rr(-140, 140), y: cy + rr(-110, 110), hp: 3, ph: rnd() * 6.28,
      vx: 0, vy: 0, hurt: 0, dead: false });
}
spawnSlimes();

/* ---------- game state ---------- */
const S = {
  mode: 'title', t: 0, startT: 0, elapsed: 0,
  px: 1080, py: 1420, vx: 0, vy: 0, face: 1, walkPh: 0, moving: false,
  mounted: false, skiffX: 1165, skiffY: 1445, skiffA: -0.4,
  hp: 10, maxHp: 10, stamina: 100, coins: 0, shards: 0, kills: 0,
  swing: 0, swingCd: 0, hurtCd: 0, mapOpen: false, won: false, winT: 0,
  camX: 1080, camY: 1360, shake: 0, banner: '', bannerT: 0,
  log: ['Mara: The coast went dark at dawn.', 'Light all 7 beacons before dusk.'],
  particles: [], floaters: [], talk: '', talkT: 0,
};
const keys = {};
let mouse = { x: W / 2, y: H / 2, down: false };

function nextBeacon() { return beacons.find(b => !b.lit) || null; }
function litCount() { return beacons.filter(b => b.lit).length; }
function log(msg) { S.log.push(msg); if (S.log.length > 4) S.log.shift(); }
function banner(msg) { S.banner = msg; S.bannerT = 3.2; }
function burst(x, y, color, n, spd) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, v = rr(spd * 0.3, spd);
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: rr(0.4, 1.1), max: 1.1, color, s: rr(2, 5) });
  }
}
function floater(x, y, text, color) { S.floaters.push({ x, y, text, color, life: 1.4 }); }

/* ---------- terrain pre-render ---------- */
const terrain = document.createElement('canvas');
terrain.width = WORLD_W; terrain.height = WORLD_H;
(function paintTerrain() {
  const g = terrain.getContext('2d');
  const grad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  grad.addColorStop(0, '#79b657'); grad.addColorStop(0.45, '#5da653');
  grad.addColorStop(0.75, '#8fbf5a'); grad.addColorStop(1, '#6aa84f');
  g.fillStyle = grad; g.fillRect(0, 0, WORLD_W, WORLD_H);
  // meadow patches
  for (let i = 0; i < 260; i++) {
    g.fillStyle = pick(['rgba(255,240,170,0.10)','rgba(40,110,50,0.12)','rgba(150,210,110,0.14)']);
    g.beginPath(); g.ellipse(rr(400,3400), rr(0,2500), rr(60,240), rr(30,110), rnd()*3, 0, 6.29); g.fill();
  }
  // snow north
  g.fillStyle = '#eef4f8';
  g.beginPath(); g.moveTo(1750,0); g.lineTo(3400,0); g.lineTo(3400,560);
  for (let x = 3400; x >= 1750; x -= 130) g.lineTo(x, 500 + Math.sin(x*0.01)*70 + rr(-30,30));
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(180,205,230,0.5)';
  for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse(rr(1850,3350), rr(20,500), rr(30,110), rr(10,30), 0, 0, 6.29); g.fill(); }
  // desert east
  const dg = g.createLinearGradient(2500, 0, 3400, 1400);
  dg.addColorStop(0, 'rgba(240,205,130,0)'); dg.addColorStop(0.35, '#eccd8a'); dg.addColorStop(1, '#e3b96e');
  g.fillStyle = dg;
  g.beginPath(); g.moveTo(2480,420); g.lineTo(3400,420); g.lineTo(3400,1450);
  for (let x = 3400; x >= 2480; x -= 120) g.lineTo(x, 1400 + Math.sin(x*0.008)*90);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(190,140,70,0.45)'; g.lineWidth = 5;
  for (let i = 0; i < 26; i++) {
    g.beginPath(); const x = rr(2620,3250), y = rr(520,1320);
    g.arc(x, y, rr(50,130), 0.15*Math.PI, 0.85*Math.PI); g.stroke();
  }
  // volcanic south-east
  const vg = g.createRadialGradient(2920,1880,60, 2920,1880,760);
  vg.addColorStop(0, '#4a3436'); vg.addColorStop(0.55, '#5d4440'); vg.addColorStop(1, 'rgba(93,68,64,0)');
  g.fillStyle = vg; g.beginPath(); g.arc(2920,1880,760,0,6.29); g.fill();
  g.strokeStyle = 'rgba(255,110,40,0.75)'; g.lineWidth = 7; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let x = 2920 + rr(-60,60), y = 1880 + rr(-40,60);
    g.beginPath(); g.moveTo(x,y);
    for (let j = 0; j < 5; j++) { x += rr(-90,120); y += rr(30,110); g.lineTo(x,y); }
    g.stroke();
  }
  // ocean west with wavy coast
  const og = g.createLinearGradient(0,0,560,0);
  og.addColorStop(0,'#155e8a'); og.addColorStop(0.7,'#1f86b8'); og.addColorStop(1,'#57b8cf');
  g.fillStyle = og;
  g.beginPath(); g.moveTo(0,0);
  for (let y = 0; y <= WORLD_H; y += 90) g.lineTo(430 + Math.sin(y*0.004)*75, y);
  g.lineTo(0,WORLD_H); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4;
  for (let i = 0; i < 60; i++) {
    const x = rr(30,380), y = rr(30,2460);
    g.beginPath(); g.arc(x,y,rr(16,44),0.1*Math.PI,0.75*Math.PI); g.stroke();
  }
  // beach
  g.strokeStyle = '#f2d99a'; g.lineWidth = 46;
  g.beginPath();
  for (let y = -40; y <= WORLD_H+40; y += 90) {
    const x = 452 + Math.sin(y*0.004)*75;
    if (y === -40) g.moveTo(x,y); else g.lineTo(x,y);
  }
  g.stroke();
  // lake + river
  g.fillStyle = '#3d9bc4';
  g.beginPath(); g.ellipse(1780,1520,300,185,0.3,0,6.29); g.fill();
  g.fillStyle = '#63c0dc';
  g.beginPath(); g.ellipse(1740,1480,220,120,0.3,0,6.29); g.fill();
  g.strokeStyle = '#3d9bc4'; g.lineWidth = 34; g.lineCap = 'round';
  g.beginPath(); g.moveTo(1620,1400); g.quadraticCurveTo(1250,1250,760,1330); g.quadraticCurveTo(560,1370,470,1420); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 4;
  for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(rr(1560,1980), rr(1400,1640), rr(14,40), 0.1*Math.PI, 0.8*Math.PI); g.stroke(); }
  // farm fields
  const fieldCols = ['#e8c95e','#c9d65e','#a8c256','#e2a84e','#b7d977'];
  for (let i = 0; i < 12; i++) {
    const x = 1240 + (i % 4) * 150, y = 1660 + Math.floor(i / 4) * 130;
    g.fillStyle = fieldCols[i % fieldCols.length]; g.fillRect(x, y, 138, 118);
    g.strokeStyle = 'rgba(120,90,40,0.35)'; g.lineWidth = 2;
    for (let r = 8; r < 118; r += 14) { g.beginPath(); g.moveTo(x+4,y+r); g.lineTo(x+134,y+r); g.stroke(); }
  }
  // town plaza + paths
  g.fillStyle = '#d9c49a'; g.beginPath(); g.ellipse(1080,1360,300,225,0,0,6.29); g.fill();
  g.fillStyle = '#cdb287'; g.beginPath(); g.ellipse(1080,1360,190,140,0,0,6.29); g.fill();
  g.strokeStyle = 'rgba(160,130,85,0.6)'; g.lineWidth = 3;
  for (let r = 40; r < 200; r += 38) { g.beginPath(); g.ellipse(1080,1360,r*1.35,r,0,0,6.29); g.stroke(); }
  // roads
  for (const road of ROADS) {
    g.strokeStyle = '#c8a876'; g.lineWidth = 34; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); road.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y)); g.stroke();
    g.strokeStyle = '#e3cb9c'; g.lineWidth = 24;
    g.beginPath(); road.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y)); g.stroke();
    g.strokeStyle = 'rgba(150,115,70,0.55)'; g.lineWidth = 3; g.setLineDash([16,20]);
    g.beginPath(); road.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y)); g.stroke();
    g.setLineDash([]);
  }
  // speckle
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = pick(['rgba(255,255,255,0.08)','rgba(30,90,40,0.10)','rgba(255,230,150,0.09)']);
    g.fillRect(rr(430,3380), rr(10,2480), rr(2,6), rr(2,5));
  }
})();

/* ---------- drawing helpers ---------- */
function shadow(x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,40,30,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}
function label(x, y, text, big) {
  ctx.font = (big ? '700 21px' : '700 15px') + ' Georgia, serif';
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(16,30,48,0.78)';
  ctx.beginPath(); ctx.roundRect(x - w/2, y - 15, w, 27, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,110,0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 1);
}
function drawTree(t) {
  const x = t.x, y = t.y, s = t.s;
  shadow(x + 8*s, y + 6*s, 26*s, 9*s);
  if (t.kind === 'cactus') {
    ctx.strokeStyle = '#2e7d4f'; ctx.lineWidth = 13*s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 62*s); ctx.stroke();
    ctx.lineWidth = 9*s;
    ctx.beginPath(); ctx.moveTo(x, y - 34*s); ctx.lineTo(x - 22*s, y - 34*s); ctx.lineTo(x - 22*s, y - 54*s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 44*s); ctx.lineTo(x + 22*s, y - 44*s); ctx.lineTo(x + 22*s, y - 66*s); ctx.stroke();
    ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(x, y - 66*s, 6*s, 0, 6.29); ctx.fill();
    return;
  }
  ctx.fillStyle = '#6d4a2f';
  ctx.fillRect(x - 4*s, y - 26*s, 8*s, 28*s);
  if (t.kind === 'palm') {
    ctx.strokeStyle = '#2f9e5f'; ctx.lineWidth = 7*s; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * (0.08 + i * 0.14);
      ctx.beginPath(); ctx.moveTo(x, y - 30*s);
      ctx.quadraticCurveTo(x + Math.cos(a)*34*s, y - 30*s + Math.sin(a)*30*s - 12*s,
        x + Math.cos(a)*56*s, y - 30*s + Math.sin(a)*44*s + 12*s); ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33'; ctx.beginPath(); ctx.arc(x-6*s, y-26*s, 6*s, 0, 6.29); ctx.arc(x+7*s, y-24*s, 6*s, 0, 6.29); ctx.fill();
    return;
  }
  if (t.kind === 'pine' || t.kind === 'snowpine') {
    const cols = t.kind === 'snowpine' ? ['#2c5f5d','#35706a','#41857c'] : ['#1f6b3a','#27854a','#33a05a'];
    for (let i = 0; i < 3; i++) {
      const wdt = (46 - i * 11) * s, top = y - (96 - i * 26) * s, bot = y - (30 + i * 22) * s;
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - wdt/2, bot); ctx.lineTo(x + wdt/2, bot); ctx.closePath(); ctx.fill();
      if (t.kind === 'snowpine') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - wdt*0.22, top + 20*s); ctx.lineTo(x + wdt*0.22, top + 20*s); ctx.closePath(); ctx.fill();
      }
    }
    return;
  }
  const greens = ['#2e8b47','#3aa655','#57b368','#7cc24a'];
  const base = greens[Math.floor(t.tone * 4) % 4];
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(x, y - 52*s, 34*s, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x - 26*s, y - 36*s, 24*s, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 26*s, y - 38*s, 25*s, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,190,0.35)';
  ctx.beginPath(); ctx.arc(x - 12*s, y - 66*s, 16*s, 0, 6.29); ctx.fill();
  if (t.tone > 0.72) {
    ctx.fillStyle = '#e63946';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(i*2.4+t.tone*9)*26*s, y - 48*s + Math.cos(i*1.9)*20*s, 3.6*s, 0, 6.29); ctx.fill(); }
  }
}
function drawHouse(hs) {
  const x = hs.x, y = hs.y, w = hs.w, h = hs.h;
  shadow(x + 8, y + h/2 + 4, w*0.58, 12);
  ctx.fillStyle = hs.wall; ctx.fillRect(x - w/2, y - h/2, w, h);
  ctx.fillStyle = 'rgba(120,80,40,0.25)'; ctx.fillRect(x - w/2, y + h/2 - 8, w, 8);
  ctx.fillStyle = hs.roof;
  ctx.beginPath(); ctx.moveTo(x - w/2 - 9, y - h/2 + 4); ctx.lineTo(x, y - h/2 - 34); ctx.lineTo(x + w/2 + 9, y - h/2 + 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.moveTo(x, y - h/2 - 34); ctx.lineTo(x + w/2 + 9, y - h/2 + 4); ctx.lineTo(x, y - h/2 + 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4a28'; ctx.fillRect(x - 8, y + 2, 16, h/2 - 2);
  ctx.fillStyle = '#ffe08a';
  ctx.fillRect(x - w/2 + 9, y - 8, 13, 13); ctx.fillRect(x + w/2 - 22, y - 8, 13, 13);
  ctx.strokeStyle = '#7a4a28'; ctx.lineWidth = 2;
  ctx.strokeRect(x - w/2 + 9, y - 8, 13, 13); ctx.strokeRect(x + w/2 - 22, y - 8, 13, 13);
  ctx.fillStyle = '#9b9186'; ctx.fillRect(x + w/4, y - h/2 - 26, 10, 20);
}
function drawBeacon(b) {
  const x = b.x, y = b.y;
  shadow(x + 6, y + 8, 34, 11);
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath(); ctx.moveTo(x - 20, y + 8); ctx.lineTo(x - 12, y - 88); ctx.lineTo(x + 12, y - 88); ctx.lineTo(x + 20, y + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#aebacd';
  ctx.beginPath(); ctx.moveTo(x, y - 88); ctx.lineTo(x + 12, y - 88); ctx.lineTo(x + 20, y + 8); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,75,95,0.6)'; ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - 18 + i, y + 8 - i*19); ctx.lineTo(x + 18 - i, y + 8 - i*19); ctx.stroke(); }
  ctx.fillStyle = '#5b4a68'; ctx.fillRect(x - 18, y - 104, 36, 18);
  const pulse = 0.75 + Math.sin(S.t * 3 + b.order) * 0.25;
  if (b.lit) {
    const glow = ctx.createRadialGradient(x, y - 116, 4, x, y - 116, 120);
    glow.addColorStop(0, 'rgba(255,220,130,0.95)'); glow.addColorStop(0.35, 'rgba(255,170,60,0.45)');
    glow.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 116, 120, 0, 6.29); ctx.fill();
    ctx.save(); ctx.translate(x, y - 116); ctx.rotate(Math.sin(S.t * 0.7 + b.order) * 0.5);
    ctx.fillStyle = 'rgba(255,225,150,0.35)';
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(330,-42); ctx.lineTo(330,42); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(-330,-42); ctx.lineTo(-330,42); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(x, y - 116, 15 * pulse, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(x, y - 116, 9, 0, 6.29); ctx.fill();
  } else {
    ctx.fillStyle = '#39445c'; ctx.beginPath(); ctx.arc(x, y - 116, 14, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(b.order), x, y - 115);
  }
  ctx.fillStyle = '#3d2c4e';
  ctx.beginPath(); ctx.moveTo(x - 24, y - 104); ctx.lineTo(x, y - 138); ctx.lineTo(x + 24, y - 104); ctx.closePath(); ctx.fill();
}
function drawLandmark(lm) {
  const x = lm.x, y = lm.y;
  if (lm.kind === 'lighthouse') {
    shadow(x+10,y+10,52,15);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f4f1de' : '#d1495b';
      const w1 = 46 - i*4, w2 = 42 - i*4;
      ctx.beginPath(); ctx.moveTo(x-w1/2, y-i*38); ctx.lineTo(x-w2/2, y-(i+1)*38);
      ctx.lineTo(x+w2/2, y-(i+1)*38); ctx.lineTo(x+w1/2, y-i*38); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#22304a'; ctx.fillRect(x-20, y-214, 40, 26);
    ctx.fillStyle = '#ffe08a'; ctx.fillRect(x-13, y-208, 26, 15);
    ctx.fillStyle = '#d1495b';
    ctx.beginPath(); ctx.moveTo(x-27,y-214); ctx.lineTo(x,y-244); ctx.lineTo(x+27,y-214); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'windmill') {
    shadow(x+10,y+10,54,15);
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.moveTo(x-34,y); ctx.lineTo(x-20,y-150); ctx.lineTo(x+20,y-150); ctx.lineTo(x+34,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5651d';
    ctx.beginPath(); ctx.moveTo(x-28,y-148); ctx.lineTo(x,y-186); ctx.lineTo(x+28,y-148); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a28'; ctx.fillRect(x-10,y-44,20,44);
    ctx.fillStyle = '#ffe08a'; ctx.fillRect(x-8,y-112,16,18);
    ctx.save(); ctx.translate(x, y-158); ctx.rotate(S.t * 0.55);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI/2);
      ctx.fillStyle = '#f6ecd2'; ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(14,-96); ctx.lineTo(34,-96); ctx.lineTo(10,0); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(x,y-158,9,0,6.29); ctx.fill();
  } else if (lm.kind === 'observatory') {
    shadow(x+10,y+10,72,17);
    ctx.fillStyle = '#cfd8e6'; ctx.fillRect(x-52,y-92,104,92);
    ctx.fillStyle = '#9fb2cc'; ctx.fillRect(x+8,y-92,44,92);
    ctx.fillStyle = '#31517d';
    ctx.beginPath(); ctx.arc(x,y-92,58,Math.PI,0); ctx.fill();
    ctx.fillStyle = '#f2f6fc'; ctx.fillRect(x-7,y-152,14,62);
    ctx.save(); ctx.translate(x+30,y-120); ctx.rotate(-0.7);
    ctx.fillStyle = '#e8b84b'; ctx.fillRect(-10,-92,20,96);
    ctx.fillStyle = '#31517d'; ctx.fillRect(-13,-100,26,16);
    ctx.restore();
    ctx.fillStyle = '#ffe08a';
    for (let i=0;i<4;i++) ctx.fillRect(x-40+i*26,y-58,15,20);
    ctx.fillStyle = '#31517d'; ctx.fillRect(x-11,y-38,22,38);
  } else if (lm.kind === 'castle') {
    shadow(x+12,y+12,110,20);
    ctx.fillStyle = '#a8b2c4'; ctx.fillRect(x-92,y-118,184,118);
    ctx.fillStyle = '#8d99b4'; ctx.fillRect(x+30,y-118,62,118);
    for (const tx of [-92,-30,32]) {
      ctx.fillStyle = '#b9c3d6'; ctx.fillRect(x+tx,y-178,52,178);
      ctx.fillStyle = '#415a8a';
      ctx.beginPath(); ctx.moveTo(x+tx-8,y-176); ctx.lineTo(x+tx+26,y-228); ctx.lineTo(x+tx+60,y-176); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.beginPath(); ctx.moveTo(x+tx+26,y-228); ctx.lineTo(x+tx+58,y-218); ctx.lineTo(x+tx+26,y-208); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffe08a';
    for (let i=0;i<6;i++) ctx.fillRect(x-78+i*30,y-88,14,22);
    ctx.fillStyle = '#2e3d5c';
    ctx.beginPath(); ctx.moveTo(x-24,y); ctx.lineTo(x-24,y-52); ctx.quadraticCurveTo(x,y-78,x+24,y-52); ctx.lineTo(x+24,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.fillRect(x-70,y-150,34,52); ctx.fillRect(x+36,y-150,34,52);
    ctx.fillStyle = '#ffd166'; ctx.font='700 24px Georgia,serif'; ctx.textAlign='center';
    ctx.fillText('★',x-53,y-118); ctx.fillText('★',x+53,y-118);
  } else if (lm.kind === 'peak') {
    shadow(x+14,y+12,150,22);
    ctx.fillStyle = '#7d8aa5';
    ctx.beginPath(); ctx.moveTo(x-170,y); ctx.lineTo(x-40,y-250); ctx.lineTo(x+30,y-170); ctx.lineTo(x+90,y-285); ctx.lineTo(x+190,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5f6f8c';
    ctx.beginPath(); ctx.moveTo(x+90,y-285); ctx.lineTo(x+190,y); ctx.lineTo(x+60,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x+90,y-285); ctx.lineTo(x+52,y-212); ctx.lineTo(x+78,y-196); ctx.lineTo(x+98,y-220); ctx.lineTo(x+124,y-198); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x-40,y-250); ctx.lineTo(x-72,y-190); ctx.lineTo(x-44,y-178); ctx.lineTo(x-24,y-196); ctx.lineTo(x-6,y-182); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'volcano') {
    shadow(x+16,y+14,190,26);
    ctx.fillStyle = '#5a3d3d';
    ctx.beginPath(); ctx.moveTo(x-210,y); ctx.lineTo(x-52,y-230); ctx.lineTo(x+58,y-230); ctx.lineTo(x+220,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#43302f';
    ctx.beginPath(); ctx.moveTo(x+58,y-230); ctx.lineTo(x+220,y); ctx.lineTo(x+40,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff6b35'; ctx.beginPath(); ctx.ellipse(x+2,y-232,58,17,0,0,6.29); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.ellipse(x+2,y-234,34,10,0,0,6.29); ctx.fill();
    ctx.strokeStyle = '#ff7b3f'; ctx.lineWidth = 13; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(x-18,y-222); ctx.quadraticCurveTo(x-70,y-130,x-44,y-30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+30,y-220); ctx.quadraticCurveTo(x+96,y-120,x+78,y-16); ctx.stroke();
    ctx.fillStyle = 'rgba(240,240,240,0.75)';
    for (let i=0;i<5;i++){ ctx.beginPath(); ctx.arc(x+Math.sin(S.t*0.8+i)*22+i*16, y-268-i*30, 20+i*7, 0, 6.29); ctx.fill(); }
  } else if (lm.kind === 'oasis') {
    ctx.fillStyle = '#39a7c9'; ctx.beginPath(); ctx.ellipse(x,y+16,150,62,0,0,6.29); ctx.fill();
    ctx.fillStyle = '#7fd1e8'; ctx.beginPath(); ctx.ellipse(x-24,y+4,104,40,0,0,6.29); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.7)'; ctx.lineWidth=3;
    for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(x-70+i*46,y+18,20,0.15*Math.PI,0.8*Math.PI);ctx.stroke();}
    for (const [dx,dy,s] of [[-150,-30,1.25],[150,-36,1.15],[-105,44,0.95],[118,48,1.0],[0,-78,1.1]])
      drawTree({x:x+dx,y:y+dy,s,kind:'palm',tone:0.4});
    ctx.fillStyle='#c94f38';
    ctx.beginPath();ctx.moveTo(x-190,y+52);ctx.lineTo(x-140,y-6);ctx.lineTo(x-90,y+52);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f2d5a7';
    ctx.beginPath();ctx.moveTo(x-140,y-6);ctx.lineTo(x-90,y+52);ctx.lineTo(x-140,y+52);ctx.closePath();ctx.fill();
  } else if (lm.kind === 'crystal') {
    shadow(x+10,y+12,120,20);
    ctx.fillStyle = '#4a4460';
    ctx.beginPath(); ctx.moveTo(x-150,y); ctx.lineTo(x-90,y-120); ctx.lineTo(x+10,y-160); ctx.lineTo(x+110,y-105); ctx.lineTo(x+160,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#241f38';
    ctx.beginPath(); ctx.moveTo(x-44,y); ctx.lineTo(x-40,y-78); ctx.quadraticCurveTo(x,y-112,x+44,y-78); ctx.lineTo(x+48,y); ctx.closePath(); ctx.fill();
    const cols=['#b388ff','#7ee8fa','#ff8fab','#c3a6ff'];
    for (let i=0;i<9;i++){
      const cx=x-130+i*32, hh=52+((i*37)%70);
      ctx.fillStyle=cols[i%4];
      ctx.beginPath();ctx.moveTo(cx-13,y);ctx.lineTo(cx,y-hh);ctx.lineTo(cx+14,y);ctx.closePath();ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.55)';
      ctx.beginPath();ctx.moveTo(cx,y-hh);ctx.lineTo(cx+14,y);ctx.lineTo(cx+2,y);ctx.closePath();ctx.fill();
    }
  } else if (lm.kind === 'harbor') {
    ctx.fillStyle = '#8a6a42'; ctx.fillRect(x-170,y+28,300,20);
    ctx.fillStyle = '#a07c4e';
    for(let i=0;i<12;i++) ctx.fillRect(x-168+i*26,y+28,4,20);
    for (const [dx,dy,c] of [[-120,86,'#d1495b'],[-10,104,'#1d6f8e'],[96,80,'#e0a458']]) {
      shadow(x+dx,y+dy+16,54,10);
      ctx.fillStyle=c;
      ctx.beginPath();ctx.moveTo(x+dx-52,y+dy);ctx.lineTo(x+dx+52,y+dy);ctx.lineTo(x+dx+34,y+dy+24);ctx.lineTo(x+dx-34,y+dy+24);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#6d4a2f';ctx.lineWidth=5;
      ctx.beginPath();ctx.moveTo(x+dx,y+dy);ctx.lineTo(x+dx,y+dy-78);ctx.stroke();
      ctx.fillStyle='#fff6e0';
      ctx.beginPath();ctx.moveTo(x+dx+4,y+dy-76);ctx.lineTo(x+dx+44,y+dy-8);ctx.lineTo(x+dx+4,y+dy-8);ctx.closePath();ctx.fill();
      ctx.fillStyle='#e63946';
      ctx.beginPath();ctx.moveTo(x+dx,y+dy-78);ctx.lineTo(x+dx+26,y+dy-70);ctx.lineTo(x+dx,y+dy-62);ctx.closePath();ctx.fill();
    }
    for(let i=0;i<7;i++){ctx.fillStyle=['#c98a4b','#a9713d','#e0aa6e'][i%3];ctx.fillRect(x-60+i*30,y-6-(i%2)*16,26,24);}
  } else if (lm.kind === 'farm') {
    ctx.fillStyle='#b23a2e';ctx.fillRect(x-76,y-84,152,84);
    ctx.fillStyle='#8c2b21';ctx.fillRect(x+20,y-84,56,84);
    ctx.fillStyle='#6d4a2f';
    ctx.beginPath();ctx.moveTo(x-90,y-82);ctx.lineTo(x,y-138);ctx.lineTo(x+90,y-82);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#fff6e0';ctx.lineWidth=5;
    ctx.strokeRect(x-28,y-58,56,58);
    ctx.beginPath();ctx.moveTo(x-28,y-58);ctx.lineTo(x+28,y);ctx.moveTo(x+28,y-58);ctx.lineTo(x-28,y);ctx.stroke();
    ctx.fillStyle='#ffe08a';ctx.fillRect(x-62,y-58,22,22);ctx.fillRect(x+42,y-58,22,22);
    ctx.fillStyle='#d9d9d9';ctx.fillRect(x+96,y-150,34,150);
    ctx.fillStyle='#b23a2e';ctx.beginPath();ctx.arc(x+113,y-150,19,Math.PI,0);ctx.fill();
    for(let i=0;i<5;i++){ctx.fillStyle='#e8c95e';ctx.beginPath();ctx.arc(x-130+i*30,y+34,17,0,6.29);ctx.fill();
      ctx.strokeStyle='#c9a13e';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x-130+i*30,y+34,10,0,6.29);ctx.stroke();}
  } else if (lm.kind === 'town') {
    // fountain + market stalls at plaza heart
    shadow(x+6,y+30,86,18);
    ctx.fillStyle='#9fb2cc';ctx.beginPath();ctx.ellipse(x,y+16,82,36,0,0,6.29);ctx.fill();
    ctx.fillStyle='#4db3d9';ctx.beginPath();ctx.ellipse(x,y+10,68,28,0,0,6.29);ctx.fill();
    ctx.fillStyle='#cfd8e6';ctx.fillRect(x-9,y-58,18,72);
    ctx.fillStyle='#8d99b4';ctx.beginPath();ctx.ellipse(x,y-56,34,13,0,0,6.29);ctx.fill();
    ctx.strokeStyle='rgba(190,235,255,0.9)';ctx.lineWidth=4;ctx.lineCap='round';
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(x,y-66);
      ctx.quadraticCurveTo(x+i*26,y-104,x+i*38,y-24+Math.abs(i)*8);ctx.stroke();}
    const stallCols=['#e63946','#2a9d8f','#f4a261','#7b2d8b','#1d6f8e','#e9c46a'];
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2+0.4, sx=x+Math.cos(a)*205, sy=y+Math.sin(a)*148;
      shadow(sx+5,sy+26,52,11);
      ctx.fillStyle='#8a6a42';ctx.fillRect(sx-42,sy-2,84,30);
      for(let sIdx=0;sIdx<6;sIdx++){ctx.fillStyle=sIdx%2?'#fff6e0':stallCols[i];
        ctx.beginPath();ctx.moveTo(sx-48+sIdx*16,sy-4);ctx.lineTo(sx-40+sIdx*16,sy-38);ctx.lineTo(sx-24+sIdx*16,sy-38);ctx.lineTo(sx-32+sIdx*16,sy-4);ctx.closePath();ctx.fill();}
      ctx.fillStyle=stallCols[(i+2)%6];
      for(let j=0;j<5;j++){ctx.beginPath();ctx.arc(sx-28+j*14,sy+8,6,0,6.29);ctx.fill();}
    }
    // bunting
    ctx.strokeStyle='rgba(60,50,80,0.7)';ctx.lineWidth=2;
    for(const [x1,y1,x2,y2] of [[x-250,y-120,x+250,y-130],[x-270,y+90,x+270,y+80]]){
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo((x1+x2)/2,(y1+y2)/2+44,x2,y2);ctx.stroke();
      for(let i=1;i<14;i++){const t=i/14,bx=lerp(x1,x2,t),by=lerp(y1,y2,t)+Math.sin(t*Math.PI)*40;
        ctx.fillStyle=stallCols[i%6];ctx.beginPath();ctx.moveTo(bx-8,by);ctx.lineTo(bx+8,by);ctx.lineTo(bx,by+17);ctx.closePath();ctx.fill();}
    }
  }
}

function drawPerson(x, y, coat, face, walkPh, moving, isPlayer) {
  shadow(x + 4, y + 24, 20, 7);
  const bob = moving ? Math.abs(Math.sin(walkPh)) * 4 : Math.sin(S.t * 2 + x * 0.01) * 1.2;
  const legSwing = moving ? Math.sin(walkPh) * 11 : 0;
  ctx.strokeStyle = '#33415c'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 5, y + 8 - bob); ctx.lineTo(x - 5 + legSwing, y + 24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, y + 8 - bob); ctx.lineTo(x + 6 - legSwing, y + 24); ctx.stroke();
  // coat / cloak
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 14 - bob); ctx.lineTo(x - 11, y - 22 - bob);
  ctx.quadraticCurveTo(x, y - 30 - bob, x + 11, y - 22 - bob);
  ctx.lineTo(x + 15, y + 14 - bob); ctx.quadraticCurveTo(x, y + 20 - bob, x - 15, y + 14 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.moveTo(x, y - 28 - bob); ctx.lineTo(x + 11, y - 22 - bob);
  ctx.lineTo(x + 15, y + 14 - bob); ctx.lineTo(x, y + 18 - bob); ctx.closePath(); ctx.fill();
  // belt + satchel
  ctx.fillStyle = '#5d4037'; ctx.fillRect(x - 12, y - 2 - bob, 24, 6);
  ctx.fillStyle = '#c98a4b'; ctx.fillRect(x + (face > 0 ? 8 : -18), y + 2 - bob, 11, 12);
  // arms
  ctx.strokeStyle = coat; ctx.lineWidth = 7;
  const armSwing = moving ? Math.sin(walkPh) * 8 : 2;
  ctx.beginPath(); ctx.moveTo(x - 11, y - 16 - bob); ctx.lineTo(x - 17, y + 4 - bob + armSwing * 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 11, y - 16 - bob); ctx.lineTo(x + 17, y + 4 - bob - armSwing * 0.4); ctx.stroke();
  // head + hood/hat
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(x, y - 36 - bob, 12, 0, 6.29); ctx.fill();
  if (isPlayer) {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(x, y - 40 - bob, 14, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(x - 17, y - 42 - bob, 34, 6);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x + 13, y - 46 - bob, 4.5, 0, 6.29); ctx.fill();
    // scarf streaming behind
    ctx.strokeStyle = '#f4a261'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x - face * 8, y - 26 - bob);
    ctx.quadraticCurveTo(x - face * 30, y - 22 - bob + Math.sin(S.t * 6) * 4,
      x - face * 44, y - 12 - bob + Math.sin(S.t * 6 + 1) * 6); ctx.stroke();
  } else {
    ctx.fillStyle = '#4a3728';
    ctx.beginPath(); ctx.arc(x, y - 41 - bob, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 15, y - 43 - bob, 30, 5);
  }
  ctx.fillStyle = '#22304a';
  ctx.beginPath(); ctx.arc(x + face * 4 - 4, y - 36 - bob, 1.9, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + face * 4 + 5, y - 36 - bob, 1.9, 0, 6.29); ctx.fill();
}
function drawSkiff(x, y, angle, withRider) {
  shadow(x + 8, y + 26, 62, 14);
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle * 0.18);
  // hull
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath(); ctx.moveTo(-58, 14); ctx.quadraticCurveTo(0, 34, 62, 10);
  ctx.lineTo(48, -6); ctx.lineTo(-44, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9713d'; ctx.fillRect(-46, -12, 96, 10);
  ctx.strokeStyle = '#6d4a2f'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-44, 2 + i * 7); ctx.lineTo(50, -2 + i * 7); ctx.stroke(); }
  // wheels
  for (const wx of [-34, 36]) {
    ctx.fillStyle = '#4a3728'; ctx.beginPath(); ctx.arc(wx, 26, 14, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#c98a4b'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = S.t * (S.mounted && S.moving ? 6 : 0) + i * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(wx, 26); ctx.lineTo(wx + Math.cos(a) * 12, 26 + Math.sin(a) * 12); ctx.stroke();
    }
  }
  // mast + striped sail
  ctx.strokeStyle = '#6d4a2f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-4, -108); ctx.stroke();
  const billow = Math.sin(S.t * 2.2) * 7;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#fff6e0' : '#e63946';
    ctx.beginPath();
    ctx.moveTo(0, -106 + i * 19);
    ctx.quadraticCurveTo(46 + billow, -96 + i * 19, 58, -86 + i * 17);
    ctx.lineTo(0, -87 + i * 19);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(-4, -108); ctx.lineTo(28, -100); ctx.lineTo(-4, -92); ctx.closePath(); ctx.fill();
  // lantern + crates
  ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(56, -16, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c98a4b'; ctx.fillRect(-44, -26, 22, 18);
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2; ctx.strokeRect(-44, -26, 22, 18);
  ctx.restore();
  if (withRider) drawPerson(x + 6, y - 34, '#c0392b', S.face, S.walkPh, false, true);
}
function drawSlime(sl) {
  const hop = Math.abs(Math.sin(S.t * 5 + sl.ph)) * 14;
  shadow(sl.x + 4, sl.y + 16, 24, 8);
  const squash = 1 - hop * 0.012;
  ctx.save(); ctx.translate(sl.x, sl.y - hop); ctx.scale(2 - squash > 1.12 ? 1.12 : 1 / squash * 0.96, squash);
  const g = ctx.createRadialGradient(-8, -18, 4, 0, 0, 34);
  g.addColorStop(0, sl.hurt > 0 ? '#ffffff' : '#ffb35c');
  g.addColorStop(0.55, '#ff7b3f'); g.addColorStop(1, '#d94f30');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 27, Math.PI, 0);
  ctx.quadraticCurveTo(27, 16, 0, 16); ctx.quadraticCurveTo(-27, 16, -27, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,150,0.9)';
  ctx.beginPath(); ctx.ellipse(-9, -17, 9, 6, -0.5, 0, 6.29); ctx.fill();
  // flame tuft
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(-7, -24);
  ctx.quadraticCurveTo(0, -44 - Math.sin(S.t * 9 + sl.ph) * 5, 8, -24);
  ctx.quadraticCurveTo(0, -17, -7, -24); ctx.fill();
  ctx.fillStyle = '#40231c';
  ctx.beginPath(); ctx.arc(-9, -4, 3.4, 0, 6.29); ctx.arc(10, -4, 3.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#40231c'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 4, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
  if (sl.hp < 3) {
    ctx.fillStyle = 'rgba(20,30,48,0.7)'; ctx.fillRect(sl.x - 20, sl.y - 52 - hop, 40, 6);
    ctx.fillStyle = '#ff5964'; ctx.fillRect(sl.x - 19, sl.y - 51 - hop, 38 * sl.hp / 3, 4);
  }
}

/* ---------- update ---------- */
function isWater(x, y) {
  if (x < 430 + Math.sin(y * 0.004) * 75 - 6) return true;
  const dx = (x - 1780) / 285, dy = (y - 1520) / 172;
  if (dx * dx + dy * dy < 1) return true;
  const odx = (x - 2960) / 140, ody = (y - 836) / 56;
  if (odx * odx + ody * ody < 1) return true;
  return false;
}
function update(dt) {
  S.t += dt;
  if (SHOT) return; // staged screenshot state: render it exactly as set
  if (S.mode !== 'play') return;
  S.elapsed += dt;
  S.bannerT = Math.max(0, S.bannerT - dt);
  S.talkT = Math.max(0, S.talkT - dt);
  S.swingCd = Math.max(0, S.swingCd - dt);
  S.hurtCd = Math.max(0, S.hurtCd - dt);
  S.swing = Math.max(0, S.swing - dt * 3.4);
  S.shake = Math.max(0, S.shake - dt * 22);

  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const mag = Math.hypot(mx, my) || 1;
  mx /= mag; my /= mag;
  S.moving = (mx !== 0 || my !== 0);
  const sprint = (keys.shift) && S.stamina > 1 && S.moving && !S.mounted;
  if (sprint) S.stamina = Math.max(0, S.stamina - dt * 26);
  else S.stamina = Math.min(100, S.stamina + dt * 15);
  const speed = S.mounted ? 470 : (sprint ? 330 : 215);
  if (S.moving) {
    S.face = mx < -0.1 ? -1 : (mx > 0.1 ? 1 : S.face);
    S.walkPh += dt * (S.mounted ? 4 : 11);
    const nx = clamp(S.px + mx * speed * dt, 455, WORLD_W - 60);
    const ny = clamp(S.py + my * speed * dt, 70, WORLD_H - 60);
    if (!isWater(nx, S.py)) S.px = nx;
    if (!isWater(S.px, ny)) S.py = ny;
    if (S.mounted) {
      S.skiffX = S.px; S.skiffY = S.py;
      S.skiffA = Math.atan2(my, mx);
      if (rnd() < 0.5) S.particles.push({ x: S.px - mx * 55, y: S.py + 22, vx: -mx * 40 + rr(-20,20),
        vy: rr(-30, 0), life: 0.55, max: 0.55, color: 'rgba(230,205,160,0.8)', s: rr(3, 7) });
    }
  }
  // camera
  S.camX = lerp(S.camX, S.px, 1 - Math.pow(0.0015, dt));
  S.camY = lerp(S.camY, S.py, 1 - Math.pow(0.0015, dt));
  S.camX = clamp(S.camX, W / 2 - 80, WORLD_W - W / 2 + 80);
  S.camY = clamp(S.camY, H / 2 - 60, WORLD_H - H / 2 + 60);

  // shards
  for (const sh of SHARDS) {
    if (!sh.taken && Math.hypot(sh.x - S.px, sh.y - S.py) < 46) {
      sh.taken = true; S.shards++;
      burst(sh.x, sh.y - 18, '#ffe08a', 16, 150);
      floater(sh.x, sh.y - 52, '+1 star shard', '#ffe08a');
      log('Star shard gathered (' + S.shards + '/24).');
    }
  }
  // slimes
  for (const sl of SLIMES) {
    if (sl.dead) continue;
    sl.hurt = Math.max(0, sl.hurt - dt);
    const d = Math.hypot(S.px - sl.x, S.py - sl.y);
    if (d < 330 && d > 34) {
      const sp = 92 + Math.sin(S.t * 2 + sl.ph) * 18;
      sl.x += (S.px - sl.x) / d * sp * dt;
      sl.y += (S.py - sl.y) / d * sp * dt;
    } else if (d >= 330) {
      sl.x += Math.sin(S.t * 0.7 + sl.ph) * 14 * dt;
      sl.y += Math.cos(S.t * 0.6 + sl.ph) * 11 * dt;
    }
    if (d < 42 && S.hurtCd <= 0 && !S.won) {
      S.hurtCd = 0.9; S.hp -= 1; S.shake = 7;
      burst(S.px, S.py - 20, '#ff5964', 12, 170);
      floater(S.px, S.py - 74, '-1 HP', '#ff8fa3');
      if (S.hp <= 0) {
        S.hp = S.maxHp; S.px = 1080; S.py = 1420; S.mounted = false;
        S.skiffX = 1165; S.skiffY = 1445;
        banner('You wake in Saltwind Town');
        log('Mara dragged you home. Beacons stay lit.');
      }
    }
  }
  // particles + floaters
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt; }
  S.particles = S.particles.filter(p => p.life > 0);
  for (const f of S.floaters) { f.y -= 42 * dt; f.life -= dt; }
  S.floaters = S.floaters.filter(f => f.life > 0);
  if (S.won) S.winT += dt;
}
function trySwing() {
  if (S.mode !== 'play' || S.swingCd > 0) return;
  S.swing = 1; S.swingCd = 0.34;
  let hitAny = false;
  for (const sl of SLIMES) {
    if (sl.dead) continue;
    const d = Math.hypot(sl.x - S.px, sl.y - S.py);
    if (d < 105) {
      hitAny = true; sl.hp -= 1; sl.hurt = 0.25;
      sl.x += (sl.x - S.px) / (d || 1) * 42;
      sl.y += (sl.y - S.py) / (d || 1) * 42;
      burst(sl.x, sl.y - 16, '#ffb35c', 13, 210);
      if (sl.hp <= 0) {
        sl.dead = true; S.kills++;
        const gain = 6 + Math.floor(rnd() * 9);
        S.coins += gain;
        burst(sl.x, sl.y - 14, '#ffd166', 26, 260);
        floater(sl.x, sl.y - 58, '+' + gain + ' coins', '#ffd166');
        log('Ember slime doused. +' + gain + ' coins.');
      }
    }
  }
  if (!hitAny) burst(S.px + S.face * 52, S.py - 26, 'rgba(255,255,255,0.85)', 4, 90);
}
function tryInteract() {
  if (S.mode !== 'play') return;
  const nb = nextBeacon();
  if (nb && Math.hypot(nb.x - S.px, nb.y - S.py) < 120) { lightBeacon(nb); return; }
  for (const b of beacons) {
    if (!b.lit && Math.hypot(b.x - S.px, b.y - S.py) < 120) { lightBeacon(b); return; }
  }
  for (const npc of NPCS) {
    if (Math.hypot(npc.x - S.px, npc.y - S.py) < 95) {
      S.talk = npc.name + ': "' + npc.line + '"'; S.talkT = 4;
      log(S.talk);
      return;
    }
  }
}
function lightBeacon(b) {
  b.lit = true;
  burst(b.x, b.y - 116, '#ffd166', 70, 340);
  burst(b.x, b.y - 116, '#fff3c4', 40, 220);
  S.coins += 25;
  banner('Beacon ' + litCount() + ' of 7 lit — ' + b.name);
  log(b.name + ' beacon relit! +25 coins.');
  if (litCount() === 7) {
    S.won = true; S.winT = 0;
    banner('THE COAST IS LIT AGAIN');
    log('All seven beacons burn. The atlas is complete.');
  }
}
function toggleMount() {
  if (S.mode !== 'play') return;
  if (S.mounted) {
    S.mounted = false;
    S.skiffX = S.px; S.skiffY = S.py;
    if (!isWater(S.px + 46, S.py)) S.px += 46; else if (!isWater(S.px - 46, S.py)) S.px -= 46;
    log('You step off the sail-skiff.');
  } else if (Math.hypot(S.skiffX - S.px, S.skiffY - S.py) < 110) {
    S.mounted = true;
    S.px = S.skiffX; S.py = S.skiffY;
    log('Sail-skiff away! Twice walking speed.');
  } else {
    log('Your skiff is ' + Math.round(Math.hypot(S.skiffX - S.px, S.skiffY - S.py) / 10) + ' paces away.');
  }
}

/* ---------- render ---------- */
function routePoints() {
  const nb = nextBeacon();
  if (!nb) return [];
  const pts = [{ x: S.px, y: S.py }];
  // bend the route through the nearest road town waypoint for a readable path
  const midX = (S.px + nb.x) / 2 + Math.sin((nb.order) * 1.7) * 130;
  const midY = (S.py + nb.y) / 2 + Math.cos((nb.order) * 1.3) * 110;
  pts.push({ x: midX, y: midY }, { x: nb.x, y: nb.y - 60 });
  return pts;
}
function drawRoute(g, ox, oy, scaleX, scaleY) {
  const scale = scaleX; if (scaleY === undefined) scaleY = scaleX;
  const pts = routePoints();
  if (pts.length < 2) return;
  g.save();
  g.strokeStyle = 'rgba(255,190,60,0.95)'; g.lineWidth = Math.max(3, 6 * scale);
  g.setLineDash([14 * scale + 4, 11 * scale + 4]); g.lineCap = 'round';
  g.shadowColor = 'rgba(120,60,0,0.8)'; g.shadowBlur = 5;
  g.beginPath();
  pts.forEach((p, i) => {
    const x = ox + p.x * scaleX, y = oy + p.y * scaleY;
    if (i === 0) g.moveTo(x, y);
    else {
      const prev = pts[i - 1];
      g.quadraticCurveTo(ox + prev.x * scaleX, oy + prev.y * scaleY, x, y);
    }
  });
  g.stroke();
  g.setLineDash([]);
  const end = pts[pts.length - 1];
  const ex = ox + end.x * scaleX, ey = oy + end.y * scaleY;
  g.fillStyle = '#ffd166'; g.strokeStyle = '#8a5a00'; g.lineWidth = 2;
  g.beginPath(); g.arc(ex, ey, Math.max(7, 13 * scale), 0, 6.29); g.fill(); g.stroke();
  g.fillStyle = '#7a4a00'; g.font = '700 ' + Math.max(11, 17 * scale) + 'px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('★', ex, ey + 1);
  g.restore();
}
function renderWorld() {
  const shX = S.shake ? rr(-S.shake, S.shake) : 0;
  const shY = S.shake ? rr(-S.shake, S.shake) : 0;
  const camX = S.camX - W / 2 + shX, camY = S.camY - H / 2 + shY;
  ctx.fillStyle = '#2e6b46'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(terrain, camX, camY, W, H, 0, 0, W, H);
  ctx.save();
  ctx.translate(-camX, -camY);
  const view = { x0: camX - 220, x1: camX + W + 220, y0: camY - 260, y1: camY + H + 160 };
  const inView = (x, y) => x > view.x0 && x < view.x1 && y > view.y0 && y < view.y1;

  // flowers + rocks (ground layer)
  for (const f of FLOWERS) {
    if (!inView(f.x, f.y) || isWater(f.x, f.y)) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, 6.29); ctx.fill();
  }
  for (const r of ROCKS) {
    if (!inView(r.x, r.y) || isWater(r.x, r.y)) continue;
    ctx.fillStyle = r.tone > 0.5 ? '#98a2b3' : '#7d8798';
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.s, r.s * 0.62, r.tone * 2, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(r.x - r.s * 0.3, r.y - r.s * 0.25, r.s * 0.45, r.s * 0.25, 0, 0, 6.29); ctx.fill();
  }
  // gold route to next beacon
  drawRoute(ctx, 0, 0, 1);
  // shards
  for (const sh of SHARDS) {
    if (sh.taken || !inView(sh.x, sh.y)) continue;
    const bobY = Math.sin(S.t * 3 + sh.ph) * 6;
    const glow = ctx.createRadialGradient(sh.x, sh.y - 22 + bobY, 2, sh.x, sh.y - 22 + bobY, 42);
    glow.addColorStop(0, 'rgba(255,224,138,0.9)'); glow.addColorStop(1, 'rgba(255,224,138,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sh.x, sh.y - 22 + bobY, 42, 0, 6.29); ctx.fill();
    ctx.save(); ctx.translate(sh.x, sh.y - 22 + bobY); ctx.rotate(Math.sin(S.t * 2 + sh.ph) * 0.4);
    ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#c98a1d'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? 8 : 19;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // y-sorted scene objects
  const drawables = [];
  for (const t of TREES) if (inView(t.x, t.y) && !isWater(t.x, t.y)) drawables.push({ y: t.y, f: () => drawTree(t) });
  for (const hs of HOUSES) if (inView(hs.x, hs.y)) drawables.push({ y: hs.y + 20, f: () => drawHouse(hs) });
  for (const lm of LANDMARKS) if (inView(lm.x, lm.y)) drawables.push({ y: lm.y + 14, f: () => drawLandmark(lm) });
  for (const b of beacons) if (inView(b.x, b.y)) drawables.push({ y: b.y + 10, f: () => drawBeacon(b) });
  for (const npc of NPCS) if (inView(npc.x, npc.y)) drawables.push({ y: npc.y + 24, f: () => {
    drawPerson(npc.x, npc.y, npc.coat, 1, 0, false, false);
    ctx.fillStyle = '#ffd166'; ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('!', npc.x, npc.y - 66 + Math.sin(S.t * 3) * 3);
  }});
  for (const sl of SLIMES) if (!sl.dead && inView(sl.x, sl.y)) drawables.push({ y: sl.y + 16, f: () => drawSlime(sl) });
  if (!S.mounted && inView(S.skiffX, S.skiffY))
    drawables.push({ y: S.skiffY + 30, f: () => drawSkiff(S.skiffX, S.skiffY, S.skiffA, false) });
  drawables.push({ y: S.py + 30, f: () => {
    if (S.mounted) drawSkiff(S.px, S.py, S.skiffA, true);
    else {
      if (S.hurtCd > 0.55 && Math.floor(S.t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
      drawPerson(S.px, S.py, '#c0392b', S.face, S.walkPh, S.moving, true);
      ctx.globalAlpha = 1;
    }
    // sword swing arc
    if (S.swing > 0) {
      ctx.save(); ctx.translate(S.px, S.py - 24);
      const a0 = S.face > 0 ? -1.5 + (1 - S.swing) * 2.4 : Math.PI + 1.5 - (1 - S.swing) * 2.4;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 74, a0, a0 + S.face * 0.85); ctx.stroke();
      ctx.strokeStyle = 'rgba(160,220,255,0.6)'; ctx.lineWidth = 17;
      ctx.beginPath(); ctx.arc(0, 0, 66, a0, a0 + S.face * 0.7); ctx.stroke();
      ctx.restore();
    }
    // player marker
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
    const my = S.py - (S.mounted ? 148 : 84) + Math.sin(S.t * 4) * 4;
    ctx.beginPath(); ctx.moveTo(S.px - 10, my); ctx.lineTo(S.px + 10, my); ctx.lineTo(S.px, my + 15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }});
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // landmark name plates (always on top)
  for (const lm of LANDMARKS) {
    if (!inView(lm.x, lm.y)) continue;
    const near = Math.hypot(lm.x - S.px, lm.y - S.py) < 620;
    label(lm.x, lm.y - (lm.kind === 'volcano' ? 300 : lm.kind === 'peak' ? 330 :
      lm.kind === 'castle' ? 262 : lm.kind === 'lighthouse' ? 282 : 196), lm.name, near);
  }
  // particles + floaters
  for (const p of S.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
  for (const f of S.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.strokeStyle = 'rgba(20,30,48,0.85)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // drifting cloud shadows + warm vignette
  ctx.fillStyle = 'rgba(30,50,80,0.10)';
  for (let i = 0; i < 4; i++) {
    const cx = ((S.t * 17 + i * 430) % (W + 520)) - 260;
    const cy = 90 + i * 165 + Math.sin(S.t * 0.4 + i) * 24;
    ctx.beginPath(); ctx.ellipse(cx, cy, 210, 52, 0, 0, 6.29); ctx.fill();
  }
  const vg = ctx.createRadialGradient(W/2, H/2, H*0.42, W/2, H/2, H*0.95);
  vg.addColorStop(0, 'rgba(255,190,90,0)'); vg.addColorStop(1, 'rgba(24,20,52,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
function panel(x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(14,28,46,' + (alpha || 0.82) + ')';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,110,0.75)'; ctx.lineWidth = 2; ctx.stroke();
}
function drawMinimap(x, y, w, h, full) {
  panel(x - 8, y - 34, w + 16, h + 44, full ? 0.94 : 0.86);
  ctx.fillStyle = '#ffe9bd'; ctx.font = '700 ' + (full ? 24 : 16) + 'px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(full ? '✦ SALTWIND ATLAS — THE WHOLE COAST' : '✦ SALTWIND ATLAS', x, y - 16);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.clip();
  ctx.drawImage(terrain, 0, 0, WORLD_W, WORLD_H, x, y, w, h);
  ctx.fillStyle = 'rgba(20,40,70,0.14)'; ctx.fillRect(x, y, w, h);
  const sx = w / WORLD_W, sy = h / WORLD_H;
  drawRoute(ctx, x, y, sx, sy);
  for (const lm of LANDMARKS) {
    ctx.fillStyle = '#fff6e0'; ctx.strokeStyle = '#33415c'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x + lm.x * sx, y + lm.y * sy, full ? 6 : 4, 0, 6.29); ctx.fill(); ctx.stroke();
    if (full) {
      ctx.fillStyle = '#10233c'; ctx.font = '700 15px Georgia, serif';
      if (lm.x > 2700) { ctx.textAlign = 'right'; ctx.fillText(lm.name, x + lm.x * sx - 12, y + lm.y * sy + 1); }
      else { ctx.textAlign = 'left'; ctx.fillText(lm.name, x + lm.x * sx + 10, y + lm.y * sy + 1); }
    }
  }
  for (const b of beacons) {
    const bx = x + b.x * sx, by = y + b.y * sy;
    ctx.fillStyle = b.lit ? '#ffd166' : '#5b6b84';
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, full ? 12 : 8, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = b.lit ? '#7a4a00' : '#e8eef7';
    ctx.font = '700 ' + (full ? 14 : 10) + 'px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(b.lit ? '★' : String(b.order), bx, by + 1);
  }
  // player arrow
  const px = x + S.px * sx, py = y + S.py * sy;
  ctx.fillStyle = '#e63946'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px, py - (full ? 15 : 10)); ctx.lineTo(px + (full ? 10 : 7), py + (full ? 11 : 8));
  ctx.lineTo(px - (full ? 10 : 7), py + (full ? 11 : 8)); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,205,110,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.stroke();
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}
function drawHUD() {
  const nb = nextBeacon();
  // quest panel top-left
  panel(16, 14, 408, 128);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166'; ctx.font = '700 23px Georgia, serif';
  ctx.fillText('✦ SALTWIND ATLAS', 34, 40);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(nb ? 'Quest: relight ' + nb.name : 'Quest complete — coast relit!', 34, 70);
  ctx.fillStyle = '#cfe3f5'; ctx.font = '16px Georgia, serif';
  const dTxt = nb ? Math.round(Math.hypot(nb.x - S.px, nb.y - S.py) / 10) + ' paces · follow the gold route' : 'Every harbour can see home again.';
  ctx.fillText(dTxt, 34, 96);
  // beacon pips
  for (let i = 0; i < 7; i++) {
    const bx = 46 + i * 34, by = 122;
    ctx.fillStyle = beacons[i].lit ? '#ffd166' : '#43536b';
    ctx.strokeStyle = '#ffe9bd'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(bx, by, 12, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = beacons[i].lit ? '#7a4a00' : '#dbe7f5';
    ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(beacons[i].lit ? '★' : String(i + 1), bx, by + 1);
  }
  ctx.fillStyle = '#ffe9bd'; ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(litCount() + ' / 7 beacons', 292, 122);
  // status panel bottom-left
  panel(16, H - 118, 356, 102);
  for (let i = 0; i < S.maxHp; i++) {
    ctx.fillStyle = i < S.hp ? '#ff5964' : '#43536b';
    const hx = 40 + i * 26, hy = H - 92;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 8);
    ctx.bezierCurveTo(hx - 11, hy - 4, hx - 5, hy - 14, hx, hy - 6);
    ctx.bezierCurveTo(hx + 5, hy - 14, hx + 11, hy - 4, hx, hy + 8);
    ctx.fill();
  }
  ctx.fillStyle = '#2c3e57'; ctx.beginPath(); ctx.roundRect(34, H - 68, 220, 13, 6); ctx.fill();
  ctx.fillStyle = '#7ee081'; ctx.beginPath(); ctx.roundRect(34, H - 68, 220 * S.stamina / 100, 13, 6); ctx.fill();
  ctx.fillStyle = '#ffe9bd'; ctx.font = '700 18px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('◉ ' + S.coins + ' coins   ★ ' + S.shards + '/24 shards   ⚔ ' + S.kills, 34, H - 34);
  // clock + controls bottom-right
  panel(W - 432, H - 74, 416, 58);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('☀ ' + fmtTime(S.elapsed) + '   WASD walk · E skiff · SPACE sword', W - 414, H - 52);
  ctx.fillStyle = '#cfe3f5'; ctx.font = '15px Georgia, serif';
  ctx.fillText('F light / talk · M map · SHIFT sprint · click also swings', W - 414, H - 28);
  // log bottom-center-left above status
  ctx.font = '15px Georgia, serif'; ctx.textAlign = 'left';
  S.log.slice(-3).forEach((line, i, arr) => {
    const ly = H - 140 - (arr.length - 1 - i) * 23;
    ctx.fillStyle = 'rgba(14,28,46,0.66)';
    const wdt = ctx.measureText(line).width + 20;
    ctx.beginPath(); ctx.roundRect(16, ly - 12, wdt, 22, 7); ctx.fill();
    ctx.fillStyle = i === arr.length - 1 ? '#ffffff' : '#b9cfe4';
    ctx.fillText(line, 26, ly);
  });
  // objective edge arrow
  if (nb && !S.mapOpen) {
    const ang = Math.atan2(nb.y - S.py, nb.x - S.px);
    const ax = W / 2 + Math.cos(ang) * 300, ay = 118 + Math.sin(ang) * 26;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-5, 0); ctx.lineTo(-12, 11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffe9bd'; ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(nb.name, ax, ay - 24);
  }
  // banner
  if (S.bannerT > 0) {
    ctx.globalAlpha = clamp(S.bannerT, 0, 1);
    panel(W / 2 - 360, 150, 720, 62, 0.9);
    ctx.fillStyle = '#ffd166'; ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(S.banner, W / 2, 182);
    ctx.globalAlpha = 1;
  }
  if (S.talkT > 0) {
    panel(W / 2 - 380, H - 196, 760, 54, 0.92);
    ctx.fillStyle = '#ffffff'; ctx.font = '19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(S.talk, W / 2, H - 169);
  }
  drawMinimap(W - 316, 48, 292, 215, false);
  if (S.mapOpen) {
    ctx.fillStyle = 'rgba(10,20,38,0.55)'; ctx.fillRect(0, 0, W, H);
    drawMinimap(150, 92, 980, 540, true);
    ctx.fillStyle = '#ffe9bd'; ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Gold route = next beacon · ★ = lit · red arrow = you · M to close', W / 2, H - 34);
  }
  if (S.won) drawVictory();
}
function drawVictory() {
  ctx.fillStyle = 'rgba(12,22,44,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 390, 128, 780, 420, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '700 54px Georgia, serif';
  ctx.fillText('★ THE COAST IS LIT ★', W / 2, 196);
  ctx.fillStyle = '#ffffff'; ctx.font = '22px Georgia, serif';
  ctx.fillText('All seven beacons burn from Gullcry to Crystal Hollow.', W / 2, 242);
  ctx.fillText('Every ship, skiff and lost cartographer can find home.', W / 2, 274);
  const score = 700 + S.shards * 40 + S.kills * 25 + S.coins * 2 +
    Math.max(0, 900 - Math.floor(S.elapsed) * 2);
  const grade = score >= 1900 ? 'S' : score >= 1600 ? 'A' : score >= 1300 ? 'B' : 'C';
  ctx.font = '700 27px Georgia, serif'; ctx.fillStyle = '#ffe9bd';
  ctx.fillText('Beacons 7/7    Shards ' + S.shards + '/24    Slimes ' + S.kills, W / 2, 338);
  ctx.fillText('Coins ' + S.coins + '    Time ' + fmtTime(S.elapsed) + '    Score ' + score, W / 2, 382);
  ctx.fillStyle = '#ffd166'; ctx.font = '700 76px Georgia, serif';
  ctx.fillText('GRADE ' + grade, W / 2, 462);
  ctx.fillStyle = '#cfe3f5'; ctx.font = '18px Georgia, serif';
  ctx.fillText('Press R to chart the coast again', W / 2, 514);
  // confetti
  for (let i = 0; i < 90; i++) {
    const cx = (i * 149 + S.winT * 60) % W;
    const cy = (i * 83 + S.winT * (70 + (i % 5) * 22)) % H;
    ctx.fillStyle = ['#ffd166','#ff8fab','#7ee8fa','#95e06c','#ffffff'][i % 5];
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(S.winT * 3 + i);
    ctx.fillRect(-6, -3, 12, 6); ctx.restore();
  }
}
function drawTitle() {
  S.camX = 1080 + Math.sin(S.t * 0.12) * 180;
  S.camY = 1300 + Math.cos(S.t * 0.1) * 90;
  renderWorld();
  ctx.fillStyle = 'rgba(10,22,44,0.38)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 470, 86, 940, 470, 0.9);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '700 76px Georgia, serif';
  ctx.fillText('SALTWIND ATLAS', W / 2, 180);
  ctx.fillStyle = '#ffffff'; ctx.font = 'italic 28px Georgia, serif';
  ctx.fillText('Relight the Seven Beacons', W / 2, 228);
  ctx.font = '21px Georgia, serif'; ctx.fillStyle = '#d9ecfa';
  ctx.fillText('Cross one whole coast — harbour, town, windmill, castle,', W / 2, 286);
  ctx.fillText('snow peak, oasis, volcano and crystal hollow — on foot', W / 2, 318);
  ctx.fillText('or by sail-skiff. Follow the gold route, douse ember slimes,', W / 2, 350);
  ctx.fillText('gather star shards and light every beacon before dusk.', W / 2, 382);
  ctx.fillStyle = '#ffe9bd'; ctx.font = '700 21px Georgia, serif';
  ctx.fillText('WASD walk · E mount skiff · SPACE / click sword · F light & talk · M map', W / 2, 442);
  const pulse = 0.72 + Math.sin(S.t * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166'; ctx.font = '700 34px Georgia, serif';
  ctx.fillText('▶  PRESS ENTER OR CLICK TO SET SAIL', W / 2, 508);
  ctx.globalAlpha = 1;
}
function render() {
  if (S.mode === 'title') { drawTitle(); return; }
  renderWorld();
  drawHUD();
}

/* ---------- input ---------- */
function startGame() {
  if (S.mode === 'title') { S.mode = 'play'; S.startT = S.t; banner('Relight the Seven Beacons'); }
}
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (e.repeat) return;
  keys[k] = true;
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
  if (k === 'enter') startGame();
  if (S.mode !== 'play') return;
  if (k === ' ') trySwing();
  if (k === 'e') toggleMount();
  if (k === 'f') tryInteract();
  if (k === 'm') S.mapOpen = !S.mapOpen;
  if (k === 'r' && S.won) location.reload();
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('mousemove', (e) => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * W;
  mouse.y = (e.clientY - r.top) / r.height * H;
});
cv.addEventListener('mousedown', () => {
  if (S.mode === 'title') { startGame(); return; }
  S.face = mouse.x >= W / 2 ? 1 : -1;
  trySwing();
});

/* ---------- screenshot staging (real game states, ?shot=) ---------- */
function stageShot(name) {
  S.mode = 'play'; S.elapsed = 214; S.coins = 86; S.shards = 7; S.kills = 5; S.hp = 9;
  if (name === 'cover') {
    // mounted in Saltwind Town plaza, route running to the first beacon
    beacons[0].lit = false;
    S.px = 875; S.py = 1115; S.mounted = true; S.face = -1;
    S.skiffX = S.px; S.skiffY = S.py; S.skiffA = -0.5;
    S.camX = 985; S.camY = 1245;
    S.log = ['Mara: Seven beacons, one atlas.', 'Gold route set: Gullcry Lighthouse.'];
    S.bannerT = 0;
  } else if (name === 'play') {
    // sword out against ember slimes below Castle Brinewatch, two beacons lit
    beacons[0].lit = true; beacons[1].lit = true;
    S.px = 2285; S.py = 1185; S.face = 1; S.mounted = false;
    S.skiffX = 2165; S.skiffY = 1235;
    S.camX = 2295; S.camY = 1095;
    S.swing = 0.72; S.elapsed = 486; S.coins = 164; S.shards = 11; S.kills = 9;
    const spots = [[2375,1155],[2425,1220],[2215,1270],[2350,1075]];
    spots.forEach(([x,y], i) => { SLIMES[i].x = x; SLIMES[i].y = y; SLIMES[i].hp = i === 0 ? 1 : 3; });
    burst(2375, 1130, '#ffb35c', 18, 220);
    floater(2375, 1086, '+11 coins', '#ffd166');
    S.log = ['Barley Windmill beacon relit!', 'Ember slimes guard the castle road.'];
  } else if (name === 'map') {
    beacons[0].lit = true; beacons[1].lit = true; beacons[2].lit = true;
    S.px = 2050; S.py = 760; S.mounted = true;
    S.skiffX = S.px; S.skiffY = S.py;
    S.camX = 2050; S.camY = 760; S.mapOpen = true;
    S.elapsed = 642; S.coins = 238; S.shards = 15; S.kills = 13;
    S.log = ['Starfall Observatory beacon relit!', 'Next: Castle Brinewatch.'];
  } else if (name === 'end') {
    beacons.forEach(b => { b.lit = true; });
    S.px = 1960; S.py = 2105; S.face = 1; S.mounted = false;
    S.skiffX = 1865; S.skiffY = 2145;
    S.camX = 1960; S.camY = 2030;
    S.won = true; S.winT = 1.6; S.elapsed = 913;
    S.coins = 412; S.shards = 21; S.kills = 24; S.hp = 8;
    S.log = ['Crystal Hollow beacon relit!', 'All seven beacons burn.'];
  }
}
if (SHOT) stageShot(SHOT);

/* ---------- main loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
