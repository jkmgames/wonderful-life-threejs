import THREE from './three.js';
import { SEASONS } from './state.js';

const mat = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

function box(parent, name, pos, size, material, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...pos);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, name, pos, radiusTop, radiusBottom, height, material, segments = 7) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.name = name;
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeTree(parent, x, z, color, scale = 1) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  cylinder(tree, 'tree trunk', [0, 1.4, 0], .22, .32, 2.8, mat('#73543b'), 12);
  const foliage = [];
  for (let i = 0; i < 3; i++) {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.35 - i * .12, 18, 14), mat(color));
    crown.position.set((i - 1) * .27, 3.2 + i * .72, 0);
    crown.scale.set(1.05, 1.1, 1);
    crown.castShadow = true;
    tree.add(crown);
    foliage.push(crown);
  }
  parent.add(tree);
  return { tree, foliage };
}

function makeBuilding(parent, name, position, width, depth, wallColor, roofColor) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...position);
  box(group, `${name} walls`, [0, 1.8, 0], [width, 3.6, depth], mat(wallColor));
  const roofMaterial = mat(roofColor, .72);
  const roofLength = Math.hypot(depth / 2 + .45, 1.05);
  const roofAngle = Math.atan2(1.05, depth / 2 + .45);
  const roofA = new THREE.Mesh(new THREE.BoxGeometry(width + .9, .2, roofLength), roofMaterial);
  roofA.position.set(0, 4.38, -depth * .25);
  roofA.rotation.x = -roofAngle;
  roofA.castShadow = true;
  group.add(roofA);
  const roofB = roofA.clone();
  roofB.position.z = depth * .24;
  roofB.rotation.x = roofAngle;
  group.add(roofB);
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-width / 2, 3.58);
  gableShape.lineTo(width / 2, 3.58);
  gableShape.lineTo(0, 5.25);
  gableShape.closePath();
  const gableGeometry = new THREE.ShapeGeometry(gableShape, 1);
  const gableMaterial = new THREE.MeshStandardMaterial({ color: wallColor, roughness: .88, side: THREE.DoubleSide });
  for (const z of [-depth / 2 - .012, depth / 2 + .012]) {
    const gable = new THREE.Mesh(gableGeometry, gableMaterial);
    gable.position.z = z;
    gable.castShadow = true;
    group.add(gable);
  }
  box(group, `${name} door`, [0, 1.1, depth / 2 + .035], [.9, 2.1, .12], mat('#714832'));
  box(group, `${name} window left`, [-width * .3, 2.2, depth / 2 + .04], [.65, .65, .11], mat('#a8d7cf', .3, { emissive: '#ffac50', emissiveIntensity: .05 }));
  box(group, `${name} window right`, [width * .3, 2.2, depth / 2 + .04], [.65, .65, .11], mat('#a8d7cf', .3, { emissive: '#ffac50', emissiveIntensity: .05 }));
  group.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
  parent.add(group);
  return group;
}

