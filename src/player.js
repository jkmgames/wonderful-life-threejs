import * as THREE from 'https://esm.sh/three@0.170.0';

const toolIcons = ['⛏️', '🚿', '🌾', '🥔', '🍅', '🌽', '🍓', '🍞'];
const toolLabels = ['Hoe', 'Water', 'Sickle', 'Turnip', 'Tomato', 'Corn', 'Berry', 'Snack'];

export class Player {
  constructor(scene, camera, canvas, state, audio, ui, interact) {
    this.scene = scene; this.camera = camera; this.canvas = canvas; this.state = state; this.audio = audio; this.ui = ui; this.onInteract = interact;
    this.position = new THREE.Vector3(-1, 0, 12);
    this.velocity = new THREE.Vector3();
    this.keys = new Set();
    this.rotation = Math.PI;
    this.orbit = 0;
    this.cameraDistance = 11;
    this.stepTimer = 0;
    this.target = null;
    this.createFarmer();
    this.bindInput();
    this.updateHotbar();
  }

  createFarmer() {
    this.rig = new THREE.Group();
    this.rig.position.copy(this.position);
    const skin = new THREE.MeshStandardMaterial({ color: '#e8b990', roughness: .8 });
    const shirt = new THREE.MeshStandardMaterial({ color: '#e8e4cf', roughness: .9 });
    const denim = new THREE.MeshStandardMaterial({ color: '#557d9b', roughness: .85 });
    const straw = new THREE.MeshStandardMaterial({ color: '#ddc17b', roughness: .9 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#59402f' });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.34, .42, .85, 7), shirt);
    body.position.y = 1.15; body.castShadow = true; this.rig.add(body);
    const overalls = new THREE.Mesh(new THREE.BoxGeometry(.61, .56, .48), denim);
    overalls.position.set(0, .87, .04); overalls.castShadow = true; this.rig.add(overalls);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.35, 9, 7), skin);
    head.position.y = 1.9; head.castShadow = true; this.rig.add(head);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(.47, .47, .1, 9), straw);
    hat.position.y = 2.22; this.rig.add(hat);
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(.31, .34, .27, 8), straw);
    hatTop.position.y = 2.38; this.rig.add(hatTop);
    this.limbs = [];
    for (const x of [-.22, .22]) {
      const arm = new THREE.Group(); arm.position.set(x, 1.45, 0); this.rig.add(arm);
      const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(.12, .14, .67, 6), x < 0 ? shirt : denim);
      armMesh.position.y = -.32; armMesh.castShadow = true; arm.add(armMesh);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 5), skin); hand.position.y = -.68; arm.add(hand);
      this.limbs.push(arm);
    }
    this.legs = [];
    for (const x of [-.19, .19]) {
      const leg = new THREE.Group(); leg.position.set(x, .65, 0); this.rig.add(leg);
      const trousers = new THREE.Mesh(new THREE.CylinderGeometry(.15, .16, .6, 6), denim); trousers.position.y = -.15; leg.add(trousers);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(.27, .2, .4), bootMat); boot.position.set(0, -.45, .08); leg.add(boot);
      this.legs.push(leg);
    }
    this.tool = new THREE.Group();
    this.tool.position.set(.13, -.67, .2);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, .62, 5), new THREE.MeshStandardMaterial({ color: '#87613e' }));
    handle.position.y = -.18; handle.rotation.z = -.3; this.tool.add(handle);
    const headTool = new THREE.Mesh(new THREE.BoxGeometry(.44, .1, .12), new THREE.MeshStandardMaterial({ color: '#aeb8a1', metalness: .2 }));
    headTool.position.set(.1, -.42, 0); headTool.rotation.z = .15; this.tool.add(headTool);
    this.limbs[1].add(this.tool);
    this.rig.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
    this.scene.add(this.rig);
  }

  bindInput() {
    this.onKeyDown = event => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
      const key = event.key.toLowerCase();
      if (/^[1-8]$/.test(key)) this.selectSlot(Number(key));
      if ((key === 'e' || key === ' ') && !event.repeat) this.interact();
      if (key === 'escape') this.ui.closeModal();
      this.keys.add(key);
    };
    this.onKeyUp = event => this.keys.delete(event.key.toLowerCase());
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('contextmenu', event => event.preventDefault());
    this.canvas.addEventListener('pointerdown', event => {
      if (event.button !== 2) return;
      this.dragging = true; this.lastPointerX = event.clientX;
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener('pointermove', event => {
      if (this.dragging) {
        this.orbit -= (event.clientX - this.lastPointerX) * .006;
        this.lastPointerX = event.clientX;
      }
    });
    this.canvas.addEventListener('pointerup', () => { this.dragging = false; });
    this.canvas.addEventListener('wheel', event => {
      this.selectSlot(((this.state.selectedSlot - 1 + (event.deltaY > 0 ? 1 : 7)) % 8) + 1);
    }, { passive: true });
    this.ui.setSlotHandler(slot => this.selectSlot(slot));
  }

  selectSlot(slot) {
    this.state.selectedSlot = slot;
    this.tool.visible = [1, 2, 3].includes(slot);
    this.tool.rotation.z = slot === 2 ? Math.PI / 2 : 0;
    this.updateHotbar();
    this.ui.render(this.state);
  }

  updateHotbar() {
    const counts = [
      null, null, null, this.state.inventory.turnipSeeds, this.state.inventory.tomatoSeeds,
      this.state.inventory.cornSeeds, this.state.inventory.strawberrySeeds, this.state.inventory.snacks,
    ];
    this.ui.setHotbar(toolIcons.map((icon, i) => ({ icon, name: toolLabels[i], count: counts[i] })), this.state.selectedSlot);
  }

  interact() {
    this.onInteract(this.target);
  }

  update(dt, worldTargets, elapsed) {
    let x = 0, z = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) z -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) z += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('q')) this.orbit += dt * 1.25;
    if (this.keys.has('e')) this.orbit -= dt * 1.25;
    const moving = x !== 0 || z !== 0;
    if (moving) {
      const direction = new THREE.Vector3(x, 0, z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.orbit);
      const speed = this.keys.has('shift') ? 6.4 : 3.8;
      this.position.addScaledVector(direction, speed * dt);
      this.position.x = THREE.MathUtils.clamp(this.position.x, -55, 55);
      this.position.z = THREE.MathUtils.clamp(this.position.z, -55, 55);
      this.rotation = Math.atan2(direction.x, direction.z);
      this.stepTimer += dt;
      if (this.stepTimer > (this.keys.has('shift') ? .28 : .38)) {
        const wood = this.position.z < -22 && this.position.z > -29 && Math.abs(this.position.x) < 3;
        this.audio.play(wood ? 'stepWood' : 'stepGrass');
        this.stepTimer = 0;
      }
    }
    this.rig.position.copy(this.position);
    this.rig.rotation.y = this.rotation;
    const swing = moving ? Math.sin(elapsed * (this.keys.has('shift') ? 12 : 8)) * .45 : 0;
    this.legs.forEach((limb, i) => { limb.rotation.x = i ? -swing : swing; });
    this.limbs.forEach((limb, i) => { limb.rotation.x = i ? -swing * .65 : swing * .65; });
    const target = this.findTarget(worldTargets);
    this.target = target;
    this.ui.setTarget(target, target ? `${target.name} · ${this.actionLabel(target)}` : '');
    const cameraAngle = this.orbit;
    const desired = new THREE.Vector3(
      this.position.x + Math.sin(cameraAngle) * this.cameraDistance,
      7.1,
      this.position.z + Math.cos(cameraAngle) * this.cameraDistance,
    );
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 4.2));
    this.camera.lookAt(this.position.x, 1.1, this.position.z);
  }

  actionLabel(target) {
    if (target.type === 'plot') return ['Hoe', 'Water / Refill', 'Harvest', 'Plant Turnip', 'Plant Tomato', 'Plant Corn', 'Plant Strawberry', 'Eat Snack'][this.state.selectedSlot - 1];
    if (target.type === 'stall') return 'Browse seeds';
    if (target.type === 'shipping') return 'Ship harvests';
    if (target.type === 'bed') return 'Sleep until morning';
    if (target.type === 'npc') return 'Talk / Give Gift';
    if (target.type === 'cow') return 'Talk / Brush / Milk';
    if (target.type === 'chicken') return 'Talk / Collect Egg';
    if (target.type === 'trough') return 'Refill watering can';
    return 'Use';
  }

  findTarget(targets) {
    let closest = null, distance = Infinity;
    for (const target of targets) {
      const d = Math.hypot(target.position.x - this.position.x, target.position.z - this.position.z);
      if (d < target.radius && d < distance) { closest = target; distance = d; }
    }
    return closest;
  }
}
