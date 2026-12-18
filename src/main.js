import THREE from './three.js';
import { loadState, saveState, advanceDay } from './state.js';
import { World } from './world.js';
import { Farming } from './farming.js';
import { Animals } from './animals.js';
import { Neighbor } from './npc.js';
import { Player } from './player.js';
import { AudioManager } from './audio.js';
import { UI } from './ui.js';

const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#9bc4bd', .0045);
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, .1, 180);
camera.position.set(-1, 7, 23);
const hemi = new THREE.HemisphereLight('#a9d8f7', '#69734a', 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d2', 1.5);
sun.position.set(-25, 34, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
sun.shadow.camera.near = .5; sun.shadow.camera.far = 95;
sun.shadow.bias = -.00022;
sun.shadow.normalBias = .025;
sun.shadow.radius = 4;
scene.add(sun);
scene.add(sun.target);

const state = loadState();
const audio = new AudioManager(state.audio);
const ui = new UI(state, camera, audio);
const world = new World(scene, state);
const farming = new Farming(state, world, audio, ui);
const animals = new Animals(scene, state, world, audio, ui);
const neighbor = new Neighbor(scene, state, world, audio, ui);

function finishDay() {
  const report = advanceDay(state);
  farming.syncPlots();
  world.resetForage();
  world.applySeason();
  ui.dailySummary(report, state);
  ui.render(state);
  saveState(state);
}

function interact(target) {
  if (!target) return ui.toast('There is nothing close enough to interact with.');
  if (target.type === 'plot') farming.useTool(target);
  else if (target.type === 'flower') {
    state.inventory.flowers += 1;
    target.mesh.visible = false;
    target.radius = 0;
    ui.popup('+1 Wildflower', target.position);
    audio.play('harvest');
  }
  else if (target.type === 'shipping') farming.ship();
  else if (target.type === 'stall') ui.openShop(farming, state);
  else if (target.type === 'trough') farming.refillWater();
  else if (target.type === 'bed') finishDay();
  else if (target.type === 'snack-table') {
    state.stamina = Math.min(state.maxStamina, state.stamina + 20);
    ui.toast('A quiet moment at the snack table restored 20 stamina.');
    audio.play('heart');
  } else if (target.type === 'cow' || target.type === 'chicken') animals.interact(target);
  else if (target.type === 'npc') neighbor.interact();
  ui.render(state);
}

const player = new Player(scene, camera, canvas, state, audio, ui, interact);
ui.onNewFarm = () => {
  localStorage.removeItem('wonderful-life-3js-save-v1');
  window.location.reload();
};

let elapsed = 0;
let renderTimer = 0;
let saveTimer = 0;
let lastFrame = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrame) / 1000, .05);
  lastFrame = now;
  elapsed += dt;
  state.time += dt / 6;
  if (state.time >= 26) finishDay();
  if (Math.floor(state.time * 2) !== Math.floor((state.time - dt / 6) * 2)) world.applySeason();
  player.update(dt, world.targets, elapsed);
  animals.update(dt, elapsed);
  neighbor.update(dt, elapsed);
  world.updateLighting(sun, hemi, state, elapsed);
  renderTimer += dt;
  saveTimer += dt;
  if (renderTimer > .2) { ui.render(state); renderTimer = 0; }
  if (saveTimer > 8) { saveState(state); saveTimer = 0; }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
const loadingScreen = document.querySelector('#loading-screen');
loadingScreen.classList.add('ready');
window.setTimeout(() => loadingScreen.remove(), 400);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
});

window.addEventListener('beforeunload', () => saveState(state));
