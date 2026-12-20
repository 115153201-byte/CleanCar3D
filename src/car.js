import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_URL = '/models/2021_toyota_gr_supra_a91-cf_edition.glb';
const TARGET_LENGTH = 4.2;
const DIRT_COUNT = 35;
const DIRT_TEXTURE_SIZE = 96;

function traceIrregularBlob(context, centerX, centerY, radiusX, radiusY, seed, points = 36) {
  const contour = [];
  for (let index = 0; index < points; index++) {
    const angle = (index / points) * Math.PI * 2;
    const wave = 1 + 0.11 * Math.sin(angle * 3 + seed) +
      0.065 * Math.cos(angle * 5 - seed * 1.7) +
      0.035 * Math.sin(angle * 9 + seed * 0.6);
    contour.push({
      x: centerX + Math.cos(angle) * radiusX * wave,
      y: centerY + Math.sin(angle) * radiusY * wave
    });
  }

  context.beginPath();
  for (let index = 0; index < contour.length; index++) {
    const current = contour[index];
    const next = contour[(index + 1) % contour.length];
    const midX = (current.x + next.x) * 0.5;
    const midY = (current.y + next.y) * 0.5;
    if (index === 0) context.moveTo(midX, midY);
    context.quadraticCurveTo(current.x, current.y, midX, midY);
  }
  context.closePath();
}

