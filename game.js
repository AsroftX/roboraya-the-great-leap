window.addEventListener("DOMContentLoaded", async () => {
  const canvas = document.getElementById("renderCanvas");
  const engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });

  // Elemen HUD
  const coinCountEl = document.getElementById("coinCount");
  const checkpointLabelEl = document.getElementById("checkpointLabel");
  const timerTextEl = document.getElementById("timerText");
  const toastEl = document.getElementById("toast");
  const winModalEl = document.getElementById("winModal");
  const finalCoinsEl = document.getElementById("finalCoins");
  const finalTimeEl = document.getElementById("finalTime");
  const restartBtn = document.getElementById("restartBtn");

  // Konstanta Gameplay
  const GRAVITY = -28;
  const MOVE_SPEED = 9.5;
  const JUMP_SPEED = 12.5;
  const FALL_RESET_Y = -12;
  const CHARACTER_RADIUS = 0.55;
  const CHARACTER_HEIGHT = 1.8;

  // State Game
  let isFinished = false;
  let elapsedTime = 0;
  let collectedCoins = 0;
  let activeCheckpointIndex = 0;
  let currentSpawn = new BABYLON.Vector3(0, 2, 0);
  let verticalVelocity = 0;
  let isGrounded = false;
  let toastTimeout = null;

  // Di luar loop (bersama state game)
  const desiredCamTarget = new BABYLON.Vector3();

  const inputMap = {};
  window.addEventListener("keydown", (e) => {
    inputMap[e.code] = true;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "KeyR" && !isFinished) {
      respawnAtCheckpoint("Kembali ke checkpoint");
    }
  });
  window.addEventListener("keyup", (e) => {
    inputMap[e.code] = false;
  });

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastEl.classList.add("hidden");
    }, 1800);
  }

  function formatTime(sec) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const mm = String(mins).padStart(2, "0");
    const ss = rem.toFixed(1).padStart(4, "0");
    return `${mm}:${ss}`;
  }

  // Membuat Scene
  const scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0.05, 0.08, 0.18, 1.0);

  // Pencahayaan
  const hemiLight = new BABYLON.HemisphericLight("hemiLight", new BABYLON.Vector3(0, 1, 0), scene);
  hemiLight.intensity = 0.85;

  const dirLight = new BABYLON.DirectionalLight("dirLight", new BABYLON.Vector3(-0.6, -1, 0.5), scene);
  dirLight.position = new BABYLON.Vector3(20, 35, -20);
  dirLight.intensity = 1.2;

  const shadowGenerator = new BABYLON.ShadowGenerator(1024, dirLight);
  shadowGenerator.usePercentageCloserFiltering = true;

  // Kamera Third-Person
  const camera = new BABYLON.ArcRotateCamera(
    "thirdPersonCam",
    Math.PI / 2,
    Math.PI / 3.1,
    11,
    new BABYLON.Vector3(0, 2, 0),
    scene
  );
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 6;
  camera.upperRadiusLimit = 18;
  camera.lowerBetaLimit = 0.25;
  camera.upperBetaLimit = Math.PI / 2.15;
  camera.wheelPrecision = 25;
  camera.panningSensibility = 0; // Fokus mengikuti karakter

  // Root Karakter
  const playerRoot = new BABYLON.TransformNode("playerRoot", scene);
  playerRoot.position.copyFrom(currentSpawn);

  // Memuat Model Karakter GLB
  let animGroups = [];
  try {
    const result = await BABYLON.SceneLoader.ImportMeshAsync(
      "",
      "/assets/",
      "quaternius_cc0-robot-1296.glb",
      scene
    );
    animGroups = result.animationGroups || [];
    result.meshes.forEach((mesh) => {
      if (mesh !== result.meshes[0]) {
        mesh.parent = playerRoot;
        mesh.receiveShadows = true;
        shadowGenerator.addShadowCaster(mesh);
      }
    });
    // Hapus root kosong bawaan GLB jika ada
    if (result.meshes[0] && result.meshes[0].name === "__root__") {
      result.meshes[0].dispose();
    }
    playerRoot.scaling = new BABYLON.Vector3(1, 1, 1);
  } catch (err) {
    console.warn("Gagal memuat /assets/quaternius_cc0-robot-1296.glb, memakai fallback mesh:", err);
    const fallback = BABYLON.MeshBuilder.CreateCapsule(
      "fallbackRobot",
      { height: CHARACTER_HEIGHT, radius: CHARACTER_RADIUS * 0.75 },
      scene
    );
    fallback.position.y = CHARACTER_HEIGHT / 2;
    fallback.parent = playerRoot;
    shadowGenerator.addShadowCaster(fallback);
  }

  function playAnim(keyword) {
    if (!animGroups.length) return;
    const target = animGroups.find((g) => g.name.toLowerCase().includes(keyword));
    if (!target || target.isPlaying) return;
    animGroups.forEach((g) => g.stop());
    target.start(true);
  }

  // Material Level
  const platformMat = new BABYLON.StandardMaterial("platformMat", scene);
  platformMat.diffuseColor = new BABYLON.Color3(0.18, 0.28, 0.46);
  platformMat.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);

  const checkpointMat = new BABYLON.StandardMaterial("checkpointMat", scene);
  checkpointMat.diffuseColor = new BABYLON.Color3(0.13, 0.59, 0.95);
  checkpointMat.emissiveColor = new BABYLON.Color3(0.04, 0.2, 0.35);

  const hazardMat = new BABYLON.StandardMaterial("hazardMat", scene);
  hazardMat.diffuseColor = new BABYLON.Color3(0.94, 0.27, 0.27);
  hazardMat.emissiveColor = new BABYLON.Color3(0.35, 0.05, 0.05);

  const coinMat = new BABYLON.StandardMaterial("coinMat", scene);
  coinMat.diffuseColor = new BABYLON.Color3(1.0, 0.8, 0.15);
  coinMat.emissiveColor = new BABYLON.Color3(0.35, 0.25, 0.02);

  const finishMat = new BABYLON.StandardMaterial("finishMat", scene);
  finishMat.diffuseColor = new BABYLON.Color3(0.13, 0.77, 0.45);
  finishMat.emissiveColor = new BABYLON.Color3(0.05, 0.3, 0.15);

  // Penyimpanan Objek Level
  const platforms = [];
  const movingPlatforms = [];
  const hazards = [];
  const checkpoints = [];
  const coins = [];

  function createPlatform(name, width, height, depth, pos, mat = platformMat) {
    const mesh = BABYLON.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    mesh.position.copyFrom(pos);
    mesh.material = mat;
    mesh.receiveShadows = true;
    shadowGenerator.addShadowCaster(mesh);
    platforms.push(mesh);
    return mesh;
  }

  function createMovingPlatform(name, width, height, depth, posA, posB, speed = 1.6) {
    const mesh = BABYLON.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    mesh.position.copyFrom(posA);
    mesh.material = platformMat;
    mesh.receiveShadows = true;
    shadowGenerator.addShadowCaster(mesh);
    platforms.push(mesh);

    movingPlatforms.push({
      mesh,
      posA: posA.clone(),
      posB: posB.clone(),
      speed,
      phase: Math.random() * Math.PI * 2,
      prevPos: posA.clone()
    });
    return mesh;
  }

  function createHazard(name, width, height, depth, pos, moveAxis = null, range = 0, speed = 2) {
    const mesh = BABYLON.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    mesh.position.copyFrom(pos);
    mesh.material = hazardMat;
    shadowGenerator.addShadowCaster(mesh);
    hazards.push({
      mesh,
      basePos: pos.clone(),
      moveAxis,
      range,
      speed,
      phase: Math.random() * Math.PI * 2
    });
    return mesh;
  }

  function createCheckpoint(index, label, pos) {
    const pad = BABYLON.MeshBuilder.CreateCylinder(
      `cp_${index}`,
      { diameter: 3.2, height: 0.35 },
      scene
    );
    pad.position.set(pos.x, pos.y + 0.18, pos.z);
    pad.material = checkpointMat;
    pad.receiveShadows = true;

    checkpoints.push({
      index,
      label,
      spawnPos: new BABYLON.Vector3(pos.x, pos.y + 0.6, pos.z),
      mesh: pad,
      activated: index === 0
    });
  }

  function createCoin(id, pos) {
    const coin = BABYLON.MeshBuilder.CreateCylinder(
      `coin_${id}`,
      { diameter: 1.1, height: 0.22, tessellation: 24 },
      scene
    );
    coin.rotation.x = Math.PI / 2;
    coin.position.copyFrom(pos);
    coin.material = coinMat;
    coins.push({
      id,
      mesh: coin,
      baseY: pos.y,
      collected: false
    });
  }

  // Bangun Level (memanjang ke arah +Z)
  // Bagian 1: Start & Loncatan Awal
  createPlatform("startPlat", 7, 1, 7, new BABYLON.Vector3(0, 0, 0));
  createCheckpoint(0, "#1 (Start)", new BABYLON.Vector3(0, 0.5, 0));

  createPlatform("plat1", 5, 1, 5, new BABYLON.Vector3(0, 0.6, 9));
  createPlatform("plat2", 5, 1, 5, new BABYLON.Vector3(3.5, 1.3, 17));
  createPlatform("plat3", 5, 1, 5, new BABYLON.Vector3(0, 2.0, 25));

  createCoin(1, new BABYLON.Vector3(0, 2.2, 9));
  createCoin(2, new BABYLON.Vector3(3.5, 2.9, 17));
  createCoin(3, new BABYLON.Vector3(0, 3.6, 25));

  // Checkpoint 2
  createPlatform("cp2Plat", 6.5, 1, 6.5, new BABYLON.Vector3(0, 2.2, 34));
  createCheckpoint(1, "#2 (Mid)", new BABYLON.Vector3(0, 2.7, 34));

  // Bagian 2: Rintangan & Platform Bergerak
  createPlatform("hazPlat1", 6, 1, 10, new BABYLON.Vector3(0, 2.5, 45));
  createHazard("haz1", 1.4, 1.1, 1.4, new BABYLON.Vector3(0, 3.5, 45), "x", 2.2, 2.4);
  createCoin(4, new BABYLON.Vector3(-2.4, 4.2, 43));
  createCoin(5, new BABYLON.Vector3(2.4, 4.2, 47));

  createMovingPlatform(
    "movPlat1",
    5,
    1,
    5,
    new BABYLON.Vector3(-4, 3.2, 56),
    new BABYLON.Vector3(4, 3.2, 56),
    1.5
  );
  createCoin(6, new BABYLON.Vector3(0, 4.8, 56));

  // Checkpoint 3
  createPlatform("cp3Plat", 6.5, 1, 6.5, new BABYLON.Vector3(0, 3.6, 65));
  createCheckpoint(2, "#3 (High)", new BABYLON.Vector3(0, 4.1, 65));

  // Bagian 3: Menuju Finish
  createPlatform("stepPlat1", 4.5, 1, 4.5, new BABYLON.Vector3(-3, 4.4, 73));
  createPlatform("stepPlat2", 4.5, 1, 4.5, new BABYLON.Vector3(3, 5.2, 80));
  createHazard("haz2", 1.4, 1.1, 1.4, new BABYLON.Vector3(3, 6.2, 80), null, 0, 0);

  createCoin(7, new BABYLON.Vector3(-3, 6.0, 73));
  createCoin(8, new BABYLON.Vector3(3, 7.2, 80));

  // Garis Finish
  const finishPos = new BABYLON.Vector3(0, 5.8, 90);
  const finishPlatform = createPlatform("finishPlat", 8, 1.2, 8, finishPos, finishMat);
  const goalBeacon = BABYLON.MeshBuilder.CreateTorus(
    "goalBeacon",
    { diameter: 3.4, thickness: 0.25, tessellation: 32 },
    scene
  );
  goalBeacon.position.set(finishPos.x, finishPos.y + 2.3, finishPos.z);
  goalBeacon.material = finishMat;

  coinCountEl.textContent = `0 / ${coins.length}`;

  function respawnAtCheckpoint(reasonText = "Terjatuh! Kembali ke checkpoint") {
    if (isFinished) return;
    playerRoot.position.copyFrom(currentSpawn);
    verticalVelocity = 0;
    isGrounded = false;
    showToast(reasonText);
  }

  function resetGame() {
    isFinished = false;
    elapsedTime = 0;
    collectedCoins = 0;
    activeCheckpointIndex = 0;
    currentSpawn = checkpoints[0].spawnPos.clone();
    verticalVelocity = 0;
    isGrounded = false;

    playerRoot.position.copyFrom(currentSpawn);
    coinCountEl.textContent = `0 / ${coins.length}`;
    checkpointLabelEl.textContent = checkpoints[0].label;
    timerTextEl.textContent = formatTime(0);

    checkpoints.forEach((cp, idx) => {
      cp.activated = idx === 0;
    });

    coins.forEach((c) => {
      c.collected = false;
      c.mesh.setEnabled(true);
    });

    winModalEl.classList.add("hidden");
  }

  restartBtn.addEventListener("click", resetGame);

  // Cek tabrakan AABB sederhana antara player dan box platform
  function checkPlatformLanding(platMesh, prevY, nextY) {
    const halfW = platMesh.scaling.x * (platMesh.getBoundingInfo().boundingBox.extendSize.x);
    const halfH = platMesh.scaling.y * (platMesh.getBoundingInfo().boundingBox.extendSize.y);
    const halfD = platMesh.scaling.z * (platMesh.getBoundingInfo().boundingBox.extendSize.z);

    const px = playerRoot.position.x;
    const pz = playerRoot.position.z;
    const topY = platMesh.position.y + halfH;
    const bottomY = platMesh.position.y - halfH;

    const withinXZ =
      Math.abs(px - platMesh.position.x) <= halfW + CHARACTER_RADIUS * 0.65 &&
      Math.abs(pz - platMesh.position.z) <= halfD + CHARACTER_RADIUS * 0.65;

    // Mendarat dari atas
    if (withinXZ && verticalVelocity <= 0 && prevY >= topY - 0.25 && nextY <= topY + 0.05) {
      return { landed: true, topY };
    }

    // Mencegah menembus dari samping/bawah secara kasar
    const withinY = nextY + CHARACTER_HEIGHT > bottomY && nextY < topY - 0.1;
    if (withinXZ && withinY) {
      const dx = px - platMesh.position.x;
      const dz = pz - platMesh.position.z;
      const overlapX = halfW + CHARACTER_RADIUS * 0.65 - Math.abs(dx);
      const overlapZ = halfD + CHARACTER_RADIUS * 0.65 - Math.abs(dz);
      if (overlapX > 0 && overlapZ > 0) {
        if (overlapX < overlapZ) {
          playerRoot.position.x += dx >= 0 ? overlapX : -overlapX;
        } else {
          playerRoot.position.z += dz >= 0 ? overlapZ : -overlapZ;
        }
      }
    }

    return { landed: false, topY };
  }

  // Loop Utama Game
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);

    // Update platform bergerak
    const nowSec = performance.now() / 1000;
    for (const mp of movingPlatforms) {
      mp.prevPos.copyFrom(mp.mesh.position);
      const t = (Math.sin(nowSec * mp.speed + mp.phase) + 1) * 0.5;
      BABYLON.Vector3.LerpToRef(mp.posA, mp.posB, t, mp.mesh.position);
    }

    // Update rintangan bergerak
    for (const hz of hazards) {
      if (hz.moveAxis === "x") {
        hz.mesh.position.x = hz.basePos.x + Math.sin(nowSec * hz.speed + hz.phase) * hz.range;
      } else if (hz.moveAxis === "z") {
        hz.mesh.position.z = hz.basePos.z + Math.sin(nowSec * hz.speed + hz.phase) * hz.range;
      }
    }

    // Animasi rotasi koin & beacon
    for (const c of coins) {
      if (!c.collected) {
        c.mesh.rotation.z += 2.6 * dt;
        c.mesh.position.y = c.baseY + Math.sin(nowSec * 3.5 + c.id) * 0.14;
      }
    }
    goalBeacon.rotation.y += 1.2 * dt;

    if (isFinished) return;

    elapsedTime += dt;
    timerTextEl.textContent = formatTime(elapsedTime);

    // Arah gerak relatif kamera (proyeksi XZ)
    const forward = camera.getForwardRay().direction;
    forward.y = 0;
    if (forward.lengthSquared() > 0.0001) {
      forward.normalize();
    } else {
      forward.set(0, 0, 1);
    }
    const right = BABYLON.Vector3.Cross(BABYLON.Axis.Y, forward).normalize();

    let moveZ = 0;
    let moveX = 0;
    if (inputMap["KeyW"] || inputMap["ArrowUp"]) moveZ += 1;
    if (inputMap["KeyS"] || inputMap["ArrowDown"]) moveZ -= 1;
    if (inputMap["KeyD"] || inputMap["ArrowRight"]) moveX += 1;
    if (inputMap["KeyA"] || inputMap["ArrowLeft"]) moveX -= 1;

    const wishDir = forward.scale(moveZ).add(right.scale(moveX));
    const isMoving = wishDir.lengthSquared() > 0.0001;
    if (isMoving) {
      wishDir.normalize();
      playerRoot.position.addInPlace(wishDir.scale(MOVE_SPEED * dt));

      // Rotasi karakter menghadap arah gerak (+Z adalah depan default)
      const targetYaw = Math.atan2(wishDir.x, wishDir.z);
      let diff = targetYaw - playerRoot.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      playerRoot.rotation.y += diff * Math.min(1, 14 * dt);
    }

    // Lompat
    if (inputMap["Space"] && isGrounded) {
      verticalVelocity = JUMP_SPEED;
      isGrounded = false;
    }

    // Gravitasi & integrasi vertikal
    const prevY = playerRoot.position.y;
    verticalVelocity += GRAVITY * dt;
    const nextY = prevY + verticalVelocity * dt;

    let landedPlatform = null;
    let highestTop = -Infinity;

    for (const plat of platforms) {
      const res = checkPlatformLanding(plat, prevY, nextY);
      if (res.landed && res.topY > highestTop) {
        highestTop = res.topY;
        landedPlatform = plat;
      }
    }

    if (landedPlatform) {
      playerRoot.position.y = highestTop;
      verticalVelocity = 0;
      isGrounded = true;

      // Ikuti perpindahan jika mendarat di platform bergerak
      const mp = movingPlatforms.find((m) => m.mesh === landedPlatform);
      if (mp) {
        const deltaMove = mp.mesh.position.subtract(mp.prevPos);
        playerRoot.position.addInPlace(deltaMove);
      }
    } else {
      playerRoot.position.y = nextY;
      isGrounded = false;
    }

    // Animasi sederhana bila tersedia di GLB
    if (!isGrounded) {
      playAnim("jump");
    } else if (isMoving) {
      playAnim("run");
    } else {
      playAnim("idle");
    }

    // Kamera mengikuti target di atas karakter
    const camTarget = new BABYLON.Vector3(
      playerRoot.position.x,
      playerRoot.position.y + 1.4,
      playerRoot.position.z
    );
    camera.setTarget(
      BABYLON.Vector3.Lerp(camera.target, camTarget, Math.min(1, 10 * dt))
    );

    // Cek jatuh ke jurang
    if (playerRoot.position.y < FALL_RESET_Y) {
      respawnAtCheckpoint("Terjatuh ke jurang! Kembali ke checkpoint");
      return;
    }

    // Cek rintangan berbahaya
    for (const hz of hazards) {
      const dist = BABYLON.Vector3.Distance(
        new BABYLON.Vector3(playerRoot.position.x, playerRoot.position.y + 0.9, playerRoot.position.z),
        hz.mesh.position
      );
      if (dist < 1.25) {
        respawnAtCheckpoint("Kena rintangan! Kembali ke checkpoint");
        return;
      }
    }

    // Cek checkpoint
    for (const cp of checkpoints) {
      if (!cp.activated) {
        const dx = playerRoot.position.x - cp.mesh.position.x;
        const dz = playerRoot.position.z - cp.mesh.position.z;
        if (Math.hypot(dx, dz) < 2.1 && Math.abs(playerRoot.position.y - cp.mesh.position.y) < 2.0) {
          cp.activated = true;
          activeCheckpointIndex = cp.index;
          currentSpawn = cp.spawnPos.clone();
          checkpointLabelEl.textContent = cp.label;
          showToast(`Checkpoint ${cp.label} aktif!`);
        }
      }
    }

    // Cek koin
    for (const c of coins) {
      if (!c.collected) {
        const dist = BABYLON.Vector3.Distance(
          new BABYLON.Vector3(playerRoot.position.x, playerRoot.position.y + 0.9, playerRoot.position.z),
          c.mesh.position
        );
        if (dist < 1.35) {
          c.collected = true;
          c.mesh.setEnabled(false);
          collectedCoins += 1;
          coinCountEl.textContent = `${collectedCoins} / ${coins.length}`;
        }
      }
    }

    // Cek garis finish
    const distToFinish = BABYLON.Vector3.Distance(
      new BABYLON.Vector3(playerRoot.position.x, playerRoot.position.y, playerRoot.position.z),
      new BABYLON.Vector3(finishPos.x, playerRoot.position.y, finishPos.z)
    );
    if (distToFinish < 2.4 && Math.abs(playerRoot.position.y - finishPos.y) < 2.5) {
      isFinished = true;
      finalCoinsEl.textContent = `${collectedCoins} / ${coins.length}`;
      finalTimeEl.textContent = formatTime(elapsedTime);
      winModalEl.classList.remove("hidden");
    }

    // Di dalam loop render
    desiredCamTarget.set(
      playerRoot.position.x,
      playerRoot.position.y + 1.4,
      playerRoot.position.z
    );
    BABYLON.Vector3.LerpToRef(camera.target, desiredCamTarget, Math.min(1, 10 * dt), desiredCamTarget);
    camera.setTarget(desiredCamTarget);
  });

  window.addEventListener("resize", () => {
    engine.resize();
  });

  engine.runRenderLoop(() => {
    scene.render();
  });
});
