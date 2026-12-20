import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export function createControls(camera, renderer) {
  const controls = new PointerLockControls(
    camera,
    renderer.domElement
  );

  // 玩家初始位置：汽車前方
  camera.position.set(0, 1.7, 7);

  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false
  };
  let enabled = true;

  function clearKeys() {
    for (const key of Object.keys(keys)) keys[key] = false;
  }

  window.addEventListener('keydown', (event) => {
    switch (event.code) {
      case 'KeyW': keys.forward = true; break;
      case 'KeyS': keys.backward = true; break;
      case 'KeyA': keys.left = true; break;
      case 'KeyD': keys.right = true; break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = true;
        break;
    }
  });

  window.addEventListener('keyup', (event) => {
    switch (event.code) {
      case 'KeyW': keys.forward = false; break;
      case 'KeyS': keys.backward = false; break;
      case 'KeyA': keys.left = false; break;
      case 'KeyD': keys.right = false; break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = false;
        break;
    }
  });

  window.addEventListener('blur', () => {
    clearKeys();
  });

  // 判斷玩家是否進入汽車範圍
  function hitsCar(x, z) {
    return (
      x > -2.4 &&
      x < 2.4 &&
      z > -1.15 &&
      z < 1.15
    );
  }

  function update(delta) {
    if (!enabled || !controls.isLocked) return;

    const oldX = camera.position.x;
    const oldZ = camera.position.z;

    const speed = keys.sprint ? 7 : 4;

    if (keys.forward) {
      controls.moveForward(speed * delta);
    }

    if (keys.backward) {
      controls.moveForward(-speed * delta);
    }

    if (keys.left) {
      controls.moveRight(-speed * delta);
    }

    if (keys.right) {
      controls.moveRight(speed * delta);
    }

    // 避免玩家穿過汽車
    const x = camera.position.x;
    const z = camera.position.z;

    if (
      hitsCar(x, z) ||
      Math.abs(x) > 9 ||
      Math.abs(z) > 12
    ) {
      camera.position.x = oldX;
      camera.position.z = oldZ;
    }
  }

  return {
    controls,
    update,
    setEnabled(value) { enabled = Boolean(value); if (!enabled) clearKeys(); },
    isEnabled: () => enabled
  };
}
