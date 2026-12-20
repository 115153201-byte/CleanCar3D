import * as THREE from 'three';

export function createGun(camera) {
  const gun = new THREE.Group();

  const metal = new THREE.MeshStandardMaterial({
    color: 0x303b45,
    metalness: 0.85,
    roughness: 0.25
  });

  const black = new THREE.MeshStandardMaterial({
    color: 0x15191d,
    metalness: 0.25,
    roughness: 0.55
  });

  const blue = new THREE.MeshStandardMaterial({
    color: 0x168ac4,
    metalness: 0.4,
    roughness: 0.3
  });

  function box(parent, size, material, position) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(...size),
      material
    );
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  // 水槍主體
  box(gun, [0.12, 0.13, 0.3], black, [0, 0, 0]);

  // 握把
  const handle = box(
    gun,
    [0.09, 0.23, 0.1],
    blue,
    [0, -0.16, 0.06]
  );
  handle.rotation.x = -0.2;

  // 金屬槍管
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.055, 0.48, 16),
    metal
  );
  barrel.rotation.x = -Math.PI / 2;
  barrel.position.set(0, 0.025, -0.35);
  gun.add(barrel);

  // 槍口
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.035, 0.09, 16),
    blue
  );
  nozzle.rotation.x = -Math.PI / 2;
  nozzle.position.set(0, 0.025, -0.62);
  gun.add(nozzle);

  // 扳機
  const trigger = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.009, 8, 16, Math.PI),
    metal
  );
  trigger.position.set(0, -0.065, -0.02);
  gun.add(trigger);

  // 固定在第一人稱鏡頭前方
gun.position.set(0.38, -0.32, -0.65);
gun.rotation.set(-0.08, -0.08, 0);

gun.traverse((object) => {
  if (object.isMesh) {
    object.frustumCulled = false;
    object.renderOrder = 10;
  }
});

camera.add(gun);

  return gun;
}