function createDirtTextures(type) {
  const size = DIRT_TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const random = () => Math.random();

  if (type.name === 'mud') {
    const x = size * (0.43 + random() * 0.14);
    const y = size * (0.43 + random() * 0.14);
    context.save();
    context.shadowColor = 'rgba(35, 21, 13, 0.6)';
    context.shadowBlur = 5;
    traceIrregularBlob(context, x, y, size * 0.39, size * 0.34, random() * 20);
    const mud = context.createRadialGradient(x - 12, y - 13, 2, x, y, size * 0.5);
    mud.addColorStop(0, '#78502e');
    mud.addColorStop(0.42, '#53351f');
    mud.addColorStop(0.82, '#38251a');
    mud.addColorStop(1, 'rgba(42, 28, 19, 0.2)');
    context.fillStyle = mud;
    context.fill();
    context.restore();

    for (let index = 0; index < 9; index++) {
      const radius = 1.2 + random() * 5.2;
      context.fillStyle = random() > 0.45
        ? 'rgba(139, 96, 51, 0.48)'
        : 'rgba(31, 22, 16, 0.42)';
      context.beginPath();
      context.ellipse(x + (random() - 0.5) * 43, y + (random() - 0.5) * 37,
        radius * 1.5, radius, random() * Math.PI, 0, Math.PI * 2);
      context.fill();
    }
  } else if (type.name === 'dust') {
    // Overlapping feathered deposits create a powdery cloud rather than a hard decal.
    for (let index = 0; index < 7; index++) {
      const x = size * (0.25 + random() * 0.5);
      const y = size * (0.25 + random() * 0.5);
      const radius = size * (0.16 + random() * 0.19);
      const gradient = context.createRadialGradient(x, y, radius * 0.05, x, y, radius);
      gradient.addColorStop(0, 'rgba(139, 128, 108, 0.75)');
      gradient.addColorStop(0.55, 'rgba(119, 108, 91, 0.5)');
      gradient.addColorStop(1, 'rgba(105, 96, 82, 0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.ellipse(x, y, radius, radius * (0.5 + random() * 0.4), random() * Math.PI, 0, Math.PI * 2);
      context.fill();
    }
    for (let index = 0; index < 85; index++) {
      const alpha = 0.08 + random() * 0.17;
      context.fillStyle = `rgba(74, 67, 57, ${alpha})`;
      context.fillRect(random() * size, random() * size, 0.6 + random() * 1.2, 0.6 + random() * 1.2);
    }
  } else if (type.name === 'water-spots') {
    // Irregular mineral rings leave a lighter, mostly clear center.
    const centerX = size * (0.4 + random() * 0.2);
    const centerY = size * (0.4 + random() * 0.2);
    for (let ring = 0; ring < 3; ring++) {
      const radius = size * (0.12 + ring * 0.105 + random() * 0.035);
      context.save();
      context.translate(centerX, centerY);
      context.rotate(random() * Math.PI);
      context.beginPath();
      for (let index = 0; index <= 64; index++) {
        const angle = (index / 64) * Math.PI * 2;
        const wobble = 1 + 0.055 * Math.sin(angle * 5 + ring) + 0.035 * Math.cos(angle * 9);
        const x = Math.cos(angle) * radius * wobble;
        const y = Math.sin(angle) * radius * wobble * (0.75 + random() * 0.02);
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.strokeStyle = ring === 1 ? 'rgba(241, 237, 218, 0.92)' : 'rgba(205, 202, 184, 0.72)';
      context.lineWidth = 2 + random() * 2.2;
      context.shadowColor = 'rgba(248, 245, 226, 0.6)';
      context.shadowBlur = 2;
      context.stroke();
      context.restore();
    }
    for (let index = 0; index < 18; index++) {
      context.fillStyle = `rgba(224, 220, 201, ${0.28 + random() * 0.55})`;
      context.beginPath();
      context.ellipse(random() * size, random() * size, 0.7 + random() * 2.2,
        0.7 + random() * 1.7, random() * Math.PI, 0, Math.PI * 2);
      context.fill();
    }
  } else {
    const x = size * (0.42 + random() * 0.16);
    const y = size * (0.42 + random() * 0.16);
    context.save();
    context.shadowColor = 'rgba(5, 11, 13, 0.65)';
    context.shadowBlur = 6;
    traceIrregularBlob(context, x, y, size * 0.39, size * 0.3, random() * 20);
    const greaseGradient = context.createLinearGradient(x - 20, y + 20, x + 25, y - 22);
    greaseGradient.addColorStop(0, '#10191b');
    greaseGradient.addColorStop(0.46, '#273336');
    greaseGradient.addColorStop(0.78, '#131b1d');
    greaseGradient.addColorStop(1, 'rgba(18, 26, 28, 0.25)');
    context.fillStyle = greaseGradient;
    context.fill();
    context.clip();
    for (let streak = 0; streak < 4; streak++) {
      context.beginPath();
      context.moveTo(x - 35 + random() * 18, y - 12 + streak * 8);
      context.quadraticCurveTo(x - 2, y - 25 + streak * 9, x + 36, y - 17 + streak * 9);
      context.strokeStyle = `rgba(190, 216, 218, ${0.12 + random() * 0.18})`;
      context.lineWidth = 1 + random() * 2;
      context.stroke();
    }
    context.restore();
  }

  const pixels = context.getImageData(0, 0, size, size).data;
  const roughnessCanvas = document.createElement('canvas');
  const normalCanvas = document.createElement('canvas');
  roughnessCanvas.width = normalCanvas.width = size;
  roughnessCanvas.height = normalCanvas.height = size;
  const roughnessContext = roughnessCanvas.getContext('2d');
  const normalContext = normalCanvas.getContext('2d');
  const roughnessPixels = roughnessContext.createImageData(size, size);
  const normalPixels = normalContext.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const roughnessRange = type.name === 'grease' ? 38
    : type.name === 'water-spots' ? 45
      : type.name === 'dust' ? 24 : 55;

  for (let index = 0; index < size * size; index++) {
    const offset = index * 4;
    const alpha = pixels[offset + 3] / 255;
    const luminance = (pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114) / 255;
    const noise = Math.sin(index * 12.9898) * 0.5 + 0.5;
    heights[index] = alpha * (0.16 + luminance * 0.34 + noise * 0.035);
    const roughness = THREE.MathUtils.clamp(type.roughness + (noise - 0.5) * roughnessRange / 255, 0, 1) * 255;
    roughnessPixels.data[offset] = roughness;
    roughnessPixels.data[offset + 1] = roughness;
    roughnessPixels.data[offset + 2] = roughness;
    roughnessPixels.data[offset + 3] = 255;
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = y * size + x;
      const left = heights[y * size + Math.max(0, x - 1)];
      const right = heights[y * size + Math.min(size - 1, x + 1)];
      const up = heights[Math.max(0, y - 1) * size + x];
      const down = heights[Math.min(size - 1, y + 1) * size + x];
      const offset = index * 4;
      normalPixels.data[offset] = THREE.MathUtils.clamp(128 + (left - right) * 210, 0, 255);
      normalPixels.data[offset + 1] = THREE.MathUtils.clamp(128 + (down - up) * 210, 0, 255);
      normalPixels.data[offset + 2] = 255;
      normalPixels.data[offset + 3] = 255;
    }
  }

  roughnessContext.putImageData(roughnessPixels, 0, 0);
  normalContext.putImageData(normalPixels, 0, 0);

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughnessCanvas);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  for (const texture of [colorMap, roughnessMap, normalMap]) {
    // ExtrudeGeometry top-face UVs span roughly -1..1; remap them to the canvas.
    texture.repeat.set(0.5, 0.5);
    texture.offset.set(0.5, 0.5);
    texture.anisotropy = 4;
    texture.needsUpdate = true;
  }

  return { colorMap, roughnessMap, normalMap };
}

