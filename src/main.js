import * as THREE from 'three';
import './style.css';
import { createScene, loadGarage, removeProceduralWashBay } from './scene.js';
import { createCar } from './car.js';
import { createCar as createProceduralCar } from './car.procedural.js';
import { createControls } from './controls.js';
import { createWaterSystem } from './water.js';
import { createCustomer } from './npc.js';
import { createGun } from './gun.js';

const { scene, camera, renderer } = createScene();
document.body.appendChild(renderer.domElement);

const loadingScreen = document.createElement('div');
loadingScreen.className = 'model-loading';
loadingScreen.setAttribute('role', 'status');
loadingScreen.textContent = '正在載入洗車場模型…';
document.body.appendChild(loadingScreen);

let car;
let dirtSpots;
let carModel;
let garageLoadError = null;
try {
  await loadGarage(scene);
  removeProceduralWashBay(scene);
} catch (error) {
  garageLoadError = error;
  console.error('無法載入 GLB 洗車場，使用程式生成備用場景。', error);
  loadingScreen.classList.add('model-loading-error');
  loadingScreen.setAttribute('role', 'alert');
  loadingScreen.textContent = '洗車場模型載入失敗，正在載入備用場景與汽車…';
}
try {
  if (!garageLoadError) loadingScreen.textContent = '正在載入 Supra 汽車模型…';
  ({ car, dirtSpots, model: carModel } = await createCar(scene));
  if (!garageLoadError) loadingScreen.remove();
  else window.setTimeout(() => loadingScreen.remove(), 6000);
} catch (error) {
  console.error('無法載入 GLB 汽車模型，改用內建模型。', error);
  ({ car, dirtSpots } = createProceduralCar(scene));
  carModel = car;
  loadingScreen.classList.add('model-loading-error');
  loadingScreen.setAttribute('role', 'alert');
  loadingScreen.textContent = garageLoadError
    ? '場景與汽車模型載入失敗，已改用備用場景與車輛。'
    : '汽車模型載入失敗，已改用內建車輛。';
  window.setTimeout(() => loadingScreen.remove(), 5000);
}

const customer = createCustomer(scene);
const gun = createGun(camera);
const { controls, update: updateControls, setEnabled: setControlsEnabled } = createControls(camera, renderer);
const taskStates = Object.freeze({
  NOT_STARTED: 'NOT_STARTED', DIALOGUE_START: 'DIALOGUE_START',
  IN_PROGRESS: 'IN_PROGRESS', WAITING_CUSTOMER: 'WAITING_CUSTOMER',
  DIALOGUE_END: 'DIALOGUE_END', COMPLETED: 'COMPLETED'
});
let taskState = taskStates.NOT_STARTED;
let unlockPurpose = 'pause';
let gameStartedAt = null;
let elapsedAtCompletion = null;
let earnedStars = 0;
let gameTimerInterval = null;
let legacyCleanedCount = 0;

const startScreen = document.createElement('div');
startScreen.className = 'start-screen';
startScreen.innerHTML = `<div class="start-panel"><h1>CLEAN CAR SIMULATOR</h1><p>第一人稱 3D 洗車任務</p><div class="instructions"><p><b>W A S D</b>　移動</p><p><b>滑鼠</b>　轉動視角</p><p><b>Shift</b>　加速移動</p><p><b>滑鼠左鍵</b>　按住噴水</p><p><b>E</b>　與顧客交談</p><p><b>ESC</b>　暫停／解除鎖定</p></div><button id="start-button">進入洗車場</button><p class="small-text">靠近顧客並按 E 接受洗車委託</p></div>`;
document.body.appendChild(startScreen);

const hud = document.createElement('div');
hud.id = 'game-hud';
hud.innerHTML = `<div class="hud-top"><div class="hud-title">CLEAN CAR SIMULATOR</div><div class="progress-panel" id="task-hud" hidden><div class="task-name">顧客委託</div><div class="task-target">清潔 Toyota GR Supra</div><div class="progress-label"><span>清潔進度</span><span id="progress-value">0 / 35（0%）</span></div><div class="progress-track"><div id="progress-fill"></div></div><p id="dirt-hint" class="dirt-hint" hidden>時間已超過 1 分鐘，已標示剩餘污漬位置。</p></div></div><div class="timer-panel" id="timer-panel" hidden><span class="timer-label">已用時間</span><span id="game-timer">00:00</span></div><div class="crosshair"></div><div id="spray-indicator">操作中</div><div id="interaction-prompt" role="status"></div><div id="task-notice" role="status" aria-live="polite"></div>`;
document.body.appendChild(hud);

