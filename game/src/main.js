// Twin Lanterns — game orchestration: campaign flow, timer, scoring, HUD,
// overlays, and deterministic screenshot states (?shot=cover|hint|menu|win).
import { SCENES } from './scenes.js';
import { hitDifference } from './differences.js';
import { prerenderScene, drawPanel } from './render.js';
import { attachInput } from './input.js';
import { loadProgress, saveProgress, newRun, starsFor, findPoints } from './state.js';
import { sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvases = [$('canvasA'), $('canvasB')];
const ctxs = canvases.map((c) => c.getContext('2d'));
const panels = [$('panelA'), $('panelB')];

const progress = loadProgress(SCENES.length);
let paintings = null;
let run = null;
let pointer = [null, null];                       // magnifier per panel
let ret = { panel: 0, x: 300, y: 260, visible: false };
let toastTimer = 0;

// ------------------------------------------------------------------ helpers
const fmtTime = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;
const starRow = (n, max = 5) => '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));

function toast(text, ms = 1900) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 800, 1.6);
  $('stage').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

// --------------------------------------------------------------------- HUD
function refreshHud() {
  if (!run) return;
  const total = run.scene.differences.length;
  const found = run.found.size;
  $('sceneLabel').textContent =
    `Scene ${run.sceneIndex + 1} · ${run.scene.name} · ${starRow(run.scene.difficulty)}`;
  $('foundCount').textContent = `Found ${found} / ${total}`;
  $('remainCount').textContent = found === total ? 'all found! 🎉' : `${total - found} still hiding`;
  $('timeText').textContent = fmtTime(run.timeLeft);
  const fill = $('timerFill');
  fill.style.width = `${Math.max(0, (run.timeLeft / run.scene.seconds) * 100)}%`;
  fill.classList.toggle('low', run.timeLeft <= 20);
  $('scoreText').textContent = run.score.toLocaleString('en-US');
  $('streakText').textContent = run.streak >= 2 ? `🔥 streak ×${run.streak}` : 'score';
  $('hintCount').textContent = `×${run.hintsLeft}`;
  $('hintBtn').disabled = run.hintsLeft <= 0 || run.phase !== 'playing';
  const list = $('foundList');
  list.innerHTML = '';
  for (const d of run.scene.differences) {
    if (!run.found.has(d.key)) continue;
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = `✓ ${d.label}`;
    list.appendChild(chip);
  }
  if (found < total) {
    const chip = document.createElement('span');
    chip.className = 'chip pending';
    chip.textContent = `…and ${total - found} more hiding`;
    list.appendChild(chip);
  }
  panels.forEach((p, i) => p.classList.toggle('active', ret.visible && ret.panel === i));
}

// -------------------------------------------------------------------- flow
function startScene(index) {
  const scene = SCENES[index];
  paintings = prerenderScene(scene);
  run = newRun(scene, index);
  pointer = [null, null];
  ret = { panel: 0, x: 300, y: 260, visible: false };
  $('menuOverlay').hidden = true;
  $('endOverlay').hidden = true;
  $('pauseOverlay').hidden = true;
  refreshHud();
}

function showMenu() {
  if (run) run.phase = 'menu';
  $('endOverlay').hidden = true;
  $('pauseOverlay').hidden = true;
  const grid = $('sceneGrid');
  grid.innerHTML = '';
  SCENES.forEach((scene, i) => {
    const locked = i >= progress.unlocked;
    const card = document.createElement('button');
    card.className = 'scene-card';
    card.disabled = locked;
    const thumb = document.createElement('canvas');
    thumb.width = 300; thumb.height = 260;
    const tctx = thumb.getContext('2d');
    tctx.scale(0.5, 0.5);
    scene.paint(tctx, new Set());
    if (locked) {
      tctx.fillStyle = 'rgba(13,10,36,.62)'; tctx.fillRect(0, 0, 600, 520);
      tctx.fillStyle = '#f6ecd7'; tctx.font = '800 64px system-ui, sans-serif';
      tctx.textAlign = 'center'; tctx.fillText('🔒', 300, 280);
    }
    const name = document.createElement('div');
    name.className = 'sc-name';
    name.textContent = `${i + 1}. ${scene.name}`;
    const meta = document.createElement('div');
    meta.className = 'sc-meta';
    meta.innerHTML = `<span>${scene.differences.length} differences · ${fmtTime(scene.seconds)}</span>` +
      `<span class="sc-stars">${starRow(progress.stars[i], 3)}</span>` +
      `<span>${starRow(scene.difficulty)}</span>`;
    card.append(thumb, name, meta);
    card.addEventListener('click', () => { sound.unlock(); startScene(i); });
    grid.appendChild(card);
  });
  $('menuOverlay').hidden = false;
}

