// App sounds, made with the Web Audio API (no audio files): a short tick when changing tab,
// a comic "wah-wah-waaah" letdown for a new expense and a stadium goal roar for a new income.
// The expense and income sounds can be replaced by an audio file of your own (kept on this device, in "meta").
// iPhone: sounds follow the silent switch; the audio engine starts on the first tap.
window.Sound = (() => {
  let ctx = null, master = null, enabled = true;
  const custom = {}; // type -> AudioBuffer
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      ctx = new C(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") { try { ctx.resume().catch(() => {}); } catch { /* not resumable yet */ } }
    return ctx;
  }
  // iOS only lets audio start inside a real tap (touchend/click, not touchstart), and the first sound must be
  // played right then: a silent one unlocks the audio engine for later sounds (e.g. after saving to the database).
  let unlocked = false;
  function unlock() {
    if (!enabled) return; const c = ac(); if (!c) return;
    if (!unlocked || c.state !== "running") {
      try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); unlocked = true; } catch { /* try on the next tap */ }
    }
  }
  ["touchend", "click", "keydown", "pointerdown"].forEach((ev) => addEventListener(ev, unlock, { capture: true, passive: true }));
  // iPhone (Safari 17+): "playback" also sounds with the silent switch on (and pauses other audio while it plays);
  // "auto" follows the switch.
  function setIgnoreSilent(v) { try { if (navigator.audioSession) navigator.audioSession.type = v ? "playback" : "auto"; } catch { /* not supported */ } }

  function noiseBuffer(c, secs) {
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * secs), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  const env = (g, t, pts) => { g.gain.setValueAtTime(0.0001, t); pts.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t + dt)); };

  function tab() {
    const c = ac(); if (!c) return; const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.05);
    env(g, t, [[0.004, 0.12], [0.06, 0.0001]]);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.08);
  }

  // Three falling "wah"s and a long sagging one, through a mouth-like filter that opens and closes.
  function expense() {
    const c = ac(); if (!c) return; const t0 = c.currentTime + 0.02;
    const notes = [[0, 0.32, 311, 294], [0.36, 0.32, 294, 277], [0.72, 0.32, 277, 262], [1.08, 1.1, 262, 220]];
    for (const [at, dur, f1, f2] of notes) {
      const t = t0 + at, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = "sawtooth"; o2.type = "square"; o2.detune.value = 8;
      o.frequency.setValueAtTime(f1, t); o.frequency.linearRampToValueAtTime(f2, t + dur);
      o2.frequency.setValueAtTime(f1 / 2, t); o2.frequency.linearRampToValueAtTime(f2 / 2, t + dur);
      if (dur > 0.5) { // sad vibrato on the last one
        const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(9, t + dur);
        l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
      }
      f.type = "lowpass"; f.Q.value = 7;
      f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(1600, t + 0.1); f.frequency.linearRampToValueAtTime(500, t + dur);
      env(g, t, [[0.03, 0.22], [dur * 0.8, 0.16], [dur, 0.0001]]);
      o.connect(f); o2.connect(f); f.connect(g).connect(master);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }
  }

  // A crowd that erupts, holds and fades, a couple of air horns and some whistles.
  function income() {
    const c = ac(); if (!c) return; const t = c.currentTime + 0.02, len = 3.2;
    const nb = noiseBuffer(c, len + 0.2);
    // Crowd: bands of noise with a slow "chanting" wobble.
    [[450, 0.9, 0.5], [900, 1.1, 0.55], [1800, 1.4, 0.35], [3200, 2, 0.15]].forEach(([fq, q, vol], i) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), w = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      s.buffer = nb; s.playbackRate.value = 0.9 + i * 0.07;
      f.type = "bandpass"; f.frequency.value = fq; f.Q.value = q;
      env(g, t, [[0.35, vol], [1.6, vol * 0.85], [len, 0.0001]]);
      l.frequency.value = 2.2 + i * 0.6; lg.gain.value = 0.25; w.gain.value = 0.8; l.connect(lg).connect(w.gain);
      s.connect(f).connect(w).connect(g).connect(master);
      s.start(t); s.stop(t + len); l.start(t); l.stop(t + len);
    });
    // Air horns.
    [[0.15, 0.55], [0.85, 0.9]].forEach(([at, dur]) => {
      const g = c.createGain(), f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2400;
      env(g, t + at, [[0.03, 0.09], [dur - 0.08, 0.08], [dur, 0.0001]]);
      [233, 294, 349].forEach((fq) => { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = fq; o.connect(f); o.start(t + at); o.stop(t + at + dur + 0.05); });
      f.connect(g).connect(master);
    });
    // Whistles from the stands.
    [0.5, 1.3, 1.9].forEach((at, i) => {
      const o = c.createOscillator(), g = c.createGain(), tt = t + at;
      o.type = "sine"; o.frequency.setValueAtTime(2200 + i * 300, tt); o.frequency.linearRampToValueAtTime(2900 + i * 200, tt + 0.18); o.frequency.linearRampToValueAtTime(2400, tt + 0.4);
      env(g, tt, [[0.03, 0.05], [0.35, 0.04], [0.45, 0.0001]]);
      o.connect(g).connect(master); o.start(tt); o.stop(tt + 0.5);
    });
  }

  function playBuffer(buf) {
    const c = ac(); if (!c) return; const s = c.createBufferSource(); s.buffer = buf; s.connect(master); s.start();
  }
  async function decode(blob) {
    const c = ac(); if (!c) throw new Error("Este navegador no puede reproducir sonido");
    const data = await blob.arrayBuffer();
    return await new Promise((res, rej) => c.decodeAudioData(data, res, rej));
  }

  return {
    setEnabled(v) { enabled = !!v; },
    setIgnoreSilent,
    canIgnoreSilent: () => !!navigator.audioSession,
    get enabled() { return enabled; },
    // Load the user's own sounds (Blobs) at start; bad files are ignored.
    async loadCustom(map) { for (const [k, blob] of Object.entries(map)) { try { custom[k] = blob ? await decode(blob) : null; } catch { custom[k] = null; } } },
    async setCustom(type, blob) { custom[type] = blob ? await decode(blob) : null; },
    hasCustom: (type) => !!custom[type],
    play(type, force) {
      if (!enabled && !force) return;
      try {
        const go = () => (custom[type] ? playBuffer(custom[type]) : ({ tab, expense, income })[type]?.());
        const c = ac(); if (!c) return;
        if (c.state === "running") go(); else c.resume().then(go).catch(() => {});
      } catch { /* sound is never essential */ }
    },
  };
})();
