import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createCustomer(scene) {
  const root = new THREE.Group();
  root.name = 'wash-customer';
  root.position.set(-3.15, 0, 2.15);
  const fallback = new THREE.Group();
  fallback.name = 'wash-customer-static-low-poly-model';
  fallback.scale.y = 0.86;
  root.add(fallback);

  const materials = {
    skin: new THREE.MeshStandardMaterial({ color: 0xe7b18d, roughness: 0.82 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x38251f, roughness: 0.9 }),
    top: new THREE.MeshStandardMaterial({ color: 0x5a9b9a, roughness: 0.8 }),
    skirt: new THREE.MeshStandardMaterial({ color: 0xd97868, roughness: 0.85 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x34485b, roughness: 0.88 }),
    shoes: new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.7 }),
    eyes: new THREE.MeshStandardMaterial({ color: 0x302923, roughness: 0.8 })
  };

  function mesh(geometry, material, position, scale = [1, 1, 1]) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(...position);
    part.scale.set(...scale);
    part.castShadow = true;
    part.receiveShadow = true;
    fallback.add(part);
    return part;
  }

  // Flat-soled shoes and slightly separated legs give the figure a grounded stance.
  mesh(new THREE.BoxGeometry(0.18, 0.1, 0.29), materials.shoes, [-0.105, 0.05, 0.045]);
  mesh(new THREE.BoxGeometry(0.18, 0.1, 0.29), materials.shoes, [0.105, 0.05, 0.045]);
  mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.55, 6), materials.pants, [-0.105, 0.37, 0]);
  mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.55, 6), materials.pants, [0.105, 0.37, 0]);
  mesh(new THREE.CylinderGeometry(0.17, 0.23, 0.36, 7), materials.skirt, [0, 0.82, 0]);
  mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.43, 7), materials.top, [0, 1.2, 0]);
  mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.16, 6), materials.skin, [0, 1.49, 0]);
  mesh(new THREE.SphereGeometry(0.17, 8, 6), materials.skin, [0, 1.68, 0], [0.9, 1.08, 0.9]);

  // Bobbed hair cap, side locks, fringe, and simple facial features.
  mesh(new THREE.SphereGeometry(0.18, 8, 5), materials.hair, [0, 1.77, -0.012], [1.02, 0.82, 1.02]);
  mesh(new THREE.BoxGeometry(0.33, 0.32, 0.12), materials.hair, [0, 1.57, -0.105]);
  mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.32, 5), materials.hair, [-0.155, 1.66, 0.015]);
  mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.32, 5), materials.hair, [0.155, 1.66, 0.015]);
  mesh(new THREE.SphereGeometry(0.018, 6, 4), materials.eyes, [-0.06, 1.69, 0.15]);
  mesh(new THREE.SphereGeometry(0.018, 6, 4), materials.eyes, [0.06, 1.69, 0.15]);

  const leftArm = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.52, 6), materials.top, [-0.25, 1.2, 0]);
  leftArm.rotation.z = -0.2;
  const rightArm = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.52, 6), materials.top, [0.25, 1.2, 0]);
  rightArm.rotation.z = 0.2;
  mesh(new THREE.SphereGeometry(0.065, 6, 5), materials.skin, [-0.3, 0.94, 0.02]);
  mesh(new THREE.SphereGeometry(0.065, 6, 5), materials.skin, [0.3, 0.94, 0.02]);

  scene.add(root);
  let disposed = false;
  new GLTFLoader().load('/models/lacrimosa.glb', (gltf) => {
    if (disposed) {
      disposeGltf(gltf.scene);
      return;
    }

    const model = gltf.scene;
    model.name = 'lacrimosa-customer-static-pose';
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y <= 0) {
      console.error('Lacrimosa GLB 沒有有效高度，保留站立備援人物。');
      disposeGltf(model);
      return;
    }

    const center = bounds.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.y -= bounds.min.y;
    model.position.z -= center.z;
    const placement = new THREE.Group();
    placement.name = 'lacrimosa-customer-placement';
    placement.scale.setScalar(1.65 / size.y);
    placement.add(model);
    root.add(placement);

    root.remove(fallback);
    fallback.traverse((part) => {
      if (part.isMesh) part.geometry.dispose();
    });
    Object.values(materials).forEach((material) => material.dispose());
  }, undefined, (error) => {
    console.error('Lacrimosa GLB 載入失敗，保留站立備援人物。', error);
  });

  return {
    object: root,
    update() {},
    dispose() {
      disposed = true;
      scene.remove(root);
      disposeGltf(root);
    }
  };
}

function disposeGltf(root) {
  root.traverse((part) => {
    if (!part.isMesh) return;
    part.geometry.dispose();
    const materials = Array.isArray(part.material) ? part.material : [part.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value?.isTexture) value.dispose();
      }
      material.dispose();
    }
  });
}
