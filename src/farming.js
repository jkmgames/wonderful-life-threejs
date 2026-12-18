import * as THREE from 'https://esm.sh/three@0.170.0';
import { CROPS } from './state.js';

const soilColors = { untilled: '#78a55d', tilled: '#9a7049', watered: '#503b30' };
const cropColors = { turnip: '#e8e4d7', tomato: '#df5246', corn: '#f0ce55', strawberry: '#d94b55' };
const toolNames = ['Hoe', 'Watering Can', 'Sickle', 'Turnip Seeds', 'Tomato Seeds', 'Corn Seeds', 'Strawberry Seeds', 'Farm Snack'];
const seedCrops = { 4: 'turnip', 5: 'tomato', 6: 'corn', 7: 'strawberry' };

export class Farming {
  constructor(state, world, audio, ui) {
    this.state = state;
    this.world = world;
    this.audio = audio;
    this.ui = ui;
    this.syncPlots();
  }

  syncPlots() {
    for (const entry of this.world.plotMeshes) {
      const { plot, soil, group } = entry;
      soil.material.color.set(soilColors[plot.state] ?? soilColors.untilled);
      if (entry.cropGroup) {
        group.remove(entry.cropGroup);
        entry.cropGroup.traverse(object => {
          if (object.geometry) object.geometry.dispose();
          if (object.material) {
            if (Array.isArray(object.material)) object.material.forEach(m => m.dispose());
            else object.material.dispose();
          }
        });
        entry.cropGroup = null;
      }
      if (!plot.crop) continue;
      const plant = new THREE.Group();
      const stage = plot.stage;
      const height = stage === 0 ? .35 : stage === 1 ? .75 : 1.15;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.045, .07, height, 5), new THREE.MeshStandardMaterial({ color: '#4b8e4d', roughness: .8 }));
      stem.position.y = height / 2 + .08;
      plant.add(stem);
      const leafMat = new THREE.MeshStandardMaterial({ color: stage === 2 ? '#4e9c52' : '#68ad5d', side: THREE.DoubleSide, roughness: .8 });
      const leafCount = stage === 0 ? 2 : 4;
      for (let i = 0; i < leafCount; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.24, 6, 4), leafMat);
        leaf.scale.set(1.3, .35, .55);
        leaf.position.set(Math.cos(i * Math.PI / 2) * .19, height * .48 + .08, Math.sin(i * Math.PI / 2) * .19);
        leaf.rotation.z = (i % 2 ? 1 : -1) * .35;
        plant.add(leaf);
      }
      if (stage === 2) {
        const vegetable = new THREE.Mesh(new THREE.IcosahedronGeometry(.25, 1), new THREE.MeshStandardMaterial({ color: cropColors[plot.crop], roughness: .55 }));
        vegetable.scale.set(plot.crop === 'corn' ? .6 : 1, plot.crop === 'corn' ? 1.3 : .9, .8);
        vegetable.position.set(.13, height * .65 + .13, 0);
        plant.add(vegetable);
        if (plot.crop === 'strawberry' || plot.crop === 'tomato') {
          for (const [x, z] of [[-.19, .12], [.2, -.12]]) {
            const fruit = new THREE.Mesh(new THREE.SphereGeometry(.14, 7, 6), new THREE.MeshStandardMaterial({ color: cropColors[plot.crop] }));
            fruit.position.set(x, height * .45, z);
            plant.add(fruit);
          }
        }
      }
      plant.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
      entry.cropGroup = plant;
      group.add(plant);
    }
  }

  spend(amount) {
    if (this.state.stamina < amount) {
      this.ui.toast('You are too tired. Have a snack or rest in bed.');
      return false;
    }
    this.state.stamina = Math.max(0, this.state.stamina - amount);
    return true;
  }

  useTool(target) {
    const slot = this.state.selectedSlot;
    if (slot === 8) return this.eatSnack(target);
    if (target?.type === 'trough') return this.refillWater();
    if (!target || target.type !== 'plot') {
      if (slot === 2 && target?.type === 'trough') return this.refillWater();
      this.ui.toast('Choose a crop plot to use that tool.');
      return false;
    }
    const plot = target.plot;
    if (slot === 1) {
      if (plot.state !== 'untilled' || plot.crop) return this.ui.toast('That plot is already prepared.'), false;
      if (!this.spend(2)) return false;
      plot.state = 'tilled';
      this.audio.play('hoe');
      this.ui.popup('+1 Tilled Plot', target.position);
      this.syncPlots();
      return true;
    }
    if (slot === 2) {
      if (plot.state === 'untilled') return this.ui.toast('Till the soil before watering it.'), false;
      if (plot.watered) return this.ui.toast('This plot is already watered today.'), false;
      if (this.state.water < 1) return this.ui.toast('Your can is empty. Refill it at the stream or trough.'), false;
      if (!this.spend(1)) return false;
      this.state.water -= 1;
      plot.state = 'watered';
      plot.watered = true;
      this.audio.play('water');
      this.syncPlots();
      return true;
    }
    if (slot === 3) {
      if (!plot.crop || plot.stage < 2) return this.ui.toast('Nothing is ready to harvest yet.'), false;
      if (!this.spend(1)) return false;
      const crop = plot.crop;
      this.state.inventory[crop] += 1;
      if (CROPS[crop].regrows) {
        plot.stage = 1;
        plot.daysGrown = 1;
        plot.state = 'tilled';
        plot.watered = false;
      } else {
        plot.crop = null;
        plot.stage = 0;
        plot.daysGrown = 0;
        plot.state = 'tilled';
        plot.watered = false;
      }
      this.audio.play('harvest');
      this.ui.popup(`+1 ${CROPS[crop].label}`, target.position);
      this.syncPlots();
      return true;
    }
    const crop = seedCrops[slot];
    if (!crop) {
      this.ui.toast(`${toolNames[slot - 1]} is ready.`);
      return false;
    }
    const seedKey = CROPS[crop].seed;
    if (plot.state === 'untilled') return this.ui.toast('Use the hoe before planting seeds.'), false;
    if (plot.crop) return this.ui.toast('There is already a crop growing here.'), false;
    if (this.state.inventory[seedKey] < 1) return this.ui.toast(`You are out of ${CROPS[crop].label} seeds.`), false;
    if (!this.spend(1)) return false;
    this.state.inventory[seedKey] -= 1;
    plot.crop = crop;
    plot.stage = 0;
    plot.daysGrown = 0;
    this.audio.play('plant');
    this.ui.popup(`${CROPS[crop].label} planted`, target.position);
    this.syncPlots();
    return true;
  }

  eatSnack(target) {
    if (target?.type === 'npc') return false;
    let restored = 35;
    if (this.state.inventory.snacks > 0) this.state.inventory.snacks -= 1;
    else {
      const crop = Object.keys(CROPS).find(name => this.state.inventory[name] > 0);
      if (!crop) return this.ui.toast('Your basket is out of snacks and edible crops.'), false;
      this.state.inventory[crop] -= 1;
      restored = 18;
    }
    this.state.stamina = Math.min(this.state.maxStamina, this.state.stamina + restored);
    this.audio.play('heart');
    this.ui.popup(`+${restored} Stamina`, target?.position ?? new THREE.Vector3(0, 1, 0));
    return true;
  }

  refillWater() {
    if (this.state.water >= this.state.maxWater) return this.ui.toast('Your watering can is already full.'), false;
    this.state.water = this.state.maxWater;
    this.audio.play('refill');
    this.ui.toast(`Watering can refilled · ${this.state.water}/${this.state.maxWater}`);
    return true;
  }

  ship() {
    let count = 0;
    for (const crop of Object.keys(CROPS)) {
      const amount = this.state.inventory[crop];
      if (!amount) continue;
      this.state.shippedToday[crop] = (this.state.shippedToday[crop] ?? 0) + amount;
      count += amount;
      this.state.inventory[crop] = 0;
    }
    if (!count) this.ui.toast('Your shipping bin is empty. Harvests will be paid at bedtime.');
    else {
      this.audio.play('coin');
      this.ui.toast(`${count} harvest${count === 1 ? '' : 's'} shipped for tomorrow’s payout.`);
    }
  }

  buySeed(crop, amount, cost) {
    const key = CROPS[crop].seed;
    if (this.state.gold < cost) return this.ui.toast('Not enough gold for that purchase.'), false;
    this.state.gold -= cost;
    this.state.inventory[key] += amount;
    this.audio.play('coin');
    return true;
  }

  upgradeCan(cost) {
    if (this.state.maxWater >= 80) return this.ui.toast('Your watering can is already fully upgraded.'), false;
    if (this.state.gold < cost) return this.ui.toast('Not enough gold for the can upgrade.'), false;
    this.state.gold -= cost;
    this.state.maxWater += 20;
    this.state.water = this.state.maxWater;
    this.ui.toast(`Watering can upgraded · ${this.state.maxWater} units`);
    this.audio.play('coin');
    return true;
  }
}
