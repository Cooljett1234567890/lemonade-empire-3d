/* ============================================================================
 * 3D Lemonade Empire — Era 1 Handcrafted 3D World & Meshes (packs/lemonade-era1/meshes.js)
 * Sunlit SoCal cul-de-sac: swaying palms, driveway chalk controls, evolving
 * stand tiers, sloshing pitcher + melting ice cubes, glass coin jar, Chad's
 * Mega-Ade across the street, Citrus-Express van, animated customers & crew.
 * ============================================================================ */
(function (root) {
  "use strict";

  var PACKS = (root.LE_PACKS = root.LE_PACKS || {});

  function createEra1World(scene3d, pack) {
    var THREE = scene3d.THREE;
    var scene = scene3d.scene;

    var worldGroup = new THREE.Group();
    scene.add(worldGroup);

    var clickables = [];
    var swayPalms = [];
    var animatedProps = [];

    /* ---- 1. Ground, Lawn, Driveway (with Chalked Controls!), Sidewalk & Street ---- */
    var grassTex = scene3d.makeCanvasTex(256, 256, function (ctx, w, h) {
      ctx.fillStyle = "#6dbb58";
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 420; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#5ca949" : "#7ec968";
        ctx.fillRect((i * 73) % w, (i * 41) % h, 4, 9);
      }
    }, 10, 10).texture;

    var lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 56),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0, 4);
    lawn.receiveShadow = true;
    worldGroup.add(lawn);

    // Driveway with HAND-CHALKED CONTROLS right on the concrete!
    var driveTex = scene3d.makeCanvasTex(1024, 1024, function (ctx, w, h) {
      ctx.fillStyle = "#dcd4c4";
      ctx.fillRect(0, 0, w, h);
      // Concrete expansion seams
      ctx.strokeStyle = "rgba(110,100,88,0.28)";
      ctx.lineWidth = 4;
      for (var x = 256; x < w; x += 256) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (var y = 256; y < h; y += 256) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      // Subtle concrete speckle
      for (var i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.14)" : "rgba(95,85,75,0.09)";
        ctx.fillRect((i * 137) % w, (i * 89) % h, 3, 3);
      }
      // Hand-drawn pastel sidewalk chalk controls on the driveway!
      ctx.save();
      ctx.translate(w * 0.5, h * 0.72);
      ctx.rotate(-0.025);
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 251, 232, 0.9)";
      ctx.font = "bold 40px 'Comic Sans MS', 'Trebuchet MS', sans-serif";
      ctx.fillText("WASD WALK  •  E SHAKE / SQUEEZE / PICK UP", 0, -24);
      ctx.fillStyle = "rgba(255, 224, 130, 0.92)";
      ctx.font = "bold 34px 'Comic Sans MS', 'Trebuchet MS', sans-serif";
      ctx.fillText("HOLD CLICK TO POUR  •  CLICK WASPS  •  SCROLL BOARD & SIGN", 0, 28);
      // Cute chalk lemon doodle
      ctx.strokeStyle = "rgba(255, 234, 110, 0.88)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(-360, 0, 32, 22, -0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }).texture;

    var driveway = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 11.5),
      new THREE.MeshStandardMaterial({ map: driveTex, roughness: 0.88 })
    );
    driveway.rotation.x = -Math.PI / 2;
    driveway.position.set(0.2, 0.018, -1.3);
    driveway.receiveShadow = true;
    worldGroup.add(driveway);

    // Sidewalk (your side & Chad's side)
    var swMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: 0.86 });
    var swNear = new THREE.Mesh(new THREE.BoxGeometry(56, 0.08, 2.2), swMat);
    swNear.position.set(0, 0.04, 4.9);
    swNear.receiveShadow = true;
    worldGroup.add(swNear);

    var swFar = new THREE.Mesh(new THREE.BoxGeometry(56, 0.08, 2.0), swMat);
    swFar.position.set(0, 0.04, 9.4);
    swFar.receiveShadow = true;
    worldGroup.add(swFar);

    // Asphalt Cul-de-Sac Street
    var roadTex = scene3d.makeCanvasTex(512, 256, function (ctx, w, h) {
      ctx.fillStyle = "#3f4652";
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.09)";
        ctx.fillRect((i * 97) % w, (i * 53) % h, 2, 2);
      }
      ctx.fillStyle = "#f4cb42";
      for (var x = 20; x < w; x += 96) {
        ctx.fillRect(x, h / 2 - 4, 52, 8);
      }
    }, 6, 1).texture;

    var road = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 3.6),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.012, 7.2);
    road.receiveShadow = true;
    worldGroup.add(road);

    // Subtle Heat Shimmer overlay over asphalt (activated during Noon / Heatwave)
    var shimmerMat = new THREE.MeshBasicMaterial({
      color: 0xffe9b5,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    var shimmerPlane = new THREE.Mesh(new THREE.PlaneGeometry(38, 3.2), shimmerMat);
    shimmerPlane.rotation.x = -Math.PI / 2;
    shimmerPlane.position.set(0, 0.08, 7.2);
    worldGroup.add(shimmerPlane);

    /* ---- 2. SoCal Stucco House & Picket Fence Backdrop ---- */
    var house = new THREE.Group();
    house.position.set(0.5, 0, -9.8);
    var stuccoMat = new THREE.MeshStandardMaterial({ color: 0xf7e6cf, roughness: 0.85 });
    var roofMat = new THREE.MeshStandardMaterial({ color: 0xc96242, roughness: 0.72 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });

    var houseBody = new THREE.Mesh(new THREE.BoxGeometry(17.5, 5.4, 6.2), stuccoMat);
    houseBody.position.y = 2.7;
    houseBody.castShadow = true;
    houseBody.receiveShadow = true;
    house.add(houseBody);

    var roof = new THREE.Mesh(new THREE.ConeGeometry(13.2, 3.0, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.56);
    roof.position.y = 6.7;
    roof.castShadow = true;
    house.add(roof);

    // Garage door
    var garage = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.1, 0.25), trimMat);
    garage.position.set(-1.5, 1.55, 3.1);
    house.add(garage);

    // Warm sunlit windows
    var winMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0xffd27d, emissiveIntensity: 0.18, roughness: 0.2 });
    var win1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 0.2), winMat);
    win1.position.set(4.5, 2.9, 3.1);
    house.add(win1);
    worldGroup.add(house);

    // White picket fence wings
    var postGeo = new THREE.BoxGeometry(0.16, 1.25, 0.16);
    for (var fx = -16; fx <= 16; fx += 1.1) {
      if (fx > -7.2 && fx < 7.2) continue;
      var post = new THREE.Mesh(postGeo, trimMat);
      post.position.set(fx, 0.62, -4.5);
      post.castShadow = true;
      worldGroup.add(post);
    }

    /* ---- 3. Swaying SoCal Palm Trees ---- */
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a6544, roughness: 0.9 });
    var frondMat = new THREE.MeshStandardMaterial({ color: 0x3fa34d, roughness: 0.65, side: THREE.DoubleSide });

    function addPalmTree(px, pz, height, lean) {
      var g = new THREE.Group();
      g.position.set(px, 0, pz);
      var segs = 6;
      for (var i = 0; i < segs; i++) {
        var segH = height / segs;
        var rBot = 0.28 - i * 0.025;
        var rTop = 0.25 - i * 0.025;
        var seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 7), trunkMat);
        seg.position.set(Math.pow(i / segs, 1.6) * lean, i * segH + segH * 0.5, 0);
        seg.rotation.z = -lean * 0.08;
        seg.castShadow = true;
        g.add(seg);
      }
      var crown = new THREE.Group();
      crown.position.set(lean, height, 0);
      for (var f = 0; f < 7; f++) {
        var ang = (f / 7) * Math.PI * 2;
        var frond = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.7, 4), frondMat);
        frond.scale.set(1, 1, 0.22);
        frond.rotation.z = -Math.PI * 0.37;
        frond.rotation.y = ang;
        frond.position.set(Math.cos(ang) * 1.15, -0.15, -Math.sin(ang) * 1.15);
        frond.castShadow = true;
        crown.add(frond);
      }
      g.add(crown);
      worldGroup.add(g);
      swayPalms.push({ crown: crown, phase: Math.random() * Math.PI * 2, amp: 0.075 });
    }

    addPalmTree(-10.5, -3.5, 7.6, 0.8);
    addPalmTree(10.8, -4.2, 8.2, -0.7);
    addPalmTree(-12.5, 11.8, 7.8, 0.6);
    addPalmTree(12.2, 12.2, 8.4, -0.8);

    /* ---- 4. Interactive 3D Lemon Tree ---- */
    var treePos = pack.stations.lemonTree;
    var lemonTree = new THREE.Group();
    lemonTree.position.set(treePos.x, 0, treePos.z);

    var ltTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.2, 8), trunkMat);
    ltTrunk.position.y = 1.1;
    ltTrunk.castShadow = true;
    lemonTree.add(ltTrunk);

    var foliageMat = new THREE.MeshStandardMaterial({ color: 0x2e8b43, roughness: 0.72 });
    var crownGroup = new THREE.Group();
    crownGroup.position.y = 2.7;
    var puffs = [
      [0, 0.3, 0, 1.45], [-0.9, -0.1, 0.4, 1.0], [0.95, 0, -0.3, 1.05],
      [0.2, 0.1, 0.9, 0.95], [-0.2, 0.15, -0.85, 0.95]
    ];
    for (var p = 0; p < puffs.length; p++) {
      var pf = new THREE.Mesh(new THREE.DodecahedronGeometry(puffs[p][3], 1), foliageMat);
      pf.position.set(puffs[p][0], puffs[p][1], puffs[p][2]);
      pf.castShadow = true;
      crownGroup.add(pf);
    }

    // Hanging bright lemons on the tree
    var lemonGeo = new THREE.SphereGeometry(0.19, 10, 8);
    lemonGeo.scale(1.25, 0.9, 0.9);
    var lemonMat = new THREE.MeshStandardMaterial({
      color: 0xffe135,
      emissive: 0xaa8800,
      emissiveIntensity: 0.16,
      roughness: 0.35
    });
    for (var hl = 0; hl < 10; hl++) {
      var hang = new THREE.Mesh(lemonGeo, lemonMat);
      var a = (hl / 10) * Math.PI * 2;
      hang.position.set(Math.cos(a) * 1.25, -0.35 + (hl % 3) * 0.45, Math.sin(a) * 1.25);
      hang.castShadow = true;
      crownGroup.add(hang);
    }
    lemonTree.add(crownGroup);
    lemonTree.userData = { interactType: "lemonTree" };
    worldGroup.add(lemonTree);
    clickables.push(lemonTree);
    var treeShakeAnim = 0;

    /* ---- 5. Modular Upgrading Lemonade Stand ---- */
    var standGroup = new THREE.Group();
    standGroup.position.set(0, 0, 0);
    worldGroup.add(standGroup);

    var woodTex = scene3d.makeCanvasTex(256, 256, function (ctx, w, h) {
      ctx.fillStyle = "#d99b52";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#b57a34";
      ctx.lineWidth = 4;
      for (var y = 32; y < h; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    }).texture;
    var woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 });

    // Counter table
    var counterBody = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.05, 1.35), woodMat);
    counterBody.position.set(0, 0.525, 0);
    counterBody.castShadow = true;
    counterBody.receiveShadow = true;
    counterBody.userData = { interactType: "counter" };
    standGroup.add(counterBody);
    clickables.push(counterBody);

    var counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.85, 0.12, 1.55),
      new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.45 })
    );
    counterTop.position.set(0, 1.11, 0);
    counterTop.castShadow = true;
    counterTop.receiveShadow = true;
    standGroup.add(counterTop);

    // Corner uprights & classic marquee banner
    var poleGeo = new THREE.BoxGeometry(0.14, 2.75, 0.14);
    var poleL = new THREE.Mesh(poleGeo, woodMat);
    poleL.position.set(-1.72, 1.38, -0.58);
    poleL.castShadow = true;
    standGroup.add(poleL);
    var poleR = new THREE.Mesh(poleGeo, woodMat);
    poleR.position.set(1.72, 1.38, -0.58);
    poleR.castShadow = true;
    standGroup.add(poleR);

    var bannerTex = scene3d.makeCanvasTex(512, 128, function (ctx, w, h) {
      ctx.fillStyle = "#fff5cc";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = "#d97706";
      ctx.font = "900 52px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("FRESH LEMONADE", w / 2, 82);
    }).texture;
    var bannerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.68, 0.16),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.5 })
    );
    bannerMesh.position.set(0, 2.55, -0.55);
    bannerMesh.castShadow = true;
    standGroup.add(bannerMesh);

    // "BRB!" Flip Sign (visible while stand is closed during Bolt-In!)
    var brbTex = scene3d.makeCanvasTex(256, 128, function (ctx, w, h) {
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = "#fff";
      ctx.font = "900 62px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("BRB!", w / 2, 84);
    }).texture;
    var brbSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.58, 0.08),
      new THREE.MeshStandardMaterial({ map: brbTex, emissive: 0x661111, emissiveIntensity: 0.35 })
    );
    brbSign.position.set(0, 1.5, 0.72);
    brbSign.visible = false;
    standGroup.add(brbSign);

    /* ---- 5a. Physical 3D Sloshing Pitcher + Shrinking Ice Cubes ---- */
    var pitcherGroup = new THREE.Group();
    pitcherGroup.position.set(-0.35, 1.18, 0.15);
    standGroup.add(pitcherGroup);

    var glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f8ff,
      transparent: true,
      opacity: 0.38,
      roughness: 0.12,
      transmission: 0.25
    });
    var pitcherShell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.72, 16), glassMat);
    pitcherShell.position.y = 0.36;
    pitcherGroup.add(pitcherShell);

    var liquidMat = new THREE.MeshStandardMaterial({
      color: 0xffe84d,
      emissive: 0xffd000,
      emissiveIntensity: 0.18,
      roughness: 0.18,
      transparent: true,
      opacity: 0.9
    });
    var pitcherLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.23, 0.62, 16), liquidMat);
    pitcherLiquid.position.y = 0.31;
    pitcherGroup.add(pitcherLiquid);

    // 3 visible 3D ice cubes floating inside the pitcher (shrink as they melt!)
    var iceCubeMat = new THREE.MeshStandardMaterial({
      color: 0xdff6ff,
      emissive: 0x93c5fd,
      emissiveIntensity: 0.22,
      roughness: 0.1,
      transparent: true,
      opacity: 0.85
    });
    var iceCubes = [];
    for (var ic = 0; ic < 3; ic++) {
      var cube = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), iceCubeMat);
      cube.position.set((ic - 1) * 0.11, 0.56, (ic % 2 === 0 ? 0.06 : -0.06));
      cube.rotation.set(0.3 * ic, 0.6 * ic, 0.2);
      pitcherGroup.add(cube);
      iceCubes.push(cube);
    }

    /* ---- 5b. Physical Glass Cash Jar (Fills visually with 3D Coins!) ---- */
    var jarGroup = new THREE.Group();
    jarGroup.position.set(1.25, 1.18, 0.2);
    standGroup.add(jarGroup);

    var jarShell = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.56, 14), glassMat);
    jarShell.position.y = 0.28;
    jarGroup.add(jarShell);

    var jarCoinStackMat = new THREE.MeshStandardMaterial({
      color: 0xffd738,
      emissive: 0xc27b00,
      emissiveIntensity: 0.22,
      metalness: 0.68,
      roughness: 0.25
    });
    var jarCoinFill = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.48, 14), jarCoinStackMat);
    jarCoinFill.position.y = 0.05;
    jarCoinFill.scale.y = 0.08;
    jarGroup.add(jarCoinFill);

    /* ---- 5c. Physical Chalkboard (Recipe) & Sidewalk A-Frame Price Sign ---- */
    var chalkCanvas = scene3d.makeCanvasTex(256, 256, function () {});
    var chalkboardGroup = new THREE.Group();
    chalkboardGroup.position.set(pack.stations.chalkboard.x, 0, pack.stations.chalkboard.z);
    chalkboardGroup.rotation.y = -0.35;
    var cbFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.38, 0.12), woodMat);
    cbFrame.position.y = 1.05;
    cbFrame.castShadow = true;
    chalkboardGroup.add(cbFrame);
    var cbFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 1.24),
      new THREE.MeshStandardMaterial({ map: chalkCanvas.texture, roughness: 0.9 })
    );
    cbFace.position.set(0, 1.05, 0.07);
    chalkboardGroup.add(cbFace);
    chalkboardGroup.userData = { interactType: "chalkboard" };
    worldGroup.add(chalkboardGroup);
    clickables.push(chalkboardGroup);

    var signCanvas = scene3d.makeCanvasTex(256, 256, function () {});
    var priceSignGroup = new THREE.Group();
    priceSignGroup.position.set(pack.stations.priceSign.x, 0, pack.stations.priceSign.z);
    priceSignGroup.rotation.y = -0.45;
    var signBoardF = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.18, 0.09),
      new THREE.MeshStandardMaterial({ map: signCanvas.texture, roughness: 0.7 })
    );
    signBoardF.position.set(0, 0.62, 0.12);
    signBoardF.rotation.x = -0.18;
    signBoardF.castShadow = true;
    priceSignGroup.add(signBoardF);
    var signBoardB = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.18, 0.09), woodMat);
    signBoardB.position.set(0, 0.62, -0.12);
    signBoardB.rotation.x = 0.18;
    priceSignGroup.add(signBoardB);

    // Chad's Sabotage Flyers stuck onto your sign (visible when flyersOnSign > 0!)
    var flyerMat = new THREE.MeshStandardMaterial({ color: 0xff5a5f, emissive: 0x550000, emissiveIntensity: 0.25 });
    var flyerMeshes = [];
    for (var fl = 0; fl < 2; fl++) {
      var fm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.04), flyerMat);
      fm.position.set(fl === 0 ? -0.22 : 0.2, fl === 0 ? 0.8 : 0.45, 0.2);
      fm.rotation.set(-0.18, 0, fl === 0 ? -0.22 : 0.18);
      fm.visible = false;
      priceSignGroup.add(fm);
      flyerMeshes.push(fm);
    }
    priceSignGroup.userData = { interactType: "priceSign" };
    worldGroup.add(priceSignGroup);
    clickables.push(priceSignGroup);

    var lastChalkKey = "";
    function redrawChalkboard(state) {
      var key = state.tartSweet + "|" + state.iceSetting + "|" + state.activeTwist;
      if (key === lastChalkKey) return;
      lastChalkKey = key;
      var ctx = chalkCanvas.ctx;
      ctx.fillStyle = "#1f332c";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#d9c89e";
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 240, 240);
      ctx.fillStyle = "#fff8dc";
      ctx.font = "bold 24px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("RECIPE BOARD", 128, 42);

      var tartLabels = ["", "TART", "ZINGY", "BALANCED", "SWEET", "CANDY"];
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText("TART ↔ SWEET", 128, 86);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(tartLabels[state.tartSweet] + " (" + state.tartSweet + "/5)", 128, 114);

      ctx.fillStyle = "#7dd3fc";
      ctx.fillText("ICE: " + (state.iceSetting > 0 ? "■ ".repeat(state.iceSetting).trim() : "NONE"), 128, 164);

      ctx.fillStyle = "#86efac";
      ctx.fillText("TWIST: " + state.activeTwist.toUpperCase(), 128, 214);
      chalkCanvas.texture.needsUpdate = true;
    }

    var lastSignKey = "";
    function redrawPriceSign(state) {
      var key = state.price.toFixed(2) + "|" + state.flyersOnSign;
      if (key === lastSignKey) return;
      lastSignKey = key;
      var ctx = signCanvas.ctx;
      ctx.fillStyle = "#fffbeb";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 240, 240);
      ctx.fillStyle = "#b45309";
      ctx.font = "bold 30px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ICE COLD!", 128, 62);
      ctx.fillStyle = "#15803d";
      ctx.font = "900 72px sans-serif";
      ctx.fillText("$" + state.price.toFixed(2), 128, 160);
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText("PER CUP", 128, 212);
      signCanvas.texture.needsUpdate = true;

      for (var i = 0; i < flyerMeshes.length; i++) {
        flyerMeshes[i].visible = i < state.flyersOnSign;
      }
    }

    /* ---- 5d. Press Station & Upgrade Visual Tiers ---- */
    var pressStation = new THREE.Group();
    pressStation.position.set(pack.stations.press.x, 0, pack.stations.press.z);
    var pressBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 1.1), woodMat);
    pressBase.position.y = 0.475;
    pressBase.castShadow = true;
    pressStation.add(pressBase);

    var pressArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.24, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.3 })
    );
    pressArm.position.y = 1.25;
    pressArm.castShadow = true;
    pressStation.add(pressArm);
    pressStation.userData = { interactType: "press" };
    worldGroup.add(pressStation);
    clickables.push(pressStation);
    var pressSquash = 0;

    // Glowing Upgrade Drop Slot behind stand
    var slotPos = pack.stations.upgradeSlot;
    var upgradeSlotRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.25 })
    );
    upgradeSlotRing.rotation.x = -Math.PI / 2;
    upgradeSlotRing.position.set(slotPos.x, 0.04, slotPos.z);
    worldGroup.add(upgradeSlotRing);

    // Visual Upgrade Props (toggled on as tiers increase!)
    var visualUpgrades = {};

    // Cold Chain cooler beside counter
    var coolerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.7, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 })
    );
    coolerMesh.position.set(1.8, 0.35, 0.55);
    coolerMesh.castShadow = true;
    coolerMesh.visible = false;
    standGroup.add(coolerMesh);
    visualUpgrades.cooler = coolerMesh;

    // Curb Tier 2: Striped Umbrella
    var umbGroup = new THREE.Group();
    umbGroup.position.set(-1.3, 0, -0.35);
    var umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), trimMat);
    umbPole.position.y = 1.8;
    umbGroup.add(umbPole);
    var umbTex = scene3d.makeCanvasTex(256, 256, function (ctx, w, h) {
      for (var i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#facc15" : "#ffffff";
        ctx.fillRect((w / 8) * i, 0, w / 8, h);
      }
    }).texture;
    var umbTop = new THREE.Mesh(
      new THREE.ConeGeometry(2.35, 0.78, 12),
      new THREE.MeshStandardMaterial({ map: umbTex, roughness: 0.65 })
    );
    umbTop.position.y = 3.55;
    umbTop.castShadow = true;
    umbGroup.add(umbTop);
    umbGroup.visible = false;
    standGroup.add(umbGroup);
    visualUpgrades.umbrella = umbGroup;

    // Curb Tier 3: Warm String Lights + Boombox
    var lightsGroup = new THREE.Group();
    var bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff099, emissive: 0xffb703, emissiveIntensity: 1.4 });
    for (var b = 0; b < 7; b++) {
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bulbMat);
      bulb.position.set(-1.65 + b * 0.55, 2.86 - Math.sin((b / 6) * Math.PI) * 0.25, -0.4);
      lightsGroup.add(bulb);
    }
    var boombox = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.34, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    boombox.position.set(-1.42, 1.34, -0.2);
    lightsGroup.add(boombox);
    lightsGroup.visible = false;
    standGroup.add(lightsGroup);
    visualUpgrades.lights = lightsGroup;

    // Curb Tier 4: GIANT INFLATABLE LEMON (towers over the cul-de-sac!)
    var inflatableGroup = new THREE.Group();
    inflatableGroup.position.set(3.4, 0, -2.0);
    var infBody = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xffe600, emissive: 0xb59b00, emissiveIntensity: 0.2, roughness: 0.3 })
    );
    infBody.scale.set(1.0, 1.38, 1.0);
    infBody.position.y = 2.05;
    infBody.castShadow = true;
    inflatableGroup.add(infBody);
    // Cute sunglasses on the inflatable lemon
    var shades = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.36, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 })
    );
    shades.position.set(0, 2.4, 1.32);
    inflatableGroup.add(shades);
    inflatableGroup.visible = false;
    standGroup.add(inflatableGroup);
    visualUpgrades.inflatable = inflatableGroup;

    // Pour Tier 4: Fountain Bar glow ring
    var fountainGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.06, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xffe14d, emissive: 0xffae00, emissiveIntensity: 0.9 })
    );
    fountainGlow.rotation.x = Math.PI / 2;
    fountainGlow.position.set(-0.35, 1.24, 0.15);
    fountainGlow.visible = false;
    standGroup.add(fountainGlow);
    visualUpgrades.fountain = fountainGlow;

    /* ---- 6. Across the Street: Chad's Mega-Ade ---- */
    var chadPos = pack.stations.chadStand;
    var chadGroup = new THREE.Group();
    chadGroup.position.set(chadPos.x, 0, chadPos.z);
    chadGroup.rotation.y = Math.PI;
    var chadMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
    var chadCounter = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.15, 1.4), chadMat);
    chadCounter.position.y = 0.575;
    chadCounter.castShadow = true;
    chadGroup.add(chadCounter);

    var chadBannerTex = scene3d.makeCanvasTex(512, 128, function (ctx, w, h) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = "#facc15";
      ctx.font = "900 48px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CHAD'S MEGA-ADE", w / 2, 82);
    }).texture;
    var chadBanner = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.75, 0.18),
      new THREE.MeshStandardMaterial({ map: chadBannerTex })
    );
    chadBanner.position.set(0, 2.75, -0.5);
    chadGroup.add(chadBanner);

    var chadPoleL = new THREE.Mesh(poleGeo, chadMat);
    chadPoleL.position.set(-1.85, 1.4, -0.5);
    chadGroup.add(chadPoleL);
    var chadPoleR = new THREE.Mesh(poleGeo, chadMat);
    chadPoleR.position.set(1.85, 1.4, -0.5);
    chadGroup.add(chadPoleR);

    // Chad's 50¢ Price War Boombox (pulses when Price War active!)
    var chadBoom = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.6, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xef4444, emissiveIntensity: 0.4 })
    );
    chadBoom.position.set(1.5, 1.45, 0.25);
    chadBoom.visible = false;
    chadGroup.add(chadBoom);

    // Chad character himself
    var chadChar = buildStylizedPerson(0xef4444, 0x0f172a);
    chadChar.position.set(0, 0, -0.95);
    chadGroup.add(chadChar);
    worldGroup.add(chadGroup);

    /* ---- 7. Stylized Person Factory (Shared Geometries & Cached Materials — Zero GPU Leaks!) ---- */
    var sharedPersonGeos = {
      body: new THREE.CapsuleGeometry(0.28, 0.52, 6, 10),
      head: new THREE.SphereGeometry(0.27, 12, 10),
      hat: new THREE.CylinderGeometry(0.26, 0.3, 0.14, 12),
      brim: new THREE.BoxGeometry(0.32, 0.05, 0.24),
      eye: new THREE.SphereGeometry(0.04, 6, 6),
      cup: new THREE.CylinderGeometry(0.08, 0.06, 0.2, 8)
    };
    var sharedSkinMat = new THREE.MeshStandardMaterial({ color: 0xffd5b0, roughness: 0.6 });
    var sharedEyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    var sharedCupMat = new THREE.MeshStandardMaterial({ color: 0xffe84d, emissive: 0xd99b00, emissiveIntensity: 0.15 });
    var colorMatCache = Object.create(null);

    function getCachedClothMat(hex, roughness) {
      var key = String(hex) + "_" + String(roughness);
      if (!colorMatCache[key]) {
        colorMatCache[key] = new THREE.MeshStandardMaterial({ color: hex, roughness: roughness });
      }
      return colorMatCache[key];
    }

    function buildStylizedPerson(shirtHex, hatHex) {
      var g = new THREE.Group();
      var body = new THREE.Mesh(sharedPersonGeos.body, getCachedClothMat(shirtHex, 0.65));
      body.position.y = 0.66;
      body.castShadow = true;
      g.add(body);

      var head = new THREE.Mesh(sharedPersonGeos.head, sharedSkinMat);
      head.position.y = 1.32;
      head.castShadow = true;
      g.add(head);

      var hatMat = getCachedClothMat(hatHex, 0.5);
      var hat = new THREE.Mesh(sharedPersonGeos.hat, hatMat);
      hat.position.y = 1.54;
      hat.castShadow = true;
      g.add(hat);

      var brim = new THREE.Mesh(sharedPersonGeos.brim, hatMat);
      brim.position.set(0, 1.5, 0.22);
      g.add(brim);

      var eyeL = new THREE.Mesh(sharedPersonGeos.eye, sharedEyeMat);
      eyeL.position.set(-0.09, 1.34, 0.24);
      var eyeR = new THREE.Mesh(sharedPersonGeos.eye, sharedEyeMat);
      eyeR.position.set(0.09, 1.34, 0.24);
      g.add(eyeL, eyeR);

      var cup = new THREE.Mesh(sharedPersonGeos.cup, sharedCupMat);
      cup.position.set(0.34, 0.85, 0.24);
      cup.visible = false;
      g.add(cup);

      g.userData.parts = { body: body, head: head, eyeL: eyeL, eyeR: eyeR, cup: cup };
      return g;
    }

    /* ---- 8. Playable Entrepreneur Character ---- */
    var playerMesh = buildStylizedPerson(0xf59e0b, 0xffe135);
    playerMesh.position.set(0, 0, -1.2);
    // Carried Cardboard Box overhead
    var boxTex = scene3d.makeCanvasTex(128, 128, function (ctx, w, h) {
      ctx.fillStyle = "#c9965b";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(0, 48, w, 30);
      ctx.fillStyle = "#1e293b";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CITRUS-EXP", 64, 69);
    }).texture;
    var boxMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.82 });
    var carriedBoxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.66), boxMat);
    carriedBoxMesh.position.set(0, 1.98, 0.15);
    carriedBoxMesh.castShadow = true;
    carriedBoxMesh.visible = false;
    playerMesh.add(carriedBoxMesh);
    worldGroup.add(playerMesh);

    /* ---- 9. Citrus-Express Delivery Van (rolls by curb on delivery!) ---- */
    var vanGroup = new THREE.Group();
    var vanBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.75, 1.65),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.45 })
    );
    vanBody.position.y = 1.1;
    vanBody.castShadow = true;
    vanGroup.add(vanBody);
    var vanCab = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.2, 1.55),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 })
    );
    vanCab.position.set(1.9, 0.9, 0);
    vanGroup.add(vanCab);
    vanGroup.position.set(-28, 0, 6.7);
    vanGroup.visible = false;
    worldGroup.add(vanGroup);
    var vanDriveTimer = 0;

    function triggerDeliveryVan() {
      vanDriveTimer = 3.6;
      vanGroup.visible = true;
      vanGroup.position.x = -24;
    }

    /* ---- 10. Dynamic Entity Mesh Pools (Customers, Ground Lemons, Curb Boxes, Wasps, Crew) ---- */
    var customerMeshes = Object.create(null);
    var groundLemonMeshes = Object.create(null);
    var curbBoxMeshes = Object.create(null);
    var waspMeshes = Object.create(null);
    var crewMeshes = Object.create(null);

    // Pre-create Crew meshes (added to clickables ONLY once hired so invisible crew never intercept rays!)
    for (var c = 0; c < pack.crew.length; c++) {
      var cm = pack.crew[c];
      var cMesh = buildStylizedPerson(new THREE.Color(cm.color).getHex(), 0xffffff);
      cMesh.position.set(cm.x, 0, cm.z);
      cMesh.visible = false;
      cMesh.userData.interactType = "crew";
      cMesh.userData.crewId = cm.id;
      cMesh.userData.inClickables = false;
      worldGroup.add(cMesh);
      crewMeshes[cm.id] = cMesh;
    }

    var waspBodyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xaa6600, emissiveIntensity: 0.35 });
    var waspStripeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
    var waspWingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    var waspHitMat = new THREE.MeshBasicMaterial({ visible: false });
    var sharedWaspGeos = {
      body: new THREE.SphereGeometry(0.16, 8, 8),
      stripe: new THREE.CylinderGeometry(0.14, 0.14, 0.1, 8),
      wing: new THREE.PlaneGeometry(0.28, 0.14),
      hit: new THREE.SphereGeometry(1.05, 8, 6)
    };
    var sharedCurbBoxGeo = new THREE.BoxGeometry(0.75, 0.62, 0.75);

    function createWaspMesh(waspId) {
      var g = new THREE.Group();
      var b1 = new THREE.Mesh(sharedWaspGeos.body, waspBodyMat);
      b1.scale.set(1.3, 0.9, 0.9);
      var b2 = new THREE.Mesh(sharedWaspGeos.stripe, waspStripeMat);
      b2.rotation.z = Math.PI / 2;
      var wingL = new THREE.Mesh(sharedWaspGeos.wing, waspWingMat);
      wingL.position.set(0, 0.15, 0.14);
      wingL.rotation.x = 0.7;
      var wingR = new THREE.Mesh(sharedWaspGeos.wing, waspWingMat);
      wingR.position.set(0, 0.15, -0.14);
      wingR.rotation.x = -0.7;
      var hit = new THREE.Mesh(sharedWaspGeos.hit, waspHitMat);
      g.add(b1, b2, wingL, wingR, hit);
      g.userData = { interactType: "wasp", waspId: waspId, wingL: wingL, wingR: wingR };
      return g;
    }

    /* ---- 11. Sync Visual World with Simulation State Every Frame ---- */
    var elapsed = 0;

    function sync(state, player, dt) {
      elapsed += dt;

      // Palm wind sway
      for (var p = 0; p < swayPalms.length; p++) {
        var sp = swayPalms[p];
        sp.crown.rotation.z = Math.sin(elapsed * 1.45 + sp.phase) * sp.amp;
        sp.crown.rotation.x = Math.cos(elapsed * 1.1 + sp.phase) * sp.amp * 0.6;
      }

      // Heat shimmer visibility
      var shimmerTarget = state.heatwaveActive ? 0.18 : state.phase === "rush" ? 0.06 : 0;
      shimmerMat.opacity = shimmerTarget * (0.7 + 0.3 * Math.sin(elapsed * 9.0));

      // Lemon tree shake bounce
      if (treeShakeAnim > 0) {
        treeShakeAnim = Math.max(0, treeShakeAnim - dt * 3.5);
        crownGroup.rotation.z = Math.sin(treeShakeAnim * 24) * 0.18 * treeShakeAnim;
        crownGroup.scale.set(1 + treeShakeAnim * 0.08, 1 - treeShakeAnim * 0.06, 1 + treeShakeAnim * 0.08);
      } else {
        crownGroup.rotation.z = 0;
        crownGroup.scale.set(1, 1, 1);
      }

      // Press squash animation
      if (pressSquash > 0) {
        pressSquash = Math.max(0, pressSquash - dt * 4.2);
        pressArm.position.y = 1.25 - Math.sin(pressSquash * Math.PI) * 0.32;
      } else {
        pressArm.position.y = 1.25;
      }

      // Stand BRB sign & upgrade slot glow
      brbSign.visible = !!state.standClosedReason;
      upgradeSlotRing.material.opacity = state.carryingBox ? (0.55 + 0.35 * Math.sin(elapsed * 7)) : 0.14;
      upgradeSlotRing.scale.setScalar(state.carryingBox ? (1.05 + 0.1 * Math.sin(elapsed * 7)) : 1.0);

      // Pitcher liquid level, slosh wobble, sour tint, & shrinking 3D ice cubes
      var pourTiers = pack.upgrades.pour.tiers;
      var pourIdx = Math.max(0, Math.min(pourTiers.length - 1, Math.floor(state.upgrades.pour || 0)));
      var cap = pourTiers[pourIdx].pitcherCap;
      var fillFrac = Math.max(0.02, Math.min(1, state.pitcherCups / Math.max(1, cap)));
      pitcherLiquid.visible = state.pitcherCups > 0.05;
      pitcherLiquid.scale.y = fillFrac;
      pitcherLiquid.position.y = 0.04 + fillFrac * 0.31;
      pitcherLiquid.rotation.z = Math.sin(elapsed * 4.2) * 0.045;

      var twistColor = 0xffe84d;
      if (state.sourCupsLeft > 0) twistColor = 0x99d959;
      else if (state.activeTwist === "mint") twistColor = 0x8ef0a8;
      else if (state.activeTwist === "strawberry") twistColor = 0xff7597;
      else if (state.activeTwist === "chili") twistColor = 0xff8c42;
      liquidMat.color.setHex(twistColor);

      for (var ic = 0; ic < iceCubes.length; ic++) {
        var cubeAmt = Math.max(0, Math.min(1, state.pitcherIce - ic));
        iceCubes[ic].visible = state.pitcherCups > 0.1 && cubeAmt > 0.05;
        var s = 0.25 + cubeAmt * 0.85;
        iceCubes[ic].scale.setScalar(s);
        iceCubes[ic].position.y = 0.08 + fillFrac * 0.56 + Math.sin(elapsed * 3.5 + ic) * 0.025;
      }

      // Physical Cash Jar fill level (logarithmic feel so early $20-$500 and late $5000+ both feel rewarding!)
      var jarFrac = Math.min(1, Math.log10(Math.max(1, state.cash) + 10) / 4.1);
      jarCoinFill.scale.y = Math.max(0.06, jarFrac);
      jarCoinFill.position.y = 0.03 + jarFrac * 0.23;

      // Stand visual upgrades
      visualUpgrades.cooler.visible = (state.upgrades.cold || 0) >= 1;
      visualUpgrades.umbrella.visible = (state.upgrades.curb || 0) >= 2;
      visualUpgrades.lights.visible = (state.upgrades.curb || 0) >= 3;
      visualUpgrades.inflatable.visible = (state.upgrades.curb || 0) >= 4;
      visualUpgrades.fountain.visible = (state.upgrades.pour || 0) >= 4;
      if (visualUpgrades.inflatable.visible) {
        visualUpgrades.inflatable.scale.y = 1 + Math.sin(elapsed * 3.2) * 0.06;
        visualUpgrades.inflatable.rotation.y = Math.sin(elapsed * 1.4) * 0.22;
      }

      // Chad's Price War boombox pulse
      chadBoom.visible = state.priceWarActive || state.showdownActive;
      if (chadBoom.visible) {
        var beat = 1 + Math.abs(Math.sin(elapsed * 9.5)) * 0.14;
        chadBoom.scale.set(beat, beat, beat);
      }
      chadChar.position.y = Math.abs(Math.sin(elapsed * 4.5)) * 0.08;

      // Redraw physical chalkboard & sidewalk price sign if changed
      redrawChalkboard(state);
      redrawPriceSign(state);

      // Player character transform, bounce-walk & carried box
      playerMesh.position.x = player.x;
      playerMesh.position.z = player.z;
      playerMesh.rotation.y = player.facing;
      var moveMag = Math.hypot(player.vx, player.vz);
      playerMesh.position.y = moveMag > 0.2 ? Math.abs(Math.sin(elapsed * 12)) * 0.12 : 0;
      var squash = moveMag > 0.2 ? 1 + Math.sin(elapsed * 24) * 0.04 : 1;
      playerMesh.scale.set(1 / squash, squash, 1 / squash);
      carriedBoxMesh.visible = !!state.carryingBox;

      // Delivery van animation
      if (vanDriveTimer > 0) {
        vanDriveTimer -= dt;
        vanGroup.position.x += 14.5 * dt;
        vanGroup.position.y = Math.abs(Math.sin(elapsed * 22)) * 0.03;
        if (vanDriveTimer <= 0) vanGroup.visible = false;
      }

      // Sync Ground Lemons
      var activeLems = Object.create(null);
      for (var l = 0; l < state.groundLemons.length; l++) {
        var lem = state.groundLemons[l];
        activeLems[lem.id] = true;
        var lm = groundLemonMeshes[lem.id];
        if (!lm) {
          lm = new THREE.Mesh(lemonGeo, lemonMat);
          lm.castShadow = true;
          worldGroup.add(lm);
          groundLemonMeshes[lem.id] = lm;
        }
        lm.position.set(lem.x, lem.y, lem.z);
        lm.rotation.y += dt * 1.8;
      }
      for (var lid in groundLemonMeshes) {
        if (!activeLems[lid]) {
          worldGroup.remove(groundLemonMeshes[lid]);
          delete groundLemonMeshes[lid];
        }
      }

      // Sync Curb Delivery Boxes
      var activeBoxes = Object.create(null);
      for (var bi = 0; bi < state.curbBoxes.length; bi++) {
        var bx = state.curbBoxes[bi];
        activeBoxes[bx.id] = true;
        var bm = curbBoxMeshes[bx.id];
        if (!bm) {
          bm = new THREE.Mesh(sharedCurbBoxGeo, boxMat);
          bm.castShadow = true;
          bm.userData = { interactType: "curbBox", boxId: bx.id };
          worldGroup.add(bm);
          clickables.push(bm);
          curbBoxMeshes[bx.id] = bm;
        }
        bm.position.set(bx.x, 0.34 + Math.abs(Math.sin(elapsed * 4.2 + bi)) * 0.07, bx.z);
      }
      for (var bid in curbBoxMeshes) {
        if (!activeBoxes[bid]) {
          var rem = curbBoxMeshes[bid];
          worldGroup.remove(rem);
          var ci = clickables.indexOf(rem);
          if (ci >= 0) clickables.splice(ci, 1);
          delete curbBoxMeshes[bid];
        }
      }

      // Sync Customers
      var activeCusts = Object.create(null);
      for (var k = 0; k < state.customers.length; k++) {
        var cu = state.customers[k];
        activeCusts[cu.id] = true;
        var cmsh = customerMeshes[cu.id];
        if (!cmsh) {
          cmsh = buildStylizedPerson(
            new THREE.Color(cu.shirtColor).getHex(),
            new THREE.Color(cu.hatColor).getHex()
          );
          worldGroup.add(cmsh);
          customerMeshes[cu.id] = cmsh;
        }
        var dx = cu.x - cmsh.position.x;
        var dz = cu.z - cmsh.position.z;
        cmsh.position.x = cu.x;
        cmsh.position.z = cu.z;
        cmsh.position.y = Math.abs(Math.sin(cu.bobPhase)) * (cu.state === "waiting" ? 0.04 : 0.13);
        if (Math.hypot(dx, dz) > 0.004) {
          cmsh.rotation.y = Math.atan2(dx, dz);
        } else if (cu.state === "waiting") {
          cmsh.rotation.y = Math.PI; // Face the stand
        }
        // Face swap & held cup
        var parts = cmsh.userData.parts;
        parts.cup.visible = cu.state === "leaving";
        if (cu.face === "sparkle") {
          parts.eyeL.scale.setScalar(1.45);
          parts.eyeR.scale.setScalar(1.45);
          parts.head.scale.set(1.06, 1.06, 1.06);
        } else if (cu.face === "pucker") {
          parts.eyeL.scale.set(1.2, 0.45, 1);
          parts.eyeR.scale.set(1.2, 0.45, 1);
          parts.head.scale.set(0.92, 1.08, 0.92);
        } else {
          parts.eyeL.scale.setScalar(1);
          parts.eyeR.scale.setScalar(1);
          parts.head.scale.set(1, 1, 1);
        }
      }
      for (var cuid in customerMeshes) {
        if (!activeCusts[cuid]) {
          worldGroup.remove(customerMeshes[cuid]);
          delete customerMeshes[cuid];
        }
      }

      // Sync Wasps
      var activeWasps = Object.create(null);
      for (var wi = 0; wi < state.wasps.length; wi++) {
        var wp = state.wasps[wi];
        activeWasps[wp.id] = true;
        var wm = waspMeshes[wp.id];
        if (!wm) {
          wm = createWaspMesh(wp.id);
          worldGroup.add(wm);
          clickables.push(wm);
          waspMeshes[wp.id] = wm;
        }
        wm.position.set(
          -0.35 + Math.cos(wp.orbitPhase) * 0.52,
          2.05 + Math.sin(wp.orbitPhase * 2) * 0.16,
          0.15 + Math.sin(wp.orbitPhase) * 0.52
        );
        wm.rotation.y = -wp.orbitPhase;
        var flap = Math.sin(elapsed * 55) * 0.55;
        wm.userData.wingL.rotation.x = 0.6 + flap;
        wm.userData.wingR.rotation.x = -0.6 - flap;
      }
      for (var wid in waspMeshes) {
        if (!activeWasps[wid]) {
          var wrem = waspMeshes[wid];
          worldGroup.remove(wrem);
          var widx = clickables.indexOf(wrem);
          if (widx >= 0) clickables.splice(widx, 1);
          delete waspMeshes[wid];
        }
      }

      // Sync Crew Helpers (register in clickables ONLY when hired!)
      for (var cr = 0; cr < pack.crew.length; cr++) {
        var cdef = pack.crew[cr];
        var cslot = state.crew[cdef.id];
        var cmesh = crewMeshes[cdef.id];
        cmesh.visible = !!cslot.hired;
        if (cslot.hired && !cmesh.userData.inClickables) {
          cmesh.userData.inClickables = true;
          clickables.push(cmesh);
        } else if (!cslot.hired && cmesh.userData.inClickables) {
          cmesh.userData.inClickables = false;
          var cidx = clickables.indexOf(cmesh);
          if (cidx >= 0) clickables.splice(cidx, 1);
        }
        if (cslot.hired) {
          var tired = cslot.energy <= 0;
          cmesh.position.y = tired ? 0 : Math.abs(Math.sin(elapsed * 5 + cr)) * 0.08;
          cmesh.rotation.x = tired ? 0.25 : 0; // Slumped when tired!
        }
      }
    }

    return {
      worldGroup: worldGroup,
      clickables: clickables,
      sync: sync,
      triggerTreeShake: function () { treeShakeAnim = 1.0; },
      triggerPressSquash: function () { pressSquash = 1.0; },
      triggerDeliveryVan: triggerDeliveryVan,
      getCashJarWorldPos: function () { return { x: 1.25, y: 1.55, z: 0.2 }; },
      getPitcherWorldPos: function () { return { x: -0.35, y: 1.65, z: 0.15 }; }
    };
  }

  PACKS.createEra1World = createEra1World;
  if (PACKS.lemonadeEra1) {
    PACKS.lemonadeEra1.createWorld = createEra1World;
  }
})(typeof window !== "undefined" ? window : globalThis);
