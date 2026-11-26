// Aurora Run — boot, the fixed-step loop and the screen flow.
// Title -> sortie brief -> play -> (pause) -> crash / landed -> next sortie
// brief -> ... -> patrol complete. Screenshot mode (?shot=) stages one
// deterministic scene and draws a single frame instead of running the loop.

import {
  MISSIONS, SCREEN_BRIEF, SCREEN_COMPLETE, SCREEN_CRASH, SCREEN_LANDED,
  SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, STEP,
} from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT_CRASH, EVENT_LANDED, EVENT_RING, EVENT_SCRAPE } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7') || 7;

const world = createWorld(seed);
const input = createInput(window);
const audio = createAudio();
const renderer = createRenderer(canvas);

let screen = SCREEN_TITLE;
let best = Number(localStorage.getItem('aurora-run-best') || '0') || 0;
let accumulator = 0;
let lastTime = performance.now();

const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  renderer.draw(world.state, screen, extrasFor(staged));
  status.textContent = `Aurora Run screenshot scene ${shotName}`;
} else {
  requestAnimationFrame(frame);
}

function extrasFor(staged) {
  const mission = MISSIONS[world.state.missionIndex];
  return {
    nextRing: world.nextRing(),
    best,
    muted: audio.isMuted(),
    missionName: staged && staged.missionName ? staged.missionName : mission.name,
    missionBrief: staged && staged.missionBrief ? staged.missionBrief : mission.brief,
  };
}

function announce(text) {
  status.textContent = text;
}

function startPatrol() {
  world.state.score = 0;
  world.state.totalRings = 0;
  world.startMission(0);
  screen = SCREEN_BRIEF;
  audio.unlock();
  announce(MISSIONS[0].name);
}

function advanceAfterSortie() {
  const next = world.state.missionIndex + 1;
  if (world.state.landed && next < MISSIONS.length) {
    world.startMission(next);
    screen = SCREEN_BRIEF;
    announce(MISSIONS[next].name);
  } else if (next < MISSIONS.length && world.state.missionIndex === 2) {
    finishPatrol();
  } else if (next < MISSIONS.length) {
    world.startMission(next);
    screen = SCREEN_BRIEF;
  } else {
    finishPatrol();
  }
}

function finishPatrol() {
  screen = SCREEN_COMPLETE;
  if (world.state.score > best) {
    best = world.state.score;
    localStorage.setItem('aurora-run-best', String(best));
  }
  announce(`Patrol complete, score ${world.state.score}`);
}

function handleActions() {
  for (const action of input.takeActions()) {
    if (action === 'mute') { audio.toggleMute(); continue; }
    if (action === 'pause' && (screen === SCREEN_PLAY || screen === SCREEN_PAUSE)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
      continue;
    }
    if (action === 'restart') { startPatrol(); continue; }
    if (action === 'start') {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_COMPLETE || screen === SCREEN_CRASH) startPatrol();
      else if (screen === SCREEN_BRIEF) screen = SCREEN_PLAY;
      else if (screen === SCREEN_LANDED) advanceAfterSortie();
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.12, (now - lastTime) / 1000);
  lastTime = now;
  handleActions();
  if (screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = world.step(STEP, input.readControls());
      if (events & EVENT_RING) audio.ring();
      if (events & EVENT_SCRAPE) audio.scrape();
      if (events & EVENT_CRASH) { audio.crash(); screen = SCREEN_CRASH; announce('Crashed'); break; }
      if (events & EVENT_LANDED) { audio.landed(); screen = SCREEN_LANDED; announce('Landed'); break; }
      if (world.state.over && screen === SCREEN_PLAY) { screen = SCREEN_CRASH; break; }
      // A sortie with every ring flown and no landing to make is complete:
      // bank the score and brief the next one.
      if (!world.nextRing() && !MISSIONS[world.state.missionIndex].landing && screen === SCREEN_PLAY) {
        world.state.score += 400;
        advanceAfterSortie();
        break;
      }
    }
    audio.setEngine(world.state.plane.throttle, world.state.plane.speed);
  } else if (screen === SCREEN_TITLE) {
    // The title flies itself, gently, behind the panel.
    world.step(STEP, { pitch: 0.04, roll: Math.sin(now * 0.00016) * 0.24, throttle: 0 });
    if (world.state.over) world.startMission(0);
    audio.setEngine(0.3, world.state.plane.speed);
  }
  renderer.draw(world.state, screen, extrasFor(null));
}
