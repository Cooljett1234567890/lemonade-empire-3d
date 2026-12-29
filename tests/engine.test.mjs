import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const LE = require("../engine/core.js");
const { createEngine } = require("../engine/economy.js");
const { createMinigames } = require("../engine/minigames.js");
const manifest = require("../packs/lemonade-era1/manifest.js");
const content = require("../packs/lemonade-era1/content.js");

test("Pack registry validates Era-1 manifest and rejects incomplete packs", () => {
  assert.deepEqual(LE.Registry.validatePack(manifest), []);
  const badErrors = LE.Registry.validatePack({ id: "broken", title: "Bad", era: 2 });
  assert.ok(badErrors.length >= 4, "Incomplete packs must fail validation");

  // Verify every customer archetype in manifest has matching barks in content
  for (const typeId of Object.keys(manifest.customers)) {
    assert.ok(content.customerBarks[typeId]?.love?.length > 0, `Missing love barks for ${typeId}`);
    assert.ok(content.customerBarks[typeId]?.defect?.length > 0, `Missing defect barks for ${typeId}`);
  }
});

test("Core tactile loop: shake -> scoop -> perfect squeeze -> Rush Mode -> clean reset", () => {
  const engine = createEngine(manifest, { seed: 101 });
  const st = engine.getState();
  const initialLemons = st.lemonsCarried;

  assert.equal(engine.shakeLemonTree().ok, true);
  for (let i = 0; i < 90; i++) engine.step(1 / 60);
  const tree = manifest.stations.lemonTree;
  assert.ok(engine.collectNearbyLemons(tree.x, tree.z, 3.0) >= 1);
  assert.ok(st.lemonsCarried > initialLemons);

  st.pitcherCups = 0;
  const sq = engine.squeezeLemons(true, false);
  assert.equal(sq.ok, true);
  assert.equal(sq.gained, 6);

  for (let c = 0; c < 5; c++) {
    st.pitcherCups = 8;
    const cust = engine.spawnCustomer("jogger");
    cust.state = "waiting";
    assert.equal(engine.serveFrontCustomer(true, false).ok, true);
  }
  assert.equal(st.combo, 5);
  assert.ok(st.rushTimer > 0);

  st.rushTimer = 0.05;
  engine.step(0.1);
  assert.equal(st.rushTimer, 0);
  assert.equal(st.combo, 0, "Combo must reset when Rush Mode ends");
});

test("Ice refill rejects when player cannot afford cost and succeeds with cash", () => {
  const engine = createEngine(manifest, { seed: 150 });
  const st = engine.getState();
  st.cash = 0;
  st.pitcherIce = 0;
  st.iceSetting = 3;

  const fail = engine.refillIceAtStand();
  assert.equal(fail.ok, false);
  assert.equal(fail.reason, "insufficient_funds");
  assert.equal(st.pitcherIce, 0, "Must not grant free ice when cash is $0");

  st.cash = 5;
  const ok = engine.refillIceAtStand();
  assert.equal(ok.ok, true);
  assert.equal(st.pitcherIce, 3);
  assert.equal(st.cash, 3.5);
});

test("Food Critic rewards exact 3 balance with x5 tip and punishes mismatch", () => {
  const engine = createEngine(manifest, { seed: 202 });
  const st = engine.getState();
  st.tartSweet = 3;
  st.pitcherIce = 3;
  st.price = 2.0;

  const critic1 = engine.spawnCustomer("critic");
  critic1.state = "waiting";
  const good = engine.serveFrontCustomer(true, false);
  assert.equal(good.result.criticEvent, "good");
  assert.equal(good.result.tip, 8.0);
  assert.ok(st.criticBuffTimer > 0);

  st.tartSweet = 5;
  const critic2 = engine.spawnCustomer("critic");
  critic2.state = "waiting";
  const bad = engine.serveFrontCustomer(true, false);
  assert.equal(bad.result.criticEvent, "bad");
  assert.equal(bad.result.tip, 0);
  assert.ok(st.criticPenaltyTimer > 0);
});

