import THREE from './three.js';
import { CROPS, SEASONS, clockLabel, formatMoney } from './state.js';

export class UI {
  constructor(state, camera, audio) {
    this.state = state; this.camera = camera; this.audio = audio;
    this.calendar = document.querySelector('#calendar');
    this.vitals = document.querySelector('#vitals');
    this.hotbar = document.querySelector('#hotbar');
    this.prompt = document.querySelector('#prompt');
    this.reticle = document.querySelector('#target-reticle');
    this.modalRoot = document.querySelector('#modal-root');
    this.toastNode = document.querySelector('#toast');
    this.popupLayer = document.querySelector('#popup-layer');
    this.lastTarget = null;
    this.toastTimer = null;
    this.bindAudio();
    this.render(state);
    document.querySelector('#new-farm').addEventListener('click', event => {
      event.target.blur();
      if (confirm('Start a new farm? Your current valley save will be replaced.')) this.onNewFarm?.();
    });
  }

  bindAudio() {
    const musicToggle = document.querySelector('#toggle-music');
    const sfxToggle = document.querySelector('#toggle-sfx');
    const musicSlider = document.querySelector('#music-volume');
    const sfxSlider = document.querySelector('#sfx-volume');
    const activate = () => {
      this.audio.ensureContext();
    };
    for (const control of [musicToggle, sfxToggle, musicSlider, sfxSlider]) control.addEventListener('pointerdown', activate);
    musicToggle.addEventListener('click', event => {
      this.state.audio.music = !this.state.audio.music;
      this.audio.setSettings(this.state.audio);
      this.renderAudio();
      event.target.blur();
    });
    sfxToggle.addEventListener('click', event => {
      this.state.audio.sfx = !this.state.audio.sfx;
      this.audio.setSettings(this.state.audio);
      this.renderAudio();
      event.target.blur();
    });
    musicSlider.addEventListener('input', event => {
      this.state.audio.musicVolume = Number(event.target.value);
      this.audio.setSettings(this.state.audio);
    });
    sfxSlider.addEventListener('input', event => {
      this.state.audio.sfxVolume = Number(event.target.value);
      this.audio.setSettings(this.state.audio);
    });
    for (const slider of [musicSlider, sfxSlider]) slider.addEventListener('change', event => event.target.blur());
    this.renderAudio();
  }

  renderAudio() {
    document.querySelector('#toggle-music').textContent = `♫ ${this.state.audio.music ? 'On' : 'Off'}`;
    document.querySelector('#toggle-sfx').textContent = `♬ ${this.state.audio.sfx ? 'On' : 'Off'}`;
    document.querySelector('#music-volume').value = this.state.audio.musicVolume;
    document.querySelector('#sfx-volume').value = this.state.audio.sfxVolume;
  }

  render(state) {
    const weather = state.weather === 'snow' ? '❄ Snow' : '☀ Clear';
    this.calendar.innerHTML = `<div class="calendar-line">Day ${state.seasonDay} <span>${SEASONS[state.seasonIndex]} · ${weather}</span></div><div class="calendar-line"><strong>${clockLabel(state.time)}</strong><span class="gold">${formatMoney(state.gold)}</span></div>`;
    const stamina = Math.max(0, state.stamina / state.maxStamina * 100);
    const water = Math.max(0, state.water / state.maxWater * 100);
    this.vitals.innerHTML = `<div class="vital-row"><span>✦ Stamina</span><strong>${Math.ceil(state.stamina)} / ${state.maxStamina}</strong></div><div class="bar"><i style="width:${stamina}%"></i></div><div class="vital-row"><span>💧 Water</span><strong>${state.water} / ${state.maxWater}</strong></div><div class="bar water-bar"><i style="width:${water}%"></i></div>`;
    this.renderAudio();
  }

  setSlotHandler(handler) {
    this.slotHandler = handler;
  }

  setHotbar(items, selected) {
    this.hotbar.innerHTML = '';
    items.forEach((item, index) => {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `slot${selected === index + 1 ? ' selected' : ''}`;
      slot.setAttribute('aria-label', `${index + 1}: ${item.name}`);
      slot.innerHTML = `<span class="key">${index + 1}</span><span class="icon">${item.icon}</span><span class="name">${item.name}</span>${item.count > 0 ? `<span class="count">${item.count}</span>` : ''}`;
      slot.addEventListener('click', event => { this.slotHandler?.(index + 1); event.currentTarget.blur(); });
      this.hotbar.append(slot);
    });
  }

