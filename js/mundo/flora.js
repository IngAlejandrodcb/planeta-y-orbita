// FLORA: árboles, rocas, cactus, cristales y cápsulas, repartidos por celdas alrededor del jugador.
const co = (r, h) => new T.ConeGeometry(r, h, 9),
  TREE = [
    geo([
      [cy(0.14, 0.24, 2.4, 7), '#4a3423', 0, 1.2, 0],
      [co(1.9, 3), '#1d4a22', 0, 3.1, 0],
      [co(1.5, 2.6), '#27592a', 0, 4.6, 0],
      [co(1, 2.2), '#316a30', 0, 6, 0],
    ]),
    geo([
      [cy(0.16, 0.3, 3, 7), '#5b4630', 0, 1.5, 0],
      [new T.IcosahedronGeometry(1.9, 1), '#3d6b24', 0, 4, 0, 0, 0, 0, 1, 0.85, 1],
      [new T.IcosahedronGeometry(1.2, 1), '#4d7d2c', 1, 3.3, 0.6],
    ]),
    geo([[new T.DodecahedronGeometry(0.8, 0), '#77706a', 0, 0.2, 0, 0.4, 0.3, 0, 1.2, 0.7, 1]]),
  ];
TREE.push(
  geo([
    [cap(0.32, 2.6), '#4c6b33', 0, 1.4, 0],
    [cap(0.2, 0.9), '#567a3a', 0.75, 1.9, 0],
    [cap(0.19, 0.5), '#4c6b33', 0.45, 1.4, 0, 0, 0, 1.57],
    [cap(0.18, 0.6), '#567a3a', -0.65, 1.5, 0],
    [cap(0.17, 0.4), '#4c6b33', -0.35, 1.15, 0, 0, 0, 1.57],
  ]),
);
TREE.push(
  geo(
    [
      [0, 0, 0, 1],
      [0.55, 0.25, 0.35, 0.6],
      [-0.5, 0.2, -0.4, 0.7],
      [0.1, -0.6, 0.5, 0.45],
    ].map(([x, z, t, k]) => [
      new T.CylinderGeometry(0.05, 0.34, 2.6, 6).translate(0, 1.2, 0),
      '#8fe6ff',
      x,
      -0.1,
      z,
      z ? t : 0,
      0,
      -t * 0.6,
      k,
      k,
      k,
    ]),
  ),
);
TREE.push(
  geo([
    [cy(0.5, 0.62, 0.22), K, 0, 0.2, 0],
    [cap(0.3, 0.75), '#59ff9c', 0, 1.05, 0],
    [cy(0.36, 0.36, 0.12), W, 0, 0.62, 0],
    [cy(0.36, 0.36, 0.12), W, 0, 1.5, 0],
    [cy(0.05, 0.05, 1.5, 6), W, 0.42, 0.95, 0],
    [cy(0.05, 0.05, 1.5, 6), W, -0.42, 0.95, 0],
  ]),
);
TREE.push(
  geo([
    [new T.DodecahedronGeometry(0.75, 0), '#3a3a40', 0, 0.1, 0, 0.4, 0.3, 0, 1.3, 0.6, 1.1],
    [new T.OctahedronGeometry(0.5, 0), '#ffffff', 0, 0.85, 0, 0.1, 0.4, 0.1, 0.7, 1.7, 0.7],
    [new T.OctahedronGeometry(0.4, 0), '#ffffff', 0.55, 0.5, 0.2, 0.2, 0, -0.6, 0.7, 1.5, 0.7],
    [new T.OctahedronGeometry(0.4, 0), '#ffffff', -0.5, 0.45, -0.25, -0.3, 0, 0.7, 0.7, 1.4, 0.7],
    [new T.OctahedronGeometry(0.32, 0), '#ffffff', -0.05, 0.45, 0.6, 0.8, 0, 0, 0.7, 1.4, 0.7],
  ]),
);
const glowO = new T.MeshStandardMaterial({ vertexColors: true, emissive: '#1fbf62', emissiveIntensity: 0.75, roughness: 0.3 });
const glow = new T.MeshStandardMaterial({
  vertexColors: true,
  emissive: '#1f9fd0',
  emissiveIntensity: 0.9,
  roughness: 0.15,
  flatShading: true,
});
// El color de las vetas cambia con el mundo
const glowM = new T.MeshStandardMaterial({ vertexColors: true, emissiveIntensity: 0.4, roughness: 0.25, flatShading: true });
const veg = TREE.map((g, i) => {
    const m = new T.InstancedMesh(g, i == 6 ? glowM : i == 5 ? glowO : i == 4 ? glow : leaf, 2600);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    return m;
  }),
  CELLS = BD.map(b => Math.round((2 ** 19 * b.R) / 6371000)),
  cells = new Map();
let vk = '',
  anchor = V(),
  caps = [],
  vetas = [],
  plantas = [];
