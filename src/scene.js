import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function createConcreteMaps() {
  const size = 128;
  const colorData = new Uint8Array(size * size * 4);
  const roughnessData = new Uint8Array(size * size * 4);
  const heightData = new Uint8Array(size * size);

  for (let index = 0; index < heightData.length; index++) {
    const grain = Math.random();
    heightData[index] = 90 + Math.floor(grain * 90);
    const color = 150 + Math.floor(grain * 45);
    const offset = index * 4;
    colorData[offset] = color;
    colorData[offset + 1] = color + 2;
    colorData[offset + 2] = color + 3;
    colorData[offset + 3] = 255;

    const roughness = 205 + Math.floor(Math.random() * 50);
    roughnessData[offset] = roughness;
    roughnessData[offset + 1] = roughness;
    roughnessData[offset + 2] = roughness;
    roughnessData[offset + 3] = 255;
  }

  const normalData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const left = heightData[y * size + (x + size - 1) % size];
      const right = heightData[y * size + (x + 1) % size];
      const down = heightData[((y + size - 1) % size) * size + x];
      const up = heightData[((y + 1) % size) * size + x];
      const index = (y * size + x) * 4;
      normalData[index] = THREE.MathUtils.clamp(128 + (left - right) * 0.45, 0, 255);
      normalData[index + 1] = THREE.MathUtils.clamp(128 + (down - up) * 0.45, 0, 255);
      normalData[index + 2] = 250;
      normalData[index + 3] = 255;
    }
  }

  function makeTexture(data, colorSpace = THREE.NoColorSpace) {
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(8, 8);
    texture.colorSpace = colorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  }

  return {
    map: makeTexture(colorData, THREE.SRGBColorSpace),
    roughnessMap: makeTexture(roughnessData),
    normalMap: makeTexture(normalData)
  };
}

