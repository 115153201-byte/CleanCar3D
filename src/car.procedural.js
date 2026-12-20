import * as THREE from 'three';

export function createCar(scene) {
  const car = new THREE.Group();

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x9e1725,
    metalness: 0.58,
    roughness: 0.26,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x172b37,
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 0.55,
    clearcoatRoughness: 0.16
  });

  const blackMaterial = new THREE.MeshStandardMaterial({
    color: 0x111519,
    roughness: 0.78
  });

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: 0x262d32,
    metalness: 0.65,
    roughness: 0.34
  });

  const chromeMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8c3c9,
    metalness: 0.92,
    roughness: 0.2
  });

  function addBox(parent, width, height, depth, material, x, y, z) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      material
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (material === bodyMaterial) mesh.userData.washPaintSurface = true;
    parent.add(mesh);

    return mesh;
  }

  function addExtrudedPanel(parent, points, depth, material, zCenter = 0) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 8
    });
    geometry.translate(0, 0, zCenter - depth / 2);

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // Rounded lower body keeps the original 4.2 x 0.75 x 1.8 m envelope.
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.82, -0.865);
  bodyShape.lineTo(1.72, -0.865);
  bodyShape.quadraticCurveTo(1.985, -0.865, 2.065, -0.62);
  bodyShape.lineTo(2.065, 0.62);
  bodyShape.quadraticCurveTo(1.985, 0.865, 1.72, 0.865);
  bodyShape.lineTo(-1.82, 0.865);
  bodyShape.quadraticCurveTo(-2.065, 0.865, -2.065, 0.62);
  bodyShape.lineTo(-2.065, -0.62);
  bodyShape.quadraticCurveTo(-1.985, -0.865, -1.82, -0.865);
  bodyShape.closePath();

  const bodyGeometry = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.68,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    curveSegments: 8
  });
  bodyGeometry.translate(0, 0, -0.34);
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.85;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.washPaintSurface = true;
  car.add(body);

  // Sculpted hood, rear deck and lower bumpers.
  addBox(car, 1.12, 0.12, 1.48, bodyMaterial, 1.35, 1.17, 0);
  addBox(car, 0.72, 0.1, 1.5, bodyMaterial, -1.63, 1.17, 0);
  addBox(car, 0.14, 0.2, 1.66, trimMaterial, 2.04, 0.68, 0);
  addBox(car, 0.14, 0.18, 1.66, trimMaterial, -2.04, 0.68, 0);

  // Cabin roof and sloped windshield panels.
  addBox(car, 1.55, 0.14, 1.38, bodyMaterial, -0.28, 1.905, 0);
  addExtrudedPanel(car, [
    [0.53, 1.835], [0.77, 1.81], [1.08, 1.25], [0.88, 1.25]
  ], 1.24, glassMaterial);
  addExtrudedPanel(car, [
    [-1.34, 1.25], [-1.16, 1.25], [-0.76, 1.835], [-0.99, 1.81]
  ], 1.24, glassMaterial);

  // Side windows, pillars and upper window trim on both sides.
  for (const side of [-1, 1]) {
    const z = side * 0.705;
    addBox(car, 0.78, 0.48, 0.035, glassMaterial, -0.78, 1.59, z);
    addBox(car, 0.78, 0.48, 0.035, glassMaterial, 0.1, 1.59, z);

    for (const x of [-1.27, -0.34, 0.49, 0.88]) {
      addBox(car, 0.065, 0.62, 0.055, bodyMaterial, x, 1.59, side * 0.71);
    }

    addBox(car, 1.78, 0.035, 0.045, trimMaterial, -0.2, 1.31, side * 0.82);
    addBox(car, 1.56, 0.035, 0.045, trimMaterial, -0.25, 1.83, side * 0.71);
  }

  // Door shut lines, handles and rocker panels.
  for (const side of [-1, 1]) {
    for (const x of [-0.36, 0.78]) {
      addBox(car, 0.018, 0.48, 0.012, trimMaterial, x, 0.94, side * 0.904);
    }

    for (const x of [-0.02, 0.55]) {
      addBox(car, 0.2, 0.035, 0.025, chromeMaterial, x, 1.12, side * 0.91);
    }

    addBox(car, 1.15, 0.12, 0.08, trimMaterial, 0.1, 0.55, side * 0.88);
  }

  // Modern headlamps, grille, tail lamps and registration panels.
  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xeafaff,
    emissive: 0xc6efff,
    emissiveIntensity: 1.35,
    metalness: 0.18,
    roughness: 0.2
  });
  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xc20f20,
    emissive: 0x76000a,
    emissiveIntensity: 0.9,
    metalness: 0.25,
    roughness: 0.24
  });

  for (const z of [-0.61, 0.61]) {
    addBox(car, 0.06, 0.13, 0.48, headlightMaterial, 2.105, 1.02, z);
    addBox(car, 0.06, 0.2, 0.48, tailLightMaterial, -2.105, 0.98, z);
  }

  addBox(car, 0.055, 0.25, 0.78, blackMaterial, 2.113, 0.77, 0);
  for (const y of [0.69, 0.75, 0.81, 0.87]) {
    addBox(car, 0.025, 0.018, 0.72, chromeMaterial, 2.145, y, 0);
  }
  addBox(car, 0.035, 0.17, 0.62, trimMaterial, -2.116, 0.78, 0);

  for (const x of [2.13, -2.13]) {
    addBox(car, 0.025, 0.22, 0.5, chromeMaterial, x, 0.49, 0);
  }

  // Wheels with detailed alloy faces and five spokes.
  const tireGeometry = new THREE.CylinderGeometry(0.43, 0.43, 0.25, 40);
  const rimGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.265, 32);
  const hubGeometry = new THREE.CylinderGeometry(0.075, 0.075, 0.28, 24);
  const spokeMaterial = new THREE.MeshStandardMaterial({
    color: 0xb7c0c5,
    metalness: 0.92,
    roughness: 0.22
  });

  for (const x of [-1.35, 1.35]) {
    for (const side of [-1, 1]) {
      const z = side * 0.95;
      const tire = new THREE.Mesh(tireGeometry, blackMaterial);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(x, 0.48, z);
      tire.castShadow = true;
      car.add(tire);

      const rim = new THREE.Mesh(rimGeometry, trimMaterial);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, 0.48, z + side * 0.02);
      rim.castShadow = true;
      car.add(rim);

      const faceZ = z + side * 0.155;
      const hub = new THREE.Mesh(hubGeometry, chromeMaterial);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, 0.48, faceZ);
      car.add(hub);

      for (let spoke = 0; spoke < 5; spoke++) {
        const angle = (spoke / 5) * Math.PI * 2;
        const arm = addBox(
          car, 0.24, 0.045, 0.035, spokeMaterial,
          x + Math.cos(angle) * 0.15,
          0.48 + Math.sin(angle) * 0.15,
          faceZ
        );
        arm.rotation.z = angle;
      }
    }
  }

  // Mirrors with short supports and reflective faces.
  const mirrorGlassMaterial = new THREE.MeshStandardMaterial({
    color: 0x9eb7c2,
    metalness: 0.85,
    roughness: 0.18
  });
  for (const side of [-1, 1]) {
    addBox(car, 0.12, 0.045, 0.16, trimMaterial, 0.72, 1.38, side * 0.78);
    addBox(car, 0.25, 0.16, 0.22, bodyMaterial, 0.75, 1.43, side * 0.91);
    addBox(car, 0.035, 0.095, 0.16, mirrorGlassMaterial, 0.75, 1.43, side * 1.025);
  }

  car.position.y = 0;
  scene.add(car);

  // 模擬車身上的泥污
  const dirtMaterial = new THREE.MeshStandardMaterial({
    color: 0x493626,
    roughness: 1,
    transparent: true,
    opacity: 0.9
  });

  const dirtSpots = [];

  for (let i = 0; i < 35; i++) {
    const dirt = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.07 + Math.random() * 0.12,
        8,
        8
      ),
      dirtMaterial.clone()
    );

    const side = Math.random() > 0.5 ? 1 : -1;

    dirt.position.set(
      (Math.random() - 0.5) * 3.8,
      0.85 + Math.random() * 0.25,
      side * 0.92
    );

    dirt.scale.y = 0.6;
    dirt.castShadow = false;

    car.add(dirt);
    dirtSpots.push(dirt);
  }

  return { car, dirtSpots };
}