const taken = new Set();
const cube = d => {
  const a = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)],
    m = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2,
    v = d.getComponent(m),
    o = [
      [d.y, d.z],
      [d.x, d.z],
      [d.x, d.y],
    ][m];
  return [m * 2 + (v < 0 ? 1 : 0), ...o.map(t => (Math.atan(t / Math.abs(v)) * 4) / Math.PI)];
};
// Qué crece en cada celda: devuelve un índice de TREE o -1. q(n) azar fijo de la celda, a altura, sl pendiente, w fertilidad.
// Índices: 0 pino, 1 árbol, 2 roca, 3 cactus, 4 cristal, 5 cápsula de oxígeno (sale sola en los mundos sin aire respirable), 6 veta de mineral (sale sola)
const FLORA = {
  bosque: (q, a, sl, w) =>
    sl < 0.5 && a < 1700 && q(16) < ss(-0.2, 0.7, w) * 0.8 + 0.02 ? (q(20) < 0.7 || a > 900 ? 0 : 1) : q(16) > 0.965 ? 2 : -1,
  rocas: q => (q(16) > 0.9 ? 2 : -1),
  cactus: (q, a, sl, w) => (sl < 0.2 && q(16) < ss(0, 0.8, w) * 0.12 + 0.006 ? 3 : q(16) > 0.955 ? 2 : -1),
  cristales: (q, a, sl, w) => (sl < 0.4 && q(16) < ss(0.1, 0.8, w) * 0.35 + 0.012 ? 4 : q(16) > 0.955 ? 2 : -1),
};
const cell = (f, i, j) => {
  const CELL = CELLS[act_];
  const k = f + '_' + i + '_' + j;
  let r = cells.get(k);
  if (r) return r;
  r = [];
  const h = hash(i, j, f, 500),
    q = n => ((h >>> n) & 255) / 255,
    d = dirOf(f, ((i + 0.15 + 0.7 * q(0)) / CELL) * 2 - 1, ((j + 0.15 + 0.7 * q(8)) / CELL) * 2 - 1),
    x = d[0] * R,
    y = d[1] * R,
    z = d[2] * R,
    a = hei(...d, 0),
    w = pn(x / 420, y / 420, z / 420, 501) * 1.4 + pn(x / 2600, y / 2600, z / 2600, 502);
  if (a > 6) {
    const u = V(...d),
      t = V(u.y, -u.x, 0).normalize(),
      b = u
        .clone()
        .addScaledVector(t, 4 / R)
        .normalize(),
      sl = Math.abs(hei(b.x, b.y, b.z, 0) - a) / 4;
    const ty =
      !BD[act_].respirable && q(16) > 0.994 && sl < 0.5
        ? 5
        : sl < 0.6 && (hash(i, j, f, 503) >>> 8) % 1000 < 12
          ? 6
          : FLORA[BD[act_].flora](q, a, sl, w);
    if (ty >= 0) {
      const s = ty >= 5 ? 1 : ty == 2 ? 0.4 + q(24) * q(24) * 2.4 : 0.7 + q(24) * 0.9;
      r = [
        ty,
        u.clone().multiplyScalar(R + a - 0.15 * s),
        new T.Quaternion()
          .setFromUnitVectors(V(0, 1, 0), u)
          .multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), q(4) * 6.3)),
        s,
      ];
    }
  }
  r.k = act_ + ':' + k;
  cells.set(k, r);
  return r;
};
const plants = (p, h) => {
  const on = h < 1500;
  veg.forEach(m => {
    m.visible = on;
    m.position.subVectors(anchor, C);
  });
  if (!on) return;
  const CELL = CELLS[act_],
    [f, a, b] = cube(p.clone().normalize()),
    i = Math.floor(((a + 1) / 2) * CELL),
    j = Math.floor(((b + 1) / 2) * CELL),
    g = 4,
    k = [f, i >> 2, j >> 2] + '';
  if (k == vk) return;
  vk = k;
  if (cells.size > 16000) cells.clear();
  anchor.copy(p);
  caps = [];
  vetas = [];
  plantas = [];
  glowM.color.set(MINERALES[BD[act_].mineral].color);
  glowM.emissive.copy(glowM.color);
  leaf.color.set(BD[act_].hoja || '#fff');
  const n = TREE.map(() => 0),
    m4 = new T.Matrix4(),
    rr = 22;
  for (let y = -rr; y <= rr; y++)
    for (let x = -rr; x <= rr; x++) {
      if (x * x + y * y > rr * rr) continue;
      const c = cell(f, i + x, j + y);
      if (!c.length || rotas.has(c.k)) continue;
      const t = c[0];
      if (t == 5) {
        if (taken.has(c.k)) continue;
        caps.push(c);
      }
      if (n[t] >= 2600 || (c[1].distanceTo(S.p) < 11 && S.land)) continue;
      if (t == 6) {
        if (minadas.has(c.k)) continue;
        vetas.push(c);
      }
      plantas.push(c);
      veg[t].setMatrixAt(n[t]++, m4.compose(c[1].clone().sub(anchor), c[2], V(c[3], c[3], c[3])));
    }
  veg.forEach((m, t) => {
    m.count = n[t];
    m.instanceMatrix.needsUpdate = true;
    m.position.subVectors(anchor, C);
  });
};
