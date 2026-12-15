// Panel rendering: the scene paintings are pre-rendered once per scene to
// offscreen canvases (ORIGINAL + ALTERED), then each frame blits the painting
// and draws the live layer — found rings, hint pulse, wrong X, keyboard
// reticle and the hover magnifier lens.
import { SCENE_W, SCENE_H, mutationSet } from './differences.js';

export function prerenderScene(scene) {
  const make = (alt) => {
    const c = document.createElement('canvas');
    c.width = SCENE_W; c.height = SCENE_H;
    scene.paint(c.getContext('2d'), alt);
    return c;
  };
  return { original: make(new Set()), altered: make(mutationSet(scene)) };
}

// A found marker: gold ring + green check badge, popping in over ~300ms.
function drawFoundMarker(ctx, d, now, foundAt) {
  const age = Math.min(1, (now - foundAt) / 300);
  const pop = 1 + Math.sin(age * Math.PI) * 0.35;
  const r = (d.r + 7) * pop;
  ctx.strokeStyle = 'rgba(20,16,48,.85)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffcf5e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, 7); ctx.stroke();
  const bx = d.x + r * 0.72, by = d.y - r * 0.72;
  ctx.fillStyle = '#2ec97e';
  ctx.beginPath(); ctx.arc(bx, by, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = '#0d3a24'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - 6, by + 0.5); ctx.lineTo(bx - 1.5, by + 5); ctx.lineTo(bx + 6.5, by - 5.5);
  ctx.stroke();
}

function drawHintRing(ctx, d, now) {
  const phase = (now % 900) / 900;
  for (const off of [0, 0.5]) {
    const p = (phase + off) % 1;
    ctx.strokeStyle = `rgba(255,220,110,${0.95 - p * 0.75})`;
    ctx.lineWidth = 5 - p * 2.5;
    ctx.beginPath(); ctx.arc(d.x, d.y, 26 + p * 58, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', d.x, d.y - 52 - Math.sin(now / 160) * 4);
}

function drawWrongMark(ctx, mark, now) {
  const left = Math.max(0, (mark.until - now) / 650);
  ctx.strokeStyle = `rgba(255,80,80,${left})`;
  ctx.lineWidth = 7; ctx.lineCap = 'round';
  const s = 17;
  ctx.beginPath();
  ctx.moveTo(mark.x - s, mark.y - s); ctx.lineTo(mark.x + s, mark.y + s);
  ctx.moveTo(mark.x + s, mark.y - s); ctx.lineTo(mark.x - s, mark.y + s);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,80,80,${left * 0.7})`; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(mark.x, mark.y, 26 + (1 - left) * 12, 0, 7); ctx.stroke();
}

function drawReticle(ctx, reticle) {
  const { x, y } = reticle;
  ctx.strokeStyle = 'rgba(20,16,48,.8)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, 21, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(x, y, 21, 0, 7); ctx.stroke();
  ctx.beginPath();
  for (const [dx, dy] of [[0, -30], [0, 30], [-30, 0], [30, 0]]) {
    ctx.moveTo(x + dx * 0.72, y + dy * 0.72); ctx.lineTo(x + dx, y + dy);
  }
  ctx.stroke();
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
}

// Hover magnifier: a 1.9x zoom lens clipped to a circle at the pointer.
function drawMagnifier(ctx, painting, pointer) {
  const R = 74, ZOOM = 1.9;
  const { x, y } = pointer;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.clip();
  ctx.drawImage(painting,
    x - R / ZOOM, y - R / ZOOM, (2 * R) / ZOOM, (2 * R) / ZOOM,
    x - R, y - R, 2 * R, 2 * R);
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,16,48,.85)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffcf5e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,207,94,.8)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9);
  ctx.stroke();
}

// Draw one panel. view: {run, painting, now, reticle|null, pointer|null, panel}
export function drawPanel(ctx, view) {
  const { run, painting, now, reticle, pointer, panel } = view;
  ctx.clearRect(0, 0, SCENE_W, SCENE_H);
  ctx.drawImage(painting, 0, 0);
  if (pointer && run.phase === 'playing') drawMagnifier(ctx, painting, pointer);
  for (const d of run.scene.differences) {
    if (run.found.has(d.key)) drawFoundMarker(ctx, d, now, run.foundAt.get(d.key) ?? 0);
  }
  if (run.hint && now < run.hint.until) {
    const d = run.scene.differences.find((x) => x.key === run.hint.key);
    if (d && !run.found.has(d.key)) drawHintRing(ctx, d, now);
  }
  if (run.wrongMark && run.wrongMark.panel === panel && now < run.wrongMark.until) {
    drawWrongMark(ctx, run.wrongMark, now);
  }
  if (reticle && run.phase === 'playing') drawReticle(ctx, reticle);
  if (run.phase === 'paused') {
    ctx.fillStyle = 'rgba(13,10,36,.55)'; ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  }
}