function endScene(won) {
  run.phase = won ? 'won' : 'lost';
  let stars = 0;
  if (won) {
    const timeBonus = Math.round(run.timeLeft) * 10;
    run.score += timeBonus;
    stars = starsFor(run);
    const i = run.sceneIndex;
    progress.stars[i] = Math.max(progress.stars[i], stars);
    progress.best[i] = Math.max(progress.best[i], run.score);
    progress.unlocked = Math.max(progress.unlocked, Math.min(SCENES.length, i + 2));
    saveProgress(progress);
    sound.win();
    $('endTitle').textContent = `🎉 ${run.scene.name} complete!`;
    $('endStats').innerHTML =
      `Score <b>${run.score.toLocaleString('en-US')}</b> (incl. ${timeBonus} time bonus) · ` +
      `${fmtTime(run.timeLeft)} to spare · ${run.mistakes} wrong guess${run.mistakes === 1 ? '' : 'es'} · ` +
      `best streak ×${run.bestStreak}`;
  } else {
    sound.lose();
    $('endTitle').textContent = '🕯️ The lanterns burned down…';
    $('endStats').innerHTML =
      `You found <b>${run.found.size} of ${run.scene.differences.length}</b> in ${run.scene.name}. ` +
      `Score ${run.score.toLocaleString('en-US')}. The changes you missed are ringed on both pictures.`;
    // Reveal the missed differences so the player learns the scene.
    const now = performance.now();
    for (const d of run.scene.differences) {
      if (!run.found.has(d.key)) { run.found.add(d.key); run.foundAt.set(d.key, now - 400); }
    }
  }
  $('endStars').innerHTML = won
    ? '★'.repeat(stars) + `<span class="dim">${'★'.repeat(3 - stars)}</span>` : '';
  const foundBox = $('endFound');
  foundBox.innerHTML = '';
  for (const d of run.scene.differences) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = `✓ ${d.label}`;
    foundBox.appendChild(chip);
  }
  $('nextBtn').style.display = won && run.sceneIndex < SCENES.length - 1 ? '' : 'none';
  $('endOverlay').hidden = false;
  refreshHud();
}

// ------------------------------------------------------------------ actions
function mark(panel, x, y) {
  if (!run || run.phase !== 'playing') return;
  sound.unlock();
  const hit = hitDifference(run.scene, run.found, x, y);
  const now = performance.now();
  if (hit) {
    run.found.add(hit.key);
    run.foundAt.set(hit.key, now);
    run.streak += 1;
    run.bestStreak = Math.max(run.bestStreak, run.streak);
    const points = findPoints(run.streak);
    run.score += points;
    sound.found(run.streak);
    toast(`✓ ${hit.label}  +${points}`);
    refreshHud();
    if (run.found.size === run.scene.differences.length) {
      setTimeout(() => { if (run.phase === 'playing') endScene(true); }, 650);
    }
  } else {
    run.mistakes += 1;
    run.streak = 0;
    run.timeLeft = Math.max(0, run.timeLeft - 5);
    run.wrongMark = { x, y, panel, until: now + 650 };
    sound.wrong();
    panels[panel].classList.remove('shake');
    void panels[panel].offsetWidth; // restart the CSS animation
    panels[panel].classList.add('shake');
    toast('✗ Nothing changed there — −5s', 1200);
    refreshHud();
    if (run.timeLeft <= 0) endScene(false);
  }
}

function useHint() {
  if (!run || run.phase !== 'playing' || run.hintsLeft <= 0) return;
  const unfound = run.scene.differences.filter((d) => !run.found.has(d.key));
  if (!unfound.length) return;
  const pick = unfound[Math.floor(Math.random() * unfound.length)];
  run.hintsLeft -= 1;
  run.hintsUsed += 1;
  run.score = Math.max(0, run.score - 150);
  run.hint = { key: pick.key, until: performance.now() + 2800 };
  sound.hint();
  toast('💡 Something glimmers over there… (−150)', 1600);
  refreshHud();
}

