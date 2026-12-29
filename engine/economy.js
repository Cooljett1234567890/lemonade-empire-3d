/* ============================================================================
 * 3D Empire Engine — Generic Simulation & Economy Core (engine/economy.js)
 * Pure JS (zero DOM/Three.js deps) so Node CI & GitHub Actions test it directly.
 * Supports modular Era Packs via LE.Registry:
 *   Station, Carryable, Queue/Patience, DayCycle, RiskTrigger, Rival, Crew.
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = (root.LE = root.LE || {});

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function createEngine(pack, opts) {
    if (!pack) throw new Error("createEngine requires a game pack");
    var cfg = pack.config;
    var options = opts || {};
    var rng = options.rng || (LE.createRNG ? LE.createRNG(options.seed || 42) : {
      next: Math.random,
      range: function (a, b) { return a + Math.random() * (b - a); },
      int: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
      chance: function (p) { return Math.random() < p; },
      pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; }
    });
    var bus = options.bus || (LE.createEventBus ? LE.createEventBus() : { emit: function () {}, on: function () { return function () {}; } });

    var nextEntityId = 1;
    function genId(prefix) {
      return (prefix || "e") + "_" + (nextEntityId++);
    }

    function makeInitialState() {
      var upgrades = {};
      for (var i = 0; i < pack.upgradeOrder.length; i++) {
        upgrades[pack.upgradeOrder[i]] = 0;
      }
      var crew = {};
      for (var c = 0; c < pack.crew.length; c++) {
        var cm = pack.crew[c];
        crew[cm.id] = {
          hired: false,
          energy: cm.energyMax,
          actionTimer: cm.actionInterval * 0.6,
          tiredWarned: false
        };
      }
      return {
        packId: pack.id,
        version: 1,
        cash: cfg.startingCash,
        lifetimeEarned: cfg.startingCash,
        totalCupsSold: 0,
        day: 1,
        dayTime: 0, // seconds within [0, dayDurationSec)
        phase: "morning", // morning | rush | dusk
        heatwaveActive: false,
        priceWarActive: false,
        criticPenaltyTimer: 0,
        criticBuffTimer: 0,

        // Stand & physical resources
        lemonsCarried: cfg.startingLemons,
        groundLemons: [], // { id, x, z, vy, y }
        pitcherCups: cfg.startingPitcherCups,
        pitcherIce: cfg.startingIce, // float 0..3
        sourCupsLeft: 0,
        standClosedReason: null, // null | "bolt"
        standClosedTimer: 0,

        // Recipe & pricing (physical chalkboard + sidewalk A-frame)
        price: cfg.defaultPrice,
        tartSweet: cfg.defaultTartSweet, // 1..5
        iceSetting: cfg.defaultIceLevel, // 0..3
        activeTwist: cfg.defaultTwist,
        unlockedTwists: { none: true },

        // Upgrades & Carryable Delivery Boxes
        upgrades: upgrades,
        pendingOrders: [], // { id, kind, itemId, targetTier, name, remainingSec, totalSec }
        curbBoxes: [], // { id, kind, itemId, targetTier, name, x, z }
        carryingBox: null, // box object when player holds it
        activeBoltTask: null, // { box, boltsDone, boltsNeeded, progress }

        // Crew
        crew: crew,

        // Customers, Wasps, Rival (Chad), Sabotage
        customers: [],
        customerSpawnTimer: 1.5, // First jogger arrives fast on opening crane shot!
        wasps: [],
        waspSpawnTimer: 18,
        flyersOnSign: 0, // Chad's little brother flyers (each cuts draw 25%)
        flyerSabotageTimer: 55,

        // Combo & Rush Mode
        combo: 0,
        maxCombo: 0,
        rushTimer: 0,

        // Rival (Chad) & Era-1 Climax Showdown
        chadCupsToday: 0,
        playerCupsToday: 0,
        chadSaleTimer: 6,
        franchisePermitOwned: false,
        showdownActive: false,
        showdownTimer: 0,
        showdownPlayerCups: 0,
        showdownChadCups: 0,
        eraComplete: false,
        endlessMode: false,

        // Announcements (10s ahead car radio)
        radioQueue: [], // { id, triggerAt, kind, text }
        activeRadioText: "",
        activeRadioTimer: 0,

        // Rank & Stats
        rankIndex: 0,
        treeShakeCooldown: 0,
        iceRefillCooldown: 0,
        dailyStats: { earned: 0, cups: 0, tips: 0, defects: 0 }
      };
    }

    var state = makeInitialState();

    /* ---- Helpers: Current Tier Stats ---- */
    function getUpgradeTierDef(treeId) {
      var tree = pack.upgrades[treeId];
      if (!tree) return null;
      var lvl = clamp(state.upgrades[treeId] || 0, 0, tree.tiers.length - 1);
      return tree.tiers[lvl];
    }

    function getTwistDef(twistId) {
      for (var i = 0; i < pack.twists.length; i++) {
        if (pack.twists[i].id === twistId) return pack.twists[i];
      }
      return pack.twists[0];
    }

    function getPitcherCap() {
      return getUpgradeTierDef("pour").pitcherCap;
    }

    function getMaxLemons() {
      return getUpgradeTierDef("press").maxLemons;
    }

    function getRankForEarned(earned) {
      var idx = 0;
      for (var i = 0; i < pack.prestigeRanks.length; i++) {
        if (earned >= pack.prestigeRanks[i].minEarned) idx = i;
      }
      return idx;
    }

    function addCash(amount, meta) {
      var delta = Math.max(0, Number(amount) || 0);
      if (delta <= 0) return;
      state.cash += delta;
      state.lifetimeEarned += delta;
      state.dailyStats.earned += delta;
      if (meta && meta.tip) state.dailyStats.tips += meta.tip;

      var newRank = getRankForEarned(state.lifetimeEarned);
      if (newRank > state.rankIndex) {
        state.rankIndex = newRank;
        bus.emit("rank:up", {
          rankIndex: newRank,
          rank: pack.prestigeRanks[newRank]
        });
      }
      bus.emit("cash:changed", { cash: state.cash, delta: delta, meta: meta || null });
    }

    function spendCash(amount) {
      var cost = Number(amount) || 0;
      if (cost <= 0) return true;
      if (state.cash < cost) return false;
      state.cash = Math.max(0, Number((state.cash - cost).toFixed(2)));
      bus.emit("cash:changed", { cash: state.cash, delta: -cost });
      return true;
    }

    /* ---- Physical Chalkboard & Sidewalk Sign Controls ---- */
    function adjustPrice(deltaSteps) {
      var next = state.price + deltaSteps * cfg.priceStep;
      next = Math.round(next / cfg.priceStep) * cfg.priceStep;
      next = clamp(next, cfg.priceMin, cfg.priceMax);
      if (next !== state.price) {
        state.price = Number(next.toFixed(2));
        bus.emit("sign:price", { price: state.price });
      }
      return state.price;
    }

    function adjustTartSweet(delta) {
      var next = clamp(state.tartSweet + delta, 1, 5);
      if (next !== state.tartSweet) {
        state.tartSweet = next;
        bus.emit("recipe:changed", { tartSweet: state.tartSweet, iceSetting: state.iceSetting, activeTwist: state.activeTwist });
      }
      return state.tartSweet;
    }

    function adjustIceSetting(delta) {
      var next = clamp(state.iceSetting + delta, 0, 3);
      if (next !== state.iceSetting) {
        state.iceSetting = next;
        bus.emit("recipe:changed", { tartSweet: state.tartSweet, iceSetting: state.iceSetting, activeTwist: state.activeTwist });
      }
      return state.iceSetting;
    }

    function cycleTwist(dir) {
      var unlocked = [];
      for (var i = 0; i < pack.twists.length; i++) {
        if (state.unlockedTwists[pack.twists[i].id]) unlocked.push(pack.twists[i].id);
      }
      if (unlocked.length <= 1) return state.activeTwist;
      var curIdx = unlocked.indexOf(state.activeTwist);
      var step = dir < 0 ? -1 : 1;
      var nextIdx = (curIdx + step + unlocked.length) % unlocked.length;
      state.activeTwist = unlocked[nextIdx];
      bus.emit("recipe:changed", { tartSweet: state.tartSweet, iceSetting: state.iceSetting, activeTwist: state.activeTwist });
      return state.activeTwist;
    }

    /* ---- Customer Willingness & Drink Reaction ---- */
    function evaluatePriceReaction(custTypeDef) {
      var curb = getUpgradeTierDef("curb");
      var pour = getUpgradeTierDef("pour");
      var cold = getUpgradeTierDef("cold");
      var twist = getTwistDef(state.activeTwist);

      var dayBoost = Math.min(1.6, (state.day - 1) * 0.2);
      var fairPrice = custTypeDef.baseWillingPrice
        + curb.priceTolerance
        + pour.cupValueBonus
        + cold.iceBonus * 0.65
        + twist.valueAdd
        + dayBoost;

      if (state.heatwaveActive) fairPrice *= 1.38;
      if (state.showdownActive) fairPrice *= 1.25;
      if (state.criticBuffTimer > 0) fairPrice *= 1.22;
      if (state.criticPenaltyTimer > 0) fairPrice *= 0.8;
      if (state.priceWarActive) fairPrice -= 0.35;

      var ratio = state.price / Math.max(0.5, fairPrice);
      if (ratio <= 0.78) return { mood: "love", icon: "😍", willBuy: true, fairPrice: fairPrice };
      if (ratio <= 1.08) return { mood: "ok", icon: "🙂", willBuy: true, fairPrice: fairPrice };
      if (ratio <= 1.32) return { mood: "pricey", icon: "😬", willBuy: rng.chance(0.68), fairPrice: fairPrice };
      return { mood: "walk", icon: "💸", willBuy: false, fairPrice: fairPrice };
    }

    function evaluateDrinkMatch(custTypeDef, perfectPour) {
      if (state.sourCupsLeft > 0) {
        state.sourCupsLeft--;
        return {
          quality: "sour",
          face: "pucker",
          tip: 0,
          payout: state.price,
          criticEvent: custTypeDef.isCritic ? "bad" : null
        };
      }

      var score = 0;
      var checks = 0;

      // Ice check against actual melted pitcher ice
      var effectiveIce = Math.round(state.pitcherIce);
      if (custTypeDef.wantIce !== null) {
        checks++;
        if (effectiveIce >= custTypeDef.wantIce) score += 1;
        else if (Math.abs(effectiveIce - custTypeDef.wantIce) === 1) score += 0.45;
      }

      // Tart/Sweet check
      if (custTypeDef.wantTartSweet !== null) {
        checks++;
        if (custTypeDef.isCritic) {
          if (state.tartSweet === custTypeDef.wantTartSweet) score += 1;
        } else if (custTypeDef.wantTartSweet >= 4) {
          if (state.tartSweet >= 4) score += 1;
          else if (state.tartSweet === 3) score += 0.45;
        }
      }

      // Twist check
      if (custTypeDef.wantTwist) {
        checks++;
        if (state.activeTwist !== "none") score += 1;
      }

      var matchRatio = checks > 0 ? score / checks : 0.85;
      var twistDef = getTwistDef(state.activeTwist);
      var payMult = state.heatwaveActive ? 1.5 : 1.0;
      if (state.rushTimer > 0) payMult *= 1.35;
      var basePay = Number((state.price * payMult).toFixed(2));

      // Critic special: exact balanced 3 + good ice -> x5 tip, else 1-star review
      if (custTypeDef.isCritic) {
        if (state.tartSweet === 3 && effectiveIce >= 2 && perfectPour !== false) {
          var criticTip = Number((basePay * custTypeDef.tipMult).toFixed(2));
          state.criticBuffTimer = 90;
          state.criticPenaltyTimer = 0;
          return {
            quality: "love",
            face: "sparkle",
            tip: criticTip,
            payout: Number((basePay + criticTip).toFixed(2)),
            criticEvent: "good"
          };
        } else {
          state.criticPenaltyTimer = cfg.dayDurationSec; // lasts a day
          return {
            quality: "sour",
            face: "pucker",
            tip: 0,
            payout: basePay,
            criticEvent: "bad"
          };
        }
      }

      var tipChance = custTypeDef.tipChance * (state.heatwaveActive ? 2.2 : 1.0) * (perfectPour ? 1.35 : 0.85);
      var isGreat = matchRatio >= 0.85;
      var tip = 0;
      if (isGreat && rng.chance(clamp(tipChance, 0, 0.96))) {
        tip = Number((basePay * custTypeDef.tipMult * twistDef.tipMult * (perfectPour ? 1.25 : 1.0)).toFixed(2));
      } else if (matchRatio >= 0.5 && perfectPour && rng.chance(tipChance * 0.5)) {
        tip = Number((basePay * 0.25).toFixed(2));
      }

      var face = isGreat && tip > 0 ? "sparkle" : matchRatio >= 0.5 ? "grin" : "pucker";
      var quality = isGreat ? "love" : matchRatio >= 0.5 ? "ok" : "sour";

      return {
        quality: quality,
        face: face,
        tip: tip,
        payout: Number((basePay + tip).toFixed(2)),
        criticEvent: null
      };
    }

    /* ---- Tactile Core Actions ---- */
    function shakeLemonTree() {
      if (state.treeShakeCooldown > 0) return { ok: false, reason: "cooldown" };
      var treePos = pack.stations.lemonTree;
      var count = rng.int(3, 5);
      var spawned = [];
      for (var i = 0; i < count; i++) {
        if (state.groundLemons.length >= 18) break;
        var angle = rng.range(0, Math.PI * 2);
        var dist = rng.range(1.0, 2.3);
        var lem = {
          id: genId("lem"),
          x: treePos.x + Math.cos(angle) * dist,
          z: treePos.z + Math.sin(angle) * dist,
          y: rng.range(2.4, 3.4),
          vy: rng.range(1.0, 2.2)
        };
        state.groundLemons.push(lem);
        spawned.push(lem);
      }
      state.treeShakeCooldown = 1.6;
      bus.emit("tree:shake", { count: spawned.length, lemons: spawned });
      return { ok: true, count: spawned.length };
    }

    function collectNearbyLemons(px, pz, pickupRadius) {
      var r = pickupRadius || 1.35;
      var maxL = getMaxLemons();
      var picked = 0;
      for (var i = state.groundLemons.length - 1; i >= 0; i--) {
        if (state.lemonsCarried >= maxL) break;
        var lem = state.groundLemons[i];
        if (lem.y > 0.65) continue;
        var dx = lem.x - px;
        var dz = lem.z - pz;
        if (dx * dx + dz * dz <= r * r) {
          state.groundLemons.splice(i, 1);
          state.lemonsCarried++;
          picked++;
        }
      }
      if (picked > 0) {
        bus.emit("lemons:collected", { count: picked, carried: state.lemonsCarried, max: maxL });
      }
      return picked;
    }

    function squeezeLemons(isPerfectBeat, byCrew) {
      var press = getUpgradeTierDef("press");
      var cap = getPitcherCap();
      if (state.pitcherCups >= cap) {
        return { ok: false, reason: "pitcher_full" };
      }
      var costLemons = byCrew ? 1 : 2;
      if (!byCrew && state.lemonsCarried < 1) {
        return { ok: false, reason: "no_lemons" };
      }
      if (!byCrew) {
        var used = Math.min(state.lemonsCarried, costLemons);
        state.lemonsCarried -= used;
      }

      var gained = press.yieldPerSqueeze * (isPerfectBeat ? press.perfectMult : 1.0);
      gained = Math.max(1, Math.round(gained));
      var before = state.pitcherCups;
      state.pitcherCups = Math.min(cap, state.pitcherCups + gained);
      // Fresh squeeze gives base chill scaled by Cold Chain tier (never infinite free max ice!)
      var coldTier = state.upgrades.cold || 0;
      var squeezeIce = Math.min(state.iceSetting, coldTier >= 3 ? 3 : coldTier >= 1 ? 2 : 1);
      state.pitcherIce = Math.max(state.pitcherIce, squeezeIce);
      var actual = state.pitcherCups - before;

      bus.emit("press:squeeze", {
        perfect: !!isPerfectBeat,
        gained: actual,
        pitcherCups: state.pitcherCups,
        pitcherCap: cap,
        byCrew: !!byCrew
      });
      return { ok: true, gained: actual, perfect: !!isPerfectBeat };
    }

    function refillIceAtStand() {
      if (state.pitcherIce >= state.iceSetting - 0.05) return { ok: false, reason: "ice_full" };
      if (state.iceRefillCooldown > 0) return { ok: false, reason: "cooldown" };
      var coldTier = state.upgrades.cold || 0;
      var cost = coldTier >= 3 ? 0 : (cfg.iceRefillCost || 1.5);
      if (cost > 0 && !spendCash(cost)) {
        return { ok: false, reason: "insufficient_funds", cost: cost };
      }
      state.pitcherIce = state.iceSetting;
      state.iceRefillCooldown = cfg.iceRefillCooldownSec || 6.0;
      bus.emit("ice:refilled", { ice: state.pitcherIce, cost: cost });
      return { ok: true, cost: cost };
    }

    function getFrontCustomer() {
      for (var i = 0; i < state.customers.length; i++) {
        if (state.customers[i].state === "waiting") return state.customers[i];
      }
      return null;
    }

    function serveFrontCustomer(perfectPour, byCrew) {
      if (state.standClosedReason) {
        return { ok: false, reason: "stand_closed" };
      }
      var cust = getFrontCustomer();
      if (!cust) return { ok: false, reason: "no_customer" };
      if (state.pitcherCups < 1) return { ok: false, reason: "empty_pitcher" };

      var pourTier = getUpgradeTierDef("pour");
      var isPerfect = !!perfectPour || (!byCrew && pourTier.autoCombo);

      state.pitcherCups = Math.max(0, state.pitcherCups - 1);

      // Update combo & Rush Mode (manual player pours only; resets cleanly when Rush ends!)
      if (!byCrew) {
        if (isPerfect) {
          if (state.rushTimer <= 0) {
            state.combo++;
            if (state.combo > state.maxCombo) state.maxCombo = state.combo;
            if (state.combo >= cfg.rushComboThreshold) {
              state.rushTimer = cfg.rushDurationSec;
              bus.emit("rush:start", { combo: state.combo, duration: cfg.rushDurationSec });
            }
          }
        } else {
          state.combo = 0;
        }
      }

      var typeDef = pack.customers[cust.typeId];
      var result = evaluateDrinkMatch(typeDef, isPerfect);

      cust.state = "leaving";
      cust.face = result.face;
      cust.reactionQuality = result.quality;
      cust.paidAmount = result.payout;
      cust.tipAmount = result.tip;
      cust.leaveDir = cust.spawnSide > 0 ? -1 : 1;

      state.totalCupsSold++;
      state.playerCupsToday++;
      state.dailyStats.cups++;
      if (state.showdownActive) {
        state.showdownPlayerCups++;
      }

      addCash(result.payout, {
        tip: result.tip,
        customerId: cust.id,
        typeId: cust.typeId,
        combo: state.combo
      });

      bus.emit("customer:served", {
        customer: cust,
        result: result,
        perfect: isPerfect,
        combo: state.combo,
        byCrew: !!byCrew
      });

      return { ok: true, customer: cust, result: result, combo: state.combo };
    }

    function swatWasp(waspId) {
      for (var i = state.wasps.length - 1; i >= 0; i--) {
        if (!waspId || state.wasps[i].id === waspId) {
          var w = state.wasps.splice(i, 1)[0];
          bus.emit("wasp:swatted", { wasp: w });
          return { ok: true, wasp: w };
        }
      }
      return { ok: false };
    }

    function ripFlyer() {
      if (state.flyersOnSign <= 0) return { ok: false };
      state.flyersOnSign--;
      bus.emit("sabotage:ripped", { remaining: state.flyersOnSign });
      return { ok: true, remaining: state.flyersOnSign };
    }

    /* ---- Ordering, Curb Delivery Boxes, Bolt-In Minigame ---- */
    function isPendingOrderOrBox(kind, itemId) {
      var i;
      for (i = 0; i < state.pendingOrders.length; i++) {
        if (state.pendingOrders[i].kind === kind && state.pendingOrders[i].itemId === itemId) return true;
      }
      for (i = 0; i < state.curbBoxes.length; i++) {
        if (state.curbBoxes[i].kind === kind && state.curbBoxes[i].itemId === itemId) return true;
      }
      if (state.carryingBox && state.carryingBox.kind === kind && state.carryingBox.itemId === itemId) return true;
      if (state.activeBoltTask && state.activeBoltTask.box.kind === kind && state.activeBoltTask.box.itemId === itemId) return true;
      return false;
    }

    function orderUpgrade(treeId) {
      var tree = pack.upgrades[treeId];
      if (!tree) return { ok: false, reason: "Unknown upgrade tree." };
      var curLvl = state.upgrades[treeId] || 0;
      var nextLvl = curLvl + 1;
      if (nextLvl >= tree.tiers.length) return { ok: false, reason: "Already max tier!" };
      if (isPendingOrderOrBox("upgrade", treeId)) return { ok: false, reason: "Box already on the way or at the curb!" };

      var nextTier = tree.tiers[nextLvl];
      if (!spendCash(nextTier.price)) {
        return { ok: false, reason: "Need " + (LE.Math ? LE.Math.formatMoney(nextTier.price) : "$" + nextTier.price) };
      }

      var order = {
        id: genId("ord"),
        kind: "upgrade",
        itemId: treeId,
        targetTier: nextLvl,
        name: nextTier.name,
        remainingSec: cfg.boxDeliverySec,
        totalSec: cfg.boxDeliverySec
      };
      state.pendingOrders.push(order);
      bus.emit("order:placed", { order: order });
      return { ok: true, order: order };
    }

    function orderTwist(twistId) {
      var twist = getTwistDef(twistId);
      if (!twist || twist.id === "none") return { ok: false, reason: "Invalid twist." };
      if (state.unlockedTwists[twistId]) return { ok: false, reason: "Already unlocked!" };
      if (isPendingOrderOrBox("twist", twistId)) return { ok: false, reason: "Box already ordered or at curb!" };
      if (!spendCash(twist.price)) {
        return { ok: false, reason: "Need $" + twist.price };
      }
      var order = {
        id: genId("ord"),
        kind: "twist",
        itemId: twistId,
        targetTier: 1,
        name: twist.name + " Box",
        remainingSec: cfg.boxDeliverySec,
        totalSec: cfg.boxDeliverySec
      };
      state.pendingOrders.push(order);
      bus.emit("order:placed", { order: order });
      return { ok: true, order: order };
    }

    function hireCrew(crewId) {
      var def = null;
      for (var i = 0; i < pack.crew.length; i++) {
        if (pack.crew[i].id === crewId) def = pack.crew[i];
      }
      if (!def) return { ok: false, reason: "Unknown crew." };
      var slot = state.crew[crewId];
      if (slot.hired) return { ok: false, reason: "Already on the squad!" };
      if (state.day < def.unlockDay) {
        return { ok: false, reason: "Unlocks on Day " + def.unlockDay };
      }
      if (!spendCash(def.price)) return { ok: false, reason: "Need $" + def.price };

      slot.hired = true;
      slot.energy = def.energyMax;
      slot.actionTimer = def.actionInterval * 0.5;
      slot.tiredWarned = false;
      bus.emit("crew:hired", { crewId: crewId, def: def });
      return { ok: true, def: def };
    }

    function highFiveCrew(crewId) {
      var def = null;
      for (var i = 0; i < pack.crew.length; i++) {
        if (pack.crew[i].id === crewId) def = pack.crew[i];
      }
      if (!def || !state.crew[crewId] || !state.crew[crewId].hired) return { ok: false };
      state.crew[crewId].energy = def.energyMax;
      state.crew[crewId].tiredWarned = false;
      bus.emit("crew:highfive", { crewId: crewId, def: def });
      return { ok: true, def: def };
    }

    function deliverOrderNow(order) {
      var drop = pack.stations.curbDrop;
      var offset = state.curbBoxes.length * 0.85;
      var box = {
        id: order.id,
        kind: order.kind,
        itemId: order.itemId,
        targetTier: order.targetTier,
        name: order.name,
        x: drop.x + (offset % 2.6),
        z: drop.z + Math.floor(offset / 3) * 0.7
      };
      state.curbBoxes.push(box);
      bus.emit("delivery:arrived", { box: box });
    }

    function pickupCurbBox() {
      if (state.carryingBox || state.curbBoxes.length === 0) return { ok: false };
      var box = state.curbBoxes.shift();
      state.carryingBox = box;
      bus.emit("box:pickup", { box: box });
      return { ok: true, box: box };
    }

    function applyBoxEffect(box) {
      if (box.kind === "upgrade") {
        state.upgrades[box.itemId] = Math.max(state.upgrades[box.itemId] || 0, box.targetTier);
        bus.emit("upgrade:installed", {
          treeId: box.itemId,
          tier: state.upgrades[box.itemId],
          name: box.name
        });
      } else if (box.kind === "twist") {
        state.unlockedTwists[box.itemId] = true;
        state.activeTwist = box.itemId;
        bus.emit("twist:unlocked", { twistId: box.itemId, name: box.name });
      }
    }

    function startBoltIn() {
      if (!state.carryingBox) return { ok: false, reason: "Not carrying a box." };
      if (state.activeBoltTask) return { ok: false, reason: "Already bolting." };
      var box = state.carryingBox;
      state.carryingBox = null;
      state.standClosedReason = "bolt";
      state.standClosedTimer = cfg.boltInBaseSec;
      state.activeBoltTask = {
        box: box,
        boltsDone: 0,
        boltsNeeded: 3,
        boltProgress: 0
      };
      bus.emit("bolt:start", { task: state.activeBoltTask });
      return { ok: true, task: state.activeBoltTask };
    }

    function advanceBoltCrank(amount) {
      if (!state.activeBoltTask) return { ok: false };
      var t = state.activeBoltTask;
      t.boltProgress += Math.max(0, amount);
      var tightened = false;
      while (t.boltProgress >= 1.0 && t.boltsDone < t.boltsNeeded) {
        t.boltProgress -= 1.0;
        t.boltsDone++;
        tightened = true;
        bus.emit("bolt:tightened", { boltsDone: t.boltsDone, boltsNeeded: t.boltsNeeded });
      }
      if (t.boltsDone >= t.boltsNeeded) {
        var doneBox = t.box;
        state.activeBoltTask = null;
        state.standClosedReason = null;
        state.standClosedTimer = 0;
        applyBoxEffect(doneBox);
        bus.emit("bolt:complete", { box: doneBox });
        return { ok: true, complete: true, box: doneBox };
      }
      return { ok: true, complete: false, tightened: tightened, boltsDone: t.boltsDone };
    }

    function abortBoltIn() {
      if (!state.activeBoltTask) return false;
      var box = state.activeBoltTask.box;
      state.activeBoltTask = null;
      state.standClosedReason = null;
      state.standClosedTimer = 0;
      state.carryingBox = box;
      bus.emit("bolt:abort", { box: box });
      return true;
    }

    /* ---- Climax: City Franchise Permit & Block Party Showdown ---- */
    function buyFranchisePermit() {
      if (state.franchisePermitOwned) return { ok: false, reason: "Already owned!" };
      if (!spendCash(cfg.franchisePermitCost)) {
        return { ok: false, reason: "Need $" + cfg.franchisePermitCost };
      }
      state.franchisePermitOwned = true;
      startShowdown();
      return { ok: true };
    }

    function startShowdown() {
      state.showdownActive = true;
      state.showdownTimer = cfg.showdownDurationSec;
      state.showdownPlayerCups = 0;
      state.showdownChadCups = 0;
      state.dayTime = cfg.dayDurationSec * 0.72; // Golden sunset!
      state.phase = "dusk";
      state.heatwaveActive = false;
      state.priceWarActive = true;
      emitRadio("showdown", "BLOCK PARTY SHOWDOWN! Outsell Chad 2-to-1 in 3:00 to buy him out!");
      bus.emit("showdown:start", { duration: cfg.showdownDurationSec });
    }

    function resetDailyTransientState(clearCustomers) {
      if (state.activeBoltTask && state.activeBoltTask.box) {
        state.curbBoxes.unshift(state.activeBoltTask.box);
        state.activeBoltTask = null;
      }
      state.standClosedReason = null;
      state.standClosedTimer = 0;
      state.combo = 0;
      state.rushTimer = 0;
      state.sourCupsLeft = 0;
      state.flyersOnSign = 0;
      state.criticPenaltyTimer = 0;
      state.criticBuffTimer = 0;
      state.chadCupsToday = 0;
      state.playerCupsToday = 0;
      state.dailyStats = { earned: 0, cups: 0, tips: 0, defects: 0 };
      if (clearCustomers) {
        state.customers = [];
        state.wasps = [];
      }
      for (var i = 0; i < pack.crew.length; i++) {
        var cm = pack.crew[i];
        if (state.crew[cm.id].hired) {
          state.crew[cm.id].energy = cm.energyMax;
          state.crew[cm.id].tiredWarned = false;
        }
      }
    }

    /* ---- Risk Trigger: "Call It Early" (Dusk Sleep -> Heatwave Morning) ---- */
    function callItEarly(opts) {
      var allowAnytime = opts && opts.force;
      if (state.showdownActive) {
        return { ok: false, reason: "Finish the Block Party Showdown first!" };
      }
      if (!allowAnytime && state.phase !== "dusk") {
        return { ok: false, reason: "Call It Early unlocks at Dusk (wait for sunset)!" };
      }
      // Deliver all pending orders overnight!
      while (state.pendingOrders.length > 0) {
        var ord = state.pendingOrders.shift();
        deliverOrderNow(ord);
      }

      state.day++;
      state.dayTime = 0;
      state.phase = "morning";
      resetDailyTransientState(true);

      // Overnight downside: leftover pitcher ice melts unless Cold Chain Tier 4 (Shave-Ice)
      var cold = getUpgradeTierDef("cold");
      if (!cold.heatwaveProof) {
        state.pitcherIce = 0;
      }

      // Trigger Heatwave Morning + Chad Price War!
      state.heatwaveActive = true;
      state.priceWarActive = true;

      // 10s advance radio announcement style (immediate for morning start)
      emitRadio("heatwave", "HEATWAVE MORNING! 2x crowd, 1.5x pay, 3x tips — watch your ice & Chad's 50¢ Price War!");
      bus.emit("day:advanced", { day: state.day, heatwave: true, calledEarly: true });
      return { ok: true, day: state.day, heatwave: true };
    }

    function emitRadio(kind, text) {
      state.activeRadioText = text;
      state.activeRadioTimer = 9.5;
      bus.emit("radio:bulletin", { kind: kind, text: text });
    }

    /* ---- Customer Spawning & Queue Management ---- */
    function pickCustomerType() {
      var keys = Object.keys(pack.customers);
      var totalW = 0;
      for (var i = 0; i < keys.length; i++) {
        totalW += pack.customers[keys[i]].weight;
      }
      var r = rng.range(0, totalW);
      var acc = 0;
      for (var j = 0; j < keys.length; j++) {
        var def = pack.customers[keys[j]];
        acc += def.weight;
        if (r <= acc) return def;
      }
      return pack.customers.jogger;
    }

    function getQueueIndex(cust) {
      var idx = 0;
      for (var i = 0; i < state.customers.length; i++) {
        var c = state.customers[i];
        if (c.state === "approaching" || c.state === "waiting") {
          if (c.id === cust.id) return idx;
          idx++;
        }
      }
      return idx;
    }

    function spawnCustomer(forceTypeId) {
      var queuedCount = 0;
      for (var i = 0; i < state.customers.length; i++) {
        var s = state.customers[i].state;
        if (s === "approaching" || s === "waiting") queuedCount++;
      }
      if (queuedCount >= cfg.maxQueueLength) return null;

      var typeDef = forceTypeId && pack.customers[forceTypeId] ? pack.customers[forceTypeId] : pickCustomerType();
      var reaction = evaluatePriceReaction(typeDef);
      var spawnSide = rng.chance(0.5) ? -1 : 1;

      // Inflatable Lemon Tier 4 steals customers visibly from Chad's side!
      var curb = getUpgradeTierDef("curb");
      var stolenFromChad = curb.stealsChad && rng.chance(0.35);

      var cust = {
        id: genId("cust"),
        typeId: typeDef.id,
        label: typeDef.label,
        wantLabel: typeDef.wantLabel,
        priceIcon: reaction.icon,
        priceMood: reaction.mood,
        willBuy: reaction.willBuy,
        shirtColor: typeDef.shirtColor,
        hatColor: typeDef.hatColor,
        spawnSide: spawnSide,
        stolenFromChad: stolenFromChad,
        x: stolenFromChad ? rng.range(-1.5, 2.5) : spawnSide * 14.5,
        z: stolenFromChad ? 9.5 : rng.range(4.8, 5.8),
        speed: typeDef.speed * (state.heatwaveActive ? 1.15 : 1.0),
        patience: typeDef.patience * (state.upgrades.curb >= 2 ? 1.2 : 1.0),
        maxPatience: typeDef.patience * (state.upgrades.curb >= 2 ? 1.2 : 1.0),
        state: reaction.willBuy ? "approaching" : "passing", // approaching | waiting | leaving | defecting | passing
        face: "neutral",
        leaveDir: -spawnSide,
        bobPhase: rng.range(0, Math.PI * 2),
        paidAmount: 0,
        tipAmount: 0
      };
      state.customers.push(cust);

      if (typeDef.isCritic) {
        emitRadio("criticIncoming", "Car Radio: Food Critic strolling onto Citrus Ct — dial Tart↔Sweet to exact 3!");
      }
      bus.emit("customer:spawned", { customer: cust });
      return cust;
    }

    /* ---- Main Fixed-Timestep Simulation Step ---- */
    function step(dt) {
      if (dt <= 0) return;

      if (state.treeShakeCooldown > 0) state.treeShakeCooldown = Math.max(0, state.treeShakeCooldown - dt);
      if (state.iceRefillCooldown > 0) state.iceRefillCooldown = Math.max(0, state.iceRefillCooldown - dt);
      if (state.activeRadioTimer > 0) state.activeRadioTimer = Math.max(0, state.activeRadioTimer - dt);
      if (state.rushTimer > 0) {
        state.rushTimer = Math.max(0, state.rushTimer - dt);
        if (state.rushTimer === 0) {
          state.combo = 0;
          bus.emit("rush:end", {});
        }
      }
      if (state.criticPenaltyTimer > 0) state.criticPenaltyTimer = Math.max(0, state.criticPenaltyTimer - dt);
      if (state.criticBuffTimer > 0) state.criticBuffTimer = Math.max(0, state.criticBuffTimer - dt);

      // 1. Day/Night Cycle (or Showdown Countdown)
      if (state.showdownActive) {
        state.showdownTimer = Math.max(0, state.showdownTimer - dt);
        if (state.showdownTimer <= 0) {
          state.showdownActive = false;
          var chadTotal = Math.max(1, state.showdownChadCups);
          var minCups = (pack.winCondition && pack.winCondition.showdownMinPlayerCups) || 12;
          var ratioTarget = (pack.winCondition && pack.winCondition.showdownRatio) || cfg.showdownRatioTarget || 2.0;
          var won = state.showdownPlayerCups >= minCups
            && state.showdownPlayerCups >= chadTotal * ratioTarget;
          if (won) {
            state.eraComplete = true;
            bus.emit("showdown:won", {
              playerCups: state.showdownPlayerCups,
              chadCups: state.showdownChadCups
            });
          } else {
            bus.emit("showdown:lost", {
              playerCups: state.showdownPlayerCups,
              chadCups: state.showdownChadCups
            });
          }
        }
      } else {
        var prevPhase = state.phase;
        state.dayTime += dt;
        var frac = state.dayTime / cfg.dayDurationSec;

        // 10s ahead car radio notice before Noon Rush
        if (prevPhase === "morning" && state.dayTime >= cfg.dayDurationSec * cfg.morningEndFrac - 10 && state.activeRadioTimer <= 0) {
          emitRadio("rush", "Car Radio: Noon Rush hitting Citrus Ct in 10 seconds — stock your pitcher!");
        }

        if (frac < cfg.morningEndFrac) state.phase = "morning";
        else if (frac < cfg.rushEndFrac) state.phase = "rush";
        else state.phase = "dusk";

        if (state.phase !== prevPhase) {
          bus.emit("phase:changed", { phase: state.phase, day: state.day });
        }

        if (state.dayTime >= cfg.dayDurationSec) {
          state.dayTime -= cfg.dayDurationSec;
          state.day++;
          state.phase = "morning";
          state.heatwaveActive = false;
          state.priceWarActive = false;
          resetDailyTransientState(false);
          bus.emit("day:advanced", { day: state.day, heatwave: false, calledEarly: false });
        }
      }

      // 2. Ground Lemons Physics (bounce onto lawn)
      for (var l = 0; l < state.groundLemons.length; l++) {
        var lem = state.groundLemons[l];
        if (lem.y > 0.22 || lem.vy !== 0) {
          lem.vy -= 14.5 * dt;
          lem.y += lem.vy * dt;
          if (lem.y <= 0.22) {
            lem.y = 0.22;
            if (Math.abs(lem.vy) > 1.8) {
              lem.vy = -lem.vy * 0.42;
            } else {
              lem.vy = 0;
            }
          }
        }
      }

      // 3. Ice Melting (Cold Chain upgrades slow it; Tier 4 Shave-Ice is heatwave-proof!)
      var cold = getUpgradeTierDef("cold");
      if (state.pitcherIce > 0 && state.pitcherCups > 0 && !cold.heatwaveProof) {
        var meltMult = state.heatwaveActive ? 2.0 : state.phase === "rush" ? 1.25 : 0.85;
        state.pitcherIce = Math.max(0, state.pitcherIce - cold.meltRate * meltMult * dt);
      }

      // 4. Pending Citrus-Express Orders
      for (var o = state.pendingOrders.length - 1; o >= 0; o--) {
        var ord = state.pendingOrders[o];
        ord.remainingSec -= dt;
        if (ord.remainingSec <= 0) {
          state.pendingOrders.splice(o, 1);
          deliverOrderNow(ord);
        }
      }

      // 5. Customer Spawner
      state.customerSpawnTimer -= dt;
      if (state.customerSpawnTimer <= 0) {
        var curb = getUpgradeTierDef("curb");
        var phaseMult = state.phase === "rush" ? 1.65 : state.phase === "dusk" ? 0.9 : 1.0;
        var heatMult = state.heatwaveActive ? 2.0 : 1.0;
        var showMult = state.showdownActive ? 2.2 : 1.0;
        var flyerPenalty = Math.max(0.25, 1.0 - state.flyersOnSign * 0.25);
        var spawnRate = 0.19 * curb.spawnMult * phaseMult * heatMult * showMult * flyerPenalty;
        var minInterval = state.showdownActive ? 0.85 : 1.4;
        var nextInterval = clamp(1.0 / Math.max(0.08, spawnRate), minInterval, 9.5) * rng.range(0.8, 1.2);
        state.customerSpawnTimer = nextInterval;

        // First customer of Day 1 uses the first configured archetype
        var firstArchetype = Object.keys(pack.customers)[0];
        if (state.day === 1 && state.totalCupsSold === 0 && state.customers.length === 0) {
          spawnCustomer(firstArchetype);
        } else {
          spawnCustomer();
        }
      }

      // 6. Customer Queue Movement, Patience & Defection to Chad!
      var counterPos = pack.stations.counter;
      var chadPos = pack.stations.chadStand;
      for (var k = state.customers.length - 1; k >= 0; k--) {
        var c = state.customers[k];
        c.bobPhase += dt * (c.state === "waiting" ? 3.2 : 9.5);

        if (c.state === "passing") {
          c.x += c.leaveDir * c.speed * dt;
          if (Math.abs(c.x) > 16.5) state.customers.splice(k, 1);
          continue;
        }

        if (c.state === "approaching") {
          var qIdx = getQueueIndex(c);
          var tx = counterPos.x + qIdx * 0.55;
          var tz = counterPos.z + 2.05 + qIdx * 1.05;
          var dx = tx - c.x;
          var dz = tz - c.z;
          var d = Math.sqrt(dx * dx + dz * dz);
          if (d < 0.18) {
            c.x = tx;
            c.z = tz;
            c.state = "waiting";
            bus.emit("customer:arrived", { customer: c });
          } else {
            var stepDist = Math.min(d, c.speed * dt);
            c.x += (dx / d) * stepDist;
            c.z += (dz / d) * stepDist;
          }
          continue;
        }

        if (c.state === "waiting") {
          // Slide forward gently if front of queue moved
          var qPos = getQueueIndex(c);
          var targetX = counterPos.x + qPos * 0.55;
          var targetZ = counterPos.z + 2.05 + qPos * 1.05;
          c.x += (targetX - c.x) * Math.min(1, dt * 4.5);
          c.z += (targetZ - c.z) * Math.min(1, dt * 4.5);

          var patienceDrain = state.standClosedReason ? 1.55 : 1.0;
          if (state.priceWarActive) patienceDrain *= 1.25;
          c.patience -= dt * patienceDrain;
          if (c.patience <= 0) {
            c.state = "defecting";
            c.face = "pucker";
            state.dailyStats.defects++;
            bus.emit("customer:defected", { customer: c });
          }
          continue;
        }

        if (c.state === "defecting") {
          // Visibly walks across the street to Chad's Mega-Ade!
          var cdx = chadPos.x - c.x;
          var cdz = (chadPos.z - 1.2) - c.z;
          var cd = Math.sqrt(cdx * cdx + cdz * cdz);
          if (cd < 0.5) {
            state.chadCupsToday++;
            if (state.showdownActive) state.showdownChadCups++;
            bus.emit("chad:sale", { stolen: true, chadCups: state.chadCupsToday });
            state.customers.splice(k, 1);
          } else {
            c.x += (cdx / cd) * c.speed * 1.15 * dt;
            c.z += (cdz / cd) * c.speed * 1.15 * dt;
          }
          continue;
        }

        if (c.state === "leaving") {
          // Walk back to sidewalk then exit
          if (c.z < 5.0) {
            c.z += c.speed * dt;
          } else {
            c.x += c.leaveDir * c.speed * dt;
          }
          if (Math.abs(c.x) > 16.5) {
            state.customers.splice(k, 1);
          }
        }
      }

      // 7. Wasps buzzing open pitcher (never hurt player; taint pitcher sour if ignored!)
      state.waspSpawnTimer -= dt;
      if (state.waspSpawnTimer <= 0) {
        state.waspSpawnTimer = rng.range(24, 38);
        if (state.pitcherCups > 0 && state.wasps.length < 2 && state.day >= 1) {
          var wasp = {
            id: genId("wasp"),
            x: counterPos.x + rng.range(-0.6, 0.6),
            y: 2.0,
            z: counterPos.z + rng.range(-0.4, 0.4),
            landTimer: 7.5, // 7.5s to swat before batch goes sour
            orbitPhase: rng.range(0, Math.PI * 2)
          };
          state.wasps.push(wasp);
          bus.emit("wasp:spawned", { wasp: wasp });
        }
      }
      for (var w = state.wasps.length - 1; w >= 0; w--) {
        var wp = state.wasps[w];
        wp.orbitPhase += dt * 4.2;
        wp.landTimer -= dt;
        if (wp.landTimer <= 0) {
          state.wasps.splice(w, 1);
          state.sourCupsLeft = Math.min(6, state.sourCupsLeft + 3);
          bus.emit("wasp:tainted", { sourCupsLeft: state.sourCupsLeft });
        }
      }

      // 8. Chad's Little Brother Flyer Sabotage (Day 2+)
      if (state.day >= 2 || state.showdownActive) {
        state.flyerSabotageTimer -= dt;
        if (state.flyerSabotageTimer <= 0) {
          state.flyerSabotageTimer = state.showdownActive ? rng.range(26, 38) : rng.range(45, 70);
          if (state.flyersOnSign < 2) {
            state.flyersOnSign++;
            bus.emit("sabotage:flyer", { flyers: state.flyersOnSign });
          }
        }
      }

      // 9. Chad's Background Sales (scoreboard across the street)
      state.chadSaleTimer -= dt;
      if (state.chadSaleTimer <= 0) {
        var curbT = getUpgradeTierDef("curb");
        var chadRate = state.priceWarActive ? 5.2 : 8.5;
        if (curbT.stealsChad) chadRate *= 1.65; // Your inflatable lemon slows Chad!
        state.chadSaleTimer = chadRate * rng.range(0.75, 1.25);
        state.chadCupsToday++;
        if (state.showdownActive) state.showdownChadCups++;
        bus.emit("chad:sale", { stolen: false, chadCups: state.chadCupsToday });
      }

      // 10. Generic Crew Automation (dispatched on pack crew `behavior` so Era 2+ needs zero engine edits!)
      for (var m = 0; m < pack.crew.length; m++) {
        var def = pack.crew[m];
        var slot = state.crew[def.id];
        if (!slot.hired) continue;
        if (slot.energy <= 0) {
          if (!slot.tiredWarned) {
            slot.tiredWarned = true;
            bus.emit("crew:tired", { crewId: def.id, def: def });
          }
          continue;
        }
        slot.energy = Math.max(0, slot.energy - dt * 0.55);
        slot.actionTimer -= dt;
        if (slot.actionTimer <= 0) {
          slot.actionTimer = def.actionInterval;
          var beh = def.behavior || def.id;
          if (beh === "auto_pour" || beh === "mia") {
            if (!state.standClosedReason && state.pitcherCups >= 1 && getFrontCustomer()) {
              serveFrontCustomer(true, true);
              bus.emit("crew:acted", { crewId: def.id, action: "pour" });
            }
          } else if (beh === "auto_bolt" || beh === "dex") {
            var maxTier = def.maxAutoBoltTier || 2;
            for (var bi = 0; bi < state.curbBoxes.length; bi++) {
              var bx = state.curbBoxes[bi];
              if (bx.kind === "twist" || (bx.kind === "upgrade" && bx.targetTier <= maxTier)) {
                state.curbBoxes.splice(bi, 1);
                applyBoxEffect(bx);
                bus.emit("crew:acted", { crewId: def.id, action: "bolt", box: bx });
                break;
              }
            }
          } else if (beh === "auto_squeeze_swat" || beh === "hal") {
            if (state.wasps.length > 0) {
              swatWasp(state.wasps[0].id);
              bus.emit("crew:acted", { crewId: def.id, action: "swat" });
            } else if (state.pitcherCups < getPitcherCap() * 0.75) {
              squeezeLemons(true, true);
              bus.emit("crew:acted", { crewId: def.id, action: "squeeze" });
            }
          }
        }
      }
    }

    /* ---- Serialization (Save / Load with Validation & ID Sync) ---- */
    function extractMaxId(list, currentMax) {
      var mx = currentMax;
      if (!Array.isArray(list)) return mx;
      for (var i = 0; i < list.length; i++) {
        if (list[i] && typeof list[i].id === "string") {
          var m = list[i].id.match(/_(\d+)$/);
          if (m) mx = Math.max(mx, parseInt(m[1], 10));
        }
      }
      return mx;
    }

    function safeNum(val, fallback, lo, hi) {
      var n = Number(val);
      if (!isFinite(n)) return fallback;
      if (lo !== undefined && n < lo) n = lo;
      if (hi !== undefined && n > hi) n = hi;
      return n;
    }

    function serialize() {
      // Never lose a paid box if player saves mid-carry or mid-bolt!
      var savedCurbBoxes = state.curbBoxes.slice();
      if (state.activeBoltTask && state.activeBoltTask.box) {
        savedCurbBoxes.unshift(state.activeBoltTask.box);
      }
      return {
        packId: state.packId,
        version: state.version,
        nextEntityId: nextEntityId,
        cash: state.cash,
        lifetimeEarned: state.lifetimeEarned,
        totalCupsSold: state.totalCupsSold,
        day: state.day,
        dayTime: state.dayTime,
        phase: state.phase,
        heatwaveActive: state.heatwaveActive,
        priceWarActive: state.priceWarActive,
        criticPenaltyTimer: state.criticPenaltyTimer,
        criticBuffTimer: state.criticBuffTimer,
        lemonsCarried: state.lemonsCarried,
        pitcherCups: state.pitcherCups,
        pitcherIce: state.pitcherIce,
        sourCupsLeft: state.sourCupsLeft,
        flyersOnSign: state.flyersOnSign,
        price: state.price,
        tartSweet: state.tartSweet,
        iceSetting: state.iceSetting,
        activeTwist: state.activeTwist,
        unlockedTwists: state.unlockedTwists,
        upgrades: state.upgrades,
        pendingOrders: state.pendingOrders,
        curbBoxes: savedCurbBoxes,
        carryingBox: state.carryingBox ? Object.assign({}, state.carryingBox) : null,
        crew: state.crew,
        franchisePermitOwned: state.franchisePermitOwned,
        showdownActive: state.showdownActive,
        showdownTimer: state.showdownTimer,
        showdownPlayerCups: state.showdownPlayerCups,
        showdownChadCups: state.showdownChadCups,
        eraComplete: state.eraComplete,
        endlessMode: state.endlessMode,
        rankIndex: state.rankIndex,
        maxCombo: state.maxCombo
      };
    }

    function hydrate(saved) {
      if (!saved || typeof saved !== "object" || saved.packId !== pack.id) return false;
      if (saved.version !== undefined && saved.version !== 1) return false;

      var fresh = makeInitialState();
      if (saved.upgrades && typeof saved.upgrades === "object") {
        for (var u = 0; u < pack.upgradeOrder.length; u++) {
          var tid = pack.upgradeOrder[u];
          var maxLvl = pack.upgrades[tid].tiers.length - 1;
          fresh.upgrades[tid] = Math.floor(safeNum(saved.upgrades[tid], 0, 0, maxLvl));
        }
      }
      var maxCap = pack.upgrades.pour.tiers[fresh.upgrades.pour].pitcherCap;
      var maxLem = pack.upgrades.press.tiers[fresh.upgrades.press].maxLemons;

      fresh.cash = safeNum(saved.cash, fresh.cash, 0, 1e9);
      fresh.lifetimeEarned = safeNum(saved.lifetimeEarned, fresh.cash, fresh.cash, 1e9);
      fresh.totalCupsSold = Math.floor(safeNum(saved.totalCupsSold, 0, 0, 1e8));
      fresh.day = Math.floor(safeNum(saved.day, 1, 1, 9999));
      fresh.dayTime = safeNum(saved.dayTime, 0, 0, cfg.dayDurationSec - 0.01);
      fresh.phase = ["morning", "rush", "dusk"].indexOf(saved.phase) >= 0 ? saved.phase : "morning";
      fresh.heatwaveActive = !!saved.heatwaveActive;
      fresh.priceWarActive = !!saved.priceWarActive;
      fresh.criticPenaltyTimer = safeNum(saved.criticPenaltyTimer, 0, 0, cfg.dayDurationSec * 2);
      fresh.criticBuffTimer = safeNum(saved.criticBuffTimer, 0, 0, cfg.dayDurationSec * 2);
      fresh.lemonsCarried = Math.floor(safeNum(saved.lemonsCarried, fresh.lemonsCarried, 0, maxLem));
      fresh.pitcherCups = safeNum(saved.pitcherCups, fresh.pitcherCups, 0, maxCap);
      fresh.pitcherIce = safeNum(saved.pitcherIce, fresh.pitcherIce, 0, 3);
      fresh.sourCupsLeft = Math.floor(safeNum(saved.sourCupsLeft, 0, 0, 6));
      fresh.flyersOnSign = Math.floor(safeNum(saved.flyersOnSign, 0, 0, 2));
      fresh.price = Number(safeNum(saved.price, cfg.defaultPrice, cfg.priceMin, cfg.priceMax).toFixed(2));
      fresh.tartSweet = Math.floor(safeNum(saved.tartSweet, cfg.defaultTartSweet, 1, 5));
      fresh.iceSetting = Math.floor(safeNum(saved.iceSetting, cfg.defaultIceLevel, 0, 3));

      if (saved.unlockedTwists && typeof saved.unlockedTwists === "object") {
        fresh.unlockedTwists = Object.assign({ none: true }, saved.unlockedTwists);
      }
      if (typeof saved.activeTwist === "string" && fresh.unlockedTwists[saved.activeTwist]) {
        fresh.activeTwist = saved.activeTwist;
      }

      if (Array.isArray(saved.pendingOrders)) fresh.pendingOrders = saved.pendingOrders.slice();
      if (Array.isArray(saved.curbBoxes)) fresh.curbBoxes = saved.curbBoxes.slice();
      if (saved.carryingBox && saved.carryingBox.id) fresh.carryingBox = Object.assign({}, saved.carryingBox);

      if (saved.crew && typeof saved.crew === "object") {
        for (var ci = 0; ci < pack.crew.length; ci++) {
          var cm = pack.crew[ci];
          var sc = saved.crew[cm.id];
          if (sc && typeof sc === "object") {
            fresh.crew[cm.id].hired = !!sc.hired;
            fresh.crew[cm.id].energy = safeNum(sc.energy, cm.energyMax, 0, cm.energyMax);
            fresh.crew[cm.id].tiredWarned = !!sc.tiredWarned;
          }
        }
      }

      fresh.franchisePermitOwned = !!saved.franchisePermitOwned;
      fresh.showdownActive = !!saved.showdownActive;
      fresh.showdownTimer = safeNum(saved.showdownTimer, 0, 0, cfg.showdownDurationSec);
      fresh.showdownPlayerCups = Math.floor(safeNum(saved.showdownPlayerCups, 0, 0, 10000));
      fresh.showdownChadCups = Math.floor(safeNum(saved.showdownChadCups, 0, 0, 10000));
      fresh.eraComplete = !!saved.eraComplete;
      fresh.endlessMode = !!saved.endlessMode;
      fresh.rankIndex = Math.floor(safeNum(saved.rankIndex, getRankForEarned(fresh.lifetimeEarned), 0, pack.prestigeRanks.length - 1));
      fresh.maxCombo = Math.floor(safeNum(saved.maxCombo, 0, 0, 10000));

      // Re-sync nextEntityId above any restored order/box ID so no duplicate IDs can ever occur!
      var maxSeen = Math.floor(safeNum(saved.nextEntityId, 1, 1, 1e9));
      maxSeen = extractMaxId(fresh.pendingOrders, maxSeen);
      maxSeen = extractMaxId(fresh.curbBoxes, maxSeen);
      if (fresh.carryingBox) maxSeen = extractMaxId([fresh.carryingBox], maxSeen);
      nextEntityId = maxSeen + 1;

      state = fresh;
      bus.emit("state:loaded", { state: state });
      return true;
    }

    function reset() {
      state = makeInitialState();
      bus.emit("state:reset", { state: state });
      return state;
    }

    return {
      pack: pack,
      bus: bus,
      getState: function () { return state; },
      getUpgradeTierDef: getUpgradeTierDef,
      getTwistDef: getTwistDef,
      getPitcherCap: getPitcherCap,
      getMaxLemons: getMaxLemons,
      getFrontCustomer: getFrontCustomer,
      evaluatePriceReaction: evaluatePriceReaction,
      adjustPrice: adjustPrice,
      adjustTartSweet: adjustTartSweet,
      adjustIceSetting: adjustIceSetting,
      cycleTwist: cycleTwist,
      shakeLemonTree: shakeLemonTree,
      collectNearbyLemons: collectNearbyLemons,
      squeezeLemons: squeezeLemons,
      refillIceAtStand: refillIceAtStand,
      serveFrontCustomer: serveFrontCustomer,
      swatWasp: swatWasp,
      ripFlyer: ripFlyer,
      orderUpgrade: orderUpgrade,
      orderTwist: orderTwist,
      hireCrew: hireCrew,
      highFiveCrew: highFiveCrew,
      pickupCurbBox: pickupCurbBox,
      startBoltIn: startBoltIn,
      advanceBoltCrank: advanceBoltCrank,
      abortBoltIn: abortBoltIn,
      buyFranchisePermit: buyFranchisePermit,
      startShowdown: startShowdown,
      callItEarly: callItEarly,
      spawnCustomer: spawnCustomer,
      step: step,
      serialize: serialize,
      hydrate: hydrate,
      reset: reset
    };
  }

  LE.createEngine = createEngine;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { createEngine: createEngine };
  }
})(typeof window !== "undefined" ? window : globalThis);