export class World {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;
    this.scene.background = new THREE.Color('#87ceeb');
    this.targets = [];
    this.trees = [];
    this.plotMeshes = [];
    this.materials = {};
    this.createTerrain();
    this.createStream();
    this.createFarmstead();
    this.createTrees();
    this.applySeason();
  }

  addTarget(name, type, position, radius = 2.3, extra = {}) {
    const target = { name, type, position: new THREE.Vector3(...position), radius, ...extra };
    this.targets.push(target);
    return target;
  }

  createTerrain() {
    const geometry = new THREE.PlaneGeometry(120, 120, 96, 96);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    const colors = [];
    const grass = new THREE.Color('#8bbd70');
    const path = new THREE.Color('#bda17a');
    const bank = new THREE.Color('#b5bd86');
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i);
      let y = 0;
      if (Math.abs(x) > 18 || Math.abs(z) > 18) y = Math.sin(x * .13) * .75 + Math.cos(z * .16) * .65 + Math.sin((x + z) * .09) * .45;
      const streamZ = -25 + Math.sin(x * .055) * 7;
      const streamDistance = Math.abs(z - streamZ);
      if (streamDistance < 2.8) y = Math.min(y, -.32 + streamDistance * .04);
      positions.setY(i, y);
      let color = grass.clone();
      if (Math.abs(x + 2) < 2.2 || Math.abs(z + 4) < 1.4) color.lerp(path, .7);
      if (streamDistance < 4) color.lerp(bank, Math.max(0, 1 - streamDistance / 4));
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    ground.receiveShadow = true;
    ground.name = 'rolling valley';
    this.scene.add(ground);
    this.groundGeometry = geometry;
    this.groundColors = colors;
    this.groundMaterial = ground.material;
  }

  createStream() {
    const streamGeometry = new THREE.BufferGeometry();
    const vertices = [], indices = [];
    const sections = 120;
    for (let i = 0; i <= sections; i++) {
      const x = -60 + i;
      const centerZ = -25 + Math.sin(x * .055) * 7;
      vertices.push(x, -.12, centerZ - 2.6, x, -.12, centerZ + 2.6);
      if (i < sections) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    streamGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    streamGeometry.setIndex(indices);
    streamGeometry.computeVertexNormals();
    const river = new THREE.Mesh(streamGeometry, new THREE.MeshStandardMaterial({ color: '#62b8c2', roughness: .15, metalness: .6, transparent: true, opacity: .82, side: THREE.DoubleSide }));
    river.rotation.x = 0;
    river.name = 'shimmering stream';
    this.scene.add(river);
    this.river = river;
    for (let x = -2; x <= 2; x += .8) {
      box(this.scene, 'bridge plank', [x, .08, -25], [.72, .12, 6.1], mat(x % 1.6 ? '#9a7049' : '#a87d54'));
    }
    for (const side of [-1, 1]) {
      box(this.scene, 'bridge rail post', [-2.4, .55, -25 + side * 2.45], [.16, 1, .16], mat('#745237'));
      box(this.scene, 'bridge rail post', [2.4, .55, -25 + side * 2.45], [.16, 1, .16], mat('#745237'));
      box(this.scene, 'bridge rail', [0, .87, -25 + side * 2.45], [5, .15, .16], mat('#805d3e'));
    }
  }

  createFarmstead() {
    const wood = mat('#8b6445'), fenceTop = mat('#d1bd8d');
    const farmhouse = makeBuilding(this.scene, 'Farmhouse', [-7, 0, -6], 9, 7, '#e9d4a9', '#a8483c');
    box(this.scene, 'porch', [-7, .17, -1.7], [10, .25, 2], wood);
    box(this.scene, 'snack table', [-10, .62, -2.35], [1.25, .16, .8], mat('#9e744f'));
    for (const x of [-10.45, -9.55]) for (const z of [-2.65, -2.05]) box(this.scene, 'snack table leg', [x, .35, z], [.09, .55, .09], wood);
    box(this.scene, 'porch shipping bin', [-3.6, .58, -1.5], [1.4, 1, 1.1], mat('#765039'));
    box(this.scene, 'shipping bin lid', [-3.6, 1.12, -1.5], [1.5, .15, 1.2], mat('#9c7048'));
    this.addTarget('Shipping Bin', 'shipping', [-3.6, .5, -1.5], 2.4);
    this.addTarget('Bed', 'bed', [-7, .5, -6], 3.2);
    this.addTarget('Snack Table', 'snack-table', [-10, .6, -2], 2);
    makeBuilding(this.scene, 'Barn', [11, 0, -8], 9, 8, '#b95c4a', '#70473c');
    makeBuilding(this.scene, 'Chicken Coop', [12, 0, 5], 7, 6, '#e1c88e', '#855543');
    const stall = new THREE.Group();
    stall.position.set(8, 0, -20);
    box(stall, 'stall counter', [0, .9, 0], [4, 1.5, 1.2], mat('#b57c4d'));
    box(stall, 'stall awning', [0, 2.2, 0], [5.4, .35, 2], mat('#d7ba78'));
    for (const x of [-1.6, 1.6]) cylinder(stall, 'stall support', [x, 1.3, -.35], .09, .09, 2.6, wood);
    this.scene.add(stall);
    this.addTarget('Seed Stall', 'stall', [8, 0, -19], 3);
    this.addTarget('Stream Trough', 'trough', [1, .2, -21.2], 3);
    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.2, .5, .8), mat('#8b6848'));
    trough.position.set(1, .27, -21.2); trough.castShadow = true; this.scene.add(trough);
    const waterSurface = new THREE.Mesh(new THREE.BoxGeometry(1.8, .025, .48), new THREE.MeshStandardMaterial({ color: '#66bdd0', metalness: .4, roughness: .2 }));
    waterSurface.position.set(1, .53, -21.2); this.scene.add(waterSurface);
    const pasture = { minX: 4, maxX: 21, minZ: -3, maxZ: 13 };
    this.pasture = pasture;
    const fence = (x1, z1, x2, z2, count) => {
      for (let i = 0; i <= count; i++) {
        const t = i / count, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
        box(this.scene, 'pasture fence post', [x, .65, z], [.2, 1.3, .2], wood);
      }
      const length = Math.hypot(x2 - x1, z2 - z1);
      const rail = box(this.scene, 'pasture fence rail', [(x1 + x2) / 2, .95, (z1 + z2) / 2], [length, .13, .13], fenceTop, false);
      rail.rotation.y = Math.atan2(z2 - z1, x2 - x1);
      const lower = rail.clone();
      lower.position.y = .48;
      this.scene.add(lower);
    };
    fence(4, -3, 21, -3, 8); fence(21, -3, 21, 13, 7); fence(21, 13, 4, 13, 8); fence(4, 13, 4, -3, 7);
    const soil = mat('#6f965b', .96);
    this.state.plots.forEach((plot, i) => {
      const group = new THREE.Group();
      group.position.set(plot.x, .04, plot.z);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, .16, 1.35), soil.clone());
      mesh.name = `crop plot ${i + 1}`;
      mesh.receiveShadow = true;
      mesh.position.y = .02;
      group.add(mesh);
      const border = new THREE.Mesh(new THREE.BoxGeometry(1.9, .05, 1.5), mat('#98744f'));
      border.position.y = -.05;
      group.add(border);
      this.scene.add(group);
      this.plotMeshes.push({ plot, group, soil: mesh, cropGroup: null });
      this.addTarget(`Plot ${i + 1}`, 'plot', [plot.x, .2, plot.z], 1.6, { plot, mesh: group });
    });
    const cropFence = mat('#c4b087');
    for (const z of [4, 18]) {
      for (let x = -15; x <= 11; x += 2.6) {
        box(this.scene, 'crop fence post', [x, .5, z], [.16, 1, .16], wood);
        if (x < 9) box(this.scene, 'crop fence rail', [x + 1.3, .7, z], [2.6, .11, .11], cropFence, false);
      }
      box(this.scene, 'crop fence rail', [-2, .36, z], [26, .11, .11], cropFence, false);
    }
    for (const x of [-15, 11]) {
      for (let z = 4; z <= 18; z += 2.8) {
        box(this.scene, 'crop fence post', [x, .5, z], [.16, 1, .16], wood);
        if (z < 16) box(this.scene, 'crop fence rail', [x, .7, z + 1.4], [.11, .11, 2.8], cropFence, false);
      }
      box(this.scene, 'crop fence rail', [x, .36, 11], [.11, .11, 14], cropFence, false);
    }
    const flowerMat = new THREE.MeshStandardMaterial({ color: '#fff4cc', emissive: '#44341d', emissiveIntensity: .12 });
    for (const [x, z] of [[-25, -5], [29, 12], [-30, 18], [24, -14], [-19, 30], [35, 29]]) {
      const flower = new THREE.Group();
      flower.position.set(x, .1, z);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.025, .035, .38, 5), mat('#4c8750'));
      stem.position.y = .19; flower.add(stem);
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(.16, 7, 5), flowerMat);
      bloom.position.y = .42; flower.add(bloom);
      this.scene.add(flower);
      this.addTarget('Wildflower', 'flower', [x, .3, z], 1.7, { mesh: flower });
    }
    // Narrow paths connect the house, field, bridge and animal yard.
    const pathMaterial = mat('#b99c72');
    for (const [x, z, w, d, rotation] of [[-1, -8, 2, 20, 0], [2, -17, 15, 1.8, 0], [0, 2, 15, 2, 0]]) {
      const pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMaterial);
      pathMesh.rotation.x = -Math.PI / 2;
      pathMesh.rotation.z = rotation;
      pathMesh.position.set(x, .025, z);
      this.scene.add(pathMesh);
    }
    this.materials.fence = fenceTop;
    this.materials.wood = wood;
    this.farmhouse = farmhouse;
  }

  createTrees() {
    const locations = [
      [-50,-44],[-38,-50],[-25,-49],[-12,-50],[3,-50],[18,-49],[31,-50],[47,-45],
      [-52,-25],[-49,-10],[-52,8],[-47,27],[-50,43],[-35,48],[-18,50],[2,50],[22,49],[40,48],[51,28],[49,10],[52,-8],[43,-24],
      [-37,-33],[-31,33],[33,35],[39,-36],[-25,-38],[27,-40],
    ];
    locations.forEach(([x, z], i) => this.trees.push(makeTree(this.scene, x, z, i % 2 ? '#4e9a5d' : '#66a864', .85 + (i % 3) * .12)));
    this.fireflies = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const light = new THREE.Mesh(new THREE.SphereGeometry(.055, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff3a2' }));
      light.position.set(-25 + Math.random() * 50, 1.2 + Math.random() * 2.8, -8 + Math.random() * 30);
      this.fireflies.add(light);
    }
    this.scene.add(this.fireflies);
    this.snow = new THREE.Group();
    const flakeGeometry = new THREE.IcosahedronGeometry(.045, 0);
    const flakeMaterial = new THREE.MeshBasicMaterial({ color: '#f5fbff', transparent: true, opacity: .8 });
    for (let i = 0; i < 110; i++) {
      const flake = new THREE.Mesh(flakeGeometry, flakeMaterial);
      flake.position.set(-45 + Math.random() * 90, Math.random() * 18, -45 + Math.random() * 90);
      flake.userData.drift = Math.random() * Math.PI * 2;
      this.snow.add(flake);
    }
    this.scene.add(this.snow);
  }

  applySeason() {
    const season = SEASONS[this.state.seasonIndex];
    const colors = { Spring: '#83b96c', Summer: '#68a95e', Autumn: '#a6a659', Winter: '#b7c8c0' };
    const ground = new THREE.Color(colors[season]);
    const colorsArray = this.groundGeometry.attributes.color;
    for (let i = 0; i < colorsArray.count; i++) {
      const original = new THREE.Color(this.groundColors[i * 3], this.groundColors[i * 3 + 1], this.groundColors[i * 3 + 2]);
      const base = original.clone().lerp(new THREE.Color('#8bbd70'), .6);
      base.lerp(ground, .72);
      colorsArray.setXYZ(i, base.r, base.g, base.b);
    }
    colorsArray.needsUpdate = true;
    const foliage = { Spring: '#5d9e58', Summer: '#3e824a', Autumn: '#bf8743', Winter: '#dce6df' }[season];
    this.trees.forEach(({ foliage: crowns }) => crowns.forEach(crown => crown.material.color.set(foliage)));
    this.fireflies.visible = season === 'Winter' && this.state.time >= 19.5;
    this.snow.visible = this.state.weather === 'snow';
    this.groundGeometry.computeVertexNormals();
  }

  resetForage() {
    for (const target of this.targets) {
      if (target.type === 'flower') {
        target.mesh.visible = true;
        target.radius = 1.7;
      }
    }
  }

  updateLighting(sun, hemi, state, elapsed) {
    const t = state.time % 24;
    let daylight = THREE.MathUtils.smoothstep(t, 5.2, 8) * (1 - THREE.MathUtils.smoothstep(t, 18, 21));
    daylight = Math.max(.18, daylight);
    sun.intensity = .2 + daylight * 1.5;
    hemi.intensity = .5 + daylight * .85;
    const day = new THREE.Color('#87ceeb');
    const dusk = new THREE.Color('#d98060');
    const night = new THREE.Color('#101c31');
    let sky = night.clone().lerp(day, daylight);
    if (t > 16.5 && t < 20.5) sky.lerp(dusk, Math.sin((t - 16.5) / 4 * Math.PI) * .65);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
    this.scene.fog.density = .0045;
    sun.color.set(t >= 17 && t < 20 ? '#ff9a55' : t > 20 || t < 5 ? '#7892c1' : '#fff3d4');
    const solarPhase = (t - 6) / 12 * Math.PI;
    sun.position.set(Math.cos(solarPhase) * 32, Math.max(8, Math.sin(solarPhase) * 36), 14);
    this.river.material.opacity = .76 + Math.sin(elapsed * 2.2) * .05;
    this.fireflies.children.forEach((fly, i) => {
      fly.material.opacity = .5 + Math.sin(elapsed * 3 + i) * .5;
      fly.position.y += Math.sin(elapsed * 1.7 + i) * .0008;
    });
    if (state.weather === 'snow') {
      for (const flake of this.snow.children) {
        flake.position.y -= .018;
        flake.position.x += Math.sin(elapsed + flake.userData.drift) * .002;
        if (flake.position.y < 0) {
          flake.position.y = 14 + Math.random() * 5;
          flake.position.x = -45 + Math.random() * 90;
          flake.position.z = -45 + Math.random() * 90;
        }
      }
    }
    const winter = state.seasonIndex === 3;
    this.trees.forEach(({ tree }) => { tree.children[0].visible = true; });
    if (winter) this.scene.fog.density = .006;
  }
}
