/* ============================================================================
 * 3D Empire Engine — Three.js 0.180 Scene, Camera, Juice & VFX (engine/scene3d.js)
 * Reusable across Era packs. Zero external assets/textures; procedural CanvasTexture.
 * ============================================================================ */
(function (root) {
  "use strict";

  var LE = (root.LE = root.LE || {});

  function createScene3D(canvas, opts) {
    var THREE = root.THREE;
    if (!THREE) throw new Error("THREE global is required for engine/scene3d.js");
    var options = opts || {};

    var renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8fd3f4);
    scene.fog = new THREE.FogExp2(0xffe7c2, 0.0115);

    var camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.2, 160);
    // Start high among palm tops for the 3-second opening crane shot!
    var baseFov = 48;
    var targetFov = 48;
    var craneTimer = 0;
    var craneDuration = options.skipCrane ? 0 : 2.8;
    var camPos = new THREE.Vector3(14, 21, 27);
    var camLook = new THREE.Vector3(0, 1.2, 3.4);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    /* ---- Sunlit SoCal Lighting (Warm Golden Hour -> Sunset) ---- */
    var hemiLight = new THREE.HemisphereLight(0xfff5dc, 0x5c7c4a, 1.15);
    scene.add(hemiLight);

    var sunLight = new THREE.DirectionalLight(0xffe6b3, 2.2);
    sunLight.position.set(16, 22, 10);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    var rimLight = new THREE.DirectionalLight(0xffb07c, 0.55);
    rimLight.position.set(-14, 8, -12);
    scene.add(rimLight);

    /* ---- Camera Shake & Juice State ---- */
    var shakeMag = 0;
    var fovPunch = 0;

    function addShake(amount) {
      shakeMag = Math.min(0.65, Math.max(shakeMag, amount));
    }

    function punchFov(deg) {
      fovPunch = Math.min(7, Math.max(fovPunch, deg));
    }

    /* ---- Procedural CanvasTexture Helpers ---- */
    function makeCanvasTex(w, h, drawFn, repeatX, repeatY) {
      var c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      var ctx = c.getContext("2d");
      drawFn(ctx, w, h);
      var tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (repeatX || repeatY) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX || 1, repeatY || 1);
      }
      tex.needsUpdate = true;
      return { texture: tex, canvas: c, ctx: ctx };
    }

    /* ---- Pooled Particle Burst System (Zero per-frame allocation) ---- */
    var particles = [];
    var pGeo = new THREE.SphereGeometry(0.11, 7, 6);
    var pGroup = new THREE.Group();
    scene.add(pGroup);
    var pMatCache = Object.create(null);

    function getParticleMat(hex) {
      var key = String(hex);
      if (!pMatCache[key]) {
        pMatCache[key] = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.25,
          roughness: 0.4
        });
      }
      return pMatCache[key];
    }

    function emitBurst(x, y, z, colorHex, count, speed, spreadY) {
      var n = Math.min(28, count || 10);
      var spd = speed || 4.2;
      var up = spreadY !== undefined ? spreadY : 3.8;
      var mat = getParticleMat(colorHex);
      for (var i = 0; i < n; i++) {
        if (particles.length >= 160) break;
        var mesh = new THREE.Mesh(pGeo, mat);
        mesh.position.set(x, y, z);
        var ang = Math.random() * Math.PI * 2;
        var r = 0.4 + Math.random() * 0.8;
        var life = 0.42 + Math.random() * 0.35;
        pGroup.add(mesh);
        particles.push({
          mesh: mesh,
          vx: Math.cos(ang) * spd * r,
          vy: up * (0.6 + Math.random() * 0.7),
          vz: Math.sin(ang) * spd * r,
          life: life,
          maxLife: life
        });
      }
    }

    function emitConfetti(x, y, z) {
      var cols = [0xffe14d, 0xff5f87, 0x38bdf8, 0x4ade80, 0xfb923c];
      for (var i = 0; i < cols.length; i++) {
        emitBurst(x, y + 0.6, z, cols[i], 6, 5.4, 6.2);
      }
    }

    /* ---- Arcing 3D Gold Coins into Cash Jar ---- */
    var coinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12);
    coinGeo.rotateX(Math.PI * 0.5);
    var coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd738,
      emissive: 0xd99b00,
      emissiveIntensity: 0.35,
      metalness: 0.7,
      roughness: 0.22
    });
    var flyingCoins = [];

    function spawnCoinArc(fromX, fromY, fromZ, toX, toY, toZ, count) {
      var n = Math.min(8, count || 1);
      for (var i = 0; i < n; i++) {
        var mesh = new THREE.Mesh(coinGeo, coinMat);
        mesh.position.set(fromX, fromY, fromZ);
        scene.add(mesh);
        flyingCoins.push({
          mesh: mesh,
          sx: fromX + (Math.random() - 0.5) * 0.3,
          sy: fromY,
          sz: fromZ + (Math.random() - 0.5) * 0.3,
          tx: toX,
          ty: toY,
          tz: toZ,
          t: -i * 0.06,
          dur: 0.52 + i * 0.04
        });
      }
    }

    /* ---- Dynamic Time-of-Day + Heatwave Lighting ---- */
    var skyMorning = new THREE.Color(0x9be2ff);
    var skyNoon = new THREE.Color(0x74c9f7);
    var skyHeat = new THREE.Color(0xffc97d);
    var skySunset = new THREE.Color(0xff9466);
    var fogMorning = new THREE.Color(0xfff0d4);
    var fogSunset = new THREE.Color(0xffb485);
    var tmpColor = new THREE.Color();

    function updateLighting(dayFrac, isHeatwave, isRushMode, isShowdown) {
      var f = isShowdown ? 0.84 : Math.max(0, Math.min(1, dayFrac || 0));

      if (f < 0.25) {
        tmpColor.copy(skyMorning).lerp(skyNoon, f / 0.25);
      } else if (f < 0.72) {
        tmpColor.copy(skyNoon);
      } else {
        tmpColor.copy(skyNoon).lerp(skySunset, (f - 0.72) / 0.28);
      }
      if (isHeatwave) tmpColor.lerp(skyHeat, 0.38);
      scene.background.copy(tmpColor);

      scene.fog.color.copy(fogMorning).lerp(fogSunset, Math.max(0, (f - 0.6) / 0.4));
      if (isHeatwave) scene.fog.color.lerp(skyHeat, 0.3);

      // Sun arcs gently across the SoCal cul-de-sac for long golden shadows
      var sunAngle = 0.35 + f * 2.15;
      sunLight.position.set(
        Math.cos(sunAngle) * 24,
        Math.max(7.5, Math.sin(sunAngle) * 24),
        10 + Math.sin(f * Math.PI) * 4
      );
      sunLight.intensity = isShowdown ? 2.45 : isHeatwave ? 2.65 : (1.9 + Math.sin(f * Math.PI) * 0.55);
      sunLight.color.setHex(f > 0.72 || isShowdown ? 0xffb36b : isHeatwave ? 0xffd78a : 0xffe8ba);

      renderer.toneMappingExposure = isRushMode ? 1.2 : isHeatwave ? 1.15 : 1.07;
    }

    /* ---- Spring-Damped 3/4 Follow Camera ---- */
    var desiredPos = new THREE.Vector3();
    var desiredLook = new THREE.Vector3();

    function updateCamera(dt, playerX, playerZ, velX, velZ, carryingBox, isRushMode) {
      var pullBack = carryingBox ? 3.2 : 0;
      var leadX = (velX || 0) * 0.32;
      var leadZ = (velZ || 0) * 0.28;

      var followX = playerX * 0.48 + leadX;
      var followZ = playerZ * 0.35 + leadZ;

      // Framed so Stand, Queue, Curb Boxes AND Chad's Mega-Ade across the street stay in view!
      desiredPos.set(followX + 0.8, 14.4 + pullBack * 0.65, followZ + 18.6 + pullBack);
      desiredLook.set(followX * 0.65, 0.9, followZ + 3.6);

      if (craneTimer < craneDuration) {
        craneTimer += dt;
        var p = Math.min(1, craneTimer / craneDuration);
        // Smooth cubic ease-out crane drop from palm tops!
        var ease = 1 - Math.pow(1 - p, 3);
        camPos.set(
          13 * (1 - ease) + desiredPos.x * ease,
          19.5 * (1 - ease) + desiredPos.y * ease,
          24 * (1 - ease) + desiredPos.z * ease
        );
        camLook.set(
          0 * (1 - ease) + desiredLook.x * ease,
          2.2 * (1 - ease) + desiredLook.y * ease,
          2.0 * (1 - ease) + desiredLook.z * ease
        );
      } else {
        var damp = 1 - Math.exp(-6.2 * dt);
        camPos.lerp(desiredPos, damp);
        camLook.lerp(desiredLook, damp);
      }

      // FOV punch decay + Rush micro-shake
      if (fovPunch > 0.01) {
        fovPunch *= Math.exp(-7.5 * dt);
      } else {
        fovPunch = 0;
      }
      targetFov = baseFov + fovPunch + (carryingBox ? 2.5 : 0);
      if (Math.abs(camera.fov - targetFov) > 0.04) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 12);
        camera.updateProjectionMatrix();
      }

      var sx = 0;
      var sy = 0;
      // Crisp event-driven camera shake only (no constant jitter during Rush Mode!)
      var activeShake = shakeMag;
      if (activeShake > 0.002) {
        sx = (Math.random() - 0.5) * activeShake;
        sy = (Math.random() - 0.5) * activeShake;
      }
      if (shakeMag > 0.001) {
        shakeMag *= Math.exp(-9.0 * dt);
      } else {
        shakeMag = 0;
      }

      camera.position.set(camPos.x + sx, camPos.y + sy, camPos.z);
      camera.lookAt(camLook);
    }

    /* ---- Update Particles & Arcing Coins ---- */
    function updateEffects(dt) {
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          pGroup.remove(p.mesh);
          particles.splice(i, 1);
          continue;
        }
        p.vy -= 13.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        var s = Math.max(0.01, p.life / p.maxLife);
        p.mesh.scale.setScalar(s);
      }

      for (var c = flyingCoins.length - 1; c >= 0; c--) {
        var fc = flyingCoins[c];
        fc.t += dt / fc.dur;
        if (fc.t < 0) continue;
        if (fc.t >= 1) {
          scene.remove(fc.mesh);
          flyingCoins.splice(c, 1);
          continue;
        }
        var u = fc.t;
        var arcH = 2.4 * 4 * u * (1 - u);
        fc.mesh.position.set(
          fc.sx + (fc.tx - fc.sx) * u,
          fc.sy + (fc.ty - fc.sy) * u + arcH,
          fc.sz + (fc.tz - fc.sz) * u
        );
        fc.mesh.rotation.y += dt * 14;
      }
    }

    /* ---- Raycast Picking & 3D->2D Screen Projection ---- */
    var raycaster = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    var projVec = new THREE.Vector3();

    function pickObjects(clientX, clientY, targets) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return [];
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(targets, true);
    }

    function projectToScreen(x, y, z) {
      projVec.set(x, y, z).project(camera);
      var rect = canvas.getBoundingClientRect();
      return {
        x: (projVec.x * 0.5 + 0.5) * rect.width,
        y: (-projVec.y * 0.5 + 0.5) * rect.height,
        visible: projVec.z >= -1 && projVec.z <= 1
      };
    }

    function resize() {
      var w = canvas.clientWidth || root.innerWidth || 1280;
      var h = canvas.clientHeight || root.innerHeight || 720;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }

    function render() {
      renderer.render(scene, camera);
    }

    return {
      THREE: THREE,
      renderer: renderer,
      scene: scene,
      camera: camera,
      makeCanvasTex: makeCanvasTex,
      addShake: addShake,
      punchFov: punchFov,
      emitBurst: emitBurst,
      emitConfetti: emitConfetti,
      spawnCoinArc: spawnCoinArc,
      updateLighting: updateLighting,
      updateCamera: updateCamera,
      updateEffects: updateEffects,
      pickObjects: pickObjects,
      projectToScreen: projectToScreen,
      resize: resize,
      render: render,
      isCraneDone: function () { return craneTimer >= craneDuration; }
    };
  }

  LE.createScene3D = createScene3D;
})(typeof window !== "undefined" ? window : globalThis);