const dialogue = document.createElement('div');
dialogue.className = 'dialogue-overlay';
dialogue.innerHTML = '<section class="dialogue-card" role="dialog" aria-modal="true" aria-labelledby="dialogue-speaker"><p class="dialogue-eyebrow">CUSTOMER</p><h2 id="dialogue-speaker">顧客</h2><p id="dialogue-line" class="dialogue-line"></p><div id="dialogue-options" class="dialogue-options"></div></section>';
document.body.appendChild(dialogue);

const endingOverlay = document.createElement('div');
endingOverlay.className = 'ending-overlay';
endingOverlay.innerHTML = '<section class="complete-card final-card"><p class="complete-eyebrow">CLEAN CAR SIMULATOR</p><h2>任務完成</h2><p class="complete-copy">車輛清潔完成！</p><div class="completion-stats"><div class="completion-stat"><span>清潔度</span><strong>100%</strong></div><div class="completion-stat"><span>完成時間</span><strong id="completion-time">00:00</strong></div><div class="completion-stat rating-stat"><span>獲得星數</span><strong id="completion-stars"></strong></div></div><button id="restart-button">重新開始</button></section>';
document.body.appendChild(endingOverlay);

const pauseScreen = document.createElement('div');
pauseScreen.className = 'pause-screen';
pauseScreen.innerHTML = '<section class="dialogue-card"><h2>遊戲暫停</h2><p>按下按鈕返回洗車場。</p><button id="resume-button">繼續遊戲</button></section>';
document.body.appendChild(pauseScreen);

const taskHud = document.getElementById('task-hud');
const timerPanel = document.getElementById('timer-panel');
const dirtHint = document.getElementById('dirt-hint');
const prompt = document.getElementById('interaction-prompt');
const notice = document.getElementById('task-notice');
const waterSystem = createWaterSystem(scene, camera, renderer, dirtSpots, updateLegacyProgress, gun);
waterSystem.setEnabled(false);
for (const dirt of dirtSpots) dirt.userData.initialOpacity = dirt.material.opacity;
const locatorGeometry = new THREE.SphereGeometry(0.13, 12, 8);
const locatorMaterial = new THREE.MeshBasicMaterial({
  color: 0xff8a24,
  wireframe: true,
  transparent: true,
  opacity: 0.9,
  depthTest: false,
  depthWrite: false,
  toneMapped: false
});
const dirtLocatorMarkers = dirtSpots.map((dirt, index) => {
  const marker = new THREE.Mesh(locatorGeometry, locatorMaterial);
  marker.name = `dirt-locator-${index + 1}`;
  marker.visible = false;
  marker.renderOrder = 1000;
  marker.frustumCulled = false;
  scene.add(marker);
  return marker;
});
let dirtHintsActive = false;

function hideDirtHints() {
  dirtHintsActive = false;
  dirtHint.hidden = true;
  for (const marker of dirtLocatorMarkers) marker.visible = false;
}

function updateDirtHints(now) {
  const inTask = taskState === taskStates.IN_PROGRESS && gameStartedAt !== null;
  if (!inTask) {
    if (dirtHintsActive) hideDirtHints();
    return;
  }
  if (!dirtHintsActive && now - gameStartedAt >= 60_000 && waterSystem.getRemainingCount() > 0) {
    dirtHintsActive = true;
    dirtHint.hidden = false;
  }
  if (!dirtHintsActive) return;

  const pulse = 1 + Math.sin(now * 0.004) * 0.12;
  let remaining = 0;
  dirtSpots.forEach((dirt, index) => {
    const visible = dirt.visible && dirt.material.opacity > 0;
    const marker = dirtLocatorMarkers[index];
    marker.visible = visible;
    if (visible) {
      remaining++;
      marker.position.copy(dirt.getWorldPosition(new THREE.Vector3()));
      marker.scale.setScalar(pulse);
    }
  });
  if (remaining === 0) hideDirtHints();
}

