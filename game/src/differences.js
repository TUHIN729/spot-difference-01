// Difference data model + hit testing.
//
// Every difference is one record: where it is (x, y, radius in the 600x520
// scene space), a player-facing label naming the change, and the mutation key
// the scene painter checks when drawing the ALTERED panel. The painter draws
// the ORIGINAL when the key is absent and the altered detail when present, so
// the two panels can only ever differ by exactly these records.

export const SCENE_W = 600;
export const SCENE_H = 520;

export function diff(key, x, y, r, label) {
  return { key, x, y, r, label };
}

// The set of mutation keys a painter must apply for the altered panel.
export function mutationSet(scene) {
  return new Set(scene.differences.map((d) => d.key));
}

// Nearest unfound difference whose circle contains (x, y), else null.
// A small forgiveness margin keeps taps on the edge of an object fair.
export function hitDifference(scene, foundKeys, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const d of scene.differences) {
    if (foundKeys.has(d.key)) continue;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r + 6 && dist < bestDist) {
      best = d;
      bestDist = dist;
    }
  }
  return best;
}

// Sanity rules every scene must satisfy (also exercised by the build test).
export function validateScene(scene) {
  const problems = [];
  const keys = new Set();
  for (const d of scene.differences) {
    if (keys.has(d.key)) problems.push(`duplicate key ${d.key}`);
    keys.add(d.key);
    if (d.x - d.r < 0 || d.x + d.r > SCENE_W || d.y - d.r < 0 || d.y + d.r > SCENE_H) {
      problems.push(`${d.key} circle leaves the scene`);
    }
    if (!d.label || d.label.length < 8) problems.push(`${d.key} label too short`);
  }
  if (scene.differences.length < 7 || scene.differences.length > 10) {
    problems.push(`${scene.id} has ${scene.differences.length} differences, want 7-10`);
  }
  return problems;
}
