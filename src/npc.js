import * as THREE from 'https://esm.sh/three@0.170.0';
import { SEASONS } from './state.js';

export class Neighbor {
  constructor(scene, state, world, audio, ui) {
    this.scene = scene; this.state = state; this.world = world; this.audio = audio; this.ui = ui;
    this.group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.34, .42, 1.05, 7), new THREE.MeshStandardMaterial({ color: '#668d83' }));
    body.position.y = 1; body.castShadow = true; this.group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.37, 8, 7), new THREE.MeshStandardMaterial({ color: '#e4b894' }));
    head.position.y = 1.78; head.castShadow = true; this.group.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(.4, 8, 5), new THREE.MeshStandardMaterial({ color: '#574434' }));
    hair.scale.set(1, .5, 1); hair.position.y = 2.02; this.group.add(hair);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(.49, .49, .09, 8), new THREE.MeshStandardMaterial({ color: '#dbc38d' }));
    hat.position.y = 2.17; this.group.add(hat);
    this.group.position.set(6, 0, -17);
    scene.add(this.group);
    this.phase = 0;
    this.target = world.addTarget('Mira', 'npc', [6, 1, -17], 2.8, { npc: this });
    this.dialogue = {
      Spring: 'The valley wakes up in spring. The seed stall has everything you need!',
      Summer: 'Long sunny days make the best growing weather. Keep those crops watered!',
      Autumn: 'The leaves are turning gold. I love seeing a farm full of harvest.',
      Winter: 'The snow makes the valley so peaceful. Your animals appreciate a visit.',
    };
  }

  update(dt, elapsed) {
    this.phase += dt;
    this.group.position.x = 6 + Math.sin(elapsed * .15) * 1.2;
    this.group.position.z = -17 + Math.cos(elapsed * .14) * .9;
    this.group.rotation.y = Math.sin(elapsed * .35) * .22;
    this.target.position.set(this.group.position.x, 1, this.group.position.z);
  }

  interact() {
    this.ui.neighborDialog(this);
  }

  gift(item) {
    if (item === 'blueFeather') {
      if (!this.state.featherUnlocked || this.state.inventory.blueFeather < 1) return this.ui.toast('Mira is not ready for the Blue Feather yet.');
      this.state.inventory.blueFeather -= 1;
      this.state.friendship = Math.max(5, this.state.friendship + 1);
      this.audio.play('celebrate');
      this.ui.closeModal();
      this.ui.toast('A beautiful new friendship begins in Forget-Me-Not Valley ✨');
      return;
    }
    const inventory = this.state.inventory;
    if ((inventory[item] ?? 0) < 1) return this.ui.toast('You do not have that gift in your bag.');
    inventory[item] -= 1;
    this.state.friendship = Math.min(5, this.state.friendship + (item === 'flowers' ? 1 : .5));
    if (this.state.friendship >= 4 && !this.state.featherUnlocked) {
      this.state.featherUnlocked = true;
      this.ui.toast('Mira treasures your friendship. A Blue Feather is now available at the Seed Stall!');
    } else {
      this.ui.toast(`Mira loved your gift! ♥ ${Math.min(5, Math.floor(this.state.friendship))}/5`);
    }
    this.audio.play('heart');
    this.ui.popup('♥ +1', this.target.position);
    this.ui.closeModal();
  }

  seasonalLine() {
    return this.dialogue[SEASONS[this.state.seasonIndex]];
  }
}
