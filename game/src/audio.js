// Aurora Run — synthesised sound, no audio files.
// A low engine hum whose pitch follows throttle, a bright chime for a ring,
// a soft thud for a scrape, a noise burst for a crash and a warm pad on the
// title screen. Everything is made with oscillators at play time.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return context;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
    engineOsc = context.createOscillator();
    engineGain = context.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    engineGain.gain.value = 0;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineOsc.connect(filter).connect(engineGain).connect(context.destination);
    engineOsc.start();
    return context;
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    if (muted || !ensureContext()) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + seconds);
  }

  return {
    unlock() { ensureContext(); },
    setEngine(throttle, speed) {
      if (!context || !engineOsc || !engineGain) return;
      const target = muted ? 0 : 0.018 + throttle * 0.035;
      engineGain.gain.setTargetAtTime(target, context.currentTime, 0.12);
      engineOsc.frequency.setTargetAtTime(48 + throttle * 56 + speed * 0.22, context.currentTime, 0.12);
    },
    ring() { tone(880, 0.28, 'sine', 0.16, 1320); tone(1318, 0.4, 'sine', 0.1, 1760); },
    scrape() { tone(120, 0.22, 'square', 0.12, 60); },
    crash() { tone(220, 0.7, 'sawtooth', 0.2, 38); tone(90, 0.9, 'square', 0.14, 30); },
    landed() { tone(523, 0.3, 'sine', 0.12); setTimeout(() => tone(784, 0.45, 'sine', 0.12), 130); },
    uiMove() { tone(660, 0.08, 'sine', 0.06); },
    toggleMute() {
      muted = !muted;
      if (engineGain && context) engineGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      return muted;
    },
    isMuted() { return muted; },
  };
}
