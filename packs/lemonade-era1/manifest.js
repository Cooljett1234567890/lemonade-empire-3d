/* ============================================================================
 * 3D Lemonade Empire — Era 1 Pack Manifest (packs/lemonade-era1/manifest.js)
 * Data-driven pack conforming to LE.Registry so Era 2+ / 3D 100K reuse engine.
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = (root.LE = root.LE || {});
  var PACKS = (root.LE_PACKS = root.LE_PACKS || {});

  var manifest = {
    id: "lemonade-era1",
    title: "3D Lemonade Empire — Era 1: Cul-de-Sac Hustle",
    shortTitle: "Lemonade Empire 3D",
    era: 1,
    nextEraTeaser: "Franchise #2: Venice Boardwalk",
    saveKey: "lemonade_empire_3d_era1_v1",

    config: {
      startingCash: 20,
      startingLemons: 8,
      startingPitcherCups: 6,
      startingIce: 3,
      dayDurationSec: 180, // 3:00 real time per day: Morning 0:45, Rush 1:30, Dusk 0:45
      morningEndFrac: 0.25,
      rushEndFrac: 0.75,
      priceMin: 0.5,
      priceMax: 8.0,
      priceStep: 0.25,
      defaultPrice: 1.5,
      defaultTartSweet: 3, // 1 (very tart) .. 5 (very sweet), 3 = balanced
      defaultIceLevel: 2, // 0..3 cubes
      defaultTwist: "none",
      maxQueueLength: 8,
      playerSpeed: 6.4,
      carrySpeedMult: 0.7, // Carrying box slows player by 30%
      boxDeliverySec: 12, // Fast tactile delivery during day; overnight instant on Call It Early
      boltInBaseSec: 5.0, // Stand BRB time during manual bolt-in
      rushComboThreshold: 5, // x5 perfect pours -> Rush Mode
      rushDurationSec: 16,
      iceRefillCost: 1.5,
      iceRefillCooldownSec: 6.0,
      showdownDurationSec: 180, // 3-minute sunset Block Party Showdown
      showdownRatioTarget: 2.0, // Outsell Chad 2:1
      franchisePermitCost: 5000
    },

    // Generic world geometry hooks so engine/main.js needs zero pack hardcoding
    world: {
      spawn: { x: 0.0, z: -1.35 },
      bounds: { minX: -9.2, maxX: 9.2, minZ: -4.0, maxZ: 5.4 },
      colliders: [
        { minX: -2.1, maxX: 2.1, minZ: -0.95, maxZ: 0.95 }
      ]
    },

    // World station coordinates (used by world.js & scene3d.js)
    stations: {
      lemonTree: { id: "lemonTree", label: "Lemon Tree", x: -6.2, z: -2.4, radius: 2.3 },
      press: { id: "press", label: "Juice Press", x: -2.5, z: -0.6, radius: 1.8 },
      counter: { id: "counter", label: "Pour Counter", x: 0.0, z: 0.3, radius: 2.0 },
      chalkboard: { id: "chalkboard", label: "Recipe Board", x: 2.1, z: -0.5, radius: 1.6 },
      priceSign: { id: "priceSign", label: "Price Sign", x: 3.8, z: 2.3, radius: 1.6 },
      upgradeSlot: { id: "upgradeSlot", label: "Upgrade Slot", x: -0.2, z: -1.7, radius: 1.8 },
      curbDrop: { id: "curbDrop", label: "Curb Delivery", x: -5.8, z: 4.3, radius: 2.2 },
      chadStand: { id: "chadStand", label: "Chad's Mega-Ade", x: 0.5, z: 9.8, radius: 2.6 }
    },

    // 4 Upgrade Trees x 4 Tiers (~$15.4k total)
    upgradeOrder: ["press", "pour", "cold", "curb"],
    upgrades: {
      press: {
        id: "press",
        name: "Juice Press",
        icon: "🍋",
        slotLabel: "Press Station",
        tiers: [
          { tier: 0, name: "Hand Squeezer", price: 0, yieldPerSqueeze: 3, perfectMult: 2.0, maxLemons: 12, desc: "3 cups/squeeze (2x on beat)" },
          { tier: 1, name: "Lever Press", price: 40, yieldPerSqueeze: 5, perfectMult: 2.0, maxLemons: 18, desc: "5 cups/squeeze · holds 18 lemons" },
          { tier: 2, name: "Crank Juicer", price: 200, yieldPerSqueeze: 8, perfectMult: 2.2, maxLemons: 26, desc: "8 cups/squeeze · faster rhythm" },
          { tier: 3, name: "Electric Extractor", price: 900, yieldPerSqueeze: 14, perfectMult: 2.4, maxLemons: 40, desc: "14 cups/squeeze · effortless spray" },
          { tier: 4, name: "Hydraulic Crusher", price: 3000, yieldPerSqueeze: 24, perfectMult: 2.5, maxLemons: 60, desc: "24 cups/squeeze · citrus jetstream" }
        ]
      },
      pour: {
        id: "pour",
        name: "Pour & Pitcher",
        icon: "🫗",
        slotLabel: "Counter Rig",
        tiers: [
          { tier: 0, name: "Glass Pitcher", price: 0, pitcherCap: 8, pourTime: 1.05, autoCombo: false, cupValueBonus: 0, desc: "8-cup pitcher · manual pour" },
          { tier: 1, name: "Big Pitcher", price: 30, pitcherCap: 14, pourTime: 0.9, autoCombo: false, cupValueBonus: 0.15, desc: "14-cup pitcher · +$0.15 appeal" },
          { tier: 2, name: "Twin Taps", price: 175, pitcherCap: 24, pourTime: 0.72, autoCombo: false, cupValueBonus: 0.35, desc: "24 cups · fast dual pour" },
          { tier: 3, name: "Cooler Dispenser", price: 800, pitcherCap: 40, pourTime: 0.55, autoCombo: false, cupValueBonus: 0.7, desc: "40 cups · crisp spigot pour" },
          { tier: 4, name: "Fountain Bar", price: 2800, pitcherCap: 70, pourTime: 0.4, autoCombo: true, cupValueBonus: 1.25, desc: "70 cups · AUTO-COMBO fountain!" }
        ]
      },
      cold: {
        id: "cold",
        name: "Cold Chain",
        icon: "🧊",
        slotLabel: "Ice & Cooling",
        tiers: [
          { tier: 0, name: "Plastic Tray", price: 0, meltRate: 0.032, heatwaveProof: false, iceBonus: 0, desc: "Ice melts fast in SoCal sun" },
          { tier: 1, name: "Foam Cooler", price: 25, meltRate: 0.02, heatwaveProof: false, iceBonus: 0.15, desc: "35% slower melt · chilled cups" },
          { tier: 2, name: "Insulated Ice Chest", price: 150, meltRate: 0.012, heatwaveProof: false, iceBonus: 0.35, desc: "60% slower melt · frost mist" },
          { tier: 3, name: "Mini Freezer", price: 650, meltRate: 0.006, heatwaveProof: false, iceBonus: 0.65, desc: "Crisp frost · steady ice supply" },
          { tier: 4, name: "Shave-Ice Rig", price: 2500, meltRate: 0.001, heatwaveProof: true, iceBonus: 1.2, desc: "HEATWAVE-PROOF glacier cups!" }
        ]
      },
      curb: {
        id: "curb",
        name: "Curb Appeal",
        icon: "⛱️",
        slotLabel: "Stand & Street",
        tiers: [
          { tier: 0, name: "Cardboard Booth", price: 0, spawnMult: 1.0, priceTolerance: 0, stealsChad: false, desc: "Humble driveway stand" },
          { tier: 1, name: "Chalk A-Frame Sign", price: 35, spawnMult: 1.35, priceTolerance: 0.35, stealsChad: false, desc: "+35% foot traffic · +$0.35 value" },
          { tier: 2, name: "Striped Umbrella", price: 180, spawnMult: 1.8, priceTolerance: 0.75, stealsChad: false, desc: "+80% traffic · shade boosts patience" },
          { tier: 3, name: "String Lights + Boombox", price: 750, spawnMult: 2.5, priceTolerance: 1.35, stealsChad: false, desc: "2.5x traffic · golden-hour vibe" },
          { tier: 4, name: "Giant Inflatable Lemon", price: 3200, spawnMult: 3.4, priceTolerance: 2.1, stealsChad: true, desc: "3.4x traffic · STEALS Chad's line!" }
        ]
      }
    },

    // Flavor Twists (ordered via Citrus-Express boxes)
    twists: [
      { id: "none", name: "Classic Citrus", price: 0, tipMult: 1.0, valueAdd: 0, color: "#ffe14d" },
      { id: "mint", name: "Garden Mint", price: 55, tipMult: 1.3, valueAdd: 0.35, color: "#76e89b" },
      { id: "strawberry", name: "Sunset Berry", price: 160, tipMult: 1.55, valueAdd: 0.65, color: "#ff6f91" },
      { id: "chili", name: "SoCal Chili-Lime", price: 420, tipMult: 1.9, valueAdd: 1.1, color: "#ff7847" }
    ],

    // 3 Unlockable Crew Helpers (dispatched generically by behavior!)
    crew: [
      {
        id: "mia",
        behavior: "auto_pour",
        name: "Mia",
        role: "Little Sister · Auto-Pour",
        price: 100,
        unlockDay: 2,
        energyMax: 60,
        actionInterval: 2.6,
        color: "#ff7eb6",
        x: 1.3,
        z: -0.9,
        desc: "Auto-pours cups for your line while you squeeze or haul boxes."
      },
      {
        id: "dex",
        behavior: "auto_bolt",
        maxAutoBoltTier: 2,
        name: "Dex",
        role: "Neighbor Kid · Box Hauler",
        price: 600,
        unlockDay: 3,
        energyMax: 75,
        actionInterval: 3.5,
        color: "#4cc9f0",
        x: -3.2,
        z: 1.8,
        desc: "Hauls curb boxes & auto-bolts Tier 1–2 upgrades without closing the stand."
      },
      {
        id: "hal",
        behavior: "auto_squeeze_swat",
        name: "Grandpa Hal",
        role: "Citrus Vet · Squeeze & Swat",
        price: 2000,
        unlockDay: 4,
        energyMax: 90,
        actionInterval: 3.2,
        color: "#f4a261",
        x: -4.2,
        z: -1.4,
        desc: "Auto-squeezes lemons into the pitcher & swats wasps with his newspaper."
      }
    ],

    // Customer Archetypes
    customers: {
      jogger: {
        id: "jogger",
        label: "Jogger",
        weight: 28,
        speed: 3.3,
        patience: 26,
        wantLabel: "🧊🧊🧊",
        wantIce: 3,
        wantTartSweet: null,
        wantTwist: false,
        baseWillingPrice: 1.85,
        tipChance: 0.35,
        tipMult: 0.45,
        shirtColor: "#38bdf8",
        hatColor: "#f8fafc"
      },
      grandma: {
        id: "grandma",
        label: "Grandma",
        weight: 22,
        speed: 1.75,
        patience: 38,
        wantLabel: "🍬 Sweet",
        wantIce: null,
        wantTartSweet: 4, // 4 or 5
        wantTwist: false,
        baseWillingPrice: 2.15,
        tipChance: 0.68,
        tipMult: 0.95,
        shirtColor: "#c084fc",
        hatColor: "#fde68a"
      },
      surfer: {
        id: "surfer",
        label: "Surfer",
        weight: 24,
        speed: 2.55,
        patience: 30,
        wantLabel: "✨ Twist",
        wantIce: 2,
        wantTartSweet: null,
        wantTwist: true,
        baseWillingPrice: 2.25,
        tipChance: 0.48,
        tipMult: 0.65,
        shirtColor: "#2dd4bf",
        hatColor: "#fb923c"
      },
      critic: {
        id: "critic",
        label: "Food Critic",
        weight: 9,
        speed: 2.2,
        patience: 24,
        wantLabel: "⚖️ Exact 3",
        wantIce: 2,
        wantTartSweet: 3, // Exact 3!
        wantTwist: false,
        isCritic: true,
        baseWillingPrice: 2.6,
        tipChance: 0.95,
        tipMult: 4.0, // x5 total payout on hit!
        shirtColor: "#1e293b",
        hatColor: "#ef4444"
      },
      kid: {
        id: "kid",
        label: "Neighborhood Kid",
        weight: 17,
        speed: 2.9,
        patience: 22,
        wantLabel: "🍋 Fresh",
        wantIce: 1,
        wantTartSweet: null,
        wantTwist: false,
        baseWillingPrice: 1.45,
        tipChance: 0.25,
        tipMult: 0.35,
        shirtColor: "#facc15",
        hatColor: "#22c55e"
      }
    },

    // Prestige Ranks (based on lifetimeEarned)
    prestigeRanks: [
      { id: "rookie", name: "Sidewalk Rookie", minEarned: 0 },
      { id: "boss", name: "Block Boss", minEarned: 1000 },
      { id: "king", name: "Cul-de-Sac King", minEarned: 5000 },
      { id: "mogul", name: "Lemon Mogul", minEarned: 12000 }
    ],

    // Era-1 Win Condition
    winCondition: {
      type: "franchise_showdown",
      permitCost: 5000,
      showdownRatio: 2.0,
      showdownMinPlayerCups: 12,
      title: "CUL-DE-SAC CONQUERED!",
      subtitle: "Chad handed over the keys to Chad's Mega-Ade. Next stop: Franchise #2 — Venice Boardwalk!"
    }
  };

  PACKS.lemonadeEra1 = manifest;
  if (LE.Registry && typeof LE.Registry.registerPack === "function") {
    LE.Registry.registerPack(manifest);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = manifest;
  }
})(typeof window !== "undefined" ? window : globalThis);
