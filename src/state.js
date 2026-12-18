const SAVE_KEY = 'wonderful-life-3js-save-v1';
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const CROPS = {
  turnip: { label: 'Turnip', seed: 'turnipSeeds', days: 2, price: 60, regrows: false, icon: '🥔' },
  tomato: { label: 'Tomato', seed: 'tomatoSeeds', days: 3, price: 110, regrows: true, icon: '🍅' },
  corn: { label: 'Corn', seed: 'cornSeeds', days: 4, price: 150, regrows: false, icon: '🌽' },
  strawberry: { label: 'Strawberry', seed: 'strawberrySeeds', days: 3, price: 130, regrows: false, icon: '🍓' },
};

function freshPlot(id) {
  const col = id % 6;
  const row = Math.floor(id / 6);
  return { id, x: -12.5 + col * 4.2, z: 6 + row * 2.2, state: 'untilled', crop: null, stage: 0, daysGrown: 0, watered: false };
}

export function createInitialState() {
  return {
    day: 1, seasonIndex: 0, seasonDay: 1, time: 6, weather: 'clear', gold: 500, stamina: 100, maxStamina: 100,
    water: 40, maxWater: 40, selectedSlot: 1, inventory: {
      turnipSeeds: 8, tomatoSeeds: 4, cornSeeds: 3, strawberrySeeds: 3,
      turnip: 0, tomato: 0, corn: 0, strawberry: 0, snacks: 5, blueFeather: 0, flowers: 0, eggs: 0,
    },
    plots: Array.from({ length: 36 }, (_, i) => freshPlot(i)),
    animals: {
      Bessie: { affection: 0, milkedDay: 0 }, Marble: { affection: 0, milkedDay: 0 },
      Clucky: { affection: 0, eggDay: 0 }, Pepper: { affection: 0, eggDay: 0 },
    },
    friendship: 0, featherUnlocked: false, shippedToday: {}, audio: { music: true, sfx: true, musicVolume: 0.2, sfxVolume: 0.6 },
  };
}

export function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!saved || !Array.isArray(saved.plots) || saved.plots.length !== 36) return createInitialState();
    const initial = createInitialState();
    return {
      ...initial, ...saved, inventory: { ...initial.inventory, ...saved.inventory },
      audio: { ...initial.audio, ...saved.audio }, animals: { ...initial.animals, ...saved.animals },
      plots: saved.plots.map((plot, i) => ({ ...freshPlot(i), ...plot })),
    };
  } catch (error) {
    console.warn('Could not load farm save; starting a new farm.', error);
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Could not save farm progress.', error);
  }
}

export function clockLabel(time) {
  const hour24 = Math.floor(time) % 24;
  const minutes = Math.floor((time % 1) * 60 / 10) * 10;
  const hour = hour24 % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`;
}

export function advanceDay(state) {
  const report = { shipped: { ...state.shippedToday }, gold: 0, day: state.day + 1 };
  for (const [crop, count] of Object.entries(state.shippedToday)) {
    const income = (CROPS[crop]?.price ?? 0) * count;
    state.gold += income;
    report.gold += income;
  }
  state.shippedToday = {};
  state.day += 1;
  state.seasonDay += 1;
  if (state.seasonDay > 10) {
    state.seasonDay = 1;
    state.seasonIndex = (state.seasonIndex + 1) % SEASONS.length;
  }
  state.time = 6;
  state.weather = state.seasonIndex === 3 && state.day % 2 === 0 ? 'snow' : 'clear';
  state.stamina = state.maxStamina;
  state.water = state.maxWater;
  for (const plot of state.plots) {
    if (!plot.crop) {
      if (plot.state === 'watered') plot.state = 'tilled';
      plot.watered = false;
      continue;
    }
    if (plot.watered) {
      plot.daysGrown += 1;
      const crop = CROPS[plot.crop];
      plot.stage = Math.min(2, Math.floor(plot.daysGrown * 2 / crop.days));
    }
    plot.watered = false;
    if (plot.state === 'watered') plot.state = 'tilled';
  }
  return report;
}

export function formatMoney(value) {
  return `${Math.floor(value).toLocaleString()} G`;
}
