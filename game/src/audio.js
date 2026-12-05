// Starlight Survey — WebAudio bleeps only, no sound files. A tiny synth:
// a short blip for thrust ticks, a two-note chirp for a scan, a rising
// arpeggio when a discovery lands, a low alarm when fuel runs out, and a
// warm chord for mission complete. Created lazily on first user gesture so
// browsers allow it; M toggles mute.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    blip() { tone(660, 0.07, 'sine', 0.05); },
    scan() { tone(880, 0.12, 'sine', 0.09); tone(1320, 0.14, 'sine', 0.07, 0.09); },
    discovery() { tone(523, 0.14, 'triangle', 0.11); tone(659, 0.14, 'triangle', 0.11, 0.11); tone(784, 0.22, 'triangle', 0.12, 0.22); },
    rich() { tone(784, 0.14, 'triangle', 0.11); tone(988, 0.14, 'triangle', 0.11, 0.11); tone(1175, 0.3, 'triangle', 0.12, 0.22); },
    alarm() { tone(220, 0.35, 'sawtooth', 0.08); tone(165, 0.4, 'sawtooth', 0.08, 0.25); },
    rescued() { tone(392, 0.18, 'sine', 0.09); tone(523, 0.24, 'sine', 0.09, 0.14); },
    complete() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, i * 0.13)); },
    refuel() { tone(440, 0.08, 'sine', 0.04); },
  };
}