function togglePause() {
  if (!run) return;
  if (run.phase === 'playing') {
    run.phase = 'paused';
    $('pauseOverlay').hidden = false;
  } else if (run.phase === 'paused') {
    run.phase = 'playing';
    $('pauseOverlay').hidden = true;
  }
  refreshHud();
}

// -------------------------------------------------------------------- input
attachInput({
  canvases,
  onMark: mark,
  onHover: (panel, point) => { pointer[panel] = point; },
  onKey: (action) => {
    if (action === 'hint') useHint();
    else if (action === 'pause') togglePause();
    else if (action === 'restart' && run) startScene(run.sceneIndex);
    else if (action === 'menu') showMenu();
    else if (action.startsWith('scene')) {
      const i = Number(action.slice(5)) - 1;
      if (i < progress.unlocked && i < SCENES.length) startScene(i);
    }
  },
  reticle: () => ret,
  setReticle: (panel, x, y, visible) => { ret = { panel, x, y, visible }; refreshHud(); },
});

$('hintBtn').addEventListener('click', useHint);
$('pauseBtn').addEventListener('click', togglePause);
$('restartBtn').addEventListener('click', () => run && startScene(run.sceneIndex));
$('menuBtn').addEventListener('click', showMenu);
$('soundBtn').addEventListener('click', () => {
  $('soundBtn').textContent = sound.toggleMute() ? '🔇 Muted' : '🔊 Sound';
});
$('resumeBtn').addEventListener('click', togglePause);
$('pauseMenuBtn').addEventListener('click', showMenu);
$('endMenuBtn').addEventListener('click', showMenu);
$('replayBtn').addEventListener('click', () => startScene(run.sceneIndex));
$('nextBtn').addEventListener('click', () => startScene(Math.min(SCENES.length - 1, run.sceneIndex + 1)));

// --------------------------------------------------------------------- loop
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (run && run.phase === 'playing') {
    run.timeLeft -= dt;
    const whole = Math.ceil(run.timeLeft);
    if (whole <= 10 && whole > 0 && whole !== run.lastTickSecond) {
      run.lastTickSecond = whole;
      sound.tick();
    }
    if (run.timeLeft <= 0) { run.timeLeft = 0; endScene(false); }
    refreshHud();
  }
  if (run && paintings) {
    drawPanel(ctxs[0], {
      run, painting: paintings.original, now, panel: 0,
      reticle: ret.visible && ret.panel === 0 ? ret : null, pointer: pointer[0],
    });
    drawPanel(ctxs[1], {
      run, painting: paintings.altered, now, panel: 1,
      reticle: ret.visible && ret.panel === 1 ? ret : null, pointer: pointer[1],
    });
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------- screenshot states
// ?shot=cover|hint|menu|win builds a real game state through the same code
// paths a player uses (mark(), useHint(), endScene()), then freezes the clock
// so headless captures are deterministic.
function applyShotState(shot) {
  const findByKey = (key) => {
    const d = run.scene.differences.find((x) => x.key === key);
    mark(0, d.x, d.y);
    run.foundAt.set(key, performance.now() - 1000); // settled ring, no pop
  };
  if (shot === 'cover') {
    startScene(0);
    ['lantern-teal', 'sign-tea', 'cat-gone'].forEach(findByKey);
    run.timeLeft = 104;
    pointer[1] = { x: 240, y: 412 }; // magnifier lens over the pink-hat shopper
    $('toast').hidden = true;
  } else if (shot === 'hint') {
    startScene(3);
    ['sign-hotel', 'umbrella-yellow'].forEach(findByKey);
    run.timeLeft = 96;
    run.hintsLeft = 3;
    run.hint = { key: 'traffic-red', until: performance.now() + 60000 };
    run.hintsLeft = 2;
    $('toast').hidden = true;
  } else if (shot === 'menu') {
    progress.unlocked = SCENES.length;
    progress.stars = [3, 2, 3, 1, 0, 0];
    startScene(0);
    showMenu();
  } else if (shot === 'win') {
    startScene(1);
    run.scene.differences.forEach((d) => findByKey(d.key));
    run.timeLeft = 58;
    run.mistakes = 1;
    endScene(true);
  } else {
    startScene(0);
    return;
  }
  refreshHud();
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShotState(shot);
else { startScene(0); showMenu(); }
requestAnimationFrame(frame);