test("Delivery -> curb pickup -> Bolt-In BRB -> minigame cannot overwrite active bolt", () => {
  const engine = createEngine(manifest, { seed: 303 });
  const st = engine.getState();
  st.cash = 100;

  assert.equal(engine.orderUpgrade("press").ok, true);
  for (let i = 0; i < 16; i++) engine.step(1.0);
  assert.equal(st.curbBoxes.length, 1);
  assert.equal(engine.pickupCurbBox().ok, true);

  const start = engine.startBoltIn();
  assert.equal(start.ok, true);
  assert.equal(st.standClosedReason, "bolt");

  // Minigame lock: cannot overwrite active bolt with squeeze or pour!
  const mg = createMinigames({});
  assert.equal(mg.startBolt(start.task), true);
  assert.equal(mg.startSqueeze(0), false, "Must not overwrite active bolt minigame");
  assert.equal(mg.startPour(1.0), false, "Must not overwrite active bolt minigame");
  assert.equal(mg.getActive(), "bolt");

  const cust = engine.spawnCustomer("jogger");
  cust.state = "waiting";
  assert.equal(engine.serveFrontCustomer(true, false).reason, "stand_closed");

  assert.equal(engine.advanceBoltCrank(1.05).complete, false);
  assert.equal(engine.advanceBoltCrank(1.05).complete, false);
  assert.equal(engine.advanceBoltCrank(1.05).complete, true);
  assert.equal(st.standClosedReason, null);
  assert.equal(st.upgrades.press, 1);
});

test("Call It Early gates on Dusk, cleans transient hazards, melts ice, and triggers Heatwave", () => {
  const engine = createEngine(manifest, { seed: 404 });
  const st = engine.getState();
  st.cash = 200;
  st.sourCupsLeft = 3;
  st.flyersOnSign = 2;
  st.rushTimer = 10;
  engine.orderUpgrade("pour");

  assert.equal(engine.callItEarly().ok, false);

  st.phase = "dusk";
  assert.equal(engine.callItEarly().ok, true);
  assert.equal(st.day, 2);
  assert.equal(st.pendingOrders.length, 0);
  assert.equal(st.curbBoxes.length, 1);
  assert.equal(st.heatwaveActive, true);
  assert.equal(st.priceWarActive, true);
  assert.equal(st.pitcherIce, 0);
  assert.equal(st.sourCupsLeft, 0);
  assert.equal(st.flyersOnSign, 0);
  assert.equal(st.rushTimer, 0);
});

test("Crew generic behavior automation, fatigue, high-five refresh, and wasp swatting", () => {
  const engine = createEngine(manifest, { seed: 505 });
  const st = engine.getState();
  st.day = 4;
  st.cash = 3000;

  assert.equal(engine.hireCrew("mia").ok, true);
  assert.equal(engine.hireCrew("hal").ok, true);
  st.crew.mia.energy = 0;
  assert.equal(engine.highFiveCrew("mia").ok, true);
  assert.equal(st.crew.mia.energy, manifest.crew[0].energyMax);

  st.wasps.push({ id: "w_test", x: 0, y: 2, z: 0, landTimer: 5, orbitPhase: 0 });
  assert.equal(engine.swatWasp("w_test").ok, true);
  assert.equal(st.wasps.length, 0);
});

test("Era-1 Climax: City Franchise Permit -> Block Party Showdown 2:1 Victory", () => {
  const engine = createEngine(manifest, { seed: 606 });
  const st = engine.getState();
  st.cash = 5000;

  assert.equal(engine.buyFranchisePermit().ok, true);
  assert.equal(st.showdownActive, true);

  st.showdownPlayerCups = 26;
  st.showdownChadCups = 10;
  st.showdownTimer = 0.05;
  engine.step(0.1);

  assert.equal(st.showdownActive, false);
  assert.equal(st.eraComplete, true);
});

test("Save round-trip preserves showdown/carried box, prevents duplicate IDs, and clamps malformed saves", () => {
  const e1 = createEngine(manifest, { seed: 707 });
  const s1 = e1.getState();
  s1.cash = 6000;
  e1.orderUpgrade("press");
  e1.buyFranchisePermit();
  s1.showdownPlayerCups = 9;
  s1.showdownChadCups = 3;
  s1.sourCupsLeft = 2;
  const blob = e1.serialize();

  const e2 = createEngine(manifest, { seed: 707 });
  assert.equal(e2.hydrate(blob), true);
  const s2 = e2.getState();
  assert.equal(s2.showdownActive, true);
  assert.equal(s2.showdownPlayerCups, 9);
  assert.equal(s2.sourCupsLeft, 2);

  // Placing a new order after reload must NOT reuse an existing order ID!
  const prevId = s2.pendingOrders[0].id;
  const ord2 = e2.orderUpgrade("pour");
  assert.equal(ord2.ok, true);
  assert.notEqual(ord2.order.id, prevId);

  // Malformed save with out-of-range upgrade tier & NaN price must clamp safely
  const bad = Object.assign({}, blob, { upgrades: { pour: 99, press: -5 }, price: "broken" });
  assert.equal(e2.hydrate(bad), true);
  assert.equal(e2.getState().upgrades.pour, manifest.upgrades.pour.tiers.length - 1);
  assert.equal(e2.getState().upgrades.press, 0);
  assert.equal(e2.getState().price, manifest.config.defaultPrice);
});
