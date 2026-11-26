// Aurora Run — the flight simulation.
// Owns the aircraft state, the terrain height field, the ring courses for the
// three sorties, fuel and damage, collisions, stall behaviour and landing
// judgement. It knows nothing about drawing: render.js reads this state.

import { MISSIONS, PLANE, WORLD } from './config.js';
import { clamp, headingDelta, makeRandom, randomRange } from './random.js';

export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_LANDED = 4;
export const EVENT_SCRAPE = 8;

/**
 * Height of the ground in metres at world x,z.
 * West is Solace Bay (water at 0). The middle is rolling meadow. The east is
 * Ember Canyon: a winding low channel cut through high rock. The runway
 * plateau in the south-west is flattened so a landing is always possible.
 */
export function terrainHeight(x, z) {
  const runway = WORLD.runway;
  const dxr = x - runway.x;
  const dzr = z - runway.z;
  const along = dxr * Math.sin(runway.heading) + dzr * Math.cos(runway.heading);
  const across = dxr * Math.cos(runway.heading) - dzr * Math.sin(runway.heading);
  if (Math.abs(along) < runway.length * 0.85 && Math.abs(across) < 190) return 2;

  if (x < -1900) {
    // Open water, with a sandy shore easing in.
    const shore = clamp((x + 1900) / 260, 0, 1);
    return -4 + shore * shore * 14;
  }
  // Rolling meadow and hills.
  let h = 26
    + 30 * Math.sin(x * 0.0011 + 1.7) * Math.cos(z * 0.0009 - 0.6)
    + 18 * Math.sin(x * 0.0027 - z * 0.0019)
    + 9 * Math.sin(x * 0.006 + z * 0.0045);
  // Ember Canyon: channel centre winds north-south in the east.
  const channelCentre = 2350 + 620 * Math.sin(z * 0.00085 + 0.4);
  const fromChannel = Math.abs(x - channelCentre);
  if (x > 1250) {
    const wall = clamp(1 - fromChannel / 520, 0, 1);
    const rim = 190 + 60 * Math.sin(z * 0.0016) + 30 * Math.sin(x * 0.003);
    h = h * (1 - wall) + rim * wall;
    const floor = 34 + 10 * Math.sin(z * 0.002);
    const inChannel = clamp(1 - fromChannel / 150, 0, 1);
    h = h * (1 - inChannel) + floor * inChannel;
  }
  // Northern peaks.
  const north = clamp((-z - 1500) / 1600, 0, 1);
  h += north * north * 150 * (0.6 + 0.4 * Math.sin(x * 0.0018 + 2.0));
  return h;
}

/** Build the ring course for a mission index, deterministic per seed. */
export function buildCourse(missionIndex, seed) {
  const mission = MISSIONS[missionIndex];
  const rng = makeRandom(seed * 977 + missionIndex * 131 + 17);
  const rings = [];
  if (mission.id === 'bay-rings') {
    for (let i = 0; i < mission.rings; i += 1) {
      const t = i / (mission.rings - 1);
      const angle = -0.9 + t * 2.6;
      rings.push({
        x: -1500 + Math.sin(angle) * 1050 + randomRange(rng, -120, 120),
        z: -350 + (1 - Math.cos(angle)) * 950 + i * 210,
        y: 120 + 90 * Math.sin(t * Math.PI) + randomRange(rng, -18, 26),
        heading: angle + Math.PI / 2,
        done: false,
      });
    }
  } else if (mission.id === 'canyon-thread') {
    for (let i = 0; i < mission.rings; i += 1) {
      const z = -1750 + i * 390;
      const centre = 2350 + 620 * Math.sin(z * 0.00085 + 0.4);
      rings.push({
        x: centre + randomRange(rng, -55, 55),
        z,
        y: 92 + randomRange(rng, 0, 55),
        heading: 0,
        done: false,
      });
    }
  } else {
    for (let i = 0; i < mission.rings; i += 1) {
      const t = i / mission.rings;
      rings.push({
        x: -400 + t * -950 + randomRange(rng, -90, 90),
        z: -1150 + t * 2150,
        y: 210 - t * 130 + randomRange(rng, -12, 12),
        heading: 2.55 - t * 2.05,
        done: false,
      });
    }
  }
  // Orient every ring across the line of travel, from the previous ring (or
  // the sortie's start point) to this one, so an approaching pilot sees a
  // circle to fly through, never an edge.
  let prev = mission.id === 'canyon-thread' ? { x: 2520, z: -2350 } : mission.id === 'dawn-approach' ? { x: -250, z: -1450 } : { x: -1750, z: -450 };
  for (const ring of rings) {
    ring.heading = Math.atan2(ring.x - prev.x, ring.z - prev.z);
    prev = ring;
  }
  return rings;
}

