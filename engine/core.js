/* ============================================================================
 * 3D Empire Engine — Core Primitives (engine/core.js)
 * Reusable across Era packs (Lemonade Era-1, Era-2+, 3D 100K, etc.)
 * Classic script + CommonJS dual export (zero-build file:// + Node CI).
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = (root.LE = root.LE || {});

  /* ---- Math & Formatting Helpers ---- */
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function damp(a, b, lambda, dt) {
    return lerp(a, b, 1 - Math.exp(-lambda * Math.max(0, dt)));
  }

  function dist2D(ax, az, bx, bz) {
    var dx = bx - ax;
    var dz = bz - az;
    return Math.sqrt(dx * dx + dz * dz);
  }

  function formatMoney(n) {
    var val = Number(n) || 0;
    var neg = val < 0 ? "-" : "";
    var abs = Math.abs(val);
    if (abs >= 1000000) return neg + "$" + (abs / 1000000).toFixed(2) + "M";
    if (abs >= 10000) return neg + "$" + Math.round(abs).toLocaleString("en-US");
    if (abs >= 100) return neg + "$" + abs.toFixed(0);
    return neg + "$" + abs.toFixed(2);
  }

  function formatClock(dayFrac) {
    // Map [0, 1) across 07:00 -> 21:00 (14-hour sunny SoCal business day)
    var f = clamp(dayFrac, 0, 0.9999);
    var totalMinutes = Math.floor(7 * 60 + f * 14 * 60);
    var h24 = Math.floor(totalMinutes / 60) % 24;
    var m = totalMinutes % 60;
    var ampm = h24 >= 12 ? "PM" : "AM";
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + ampm;
  }

  /* ---- Deterministic Seeded PRNG (Mulberry32) ---- */
  function createRNG(seed) {
    var s = (seed >>> 0) || 1337;
    function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      range: function (lo, hi) {
        return lo + next() * (hi - lo);
      },
      int: function (lo, hi) {
        return Math.floor(lo + next() * (hi - lo + 1));
      },
      chance: function (p) {
        return next() < p;
      },
      pick: function (arr) {
        if (!arr || arr.length === 0) return undefined;
        return arr[Math.floor(next() * arr.length)];
      },
      getSeed: function () {
        return s;
      }
    };
  }

  /* ---- Event Bus ---- */
  function createEventBus() {
    var listeners = Object.create(null);
    return {
      on: function (event, fn) {
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(fn);
        return function off() {
          var list = listeners[event];
          if (!list) return;
          var idx = list.indexOf(fn);
          if (idx >= 0) list.splice(idx, 1);
        };
      },
      emit: function (event, payload) {
        var list = listeners[event];
        if (!list || list.length === 0) return;
        var snap = list.slice();
        for (var i = 0; i < snap.length; i++) {
          snap[i](payload);
        }
      },
      clear: function () {
        listeners = Object.create(null);
      }
    };
  }

  /* ---- Modular Pack Registry (Era-1, Era-2+, 3D 100K) ---- */
  var packs = Object.create(null);

  function validatePack(pack) {
    var errors = [];
    if (!pack || typeof pack !== "object") return ["Pack must be an object"];
    if (!pack.id || typeof pack.id !== "string") errors.push("Missing pack.id");
    if (!pack.title || typeof pack.title !== "string") errors.push("Missing pack.title");
    if (typeof pack.era !== "number") errors.push("Missing numeric pack.era");
    if (!pack.config || typeof pack.config !== "object") errors.push("Missing pack.config");
    if (!pack.stations || typeof pack.stations !== "object") errors.push("Missing pack.stations");
    if (!pack.upgrades || typeof pack.upgrades !== "object") errors.push("Missing pack.upgrades");
    if (!Array.isArray(pack.upgradeOrder) || pack.upgradeOrder.length === 0) {
      errors.push("Missing pack.upgradeOrder");
    }
    if (!Array.isArray(pack.twists) || pack.twists.length === 0) errors.push("Missing pack.twists");
    if (!Array.isArray(pack.crew)) errors.push("Missing pack.crew");
    if (!pack.customers || typeof pack.customers !== "object" || Object.keys(pack.customers).length === 0) {
      errors.push("Missing pack.customers");
    }
    if (!Array.isArray(pack.prestigeRanks) || pack.prestigeRanks.length === 0) {
      errors.push("Missing pack.prestigeRanks");
    }
    if (!pack.winCondition || typeof pack.winCondition !== "object") {
      errors.push("Missing pack.winCondition");
    }
    return errors;
  }

  function registerPack(pack) {
    var errs = validatePack(pack);
    if (errs.length > 0) {
      throw new Error("Invalid game pack: " + errs.join("; "));
    }
    packs[pack.id] = pack;
    return pack;
  }

  function getPack(id) {
    return packs[id] || null;
  }

  function listPacks() {
    return Object.keys(packs).map(function (k) {
      return packs[k];
    });
  }

  /* ---- Fixed-Timestep Simulation Loop ---- */
  function createLoop(opts) {
    var fixedDt = (opts && opts.fixedDt) || 1 / 60;
    var maxFrameDt = (opts && opts.maxFrameDt) || 0.1;
    var onStep = (opts && opts.onStep) || function () {};
    var onRender = (opts && opts.onRender) || function () {};

    var running = false;
    var paused = false;
    var speed = 1;
    var acc = 0;
    var lastTime = 0;
    var rafId = 0;

    function tick(nowMs) {
      if (!running) return;
      rafId = root.requestAnimationFrame(tick);

      if (lastTime === 0) {
        lastTime = nowMs;
        onRender(0, 0);
        return;
      }

      var rawDt = Math.min(maxFrameDt, Math.max(0, (nowMs - lastTime) / 1000));
      lastTime = nowMs;

      if (!paused) {
        acc += rawDt * speed;
        var steps = 0;
        var maxSteps = Math.max(8, Math.ceil(speed * 8));
        while (acc >= fixedDt && steps < maxSteps) {
          onStep(fixedDt);
          acc -= fixedDt;
          steps++;
        }
        if (steps >= maxSteps) acc = 0;
      }

      onRender(acc / fixedDt, rawDt);
    }

    return {
      start: function () {
        if (running) return;
        running = true;
        lastTime = 0;
        rafId = root.requestAnimationFrame(tick);
      },
      stop: function () {
        running = false;
        if (rafId && root.cancelAnimationFrame) {
          root.cancelAnimationFrame(rafId);
        }
        rafId = 0;
      },
      setPaused: function (p) {
        paused = !!p;
      },
      isPaused: function () {
        return paused;
      },
      setSpeed: function (s) {
        speed = clamp(Number(s) || 1, 0.5, 4);
      },
      getSpeed: function () {
        return speed;
      }
    };
  }

  /* ---- Safe Persistence (Respects #seed= deterministic runs) ---- */
  function parseUrlSeed() {
    try {
      if (typeof root.location === "undefined") return null;
      var hash = root.location.hash || "";
      var m = hash.match(/seed=(\d+)/i);
      if (m) return parseInt(m[1], 10);
      var search = root.location.search || "";
      var m2 = search.match(/seed=(\d+)/i);
      if (m2) return parseInt(m2[1], 10);
    } catch (e) {}
    return null;
  }

  function createStorage(key, disabled) {
    return {
      save: function (obj) {
        if (disabled) return false;
        try {
          if (typeof root.localStorage === "undefined") return false;
          root.localStorage.setItem(key, JSON.stringify(obj));
          return true;
        } catch (e) {
          return false;
        }
      },
      load: function () {
        if (disabled) return null;
        try {
          if (typeof root.localStorage === "undefined") return null;
          var raw = root.localStorage.getItem(key);
          if (!raw) return null;
          return JSON.parse(raw);
        } catch (e) {
          return null;
        }
      },
      clear: function () {
        if (disabled) return false;
        try {
          if (typeof root.localStorage === "undefined") return false;
          root.localStorage.removeItem(key);
          return true;
        } catch (e) {
          return false;
        }
      }
    };
  }

  LE.Math = {
    clamp: clamp,
    lerp: lerp,
    damp: damp,
    dist2D: dist2D,
    formatMoney: formatMoney,
    formatClock: formatClock
  };
  LE.createRNG = createRNG;
  LE.createEventBus = createEventBus;
  LE.Registry = {
    validatePack: validatePack,
    registerPack: registerPack,
    getPack: getPack,
    listPacks: listPacks
  };
  LE.createLoop = createLoop;
  LE.parseUrlSeed = parseUrlSeed;
  LE.createStorage = createStorage;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = LE;
  }
})(typeof window !== "undefined" ? window : globalThis);
