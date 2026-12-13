import * as THREE from './vendor/three/three.module.min.js';

const INK = '#142a32';
const BONE = '#f3e8cc';
const TRACK = '#607679';
const STATIONS = [
  { id: 'work', x: -5.95, number: '01', name: 'WORK', color: '#84dab1' },
  { id: 'lab', x: 0, number: '02', name: 'LAB', color: '#f4be72' },
  { id: 'outside-work', x: 5.95, number: '03', name: 'OUTSIDE WORK', color: '#f28a79' },
];
const cameraOffset = new THREE.Vector3(10.8, 13.5, 18.5);
const origin = new THREE.Vector3(0, 0.1, 0.0);
const deg = THREE.MathUtils.degToRad;
const turnTime = 590;

function makeArchitecture(world, renderer) {
  const geometry = {
    box: new THREE.BoxGeometry(),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
    cone: new THREE.CylinderGeometry(0.62, 0.36, 1, 6),
    plane: new THREE.PlaneGeometry(),
  };
  const materials = new Map();
  const batches = new Map();
  const textures = [];
  const gizmos = new THREE.Group();
  const hitTargets = [];
  const lines = [];
  const matrix = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const e = new THREE.Euler();
  world.add(gizmos);

  function material(color, kind = 'lit') {
    const id = kind + color;
    if (!materials.has(id)) {
      materials.set(id, kind === 'unlit'
        ? new THREE.MeshBasicMaterial({ color })
        : new THREE.MeshLambertMaterial({ color }));
    }
    return materials.get(id);
  }

  function place(shape, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, kind = 'lit') {
    const key = shape + kind + color;
    if (!batches.has(key)) batches.set(key, { geometry: geometry[shape], material: material(color, kind), matrices: [] });
    e.set(rx, ry, rz);
    q.setFromEuler(e);
    batches.get(key).matrices.push(matrix.compose(p.set(x, y, z), q, s.set(sx, sy, sz)).clone());
  }

  function box(x, y, z, sx, sy, sz, c, ry = 0, kind = 'lit') {
    place('box', x, y, z, sx, sy, sz, c, 0, ry, 0, kind);
  }

  function floorLine(x1, z1, x2, z2, width, height, color, kind) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    box((x1 + x2) / 2, height, (z1 + z2) / 2, Math.hypot(dx, dz), 0.018, width, color, -Math.atan2(dz, dx), kind);
  }

  function texture(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not draw station sign');
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    textures.push(tex);
    return tex;
  }

  function sign(x, y, z, w, h, paint, { ratio = 2, rotateX = 0 } = {}) {
    const height = Math.min(224, Math.round(512 / ratio));
    const width = Math.round(height * ratio);
    const mat = new THREE.MeshBasicMaterial({ map: texture(width, height, paint) });
    const mesh = new THREE.Mesh(geometry.plane, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 1);
    mesh.rotation.x = rotateX;
    gizmos.add(mesh);
    return mesh;
  }

  // Small contact occlusion grounds the objects without turning on dynamic shadows.
  const occlusion = new THREE.MeshBasicMaterial({
    map: texture(64, 64, (ctx, w) => {
      const gradient = ctx.createRadialGradient(w / 2, w / 2, w * .09, w / 2, w / 2, w * .5);
      gradient.addColorStop(0, 'rgba(15,36,34,.57)');
      gradient.addColorStop(.65, 'rgba(15,36,34,.18)');
      gradient.addColorStop(1, 'rgba(15,36,34,0)');
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, w);
    }),
    transparent: true,
    depthWrite: false,
  });
  function contact(x, z, w, d, y = .187) {
    const mesh = new THREE.Mesh(geometry.plane, occlusion);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, d, 1);
    mesh.rotateX(-Math.PI / 2);
    gizmos.add(mesh);
  }

  const text = (ctx, value, x, y, size, color, style = '700', face = 'system-ui, sans-serif') => {
    ctx.fillStyle = color;
    ctx.font = style + ' ' + size + 'px ' + face;
    ctx.fillText(value, x, y);
  };

  // Surface and masonry. A few fine marks are modeled instead of using image textures.
  box(0, -0.62, 0, 19.65, 0.32, 10.5, '#263d44');
  box(0, -0.39, 0, 19.9, 0.18, 10.65, '#527071');
  box(0, -0.21, 0.2, 19.9, 0.21, 10.25, '#d3c7ad');
  box(0, -0.087, 1.55, 19.84, 0.14, 7.44, '#e0d6bc');
  box(0, -.038, -2.174, 19.9, .15, .27, '#45595b');
  box(0, -.053, -2.35, 19.75, .075, .069, '#e6bf72');
  box(0, -.099, -4.906, 19.72, .16, .45, '#43565a');
  box(0, -.018, 5.18, 19.82, .048, .12, '#9b967f');
  for (let i = -9; i <= 9; i += 1) {
    box(i, -.014, 1.54, .012, .018, 7.24, '#bab19a');
  }
  for (let z = -1.65; z < 5.13; z += .82) {
    box(0, -.014, z, 19.78, .018, .012, '#bab19a');
  }
  for (let x = -9.65; x < 9.7; x += .31) {
    box(x, .016, -2.088, .106, .014, .052, '#c99952');
  }
  for (let i = -9.3; i < 9.6; i += 1.17) {
    box(i, -.42, 5.351, .85, .042, .028, '#98a197');
  }
  box(0, -0.16, -3.66, 19.72, 0.1, 2.56, '#536261');
  for (let x = -9.58; x < 9.63; x += 0.38) {
    box(x, -0.058, -3.73, .15, .125, 1.76, '#2f4649');
  }
  for (const z of [-4.37, -3.10]) {
    box(0, .007, z, 19.75, .09, .081, TRACK);
    box(0, .053, z, 19.75, .014, .073, '#a1aba0');
  }

  // Civil-engineering grid under the cutaway; subtle and deliberately out of the way.
  const grid = new THREE.GridHelper(140, 112, '#213a43', '#192f39');
  grid.position.set(0, -.81, 0);
  world.add(grid);

  // Future-shaped but anonymous two-car train. Uses no branded livery or external art.
  function trainCar(x, length, face) {
    const z = -3.73;
    const l = length;
    box(x, 0.38, z, l, .34, 1.78, '#22383d');
    box(x, 1.04, z, l, 1.31, 1.83, '#c4c9bd');
    box(x, 1.16, z, l - .037, .62, 1.861, '#284247');
    box(x, .737, z, l + .012, .11, 1.858, '#678880');
    box(x, 1.731, z, l - .18, .10, 1.72, '#dce0ca');
    box(x, 1.819, z, l - .46, .113, 1.47, '#cbd7c6');
    box(x - l * .19, 1.903, z, l * .24, .082, .83, '#899a91');
    box(x + l * .24, 1.903, z, l * .12, .082, .73, '#899a91');
    for (const side of [-1, 1]) {
      const at = z + side * .934;
      const outward = side * .015;
      const count = 8;
      for (let i = 0; i < count; i += 1) {
        const cx = x - l / 2 + (i + 0.74) * l / (count + .5);
        if (i === 2 || i === 5) {
          box(cx, .975, at, .64, 1.048, .032, '#819a92');
          for (const dx of [-.153, .153]) {
            box(cx + dx, 1.206, at + outward, .208, .419, .024, '#324f55');
          }
          box(cx, .923, at + outward, .028, .946, .024, '#536668');
        } else {
          box(cx, 1.255, at + outward, .428, .358, .018, '#547d80');
          box(cx, 1.29, at + outward * 1.2, .37, .208, .015, '#a0b6a4');
          box(cx, 1.38, at + outward * 1.35, .38, .024, .014, '#d4c99f');
        }
      }
    }
    for (const dx of [-l * .29, l * .29]) {
      for (const dz of [-.61, .61]) {
        place('cylinder', x + dx, .225, z + dz, .362, .29, .362, '#203137', Math.PI / 2);
      }
    }
    if (face) {
      const pos = x + l / 2;
      box(pos, 1.018, z, .182, 1.232, 1.69, '#bbcbbf');
      box(pos + .095, 1.202, z, .055, .562, 1.36, '#39595d');
      box(pos + .123, 1.11, z, .025, .22, 1.30, '#2b4548');
      for (const dz of [-.583, .583]) box(pos + .12, .683, z + dz, .035, .121, .25, '#fff0af', 0, 'unlit');
    }
  }
  trainCar(-4.22, 7.2, false);
  trainCar(3.26, 7.4, true);
  box(-.55, .59, -3.73, .45, .61, 1.18, '#345059');

  // Separate sign on the left edge reads like the bold station sign from a model railway.
  for (const x of [-8.98, -5.51]) {
    box(x, .836, -1.77, .12, 1.63, .14, '#294249');
    box(x, .03, -1.77, .25, .12, .25, '#737c71');
  }
  box(-7.25, 1.711, -1.77, 3.78, .64, .20, '#254247');
  sign(-7.25, 1.71, -1.659, 3.68, .59, (ctx, w, h) => {
    ctx.fillStyle = '#233d45'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#84dab1'; ctx.fillRect(0, 0, 8, h);
    text(ctx, 'LONG STATION', 25, h * .68, h * .55, '#f7ebd2');
  }, { ratio: 6.2 });

  for (const st of STATIONS) {
    const { id, x, number, name, color } = st;
    const z = 0.98;
    const wallZ = 0.38;
    box(x, .075, 1.56, 5.28, .16, 3.07, '#b3aa91');
    box(x, .157, 1.59, 5.19, .046, 2.99, BONE);
    box(x, .165, 2.96, 5.07, .065, .19, '#c6baa0');
    box(x, .177, 2.93, 5.01, .026, .075, color, 0, 'unlit');
    box(x, 1.343, wallZ, 4.99, 2.38, .17, BONE);
    box(x, .27, wallZ + .092, 4.98, .186, .026, '#b8ad91');

    for (const edge of [-1, 1]) {
      const cx = x + edge * 2.46;
      box(cx, 1.38, z + .03, .16, 2.48, .17, '#6f8a82');
      box(cx, .273, z + .03, .245, .20, .269, '#849183');
      box(cx, 2.58, z + .03, .195, .094, .202, '#455e60');
    }
    box(x, 2.501, wallZ - .01, 5.04, .20, .29, '#c7c5a6');
    box(x, 2.59, z - .2, 5.32, .175, .82, '#f1e9cb');
    box(x, 2.515, z + .227, 5.11, .136, .066, '#9b9a82');
    box(x, 2.439, z + .222, 4.42, .048, .067, '#fff0b1', 0, 'unlit');

    // Signs are forward of the canopy so they remain readable at the overhead angle.
    box(x, 2.707, z + .243, 4.91, .465, .145, '#263f43');
    sign(x, 2.708, z + .319, 4.85, .423, (ctx, w, h) => {
      ctx.fillStyle = '#284047'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = color; ctx.fillRect(0, 0, 69, h);
      text(ctx, number, 14, h * .730, h * .62, '#193038');
      text(ctx, name, 88, h * .702, h * .51, '#f5e9d0');
      ctx.fillStyle = color;
      ctx.fillRect(w - 32, h * .26, 6, h * .48);
      ctx.fillRect(w - 20, h * .26, 6, h * .48);
    }, { ratio: 10.5 });

    // Separate physical way row ties the ga's three walls together.
    floorLine(x, 3.02, x, 4.35, .113, .014, color, 'unlit');
    for (let n = 0; n < 3; n++) floorLine(x - .38 + n * .18, 3.534, x - .31 + n * .18, 3.684, .036, .014, '#8d9584');
    box(x, .045, 4.49, 1.04, .062, .44, '#324c51');
    sign(x, .079, 4.49, .98, .407, (ctx, w, h) => {
      ctx.fillStyle = '#29454c'; ctx.fillRect(0, 0, w, h);
      text(ctx, number + '  →', w * .175, h * .72, h * .67, color);
    }, { ratio: 2.35, rotateX: -Math.PI / 2 });

    // A wide, raised band is the selected/hover state; it does not rely on hue.
    const active = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .5, depthWrite: false });
    const highlight = new THREE.Mesh(geometry.box, active);
    highlight.position.set(x, .17, 3.1);
    highlight.scale.set(5.03, .027, .059);
    gizmos.add(highlight);
    lines.push({ id, color, highlight });
    const target = new THREE.Mesh(geometry.box);
    target.position.set(x, 1.52, 1.52);
    target.scale.set(5.36, 3.1, 3.0);
    target.userData.station = id;
    target.updateMatrixWorld();
    hitTargets.push(target);

    if (id === 'work') {
      // Platform board with message rows, job tags, and a customs-counter-like plinth.
      box(x - .12, 1.592, .53, 4.12, 1.05, .13, '#344e51');
      sign(x - .12, 1.593, .599, 4.02, .966, (ctx, w, h) => {
        ctx.fillStyle = '#17343c'; ctx.fillRect(0, 0, w, h);
        text(ctx, 'IWORKFORNSW', 26, 43, 33, '#bfe3cb');
        ctx.fillStyle = '#526e69'; ctx.fillRect(25, 56, w - 49, 2);
        text(ctx, '01  /  PLATFORM', 26, 90, 21, '#bcd0ba', '600', 'monospace');
        text(ctx, 'PUBLIC SERVICES', 255, 90, 21, '#e6e3be', '600', 'monospace');
        for (let i = 0; i < 7; i += 1) {
          ctx.fillStyle = i % 3 ? '#658777' : '#93d3a8'; ctx.fillRect(28 + 65 * i, 107, 52, 6);
        }
      }, { ratio: 4.1 });
      contact(x - 1.23, 1.77, 2.8, 1.51);
      box(x - 1.23, .471, 1.73, 1.82, .62, .67, '#657f78');
      box(x - 1.23, .805, 1.73, 1.91, .099, .73, '#3d5c60');
      box(x - 1.22, .536, 2.072, 1.51, .08, .018, '#809992');
      box(x - 1.24, .985, 1.69, .855, .280, .071, '#253f43');
      box(x - 1.24, 1.020, 1.727, .716, .169, .018, '#9ad7b5');
      box(x - 1.24, .851, 1.69, .151, .098, .24, '#3c5758');
      contact(x + 1.19, 1.87, 2.6, 1.48);
      box(x + 1.19, .431, 1.83, 1.56, .48, .70, '#adb7a0');
      box(x + 1.19, .708, 1.83, 1.65, .099, .75, '#547575');
      for (let i = 0; i < 3; i += 1) box(x + .83 + i * .3, .786 + i * .007, 1.89, .19, .056, .28, ['#e2c58f', '#b9d2b6', '#ccd0a8'][i], (i - 1) * .1);
    } else if (id === 'lab') {
      box(x, 1.759, .532, 4.19, .76, .105, '#b4b29c');
      sign(x, 1.76, .589, 4.13, .693, (ctx, w, h) => {
        ctx.fillStyle = '#ebdfc1'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#7a8f79'; ctx.lineWidth = 2;
        for (let j = 1; j < 10; j += 1) {
          ctx.beginPath(); ctx.moveTo(j * w / 10, 7); ctx.lineTo(j * w / 10, h - 7); ctx.stroke();
        }
        ctx.lineWidth = 5; ctx.strokeStyle = '#5f997d';
        ctx.beginPath(); ctx.moveTo(90, h * .72); ctx.lineTo(188, h * .72); ctx.lineTo(250, h * .34); ctx.lineTo(w - 70, h * .34); ctx.stroke();
        ctx.strokeStyle = '#ba7f56';
        ctx.beginPath(); ctx.moveTo(w - 95, h * .77); ctx.lineTo(275, h * .77); ctx.lineTo(197, h * .34); ctx.lineTo(w / 8, h * .34); ctx.stroke();
        for (const [nx, ny] of [[70,.34], [120,.72], [210,.59], [270,.34], [400,.34], [396,.77]]) {
          ctx.fillStyle = '#fff2d5';
          ctx.beginPath(); ctx.arc(nx, ny * h, 6, 0, 2 * Math.PI); ctx.fill();
        }
      }, { ratio: 5.15 });
      // Radio and miniature cyan line plan are tactile focal points at camera stop 02.
      contact(x - 1.3, 1.76, 2.76, 1.68);
      box(x - 1.3, .536, 1.72, 1.8, .724, .86, '#6a8174');
      box(x - 1.3, .919, 1.72, 1.9, .107, .94, '#3b5958');
      box(x - 1.31, 1.113, 1.72, 1.32, .336, .518, '#be8150');
      box(x - 1.31, 1.111, 1.988, 1.21, .278, .023, '#ddbf86');
      box(x - 1.58, 1.108, 2.004, .511, .156, .026, '#334746');
      for (let i = 0; i < 5; i += 1) box(x - 1.58, 1.047 + i * .025, 2.02, .47, .008, .008, '#c1b587');
      for (const offset of [.22, .435]) place('cylinder', x - 1.31 + offset, 1.114, 2.007, .136, .063, .136, '#384b48', Math.PI / 2);
      box(x - 1.67, 1.33, 1.62, .034, .56, .034, '#5b756d');
      contact(x + 1.14, 1.71, 2.9, 1.66);
      box(x + 1.14, .447, 1.67, 1.94, .542, .83, '#849582');
      box(x + 1.14, .758, 1.67, 2.10, .15, .94, '#4c6f69');
      box(x + 1.14, .840, 1.67, 1.89, .027, .773, '#c3cfad');
      floorLine(x + .35, 1.46, x + 1.8, 1.46, .036, .869, '#4f7e67');
      floorLine(x + .74, 1.94, x + 1.84, 1.94, .031, .869, '#ce8e65');
      for (let i = 0; i < 4; i += 1) box(x + .4 + i * .415, .923, 1.55 + (i % 2) * .31, .14, .133, .165, ['#735d53', '#a5a87b', '#609282', '#d4ab71'][i]);
    } else {
      // Three fictional graphic views, intentionally not personal photographs.
      for (let i = 0; i < 3; i += 1) {
        const fx = x + (i - 1) * 1.35;
        box(fx, 1.422, .54, 1.20, .95, .125, '#8c8170');
        sign(fx, 1.425, .605, 1.085, .824, (ctx, w, h) => {
          const ca = ['#cbe1bf', '#f3ce8d', '#e7bcaa'][i];
          const cb = ['#598b7d', '#927e75', '#53746a'][i];
          ctx.fillStyle = '#f0e5c4'; ctx.fillRect(0, 0, w, h);
          const margin = 18;
          const W = w - margin * 2;
          const H = h - margin * 3;
          ctx.save();
          ctx.beginPath(); ctx.rect(margin, margin, W, H); ctx.clip();
          ctx.fillStyle = cb; ctx.fillRect(margin, margin, W, H);
          ctx.fillStyle = ca;
          ctx.beginPath(); ctx.arc(w * .59, h * .4, h * .19, 0, 2 * Math.PI); ctx.fill();
          ctx.fillStyle = ['#374e52', '#5d5458', '#4b6368'][i];
          for (let j = 0; j < 8; j += 1) {
            const tall = ((j * 29 + (i + 4) * 17) % 61) + 28;
            ctx.fillRect(margin + j * (W / 8), h - margin * 2 - tall, W / 8 - 4, tall);
          }
          ctx.fillStyle = cb;
          ctx.beginPath(); ctx.moveTo(margin, h * .78); ctx.lineTo(w * .5, h * .65); ctx.lineTo(w - margin, h * .75); ctx.lineTo(w - margin, h - margin * 2); ctx.lineTo(margin, h - margin * 2); ctx.fill();
          ctx.restore();
        }, { ratio: 1.32 });
      }
      contact(x - .86, 2.05, 3.5, 1.24);
      contact(x + 1.7, 1.87, .93, .94);
      box(x - .86, .504, 1.96, 2.49, .119, .478, '#54716e');
      box(x - .86, .593, 1.96, 2.49, .077, .478, '#a69070');
      for (const dx of [-.95, .95]) box(x - .86 + dx, .355, 1.96, .137, .38, .281, '#607c71');
      box(x + 1.7, .367, 1.84, .42, .444, .432, '#b08c68');
      place('cone', x + 1.7, .636, 1.84, .41, .34, .35, '#6f9372', 0, .24);
      place('cone', x + 1.745, .841, 1.83, .36, .456, .39, '#7ca981', 0, 0, -.24);
      place('cone', x + 1.583, .796, 1.96, .288, .407, .27, '#567e68', 0, 0, .28);
    }
  }

  // Shared miniature track line visible at the exterior edge of the site.
  for (let i = 0; i < STATIONS.length - 1; i += 1) {
    const a = STATIONS[i];
    const b = STATIONS[i + 1];
    for (let x = a.x + .63; x < b.x - .48; x += .43) {
      floorLine(x, 4.49, x + .249, 4.49, .065, .014, '#687e76');
    }
  }
  for (const x of [-8.925, 8.925]) {
    box(x, .092, 4.488, 1.324, .21, .57, '#81978b');
    box(x, .221, 4.488, 1.26, .091, .51, '#c2c1a3');
    for (const dx of [-.38, .1, .4]) {
      place('cone', x + dx, .383, 4.489, .23, .27, .245, '#7b9b79', 0, .28);
    }
  }
  for (const { geometry: geo, material: mat, matrices } of batches.values()) {
    const batch = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((tr, i) => batch.setMatrixAt(i, tr));
    batch.instanceMatrix.needsUpdate = true;
    world.add(batch);
  }
  batches.clear();

  return {
    hitTargets,
    style(selected, hovered) {
      for (const { id, highlight } of lines) {
        const prominent = id === selected || id === hovered;
        highlight.material.opacity = prominent ? 1 : .33;
        highlight.position.y = prominent ? .193 : .169;
        highlight.scale.y = prominent ? .057 : .027;
      }
    },
    dispose() {
      for (const { material: disposable } of hitTargets) disposable.dispose();
      for (const tex of textures) tex.dispose();
      const usedMaterials = new Set();
      const usedGeometry = new Set(Object.values(geometry));
      world.traverse(obj => {
        if (obj.geometry) usedGeometry.add(obj.geometry);
        if (obj.material) usedMaterials.add(obj.material);
        if (obj.isInstancedMesh) obj.dispose();
      });
      for (const geo of usedGeometry) geo.dispose();
      for (const mat of usedMaterials) mat.dispose();
    },
  };
}

