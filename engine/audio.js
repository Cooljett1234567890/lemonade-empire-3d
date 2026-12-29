/* ============================================================================
 * 3D Empire Engine — Procedural Web Audio Synthesizer (engine/audio.js)
 * Zero audio files required: warm sunlit chord pad + crisp tactile foley SFX.
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = (root.LE = root.LE || {});

  var PREF_KEY = "lemonade_empire_3d_muted";
  var ctx = null;
  var masterGain = null;
  var musicGain = null;
  var sfxGain = null;
  var noiseBuf = null;
  var musicTimer = null;
  var musicStep = 0;
  var muted = false;
  var started = false;
  var moodFn = null;

  try {
    if (typeof root.localStorage !== "undefined") {
      muted = root.localStorage.getItem(PREF_KEY) === "1";
    }
  } catch (e) {
    muted = false;
  }

  // Sunny SoCal coastal major-7th groove: Fmaj7 -> G6 -> Em7 -> Am7
  var CHORDS = [
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
    [164.81, 196.0, 246.94, 293.66],
    [220.0, 261.63, 329.63, 392.0]
  ];

  var PLUCKS = [
    [523.25, 659.25, 783.99],
    [587.33, 659.25, 783.99],
    [493.88, 587.33, 659.25],
    [523.25, 659.25, 880.0]
  ];

  function init() {
    if (ctx) return;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.85;
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.2;
      musicGain.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.55;
      sfxGain.connect(masterGain);

      // Shared 1-second white noise buffer for pour/fizz/thud foley
      var len = Math.floor(ctx.sampleRate * 1.0);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch (e) {
      ctx = null;
    }
  }

  function playChord() {
    if (!ctx || !musicGain || muted || ctx.state === "suspended") return;
    var idx = musicStep % CHORDS.length;
    var chord = CHORDS[idx];
    var plucks = PLUCKS[idx];
    musicStep++;

    var mood = moodFn ? moodFn() : { dusk: false, rush: false };
    var cutoff = mood.rush ? 1280 : mood.dusk ? 760 : 1020;
    var now = ctx.currentTime;

    for (var i = 0; i < chord.length; i++) {
      var osc = ctx.createOscillator();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.value = chord[i];

      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.048 / (i + 1), now + 1.1);
      g.gain.linearRampToValueAtTime(0.0001, now + 6.2);

      var fl = ctx.createBiquadFilter();
      fl.type = "lowpass";
      fl.frequency.value = cutoff;

      osc.connect(fl);
      fl.connect(g);
      g.connect(musicGain);
      osc.start(now);
      osc.stop(now + 6.4);
    }

    // Light sunny marimba pluck accent
    var pFreq = plucks[musicStep % plucks.length];
    var po = ctx.createOscillator();
    po.type = "sine";
    po.frequency.value = pFreq;
    var pg = ctx.createGain();
    var t0 = now + 1.6;
    pg.gain.setValueAtTime(0.0001, t0);
    pg.gain.linearRampToValueAtTime(0.025, t0 + 0.03);
    pg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
    po.connect(pg);
    pg.connect(musicGain);
    po.start(t0);
    po.stop(t0 + 1.0);
  }

  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!ctx || !sfxGain || muted || ctx.state === "suspended") return;
    var now = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol || 0.25, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function noise(dur, filterFreq, q, vol, delay) {
    if (!ctx || !sfxGain || !noiseBuf || muted || ctx.state === "suspended") return;
    var now = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var fl = ctx.createBiquadFilter();
    fl.type = "bandpass";
    fl.frequency.value = filterFreq || 1400;
    fl.Q.value = q || 1.2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol || 0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(sfxGain);
    src.start(now);
    src.stop(now + dur + 0.03);
  }

  function play(name, opts) {
    if (!ctx || muted || ctx.state === "suspended") return;
    var o = opts || {};
    var combo = Math.min(12, o.combo || 0);
    var pitchMult = Math.pow(1.05946, combo);

    switch (name) {
      case "cash":
        tone(880 * pitchMult, 0.11, "triangle", 0.22, 0);
        tone(1318.5 * pitchMult, 0.22, "sine", 0.26, 0.06);
        break;
      case "tip":
        tone(659.25 * pitchMult, 0.1, "sine", 0.18, 0);
        tone(880 * pitchMult, 0.12, "sine", 0.2, 0.05);
        tone(1174.66 * pitchMult, 0.22, "triangle", 0.22, 0.1);
        break;
      case "pour":
        noise(0.24, 1900, 1.8, 0.16, 0);
        tone(320, 0.2, "sine", 0.12, 0, 560);
        break;
      case "ice":
        tone(2200, 0.07, "sine", 0.16, 0);
        tone(2780, 0.06, "sine", 0.12, 0.045);
        break;
      case "squeeze":
        noise(0.14, 900, 1.4, 0.18, 0);
        tone(240, 0.13, "triangle", 0.18, 0, 130);
        break;
      case "doorbell":
        tone(783.99, 0.24, "sine", 0.24, 0);
        tone(659.25, 0.38, "sine", 0.24, 0.18);
        break;
      case "pickup":
        tone(260, 0.09, "triangle", 0.2, 0, 390);
        break;
      case "drop":
        noise(0.1, 450, 0.8, 0.22, 0);
        tone(180, 0.11, "triangle", 0.2, 0, 110);
        break;
      case "bolt":
        tone(520, 0.06, "square", 0.12, 0, 740);
        tone(960, 0.09, "triangle", 0.16, 0.04);
        break;
      case "wasp":
        tone(165, 0.16, "sawtooth", 0.14, 0, 230);
        tone(210, 0.12, "sawtooth", 0.1, 0.12, 150);
        break;
      case "swat":
        noise(0.12, 1200, 0.9, 0.24, 0);
        tone(420, 0.09, "triangle", 0.2, 0, 680);
        break;
      case "rush":
        tone(440, 0.12, "triangle", 0.2, 0);
        tone(554.37, 0.12, "triangle", 0.2, 0.09);
        tone(659.25, 0.14, "triangle", 0.22, 0.18);
        tone(880, 0.3, "triangle", 0.25, 0.27);
        break;
      case "fanfare":
        tone(523.25, 0.14, "triangle", 0.24, 0);
        tone(659.25, 0.14, "triangle", 0.24, 0.1);
        tone(783.99, 0.16, "triangle", 0.26, 0.2);
        tone(1046.5, 0.48, "sine", 0.3, 0.3);
        break;
      case "error":
        tone(210, 0.12, "sawtooth", 0.14, 0, 155);
        break;
      default:
        tone(600, 0.05, "sine", 0.12, 0);
        break;
    }
  }

  function resume() {
    init();
    if (!ctx) return;
    var startLoop = function () {
      if (!started) {
        started = true;
        playChord();
        musicTimer = root.setInterval(playChord, 5600);
      }
    };
    if (ctx.state === "suspended") {
      try {
        var p = ctx.resume();
        if (p && typeof p.then === "function") {
          p.then(startLoop).catch(function () {});
          return;
        }
      } catch (e) {}
    }
    startLoop();
  }

  function setMuted(m) {
    muted = !!m;
    try {
      if (typeof root.localStorage !== "undefined") {
        root.localStorage.setItem(PREF_KEY, muted ? "1" : "0");
      }
    } catch (e) {}
    if (!muted) resume();
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.06);
    }
    return muted;
  }

  LE.Audio = {
    resume: resume,
    play: play,
    setMuted: setMuted,
    toggleMuted: function () {
      return setMuted(!muted);
    },
    isMuted: function () {
      return muted;
    },
    setMoodProvider: function (fn) {
      moodFn = fn;
    }
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = LE.Audio;
  }
})(typeof window !== "undefined" ? window : globalThis);
