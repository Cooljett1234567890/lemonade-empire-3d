# 3D Lemonade Empire — Era 1: Cul-de-Sac Hustle

A sunlit 3D spiritual successor to **100K — Bedroom Anarchy Server Tycoon**, built on a **reusable modular 3D Empire Engine** (`engine/` + `packs/`).

Zero build step, zero CDN, zero heavy local tooling — double-click [`index.html`](index.html) directly in your browser to play immediately!

## Controls (Also Chalked on the Driveway!)
- **`WASD` / Arrow Keys** — Walk around your driveway, lemon tree, curb, and stand.
- **`E`** — Shake the Lemon Tree (walk through bouncing lemons to scoop them up), start Rhythm Squeeze at the Press, pick up Citrus-Express delivery boxes at the curb, bolt upgrades onto the glowing slot behind your stand, rip Chad's flyers off your sign, or High-Five tired crew members!
- **Hold Left Click (or `Space`) at Counter** — Pour lemonade; release inside the gold fill line to chain Perfect Combos (`x5` triggers **Rush Mode**!).
- **Click Wasps** — Swat wasps buzzing the open pitcher before they sour your batch.
- **Click or Scroll on Chalkboard & Price Sign** — Tune Tart↔Sweet, Ice Cubes, Flavor Twist, and Cup Price (`$0.50`–`$8.00`) in 3 seconds.
- **`B`** — Open Citrus-Express Orders (4 Upgrade Trees × 4 Tiers, Twists, Crew, and the **$5,000 City Franchise Permit**).
- **`Call It Early`** — Skip to tomorrow: all pending boxes arrive overnight, but triggers a **Heatwave Morning + Chad's 50¢ Price War** (2× crowd, 1.5× pay, 3× tips!).

## Reusable Modular Engine Architecture
```text
engine/
├── core.js        # EventBus, SeededRNG, FixedTimestepLoop, PackRegistry, Storage
├── economy.js     # Pure pack-driven sim (Station, Carryable, Queue/Patience, DayCycle, Rival, Crew)
├── scene3d.js     # Three.js 0.180 sunlit camera, lighting, coin arcs, particles, raycast
├── minigames.js   # Tactile station minigames (Rhythm Squeeze, Hold Pour, 3-Bolt Crank)
├── audio.js       # Web Audio chord pad + procedural foley SFX
├── ui.js          # Diegetic HUD, 3D-projected bubbles, popovers, Citrus-Express drawer
└── main.js        # Input router & bootstrap

packs/lemonade-era1/
├── manifest.js    # Era-1 numbers, upgrade trees, customers, crew, ranks, climax goal
├── content.js     # Witty SoCal customer barks, radio bulletins, crew & Chad banter
└── meshes.js      # Handcrafted Three.js SoCal cul-de-sac, evolving stand, Chad's Mega-Ade
```

Adding **Era 2 (`Venice Boardwalk`)** or a **3D 100K Pack** only requires registering a new pack in `LE.Registry` + its 3D mesh builder — core loop, economy, audio, minigames, and CI stay untouched.

## Cloud Compute Rules (Zero Local Lag)
- **GitHub Actions (`.github/workflows/ci.yml`)**: Runs syntax checks, `node --test tests/engine.test.mjs`, and headless Playwright WebGL smoke verification in the cloud.
- **Google Colab (`colab/bake_3d_assets.ipynb`)**: Free T4 GPU headless Blender asset baker for future Era-2+ `.glb` props.