export async function mountScene(container, {
  onSelect = () => {},
  onUnavailable = () => {},
  initialStation = 'overview',
} = {}) {
  if (!(container instanceof HTMLElement)) throw new TypeError('Station scene needs a container');

  const renderer = new THREE.WebGLRenderer({
    alpha: false,
    antialias: true,
    powerPreference: 'low-power',
  });
  const canvas = renderer.domElement;
  canvas.className = 'station-canvas';
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.setClearColor('#0c2029');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const world = new THREE.Scene();
  world.add(new THREE.HemisphereLight('#f1eddb', '#66888d', 1.68));
  const sun = new THREE.DirectionalLight('#fff0d0', 1.5);
  sun.position.set(-7, 12, 9);
  world.add(sun);
  const soft = new THREE.DirectionalLight('#bcd9db', .46);
  soft.position.set(8, 5, -8);
  world.add(soft);
  let architecture;
  try {
    architecture = makeArchitecture(world, renderer);
  } catch (error) {
    renderer.dispose();
    throw error;
  }

  const camera = new THREE.OrthographicCamera(-10, 10, 6.5, -6.5, .1, 145);
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stations = new Map(STATIONS.map(t => [t.id, t]));
  const to = new THREE.Vector3();
  const from = new THREE.Vector3();
  const current = new THREE.Vector3();
  let selected = stations.has(initialStation) ? initialStation : 'overview';
  let hovered = null;
  let mousePoint;
  let startPoint;
  let zoom = 1;
  let fromZoom = 1;
  let toZoom = 1;
  let begun = null;
  let pending = 0;
  let dead = false;
  let unavailable = false;
  let aspect = 1.65;
  let ready = false;
  let size;
  let resizeObserver;
  let observer;

  // Fixed orientation lets visitors understand that they are moving along one miniature rather than jumping worlds.
  const corner = new THREE.Vector3();
  const basisRight = new THREE.Vector3();
  const basisUp = new THREE.Vector3();
  const forward = cameraOffset.clone().normalize();
  basisRight.crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize();
  basisUp.crossVectors(forward, basisRight).normalize();
  let overviewX = 0;
  let overviewY = 0;
  for (const x of [-10, 10]) for (const y of [-.78, 2.95]) for (const z of [-5.34, 5.34]) {
    corner.set(x, y, z).sub(origin);
    overviewX = Math.max(overviewX, Math.abs(corner.dot(basisRight)));
    overviewY = Math.max(overviewY, Math.abs(corner.dot(basisUp)));
  }
  function baseOrthoHeight() {
    return 2 * Math.max(overviewY / .89, overviewX / (aspect * .92));
  }
  function destination(id) {
    const entry = stations.get(id);
    if (!entry) {
      to.copy(origin);
      toZoom = 1;
    } else {
      to.set(entry.x - .1, 1.23, 1.4);
      // Normalize the reading view across the approved mobile and desktop formats.
      toZoom = Math.min(2.9, Math.max(1.9, baseOrthoHeight() / 6.5));
    }
  }
  function style() {
    architecture.style(selected, hovered);
    invalidate();
  }

  function snap() {
    current.copy(to);
    zoom = toZoom;
    begun = null;
  }
  function sample(now) {
    if (begun !== null) {
      const t = Math.min(1, Math.max(0, (now - begun) / turnTime));
      // Ease-in-out with zero velocity at endpoints. No overshoot.
      const eased = t * t * (3 - 2 * t);
      current.lerpVectors(from, to, eased);
      zoom = THREE.MathUtils.lerp(fromZoom, toZoom, eased);
      if (t === 1) snap();
    }
  }
  function project() {
    const h = baseOrthoHeight() / zoom / 2;
    camera.left = -h * aspect;
    camera.right = h * aspect;
    camera.top = h;
    camera.bottom = -h;
    camera.position.copy(current).add(cameraOffset);
    camera.lookAt(current);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function paint(now) {
    pending = 0;
    if (dead || unavailable || document.hidden || !ready) return;
    sample(now);
    project();
    refreshHover(true);
    try {
      renderer.render(world, camera);
    } catch (error) {
      fallBack(error);
      return;
    }
    if (begun !== null) invalidate();
  }
  function invalidate() {
    if (!pending && !dead && !unavailable && !document.hidden && ready) pending = requestAnimationFrame(paint);
  }
  function resize() {
    if (dead || unavailable) return;
    const { width, height } = container.getBoundingClientRect();
    if (width < 2 || height < 2) {
      ready = false;
      return;
    }
    const ratio = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(1_200_000 / (width * height)));
    if (!size || width !== size.width || height !== size.height || ratio !== size.ratio) {
      size = { width, height, ratio };
      aspect = width / height;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      destination(selected);
      if (begun === null) snap();
    }
    ready = true;
    invalidate();
  }
  function stopPending() {
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
  }
  function vision() {
    if (document.hidden) {
      stopPending();
      startPoint = undefined;
      mousePoint = undefined;
      refreshHover(true);
    } else {
      if (begun !== null) snap();
      invalidate();
    }
  }
  function motionChanged() {
    if (motion.matches && begun !== null) {
      snap();
      invalidate();
    }
  }
  function hit(x, y) {
    if (!ready) return null;
    const rect = canvas.getBoundingClientRect();
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null;
    pointer.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(architecture.hitTargets, false)[0]?.object.userData.station ?? null;
  }
  function arm(event) {
    if (!event.isPrimary || event.button !== 0 || dead || unavailable) return;
    startPoint = { x: event.clientX, y: event.clientY, id: event.pointerId };
  }
  function refreshHover(onFrame = false) {
    const next = mousePoint && begun === null ? hit(mousePoint.x, mousePoint.y) : null;
    if (hovered === next) return;
    hovered = next;
    canvas.style.cursor = hovered ? 'pointer' : 'default';
    architecture.style(selected, hovered);
    if (!onFrame) invalidate();
  }
  function move(event) {
    if (startPoint && Math.hypot(event.clientX - startPoint.x, event.clientY - startPoint.y) > 10) {
      startPoint = undefined;
    }
    if (event.pointerType !== 'mouse') return;
    mousePoint = { x: event.clientX, y: event.clientY };
    refreshHover();
  }
  function leave() {
    startPoint = undefined;
    mousePoint = undefined;
    refreshHover();
  }
  function select(event) {
    const start = startPoint;
    startPoint = undefined;
    if (!start || start.id !== event.pointerId || !event.isPrimary ||
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10 ||
        dead || unavailable) return;
    const name = hit(event.clientX, event.clientY);
    if (name) onSelect(name);
  }
  function fallBack(error) {
    if (dead || unavailable) return;
    unavailable = true;
    stopPending();
    onUnavailable(error);
  }
  function contextLost() {
    fallBack(new Error('WebGL context lost'));
  }

  function setStation(id, { instant = false } = {}) {
    if (dead || unavailable || (id !== 'overview' && !stations.has(id))) return;
    const now = performance.now();
    sample(now);
    selected = id;
    destination(id);
    if (instant || motion.matches || document.hidden || (current.distanceToSquared(to) < 0.0001 && Math.abs(zoom - toZoom) < .001)) {
      snap();
    } else {
      begun = now;
      from.copy(current);
      fromZoom = zoom;
    }
    style();
  }
  function dispose() {
    if (dead) return;
    dead = true;
    stopPending();
    resizeObserver?.disconnect();
    observer?.disconnect();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', vision);
    motion.removeEventListener?.('change', motionChanged);
    canvas.removeEventListener('pointerdown', arm);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', select);
    canvas.removeEventListener('pointercancel', leave);
    canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('webglcontextlost', contextLost);
    architecture.dispose();
    renderer.dispose();
    // Release the GPU context immediately when switching to the HTML list repeatedly.
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    canvas.remove();
  }

  try {
    destination(selected);
    snap();
    architecture.style(selected, hovered);
    canvas.addEventListener('pointerdown', arm);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', select);
    canvas.addEventListener('pointercancel', leave);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('webglcontextlost', contextLost);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', vision);
    motion.addEventListener?.('change', motionChanged);
    container.append(canvas);
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
    }
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        // CSS visibility/scroll does not need a continuously projected scene; repaint when it becomes visible again.
        if (entries[entries.length - 1]?.isIntersecting) resize();
      });
      observer.observe(container);
    }
    resize();
    if (ready && !document.hidden) {
      stopPending();
      paint(performance.now());
    }
  } catch (error) {
    dispose();
    throw error;
  }

  return { setStation, dispose };
}
