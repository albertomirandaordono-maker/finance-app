// App sounds, made with the Web Audio API (no audio files): a short sound when changing tab and when tapping
// a button (several models to choose from in Settings),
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

  // Short sounds: a tone that glides from f0 to f1, and a burst of filtered noise.
  function blip(c, t, { type = "sine", f0, f1 = f0, dur, vol, at = 0.004 }) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    env(g, t, [[at, vol], [dur, 0.0001]]);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  let shortNoise = null;
  function hit(c, t, { fq, f1 = fq, q = 1, dur, vol, filter = "bandpass" }) {
    if (!shortNoise) shortNoise = noiseBuffer(c, 0.3);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = shortNoise; f.type = filter; f.Q.value = q;
    f.frequency.setValueAtTime(fq, t); if (f1 !== fq) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, [[0.003, vol], [dur, 0.0001]]);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  // Models to choose from in Settings: [name, function]. "none" = silence.
  const PRESETS = {
    tab: {
      suave: ["Clic suave", (c, t) => blip(c, t, { f0: 1500, f1: 900, dur: 0.06, vol: 0.3 })],
      burbuja: ["Burbuja", (c, t) => blip(c, t, { f0: 380, f1: 1150, dur: 0.09, vol: 0.35, at: 0.01 })],
      cristal: ["Cristal", (c, t) => { blip(c, t, { f0: 1760, dur: 0.35, vol: 0.14 }); blip(c, t, { f0: 2637, dur: 0.25, vol: 0.09 }); }],
      madera: ["Madera", (c, t) => { hit(c, t, { fq: 900, q: 5, dur: 0.05, vol: 0.6 }); blip(c, t, { f0: 420, f1: 380, dur: 0.05, vol: 0.25 }); }],
      deslizar: ["Deslizar", (c, t) => hit(c, t, { fq: 500, f1: 2600, q: 2, dur: 0.14, vol: 1.3 })],
      none: ["Sin sonido", () => {}],
    },
    button: {
      tic: ["Tic", (c, t) => { blip(c, t, { type: "triangle", f0: 2100, dur: 0.022, vol: 0.3, at: 0.001 }); }],
      pop: ["Pop", (c, t) => blip(c, t, { f0: 720, f1: 340, dur: 0.06, vol: 0.35, at: 0.003 })],
      tecla: ["Tecla", (c, t) => { hit(c, t, { fq: 3200, dur: 0.025, vol: 0.35, filter: "highpass" }); blip(c, t, { f0: 190, dur: 0.02, vol: 0.2, at: 0.001 }); }],
      gota: ["Gota", (c, t) => blip(c, t, { f0: 1300, f1: 480, dur: 0.1, vol: 0.28, at: 0.003 })],
      suave: ["Clic suave", (c, t) => blip(c, t, { f0: 1000, f1: 700, dur: 0.045, vol: 0.22 })],
      none: ["Sin sonido", () => {}],
    },
  };
  const choice = { tab: "burbuja", button: "tic" };
  const preset = (kind, name) => { const c = ac(); if (!c) return; (PRESETS[kind][name || choice[kind]] || PRESETS[kind][choice[kind]])[1](c, c.currentTime + 0.005); };
  const tab = () => preset("tab"), button = () => preset("button");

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
    presets: (kind) => Object.entries(PRESETS[kind]).map(([k, [name]]) => [k, name]),
    choose(kind, name) { if (PRESETS[kind][name]) choice[kind] = name; },
    chosen: (kind) => choice[kind],
    // Try a model without choosing it (Settings).
    preview(kind, name) { try { const c = ac(); if (!c) return; const go = () => preset(kind, name); c.state === "running" ? go() : c.resume().then(go).catch(() => {}); } catch { /* ignore */ } },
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
        const go = () => (custom[type] ? playBuffer(custom[type]) : ({ tab, button, expense, income })[type]?.());
        const c = ac(); if (!c) return;
        if (c.state === "running") go(); else c.resume().then(go).catch(() => {});
      } catch { /* sound is never essential */ }
    },
  };
})();
