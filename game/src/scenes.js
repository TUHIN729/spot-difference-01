// Six handcrafted night scenes, painted procedurally on canvas.
//
// Each painter takes (ctx, alt) where alt is the set of mutation keys for the
// ALTERED panel (empty for the ORIGINAL). A painter branches on alt.has(key)
// at exactly the spots listed in its differences, so the two panels are the
// same drawing except for the catalogued changes. All randomness is seeded,
// so both panels — and every replay — draw identical stars, rain and windows.
import { diff } from './differences.js';

// ---------------------------------------------------------------- helpers
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sky(ctx, top, bottom, horizon = 520) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 600, horizon);
}
function stars(ctx, seed, count, maxY = 300) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * 600, y = r() * maxY, s = 0.8 + r() * 1.8;
    ctx.fillStyle = `rgba(255,246,220,${0.35 + r() * 0.6})`;
    ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill();
    if (s > 2.1) { // sparkle cross on the brightest
      ctx.strokeStyle = 'rgba(255,246,220,.5)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6);
      ctx.stroke();
    }
  }
}
function brightStar(ctx, x, y, r = 9) {
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, rad = i % 2 ? r * 0.38 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,160,.35)';
  ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, 7); ctx.fill();
}
function moon(ctx, x, y, r, crescent = true) {
  ctx.fillStyle = 'rgba(255,238,190,.22)';
  ctx.beginPath(); ctx.arc(x, y, r * 1.65, 0, 7); ctx.fill();
  ctx.fillStyle = '#f7e8bb';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  if (crescent) {
    ctx.fillStyle = 'rgba(27,20,70,.92)';
    ctx.beginPath(); ctx.arc(x + r * 0.45, y - r * 0.22, r * 0.86, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(214,192,140,.8)';
    for (const [dx, dy, cr] of [[-0.35, 0.2, 0.18], [0.25, -0.3, 0.13], [0.4, 0.35, 0.1]]) {
      ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, cr * r, 0, 7); ctx.fill();
    }
  }
}
function lantern(ctx, x, y, r, color) {
  ctx.fillStyle = color.replace(')', ',.28)').replace('rgb', 'rgba');
  ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,.55)'; ctx.lineWidth = 1.4;
  for (const f of [-0.5, 0, 0.5]) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.abs(r * 0.82 * (1 - Math.abs(f))), r, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = '#5a3410';
  ctx.fillRect(x - r * 0.4, y - r - 4, r * 0.8, 5);
  ctx.fillRect(x - r * 0.4, y + r - 1, r * 0.8, 5);
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + r + 4); ctx.lineTo(x, y + r + 13); ctx.stroke();
}
function wireLanterns(ctx, x0, y0, x1, y1, sag, colors, r = 11) {
  ctx.strokeStyle = 'rgba(15,10,40,.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag * 2, x1, y1); ctx.stroke();
  colors.forEach((c, i) => {
    const t = (i + 0.5) / colors.length;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (Math.max(y0, y1) + sag * 2) + t * t * y1;
    ctx.strokeStyle = 'rgba(15,10,40,.85)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 9); ctx.stroke();
    lantern(ctx, x, y + 9 + r, r, c);
  });
}
function signBoard(ctx, x, y, w, h, text, bg, fg, fontPx = 21) {
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 7); ctx.fill();
  ctx.strokeStyle = fg; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 5); ctx.stroke();
  ctx.fillStyle = fg; ctx.font = `800 ${fontPx}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}
function person(ctx, x, groundY, h, shirt, hatColor, pants = '#2c2757') {
  const headY = groundY - h + 13;
  ctx.strokeStyle = pants; ctx.lineWidth = h * 0.11; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, groundY - h * 0.42); ctx.lineTo(x - h * 0.13, groundY);
  ctx.moveTo(x, groundY - h * 0.42); ctx.lineTo(x + h * 0.15, groundY);
  ctx.stroke();
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.roundRect(x - h * 0.17, headY + 11, h * 0.34, h * 0.46, 8); ctx.fill();
  ctx.strokeStyle = shirt; ctx.lineWidth = h * 0.09;
  ctx.beginPath();
  ctx.moveTo(x - h * 0.15, headY + 18); ctx.lineTo(x - h * 0.3, groundY - h * 0.45);
  ctx.moveTo(x + h * 0.15, headY + 18); ctx.lineTo(x + h * 0.3, groundY - h * 0.45);
  ctx.stroke();
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath(); ctx.arc(x, headY, 12, 0, 7); ctx.fill();
  if (hatColor) {
    ctx.fillStyle = hatColor;
    ctx.beginPath(); ctx.ellipse(x, headY - 8, 19, 6, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, headY - 9, 11, Math.PI, 0); ctx.fill();
  }
}
function cat(ctx, x, y, color = '#33304f', s = 1) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, 20 * s, 13 * s, 0, 0, 7); ctx.fill();      // body
  ctx.beginPath(); ctx.arc(x + 17 * s, y - 12 * s, 10 * s, 0, 7); ctx.fill();  // head
  for (const d of [-6, 5]) {                                                   // ears
    ctx.beginPath();
    ctx.moveTo(x + (17 + d) * s, y - 19 * s); ctx.lineTo(x + (20 + d) * s, y - 29 * s);
    ctx.lineTo(x + (24 + d) * s, y - 18 * s); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = color; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';      // tail
  ctx.beginPath(); ctx.moveTo(x - 18 * s, y - 2 * s);
  ctx.quadraticCurveTo(x - 32 * s, y - 16 * s, x - 26 * s, y - 30 * s); ctx.stroke();
  ctx.fillStyle = '#ffd98a';                                                   // eyes
  ctx.beginPath(); ctx.arc(x + 14 * s, y - 13 * s, 1.8 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 21 * s, y - 13 * s, 1.8 * s, 0, 7); ctx.fill();
}
function bird(ctx, x, y, s = 1, color = '#1c1745') {
  ctx.strokeStyle = color; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 11 * s, y); ctx.quadraticCurveTo(x - 4 * s, y - 7 * s, x, y);
  ctx.quadraticCurveTo(x + 4 * s, y - 7 * s, x + 11 * s, y);
  ctx.stroke();
}
function buildingRow(ctx, seed, baseY, color, litRatio = 0.55) {
  const r = rng(seed);
  let x = -10;
  while (x < 600) {
    const w = 55 + r() * 70, h = 90 + r() * 150;
    ctx.fillStyle = color; ctx.fillRect(x, baseY - h, w, h);
    for (let wy = baseY - h + 14; wy < baseY - 16; wy += 24) {
      for (let wx = x + 9; wx < x + w - 12; wx += 20) {
        ctx.fillStyle = r() < litRatio ? 'rgba(255,205,110,.9)' : 'rgba(40,34,84,.9)';
        ctx.fillRect(wx, wy, 10, 13);
      }
    }
    x += w + 4;
  }
}
function jar(ctx, x, y, color, s = 1) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, 11 * s, 14 * s, 0, 0, 7); ctx.fill();
  ctx.fillRect(x - 6 * s, y - 19 * s, 12 * s, 7 * s);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(x - 4 * s, y - 4 * s, 3 * s, 7 * s, 0.3, 0, 7); ctx.fill();
}
function crate(ctx, x, y, w = 46, h = 36) {
  ctx.fillStyle = '#8a5a2e'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = '#5f3c1a'; ctx.lineWidth = 3;
  ctx.strokeRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h / 2); ctx.lineTo(x + w / 2, y + h / 2);
  ctx.moveTo(x + w / 2, y - h / 2); ctx.lineTo(x - w / 2, y + h / 2);
  ctx.stroke();
}
function pineTree(ctx, x, groundY, h, color = '#14352e') {
  ctx.fillStyle = '#4a2f1a'; ctx.fillRect(x - 4, groundY - h * 0.18, 8, h * 0.18);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const w = h * (0.52 - i * 0.13), yTop = groundY - h * (0.32 + i * 0.26);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, yTop + h * 0.34); ctx.lineTo(x, yTop); ctx.lineTo(x + w / 2, yTop + h * 0.34);
    ctx.closePath(); ctx.fill();
  }
}
function awning(ctx, x, y, w, colorA, colorB = '#f3e5c8') {
  const stripes = 7, sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? colorB : colorA;
    ctx.beginPath();
    ctx.moveTo(x + i * sw, y); ctx.lineTo(x + (i + 1) * sw, y);
    ctx.lineTo(x + (i + 1) * sw + 6, y + 30); ctx.lineTo(x + i * sw + 6, y + 30);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x + i * sw + sw / 2 + 6, y + 30, sw / 2, 0, Math.PI); ctx.fill();
  }
}
function stall(ctx, x, w, awningColor, counter = '#6e4520') {
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(x + 4, 262, 7, 150); ctx.fillRect(x + w - 11, 262, 7, 150);
  ctx.fillStyle = 'rgba(255,190,90,.14)'; ctx.fillRect(x + 8, 268, w - 16, 92); // lamplight
  awning(ctx, x - 6, 232, w + 12, awningColor);
  ctx.fillStyle = counter; ctx.fillRect(x, 356, w, 58);
  ctx.strokeStyle = 'rgba(40,24,8,.45)'; ctx.lineWidth = 2;
  for (let px = x + 22; px < x + w; px += 24) {
    ctx.beginPath(); ctx.moveTo(px, 360); ctx.lineTo(px, 410); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,205,110,.16)'; ctx.fillRect(x, 356, w, 10);
  ctx.fillStyle = '#8a5a2e'; ctx.fillRect(x - 4, 348, w + 8, 12);
}

// ------------------------------------------------------- 1 · Lantern Market
function paintMarket(ctx, alt) {
  sky(ctx, '#1b1446', '#5b2a63', 420);
  stars(ctx, 11, 90, 240);
  moon(ctx, 512, 64, 25);
  if (!alt.has('star-gone')) brightStar(ctx, 438, 52, 10);
  buildingRow(ctx, 21, 300, '#241b52', 0.5);
  wireLanterns(ctx, -10, 66, 300, 44, 34,
    ['rgb(255,120,90)', 'rgb(255,190,80)', 'rgb(120,220,200)', 'rgb(255,150,190)'], 10);
  wireLanterns(ctx, 300, 44, 612, 78, 30,
    ['rgb(255,190,80)', 'rgb(150,180,255)', 'rgb(255,120,90)', 'rgb(140,230,160)'], 10);
  // the hero lantern, hanging over the left stall
  ctx.strokeStyle = 'rgba(15,10,40,.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(150, 58); ctx.lineTo(150, 94); ctx.stroke();
  lantern(ctx, 150, 118, 24, alt.has('lantern-teal') ? 'rgb(40,200,190)' : 'rgb(235,60,55)');
  // ground: cobbles
  ctx.fillStyle = '#2e2456'; ctx.fillRect(0, 412, 600, 108);
  const r = rng(31);
  ctx.strokeStyle = 'rgba(140,120,220,.25)'; ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    ctx.beginPath(); ctx.ellipse(r() * 600, 424 + r() * 88, 16 + r() * 22, 6 + r() * 5, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,180,80,.10)'; ctx.fillRect(0, 412, 600, 26);
  // three stalls
  stall(ctx, 26, 172, alt.has('awning-green') ? '#2e9e6b' : '#7a3fa0');
  stall(ctx, 222, 172, '#1f7a8c');
  stall(ctx, 414, 164, '#c95f26');
  signBoard(ctx, 308, 205, 108, 40, alt.has('sign-tea') ? 'TE4' : 'TEA', '#14352e', '#ffd98a', 26);
  ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(308, 225); ctx.lineTo(308, 240); ctx.stroke();
  // goods: jars, fruit piles, hanging charms
  jar(ctx, 58, 330, '#c94f6d'); jar(ctx, 88, 332, '#e0a63c', 0.85); jar(ctx, 118, 330, '#4f9ec9');
  jar(ctx, 258, 330, '#7ac74f'); jar(ctx, 288, 332, '#c94f6d', 0.85);
  if (!alt.has('jar-gone')) jar(ctx, 352, 330, '#3f6fd8', 1.05);
  jar(ctx, 444, 330, '#e0a63c'); jar(ctx, 472, 332, '#9b59c9', 0.85);
  for (const [fx, fc] of [[150, '#ff8c42'], [322, '#ffd23f'], [540, '#ff5d73']]) {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = fc;
      ctx.beginPath(); ctx.arc(fx + (i % 4) * 15 - 20, 340 - Math.floor(i / 4) * 13, 8, 0, 7); ctx.fill();
    }
  }
  for (const hx of [70, 160, 250, 370, 450, 555]) { // paper charms under awnings
    ctx.fillStyle = '#f3e5c8'; ctx.fillRect(hx, 272, 13, 26);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(hx + 4, 278, 5, 12);
  }
  if (!alt.has('cat-gone')) cat(ctx, 500, 338, '#2e2a4a', 0.95);
  // shoppers
  person(ctx, 240, 492, 96, '#c95f26', alt.has('hat-pink') ? '#ff6fae' : '#ffd23f');
  person(ctx, 96, 500, 88, '#2e7a9e', null);
  person(ctx, 392, 498, 92, '#7a3fa0', '#3ec79f');
  person(ctx, 548, 488, 84, '#37503a', null);
  lantern(ctx, 24, 452, 13, 'rgb(255,170,70)');
  lantern(ctx, 582, 452, 13, 'rgb(255,140,170)');
}

// --------------------------------------------------------- 2 · River Ferry
function paintFerry(ctx, alt) {
  sky(ctx, '#12304d', '#7a4a63', 340);
  stars(ctx, 41, 70, 220);
  moon(ctx, 92, 70, 24, false);
  bird(ctx, 400, 92, 1.1); bird(ctx, 436, 74, 0.9);
  if (!alt.has('bird-gone')) bird(ctx, 472, 108, 1.15);
  // far shore + bridge
  ctx.fillStyle = '#1d2c4a';
  ctx.beginPath(); ctx.moveTo(0, 300);
  ctx.quadraticCurveTo(140, 252, 300, 292); ctx.quadraticCurveTo(460, 258, 600, 296);
  ctx.lineTo(600, 340); ctx.lineTo(0, 340); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0f1c33'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(330, 262); ctx.quadraticCurveTo(470, 196, 612, 252); ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, x = 330 + t * 282, y = 262 - Math.sin(t * Math.PI) * 52 + t * -8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke();
    lantern(ctx, x, y + 42, 6, 'rgb(255,190,90)');
  }
  // river
  const g = ctx.createLinearGradient(0, 336, 0, 520);
  g.addColorStop(0, '#1c4a63'); g.addColorStop(1, '#0e2c42');
  ctx.fillStyle = g; ctx.fillRect(0, 336, 600, 184);
  const r = rng(51);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,${180 + (r() * 50) | 0},120,${0.12 + r() * 0.3})`;
    ctx.fillRect(r() * 600, 344 + r() * 166, 12 + r() * 38, 2.4);
  }
  if (!alt.has('reflection-gone')) { // moon path on the water
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = `rgba(247,232,187,${0.55 - i * 0.05})`;
      ctx.beginPath(); ctx.ellipse(92 + (i % 2 ? 7 : -7), 356 + i * 17, 26 - i, 3.4, 0, 0, 7); ctx.fill();
    }
  }
  // ferry boat
  ctx.fillStyle = '#5a3418';
  ctx.beginPath();
  ctx.moveTo(176, 356); ctx.lineTo(468, 356); ctx.lineTo(436, 408); ctx.lineTo(208, 408);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4a22'; ctx.fillRect(176, 348, 292, 12);
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(238, 278, 134, 72);            // cabin
  ctx.fillStyle = '#8c2f3e';
  ctx.beginPath(); ctx.moveTo(226, 280); ctx.lineTo(305, 246); ctx.lineTo(384, 280); ctx.closePath(); ctx.fill();
  signBoard(ctx, 305, 292, 104, 30, alt.has('sign-ferry') ? 'FRRRY' : 'FERRY', '#14304d', '#ffd98a', 20);
  for (const wx of [262, 305, 348]) {                                     // cabin windows
    const dark = wx === 305 && alt.has('window-dark');
    ctx.fillStyle = dark ? '#22304a' : '#ffca6a';
    ctx.beginPath(); ctx.roundRect(wx - 15, 312, 30, 30, 5); ctx.fill();
    ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.strokeStyle = '#4a2f1a'; ctx.lineWidth = 5;                          // mast + flag
  ctx.beginPath(); ctx.moveTo(330, 250); ctx.lineTo(330, 178); ctx.stroke();
  ctx.fillStyle = alt.has('flag-yellow') ? '#ffd23f' : '#e0403e';
  ctx.beginPath(); ctx.moveTo(330, 180); ctx.lineTo(372, 192); ctx.lineTo(330, 206); ctx.closePath(); ctx.fill();
  lantern(ctx, 452, 322, 15, alt.has('bow-lantern') ? 'rgb(170,110,255)' : 'rgb(255,150,50)');
  person(ctx, 212, 352, 62, '#2e7a9e', '#f3e5c8');
  crate(ctx, 408, 330, 40, 32);
  // docks
  ctx.fillStyle = '#4a3420'; ctx.fillRect(0, 420, 168, 16); ctx.fillRect(452, 420, 148, 16);
  ctx.fillStyle = '#38260f';
  for (const px of [18, 78, 140, 472, 532, 584]) ctx.fillRect(px, 420, 10, 66);
  crate(ctx, 62, 398); crate(ctx, 62, 362, 40, 32);
  if (!alt.has('crate-gone')) crate(ctx, 118, 400, 42, 34);
  jar(ctx, 148, 402, '#4f9ec9', 0.9);
  // fisher + bucket
  person(ctx, 520, 424, 84, '#37503a', '#e0a63c');
  ctx.strokeStyle = '#2c1e0e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(540, 372); ctx.lineTo(588, 322); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,240,255,.7)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(588, 322); ctx.lineTo(588, 392); ctx.stroke();
  ctx.fillStyle = '#7a8794';
  ctx.beginPath(); ctx.moveTo(556, 404); ctx.lineTo(592, 404); ctx.lineTo(586, 434); ctx.lineTo(562, 434);
  ctx.closePath(); ctx.fill();
  if (!alt.has('fish-gone')) { // fish tail sticking out of the bucket
    ctx.fillStyle = '#9fd8e8';
    ctx.beginPath(); ctx.moveTo(574, 404); ctx.lineTo(560, 382); ctx.lineTo(574, 390);
    ctx.lineTo(588, 382); ctx.closePath(); ctx.fill();
  }
  lantern(ctx, 30, 392, 11, 'rgb(255,170,70)');
}