function createWetPatch(x, z, radiusX, radiusZ, seed) {
  const shape = new THREE.Shape();
  const points = 18;
  for (let index = 0; index < points; index++) {
    const angle = (index / points) * Math.PI * 2;
    const variation = 0.82 + 0.18 * Math.sin(angle * 3 + seed) +
      0.08 * Math.cos(angle * 5 - seed);
    const px = Math.cos(angle) * radiusX * variation;
    const pz = Math.sin(angle) * radiusZ * variation;
    if (index === 0) shape.moveTo(px, pz);
    else shape.lineTo(px, pz);
  }
  shape.closePath();

  const patch = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshPhysicalMaterial({
      color: 0x8bafb4,
      metalness: 0.24,
      roughness: 0.13,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(x, 0.009, z);
  patch.receiveShadow = true;
  return patch;
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x899ba6);
  scene.fog = new THREE.Fog(0x899ba6, 20, 48);

  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  scene.add(camera);
  camera.position.set(7, 5, 8);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const environment = new RoomEnvironment();
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(environment, 0.04).texture;
  scene.environmentIntensity = 0.62;
  pmremGenerator.dispose();
  environment.dispose();

  scene.add(new THREE.HemisphereLight(0xdcefff, 0x46535a, 1.55));

  const sunlight = new THREE.DirectionalLight(0xffe6ca, 2.4);
  sunlight.position.set(6, 10, 5);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -12;
  sunlight.shadow.camera.right = 12;
  sunlight.shadow.camera.top = 12;
  sunlight.shadow.camera.bottom = -12;
  sunlight.shadow.bias = -0.00015;
  sunlight.shadow.normalBias = 0.018;
  scene.add(sunlight);

  // Keep references to the old generated wash-bay pieces so they can remain
  // as a fallback, but be removed when the GLB environment loads successfully.
  const proceduralBayStart = scene.children.length;
  const concreteMaps = createConcreteMaps();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshPhysicalMaterial({
      color: 0xb0b9bb,
      map: concreteMaps.map,
      roughnessMap: concreteMaps.roughnessMap,
      normalMap: concreteMaps.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.48,
      metalness: 0.08,
      clearcoat: 0.42,
      clearcoatRoughness: 0.3
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Shallow wet areas catch the ceiling strips and car paint reflections.
  for (const [x, z, rx, rz, seed] of [
    [-2.7, 1.1, 1.25, 0.72, 0.3],
    [2.1, 0.4, 1.1, 0.55, 1.2],
    [-0.3, -2.1, 1.35, 0.46, 2.1],
    [3.25, -1.7, 0.8, 0.5, 3.4],
    [-3.6, -1.4, 0.72, 0.44, 4.2]
  ]) {
    const wetPatch = createWetPatch(x, z, rx, rz, seed);
    wetPatch.userData.retainWithGarage = true;
    scene.add(wetPatch);
  }

  const drainMaterial = new THREE.MeshStandardMaterial({
    color: 0x252e33,
    metalness: 0.78,
    roughness: 0.3
  });
  const drainRailGeometry = new THREE.BoxGeometry(0.018, 0.018, 8);
  const drainSlatGeometry = new THREE.BoxGeometry(0.15, 0.016, 0.028);
  const drainSlats = new THREE.InstancedMesh(drainSlatGeometry, drainMaterial, 5 * 23);
  const matrix = new THREE.Matrix4();
  let slatIndex = 0;

  for (let index = -2; index <= 2; index++) {
    const x = index * 1.5;
    const channel = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.012, 8),
      new THREE.MeshStandardMaterial({
        color: 0x182126,
        metalness: 0.38,
        roughness: 0.62
      })
    );
    channel.position.set(x, 0.009, 0);
    channel.receiveShadow = true;
    scene.add(channel);

    for (const railOffset of [-0.075, 0.075]) {
      const rail = new THREE.Mesh(drainRailGeometry, drainMaterial);
      rail.position.set(x + railOffset, 0.018, 0);
      scene.add(rail);
    }

    for (let slot = 0; slot < 23; slot++) {
      matrix.makeTranslation(x, 0.022, -3.7 + slot * 0.335);
      drainSlats.setMatrixAt(slatIndex++, matrix);
    }
  }
  drainSlats.instanceMatrix.needsUpdate = true;
  drainSlats.castShadow = false;
  drainSlats.receiveShadow = true;
  scene.add(drainSlats);

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x2b3941,
    metalness: 0.76,
    roughness: 0.32
  });
  const wallMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x9ba9ad,
    map: concreteMaps.map,
    roughnessMap: concreteMaps.roughnessMap,
    normalMap: concreteMaps.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughness: 0.84,
    metalness: 0.025
  });

  function addBox(x, y, z, width, height, depth, material, castShadow = true) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      material
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  // Wash-bay enclosure, with the front left open for player movement.
  addBox(0, 2.5, -3.08, 10, 5, 0.16, wallMaterial, false);
  addBox(-5.08, 1.7, 0, 0.16, 3.4, 6, wallMaterial, false);
  addBox(5.08, 1.7, 0, 0.16, 3.4, 6, wallMaterial, false);

  // Metal corner posts and top rails.
  for (const x of [-5, 5]) {
    for (const z of [-3, 3]) {
      addBox(x, 2.5, z, 0.2, 5, 0.2, frameMaterial);
    }
  }
  addBox(0, 5, -3, 10, 0.22, 0.22, frameMaterial);
  addBox(0, 5, 3, 10, 0.22, 0.22, frameMaterial);
  addBox(-5, 5, 0, 0.22, 0.22, 6, frameMaterial);
  addBox(5, 5, 0, 0.22, 0.22, 6, frameMaterial);

  // Roof canopy and reflective ceiling strips.
  addBox(0, 5.08, 0, 9.8, 0.14, 5.8, frameMaterial, false);
  const lampMaterial = new THREE.MeshStandardMaterial({
    color: 0xe8f7ff,
    emissive: 0xc4eaff,
    emissiveIntensity: 2.2,
    roughness: 0.26
  });
  for (const z of [-2, 0, 2]) {
    addBox(0, 4.94, z, 5.4, 0.045, 0.16, lampMaterial, false);
    const areaLight = new THREE.PointLight(0xd9f1ff, 22, 9, 2);
    areaLight.position.set(0, 4.62, z);
    scene.add(areaLight);
  }

  // A restrained color band and wall panel seams add scale cues.
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: 0x267a91,
    metalness: 0.42,
    roughness: 0.46
  });
  addBox(0, 1.12, -2.985, 9.75, 0.16, 0.025, accentMaterial, false);
  for (let x = -4; x <= 4; x++) {
    addBox(x, 2.55, -2.985, 0.018, 4.65, 0.025, frameMaterial, false);
  }

  // Compact wash-control cabinet and a low-pressure hose on the right wall.
  const washCabinet = addBox(4.78, 1.35, -1.55, 0.34, 0.95, 0.68, frameMaterial);
  washCabinet.userData.retainWithGarage = true;
  const washControlPanel = addBox(4.595, 1.49, -1.55, 0.025, 0.35, 0.38, accentMaterial, false);
  washControlPanel.userData.retainWithGarage = true;
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.72, 2.7, -1.25),
    new THREE.Vector3(4.48, 2.3, -1.1),
    new THREE.Vector3(4.4, 1.4, -0.95),
    new THREE.Vector3(4.52, 0.45, -0.82)
  ]);
  const hose = new THREE.Mesh(
    new THREE.TubeGeometry(hoseCurve, 28, 0.035, 7, false),
    new THREE.MeshStandardMaterial({ color: 0x11191d, roughness: 0.64 })
  );
  hose.castShadow = true;
  hose.userData.retainWithGarage = true;
  scene.add(hose);

  scene.userData.proceduralBayObjects = scene.children.slice(proceduralBayStart);

  return { scene, camera, renderer };
}

