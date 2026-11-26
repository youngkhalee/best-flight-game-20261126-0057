// Aurora Run — keyboard, mouse and touch input.
// Produces one controls object the simulation consumes, plus a queue of
// one-shot actions (start, pause, mute) the screen flow consumes.

export function createInput(target) {
  const keys = new Set();
  const actions = [];
  const pointer = { active: false, x: 0, y: 0 };
  const touch = { roll: 0, pitch: 0, throttle: 0 };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) {
      keys.add(event.code);
      if (event.code === 'Enter' || event.code === 'Space') actions.push('start');
      if (event.code === 'KeyP' || event.code === 'Escape') actions.push('pause');
      if (event.code === 'KeyM') actions.push('mute');
      if (event.code === 'KeyR') actions.push('restart');
    }
  }
  function onKeyUp(event) { keys.delete(event.code); }
  function onPointerMove(event) {
    pointer.x = (event.clientX / Math.max(1, target.innerWidth)) * 2 - 1;
    pointer.y = (event.clientY / Math.max(1, target.innerHeight)) * 2 - 1;
    pointer.active = true;
  }
  function onPointerDown() { actions.push('start'); }
  function onTouchStart(event) {
    const t = event.touches[0];
    if (!t) return;
    const w = target.innerWidth;
    touch.roll = t.clientX < w / 2 ? -0.8 : 0.8;
    touch.pitch = t.clientY < target.innerHeight / 2 ? 0.5 : -0.5;
    actions.push('start');
  }
  function onTouchEnd() { touch.roll = 0; touch.pitch = 0; }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('pointermove', onPointerMove);
  target.addEventListener('pointerdown', onPointerDown);
  target.addEventListener('touchstart', onTouchStart, { passive: true });
  target.addEventListener('touchend', onTouchEnd, { passive: true });

  /** Continuous controls for this frame: pitch/roll/throttle each in -1..1. */
  function readControls() {
    let pitch = 0;
    let roll = 0;
    let throttle = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE')) throttle += 1;
    if (keys.has('ControlLeft') || keys.has('KeyQ')) throttle -= 1;
    if (pointer.active && keys.size === 0) {
      roll += pointer.x * 0.55;
      pitch += -pointer.y * 0.4;
    }
    roll += touch.roll;
    pitch += touch.pitch;
    throttle += touch.throttle;
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      throttle: Math.max(-1, Math.min(1, throttle)),
    };
  }

  function takeActions() {
    const taken = actions.slice();
    actions.length = 0;
    return taken;
  }

  return { readControls, takeActions };
}