// ------------------------------------------------------ 3 · Rooftop Garden
function paintGarden(ctx, alt) {
  sky(ctx, '#3a2560', '#c96a5e', 400);
  stars(ctx, 61, 46, 170);
  moon(ctx, 84, 62, 20);
  buildingRow(ctx, 71, 402, '#2c2158', 0.42);
  // string lights
  wireLanterns(ctx, -8, 96, 300, 70, 30,
    ['rgb(255,190,80)', 'rgb(255,140,170)', 'rgb(140,230,200)', 'rgb(255,170,90)'], 9);
  wireLanterns(ctx, 300, 70, 608, 104, 26,
    ['rgb(140,200,255)', 'rgb(255,190,80)', 'rgb(255,140,170)'], 9);
  if (!alt.has('bulb-gone')) lantern(ctx, 430, 128, 12, 'rgb(255,220,110)');
  // rooftop floor + parapet
  ctx.fillStyle = '#4a3560'; ctx.fillRect(0, 402, 600, 118);
  ctx.strokeStyle = 'rgba(200,170,255,.18)'; ctx.lineWidth = 2;
  for (let x = 0; x <= 600; x += 60) { ctx.beginPath(); ctx.moveTo(x, 402); ctx.lineTo(x - 26, 520); ctx.stroke(); }
  for (const y of [432, 466, 500]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(600, y); ctx.stroke(); }
  ctx.fillStyle = '#5d4478'; ctx.fillRect(428, 384, 172, 20);
  // shed with sign
  ctx.fillStyle = '#5a4632'; ctx.fillRect(28, 238, 164, 168);
  ctx.fillStyle = '#41301f';
  ctx.beginPath(); ctx.moveTo(18, 240); ctx.lineTo(110, 196); ctx.lineTo(202, 240); ctx.closePath(); ctx.fill();
  signBoard(ctx, 110, 272, 128, 38, alt.has('sign-garden') ? 'GARD3N' : 'GARDEN', '#24351f', '#cfe8a8', 23);
  ctx.fillStyle = '#6e5638'; ctx.fillRect(76, 318, 68, 88);
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(132, 364, 4, 0, 7); ctx.fill();
  jar(ctx, 48, 392, '#c94f6d', 0.9); jar(ctx, 172, 392, '#4f9ec9', 0.9);
  // clothesline
  ctx.strokeStyle = 'rgba(240,235,255,.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(196, 222); ctx.quadraticCurveTo(330, 252, 468, 216); ctx.stroke();
  const shirt = (x, y, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - 17, y); ctx.lineTo(x + 17, y); ctx.lineTo(x + 24, y + 16); ctx.lineTo(x + 15, y + 22);
    ctx.lineTo(x + 15, y + 46); ctx.lineTo(x - 15, y + 46); ctx.lineTo(x - 15, y + 22); ctx.lineTo(x - 24, y + 16);
    ctx.closePath(); ctx.fill();
  };
  shirt(252, 232, '#7ac7d8');
  shirt(330, 240, alt.has('shirt-orange') ? '#ff8c42' : '#f3eede');
  shirt(408, 230, '#c98ad8');
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(282, 236, 26, 34); // towel
  // water tank
  ctx.fillStyle = '#6e4a2e';
  ctx.beginPath(); ctx.ellipse(520, 150, 52, 62, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#54371f';
  ctx.beginPath(); ctx.moveTo(466, 116); ctx.lineTo(520, 74); ctx.lineTo(574, 116); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#41301f'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(482, 204); ctx.lineTo(472, 384); ctx.moveTo(558, 204); ctx.lineTo(568, 384);
  ctx.moveTo(476, 300); ctx.lineTo(564, 300); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,24,10,.6)'; ctx.lineWidth = 3;
  for (const y of [124, 152, 180]) { ctx.beginPath(); ctx.ellipse(520, y, 50, 10, 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
  // tomato trellis
  ctx.strokeStyle = '#4a5d2a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(206, 404); ctx.lineTo(206, 300); ctx.moveTo(238, 404); ctx.lineTo(238, 300);
  ctx.moveTo(200, 336); ctx.lineTo(244, 336); ctx.moveTo(200, 372); ctx.lineTo(244, 372); ctx.stroke();
  const r = rng(81);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 3 ? '#3f7a34' : '#57a047';
    ctx.beginPath(); ctx.ellipse(206 + r() * 40, 302 + r() * 96, 11, 6, r() * 3, 0, 7); ctx.fill();
  }
  for (const [tx, ty] of [[232, 352], [214, 382], [236, 318]]) {
    ctx.fillStyle = '#e0403e'; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, 7); ctx.fill();
  }
  if (!alt.has('tomato-gone')) {
    ctx.fillStyle = '#ff5347'; ctx.beginPath(); ctx.arc(204, 330, 10, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(200, 326, 3, 0, 7); ctx.fill();
  }
  // pots row
  const pot = (x, flowerColor) => {
    ctx.fillStyle = '#b0623a';
    ctx.beginPath(); ctx.moveTo(x - 19, 402); ctx.lineTo(x + 19, 402); ctx.lineTo(x + 14, 434); ctx.lineTo(x - 14, 434);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 21, 394, 42, 10);
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = '#3f7a34'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, 396); ctx.quadraticCurveTo(x - 16 + i * 7, 378, x - 20 + i * 8, 366); ctx.stroke();
      ctx.fillStyle = flowerColor;
      ctx.beginPath(); ctx.arc(x - 20 + i * 8, 364, 6.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(x - 20 + i * 8, 364, 2.4, 0, 7); ctx.fill();
    }
  };
  pot(128, alt.has('flowers-blue') ? '#5a8cff' : '#ff5d73');
  if (!alt.has('pot-gone')) pot(292, '#ffb84d');
  pot(368, '#c98ad8');
  // watering can
  const canColor = alt.has('can-red') ? '#d64541' : '#2e9e6b';
  ctx.fillStyle = canColor;
  ctx.beginPath(); ctx.roundRect(404, 440, 44, 34, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(404, 452); ctx.lineTo(376, 436); ctx.lineTo(372, 446); ctx.lineTo(404, 464);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = canColor; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(426, 438, 15, Math.PI, 0); ctx.stroke();
  if (!alt.has('cat-gone')) cat(ctx, 532, 374, '#4a3560', 1);
  person(ctx, 486, 500, 88, '#c95f26', '#f3e5c8');
  lantern(ctx, 330, 470, 11, 'rgb(255,190,90)');
}

