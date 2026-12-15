// Pointer + keyboard input. Translates raw events into game intents:
//   onMark(panel, x, y)  a click/tap or Enter on the reticle
//   onHover(panel, point|null)  magnifier position
//   onKey(action)  'hint' | 'pause' | 'restart' | 'menu' | scene index digit
// Coordinates are converted into the 600x520 scene space.
import { SCENE_W, SCENE_H } from './differences.js';

export function attachInput({ canvases, onMark, onHover, onKey, reticle, setReticle }) {
  const toScene = (canvas, event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * SCENE_W,
      y: ((event.clientY - rect.top) / rect.height) * SCENE_H,
    };
  };

  canvases.forEach((canvas, panel) => {
    canvas.addEventListener('pointermove', (e) => onHover(panel, toScene(canvas, e)));
    canvas.addEventListener('pointerleave', () => onHover(panel, null));
    canvas.addEventListener('pointerdown', (e) => {
      const p = toScene(canvas, e);
      setReticle(panel, p.x, p.y, false);
      onMark(panel, p.x, p.y);
    });
  });

  const STEP = 16;
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    const move = (dx, dy) => {
      const r = reticle();
      setReticle(r.panel, clamp(r.x + dx, 8, SCENE_W - 8), clamp(r.y + dy, 8, SCENE_H - 8), true);
      e.preventDefault();
    };
    if (k === 'arrowleft' || k === 'a') move(-STEP, 0);
    else if (k === 'arrowright' || k === 'd') move(STEP, 0);
    else if (k === 'arrowup' || k === 'w') move(0, -STEP);
    else if (k === 'arrowdown' || k === 's') move(0, STEP);
    else if (k === 'enter' || k === ' ') {
      const r = reticle();
      if (r.visible) { onMark(r.panel, r.x, r.y); e.preventDefault(); }
    } else if (k === 'tab') {
      const r = reticle();
      setReticle(r.panel === 0 ? 1 : 0, r.x, r.y, true);
      e.preventDefault();
    } else if (k === 'h') onKey('hint');
    else if (k === 'p' || k === 'escape') onKey('pause');
    else if (k === 'r') onKey('restart');
    else if (k === 'm') onKey('menu');
    else if (/^[1-9]$/.test(k)) onKey(`scene${k}`);
  });
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