export async function createCar(scene) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(MODEL_URL);
  const model = gltf.scene;
  const car = new THREE.Group();
  car.name = 'car';
  car.add(model);

  model.updateMatrixWorld(true);
  const sourceBounds = new THREE.Box3().setFromObject(model);
  const sourceSize = sourceBounds.getSize(new THREE.Vector3());

  // This GLB is Y-up with its length along Z; rotate its nose to the game's +X direction.
  const lengthAxis = sourceSize.z >= sourceSize.x ? 'z' : 'x';
  if (lengthAxis === 'z') model.rotation.y = Math.PI / 2;

  const scale = TARGET_LENGTH / Math.max(sourceSize.x, sourceSize.z);
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  let bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= bounds.min.y;
  model.updateMatrixWorld(true);

  // Keep a small clearance above the floor to avoid wheel/floor z-fighting.
  bounds = new THREE.Box3().setFromObject(model);
  model.position.y += 0.015 - bounds.min.y;
  model.updateMatrixWorld(true);

  car.position.set(0, 0, 0);
  car.updateMatrixWorld(true);

  const modelMeshes = [];
  const exteriorMeshes = new Set();
  model.traverse((object) => {
    if (!object.isMesh || !object.geometry) return;
    object.castShadow = true;
    object.receiveShadow = true;
    modelMeshes.push(object);

    // Only place dirt on the Supra's painted exterior panels, never glass,
    // wheels, seats, dashboard or other interior meshes.
    if (/(paint|coloured)/i.test(object.name)) {
      exteriorMeshes.add(object);
    }
  });

  const dirtTypes = [
    {
      name: 'mud', weight: 0.34, color: 0x49301f,
      roughness: 0.96, metalness: 0.02, opacity: [0.86, 0.98],
      radius: [0.085, 0.135], aspect: [0.62, 1], thickness: [0.012, 0.032],
      points: [10, 15], irregularity: 0.2
    },
    {
      name: 'water-spots', weight: 0.2, color: 0xb7b4a5,
      roughness: 0.42, metalness: 0.08, opacity: [0.76, 0.9],
      radius: [0.055, 0.105], aspect: [0.78, 1], thickness: [0.003, 0.008],
      points: [12, 18], irregularity: 0.11
    },
    {
      name: 'dust', weight: 0.32, color: 0x756c5d,
      roughness: 1, metalness: 0, opacity: [0.72, 0.86],
      radius: [0.09, 0.15], aspect: [0.52, 0.86], thickness: [0.0015, 0.004],
      points: [14, 21], irregularity: 0.16
    },
    {
      name: 'grease', weight: 0.14, color: 0x202b30,
      roughness: 0.2, metalness: 0.24, opacity: [0.8, 0.93],
      radius: [0.06, 0.115], aspect: [0.52, 0.9], thickness: [0.002, 0.006],
      points: [11, 17], irregularity: 0.23
    }
  ];

  function randomBetween([min, max]) {
    return min + Math.random() * (max - min);
  }

  function createDirtGeometry(pointCount, irregularity) {
    const shape = new THREE.Shape();
    const phase = Math.random() * Math.PI * 2;

    for (let point = 0; point < pointCount; point++) {
      const angle = (point / pointCount) * Math.PI * 2;
      const wave = Math.sin(angle * 3 + phase) * 0.09 +
        Math.cos(angle * 5 - phase) * 0.055;
      const radius = 0.82 + Math.random() * 0.24 + wave * irregularity;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;

      if (point === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }

    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      steps: 1,
      bevelEnabled: false,
      curveSegments: 2
    });
    // Put the exposed face at z=0 and all thickness behind the surface.
    geometry.translate(0, 0, -1);
    // water.js uses this unit radius to build its existing aim-assist sphere.
    geometry.parameters.radius = 1;
    return geometry;
  }

  function chooseDirtType() {
    if (dirtSpots.length < dirtTypes.length) return dirtTypes[dirtSpots.length];
    let choice = Math.random();
    for (const type of dirtTypes) {
      choice -= type.weight;
      if (choice <= 0) return type;
    }
    return dirtTypes[0];
  }

  const surfaceRaycaster = new THREE.Raycaster();
  surfaceRaycaster.far = 5;
  const carBounds = new THREE.Box3().setFromObject(model);
  const size = carBounds.getSize(new THREE.Vector3());
  const dirtSpots = [];
  const orangeOutlineMaterial = new THREE.MeshBasicMaterial({
    color: 0xff8b2b,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const darkOutlineMaterial = new THREE.MeshBasicMaterial({
    color: 0x18212a,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });

  let samplingAttempts = 0;
  while (dirtSpots.length < DIRT_COUNT && samplingAttempts < DIRT_COUNT * 120) {
    samplingAttempts++;
    let hit = null;
    let sampledOutward = null;

    // Cast inward from a side or downward onto the hood, roof and rear deck.
    for (let attempt = 0; attempt < 120 && !hit; attempt++) {
      if (Math.random() < 0.78) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const origin = new THREE.Vector3(
          THREE.MathUtils.lerp(carBounds.min.x + 0.45, carBounds.max.x - 0.45, Math.random()),
          carBounds.min.y + size.y * THREE.MathUtils.lerp(0.34, 0.76, Math.random()),
          side > 0 ? carBounds.max.z + 0.45 : carBounds.min.z - 0.45
        );
        surfaceRaycaster.set(origin, new THREE.Vector3(0, 0, -side));
        sampledOutward = surfaceRaycaster.ray.direction.clone().negate();
      } else {
        const origin = new THREE.Vector3(
          THREE.MathUtils.lerp(carBounds.min.x + 0.4, carBounds.max.x - 0.4, Math.random()),
          carBounds.max.y + 0.45,
          THREE.MathUtils.lerp(carBounds.min.z + size.z * 0.2, carBounds.max.z - size.z * 0.2, Math.random())
        );
        surfaceRaycaster.set(origin, new THREE.Vector3(0, -1, 0));
        sampledOutward = surfaceRaycaster.ray.direction.clone().negate();
      }

      const firstSurface = surfaceRaycaster.intersectObjects(modelMeshes, false)[0];
      hit = firstSurface && exteriorMeshes.has(firstSurface.object)
        ? firstSurface
        : null;
    }

    // A malformed or unusually oriented asset should not prevent the car loading.
    if (!hit) continue;

    const dirtType = chooseDirtType();
    const radius = randomBetween(dirtType.radius);
    const thickness = randomBetween(dirtType.thickness);
    const worldNormal = hit.face.normal.clone().applyMatrix3(
      new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)
    ).normalize();
    // Some GLB meshes have inconsistent triangle winding. Never bury a spot
    // in the body: fall back to the known outside direction of the sampling ray.
    if (worldNormal.dot(sampledOutward) < 0.15) {
      worldNormal.copy(sampledOutward);
    }
    const localPoint = car.worldToLocal(hit.point.clone());
    const localNormal = car.worldToLocal(hit.point.clone().add(worldNormal))
      .sub(localPoint)
      .normalize();

    const dirtTextures = createDirtTextures(dirtType);
    const dirtMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: dirtTextures.colorMap,
      roughnessMap: dirtTextures.roughnessMap,
      normalMap: dirtTextures.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      metalness: dirtType.metalness,
      roughness: dirtType.roughness,
      clearcoat: dirtType.name === 'grease' ? 0.62 : dirtType.name === 'water-spots' ? 0.22 : 0.08,
      clearcoatRoughness: dirtType.name === 'grease' ? 0.12 : 0.72,
      transparent: true,
      opacity: randomBetween(dirtType.opacity),
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    dirtMaterial.color.offsetHSL(
      (Math.random() - 0.5) * 0.035,
      (Math.random() - 0.5) * 0.08,
      (Math.random() - 0.5) * 0.08
    );

    const dirt = new THREE.Mesh(
      createDirtGeometry(
        Math.floor(randomBetween(dirtType.points)),
        dirtType.irregularity
      ),
      dirtMaterial
    );
    dirt.name = `dirt-spot-${dirtSpots.length + 1}`;
    dirt.scale.set(radius, radius * randomBetween(dirtType.aspect), thickness);
    dirt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);
    dirt.position.copy(localPoint).addScaledVector(localNormal, 0.0015);
    dirt.userData.hitCount = 0;
    dirt.userData.dirtType = dirtType.name;
    dirt.userData.surfacePoint = localPoint.toArray();
    dirt.userData.surfaceNormal = localNormal.toArray();
    dirt.userData.surfaceMesh = hit.object.name || hit.object.uuid;
    dirt.userData.surfaceOffset = 0.0015;
    const dirtLightness = new THREE.Color(dirtType.color).getHSL({}).l;
    if (dirtLightness >= 0.65) {
      const orangeOutline = new THREE.Mesh(dirt.geometry, orangeOutlineMaterial);
      orangeOutline.name = `${dirt.name}-orange-outline`;
      orangeOutline.scale.set(1.22, 1.22, 1);
      orangeOutline.position.z = 0.08;
      orangeOutline.renderOrder = 0;
      orangeOutline.raycast = () => {};
      const darkOutline = new THREE.Mesh(dirt.geometry, darkOutlineMaterial);
      darkOutline.name = `${dirt.name}-dark-outline`;
      darkOutline.scale.set(1.11, 1.11, 1);
      darkOutline.position.z = 0.08;
      darkOutline.renderOrder = 1;
      darkOutline.raycast = () => {};
      dirt.add(orangeOutline, darkOutline);
      dirt.userData.hasContrastOutline = true;
    }
    dirt.castShadow = false;
    dirt.renderOrder = 2;
    car.add(dirt);
    dirtSpots.push(dirt);
  }

  if (dirtSpots.length !== DIRT_COUNT) {
    throw new Error(`Could only place ${dirtSpots.length} of ${DIRT_COUNT} dirt spots on the GLB model.`);
  }

  scene.add(car);
  car.updateMatrixWorld(true);
  return { car, dirtSpots, model, bounds: carBounds };
}
