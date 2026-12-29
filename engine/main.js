/* ============================================================================
 * 3D Lemonade Empire — Main Game Bootstrap & Input Controller (engine/main.js)
 * Connects LE.Core, LE.Economy, LE.Scene3D, LE.Minigames, LE.Audio, LE.UI,
 * and the active Era Pack (lemonade-era1).
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = root.LE;
  var PACKS = root.LE_PACKS || {};

  function boot() {
    var pack = LE.Registry.getPack("lemonade-era1");
    if (!pack) throw new Error("Pack lemonade-era1 failed to register");
    var content = PACKS.lemonadeEra1Content || {};

    var fixedSeed = LE.parseUrlSeed();
    var rng = LE.createRNG(fixedSeed || (Date.now() & 0xfffffff));
    var bus = LE.createEventBus();
    var storage = LE.createStorage(pack.saveKey, fixedSeed !== null);

    var engine = LE.createEngine(pack, { rng: rng, bus: bus });
    var saved = storage.load();
    if (saved) engine.hydrate(saved);

    var canvas = document.getElementById("game-canvas");
    var scene3d = LE.createScene3D(canvas, { skipCrane: fixedSeed !== null });
    scene3d.resize();
    root.addEventListener("resize", scene3d.resize);

    var world = PACKS.createEra1World(scene3d, pack);

    // Player physical controller state (walkable driveway, lawn, porch, sidewalk!)
    var player = {
      x: 0.0,
      z: -1.35,
      vx: 0,
      vz: 0,
      facing: 0
    };

    var keys = Object.create(null);
    var autosaveTimer = 0;

    function pickLine(arr, fallback) {
      if (Array.isArray(arr) && arr.length > 0) return rng.pick(arr);
      return fallback || "";
    }

    var minigames = LE.createMinigames({
      onSqueeze: function (perfect) {
        var res = engine.squeezeLemons(perfect, false);
        if (res.ok) {
          world.triggerPressSquash();
          LE.Audio.play("squeeze");
          var pPos = pack.stations.press;
          scene3d.emitBurst(pPos.x, 1.5, pPos.z, 0xffe135, perfect ? 18 : 9, 4.4, 4.8);
          var isNowFull = engine.getState().pitcherCups >= engine.getPitcherCap();
          ui.spawnFloater(
            pPos.x,
            2.1,
            pPos.z,
            isNowFull ? "✨ Pitcher Full! +" + res.gained : ((perfect ? "PERFECT 2x! +" : "+") + res.gained + " cups"),
            perfect || isNowFull ? "floater-combo" : ""
          );
          if (isNowFull) {
            LE.Audio.play("tip");
            res.pitcherFull = true;
          }
          if (perfect) scene3d.addShake(0.14);
        } else {
          if (res.reason === "pitcher_full") {
            LE.Audio.play("tip");
            ui.spawnFloater(player.x, 2.2, player.z, "✨ Pitcher Full!", "floater-tip");
          } else {
            LE.Audio.play("error");
            ui.spawnFloater(player.x, 2.2, player.z, "Need Lemons! Shake Tree", "floater-warn");
          }
        }
        return res;
      },
      onPourComplete: function (perfect, spilled) {
        var res = engine.serveFrontCustomer(perfect, false);
        if (res.ok) {
          LE.Audio.play("pour");
          LE.Audio.play(res.result.tip > 0 ? "tip" : "cash", { combo: res.combo });
          if (perfect) {
            scene3d.punchFov(4.0);
            scene3d.addShake(0.08);
          }
          var jarPos = world.getCashJarWorldPos();
          scene3d.spawnCoinArc(
            res.customer.x, 1.4, res.customer.z,
            jarPos.x, jarPos.y, jarPos.z,
            res.result.tip > 0 ? 5 : 2
          );
          var txt = "+" + LE.Math.formatMoney(res.result.payout)
            + (res.result.tip > 0 ? " (+" + LE.Math.formatMoney(res.result.tip) + " TIP!)" : "");
          ui.spawnFloater(res.customer.x, 2.4, res.customer.z, txt, res.result.tip > 0 ? "floater-tip" : "");

          var barks = content.customerBarks && content.customerBarks[res.customer.typeId];
          if (barks) {
            var line = pickLine(barks[res.result.quality], "");
            if (line) ui.spawnFloater(res.customer.x, 2.85, res.customer.z, '"' + line + '"', "");
          }
        } else {
          LE.Audio.play("error");
          ui.spawnFloater(player.x, 2.2, player.z, res.reason === "empty_pitcher" ? "Pitcher Empty! Squeeze Lemons" : "No Customer Ready", "floater-warn");
        }
        return res;
      },
      onBoltAdvance: function (amount) {
        var res = engine.advanceBoltCrank(amount);
        if (res.tightened) {
          LE.Audio.play("bolt");
          var sl = pack.stations.upgradeSlot;
          scene3d.emitBurst(sl.x, 1.1, sl.z, 0x38bdf8, 12, 4.5, 4.2);
          scene3d.addShake(0.14);
        }
        if (res.complete) {
          LE.Audio.play("fanfare");
          scene3d.emitConfetti(0, 1.4, 0);
          ui.spawnFloater(0, 2.8, 0, "🔧 INSTALLED: " + res.box.name + "!", "floater-combo");
        }
        return res;
      },
      onBoltAbort: function () {
        engine.abortBoltIn();
        LE.Audio.play("click");
      }
    });

    var ui = LE.createUI(engine, scene3d, minigames, content);

    /* ---- EventBus Wiring (Audio, Particles, Speech Bubbles) ---- */
    LE.Audio.setMoodProvider(function () {
      var s = engine.getState();
      return { dusk: s.phase === "dusk", rush: s.rushTimer > 0 || s.showdownActive };
    });

    bus.on("tree:shake", function () {
      world.triggerTreeShake();
      LE.Audio.play("pickup");
      var tp = pack.stations.lemonTree;
      scene3d.emitBurst(tp.x, 2.7, tp.z, 0x4ade80, 10, 3.6, 2.2);
    });

    bus.on("lemons:collected", function (ev) {
      LE.Audio.play("click");
      ui.spawnFloater(player.x, 2.0, player.z, "+" + ev.count + " 🍋", "");
    });

    bus.on("delivery:arrived", function (ev) {
      world.triggerDeliveryVan();
      LE.Audio.play("doorbell");
      var drop = pack.stations.curbDrop;
      scene3d.emitBurst(drop.x, 0.8, drop.z, 0xfacc15, 14, 3.5, 3.8);
      var note = pickLine(content.deliveryNotes, "");
      ui.spawnFloater(drop.x, 1.8, drop.z, "📦 " + ev.box.name + (note ? " — " + note : "!"), "floater-combo");
    });

    bus.on("box:pickup", function () {
      LE.Audio.play("pickup");
      ui.spawnFloater(player.x, 2.4, player.z, "Carry to Glowing Slot behind stand!", "");
    });

    bus.on("rush:start", function () {
      LE.Audio.play("rush");
      scene3d.addShake(0.22);
      scene3d.emitConfetti(0, 2.0, 0);
      ui.spawnFloater(0, 3.2, 0, "⚡ RUSH MODE! +35% CASH!", "floater-combo");
    });

    bus.on("rank:up", function (ev) {
      LE.Audio.play("fanfare");
      scene3d.emitConfetti(player.x, 1.6, player.z);
      var rq = content.rankQuotes && content.rankQuotes[ev.rank.id];
      ui.spawnFloater(player.x, 3.0, player.z, "🏆 RANK UP: " + ev.rank.name + "!", "floater-combo");
      if (rq) ui.showToast("🏆 " + ev.rank.name + ": " + rq, "floater-combo");
    });

    bus.on("radio:bulletin", function (ev) {
      var list = content.radioBulletins && content.radioBulletins[ev.kind];
      if (Array.isArray(list) && list.length > 0) {
        engine.getState().activeRadioText = rng.pick(list);
      }
    });

    bus.on("wasp:spawned", function () {
      LE.Audio.play("wasp");
      var pPos = world.getPitcherWorldPos();
      ui.spawnFloater(pPos.x, 2.5, pPos.z, "🐝 WASP! Click to Swat!", "floater-warn");
    });

    bus.on("wasp:swatted", function (ev) {
      LE.Audio.play("swat");
      scene3d.emitBurst(ev.wasp.x, 1.9, ev.wasp.z, 0xfacc15, 12, 4.2, 3.2);
      ui.spawnFloater(ev.wasp.x, 2.3, ev.wasp.z, "💥 SPLAT!", "floater-tip");
    });

    bus.on("wasp:tainted", function () {
      LE.Audio.play("error");
      ui.spawnFloater(0, 2.4, 0, "🤢 Batch went SOUR! (3 cups)", "floater-warn");
    });

    bus.on("sabotage:flyer", function () {
      LE.Audio.play("wasp");
      var sp = pack.stations.priceSign;
      ui.spawnFloater(sp.x, 2.1, sp.z, "📰 Chad's brother stapled a flyer!", "floater-warn");
    });

    bus.on("sabotage:ripped", function () {
      LE.Audio.play("swat");
      var sp = pack.stations.priceSign;
      scene3d.emitBurst(sp.x, 1.0, sp.z, 0xff5a5f, 12, 4.0, 3.6);
      var line = pickLine(content.chadLines && content.chadLines.flyerRip, "MOM!");
      ui.spawnFloater(sp.x, 2.2, sp.z, '"' + line + '"', "floater-combo");
    });

    bus.on("customer:defected", function (ev) {
      var line = pickLine(content.chadLines && content.chadLines.taunt, "Thanks for the customer!");
      ui.spawnFloater(ev.customer.x, 2.4, ev.customer.z, "😤 Walked to Chad!", "floater-warn");
      if (rng.chance(0.45)) {
        ui.spawnFloater(pack.stations.chadStand.x, 2.8, pack.stations.chadStand.z, 'Chad: "' + line + '"', "floater-warn");
      }
    });

    bus.on("crew:acted", function (ev) {
      var cm = pack.crew.find(function (c) { return c.id === ev.crewId; });
      if (!cm) return;
      var lines = content.crewLines && content.crewLines[ev.crewId] && content.crewLines[ev.crewId].work;
      if (ev.action === "pour") {
        LE.Audio.play("cash");
        var jar = world.getCashJarWorldPos();
        scene3d.spawnCoinArc(0, 1.3, 1.5, jar.x, jar.y, jar.z, 2);
      } else if (ev.action === "swat") {
        LE.Audio.play("swat");
      }
      if (rng.chance(0.42)) {
        ui.spawnFloater(cm.x, 2.3, cm.z, cm.name + ': "' + pickLine(lines, "Got it!") + '"', "");
      }
    });

    bus.on("crew:highfive", function (ev) {
      LE.Audio.play("tip");
      scene3d.emitBurst(ev.def.x, 1.5, ev.def.z, 0x4ade80, 12, 3.8, 3.8);
      var lines = content.crewLines && content.crewLines[ev.crewId] && content.crewLines[ev.crewId].refreshed;
      ui.spawnFloater(ev.def.x, 2.4, ev.def.z, "✋ HIGH-FIVE! " + pickLine(lines, "Refreshed!"), "floater-tip");
    });

    bus.on("showdown:won", function (ev) {
      LE.Audio.play("fanfare");
      scene3d.emitConfetti(0, 2.2, 0);
      ui.showVictoryModal(ev.playerCups, ev.chadCups);
      storage.save(engine.serialize());
    });

    bus.on("showdown:lost", function (ev) {
      LE.Audio.play("error");
      ui.showToast("Showdown ended (" + ev.playerCups + " vs Chad " + ev.chadCups + ") — upgrade & rematch in Shop [B]!", "floater-warn");
    });

    /* ---- Nearest Context Station Detector ---- */
    function getNearestInteractable() {
      var st = engine.getState();
      var best = null;
      var bestDist = Infinity;

      function consider(type, x, z, radius, extra) {
        var d = LE.Math.dist2D(player.x, player.z, x, z);
        if (d <= radius && d < bestDist) {
          bestDist = d;
          best = Object.assign({ type: type, dist: d, x: x, z: z }, extra || {});
        }
      }

      // Tired crew high-five only when genuinely tired (<= 25% energy) so Mia never hijacks E!
      for (var c = 0; c < pack.crew.length; c++) {
        var cm = pack.crew[c];
        if (st.crew[cm.id].hired && st.crew[cm.id].energy <= cm.energyMax * 0.25) {
          consider("crew", cm.x, cm.z, 1.9, { crewId: cm.id, name: cm.name });
        }
      }

      if (st.carryingBox) {
        consider("upgradeSlot", pack.stations.upgradeSlot.x, pack.stations.upgradeSlot.z, 2.3);
      } else {
        if (st.curbBoxes.length > 0) {
          var bx = st.curbBoxes[0];
          consider("curbBox", bx.x, bx.z, 2.3, { box: bx });
        }
        consider("lemonTree", pack.stations.lemonTree.x, pack.stations.lemonTree.z, 2.5);
        consider("press", pack.stations.press.x, pack.stations.press.z, 2.1);
        consider("counter", pack.stations.counter.x, pack.stations.counter.z, 2.3);
        consider("chalkboard", pack.stations.chalkboard.x, pack.stations.chalkboard.z, 1.9);
        consider("priceSign", pack.stations.priceSign.x, pack.stations.priceSign.z, 2.0);
      }

      return best;
    }

    function canStartPourNow() {
      var st = engine.getState();
      if (st.carryingBox || st.standClosedReason) return false;
      var d = LE.Math.dist2D(player.x, player.z, pack.stations.counter.x, pack.stations.counter.z);
      if (d > 2.65) return false;
      return !!engine.getFrontCustomer() && st.pitcherCups >= 1;
    }

    function tryStartPour() {
      var st = engine.getState();
      if (st.carryingBox || st.standClosedReason) return false;
      var d = LE.Math.dist2D(player.x, player.z, pack.stations.counter.x, pack.stations.counter.z);
      if (d > 2.65) return false;
      if (st.pitcherCups < 1) {
        LE.Audio.play("error");
        ui.spawnFloater(player.x, 2.2, player.z, "Pitcher Empty! Squeeze at Press", "floater-warn");
        return false;
      }
      if (!engine.getFrontCustomer()) {
        ui.spawnFloater(player.x, 2.2, player.z, "Waiting for next customer...", "");
        return false;
      }
      minigames.startPour(engine.getUpgradeTierDef("pour").pourTime);
      return true;
    }

    function getContextHint(near) {
      var st = engine.getState();
      if (st.wasps.length > 0 && LE.Math.dist2D(player.x, player.z, 0, 0) <= 3.4) {
        return "🐝 WASP BY PITCHER! Press [E] or Click Wasp to Swat!";
      }
      if (st.carryingBox) {
        return near && near.type === "upgradeSlot"
          ? "[E] Drop & Bolt In: " + st.carryingBox.name + " (Stand goes BRB!)"
          : "📦 Carrying " + st.carryingBox.name + " — bring to glowing blue slot behind stand!";
      }
      if (!near) {
        if (st.curbBoxes.length > 0) return "📦 Box waiting at the curb! Walk left to the curb & press [E]";
        if (st.flyersOnSign > 0) return "📰 Chad's brother put a flyer on your sign! Walk to Sign & press [E]";
        return "";
      }
      switch (near.type) {
        case "lemonTree": return "[E] Shake Lemon Tree (walk through lemons to scoop)";
        case "press": return "[E] Rhythm Squeeze Lemons into Pitcher";
        case "counter":
          if (st.pitcherIce < st.iceSetting - 0.5 && st.pitcherCups > 0) {
            return "[Hold Click / Space] Pour Cup  •  [E] Top Up Fresh Ice";
          }
          return engine.getFrontCustomer()
            ? "[Hold Left Click or Space] Pour Lemonade Cup!"
            : "[E] Counter Ready — Waiting for next customer";
        case "chalkboard": return "[E / Click] Open Recipe Chalkboard (Scroll Tart↔Sweet / Ice / Twist)";
        case "priceSign":
          return st.flyersOnSign > 0
            ? "[E] Rip Chad's Flyer Off Sign!"
            : "[E / Click / Scroll] Adjust Cup Price ($" + st.price.toFixed(2) + ")";
        case "curbBox": return "[E] Pick Up Delivery Box: " + near.box.name;
        case "crew": return "[E] Give " + near.name + " a Lemonade High-Five!";
        default: return "";
      }
    }

    function performPrimaryE() {
      LE.Audio.resume();
      var st = engine.getState();

      if (minigames.getActive() === "squeeze") {
        minigames.triggerSqueezeBeat();
        return;
      }
      if (minigames.getActive() === "bolt") {
        minigames.tapBoltCrank();
        return;
      }

      // Quick swat nearby wasp with E!
      if (st.wasps.length > 0 && LE.Math.dist2D(player.x, player.z, 0, 0) <= 3.5) {
        engine.swatWasp(st.wasps[0].id);
        return;
      }

      var near = getNearestInteractable();
      if (!near) {
        if (canStartPourNow()) tryStartPour();
        return;
      }

      if (near.type === "crew") {
        engine.highFiveCrew(near.crewId);
      } else if (near.type === "upgradeSlot" && st.carryingBox) {
        var res = engine.startBoltIn();
        if (res.ok) minigames.startBolt(res.task);
      } else if (near.type === "curbBox") {
        engine.pickupCurbBox();
      } else if (near.type === "lemonTree") {
        engine.shakeLemonTree();
      } else if (near.type === "press") {
        if (st.pitcherCups >= engine.getPitcherCap()) {
          LE.Audio.play("tip");
          ui.spawnFloater(player.x, 2.2, player.z, "✨ Pitcher is already full!", "floater-tip");
        } else if (st.lemonsCarried < 1) {
          LE.Audio.play("error");
          ui.spawnFloater(player.x, 2.2, player.z, "No lemons! Shake the tree left of stand", "floater-warn");
        } else {
          minigames.startSqueeze(st.upgrades.press || 0);
        }
      } else if (near.type === "counter") {
        var iceRes = engine.refillIceAtStand();
        if (iceRes && iceRes.ok) {
          LE.Audio.play("ice");
          var costTxt = iceRes.cost > 0 ? " (-$" + iceRes.cost.toFixed(2) + ")" : " (Freezer!)";
          ui.spawnFloater(0, 2.1, 0, "🧊 Fresh Ice Added!" + costTxt, "floater-tip");
        } else {
          tryStartPour();
        }
      } else if (near.type === "chalkboard") {
        ui.openStationPopover(ui.getPopoverMode() === "chalkboard" ? null : "chalkboard");
      } else if (near.type === "priceSign") {
        if (st.flyersOnSign > 0) {
          engine.ripFlyer();
        } else {
          ui.openStationPopover(ui.getPopoverMode() === "priceSign" ? null : "priceSign");
        }
      }
    }

    /* ---- Keyboard & Mouse Input ---- */
    root.addEventListener("keydown", function (e) {
      var code = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(code) >= 0) {
        e.preventDefault();
      }
      LE.Audio.resume();

      if (code === "Escape") {
        if (minigames.getActive()) { minigames.cancel(); return; }
        if (ui.isShopOpen()) { ui.setShopOpen(false); return; }
        if (ui.getPopoverMode()) { ui.openStationPopover(null); return; }
        loop.setPaused(!loop.isPaused());
        updateControlButtons();
        return;
      }

      if (code === "KeyB") {
        ui.setShopOpen(!ui.isShopOpen());
        return;
      }
      if (code === "KeyM") {
        LE.Audio.toggleMuted();
        updateControlButtons();
        return;
      }
      if (code === "KeyE" && !e.repeat) {
        performPrimaryE();
        return;
      }
      if (code === "Space" && !e.repeat) {
        if (minigames.getActive() === "squeeze") {
          minigames.triggerSqueezeBeat();
          return;
        }
        tryStartPour();
        return;
      }

      keys[code] = true;
    });

    root.addEventListener("keyup", function (e) {
      keys[e.code] = false;
      if ((e.code === "Space" || e.code === "KeyE") && minigames.getActive() === "pour") {
        minigames.releasePour();
      }
    });

    canvas.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      LE.Audio.resume();
      if (ui.isShopOpen()) return;

      // 1. Check 3D clickables (Wasps first, then Chalkboard, Price Sign, Tree, Press, Counter!)
      var hits = scene3d.pickObjects(e.clientX, e.clientY, world.clickables);
      for (var i = 0; i < hits.length; i++) {
        var obj = hits[i].object;
        while (obj && (!obj.userData || !obj.userData.interactType)) {
          obj = obj.parent;
        }
        if (!obj) continue;
        var it = obj.userData.interactType;
        if (it === "wasp") {
          engine.swatWasp(obj.userData.waspId);
          return;
        }
        if (it === "chalkboard") {
          ui.openStationPopover("chalkboard");
          return;
        }
        if (it === "priceSign") {
          if (engine.getState().flyersOnSign > 0) engine.ripFlyer();
          else ui.openStationPopover("priceSign");
          return;
        }
        if (it === "lemonTree") {
          engine.shakeLemonTree();
          return;
        }
        if (it === "press") {
          if (engine.getState().lemonsCarried > 0) {
            minigames.startSqueeze(engine.getState().upgrades.press || 0);
          } else {
            ui.spawnFloater(player.x, 2.2, player.z, "Shake Lemon Tree first!", "floater-warn");
          }
          return;
        }
        if (it === "crew") {
          engine.highFiveCrew(obj.userData.crewId);
          return;
        }
        if (it === "curbBox") {
          engine.pickupCurbBox();
          return;
        }
        if (it === "counter") {
          tryStartPour();
          return;
        }
      }

      // 2. Otherwise if standing in range of counter, Left-Hold pours!
      if (canStartPourNow()) {
        tryStartPour();
      }
    });

    root.addEventListener("mouseup", function () {
      if (minigames.getActive() === "pour") {
        minigames.releasePour();
      }
    });

    canvas.addEventListener("wheel", function (e) {
      var hits = scene3d.pickObjects(e.clientX, e.clientY, world.clickables);
      for (var i = 0; i < hits.length; i++) {
        var obj = hits[i].object;
        while (obj && (!obj.userData || !obj.userData.interactType)) obj = obj.parent;
        if (!obj) continue;
        var dir = e.deltaY < 0 ? 1 : -1;
        if (obj.userData.interactType === "priceSign") {
          e.preventDefault();
          engine.adjustPrice(dir);
          LE.Audio.play("click");
          ui.spawnFloater(pack.stations.priceSign.x, 1.9, pack.stations.priceSign.z, "$" + engine.getState().price.toFixed(2), "");
          if (ui.getPopoverMode() === "priceSign") ui.renderStationPopover();
          return;
        }
        if (obj.userData.interactType === "chalkboard") {
          e.preventDefault();
          engine.adjustTartSweet(dir);
          LE.Audio.play("click");
          if (ui.getPopoverMode() === "chalkboard") ui.renderStationPopover();
          return;
        }
      }
    }, { passive: false });

    /* ---- Top Bar Action Buttons ---- */
    var btnSleep = document.getElementById("btn-sleep");
    var btnMute = document.getElementById("btn-mute");
    var btnSpeed = document.getElementById("btn-speed");
    var btnPause = document.getElementById("btn-pause");
    var btnReset = document.getElementById("btn-reset");

    function updateControlButtons() {
      if (btnMute) btnMute.textContent = LE.Audio.isMuted() ? "🔇" : "🔊";
      if (btnSpeed) btnSpeed.textContent = loop.getSpeed() > 1 ? "⏩ 2x" : "⏩ 1x";
      if (btnPause) btnPause.textContent = loop.isPaused() ? "▶ Resume" : "⏸";
    }

    if (btnSleep) {
      btnSleep.addEventListener("click", function () {
        LE.Audio.resume();
        var res = engine.callItEarly();
        if (res.ok) {
          LE.Audio.play("rush");
          storage.save(engine.serialize());
        } else {
          LE.Audio.play("error");
          ui.showToast(res.reason, "floater-warn");
        }
      });
    }
    if (btnMute) {
      btnMute.addEventListener("click", function () {
        LE.Audio.toggleMuted();
        updateControlButtons();
      });
    }
    if (btnSpeed) {
      btnSpeed.addEventListener("click", function () {
        loop.setSpeed(loop.getSpeed() > 1 ? 1 : 2);
        updateControlButtons();
      });
    }
    if (btnPause) {
      btnPause.addEventListener("click", function () {
        loop.setPaused(!loop.isPaused());
        updateControlButtons();
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        if (!root.confirm || root.confirm("Start a fresh Era-1 Lemonade Empire save?")) {
          storage.clear();
          engine.reset();
          player.x = 0;
          player.z = -1.35;
          ui.setShopOpen(false);
          ui.openStationPopover(null);
          minigames.cancel();
        }
      });
    }

    /* ---- Walkable Player Movement + Fixed-Timestep Loop ---- */
    function stepPlayer(dt) {
      if (minigames.getActive() === "bolt" || minigames.getActive() === "squeeze") {
        player.vx = 0;
        player.vz = 0;
        return;
      }
      var ix = 0;
      var iz = 0;
      if (keys.KeyW || keys.ArrowUp) iz -= 1;
      if (keys.KeyS || keys.ArrowDown) iz += 1;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;

      var mag = Math.hypot(ix, iz);
      var st = engine.getState();
      var spd = pack.config.playerSpeed * (st.carryingBox ? pack.config.carrySpeedMult : 1.0);
      if (mag > 0.01) {
        ix /= mag;
        iz /= mag;
        player.vx = ix * spd;
        player.vz = iz * spd;
        player.x = LE.Math.clamp(player.x + player.vx * dt, -9.2, 9.2);
        player.z = LE.Math.clamp(player.z + player.vz * dt, -4.0, 5.4);
        // Smooth minimum-penetration-axis collision around stand counter (no snapping!)
        var minX = -2.1, maxX = 2.1, minZ = -0.95, maxZ = 0.95;
        if (player.x > minX && player.x < maxX && player.z > minZ && player.z < maxZ) {
          var penL = player.x - minX;
          var penR = maxX - player.x;
          var penB = player.z - minZ;
          var penF = maxZ - player.z;
          var m = Math.min(penL, penR, penB, penF);
          if (m === penL) player.x = minX;
          else if (m === penR) player.x = maxX;
          else if (m === penB) player.z = minZ;
          else player.z = maxZ;
        }
        player.facing = Math.atan2(ix, iz);
      } else {
        player.vx *= 0.7;
        player.vz *= 0.7;
      }

      // Walk through bounced lemons to scoop them up!
      engine.collectNearbyLemons(player.x, player.z, 1.35);
    }

    var uiAccum = 0;
    var loop = LE.createLoop({
      fixedDt: 1 / 60,
      onStep: function (dt) {
        stepPlayer(dt);
        engine.step(dt);
        minigames.update(dt);
        autosaveTimer += dt;
        if (autosaveTimer >= 12) {
          autosaveTimer = 0;
          storage.save(engine.serialize());
        }
      },
      onRender: function (_alpha, rawDt) {
        var st = engine.getState();
        var dt = rawDt || 0.016;
        scene3d.updateLighting(
          st.dayTime / pack.config.dayDurationSec,
          st.heatwaveActive,
          st.rushTimer > 0,
          st.showdownActive
        );
        scene3d.updateCamera(dt, player.x, player.z, player.vx, player.vz, !!st.carryingBox, st.rushTimer > 0);
        world.sync(st, player, dt);
        scene3d.updateEffects(dt);
        scene3d.render();

        uiAccum += dt;
        if (uiAccum >= 0.05) {
          var near = getNearestInteractable();
          ui.updateHUD(uiAccum, getContextHint(near));
          uiAccum = 0;
        }
      }
    });

    updateControlButtons();
    loop.start();

    // Expose read-only debug handle for headless CI smoke verification
    root.__LE_DEBUG__ = {
      engine: engine,
      player: player,
      minigames: minigames,
      ui: ui
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