  setTarget(target, description) {
    this.lastTarget = target;
    if (!target) {
      this.prompt.classList.remove('visible');
      this.reticle.style.display = 'none';
      return;
    }
    this.prompt.innerHTML = `<kbd>Right Click</kbd>${description}`;
    this.prompt.classList.add('visible');
    const screen = target.position.clone().add(new THREE.Vector3(0, .8, 0)).project(this.camera);
    this.reticle.style.left = `${(screen.x * .5 + .5) * window.innerWidth}px`;
    this.reticle.style.top = `${(-screen.y * .5 + .5) * window.innerHeight}px`;
    this.reticle.style.display = 'block';
  }

  toast(text) {
    this.toastNode.textContent = text;
    this.toastNode.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastNode.classList.remove('visible'), 3200);
  }

  popup(text, position) {
    const screen = position.clone().add(new THREE.Vector3(0, 1.8, 0)).project(this.camera);
    const node = document.createElement('div');
    node.className = 'float-popup';
    node.textContent = text;
    node.style.left = `${(screen.x * .5 + .5) * window.innerWidth}px`;
    node.style.top = `${(-screen.y * .5 + .5) * window.innerHeight}px`;
    this.popupLayer.append(node);
    window.setTimeout(() => node.remove(), 1600);
  }

  openModal(title, message, content, closeLabel = 'Close') {
    this.modalRoot.innerHTML = `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="${title}"><h2>${title}</h2><p>${message}</p><div class="modal-actions">${content}</div><div class="modal-footer"><button class="action-button secondary close-modal">${closeLabel}</button></div></section></div>`;
    this.modalRoot.querySelector('.close-modal').addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('.modal-backdrop').addEventListener('click', event => {
      if (event.target.classList.contains('modal-backdrop')) this.closeModal();
    });
    this.modalRoot.querySelector('.modal').addEventListener('click', event => event.stopPropagation());
  }

  closeModal() {
    this.modalRoot.innerHTML = '';
  }

  isModalOpen() {
    return this.modalRoot.childElementCount > 0;
  }

  openInventory(state, selectSlot) {
    const items = [
      ['turnipSeeds', 'Turnip seeds', '🌱'], ['tomatoSeeds', 'Tomato seeds', '🌱'],
      ['cornSeeds', 'Corn seeds', '🌱'], ['strawberrySeeds', 'Strawberry seeds', '🌱'],
      ['turnip', 'Turnips', '🥔'], ['tomato', 'Tomatoes', '🍅'], ['corn', 'Corn', '🌽'],
      ['strawberry', 'Strawberries', '🍓'], ['snacks', 'Farm snacks', '🍞'],
      ['eggs', 'Eggs', '🥚'], ['flowers', 'Wildflowers', '🌼'], ['blueFeather', 'Blue Feather', '🪶'],
    ];
    const itemCards = items.map(([key, label, icon]) =>
      `<div class="inventory-item"><span>${icon}</span><div>${label}</div><strong>${state.inventory[key] ?? 0}</strong></div>`).join('');
    const toolCards = [
      ['⛏️', 'Hoe'], ['🚿', 'Watering Can'], ['🌾', 'Sickle'], ['🥔', 'Turnip Seeds'],
      ['🍅', 'Tomato Seeds'], ['🌽', 'Corn Seeds'], ['🍓', 'Strawberry Seeds'], ['🍞', 'Farm Snack'],
    ].map(([icon, label], index) =>
      `<button class="inventory-tool" type="button" data-slot="${index + 1}"><span>${icon}</span><small>${index + 1} · ${label}</small></button>`).join('');
    const content = `<h3>In your bag</h3><div class="inventory-grid">${itemCards}</div><h3>Equip a tool</h3><div class="inventory-tools">${toolCards}</div>`;
    this.openModal('Farm Bag', `Your supplies · ${formatMoney(state.gold)} · press E or Esc to close`, content, 'Close');
    this.modalRoot.querySelectorAll('[data-slot]').forEach(button => button.addEventListener('click', () => {
      selectSlot(Number(button.dataset.slot));
      this.closeModal();
    }));
  }

  openShop(farming, state) {
    const rows = Object.entries(CROPS).map(([crop, details]) => {
      const count = state.inventory[details.seed];
      return `<div class="shop-row"><span>${details.icon} ${details.label} Seeds<small>${details.days} watered day${details.days > 1 ? 's' : ''} to harvest · ${formatMoney(details.price)} each</small></span><b>${count}</b><button class="action-button" data-buy="${crop}" data-price="${details.price}">Buy 3 · ${formatMoney(details.price * 3)}</button></div>`;
    }).join('');
    const feather = state.featherUnlocked
      ? `<div class="shop-row"><span>🪶 Blue Feather<small>A gift for a dear friend</small></span><b>${state.inventory.blueFeather}</b><button class="action-button" data-feather>Buy · 250 G</button></div>` : '';
    const upgradePrice = state.maxWater >= 80 ? null : state.maxWater >= 60 ? 900 : 450;
    const upgrade = `<div class="shop-row"><span>💧 Watering Can Upgrade<small>${state.maxWater >= 80 ? 'Maximum capacity reached' : `Capacity ${state.maxWater} → ${state.maxWater + 20}`}</small></span><b></b><button class="action-button" data-upgrade ${upgradePrice === null ? 'disabled' : ''}>${upgradePrice === null ? 'Max level' : formatMoney(upgradePrice)}</button></div>`;
    this.openModal('Mira’s Seed Stall', `A little color for every season. You have <strong>${formatMoney(state.gold)}</strong>.`, `${rows}${upgrade}${feather}`);
    this.modalRoot.querySelectorAll('[data-buy]').forEach(button => button.addEventListener('click', () => {
      if (farming.buySeed(button.dataset.buy, 3, Number(button.dataset.price))) this.openShop(farming, state);
    }));
    this.modalRoot.querySelector('[data-upgrade]').addEventListener('click', () => {
      if (upgradePrice !== null && farming.upgradeCan(upgradePrice)) this.openShop(farming, state);
    });
    this.modalRoot.querySelector('[data-feather]')?.addEventListener('click', () => {
      if (state.gold < 250) return this.toast('Not enough gold for the Blue Feather.');
      state.gold -= 250;
      state.inventory.blueFeather += 1;
      this.toast('The Blue Feather is tucked safely into your bag.');
      this.openShop(farming, state);
    });
  }

  neighborDialog(neighbor) {
    const state = neighbor.state;
    const gifts = [
      ['turnip', 'Turnip', '🥔'], ['tomato', 'Tomato', '🍅'], ['corn', 'Corn', '🌽'],
      ['strawberry', 'Strawberry', '🍓'], ['flowers', 'Wildflower', '🌼'], ['eggs', 'Egg', '🥚'], ['snacks', 'Farm Snack', '🍞'],
    ];
    const giftRows = gifts.filter(([item]) => state.inventory[item] > 0).map(([item, label, icon]) =>
      `<div class="shop-row"><span>${icon} ${label}<small>Give as a thoughtful gift</small></span><b>${state.inventory[item]}</b><button class="action-button" data-gift="${item}">Give</button></div>`).join('');
    const featherRow = state.inventory.blueFeather > 0
      ? `<div class="shop-row"><span>🪶 Blue Feather<small>A promise of lasting friendship</small></span><b>1</b><button class="action-button" data-gift="blueFeather">Give</button></div>` : '';
    this.openModal('Mira, your neighbor', `${neighbor.seasonalLine()}<br><strong>Friendship · ${Math.floor(state.friendship)} / 5 ♥</strong>`, `${giftRows || '<div class="shop-row"><span>Your bag is empty of gifts. Visit the stall or grow a crop!</span></div>'}${featherRow}`, 'Goodbye');
    this.modalRoot.querySelectorAll('[data-gift]').forEach(button => button.addEventListener('click', () => neighbor.gift(button.dataset.gift)));
  }

  dailySummary(report, state) {
    const shippedCount = Object.values(report.shipped).reduce((sum, count) => sum + count, 0);
    const shippedLines = Object.entries(report.shipped).filter(([, count]) => count > 0)
      .map(([crop, count]) => `${CROPS[crop]?.icon ?? '🌱'} ${count} ${CROPS[crop]?.label ?? crop}`).join('<br>') || 'No crops shipped today';
    const content = `<div class="summary-grid"><div class="summary-cell">Harvest shipped<strong>${shippedCount}</strong></div><div class="summary-cell">Payout<strong>+${formatMoney(report.gold)}</strong></div><div class="summary-cell">New day<strong>Day ${state.seasonDay} · ${SEASONS[state.seasonIndex]}</strong></div><div class="summary-cell">Tomorrow<strong>Fresh water & full stamina</strong></div></div><p>${shippedLines}</p>`;
    this.openModal('A day well lived', 'The valley settles into a quiet night. Your shipping bin has been tallied.', content, 'Rise and shine');
  }
}