export async function loadGarage(scene) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/models/garage.glb');
  const garage = gltf.scene;
  garage.name = 'garage-environment';
  garage.updateMatrixWorld(true);

  const sourceBounds = new THREE.Box3().setFromObject(garage);
  const sourceSize = sourceBounds.getSize(new THREE.Vector3());
  if (sourceBounds.isEmpty() || sourceSize.length() === 0) {
    throw new Error('The garage GLB contains no measurable geometry.');
  }

  // The GLB's centered service platform is the parking surface. Align its top
  // with the Supra's existing 0.015 m wheel clearance without moving the car.
  const parkingPlatform = garage.getObjectByName('Circle_Wires_0');
  if (parkingPlatform) {
    const platformBounds = new THREE.Box3().setFromObject(parkingPlatform);
    garage.position.y = 0.015 - platformBounds.max.y;
  } else {
    garage.position.y = -sourceBounds.min.y;
  }

  garage.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  scene.add(garage);
  garage.updateMatrixWorld(true);

  const finalBounds = new THREE.Box3().setFromObject(garage);
  const finalCenter = finalBounds.getCenter(new THREE.Vector3());
  const dimensions = sourceSize.toArray().map(value => Number(value.toFixed(3)));
  const position = garage.position.toArray().map(value => Number(value.toFixed(3)));
  let meshCount = 0;
  garage.traverse((object) => { if (object.isMesh) meshCount++; });
  console.info('Garage GLB loaded', {
    dimensions,
    scale: garage.scale.toArray(),
    position,
    center: finalCenter.toArray().map(value => Number(value.toFixed(3))),
    meshes: meshCount
  });

  return { garage, bounds: finalBounds, dimensions, position };
}

export function removeProceduralWashBay(scene) {
  const objects = scene.userData.proceduralBayObjects ?? [];
  const disposedMaterials = new Set();
  const disposedTextures = new Set();

  for (const object of objects) {
    if (object.isLight || object.userData.retainWithGarage) continue;
    scene.remove(object);
    object.traverse((child) => {
      child.geometry?.dispose();
      const materials = Array.isArray(child.material)
        ? child.material
        : child.material ? [child.material] : [];
      for (const material of materials) {
        if (disposedMaterials.has(material)) continue;
        disposedMaterials.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture && !disposedTextures.has(value)) {
            disposedTextures.add(value);
            value.dispose();
          }
        }
        material.dispose();
      }
    });
  }

  scene.userData.proceduralBayObjects = [];
}
