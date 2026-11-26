// Aurora Run — deterministic screenshot scenes behind ?shot=<name>&seed=<n>.
// Each scene starts a fresh world and flies it forward with a simple autopilot
// that steers for the next ring, so every screenshot is a real frame of the
// real game, and the same seed always gives the same frame.

import { MISSIONS, SCREEN_LANDED, SCREEN_PLAY, SCREEN_TITLE } from './config.js';
import { clamp, headingDelta } from './random.js';
import { EVENT_LANDED, terrainHeight } from './world.js';

const STEP = 1 / 60;

function autopilotControls(world) {
  const p = world.state.plane;
  const ring = world.nextRing();
  let target = ring;
  if (!target && world.state.missionIndex === 2) {
    target = { x: -1450, y: 26, z: 1500 };
  }
  if (!target) return { pitch: 0, roll: 0, throttle: 0 };
  const wantedHeading = Math.atan2(target.x - p.x, target.z - p.z);
  const delta = headingDelta(p.heading, wantedHeading);
  const roll = clamp(delta * 1.15, -0.8, 0.8);
  const ground = terrainHeight(p.x, p.z);
  const safeY = Math.max(target.y, ground + 64);
  const pitch = clamp((safeY - p.y) * 0.0075 - p.verticalSpeed * 0.011, -0.5, 0.55);
  const throttle = p.speed < 56 ? 0.55 : p.speed > 84 ? -0.4 : 0;
  return { pitch, roll, throttle };
}

function flySeconds(world, seconds, stopAtLanding) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilotControls(world));
    if (stopAtLanding && (events & EVENT_LANDED)) break;
    if (world.state.over) break;
  }
}

/**
 * Stage the named scene on `world` and return the screen to draw over it.
 * Scenes: cover (title over a bay flight), play (chasing a bay ring),
 * canyon (threading Ember Canyon), landing (final approach, runway ahead).
 */
export function stageShot(name, world) {
  const seed = world.state.seed;
  void seed;
  if (name === 'canyon') {
    world.startMission(1);
    flySeconds(world, 21, false);
    if (world.state.over) { world.startMission(1); flySeconds(world, 9, false); }
    return { screen: SCREEN_PLAY, missionName: MISSIONS[1].name, missionBrief: MISSIONS[1].brief };
  }
  if (name === 'landing') {
    world.startMission(2);
    flySeconds(world, 34, false);
    if (world.state.over) { world.startMission(2); flySeconds(world, 13, false); }
    const done = world.state.rings.filter((r) => r.done).length;
    void done;
    return { screen: world.state.landed ? SCREEN_LANDED : SCREEN_PLAY, missionName: MISSIONS[2].name, missionBrief: MISSIONS[2].brief };
  }
  if (name === 'play') {
    world.startMission(0);
    flySeconds(world, 8.5, false);
    if (world.state.over) { world.startMission(0); flySeconds(world, 7, false); }
    return { screen: SCREEN_PLAY, missionName: MISSIONS[0].name, missionBrief: MISSIONS[0].brief };
  }
  // cover: title screen over a gentle bay cruise.
  world.startMission(0);
  flySeconds(world, 5.5, false);
  return { screen: SCREEN_TITLE, missionName: MISSIONS[0].name, missionBrief: MISSIONS[0].brief };
}