// ------------------------------------------------------ 4 · Monsoon Street
function paintMonsoon(ctx, alt) {
  sky(ctx, '#2c3a5e', '#5e6a8c', 400);
  // shop buildings
  const shop = (x, w, h, color) => {
    ctx.fillStyle = color; ctx.fillRect(x, 400 - h, w, h);
    ctx.fillStyle = 'rgba(255,205,110,.85)';
    for (let wy = 400 - h + 18; wy < 330; wy += 42)
      for (let wx = x + 12; wx < x + w - 18; wx += 34) ctx.fillRect(wx, wy, 18, 24);
  };
  shop(0, 150, 300, '#33406e'); shop(150, 140, 250, '#3e3468');
  shop(310, 140, 285, '#2e3a5e'); shop(450, 150, 320, '#3a3264');
  if (alt.has('window-dark')) { ctx.fillStyle = '#1c2440'; ctx.fillRect(508, 238, 18, 24); }
  signBoard(ctx, 470, 168, 124, 40, alt.has('sign-hotel') ? 'H0TEL' : 'HOTEL', '#5e1f38', '#ffb3cd', 25);
  signBoard(ctx, 216, 196, 104, 36, 'NOODLES', '#14352e', '#a8e8c8', 19);
  signBoard(ctx, 76, 150, 96, 34, 'BOOKS', '#24304d', '#bcd4ff', 19);
  // awnings + shopfront glow
  awning(ctx, 8, 306, 140, '#2e7a9e'); awning(ctx, 158, 316, 128, '#c95f26');
  awning(ctx, 318, 310, 128, '#7a3fa0'); awning(ctx, 458, 302, 136, '#2e9e6b');
  ctx.fillStyle = 'rgba(255,196,100,.30)';
  ctx.fillRect(14, 340, 128, 60); ctx.fillRect(164, 346, 116, 54);
  ctx.fillRect(324, 340, 116, 60); ctx.fillRect(464, 336, 124, 64);
  if (!alt.has('poster-gone')) { // concert poster on the left wall
    ctx.fillStyle = '#f3e5c8'; ctx.fillRect(104, 262, 34, 46);
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(121, 280, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#33406e'; ctx.fillRect(110, 296, 22, 4); ctx.fillRect(114, 303, 14, 3);
  }
  // wire + bird
  ctx.strokeStyle = 'rgba(10,12,30,.9)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, 84); ctx.quadraticCurveTo(300, 118, 600, 78); ctx.stroke();
  if (!alt.has('bird-gone')) {
    ctx.fillStyle = '#141a33';
    ctx.beginPath(); ctx.ellipse(360, 100, 13, 9, -0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(372, 92, 6.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(378, 92); ctx.lineTo(387, 95); ctx.lineTo(378, 97); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#141a33'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(348, 104); ctx.lineTo(332, 114); ctx.stroke();
  }
  // wet street
  const g = ctx.createLinearGradient(0, 400, 0, 520);
  g.addColorStop(0, '#3c4668'); g.addColorStop(1, '#232c4a');
  ctx.fillStyle = g; ctx.fillRect(0, 400, 600, 120);
  for (const [px, pw, pc] of [[70, 90, '255,190,100'], [300, 120, '255,150,120'], [500, 100, '150,220,200']]) {
    ctx.fillStyle = `rgba(${pc},.20)`;
    ctx.beginPath(); ctx.ellipse(px, 452, pw / 2, 13, 0, 0, 7); ctx.fill();
  }
  if (!alt.has('puddle-glow')) { // lantern reflection in the big puddle
    ctx.fillStyle = 'rgba(255,170,70,.55)';
    ctx.beginPath(); ctx.ellipse(250, 480, 34, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,.7)';
    ctx.beginPath(); ctx.ellipse(250, 480, 16, 4.5, 0, 0, 7); ctx.fill();
  }
  lantern(ctx, 250, 356, 13, 'rgb(255,170,70)');
  ctx.strokeStyle = '#1c2440'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(250, 400); ctx.lineTo(250, 344); ctx.stroke();
  // traffic light
  ctx.strokeStyle = '#141a33'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(66, 402); ctx.lineTo(66, 196); ctx.stroke();
  ctx.fillStyle = '#141a33';
  ctx.beginPath(); ctx.roundRect(50, 186, 32, 84, 8); ctx.fill();
  const litRed = alt.has('traffic-red');
  const lamp = (y, color, on) => {
    ctx.fillStyle = on ? color : 'rgba(70,76,105,.8)';
    ctx.beginPath(); ctx.arc(66, y, 10, 0, 7); ctx.fill();
    if (on) { ctx.fillStyle = color.replace(')', ',.3)').replace('rgb', 'rgba');
      ctx.beginPath(); ctx.arc(66, y, 17, 0, 7); ctx.fill(); }
  };
  lamp(204, 'rgb(255,70,60)', litRed);
  lamp(228, 'rgb(255,190,60)', false);
  lamp(252, 'rgb(70,230,140)', !litRed);
  // people with umbrellas
  const umbrellaPerson = (x, groundY, h, shirt, umbrella) => {
    person(ctx, x, groundY, h, shirt, null);
    ctx.fillStyle = umbrella;
    ctx.beginPath(); ctx.arc(x, groundY - h - 6, 44, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.arc(x, groundY - h - 6, 44, Math.PI * 1.28, Math.PI * 1.52); ctx.lineTo(x, groundY - h - 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1c2440'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x, groundY - h - 48); ctx.lineTo(x + 8, groundY - h * 0.52); ctx.stroke();
  };
  umbrellaPerson(180, 486, 96, '#7a3fa0', alt.has('umbrella-yellow') ? '#ffd23f' : '#e0403e');
  umbrellaPerson(520, 492, 90, '#2e7a9e', '#3ec79f');
  // child in boots
  person(ctx, 300, 486, 66, '#e0a63c', '#e0403e');
  ctx.fillStyle = alt.has('boots-purple') ? '#9b59c9' : '#ffd23f';
  ctx.fillRect(288, 466, 11, 20); ctx.fillRect(303, 466, 11, 20);
  // hand cart with big wheel
  ctx.fillStyle = '#6e4520'; ctx.fillRect(372, 392, 104, 14);
  crate(ctx, 398, 372, 42, 32); crate(ctx, 444, 374, 38, 30);
  jar(ctx, 470, 368, '#c94f6d', 0.9);
  ctx.strokeStyle = '#4a2f1a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(476, 400); ctx.lineTo(512, 446); ctx.stroke();
  ctx.beginPath(); ctx.arc(420, 440, 34, 0, 7);
  ctx.strokeStyle = '#33241a'; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3.4;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath(); ctx.moveTo(420, 440);
    ctx.lineTo(420 + Math.cos(a) * 31, 440 + Math.sin(a) * 31); ctx.stroke();
  }
  ctx.fillStyle = alt.has('wheel-teal') ? '#2ec4b6' : '#c0392b';
  ctx.beginPath(); ctx.arc(420, 440, 11, 0, 7); ctx.fill();
  // rain (seeded, identical on both panels)
  const r = rng(91);
  ctx.strokeStyle = 'rgba(190,215,255,.4)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = r() * 620 - 10, y = r() * 520;
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
  }
  ctx.stroke();
}

// ----------------------------------------------------- 5 · Train Platform
function paintTrain(ctx, alt) {
  sky(ctx, '#1a1c44', '#4a3560', 520);
  stars(ctx, 101, 40, 130);
  // station roof beams
  ctx.fillStyle = '#241c4e'; ctx.fillRect(0, 0, 600, 44);
  ctx.strokeStyle = '#171233'; ctx.lineWidth = 7;
  for (let x = -20; x < 640; x += 74) {
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x + 44, 0); ctx.stroke();
  }
  // big station clock
  ctx.fillStyle = '#f3e5c8'; ctx.beginPath(); ctx.arc(300, 98, 40, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#33406e';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath(); ctx.arc(300 + Math.sin(a) * 31, 98 - Math.cos(a) * 31, i % 3 ? 2 : 3.4, 0, 7); ctx.fill();
  }
  const hand = (angle, len, w) => {
    ctx.strokeStyle = '#1c2440'; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(300, 98);
    ctx.lineTo(300 + Math.sin(angle) * len, 98 - Math.cos(angle) * len); ctx.stroke();
  };
  hand((7.08 / 12) * Math.PI * 2, 19, 6);                       // hour ~7
  hand(((alt.has('clock-minute') ? 35 : 5) / 60) * Math.PI * 2, 29, 4); // minute 5 -> 35
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(300, 98, 4.5, 0, 7); ctx.fill();
  signBoard(ctx, 112, 150, 168, 42, alt.has('sign-platform') ? 'PLATFORM 3' : 'PLATFORM 2', '#14304d', '#ffe1a1', 22);
  // hanging lamp
  ctx.strokeStyle = '#171233'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(520, 44); ctx.lineTo(520, 118); ctx.stroke();
  lantern(ctx, 520, 140, 17, alt.has('lamp-green') ? 'rgb(90,230,140)' : 'rgb(255,190,90)');
  lantern(ctx, 96, 96, 12, 'rgb(255,170,70)');
  // train body
  ctx.fillStyle = '#274b63';
  ctx.beginPath(); ctx.roundRect(-8, 206, 616, 198, 26); ctx.fill();
  ctx.fillStyle = '#1c3850'; ctx.fillRect(-8, 206, 616, 26);
  ctx.fillStyle = alt.has('stripe-orange') ? '#ff8c42' : '#2ec4b6';
  ctx.fillRect(-8, 368, 616, 15);
  signBoard(ctx, 430, 222, 150, 30, alt.has('sign-mail') ? 'NIGHT MALL' : 'NIGHT MAIL', '#10243a', '#ffd98a', 17);
  // windows with passengers
  const passengers = [0, 1, 2, 3, 4, 5];
  passengers.forEach((i) => {
    const x = 58 + i * 82;
    ctx.fillStyle = '#ffca6a';
    ctx.beginPath(); ctx.roundRect(x - 29, 252, 58, 72, 12); ctx.fill();
    ctx.strokeStyle = '#12283c'; ctx.lineWidth = 4; ctx.stroke();
    if (i === 2 && alt.has('passenger-gone')) return;
    const skin = ['#e8b58c', '#c98a5e', '#8a5a3a'][i % 3];
    const cloth = ['#c94f6d', '#2e7a9e', '#7a3fa0', '#e0a63c', '#2e9e6b', '#c95f26'][i];
    ctx.fillStyle = cloth;
    ctx.beginPath(); ctx.ellipse(x, 330, 21, 17, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, 292, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#241c33';
    ctx.beginPath(); ctx.arc(x, 284, 14, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    if (i === 4) { ctx.fillStyle = '#f3e5c8'; ctx.fillRect(x + 12, 300, 17, 13); } // newspaper
  });
  // door at the right end
  ctx.fillStyle = '#1c3850'; ctx.fillRect(540, 244, 52, 160);
  ctx.fillStyle = '#ffca6a'; ctx.beginPath(); ctx.roundRect(550, 258, 32, 46, 8); ctx.fill();
  // platform
  ctx.fillStyle = '#3c3468'; ctx.fillRect(0, 404, 600, 116);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, 416, 600, 7);
  ctx.strokeStyle = 'rgba(190,170,255,.2)'; ctx.lineWidth = 2;
  for (let x = 0; x <= 600; x += 75) { ctx.beginPath(); ctx.moveTo(x, 430); ctx.lineTo(x - 18, 520); ctx.stroke(); }
  // bench + forgotten bag
  ctx.fillStyle = '#6e4520';
  ctx.fillRect(66, 448, 150, 11); ctx.fillRect(66, 424, 150, 10);
  ctx.fillRect(76, 459, 9, 30); ctx.fillRect(198, 459, 9, 30);
  if (!alt.has('bag-gone')) {
    ctx.fillStyle = '#c94f6d';
    ctx.beginPath(); ctx.roundRect(124, 416, 40, 32, 8); ctx.fill();
    ctx.strokeStyle = '#8c2f4e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(144, 418, 12, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(138, 428, 12, 8);
  }
  // suitcase + traveller
  person(ctx, 492, 500, 96, '#37503a', '#f3e5c8');
  ctx.fillStyle = alt.has('suitcase-blue') ? '#3f6fd8' : '#d64541';
  ctx.beginPath(); ctx.roundRect(428, 448, 52, 42, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(428, 469); ctx.lineTo(480, 469); ctx.stroke();
  ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(442, 448); ctx.lineTo(442, 434); ctx.lineTo(466, 434); ctx.lineTo(466, 448); ctx.stroke();
  ctx.fillStyle = '#f3e5c8'; ctx.fillRect(436, 456, 16, 10); // luggage tag
  // pigeons
  const pigeon = (x, y) => {
    ctx.fillStyle = '#8a93b8';
    ctx.beginPath(); ctx.ellipse(x, y, 15, 10, -0.25, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 13, y - 8, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a6494';
    ctx.beginPath(); ctx.moveTo(x - 13, y - 2); ctx.lineTo(x - 27, y + 3); ctx.lineTo(x - 12, y + 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e08a5e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 3, y + 9); ctx.lineTo(x - 3, y + 15);
    ctx.moveTo(x + 4, y + 9); ctx.lineTo(x + 4, y + 15); ctx.stroke();
  };
  pigeon(282, 482);
  if (!alt.has('pigeon-gone')) pigeon(340, 474);
  cat(ctx, 556, 492, '#2e2a4a', 0.8);
}

// ---------------------------------------------------- 6 · Observatory Hill
function paintObservatory(ctx, alt) {
  sky(ctx, '#0d1233', '#2c2a5e', 520);
  stars(ctx, 111, 170, 380);
  moon(ctx, 516, 78, 30, false);
  if (alt.has('comet')) { // a comet that was not there before
    const grad = ctx.createLinearGradient(470, 82, 398, 40);
    grad.addColorStop(0, 'rgba(190,240,255,.95)'); grad.addColorStop(1, 'rgba(190,240,255,0)');
    ctx.strokeStyle = grad; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(470, 82); ctx.lineTo(400, 42); ctx.stroke();
    brightStar(ctx, 472, 84, 11);
  }
  // constellation (the Lantern Ladder)
  const ladder = [[70, 150], [108, 122], [150, 110], [188, 128], [214, 162], [196, 198]];
  ctx.strokeStyle = 'rgba(170,200,255,.55)'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ladder.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ladder.forEach(([x, y], i) => {
    if (i === 2 && alt.has('constellation-star')) return;
    brightStar(ctx, x, y, i === 2 ? 10 : 7);
  });
  // hills
  ctx.fillStyle = '#1c2c46';
  ctx.beginPath(); ctx.moveTo(0, 380);
  ctx.quadraticCurveTo(180, 316, 360, 366); ctx.quadraticCurveTo(500, 398, 600, 366);
  ctx.lineTo(600, 520); ctx.lineTo(0, 520); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#16263c';
  ctx.beginPath(); ctx.moveTo(0, 452);
  ctx.quadraticCurveTo(240, 404, 600, 458); ctx.lineTo(600, 520); ctx.lineTo(0, 520);
  ctx.closePath(); ctx.fill();
  // observatory: base + dome + slit + telescope
  ctx.fillStyle = '#4a4478'; ctx.fillRect(176, 336, 168, 96);
  ctx.fillStyle = '#3a3468'; ctx.fillRect(176, 336, 168, 14);
  ctx.fillStyle = '#5d55a0';
  ctx.beginPath(); ctx.arc(260, 338, 88, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,24,70,.6)'; ctx.lineWidth = 3;
  for (const a of [0.35, 0.7, 1.05, 1.4]) {
    ctx.beginPath(); ctx.arc(260, 338, 88 * Math.cos(a * 0.55), Math.PI, 0); ctx.stroke();
  }
  ctx.fillStyle = '#141033'; // dome slit
  ctx.beginPath();
  ctx.moveTo(288, 254); ctx.lineTo(322, 262); ctx.lineTo(306, 338); ctx.lineTo(276, 338);
  ctx.closePath(); ctx.fill();
  // telescope poking out of the slit
  ctx.save();
  ctx.translate(300, 300); ctx.rotate(-0.62);
  ctx.fillStyle = alt.has('telescope-silver') ? '#c9d4e2' : '#d8a84e';
  ctx.beginPath(); ctx.roundRect(-13, -96, 26, 104, 8); ctx.fill();
  ctx.fillStyle = '#33406e'; ctx.fillRect(-16, -104, 32, 14);
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-9, -92, 6, 92);
  ctx.restore();
  // flag on the dome
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(260, 252); ctx.lineTo(260, 218); ctx.stroke();
  ctx.fillStyle = alt.has('flag-gold') ? '#ffd23f' : '#9b59c9';
  ctx.beginPath(); ctx.moveTo(260, 220); ctx.lineTo(290, 229); ctx.lineTo(260, 240); ctx.closePath(); ctx.fill();
  // observatory window + door
  ctx.fillStyle = alt.has('window-dark') ? '#1c2440' : '#ffca6a';
  ctx.beginPath(); ctx.roundRect(238, 362, 34, 40, 6); ctx.fill();
  ctx.strokeStyle = '#2c2757'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#332a5e'; ctx.fillRect(292, 372, 36, 60);
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(320, 404, 3.6, 0, 7); ctx.fill();
  // pines
  pineTree(ctx, 52, 470, 190); pineTree(ctx, 118, 486, 140, '#12302a');
  if (!alt.has('pine-gone')) pineTree(ctx, 92, 500, 84, '#1a4238');
  pineTree(ctx, 556, 478, 170); pineTree(ctx, 500, 492, 118, '#12302a');
  pineTree(ctx, 398, 452, 96, '#14352e');
  // owl on a branch of the left pine
  if (!alt.has('owl-gone')) {
    ctx.strokeStyle = '#4a2f1a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(52, 322); ctx.lineTo(96, 312); ctx.stroke();
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath(); ctx.ellipse(78, 296, 13, 17, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(67, 284); ctx.lineTo(70, 272); ctx.lineTo(76, 282); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(89, 284); ctx.lineTo(86, 272); ctx.lineTo(80, 282); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f3e5c8';
    ctx.beginPath(); ctx.arc(72, 292, 6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(84, 292, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c1745';
    ctx.beginPath(); ctx.arc(72, 292, 2.8, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(84, 292, 2.8, 0, 7); ctx.fill();
  }
  // tent + campfire
  ctx.fillStyle = '#c95f26';
  ctx.beginPath(); ctx.moveTo(416, 472); ctx.lineTo(470, 398); ctx.lineTo(524, 472); ctx.closePath(); ctx.fill();
  ctx.fillStyle = alt.has('tent-stripe') ? '#2ec4b6' : '#ffd23f';
  ctx.beginPath(); ctx.moveTo(440, 472); ctx.lineTo(470, 398); ctx.lineTo(484, 472); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5e2a12';
  ctx.beginPath(); ctx.moveTo(458, 472); ctx.lineTo(470, 436); ctx.lineTo(482, 472); ctx.closePath(); ctx.fill();
  for (const [fx, fy, fr, fc] of [[372, 482, 13, '#ff8c42'], [372, 476, 8, '#ffd23f'], [372, 470, 4.5, '#fff3c4']]) {
    ctx.fillStyle = fc; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#4a2f1a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(354, 494); ctx.lineTo(390, 490); ctx.moveTo(356, 488); ctx.lineTo(388, 496); ctx.stroke();
  // winding path with lanterns
  ctx.strokeStyle = 'rgba(232,220,192,.35)'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(310, 432);
  ctx.quadraticCurveTo(268, 466, 300, 492); ctx.quadraticCurveTo(322, 508, 306, 522); ctx.stroke();
  lantern(ctx, 252, 460, 12, alt.has('path-lantern') ? 'rgb(90,160,255)' : 'rgb(255,170,70)');
  lantern(ctx, 338, 492, 11, 'rgb(255,190,90)');
  // signpost
  ctx.fillStyle = '#4a2f1a'; ctx.fillRect(404, 440, 7, 54);
  signBoard(ctx, 408, 436, 86, 32, alt.has('sign-stars') ? 'ST4RS' : 'STARS', '#24351f', '#cfe8a8', 19);
  // fireflies
  const r = rng(121);
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = `rgba(220,255,160,${0.35 + r() * 0.55})`;
    ctx.beginPath(); ctx.arc(30 + r() * 540, 380 + r() * 120, 2.1, 0, 7); ctx.fill();
  }
  person(ctx, 196, 500, 84, '#2e7a9e', '#ffd23f');
}

// ------------------------------------------------------------------ scenes
export const SCENES = [
  {
    id: 'lantern-market', name: 'Lantern Market', difficulty: 1, seconds: 150, paint: paintMarket,
    blurb: 'Tea, cats and paper charms under the string lights.',
    differences: [
      diff('lantern-teal', 150, 118, 32, 'the big red lantern turned teal'),
      diff('star-gone', 438, 52, 22, 'a bright star beside the moon vanished'),
      diff('sign-tea', 308, 205, 36, 'the TEA sign now reads TE4'),
      diff('cat-gone', 500, 330, 30, 'the cat on the right stall disappeared'),
      diff('awning-green', 112, 254, 40, 'the left awning stripes turned green'),
      diff('hat-pink', 240, 404, 26, 'the yellow hat turned pink'),
      diff('jar-gone', 352, 330, 24, 'a blue jar left the tea counter'),
    ],
  },
  {
    id: 'river-ferry', name: 'River Ferry', difficulty: 2, seconds: 165, paint: paintFerry,
    blurb: 'The last ferry home, reflections and all.',
    differences: [
      diff('flag-yellow', 350, 192, 26, 'the red mast flag turned yellow'),
      diff('sign-ferry', 305, 292, 34, 'the FERRY sign now reads FRRRY'),
      diff('window-dark', 305, 327, 24, 'the middle cabin window went dark'),
      diff('bow-lantern', 452, 322, 26, 'the bow lantern turned purple'),
      diff('bird-gone', 472, 108, 22, 'one bird left the evening flock'),
      diff('crate-gone', 118, 400, 30, 'a crate vanished from the dock'),
      diff('reflection-gone', 92, 424, 40, 'the moon path on the water faded'),
      diff('fish-gone', 574, 394, 24, 'the fish slipped out of the bucket'),
    ],
  },
  {
    id: 'rooftop-garden', name: 'Rooftop Garden', difficulty: 2, seconds: 165, paint: paintGarden,
    blurb: 'Tomatoes, laundry and a cat above the city.',
    differences: [
      diff('bulb-gone', 430, 128, 24, 'a string-light bulb went missing'),
      diff('sign-garden', 110, 272, 40, 'the GARDEN sign now reads GARD3N'),
      diff('shirt-orange', 330, 262, 32, 'the white shirt turned orange'),
      diff('tomato-gone', 204, 330, 22, 'the ripest tomato was picked'),
      diff('flowers-blue', 128, 372, 34, 'the pink flowers turned blue'),
      diff('pot-gone', 292, 396, 32, 'a whole flower pot disappeared'),
      diff('can-red', 420, 452, 34, 'the green watering can turned red'),
      diff('cat-gone', 532, 366, 30, 'the parapet cat wandered off'),
    ],
  },
  {
    id: 'monsoon-street', name: 'Monsoon Street', difficulty: 3, seconds: 180, paint: paintMonsoon,
    blurb: 'Rain, puddle lanterns and one very wet cart.',
    differences: [
      diff('bird-gone', 362, 98, 28, 'the bird left the telephone wire'),
      diff('sign-hotel', 470, 168, 40, 'the HOTEL sign now reads H0TEL'),
      diff('traffic-red', 66, 228, 34, 'the traffic light turned red'),
      diff('poster-gone', 121, 285, 30, 'the concert poster washed away'),
      diff('window-dark', 517, 250, 24, 'a hotel window went dark'),
      diff('umbrella-yellow', 180, 352, 46, 'the red umbrella turned yellow'),
      diff('boots-purple', 300, 472, 26, 'the yellow rain boots turned purple'),
      diff('wheel-teal', 420, 440, 34, 'the cart wheel hub turned teal'),
      diff('puddle-glow', 250, 480, 34, 'the lantern reflection left the puddle'),
    ],
  },
  {
    id: 'train-platform', name: 'Train Platform', difficulty: 4, seconds: 195, paint: paintTrain,
    blurb: 'The night mail is boarding. Mind the pigeons.',
    differences: [
      diff('clock-minute', 300, 98, 44, 'the station clock jumped 30 minutes'),
      diff('sign-platform', 112, 150, 46, 'PLATFORM 2 became PLATFORM 3'),
      diff('lamp-green', 520, 140, 28, 'the hanging lamp turned green'),
      diff('sign-mail', 430, 222, 40, 'NIGHT MAIL now reads NIGHT MALL'),
      diff('passenger-gone', 222, 292, 34, 'a passenger left their window seat'),
      diff('stripe-orange', 150, 376, 30, 'the train stripe turned orange'),
      diff('bag-gone', 144, 432, 32, 'the pink bag left the bench'),
      diff('suitcase-blue', 454, 469, 36, 'the red suitcase turned blue'),
      diff('pigeon-gone', 340, 474, 28, 'one pigeon flew the platform'),
    ],
  },
  {
    id: 'observatory-hill', name: 'Observatory Hill', difficulty: 5, seconds: 210, paint: paintObservatory,
    blurb: 'Comets, owls and the Lantern Ladder constellation.',
    differences: [
      diff('constellation-star', 150, 110, 26, 'a star fell out of the constellation'),
      diff('comet', 452, 72, 40, 'a comet appeared over the hill'),
      diff('flag-gold', 274, 230, 26, 'the dome flag turned gold'),
      diff('telescope-silver', 330, 246, 36, 'the brass telescope turned silver'),
      diff('owl-gone', 78, 292, 30, 'the owl left its branch'),
      diff('window-dark', 255, 382, 30, 'the observatory window went dark'),
      diff('pine-gone', 92, 462, 34, 'a young pine tree disappeared'),
      diff('tent-stripe', 466, 436, 36, 'the tent stripe turned teal'),
      diff('path-lantern', 252, 460, 24, 'the path lantern turned blue'),
      diff('sign-stars', 408, 436, 36, 'the STARS sign now reads ST4RS'),
    ],
  },
];
