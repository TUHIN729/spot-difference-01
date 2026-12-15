// Campaign progress + per-run state. Progress (unlocked scenes, best stars,
// best score) persists in localStorage when available; a run is pure memory.

const SAVE_KEY = 'twin-lanterns-progress-v1';

export function loadProgress(sceneCount) {
  const fresh = { unlocked: 1, stars: Array(sceneCount).fill(0), best: Array(sceneCount).fill(0) };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw);
    return {
      unlocked: Math.min(Math.max(1, saved.unlocked | 0), sceneCount),
      stars: fresh.stars.map((_, i) => saved.stars?.[i] | 0),
      best: fresh.best.map((_, i) => saved.best?.[i] | 0),
    };
  } catch {
    return fresh;
  }
}

export function saveProgress(progress) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch { /* private mode */ }
}

// A fresh run of one scene.
export function newRun(scene, sceneIndex) {
  return {
    scene,
    sceneIndex,
    found: new Set(),          // difference keys already marked
    foundAt: new Map(),        // key -> performance.now() for the pop animation
    score: 0,
    streak: 0,
    bestStreak: 0,
    mistakes: 0,
    hintsLeft: 3,
    hintsUsed: 0,
    timeLeft: scene.seconds,
    phase: 'playing',          // playing | paused | won | lost | menu
    hint: null,                // {key, until} while a hint ring pulses
    wrongMark: null,           // {x, y, panel, until} red X flash
    lastTickSecond: -1,
  };
}

// Stars for a finished scene: speed and accuracy both count.
export function starsFor(run) {
  const frac = run.timeLeft / run.scene.seconds;
  if (run.mistakes <= 1 && frac >= 0.22) return 3;
  if (run.mistakes <= 4 && frac >= 0.08) return 2;
  return 1;
}

// Points for one find: base 100, streak multiplier up to x3.
export function findPoints(streak) {
  return Math.round(100 * Math.min(1 + 0.5 * (streak - 1), 3));
}
