/* ============================================================================
 * 3D Empire Engine — Tactile Station Minigames (engine/minigames.js)
 * 1. Rhythm Squeeze Ring (Juice Press)
 * 2. Hold-to-Pour Fill Line (Counter)
 * 3. Circular Crank 3-Bolt Assembly (Upgrade Slot — stand flips BRB!)
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = (root.LE = root.LE || {});

  function createMinigames(opts) {
    var onSqueeze = (opts && opts.onSqueeze) || function () {};
    var onPourComplete = (opts && opts.onPourComplete) || function () {};
    var onBoltAdvance = (opts && opts.onBoltAdvance) || function () {};
    var onBoltAbort = (opts && opts.onBoltAbort) || function () {};

    var active = null; // null | "squeeze" | "pour" | "bolt"

    /* ---- 1. Rhythm Squeeze State ---- */
    var squeeze = {
      phase: 0, // 0..1 repeating pulse; sweet spot around 0.72..0.90
      speed: 1.35,
      hits: 0,
      lastResult: "",
      flashTimer: 0
    };

    /* ---- 2. Hold-to-Pour State ---- */
    var pour = {
      fill: 0, // 0..1.18; sweet spot [0.76, 0.96]
      speed: 0.95,
      holding: false,
      sweetMin: 0.76,
      sweetMax: 0.96
    };

    /* ---- 3. Circular Crank Bolt-In State ---- */
    var bolt = {
      lastAngle: null,
      wheelAngle: 0,
      boxName: "",
      boltsDone: 0,
      boltsNeeded: 3,
      boltProgress: 0
    };

    function startSqueeze(pressTier) {
      if (active !== null) return false;
      active = "squeeze";
      squeeze.phase = 0.12;
      squeeze.speed = 1.25 + (pressTier || 0) * 0.16;
      squeeze.hits = 0;
      squeeze.lastResult = "";
      squeeze.flashTimer = 0;
      return true;
    }

    function triggerSqueezeBeat() {
      if (active !== "squeeze") return null;
      var inSweet = squeeze.phase >= 0.7 && squeeze.phase <= 0.94;
      squeeze.hits++;
      squeeze.lastResult = inSweet ? "PERFECT 2x!" : "GOOD!";
      squeeze.flashTimer = 0.55;
      squeeze.phase = 0.05;
      var res = onSqueeze(inSweet);
      if (res && (!res.ok || res.pitcherFull)) {
        active = null;
      }
      return { perfect: inSweet, res: res };
    }

    function startPour(pourTimeSec) {
      if (active !== null) return false;
      active = "pour";
      pour.fill = 0;
      pour.holding = true;
      pour.speed = 1.0 / Math.max(0.35, pourTimeSec || 0.95);
      // Keep a consistent ~0.25s perfect-release window even as upgrades pour faster!
      var halfSpan = Math.min(0.22, Math.max(0.11, 0.125 * pour.speed));
      pour.sweetMin = Math.max(0.52, 0.84 - halfSpan);
      pour.sweetMax = Math.min(1.02, 0.84 + halfSpan);
      return true;
    }

    function releasePour() {
      if (active !== "pour" || !pour.holding) return null;
      pour.holding = false;
      var perfect = pour.fill >= pour.sweetMin && pour.fill <= pour.sweetMax;
      var spilled = pour.fill > 1.05;
      active = null;
      var res = onPourComplete(perfect && !spilled, spilled);
      return { perfect: perfect && !spilled, spilled: spilled, fill: pour.fill, res: res };
    }

    function startBolt(task) {
      if (active !== null) return false;
      active = "bolt";
      bolt.lastAngle = null;
      bolt.wheelAngle = 0;
      bolt.boxName = task.box.name;
      bolt.boltsDone = task.boltsDone;
      bolt.boltsNeeded = task.boltsNeeded;
      bolt.boltProgress = task.boltProgress;
      return true;
    }

    function feedBoltPointer(dxFromCenter, dyFromCenter) {
      if (active !== "bolt") return;
      if (Math.hypot(dxFromCenter, dyFromCenter) < 12) return;
      var ang = Math.atan2(dyFromCenter, dxFromCenter);
      if (bolt.lastAngle !== null) {
        var delta = ang - bolt.lastAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        var absDelta = Math.abs(delta);
        if (absDelta > 0.02 && absDelta < 1.2) {
          bolt.wheelAngle += delta;
          var res = onBoltAdvance(absDelta / (Math.PI * 1.45));
          if (res && res.ok) {
            bolt.boltsDone = res.boltsDone || bolt.boltsDone;
            if (res.complete) active = null;
          }
        }
      }
      bolt.lastAngle = ang;
    }

    function tapBoltCrank() {
      if (active !== "bolt") return;
      bolt.wheelAngle += 0.9;
      var res = onBoltAdvance(0.36);
      if (res && res.ok) {
        bolt.boltsDone = res.boltsDone || bolt.boltsDone;
        if (res.complete) active = null;
      }
    }

    function cancel() {
      if (active === "bolt") {
        active = null;
        onBoltAbort();
        return;
      }
      active = null;
      pour.holding = false;
    }

    function update(dt) {
      if (active === "squeeze") {
        squeeze.phase += dt * squeeze.speed;
        if (squeeze.phase > 1.0) squeeze.phase -= 1.0;
        if (squeeze.flashTimer > 0) squeeze.flashTimer = Math.max(0, squeeze.flashTimer - dt);
      } else if (active === "pour" && pour.holding) {
        pour.fill += dt * pour.speed;
        if (pour.fill >= 1.12) {
          // Auto-finish slightly overfilled so player never gets stuck holding
          releasePour();
        }
      }
    }

    return {
      getActive: function () { return active; },
      getSqueeze: function () { return squeeze; },
      getPour: function () { return pour; },
      getBolt: function () { return bolt; },
      startSqueeze: startSqueeze,
      triggerSqueezeBeat: triggerSqueezeBeat,
      startPour: startPour,
      releasePour: releasePour,
      startBolt: startBolt,
      feedBoltPointer: feedBoltPointer,
      tapBoltCrank: tapBoltCrank,
      cancel: cancel,
      update: update
    };
  }

  LE.createMinigames = createMinigames;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { createMinigames: createMinigames };
  }
})(typeof window !== "undefined" ? window : globalThis);