export function createWorld(seed) {
  const state = {
    seed,
    missionIndex: 0,
    score: 0,
    totalRings: 0,
    timeLeft: MISSIONS[0].time,
    elapsed: 0,
    over: false,
    landed: false,
    landingGrade: '',
    message: '',
    messageTime: 0,
    shake: 0,
    plane: null,
    rings: [],
    clouds: [],
  };

  function resetPlane() {
    state.plane = {
      x: -1750, z: -450, y: 165,
      heading: 1.05, pitch: 0.02, bank: 0,
      speed: PLANE.cruiseSpeed, throttle: 0.62,
      fuel: PLANE.startFuel, damage: 0,
      verticalSpeed: 0, gear: true, propSpin: 0,
    };
  }

  function startMission(index) {
    state.missionIndex = index;
    const mission = MISSIONS[index];
    state.rings = buildCourse(index, seed);
    state.timeLeft = mission.time;
    state.elapsed = 0;
    state.over = false;
    state.landed = false;
    state.landingGrade = '';
    state.message = mission.name;
    state.messageTime = 3.2;
    resetPlane();
    if (index === 1) {
      // Canyon start: lined up south of the canyon mouth.
      state.plane.x = 2520; state.plane.z = -2350; state.plane.y = 150;
      state.plane.heading = 0; state.plane.speed = 68;
    }
    if (index === 2) {
      state.plane.x = -250; state.plane.z = -1450; state.plane.y = 235;
      state.plane.heading = 2.45; state.plane.speed = 64;
    }
  }

  function nextRing() {
    for (const ring of state.rings) if (!ring.done) return ring;
    return null;
  }

  /** Advance the simulation one fixed step. controls: {pitch, roll, throttle} each -1..1 / throttle delta. */
  function step(dt, controls) {
    let events = 0;
    if (state.over) return events;
    const p = state.plane;
    const mission = MISSIONS[state.missionIndex];
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.messageTime > 0) state.messageTime -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);

    // Controls and flight model.
    p.throttle = clamp(p.throttle + controls.throttle * dt * 0.55, 0, 1);
    const authority = clamp(p.speed / 55, 0.35, 1.25);
    p.bank += (controls.roll * 0.95 - p.bank) * Math.min(1, dt * 4.2);
    p.pitch += (controls.pitch * 0.42 * authority - p.pitch) * Math.min(1, dt * 3.4);
    p.pitch = clamp(p.pitch, -0.5, 0.55);
    p.heading += Math.sin(p.bank) * PLANE.turnPerBank * authority * dt * 2.0;

    const climbFromPitch = Math.sin(p.pitch) * p.speed;
    const stalled = p.speed < PLANE.stallSpeed;
    const thrust = p.throttle * PLANE.accel;
    // Quadratic drag: level flight settles near 78 m/s at cruise throttle and
    // near 100 m/s flat out, and a steep dive is what breaks past that.
    const drag = 0.0018 * p.speed * p.speed + Math.abs(p.bank) * 2.4 + Math.max(0, p.pitch) * 6;
    p.speed += (thrust - drag - Math.sin(p.pitch) * 7.5) * dt;
    p.speed = clamp(p.speed, 12, PLANE.maxSpeed + 22);
    p.verticalSpeed = climbFromPitch - (stalled ? PLANE.liftSink : 0) - Math.abs(p.bank) * 3.2;
    p.y += p.verticalSpeed * dt;
    p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt;
    p.z += Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
    p.x = clamp(p.x, -WORLD.size / 2, WORLD.size / 2);
    p.z = clamp(p.z, -WORLD.size / 2, WORLD.size / 2);
    p.propSpin += dt * (4 + p.throttle * 42);

    // Fuel and time pressure.
    p.fuel -= PLANE.fuelBurn * (0.25 + p.throttle) * dt;
    if (p.fuel <= 0) {
      p.fuel = 0;
      p.throttle = Math.max(0, p.throttle - dt * 0.4);
      if (p.speed < 30 && state.messageTime <= 0) { state.message = 'Fuel empty — glide for the runway'; state.messageTime = 2.5; }
    }
    if (state.timeLeft <= 0) {
      state.over = true; state.message = 'Out of time'; events |= EVENT_CRASH;
      return events;
    }

    // Rings.
    const ring = nextRing();
    if (ring) {
      const dx = p.x - ring.x; const dz = p.z - ring.z; const dy = p.y - ring.y;
      const dist = Math.sqrt(dx * dx + dz * dz + dy * dy);
      if (dist < PLANE.ringRadius + 9) {
        const throughPlane = Math.abs(dx * Math.sin(ring.heading) + dz * Math.cos(ring.heading));
        if (throughPlane < 16) {
          ring.done = true;
          state.totalRings += 1;
          const centreBonus = Math.max(0, 120 - Math.round(dist * 4));
          state.score += mission.scorePerRing + centreBonus;
          p.fuel = clamp(p.fuel + PLANE.ringFuelBonus, 0, 100);
          state.timeLeft += 6;
          state.message = `Ring ${state.rings.filter((r) => r.done).length} of ${state.rings.length} — +${mission.scorePerRing + centreBonus}`;
          state.messageTime = 2.2;
          events |= EVENT_RING;
        }
      }
    }

    // Ground contact: landing, scrape or crash.
    const ground = terrainHeight(p.x, p.z);
    if (p.y <= ground + 3.2) {
      const onRunway = ground === 2 && Math.abs(p.verticalSpeed) < 9;
      const gentle = p.verticalSpeed > -7.5 && p.speed < 62 && Math.abs(p.bank) < 0.22;
      if (onRunway && gentle && mission.landing) {
        p.y = ground + 3.2;
        state.landed = true; state.over = true;
        const centre = Math.abs((p.x - WORLD.runway.x) * Math.cos(WORLD.runway.heading) - (p.z - WORLD.runway.z) * Math.sin(WORLD.runway.heading));
        state.landingGrade = centre < 9 && p.speed < 46 ? 'Greased it — textbook landing' : 'Firm arrival — but she walks away';
        state.score += centre < 9 ? 900 : 500;
        events |= EVENT_LANDED;
      } else if (onRunway && gentle && !mission.landing) {
        p.y = ground + 3.2;
        p.damage += dt * 4;
        state.message = 'Touch and go — lift off again'; state.messageTime = 1.2;
      } else if (p.verticalSpeed > -3.2 && p.speed < 40 && ground < 30) {
        p.y = ground + 3.2;
        p.damage += dt * 22; state.shake = 0.5; events |= EVENT_SCRAPE;
        state.message = 'Belly scrape — climb away!'; state.messageTime = 1.4;
        if (p.damage >= 100) { state.over = true; events |= EVENT_CRASH; }
      } else {
        p.y = ground + 3.2;
        state.over = true; state.shake = 1;
        events |= EVENT_CRASH;
      }
    }
    if (p.damage >= 100) state.over = true;
    return events;
  }

  // Decorative clouds, fixed for the seed.
  const cloudRng = makeRandom(seed * 31 + 7);
  for (let i = 0; i < 46; i += 1) {
    state.clouds.push({
      x: randomRange(cloudRng, -4200, 4200),
      z: randomRange(cloudRng, -4200, 4200),
      y: randomRange(cloudRng, 420, 900),
      scale: randomRange(cloudRng, 90, 260),
    });
  }

  resetPlane();
  state.rings = buildCourse(0, seed);
  return { state, startMission, step, nextRing };
}
