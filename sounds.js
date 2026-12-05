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
  // A soft "felt more than heard" tap: a low tone or a puff of noise, through a gentle low-pass so it never clicks.
  function soft(c, t, { f0, f1 = f0, dur, vol, at = 0.006, cut = 1200 }) {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.9);
    f.type = "lowpass"; f.frequency.value = cut; f.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function puff(c, t, { fq, f1 = fq, dur, vol }) {
    if (!shortNoise) shortNoise = noiseBuffer(c, 0.3);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = shortNoise; f.type = "lowpass"; f.Q.value = 0.6;
    f.frequency.setValueAtTime(fq, t); if (f1 !== fq) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  // Models to choose from in Settings: [name, function]. "none" = silence.
  const PRESETS = {
    tab: {
      // A very quiet, rounded bubble: short rise, soft edges.
      burbuja: ["Burbuja", (c, t) => soft(c, t, { f0: 420, f1: 820, dur: 0.075, vol: 0.13, at: 0.012, cut: 1800 })],
      none: ["Sin sonido", () => {}],
    },
    button: {
      // Like a fingertip on someone's shoulder: low, short, muffled.
      toque: ["Toque", (c, t) => soft(c, t, { f0: 230, f1: 150, dur: 0.05, vol: 0.22, at: 0.004, cut: 700 })],
      yema: ["Yema", (c, t) => { puff(c, t, { fq: 450, dur: 0.035, vol: 0.32 }); soft(c, t, { f0: 160, dur: 0.035, vol: 0.12, cut: 500 }); }],
      roce: ["Roce", (c, t) => puff(c, t, { fq: 1100, f1: 300, dur: 0.06, vol: 0.4 })],
      pulso: ["Pulso", (c, t) => soft(c, t, { f0: 140, f1: 120, dur: 0.07, vol: 0.28, at: 0.01, cut: 400 })],
      doble: ["Doble toque", (c, t) => { soft(c, t, { f0: 240, f1: 170, dur: 0.04, vol: 0.16, at: 0.003, cut: 700 }); soft(c, t + 0.085, { f0: 220, f1: 160, dur: 0.04, vol: 0.12, at: 0.003, cut: 700 }); }],
      none: ["Sin sonido", () => {}],
    },
  };
  const choice = { tab: "burbuja", button: "toque" };
  const preset = (kind, name) => { const c = ac(); if (!c) return; (PRESETS[kind][name || choice[kind]] || PRESETS[kind][choice[kind]])[1](c, c.currentTime + 0.005); };
  PRESETS.income = { gol: ["Gol en el estadio", () => goal()], organo: ["Órgano de pabellón", () => organ()] };
  choice.income = "gol";
  const tab = () => preset("tab"), button = () => preset("button"), income = () => preset("income");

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
  // Arena organ: an original rising fanfare (fast pickup notes, a jump, a held major chord), on a drawbar-organ
  // sound (fundamental + octave + fifth + two octaves) with a little rotating-speaker wobble and a room echo.
  function organ() {
    const c = ac(); if (!c) return; const t0 = c.currentTime + 0.03;
    const out = c.createGain(); out.gain.value = 0.55;
    const delay = c.createDelay(), fb = c.createGain(), wet = c.createGain();
    delay.delayTime.value = 0.11; fb.gain.value = 0.28; wet.gain.value = 0.25;
    out.connect(master); out.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(master);
    const wob = c.createOscillator(), wg = c.createGain(); wob.frequency.value = 6.5; wg.gain.value = 3; wob.connect(wg); wob.start(t0); wob.stop(t0 + 2.6);
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const note = (n, at, dur, vol = 0.16) => {
      const t = t0 + at, g = c.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.setValueAtTime(vol, t + dur - 0.03); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.04);
      [[1, 1], [2, 0.55], [3, 0.35], [4, 0.25]].forEach(([h, a]) => {
        const o = c.createOscillator(), og = c.createGain(); o.type = "sine"; o.frequency.value = midi(n) * h; og.gain.value = a;
        wg.connect(o.detune); o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.06);
      });
      g.connect(out);
    };
    // F major: three quick pickups, step up, a jump to the top and a held chord.
    const s = 0.105;
    [[65, 0], [65, 1], [65, 2], [69, 3], [72, 4.2], [70, 5.4]].forEach(([n, i]) => note(n, i * s, s * 0.85));
    [[77, 6.6, 9], [72, 6.6, 9, 0.1], [69, 6.6, 9, 0.09], [65, 6.6, 9, 0.09]].forEach(([n, i, len, v]) => note(n, i * s, s * len, v));
  }

  // Housing: necessary spending, so no drama. Two warm, soft notes falling a third and settling, like a calm "okay".
  function housing() {
    const c = ac(); if (!c) return; const t0 = c.currentTime + 0.02;
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    [[72, 0, 0.22, 0.2], [69, 0.2, 0.5, 0.18]].forEach(([n, at, dur, vol]) => {
      const t = t0 + at, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = "triangle"; o.frequency.value = midi(n); o2.type = "sine"; o2.frequency.value = midi(n) * 2; const g2 = c.createGain(); g2.gain.value = 0.15;
      f.type = "lowpass"; f.frequency.value = 1400; f.Q.value = 0.4;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.025); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(g2).connect(f); f.connect(g).connect(master);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    });
  }

  function goal() {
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
  // Mono samples → short WAV clip: silence trimmed at both ends, at most `max` s, 32 kHz 16-bit.
  function toClip(mono, rate, max) {
      const n = mono.length;
      let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mono[i]));
      if (!(peak > 0.001)) throw new Error("El archivo no tiene sonido");
      const thr = peak * 0.04, pad = Math.round(rate * 0.04);
      let a = 0, b = n - 1; while (a < n && Math.abs(mono[a]) < thr) a++; while (b > a && Math.abs(mono[b]) < thr) b--;
      a = Math.max(0, a - pad); b = Math.min(n, b + pad, a + Math.round(rate * max));
      const outRate = 32000, len = Math.max(1, Math.round(((b - a) / rate) * outRate));
      // Resample with linear interpolation, with a short fade in/out so it never clicks.
      const out = new Int16Array(len), fade = Math.round(outRate * 0.01);
      for (let i = 0; i < len; i++) {
        const x = a + (i * rate) / outRate, j = Math.floor(x), f = x - j, v = (mono[j] || 0) * (1 - f) + (mono[j + 1] || 0) * f;
        const g = Math.min(1, i / fade, (len - 1 - i) / fade);
        out[i] = Math.max(-32767, Math.min(32767, Math.round(v * g * 32767)));
      }
      const head = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((c, k) => head.setUint8(o + k, c.charCodeAt(0)));
      w(0, "RIFF"); head.setUint32(4, 36 + len * 2, true); w(8, "WAVE"); w(12, "fmt "); head.setUint32(16, 16, true);
      head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, outRate, true); head.setUint32(28, outRate * 2, true);
      head.setUint16(32, 2, true); head.setUint16(34, 16, true); w(36, "data"); head.setUint32(40, len * 2, true);
      return { blob: new Blob([head, out], { type: "audio/wav" }), seconds: len / outRate, cut: (b - a) / rate < n / rate - 0.3 };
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
    // An audio or video file → a short mono WAV: silence trimmed at both ends, at most `max` seconds.
    // Only this clip is kept (a video can be large; its sound is all we need).
    // If the browser cannot decode it directly (Safari with some iPhone videos), the error has code "DECODE":
    // then prepareByPlaying() can get the sound by playing the file.
    async prepare(file, max = 6) {
      let buf;
      try { buf = await decode(file); } catch { const e = new Error("decode"); e.code = "DECODE"; throw e; }
      const ch = buf.numberOfChannels, n = buf.length, rate = buf.sampleRate;
      const mono = new Float32Array(n);
      for (let k = 0; k < ch; k++) { const d = buf.getChannelData(k); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
      return toClip(mono, rate, max);
    },
    // Plays the video (or audio) in a hidden element, routed to a silent output, and records what it hears.
    // Stops at the end, or `max` s after the first sound, or after 30 s. Must start from a tap (iOS).
    async prepareByPlaying(file, onProgress, max = 6) {
      const c = ac(); if (!c) { const e = new Error("decode"); e.code = "DECODE"; throw e; }
      if (c.state !== "running") await c.resume();
      const url = URL.createObjectURL(file), v = document.createElement("video");
      v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.src = url;
      v.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
      document.body.appendChild(v);
      const src = c.createMediaElementSource(v), proc = c.createScriptProcessor(4096, 2, 1), mute = c.createGain();
      mute.gain.value = 0;
      const rate = c.sampleRate, chunks = []; let total = 0, first = -1, timer = null;
      try {
        await new Promise((res, rej) => {
          let done = false; const finish = () => { if (!done) { done = true; res(); } };
          timer = setTimeout(finish, 30000);
          proc.onaudioprocess = (e) => {
            if (done || v.paused) return;
            const ib = e.inputBuffer, ch = ib.numberOfChannels, n = ib.length, m = new Float32Array(n);
            for (let k = 0; k < ch; k++) { const d = ib.getChannelData(k); for (let i = 0; i < n; i++) m[i] += d[i] / ch; }
            if (first < 0) for (let i = 0; i < n; i++) if (Math.abs(m[i]) > 0.01) { first = total + i; break; }
            chunks.push(m); total += n;
            onProgress?.(total / rate);
            if (first >= 0 && total - first > rate * (max + 0.5)) finish();
          };
          v.onended = finish;
          v.onerror = () => rej(new Error("No se pudo abrir el vídeo"));
          src.connect(proc); proc.connect(mute); mute.connect(c.destination);
          v.play().catch(() => rej(new Error("No se pudo reproducir el vídeo")));
        });
      } finally {
        clearTimeout(timer); proc.onaudioprocess = null; v.pause();
        try { src.disconnect(); proc.disconnect(); mute.disconnect(); } catch { /* ignore */ }
        v.removeAttribute("src"); v.load(); v.remove(); URL.revokeObjectURL(url);
      }
      const mono = new Float32Array(total); let o = 0;
      for (const m of chunks) { mono.set(m, o); o += m.length; }
      if (!total) throw new Error("El archivo no tiene sonido");
      return toClip(mono, rate, max);
    },

    hasCustom: (type) => !!custom[type],
    play(type, force) {
      if (!enabled && !force) return;
      if (type === "salary" && !custom.salary) type = "income"; // no own payroll sound: the usual income one
      try {
        const go = () => (custom[type] ? playBuffer(custom[type]) : ({ tab, button, expense, income, housing })[type]?.());
        const c = ac(); if (!c) return;
        if (c.state === "running") go(); else c.resume().then(go).catch(() => {});
      } catch { /* sound is never essential */ }
    },
  };
})();
