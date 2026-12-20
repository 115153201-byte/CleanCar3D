import * as THREE from 'three';

export function createWaterSystem(scene, camera, renderer, dirtSpots, onProgress, gun) {
  const raycaster = new THREE.Raycaster();
  raycaster.far = 8;
  const aimAssistMultiplier = 1.7;

  let spraying = false;
  let enabled = false;
  let cleanedCount = 0;

  const totalDirt = dirtSpots.length;

  // 水柱
  const waterGeometry = new THREE.BufferGeometry();
  waterGeometry.setFromPoints([
    new THREE.Vector3(),
    new THREE.Vector3(0, 0, -8)
  ]);

  const waterMaterial = new THREE.LineBasicMaterial({
    color: 0x8eeaff,
    transparent: true,
    opacity: 0.8
  });

  const waterBeam = new THREE.Line(waterGeometry, waterMaterial);
  waterBeam.visible = false;
  scene.add(waterBeam);

  // 水花粒子
  const particleCount = 100;
  const particlePositions = new Float32Array(particleCount * 3);

  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(particlePositions, 3)
  );

  const particleMaterial = new THREE.PointsMaterial({
    color: 0xbcefff,
    size: 0.055,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });

  const particles = new THREE.Points(
    particleGeometry,
    particleMaterial
  );

  particles.visible = false;
  scene.add(particles);

  // 按住滑鼠左鍵開始噴水
  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (enabled && event.button === 0 && document.pointerLockElement) {
      spraying = true;
    }
  });

  window.addEventListener('pointerup', () => {
    spraying = false;
  });

  window.addEventListener('blur', () => {
    spraying = false;
  });

  function update(delta) {
    if (!enabled || !spraying || !document.pointerLockElement) {
      waterBeam.visible = false;
      particles.visible = false;
      return;
    }

    waterBeam.visible = true;
    particles.visible = true;

    // 從畫面中央發射水柱
const direction = new THREE.Vector3();
camera.getWorldDirection(direction);

// 水槍實際發射位置
const origin = gun
  ? gun.localToWorld(new THREE.Vector3(0, 0.025, -0.665))
  : camera.getWorldPosition(new THREE.Vector3());

// 射線從鏡頭中央發出，確保命中位置與準心一致
const aimOrigin = camera.getWorldPosition(new THREE.Vector3());

raycaster.set(aimOrigin, direction);

    // 尋找準心命中的污漬
    const activeDirt = dirtSpots.filter(
      dirt => dirt.visible && dirt.material.opacity > 0
    );

    // Test enlarged invisible aim volumes instead of the tiny visible dirt
    // spheres. The GLB body is intentionally not in this query, so its meshes
    // cannot occlude a dirt target.
    let hitDirt = null;
    let hitPoint = null;
    let nearestDistance = Infinity;

    for (const dirt of activeDirt) {
      const center = dirt.getWorldPosition(new THREE.Vector3());
      const worldScale = dirt.getWorldScale(new THREE.Vector3());
      const radius = dirt.geometry.parameters.radius *
        Math.max(worldScale.x, worldScale.y, worldScale.z) *
        aimAssistMultiplier;
      const point = raycaster.ray.intersectSphere(
        new THREE.Sphere(center, radius),
        new THREE.Vector3()
      );

      if (!point) continue;
      const distance = aimOrigin.distanceTo(point);
      if (distance <= raycaster.far && distance < nearestDistance) {
        hitDirt = dirt;
        hitPoint = point;
        nearestDistance = distance;
      }
    }

    let endPoint = origin.clone().add(
      direction.clone().multiplyScalar(8)
    );

    if (hitDirt) {
      endPoint = hitPoint;
      hitDirt.userData.hitCount = (hitDirt.userData.hitCount ?? 0) + 1;

      // 持續噴水會逐漸清除污漬
      hitDirt.material.opacity = Math.max(
        0,
        hitDirt.material.opacity - delta * 1.25
      );

      if (hitDirt.material.opacity <= 0.01) {
        hitDirt.visible = false;
        cleanedCount++;

        onProgress(cleanedCount / totalDirt);
      }
    }

    // 更新水柱位置
    waterGeometry.setFromPoints([origin, endPoint]);
    waterGeometry.computeBoundingSphere();

    // 更新水花粒子
    const positions = particleGeometry.attributes.position.array;

    const sprayDirection = endPoint.clone().sub(origin);

    for (let i = 0; i < particleCount; i++) {
      const t = Math.random();

      const point = origin.clone().add(
        sprayDirection.clone().multiplyScalar(t)
      );

      const spread = 0.025 + t * 0.09;

      point.x += (Math.random() - 0.5) * spread;
      point.y += (Math.random() - 0.5) * spread;
      point.z += (Math.random() - 0.5) * spread;

      positions[i * 3] = point.x;
      positions[i * 3 + 1] = point.y;
      positions[i * 3 + 2] = point.z;
    }

    particleGeometry.attributes.position.needsUpdate = true;
    particleGeometry.computeBoundingSphere();
  }

  return {
    update,
    setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) spraying = false;
      if (!enabled) { waterBeam.visible = false; particles.visible = false; }
    },
    reset() {
      spraying = false;
      cleanedCount = 0;
      for (const dirt of dirtSpots) {
        dirt.visible = true;
        dirt.material.opacity = dirt.userData.initialOpacity ?? (dirt.userData.initialOpacity = 1);
        dirt.userData.hitCount = 0;
      }
      waterBeam.visible = false;
      particles.visible = false;
      onProgress(0);
    },
    stop() { spraying = false; waterBeam.visible = false; particles.visible = false; },
    isSpraying: () => spraying,
    getRemainingCount: () => dirtSpots.filter(
      dirt => dirt.visible && dirt.material.opacity > 0
    ).length,
    getDiagnostics: () => dirtSpots.map((dirt) => {
      const worldPosition = dirt.getWorldPosition(new THREE.Vector3());
      return {
        id: dirt.name,
        visible: dirt.visible,
        opacity: dirt.material.opacity,
        cleaned: !dirt.visible || dirt.material.opacity <= 0,
        hitCount: dirt.userData.hitCount ?? 0,
        neverHit: (dirt.userData.hitCount ?? 0) === 0,
        worldPosition: worldPosition.toArray().map(value => Number(value.toFixed(3))),
        surfaceMesh: dirt.userData.surfaceMesh,
        surfaceOffset: dirt.userData.surfaceOffset
      };
    })
  };
}
