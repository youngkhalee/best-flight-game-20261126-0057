// Aurora Run — the renderer.
// A chase camera behind the aircraft projects a height-field bay, Ember
// Canyon, a runway and the golden ring courses onto a 2D canvas, then the
// aircraft itself, then a lit instrument HUD, then the current screen.

import {
  PALETTE, SCREEN_BRIEF, SCREEN_COMPLETE, SCREEN_CRASH, SCREEN_LANDED,
  SCREEN_PAUSE, SCREEN_TITLE, WORLD,
} from './config.js';
import { clamp, headingDelta } from './random.js';
import { terrainHeight } from './world.js';

function colourForHeight(x, z, h) {
  if (h < 3.5) return PALETTE.sea;
  if (h < 9) return PALETTE.sand;
  if (x > 1250 && h > 95) return h > 205 ? PALETTE.snow : PALETTE.canyon;
  if (h > 175) return PALETTE.snow;
  if (h > 105) return PALETTE.rock;
  if (h > 48) return PALETTE.meadow;
  return PALETTE.grass;
}

function mixColour(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(state, screen, extras) {
    const W = canvas.width;
    const H = canvas.height;
    const p = state.plane;
    const focal = W * 0.92;

    // Camera basis: forward, right and up, rolled by the aircraft's bank.
    const cp = Math.cos(p.pitch); const sp = Math.sin(p.pitch);
    const F = { x: Math.sin(p.heading) * cp, y: sp, z: Math.cos(p.heading) * cp };
    const R0 = { x: Math.cos(p.heading), y: 0, z: -Math.sin(p.heading) };
    // Up is forward cross right (right cross forward would point down).
    const U0 = { x: F.y * R0.z - F.z * R0.y, y: F.z * R0.x - F.x * R0.z, z: F.x * R0.y - F.y * R0.x };
    const cb = Math.cos(p.bank); const sb = Math.sin(p.bank);
    const R = { x: R0.x * cb + U0.x * sb, y: R0.y * cb + U0.y * sb, z: R0.z * cb + U0.z * sb };
    const U = { x: U0.x * cb - R0.x * sb, y: U0.y * cb - R0.y * sb, z: U0.z * cb - R0.z * sb };
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 18 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const cam = {
      x: p.x - F.x * 42 + U0.x * 14,
      y: Math.max(p.y - F.y * 42 + 14, terrainHeight(p.x, p.z) + 9),
      z: p.z - F.z * 42 + U0.z * 14,
    };

    function project(x, y, z) {
      const dx = x - cam.x; const dy = y - cam.y; const dz = z - cam.z;
      const cz = dx * F.x + dy * F.y + dz * F.z;
      if (cz < 6) return null;
      const cx = dx * R.x + dy * R.y + dz * R.z;
      const cy = dx * U.x + dy * U.y + dz * U.z;
      return { x: W / 2 + (cx / cz) * focal + shakeX, y: H * 0.52 - (cy / cz) * focal + shakeY, s: focal / cz, z: cz };
    }

    drawSky(W, H, p.heading);
    drawTerrain(project, W, H, p);
    drawRunway(project);
    drawRings(project, state, extras.nextRing);
    drawClouds(project, state);
    if (extras.nextRing) drawTargetMarker(project, extras.nextRing, W, H, false);
    if (state.missionIndex === 2 && !extras.nextRing) drawRunwayMarker(project, W, H);
    drawPlane(W, H, p, state);
    if (screen !== SCREEN_TITLE) drawHud(W, H, state, extras);
    if (screen === SCREEN_TITLE) drawTitle(W, H, state, extras);
    if (screen === SCREEN_BRIEF) drawBrief(W, H, state, extras);
    if (screen === SCREEN_PAUSE) drawPanel(W, H, 'Paused', ['Take a breath, pilot.', 'P or Esc to fly again — Enter to restart the sortie']);
    if (screen === SCREEN_CRASH) drawPanel(W, H, state.timeLeft <= 0 ? 'Out of Time' : 'Down in the Bay Country', [`Score ${state.score} — rings ${state.totalRings}`, 'Enter to fly the sortie again']);
    if (screen === SCREEN_LANDED) drawPanel(W, H, 'Landed at Solace', [state.landingGrade, `Score ${state.score} — Enter for the results`]);
    if (screen === SCREEN_COMPLETE) drawPanel(W, H, 'Dawn Patrol Complete', [`Final score ${state.score} — rings ${state.totalRings}`, `Best ${extras.best}`, 'Enter to fly the whole patrol again']);
  }

  function drawSky(W, H, heading) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.48, PALETTE.skyMid);
    grad.addColorStop(0.72, PALETTE.skyLow);
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Dawn sun, low in the east.
    const sunX = W * (0.72 - heading * 0.05);
    const sunY = H * 0.3;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    glow.addColorStop(0, 'rgba(255,243,196,0.95)');
    glow.addColorStop(0.25, 'rgba(255,220,150,0.5)');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 24, 0, Math.PI * 2); ctx.fill();
  }

  function drawTerrain(project, W, H, p) {
    const rows = 30;
    const cols = 26;
    const distances = [];
    for (let i = 0; i <= rows; i += 1) distances.push(24 * Math.pow(1.235, i));
    const sinH = Math.sin(p.heading); const cosH = Math.cos(p.heading);
    const grid = [];
    for (let i = 0; i <= rows; i += 1) {
      const row = [];
      const d = distances[i];
      const spread = 320 + d * 1.15;
      for (let j = 0; j <= cols; j += 1) {
        const lateral = -spread + (2 * spread * j) / cols;
        const wx = p.x + sinH * d + cosH * lateral;
        const wz = p.z + cosH * d - sinH * lateral;
        row.push({ wx, wz, h: terrainHeight(wx, wz), pt: null });
      }
      grid.push(row);
    }
    for (let i = 0; i <= rows; i += 1) {
      for (let j = 0; j <= cols; j += 1) {
        const cell = grid[i][j];
        cell.pt = project(cell.wx, cell.h, cell.wz);
      }
    }
    for (let i = rows - 1; i >= 0; i -= 1) {
      for (let j = 0; j < cols; j += 1) {
        const a = grid[i][j]; const b = grid[i][j + 1]; const c = grid[i + 1][j + 1]; const d = grid[i + 1][j];
        if (!a.pt || !b.pt || !c.pt || !d.pt) continue;
        const avgH = (a.h + b.h + c.h + d.h) / 4;
        const fog = clamp((distances[i] - WORLD.fogNear) / (WORLD.fogFar - WORLD.fogNear), 0, 0.88);
        ctx.fillStyle = mixColour(colourForHeight(a.wx, a.wz, avgH), '#f6c98b', fog);
        ctx.beginPath();
        ctx.moveTo(a.pt.x, a.pt.y); ctx.lineTo(b.pt.x, b.pt.y); ctx.lineTo(c.pt.x, c.pt.y); ctx.lineTo(d.pt.x, d.pt.y);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawRunway(project) {
    const r = WORLD.runway;
    const sinH = Math.sin(r.heading); const cosH = Math.cos(r.heading);
    const corners = [];
    for (const [along, across] of [[-r.length / 2, -r.width / 2], [-r.length / 2, r.width / 2], [r.length / 2, r.width / 2], [r.length / 2, -r.width / 2]]) {
      corners.push(project(r.x + sinH * along + cosH * across, 3.4, r.z + cosH * along - sinH * across));
    }
    if (corners.some((c) => !c)) return;
    ctx.fillStyle = PALETTE.runway;
    ctx.beginPath();
    corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.runwayLine;
    ctx.lineWidth = Math.max(1.5, corners[0].s * 1.4);
    ctx.setLineDash([18, 14]);
    ctx.beginPath();
    const a = project(r.x - sinH * r.length * 0.42, 3.6, r.z - cosH * r.length * 0.42);
    const b = project(r.x + sinH * r.length * 0.42, 3.6, r.z + cosH * r.length * 0.42);
    if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.setLineDash([]);
  }

  function drawRings(project, state, nextRing) {
    for (const ring of state.rings) {
      if (ring.done) continue;
      const isNext = ring === nextRing;
      const right = { x: Math.cos(ring.heading), z: -Math.sin(ring.heading) };
      ctx.strokeStyle = isNext ? PALETTE.gold : 'rgba(255,201,60,0.45)';
      ctx.lineWidth = isNext ? 7 : 4;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 28; i += 1) {
        const a = (i / 28) * Math.PI * 2;
        const pt = project(
          ring.x + right.x * Math.cos(a) * 26,
          ring.y + Math.sin(a) * 26,
          ring.z + right.z * Math.cos(a) * 26,
        );
        if (!pt) { started = false; continue; }
        if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
        if (isNext) ctx.lineWidth = clamp(pt.s * 0.55, 2.5, 9);
      }
      ctx.stroke();
    }
  }

  function drawClouds(project, state) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const cloud of state.clouds) {
      const pt = project(cloud.x, cloud.y, cloud.z);
      if (!pt || pt.z > 3400) continue;
      const s = clamp(pt.s * cloud.scale * 0.16, 6, 120);
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, s, s * 0.32, 0, 0, Math.PI * 2);
      ctx.ellipse(pt.x + s * 0.5, pt.y + s * 0.08, s * 0.62, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTargetMarker(project, ring, W, H, isRunway) {
    const pt = project(ring.x, ring.y, ring.z);
    ctx.strokeStyle = isRunway ? PALETTE.good : PALETTE.gold;
    ctx.lineWidth = 2.5;
    if (pt) {
      const r = clamp(pt.s * 34, 14, 54);
      ctx.strokeRect(pt.x - r, pt.y - r, r * 2, r * 2);
    }
  }

  function drawRunwayMarker(project, W, H) {
    const r = WORLD.runway;
    const pt = project(r.x, 30, r.z);
    if (!pt) return;
    ctx.fillStyle = PALETTE.good;
    ctx.font = `700 ${Math.max(15, W * 0.014)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('▼ RUNWAY', pt.x, pt.y - 18);
  }

  function drawPlane(W, H, p, state) {
    const cx = W / 2;
    const cy = H * 0.64 + Math.sin(state.elapsed * 2.1) * 3;
    const s = W * 0.105;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-p.bank * 0.5);
    // The shape is drawn nose-down in local space; flip it so the nose points
    // away from the chase camera, up the screen.
    ctx.scale(s / 100, -s / 100);
    // Wings.
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(-118, 18); ctx.lineTo(-16, -4); ctx.lineTo(16, -4); ctx.lineTo(118, 18); ctx.lineTo(112, 34); ctx.lineTo(0, 18); ctx.lineTo(-112, 34);
    ctx.closePath(); ctx.fill();
    // Tailplane.
    ctx.beginPath();
    ctx.moveTo(-46, -52); ctx.lineTo(0, -40); ctx.lineTo(46, -52); ctx.lineTo(42, -38); ctx.lineTo(-42, -38);
    ctx.closePath(); ctx.fill();
    // Fuselage.
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.quadraticCurveTo(20, 30, 17, -8);
    ctx.quadraticCurveTo(15, -44, 7, -64);
    ctx.lineTo(-7, -64);
    ctx.quadraticCurveTo(-15, -44, -17, -8);
    ctx.quadraticCurveTo(-20, 30, 0, 62);
    ctx.fill();
    // Trim stripe and canopy.
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.fillRect(-4, -58, 8, 92);
    ctx.fillStyle = '#274b63';
    ctx.beginPath(); ctx.ellipse(0, 6, 10.5, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,230,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-3, 10, 4, 11, -0.2, 0, Math.PI * 2); ctx.fill();
    // Fin.
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(5, -88); ctx.lineTo(-5, -88); ctx.closePath(); ctx.fill();
    ctx.restore();
    // Propeller blur ahead of the chase view reads as a soft disc at the nose.
    ctx.fillStyle = 'rgba(240,240,240,0.10)';
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.62, s * 0.3, s * 0.07, -p.bank * 0.5, 0, Math.PI * 2); ctx.fill();
  }

  function gauge(W, H, x, y, r, label, valueText, frac, colour) {
    ctx.fillStyle = 'rgba(8,22,36,0.72)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.hudDim; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(3, r * 0.12);
    ctx.beginPath(); ctx.arc(x, y, r * 0.78, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * clamp(frac, 0, 1)); ctx.stroke();
    ctx.fillStyle = PALETTE.hud;
    ctx.textAlign = 'center';
    ctx.font = `700 ${r * 0.52}px system-ui, sans-serif`;
    ctx.fillText(valueText, x, y + r * 0.12);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `600 ${r * 0.3}px system-ui, sans-serif`;
    ctx.fillText(label, x, y + r * 0.52);
  }

  function drawHud(W, H, state, extras) {
    const p = state.plane;
    const altFt = Math.round(p.y * 3.281);
    const spdKt = Math.round(p.speed * 1.944);
    const hdg = ((Math.round(p.heading * 180 / Math.PI) % 360) + 360) % 360;
    const u = Math.max(15, W * 0.016);
    // Top instrument strip.
    ctx.fillStyle = 'rgba(8,22,36,0.55)';
    ctx.fillRect(0, 0, W, u * 3.1);
    ctx.fillStyle = PALETTE.hud;
    ctx.textAlign = 'left';
    ctx.font = `700 ${u * 1.05}px system-ui, sans-serif`;
    ctx.fillText(`ALT ${altFt} ft`, u, u * 1.5);
    ctx.fillText(`SPD ${spdKt} kt`, u * 9.5, u * 1.5);
    ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, u * 18, u * 1.5);
    ctx.fillStyle = p.fuel < 22 ? PALETTE.danger : PALETTE.hud;
    ctx.fillText(`FUEL ${Math.round(p.fuel)}%`, u * 26.5, u * 1.5);
    ctx.fillStyle = PALETTE.hud;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${state.score}`, W - u, u * 1.5);
    ctx.fillStyle = state.timeLeft < 25 ? PALETTE.danger : PALETTE.hudDim;
    ctx.font = `600 ${u * 0.85}px system-ui, sans-serif`;
    ctx.fillText(`${extras.missionName} · ${Math.max(0, Math.ceil(state.timeLeft))}s · ring ${state.rings.filter((r) => r.done).length}/${state.rings.length}`, W - u, u * 2.75);
    // Crosshair and flight-path marker.
    ctx.strokeStyle = 'rgba(234,246,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W / 2, H * 0.46, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2 - 26, H * 0.46); ctx.lineTo(W / 2 - 8, H * 0.46); ctx.moveTo(W / 2 + 8, H * 0.46); ctx.lineTo(W / 2 + 26, H * 0.46); ctx.stroke();
    // Direction arrow to the next ring.
    if (extras.nextRing) {
      const targetHeading = Math.atan2(extras.nextRing.x - p.x, extras.nextRing.z - p.z);
      const delta = headingDelta(p.heading, targetHeading);
      const dist = Math.round(Math.hypot(extras.nextRing.x - p.x, extras.nextRing.z - p.z, extras.nextRing.y - p.y));
      ctx.save();
      ctx.translate(W / 2, H * 0.16);
      ctx.rotate(clamp(delta, -1.2, 1.2));
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(10, 10); ctx.lineTo(0, 4); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = PALETTE.hud;
      ctx.textAlign = 'center';
      ctx.font = `600 ${u * 0.8}px system-ui, sans-serif`;
      ctx.fillText(`NEXT RING ${dist} m`, W / 2, H * 0.16 + 38);
    }
    // Gauges: horizon, fuel/damage/throttle bars.
    const gr = u * 2.6;
    gauge(W, H, gr + u, H - gr - u, gr, 'VS fpm', String(Math.round(p.verticalSpeed * 196.85 / 10) * 10), clamp((p.verticalSpeed + 12) / 24, 0, 1), PALETTE.hud);
    bar(W - u * 13, H - u * 3.4, u * 12, u * 0.85, 'FUEL', p.fuel / 100, p.fuel < 22 ? PALETTE.danger : PALETTE.good);
    bar(W - u * 13, H - u * 2.2, u * 12, u * 0.85, 'THROTTLE', p.throttle, PALETTE.gold);
    bar(W - u * 13, H - u * 1.0, u * 12, u * 0.85, 'DAMAGE', p.damage / 100, PALETTE.danger);
    if (p.speed < 34 && p.y > terrainHeight(p.x, p.z) + 12) {
      ctx.fillStyle = Math.floor(state.elapsed * 4) % 2 ? PALETTE.danger : PALETTE.hud;
      ctx.textAlign = 'center';
      ctx.font = `800 ${u * 1.3}px system-ui, sans-serif`;
      ctx.fillText('STALL — NOSE DOWN, POWER UP', W / 2, H * 0.3);
    }
    if (state.messageTime > 0 && state.message) {
      ctx.fillStyle = 'rgba(8,22,36,0.6)';
      const tw = ctx.measureText(state.message).width + 44;
      ctx.fillRect(W / 2 - tw / 2, H * 0.78, tw, u * 2);
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'center';
      ctx.font = `700 ${u * 0.95}px system-ui, sans-serif`;
      ctx.fillText(state.message, W / 2, H * 0.78 + u * 1.3);
    }
    ctx.fillStyle = PALETTE.hudDim;
    ctx.textAlign = 'left';
    ctx.font = `500 ${u * 0.72}px system-ui, sans-serif`;
    ctx.fillText('Arrows/WASD steer · Shift/Q throttle · mouse steers · P pause · M mute', u, H - u * 0.55);
    if (extras.muted) ctx.fillText('MUTED', W - u * 4.4, H - u * 0.55);
  }

  function bar(x, y, w, h, label, frac, colour) {
    ctx.fillStyle = 'rgba(8,22,36,0.66)';
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = PALETTE.hud;
    ctx.textAlign = 'left';
    ctx.font = `600 ${h * 0.92}px system-ui, sans-serif`;
    ctx.fillText(label, x + 5, y + h * 0.86);
  }

  function drawTitle(W, H, state, extras) {
    ctx.fillStyle = 'rgba(6,18,30,0.42)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 ${W * 0.062}px system-ui, sans-serif`;
    ctx.fillText('AURORA RUN', W / 2, H * 0.3);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 ${W * 0.02}px system-ui, sans-serif`;
    ctx.fillText('Dawn patrol over Solace Bay — rings, canyon, and one honest landing', W / 2, H * 0.37);
    ctx.font = `500 ${W * 0.016}px system-ui, sans-serif`;
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('Arrows / WASD steer · Shift and Q work the throttle · Fly the golden rings', W / 2, H * 0.44);
    ctx.fillText('Three sorties: Bay Rings · Canyon Thread · Dawn Approach and landing', W / 2, H * 0.485);
    ctx.fillStyle = PALETTE.good;
    ctx.font = `700 ${W * 0.02}px system-ui, sans-serif`;
    ctx.fillText('Press Enter or click to take off', W / 2, H * 0.56);
    if (extras.best > 0) {
      ctx.fillStyle = PALETTE.hud;
      ctx.font = `600 ${W * 0.015}px system-ui, sans-serif`;
      ctx.fillText(`Best patrol score ${extras.best}`, W / 2, H * 0.62);
    }
  }

  function drawBrief(W, H, state, extras) {
    drawPanel(W, H, extras.missionName, [extras.missionBrief, 'Enter when ready — the clock starts on takeoff']);
  }

  function drawPanel(W, H, title, lines) {
    ctx.fillStyle = 'rgba(6,18,30,0.55)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W * 0.72, 760);
    const ph = 120 + lines.length * 44;
    ctx.fillStyle = 'rgba(10,28,44,0.88)';
    ctx.fillRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph);
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 ${Math.max(24, W * 0.03)}px system-ui, sans-serif`;
    ctx.fillText(title, W / 2, H / 2 - ph / 2 + 58);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `500 ${Math.max(15, W * 0.015)}px system-ui, sans-serif`;
    lines.forEach((line, i) => {
      // Wrap long briefing lines simply at the panel width.
      const words = line.split(' ');
      let row = ''; let rowIndex = 0;
      const rows = [];
      for (const word of words) {
        if (ctx.measureText(`${row} ${word}`).width > pw - 56 && row) { rows.push(row); row = word; } else row = row ? `${row} ${word}` : word;
      }
      if (row) rows.push(row);
      rows.forEach((r) => { ctx.fillText(r, W / 2, H / 2 - ph / 2 + 102 + (i + rowIndex) * 36); rowIndex += 1; });
    });
  }

  return { draw, resize };
}
