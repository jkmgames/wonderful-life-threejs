import THREE from './three.js';

function spottedTexture(name) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4eee0';
  ctx.fillRect(0, 0, 256, 256);
  let seed = name.length * 971;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  ctx.fillStyle = name === 'Marble' ? '#6d7268' : '#443d35';
  for (let i = 0; i < 13; i++) {
    ctx.beginPath();
    ctx.ellipse(random() * 256, random() * 256, 15 + random() * 35, 10 + random() * 24, random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeCow(scene, name, x, z) {
  const rig = new THREE.Group();
  rig.position.set(x, 0, z);
  const bodyMat = new THREE.MeshStandardMaterial({ map: spottedTexture(name), roughness: .78 });
  const white = new THREE.MeshStandardMaterial({ color: '#f3eddf', roughness: .82 });
  const dark = new THREE.MeshStandardMaterial({ color: '#383b35' });
  const pink = new THREE.MeshStandardMaterial({ color: '#d9878b', roughness: .8 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), bodyMat);
  body.scale.set(.9, .72, 1.25);
  body.position.y = 1.4; body.castShadow = true; rig.add(body);
  const head = new THREE.Group(); head.position.set(0, 1.85, 1.05); rig.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.49, 18, 14), white); face.scale.set(1, 1.05, .9); face.castShadow = true; head.add(face);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(.29, 16, 12), pink); muzzle.position.set(0, -.2, .38); head.add(muzzle);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), dark); eye.position.set(side * .23, .08, .39); head.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.09, .35, 10), new THREE.MeshStandardMaterial({ color: '#d6c9a1' }));
    horn.position.set(side * .32, .47, 0); horn.rotation.z = side * -.3; head.add(horn);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 9), pink); ear.scale.set(1.4, .45, .6); ear.position.set(side * .55, .25, 0); head.add(ear);
  }
  const legs = [];
  for (const xoff of [-.5, .5]) for (const zoff of [-.73, .73]) {
    const pivot = new THREE.Group(); pivot.position.set(xoff, 1, zoff); rig.add(pivot);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, .95, 10), white); leg.position.y = -.42; leg.castShadow = true; pivot.add(leg);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .2, 10), dark); hoof.position.y = -.85; pivot.add(hoof);
    legs.push(pivot);
  }
  const udder = new THREE.Mesh(new THREE.SphereGeometry(.26, 7, 6), pink); udder.scale.set(1.2, .7, .8); udder.position.set(0, .92, .15); rig.add(udder);
  const tail = new THREE.Group(); tail.position.set(0, 1.75, -1.05); rig.add(tail);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(.045, .065, .8, 10), white); tailMesh.position.z = -.37; tailMesh.rotation.x = Math.PI / 2; tail.add(tailMesh);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), dark); tuft.position.z = -.75; tail.add(tuft);
  scene.add(rig);
  return { name, rig, head, legs, tail, phase: Math.random() * 6, x, z };
}

function makeChicken(scene, name, x, z) {
  const rig = new THREE.Group(); rig.position.set(x, 0, z);
  const white = new THREE.MeshStandardMaterial({ color: name === 'Pepper' ? '#d9d4c6' : '#f4ead3', roughness: .8 });
  const red = new THREE.MeshStandardMaterial({ color: '#c64d43' });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.48, 18, 14), white); body.scale.set(.78, 1, 1.12); body.position.y = .6; body.castShadow = true; rig.add(body);
  const head = new THREE.Group(); head.position.set(0, 1.05, .22); rig.add(head);
  const headBall = new THREE.Mesh(new THREE.SphereGeometry(.25, 14, 11), white); head.add(headBall);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.11, .26, 10), new THREE.MeshStandardMaterial({ color: '#e89a3d' })); beak.rotation.x = -Math.PI / 2; beak.position.z = .29; head.add(beak);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(.14, .2, .1), red); comb.position.y = .23; head.add(comb);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.035, 5, 4), new THREE.MeshStandardMaterial({ color: '#292b25' })); eye.position.set(side * .15, .04, .2); head.add(eye);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, .35, 5), new THREE.MeshStandardMaterial({ color: '#e3a343' })); leg.position.set(side * .14, .16, 0); rig.add(leg);
  }
  scene.add(rig);
  return { name, rig, head, phase: Math.random() * 7, x, z };
}

export class Animals {
  constructor(scene, state, world, audio, ui) {
    this.state = state; this.world = world; this.audio = audio; this.ui = ui;
    this.cows = [makeCow(scene, 'Bessie', 8, 2), makeCow(scene, 'Marble', 16, 8)];
    this.chickens = [makeChicken(scene, 'Clucky', 10, 7), makeChicken(scene, 'Pepper', 17, 3)];
    this.animals = [...this.cows, ...this.chickens];
    for (const animal of this.animals) world.addTarget(animal.name, this.cows.includes(animal) ? 'cow' : 'chicken', [animal.x, 1, animal.z], 2.4, { animal });
  }

  update(dt, elapsed) {
    for (const animal of this.animals) {
      animal.phase += dt * .7;
      animal.rig.position.x = animal.x + Math.sin(elapsed * .18 + animal.phase) * .28;
      animal.rig.position.z = animal.z + Math.cos(elapsed * .2 + animal.phase) * .22;
      animal.rig.position.x = THREE.MathUtils.clamp(animal.rig.position.x, this.world.pasture.minX + 1, this.world.pasture.maxX - 1);
      animal.rig.position.z = THREE.MathUtils.clamp(animal.rig.position.z, this.world.pasture.minZ + 1, this.world.pasture.maxZ - 1);
      animal.rig.position.y = Math.sin(elapsed * 2 + animal.phase) * .025;
      if (animal.head) animal.head.rotation.y = Math.sin(elapsed * .6 + animal.phase) * .16;
      if (animal.legs) animal.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(elapsed * 2 + i * Math.PI + animal.phase) * .04; });
      if (animal.tail) animal.tail.rotation.x = Math.sin(elapsed * 1.4 + animal.phase) * .28;
    }
  }

  interact(target) {
    const { animal } = target;
    const record = this.state.animals[animal.name];
    const isCow = this.cows.includes(animal);
    if (record.affection < 5) record.affection += 1;
    this.audio.play(isCow ? 'moo' : 'cluck');
    this.audio.play('heart');
    this.ui.popup(`♥ ${record.affection}`, target.position);
    if (isCow && record.milkedDay !== this.state.day) {
      record.milkedDay = this.state.day;
      this.state.inventory.snacks += 1;
      this.ui.toast(`${animal.name} gave you fresh milk! +1 Farm Snack`);
    } else if (!isCow && record.eggDay !== this.state.day) {
      record.eggDay = this.state.day;
      this.state.inventory.eggs += 1;
      this.ui.toast(`${animal.name} left a lovely egg! +1 Egg`);
    } else {
      this.ui.toast(`${animal.name} is happy to see you. ♥ ${record.affection}/5`);
    }
  }
}