let dirtDebug = null;
let dirtDebugCount = null;
let dirtDebugList = null;
let dirtDebugMarkers = [];
let dirtDebugFrame = 0;
let dirtDebugVisible = false;
function setDirtDebugVisible(visible) {
  dirtDebugVisible = visible;
  if (visible && !dirtDebug) {
    dirtDebug = document.createElement('div');
    dirtDebug.className = 'dirt-debug';
    dirtDebugCount = document.createElement('strong');
    dirtDebugList = document.createElement('ul');
    dirtDebug.append(dirtDebugCount, dirtDebugList);
    hud.appendChild(dirtDebug);
    dirtDebugMarkers = dirtSpots.map((dirt, index) => {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3d9a, wireframe: true, depthTest: false, transparent: true, opacity: 0.95 }));
      marker.name = `dirt-debug-marker-${index + 1}`;
      scene.add(marker);
      return marker;
    });
  }
  if (dirtDebug) dirtDebug.hidden = !visible;
  dirtDebugMarkers.forEach((marker, index) => { marker.visible = visible && dirtSpots[index].visible && dirtSpots[index].material.opacity > 0; });
}
window.addEventListener('keydown', (event) => {
  if (event.code === 'F3') { event.preventDefault(); setDirtDebugVisible(!dirtDebugVisible); }
});

function formatTime(totalSeconds) {
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
}
function getElapsedSeconds() {
  return gameStartedAt === null ? 0 : Math.floor(((elapsedAtCompletion ?? performance.now()) - gameStartedAt) / 1000);
}
function updateTimer() { document.getElementById('game-timer').textContent = formatTime(getElapsedSeconds()); }
function beginTimer() {
  gameStartedAt = performance.now();
  elapsedAtCompletion = null;
  timerPanel.hidden = false;
  updateTimer();
  gameTimerInterval = window.setInterval(updateTimer, 200);
}
function stopTimer() {
  if (gameTimerInterval !== null) window.clearInterval(gameTimerInterval);
  gameTimerInterval = null;
  elapsedAtCompletion = performance.now();
  updateTimer();
}

function openDialogue(kind) {
  if (taskState === taskStates.DIALOGUE_START || taskState === taskStates.DIALOGUE_END || taskState === taskStates.COMPLETED) return;
  if (kind === 'start' && taskState !== taskStates.NOT_STARTED) return;
  if (kind === 'end' && taskState !== taskStates.WAITING_CUSTOMER) return;
  taskState = kind === 'start' ? taskStates.DIALOGUE_START : taskStates.DIALOGUE_END;
  waterSystem.stop();
  setControlsEnabled(false);
  prompt.classList.remove('show');
  document.getElementById('dialogue-line').textContent = kind === 'start'
    ? '你好！可以麻煩你幫我洗一下這台車嗎？最近開了不少路，車身沾滿了泥巴和灰塵。'
    : '哇！整台車變得好乾淨！完全看不出原本那麼髒，真的謝謝你！';
  const options = document.getElementById('dialogue-options');
  options.replaceChildren();
  const choices = kind === 'start'
    ? [['沒問題，交給我吧！', acceptJob], ['我等一下再處理。', declineJob]]
    : [['很高興你滿意！', finishCustomerDialogue]];
  for (const [label, action] of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', action, { once: true });
    options.appendChild(button);
  }
  unlockPurpose = 'dialogue';
  controls.unlock();
  dialogue.classList.add('show');
  options.querySelector('button')?.focus();
}
function closeDialogue() {
  dialogue.classList.remove('show');
  unlockPurpose = 'resume';
  controls.lock();
}
function acceptJob() {
  if (taskState !== taskStates.DIALOGUE_START) return;
  taskState = taskStates.IN_PROGRESS;
  taskHud.hidden = false;
  waterSystem.setEnabled(true);
  setControlsEnabled(true);
  updateLegacyProgress(legacyCleanedCount / dirtSpots.length);
  notice.classList.remove('show');
  beginTimer();
  closeDialogue();
}
function declineJob() {
  if (taskState !== taskStates.DIALOGUE_START) return;
  taskState = taskStates.NOT_STARTED;
  setControlsEnabled(true);
  closeDialogue();
}
function updateLegacyProgress(value) {
  legacyCleanedCount = Math.max(0, Math.min(dirtSpots.length, Math.round(value * dirtSpots.length)));
  const percent = dirtSpots.length ? legacyCleanedCount / dirtSpots.length * 100 : 0;
  document.getElementById('progress-value').textContent = `${legacyCleanedCount} / ${dirtSpots.length}（${percent.toFixed(0)}%）`;
  document.getElementById('progress-fill').style.width = `${percent}%`;
  if (legacyCleanedCount >= dirtSpots.length && taskState === taskStates.IN_PROGRESS) finishCleaning();
}
function finishCleaning() {
  if (taskState !== taskStates.IN_PROGRESS) return;
  hideDirtHints();
  taskState = taskStates.WAITING_CUSTOMER;
  waterSystem.setEnabled(false);
  waterSystem.stop();
  stopTimer();
  const seconds = getElapsedSeconds();
  earnedStars = seconds <= 60 ? 3 : seconds <= 120 ? 2 : 1;
  notice.textContent = '車輛已清潔完成，請回去找顧客驗收。';
  notice.classList.add('show');
}
function finishCustomerDialogue() {
  if (taskState !== taskStates.DIALOGUE_END) return;
  taskState = taskStates.COMPLETED;
  setControlsEnabled(false);
  waterSystem.stop();
  dialogue.classList.remove('show');
  unlockPurpose = 'ending';
  controls.unlock();
  renderer.domElement.style.pointerEvents = 'none';
  const fade = document.createElement('div');
  fade.className = 'ending-fade';
  document.body.appendChild(fade);
  requestAnimationFrame(() => fade.classList.add('show'));
  window.setTimeout(() => {
    car.visible = false;
    document.getElementById('completion-time').textContent = formatTime(getElapsedSeconds());
    const stars = document.getElementById('completion-stars');
    stars.textContent = '★'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);
    stars.setAttribute('aria-label', `${earnedStars} 顆星`);
    endingOverlay.classList.add('show');
  }, 1500);
}

