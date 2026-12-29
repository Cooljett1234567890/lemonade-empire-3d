/* ============================================================================
 * 3D Empire Engine — Diegetic HUD, World Popups & Citrus-Express UI (engine/ui.js)
 * Zero opening menu wall; crisp 3D-projected speech/want bubbles + quick popovers.
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = (root.LE = root.LE || {});

  function createUI(engine, scene3d, minigames, content) {
    var pack = engine.pack;
    var fmtMoney = LE.Math.formatMoney;
    var fmtClock = LE.Math.formatClock;

    var el = {
      cash: document.getElementById("hud-cash"),
      rank: document.getElementById("hud-rank"),
      day: document.getElementById("hud-day"),
      clock: document.getElementById("hud-clock"),
      pitcher: document.getElementById("hud-pitcher"),
      lemons: document.getElementById("hud-lemons"),
      scoreYou: document.getElementById("score-you"),
      scoreChad: document.getElementById("score-chad"),
      comboPill: document.getElementById("hud-combo"),
      rushVignette: document.getElementById("rush-vignette"),
      radioBanner: document.getElementById("radio-banner"),
      radioText: document.getElementById("radio-text"),
      showdownBar: document.getElementById("showdown-bar"),
      showdownTimer: document.getElementById("showdown-timer"),
      showdownYou: document.getElementById("showdown-you"),
      showdownChad: document.getElementById("showdown-chad"),
      showdownFill: document.getElementById("showdown-fill"),
      contextPill: document.getElementById("context-pill"),
      worldLayer: document.getElementById("world-overlay"),
      btnSleep: document.getElementById("btn-sleep"),
      btnShop: document.getElementById("btn-shop"),
      btnMute: document.getElementById("btn-mute"),
      btnSpeed: document.getElementById("btn-speed"),
      btnPause: document.getElementById("btn-pause"),
      shopDrawer: document.getElementById("shop-drawer"),
      shopContent: document.getElementById("shop-content"),
      shopClose: document.getElementById("btn-close-shop"),
      stationPopover: document.getElementById("station-popover"),
      miniOverlay: document.getElementById("minigame-overlay"),
      victoryModal: document.getElementById("victory-modal"),
      victoryTitle: document.getElementById("victory-title"),
      victorySub: document.getElementById("victory-sub"),
      victoryStats: document.getElementById("victory-stats")
    };

    var shopOpen = false;
    var activeTab = "upgrades";
    var lastShopSig = "";
    var popoverMode = null; // null | "chalkboard" | "priceSign"
    var floaters = []; // { el, wx, wy, wz, vy, life, maxLife }
    var custBubbles = Object.create(null);
    var crewBubbles = Object.create(null);
    var cache = Object.create(null);
    var toastText = "";
    var toastTimer = 0;

    function setText(key, node, txt) {
      if (!node || cache[key] === txt) return;
      cache[key] = txt;
      node.textContent = txt;
    }

    function spawnFloater(wx, wy, wz, text, cls) {
      if (!el.worldLayer) return;
      var node = document.createElement("div");
      node.className = "world-floater " + (cls || "");
      node.textContent = text;
      el.worldLayer.appendChild(node);
      floaters.push({
        el: node,
        wx: wx,
        wy: wy,
        wz: wz,
        vy: 1.45,
        life: 1.35,
        maxLife: 1.35
      });
    }

    function showToast(text, cls) {
      spawnFloater(0, 3.0, 0, text, cls || "floater-info");
      toastText = text;
      toastTimer = 3.5;
    }

    /* ---- Shop Drawer (Dirty-checked — never destroys buttons 20x/sec!) ---- */
    function isPendingInUI(st, kind, itemId) {
      if (st.pendingOrders.some(function (o) { return o.kind === kind && o.itemId === itemId; })) return true;
      if (st.curbBoxes.some(function (b) { return b.kind === kind && b.itemId === itemId; })) return true;
      if (st.carryingBox && st.carryingBox.kind === kind && st.carryingBox.itemId === itemId) return true;
      if (st.activeBoltTask && st.activeBoltTask.box && st.activeBoltTask.box.kind === kind && st.activeBoltTask.box.itemId === itemId) return true;
      return false;
    }

    function computeShopSignature(st) {
      var upg = pack.upgradeOrder.map(function (id) { return st.upgrades[id] || 0; }).join(",");
      var pend = st.pendingOrders.map(function (o) { return o.id + ":" + Math.ceil(o.remainingSec); }).join(",");
      var crewS = pack.crew.map(function (c) { return (st.crew[c.id].hired ? 1 : 0) + ":" + Math.round(st.crew[c.id].energy); }).join(",");
      return [
        activeTab, Math.floor(st.cash), st.day, upg, pend,
        st.curbBoxes.length, st.carryingBox ? st.carryingBox.id : "",
        st.activeBoltTask ? st.activeBoltTask.box.id : "",
        Object.keys(st.unlockedTwists).length,
        st.franchisePermitOwned ? 1 : 0, st.showdownActive ? 1 : 0, st.eraComplete ? 1 : 0,
        crewS
      ].join("|");
    }

    function setShopOpen(open) {
      shopOpen = !!open;
      if (el.shopDrawer) {
        el.shopDrawer.classList.toggle("hidden", !shopOpen);
      }
      if (shopOpen) {
        lastShopSig = "";
        popoverMode = null;
        if (el.stationPopover) el.stationPopover.classList.add("hidden");
        renderShop(true);
      }
    }

    function renderShop(force) {
      if (!shopOpen || !el.shopContent) return;
      var st = engine.getState();
      var sig = computeShopSignature(st);
      if (!force && sig === lastShopSig) return;
      lastShopSig = sig;
      var html = "";
      var permitCost = pack.config.franchisePermitCost;
      var sdRatio = (pack.winCondition && pack.winCondition.showdownRatio) || pack.config.showdownRatioTarget || 2;

      // Franchise Permit Banner (Era Climax!)
      if (!st.franchisePermitOwned) {
        var canBuyPermit = st.cash >= permitCost;
        html += '<div class="permit-card">'
          + '<div class="permit-title">🏆 City Franchise Permit — Era-' + pack.era + ' Climax</div>'
          + '<div class="permit-desc">Unlocks the 3-min Sunset Block Party Showdown! Outsell rival ' + sdRatio + ':1 to win.</div>'
          + '<button class="btn-buy ' + (canBuyPermit ? "ready" : "locked") + '" data-action="permit">'
          + (canBuyPermit ? "Buy Permit (" + fmtMoney(permitCost) + ") & Start Showdown!" : "Need " + fmtMoney(permitCost) + " (" + fmtMoney(st.cash) + " / " + fmtMoney(permitCost) + ")")
          + '</button></div>';
      } else if (!st.eraComplete && !st.showdownActive) {
        html += '<div class="permit-card">'
          + '<div class="permit-title">🔥 Rematch: Block Party Showdown</div>'
          + '<button class="btn-buy ready" data-action="rematch">Start 3-Min Showdown!</button></div>';
      }

      // Tabs
      html += '<div class="shop-tabs">'
        + '<button class="tab ' + (activeTab === "upgrades" ? "active" : "") + '" data-tab="upgrades">🔧 Upgrades</button>'
        + '<button class="tab ' + (activeTab === "twists" ? "active" : "") + '" data-tab="twists">🍓 Twists</button>'
        + '<button class="tab ' + (activeTab === "crew" ? "active" : "") + '" data-tab="crew">🤝 Crew</button>'
        + '</div>';

      if (activeTab === "upgrades") {
        for (var i = 0; i < pack.upgradeOrder.length; i++) {
          var treeId = pack.upgradeOrder[i];
          var tree = pack.upgrades[treeId];
          var curLvl = st.upgrades[treeId] || 0;
          var maxLvl = tree.tiers.length - 1;
          var curDef = tree.tiers[curLvl];
          var nextDef = tree.tiers[curLvl + 1];
          var pending = isPendingInUI(st, "upgrade", treeId);

          html += '<div class="shop-item">'
            + '<div class="shop-item-head"><span>' + tree.icon + ' ' + tree.name + ' <small>Lv.' + curLvl + '/' + maxLvl + '</small></span>'
            + '<span class="tier-cur">' + curDef.name + '</span></div>';

          if (!nextDef) {
            html += '<div class="shop-item-desc">MAXED OUT — ' + curDef.desc + '</div>';
          } else {
            var affordable = st.cash >= nextDef.price && !pending;
            html += '<div class="shop-item-desc">Next: <b>' + nextDef.name + '</b> — ' + nextDef.desc + '</div>'
              + '<button class="btn-buy ' + (affordable ? "ready" : "locked") + '" data-action="upgrade" data-id="' + treeId + '">'
              + (pending ? "📦 Box In Transit / Installing" : "Order Box · " + fmtMoney(nextDef.price))
              + '</button>';
          }
          html += '</div>';
        }
      } else if (activeTab === "twists") {
        for (var t = 1; t < pack.twists.length; t++) {
          var tw = pack.twists[t];
          var owned = !!st.unlockedTwists[tw.id];
          var tPend = isPendingInUI(st, "twist", tw.id);
          var copy = content && content.twistCopy && content.twistCopy[tw.id];
          html += '<div class="shop-item">'
            + '<div class="shop-item-head"><span>✨ ' + tw.name + '</span><span class="tier-cur">+' + fmtMoney(tw.valueAdd) + '/cup</span></div>'
            + '<div class="shop-item-desc">' + (copy ? copy.tagline + (copy.flavorNote ? " — " + copy.flavorNote : "") : "Surfers love twists! +" + Math.round((tw.tipMult - 1) * 100) + "% tips.") + '</div>'
            + '<button class="btn-buy ' + (owned ? "owned" : st.cash >= tw.price && !tPend ? "ready" : "locked") + '" data-action="twist" data-id="' + tw.id + '">'
            + (owned ? "✓ Unlocked (Pick on Chalkboard)" : tPend ? "📦 Box On The Way / Installing" : "Order Twist Box · " + fmtMoney(tw.price))
            + '</button></div>';
        }
      } else if (activeTab === "crew") {
        for (var c = 0; c < pack.crew.length; c++) {
          var cm = pack.crew[c];
          var slot = st.crew[cm.id];
          var dayOk = st.day >= cm.unlockDay;
          var canHire = !slot.hired && dayOk && st.cash >= cm.price;
          html += '<div class="shop-item">'
            + '<div class="shop-item-head"><span>🤝 ' + cm.name + '</span><span class="tier-cur">' + cm.role + '</span></div>'
            + '<div class="shop-item-desc">' + cm.desc + '</div>'
            + '<button class="btn-buy ' + (slot.hired ? "owned" : canHire ? "ready" : "locked") + '" data-action="crew" data-id="' + cm.id + '">'
            + (slot.hired ? "✓ Hired (Energy " + Math.round((slot.energy / cm.energyMax) * 100) + "%)" : !dayOk ? "Unlocks Day " + cm.unlockDay : "Hire · " + fmtMoney(cm.price))
            + '</button></div>';
        }
      }

      // Pending deliveries footer
      if (st.pendingOrders.length > 0 || st.curbBoxes.length > 0) {
        html += '<div class="delivery-status">';
        for (var p = 0; p < st.pendingOrders.length; p++) {
          var po = st.pendingOrders[p];
          html += '<div>🚐 ' + po.name + ' arriving in ' + Math.ceil(po.remainingSec) + 's</div>';
        }
        if (st.curbBoxes.length > 0) {
          html += '<div class="curb-ready">📦 ' + st.curbBoxes.length + ' box(es) waiting at the curb — walk over & press E!</div>';
        }
        html += '</div>';
      }

      el.shopContent.innerHTML = html;
    }

    /* ---- Diegetic Station Popover (Chalkboard / Price Sign — Scroll OR Click!) ---- */
    function openStationPopover(mode) {
      popoverMode = mode;
      if (!el.stationPopover) return;
      if (!mode) {
        el.stationPopover.classList.add("hidden");
        return;
      }
      el.stationPopover.classList.remove("hidden");
      renderStationPopover();
    }

    function renderStationPopover() {
      if (!popoverMode || !el.stationPopover) return;
      var st = engine.getState();
      if (popoverMode === "chalkboard") {
        var labels = ["", "1 · Very Tart", "2 · Zingy", "3 · Exact Balance", "4 · Sweet", "5 · Candy Sweet"];
        var cubes = st.iceSetting > 0 ? "🧊".repeat(st.iceSetting) : "No Ice";
        el.stationPopover.innerHTML =
          '<div class="pop-head"><span>📋 Recipe Chalkboard</span><button class="pop-x" data-pop="close">✕</button></div>'
          + '<div class="pop-row" data-wheel="tart"><span>Tart ↔ Sweet</span><div class="pop-ctrl"><button data-pop="tart-">-</button><b>' + labels[st.tartSweet] + '</b><button data-pop="tart+">+</button></div></div>'
          + '<div class="pop-row" data-wheel="ice"><span>Ice Cubes</span><div class="pop-ctrl"><button data-pop="ice-">-</button><b>' + cubes + '</b><button data-pop="ice+">+</button></div></div>'
          + '<div class="pop-row" data-wheel="twist"><span>Flavor Twist</span><div class="pop-ctrl"><button data-pop="twist-">◀</button><b>' + engine.getTwistDef(st.activeTwist).name + '</b><button data-pop="twist+">▶</button></div></div>'
          + '<div class="pop-hint">Tip: Hover any row & scroll wheel, or click +/-</div>';
      } else if (popoverMode === "priceSign") {
        el.stationPopover.innerHTML =
          '<div class="pop-head"><span>🪧 Sidewalk Price Sign</span><button class="pop-x" data-pop="close">✕</button></div>'
          + '<div class="pop-row" data-wheel="price"><span>Cup Price</span><div class="pop-ctrl"><button data-pop="price-">-$0.25</button><b class="big-price">$' + st.price.toFixed(2) + '</b><button data-pop="price+">+$0.25</button></div></div>'
          + (st.flyersOnSign > 0 ? '<button class="btn-buy ready" data-pop="rip">Rip Chad\'s Flyer Off! (-25% traffic)</button>' : '')
          + '<div class="pop-hint">Scroll anywhere on sign or click to tune ($0.50–$8.00)</div>';
      }
    }

    /* ---- Minigame Floating Overlay (Mounted ONCE, Mutated at 60fps — Zero Dropped Clicks!) ---- */
    var lastMiniMode = null;
    var miniDom = {};

    function updateMinigameFrame() {
      if (!el.miniOverlay) return;
      var mode = minigames.getActive();
      if (!mode) {
        if (lastMiniMode !== null) {
          el.miniOverlay.classList.add("hidden");
          el.miniOverlay.innerHTML = "";
          miniDom = {};
          lastMiniMode = null;
        }
        return;
      }

      if (mode !== lastMiniMode) {
        el.miniOverlay.classList.remove("hidden");
        if (mode === "squeeze") {
          el.miniOverlay.innerHTML =
            '<div class="mini-card mini-squeeze">'
            + '<div class="mini-title">🍋 RHYTHM SQUEEZE</div>'
            + '<div class="squeeze-arena">'
            + '<div class="squeeze-target" id="mg-sq-target"></div>'
            + '<div class="squeeze-ring" id="mg-sq-ring"></div>'
            + '<div class="squeeze-center">🍋</div>'
            + '</div>'
            + '<div class="mini-sub" id="mg-sq-sub">Click or press E on the glowing gold ring for 2x yield!</div>'
            + '<button class="btn-mini-close" data-mini="cancel">Done [Esc]</button>'
            + '</div>';
          miniDom.target = document.getElementById("mg-sq-target");
          miniDom.ring = document.getElementById("mg-sq-ring");
          miniDom.sub = document.getElementById("mg-sq-sub");
        } else if (mode === "pour") {
          var pr0 = minigames.getPour();
          var bandBottom = Math.round((pr0.sweetMin / 1.12) * 100);
          var bandHeight = Math.max(10, Math.round(((pr0.sweetMax - pr0.sweetMin) / 1.12) * 100));
          el.miniOverlay.innerHTML =
            '<div class="mini-card mini-pour">'
            + '<div class="mini-title">🫗 HOLD TO POUR — RELEASE IN GOLD!</div>'
            + '<div class="pour-cup">'
            + '<div class="pour-sweet-band" style="bottom:' + bandBottom + '%;height:' + bandHeight + '%"></div>'
            + '<div class="pour-liquid" id="mg-pr-liq" style="height:0%"></div>'
            + '</div>'
            + '<div class="mini-sub">Release mouse or Space on the fill line for Combo!</div>'
            + '</div>';
          miniDom.liq = document.getElementById("mg-pr-liq");
        } else if (mode === "bolt") {
          var bt0 = minigames.getBolt();
          el.miniOverlay.innerHTML =
            '<div class="mini-card mini-bolt" id="bolt-crank-pad">'
            + '<div class="mini-title">🔧 BOLT IN: ' + bt0.boxName + '</div>'
            + '<div class="mini-warn">⚠️ STAND BRB! Customers may walk to Chad!</div>'
            + '<div class="bolt-wheel" id="mg-bt-wheel">⚙️</div>'
            + '<div class="bolt-dots" id="mg-bt-dots"></div>'
            + '<div class="mini-sub">Swirl mouse in circles OR click / press E rapidly!</div>'
            + '<button class="btn-mini-close" data-mini="cancel">Cancel [Esc]</button>'
            + '</div>';
          miniDom.wheel = document.getElementById("mg-bt-wheel");
          miniDom.dots = document.getElementById("mg-bt-dots");
          miniDom.lastBolts = -1;
        }
        lastMiniMode = mode;
      }

      // 60fps direct style mutations (zero innerHTML churn!)
      if (mode === "squeeze" && miniDom.ring) {
        var sq = minigames.getSqueeze();
        var ringSize = Math.round(132 - sq.phase * 86);
        var inSweet = sq.phase >= 0.7 && sq.phase <= 0.94;
        miniDom.ring.style.width = ringSize + "px";
        miniDom.ring.style.height = ringSize + "px";
        miniDom.target.classList.toggle("lit", inSweet);
        var txt = sq.flashTimer > 0 ? sq.lastResult : "Click or press E on the glowing gold ring for 2x yield!";
        if (miniDom.sub.textContent !== txt) miniDom.sub.textContent = txt;
      } else if (mode === "pour" && miniDom.liq) {
        var pr = minigames.getPour();
        var pct = Math.min(100, (pr.fill / 1.12) * 100);
        var inZone = pr.fill >= pr.sweetMin && pr.fill <= pr.sweetMax;
        miniDom.liq.style.height = pct.toFixed(1) + "%";
        miniDom.liq.classList.toggle("perfect", inZone);
      } else if (mode === "bolt" && miniDom.wheel) {
        var bt = minigames.getBolt();
        var deg = Math.round((bt.wheelAngle * 180) / Math.PI);
        miniDom.wheel.style.transform = "rotate(" + deg + "deg)";
        if (miniDom.lastBolts !== bt.boltsDone) {
          miniDom.lastBolts = bt.boltsDone;
          var dots = "";
          for (var i = 0; i < bt.boltsNeeded; i++) {
            dots += '<span class="bolt-dot ' + (i < bt.boltsDone ? "done" : "") + '">🔩</span>';
          }
          miniDom.dots.innerHTML = dots + ' (' + bt.boltsDone + '/' + bt.boltsNeeded + ')';
        }
      }
    }

    /* ---- Victory / Era-1 Complete Modal ---- */
    function showVictoryModal(playerCups, chadCups) {
      if (!el.victoryModal) return;
      var st = engine.getState();
      el.victoryTitle.textContent = pack.winCondition.title;
      el.victorySub.textContent = pack.winCondition.subtitle;
      el.victoryStats.innerHTML =
        '<div><span>Showdown Score</span><b>You ' + playerCups + ' vs Chad ' + chadCups + '</b></div>'
        + '<div><span>Lifetime Earned</span><b>' + fmtMoney(st.lifetimeEarned) + '</b></div>'
        + '<div><span>Total Cups Poured</span><b>' + st.totalCupsSold + '</b></div>'
        + '<div><span>Best Pour Combo</span><b>x' + st.maxCombo + '</b></div>'
        + '<div><span>Days Played</span><b>Day ' + st.day + '</b></div>'
        + '<div class="next-era-hook">🌴 Next Expansion Ready: ' + pack.nextEraTeaser + '</div>';
      el.victoryModal.classList.remove("hidden");
    }

    /* ---- Update 3D-Projected Customer & Crew Bubbles + Floaters ---- */
    function updateWorldOverlays(dt, contextHint) {
      if (!el.worldLayer) return;
      var st = engine.getState();

      // Context prompt pill
      if (el.contextPill) {
        if (contextHint && !shopOpen && !minigames.getActive()) {
          el.contextPill.textContent = contextHint;
          el.contextPill.classList.remove("hidden");
        } else {
          el.contextPill.classList.add("hidden");
        }
      }

      // Customer bubbles (Want + Price Reaction + Draining Lemon Patience)
      var seenCust = Object.create(null);
      for (var i = 0; i < st.customers.length; i++) {
        var c = st.customers[i];
        if (c.state === "leaving") continue;
        seenCust[c.id] = true;
        var b = custBubbles[c.id];
        if (!b) {
          b = document.createElement("div");
          b.className = "cust-bubble";
          el.worldLayer.appendChild(b);
          custBubbles[c.id] = b;
        }
        var p = scene3d.projectToScreen(c.x, 2.25, c.z);
        if (!p.visible) {
          b.style.display = "none";
          continue;
        }
        b.style.display = "flex";
        b.style.left = p.x.toFixed(1) + "px";
        b.style.top = p.y.toFixed(1) + "px";

        var patPct = Math.max(0, Math.min(100, Math.round((c.patience / c.maxPatience) * 100)));
        if (c.state === "defecting") {
          b.innerHTML = '<span class="bubble-defect">😤 Going to Chad!</span>';
        } else if (c.state === "passing") {
          b.innerHTML = '<span class="bubble-pricey">' + c.priceIcon + ' Too pricey!</span>';
        } else {
          b.innerHTML = '<span class="bubble-want">' + c.wantLabel + ' ' + c.priceIcon + '</span>'
            + '<span class="patience-bar"><i style="width:' + patPct + '%"></i></span>';
        }
      }
      for (var cid in custBubbles) {
        if (!seenCust[cid]) {
          custBubbles[cid].remove();
          delete custBubbles[cid];
        }
      }

      // Tired crew high-five badges
      var seenCrew = Object.create(null);
      for (var ci = 0; ci < pack.crew.length; ci++) {
        var cm = pack.crew[ci];
        var slot = st.crew[cm.id];
        if (!slot.hired || slot.energy > 12) continue;
        seenCrew[cm.id] = true;
        var cb = crewBubbles[cm.id];
        if (!cb) {
          cb = document.createElement("div");
          cb.className = "crew-tired-bubble";
          el.worldLayer.appendChild(cb);
          crewBubbles[cm.id] = cb;
        }
        var cp = scene3d.projectToScreen(cm.x, 2.2, cm.z);
        if (!cp.visible) {
          cb.style.display = "none";
          continue;
        }
        cb.style.display = "block";
        cb.style.left = cp.x.toFixed(1) + "px";
        cb.style.top = cp.y.toFixed(1) + "px";
        cb.textContent = slot.energy <= 0 ? "✋ High-Five " + cm.name + " [E]!" : "😮‍💨 " + cm.name + " tired";
      }
      for (var crid in crewBubbles) {
        if (!seenCrew[crid]) {
          crewBubbles[crid].remove();
          delete crewBubbles[crid];
        }
      }

      // Floating text popups
      for (var f = floaters.length - 1; f >= 0; f--) {
        var fl = floaters[f];
        fl.life -= dt;
        fl.wy += fl.vy * dt;
        if (fl.life <= 0) {
          fl.el.remove();
          floaters.splice(f, 1);
          continue;
        }
        var fp = scene3d.projectToScreen(fl.wx, fl.wy, fl.wz);
        if (!fp.visible) {
          fl.el.style.display = "none";
          continue;
        }
        fl.el.style.display = "block";
        fl.el.style.left = fp.x.toFixed(1) + "px";
        fl.el.style.top = fp.y.toFixed(1) + "px";
        fl.el.style.opacity = Math.min(1, fl.life / 0.45).toFixed(2);
      }
    }

    /* ---- Main Throttled HUD Refresh ---- */
    function updateHUD(dt, contextHint) {
      var st = engine.getState();
      var cap = engine.getPitcherCap();
      var maxL = engine.getMaxLemons();
      var rank = pack.prestigeRanks[st.rankIndex] || pack.prestigeRanks[0];

      setText("cash", el.cash, fmtMoney(st.cash));
      setText("rank", el.rank, rank.name);
      setText("day", el.day, "Day " + st.day + (st.heatwaveActive ? " 🔥 HEATWAVE" : ""));
      setText("clock", el.clock, fmtClock(st.dayTime / pack.config.dayDurationSec) + " · " + st.phase.toUpperCase());
      setText("pitcher", el.pitcher, Math.floor(st.pitcherCups) + "/" + cap + " cups · " + "🧊".repeat(Math.round(st.pitcherIce)));
      setText("lemons", el.lemons, "🍋 " + st.lemonsCarried + "/" + maxL);
      setText("scoreYou", el.scoreYou, String(st.playerCupsToday));
      setText("scoreChad", el.scoreChad, String(st.chadCupsToday));

      if (el.comboPill) {
        var rushNeed = pack.config.rushComboThreshold || 5;
        if (st.rushTimer > 0) {
          el.comboPill.textContent = "⚡ RUSH MODE (" + Math.ceil(st.rushTimer) + "s)";
          el.comboPill.className = "hud-pill combo-rush";
        } else if (st.combo >= 2) {
          el.comboPill.textContent = "🔥 Combo x" + st.combo + "/" + rushNeed;
          el.comboPill.className = "hud-pill combo-active";
        } else {
          el.comboPill.className = "hud-pill hidden";
        }
      }

      if (el.rushVignette) {
        el.rushVignette.classList.toggle("active", st.rushTimer > 0);
      }

      if (el.btnSleep) {
        var canSleep = st.phase === "dusk" && !st.showdownActive;
        el.btnSleep.classList.toggle("pulse", canSleep);
        el.btnSleep.disabled = !canSleep;
        el.btnSleep.style.opacity = canSleep ? "1" : "0.52";
        el.btnSleep.textContent = canSleep ? "🌅 Call It Early (Heatwave!)" : "🌙 Call It Early (Dusk)";
      }

      // Car radio 10s advance banner OR toast banner (with dedicated timer!)
      if (toastTimer > 0) toastTimer = Math.max(0, toastTimer - dt);
      if (el.radioBanner && el.radioText) {
        if (st.activeRadioTimer > 0 && st.activeRadioText) {
          setText("radio", el.radioText, st.activeRadioText);
          el.radioBanner.classList.remove("hidden");
        } else if (toastTimer > 0 && toastText) {
          setText("radio", el.radioText, toastText);
          el.radioBanner.classList.remove("hidden");
        } else {
          el.radioBanner.classList.add("hidden");
        }
      }

      // Block Party Showdown live split counter
      if (el.showdownBar) {
        el.showdownBar.classList.toggle("hidden", !st.showdownActive);
        if (st.showdownActive) {
          var mins = Math.floor(st.showdownTimer / 60);
          var secs = Math.floor(st.showdownTimer % 60);
          var sdRatio = (pack.winCondition && pack.winCondition.showdownRatio) || pack.config.showdownRatioTarget || 2;
          setText("sdT", el.showdownTimer, mins + ":" + (secs < 10 ? "0" : "") + secs);
          setText("sdY", el.showdownYou, String(st.showdownPlayerCups));
          setText("sdC", el.showdownChad, String(st.showdownChadCups));
          var ratio = st.showdownPlayerCups / Math.max(1, st.showdownChadCups * sdRatio);
          el.showdownFill.style.width = Math.min(100, Math.round(ratio * 100)) + "%";
        }
      }

      updateWorldOverlays(dt, contextHint);
      if (shopOpen) renderShop(false);
    }

    /* ---- Wire DOM Click & Scroll Events ---- */
    if (el.btnShop) {
      el.btnShop.addEventListener("click", function () {
        LE.Audio.resume();
        setShopOpen(!shopOpen);
      });
    }
    if (el.shopClose) {
      el.shopClose.addEventListener("click", function () { setShopOpen(false); });
    }
    if (el.shopContent) {
      el.shopContent.addEventListener("click", function (e) {
        var tabBtn = e.target.closest("[data-tab]");
        if (tabBtn) {
          activeTab = tabBtn.getAttribute("data-tab");
          LE.Audio.play("click");
          renderShop(true);
          return;
        }
        var buyBtn = e.target.closest("[data-action]");
        if (!buyBtn) return;
        var act = buyBtn.getAttribute("data-action");
        var id = buyBtn.getAttribute("data-id");
        var res;
        if (act === "upgrade") res = engine.orderUpgrade(id);
        else if (act === "twist") res = engine.orderTwist(id);
        else if (act === "crew") res = engine.hireCrew(id);
        else if (act === "permit") {
          res = engine.buyFranchisePermit();
          if (res.ok) setShopOpen(false);
        } else if (act === "rematch") {
          engine.startShowdown();
          setShopOpen(false);
          res = { ok: true };
        }
        if (res && res.ok) {
          LE.Audio.play("cash");
        } else {
          LE.Audio.play("error");
          if (res && res.reason) showToast(res.reason, "floater-warn");
        }
        renderShop(true);
      });
    }

    if (el.stationPopover) {
      el.stationPopover.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-pop]");
        if (!btn) return;
        var act = btn.getAttribute("data-pop");
        if (act === "close") { openStationPopover(null); return; }
        if (act === "tart-") engine.adjustTartSweet(-1);
        else if (act === "tart+") engine.adjustTartSweet(1);
        else if (act === "ice-") engine.adjustIceSetting(-1);
        else if (act === "ice+") engine.adjustIceSetting(1);
        else if (act === "twist-") engine.cycleTwist(-1);
        else if (act === "twist+") engine.cycleTwist(1);
        else if (act === "price-") engine.adjustPrice(-1);
        else if (act === "price+") engine.adjustPrice(1);
        else if (act === "rip") engine.ripFlyer();
        LE.Audio.play("click");
        renderStationPopover();
      });
      el.stationPopover.addEventListener("wheel", function (e) {
        var row = e.target.closest("[data-wheel]");
        if (!row) return;
        e.preventDefault();
        var dir = e.deltaY < 0 ? 1 : -1;
        var kind = row.getAttribute("data-wheel");
        if (kind === "tart") engine.adjustTartSweet(dir);
        else if (kind === "ice") engine.adjustIceSetting(dir);
        else if (kind === "twist") engine.cycleTwist(dir);
        else if (kind === "price") engine.adjustPrice(dir);
        LE.Audio.play("click");
        renderStationPopover();
      }, { passive: false });
    }

    if (el.miniOverlay) {
      el.miniOverlay.addEventListener("click", function (e) {
        if (e.target.closest("[data-mini='cancel']")) {
          minigames.cancel();
          return;
        }
        if (minigames.getActive() === "squeeze") {
          minigames.triggerSqueezeBeat();
        } else if (minigames.getActive() === "bolt") {
          minigames.tapBoltCrank();
        }
      });
      el.miniOverlay.addEventListener("mousemove", function (e) {
        if (minigames.getActive() !== "bolt") return;
        var pad = document.getElementById("bolt-crank-pad");
        if (!pad) return;
        var r = pad.getBoundingClientRect();
        minigames.feedBoltPointer(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      });
    }

    var btnEndless = document.getElementById("btn-endless");
    if (btnEndless) {
      btnEndless.addEventListener("click", function () {
        engine.getState().endlessMode = true;
        el.victoryModal.classList.add("hidden");
      });
    }

    return {
      updateHUD: updateHUD,
      updateMinigameFrame: updateMinigameFrame,
      spawnFloater: spawnFloater,
      showToast: showToast,
      setShopOpen: setShopOpen,
      isShopOpen: function () { return shopOpen; },
      openStationPopover: openStationPopover,
      getPopoverMode: function () { return popoverMode; },
      renderStationPopover: renderStationPopover,
      showVictoryModal: showVictoryModal
    };
  }

  LE.createUI = createUI;
})(typeof window !== "undefined" ? window : globalThis);