function getPlayerDistance() {
  const player = new THREE.Vector3(camera.position.x, 0, camera.position.z);
  const target = new THREE.Vector3(customer.object.position.x, 0, customer.object.position.z);
  return player.distanceTo(target);
}
document.getElementById('start-button').addEventListener('click', () => {
  startScreen.classList.add('hidden');
  controls.lock();
});
controls.addEventListener('lock', () => {
  startScreen.classList.add('hidden');
  pauseScreen.classList.remove('show');
});
controls.addEventListener('unlock', () => {
  if (unlockPurpose === 'dialogue' || unlockPurpose === 'ending') return;
  if (taskState === taskStates.NOT_STARTED && gameStartedAt === null) startScreen.classList.remove('hidden');
  else if (taskState !== taskStates.COMPLETED) pauseScreen.classList.add('show');
});
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyE' && controls.isLocked && getPlayerDistance() <= 2.5) {
    if (taskState === taskStates.NOT_STARTED) openDialogue('start');
    else if (taskState === taskStates.WAITING_CUSTOMER) openDialogue('end');
  }
});
document.getElementById('resume-button').addEventListener('click', () => {
  unlockPurpose = 'resume';
  controls.lock();
});
document.getElementById('restart-button').addEventListener('click', () => window.location.reload());

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const delta = Math.min(clock.getDelta(), 0.05);
  updateControls(delta);
  waterSystem.update(delta);
  updateDirtHints(now);
  customer.update(clock.elapsedTime);
  const nearCustomer = controls.isLocked && getPlayerDistance() <= 2.5;
  const canTalk = (taskState === taskStates.NOT_STARTED || taskState === taskStates.WAITING_CUSTOMER) && nearCustomer;
  prompt.textContent = taskState === taskStates.WAITING_CUSTOMER
    ? '按 E 與顧客交談並驗收' : '按 E 與顧客交談';
  prompt.classList.toggle('show', canTalk);

  if (dirtDebugVisible && dirtDebug) {
    dirtSpots.forEach((dirt, index) => {
      dirtDebugMarkers[index].position.copy(dirt.getWorldPosition(new THREE.Vector3()));
      dirtDebugMarkers[index].visible = dirt.visible && dirt.material.opacity > 0;
    });
    if (dirtDebugFrame++ % 10 === 0) {
      const remaining = waterSystem.getDiagnostics().filter((entry) => !entry.cleaned);
      dirtDebugCount.textContent = `除錯｜剩餘污漬 ${remaining.length}/${dirtSpots.length}`;
      dirtDebugList.replaceChildren(...remaining.map((entry) => {
        const item = document.createElement('li');
        item.textContent = `#${entry.id.replace('dirt-spot-', '')} (${entry.worldPosition.join(', ')})｜${entry.surfaceMesh}｜命中 ${entry.hitCount} 次`;
        return item;
      }));
    }
  }
  document.getElementById('spray-indicator').classList.toggle('active', waterSystem.isSpraying());
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.game = { scene, camera, renderer, car, dirtSpots, controls, waterSystem, gun, customer, getTaskState: () => taskState };
window.game.getDirtDiagnostics = () => waterSystem.getDiagnostics();
window.game.toggleDirtDebug = () => setDirtDebugVisible(!dirtDebugVisible);
