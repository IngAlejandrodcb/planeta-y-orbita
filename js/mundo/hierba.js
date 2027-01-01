// HIERBA Y PIEDRAS pequeñas alrededor del jugador. Una rejilla fija al suelo: al moverse solo se recalculan las filas nuevas.
const geoHierba = (() => {
  const p = [],
    c = [],
    i = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4,
      r = 0.05 + 0.27 * Math.sqrt(k / 9),
      h = 0.2 + 0.17 * (((k * 7) % 9) / 9),
      w = 0.013,
      g = k * 1.7,
      dx = Math.cos(g),
      dz = Math.sin(g),
      o = p.length / 3;
    for (const [t, m, v] of [
      [0, 1, 0.35],
      [0.55, 0.8, 0.8],
      [1, 0, 1.35],
    ])
      for (const s of m ? [-1, 1] : [0]) {
        const q = t * t * h * 0.55;
        p.push(Math.cos(a) * r - dz * w * m * s + dx * q, t * h, Math.sin(a) * r + dx * w * m * s + dz * q);
        c.push(v, v, v * 0.9);
      }
    i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      p.map((_, k) => (k % 3 == 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setIndex(i);
  return g;
})();
const PASO = BD.map(b => Math.round((2 * Math.PI * b.R) / 4 / 0.62)), // casillas de unos 62 cm
  matHierba = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T.DoubleSide, envMapIntensity: 0.9 }),
  matPiedra = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  MAXH = 110 * 110;
sinCara(
  matHierba,
  `float vh=position.y*position.y*5.;transformed.xz+=vh*vec2(sin(tm*2.1+instanceMatrix[3].x*.35+instanceMatrix[3].z*.2),cos(tm*1.7+instanceMatrix[3].z*.4))*.16;`,
);
const mHier = [geoHierba, rocaGeo(1, 9, 0.35)].map((g, i) => {
  const m = new T.InstancedMesh(g, i ? matPiedra : matHierba, MAXH);
  m.setColorAt(0, new T.Color(1, 1, 1));
  m.frustumCulled = false;
  m.count = 0;
  m.receiveShadow = true;
  scene.add(m);
  return m;
});
let hF = '',
  hN = 0,
  hC = [], // casillas: {k clave, t tipo, p posición, q giro, s tamaño, c color}
  hA = V(),
  hPend = [];
const sembrar = (f, i, j, k) => {
  const g = PASO[act_],
    h = hash(i, j, f, 900),
    q = n => ((h >>> n) & 255) / 255,
    d = dirOf(f, ((i + q(0)) / g) * 2 - 1, ((j + q(8)) / g) * 2 - 1),
    b = BD[act_],
    a = hei(...d, 0),
    o = { k, t: -1 };
  if (a < 4 || hoyos[act_].some(z => Math.hypot(d[0] - z[0], d[1] - z[1], d[2] - z[2]) * R < z[3] * 1.15)) return o;
  const u = V(...d),
    v = tang(u, V(0.3, 1, 0.2)),
    w = V().crossVectors(u, v),
    a1 = hei(
      ...u
        .clone()
        .addScaledVector(v, 1.2 / R)
        .normalize()
        .toArray(),
      0,
    ),
    a2 = hei(
      ...u
        .clone()
        .addScaledVector(w, 1.2 / R)
        .normalize()
        .toArray(),
      0,
    ),
    n = u
      .clone()
      .addScaledVector(v, (a - a1) / 1.2)
      .addScaledVector(w, (a - a2) / 1.2)
      .normalize(),
    sl = 1 - n.dot(u),
    col = colorSuelo(...d, a, sl),
    pasto = b.suelo == 'pradera',
    claro = pn((d[0] * R) / 9, (d[1] * R) / 9, (d[2] * R) / 9, 905);
  if (pasto && a > 14 && a < 1500 && sl < 0.14 && q(16) < 0.75 + claro * 1.3) {
    o.t = 0;
    o.s = 0.75 + q(24) * 0.75 + claro * 0.6;
    o.c = [col[0] * (1.05 + q(4) * 0.5), col[1] * (1.25 + q(12) * 0.35), col[2] * 1.1];
  } else if (q(16) > (pasto ? 0.985 : 0.9)) {
    o.t = 1;
    o.s = 0.03 + 0.16 * q(24) ** 4;
    const m = 0.65 + q(4) * 0.5;
    o.c = col.map(x => x * m);
  } else return o;
  o.p = u.clone().multiplyScalar(R + a - 0.02);
  o.q = new T.Quaternion()
    .setFromUnitVectors(V(0, 1, 0), n)
    .multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), q(2) * 6.3));
  return o;
};
const cesped = () => {
  const j = mode == 'pie' ? P.p : S.p,
    G = calidad().hierba,
    on = G && ready && j.length() - R - gr0(up(j)) < 60;
  mHier.forEach(m => (m.visible = !!on));
  if (!on) return;
  const g = PASO[act_],
    [f, a, b] = cube(j.clone().normalize()),
    ci = Math.floor(((a + 1) / 2) * g),
    cj = Math.floor(((b + 1) / 2) * g),
    firma = act_ + ':' + f + ':' + G + ':' + hoyos[act_].length;
  if (firma != hF || j.distanceTo(hA) > 400) {
    hF = firma;
    hN = G;
    hC = [];
    hA.copy(j);
    hPend = [];
    vkH = '';
  }
  const clave = ci + '_' + cj;
  if (clave != vkH) {
    vkH = clave;
    hPend = [];
    const m = G >> 1;
    for (let y = -m; y < m; y++)
      for (let x = -m; x < m; x++) {
        const d = x * x + y * y;
        if (d > m * m) continue;
        const i = ci + x,
          l = cj + y,
          s = (((l % G) + G) % G) * G + (((i % G) + G) % G),
          k = i + '_' + l;
        if (hC[s]?.k != k) hPend.push([d, i, l, k, s]);
      }
    hPend.sort((x, y) => y[0] - x[0]);
  }
  if (hPend.length) {
    const t0 = performance.now();
    while (hPend.length && performance.now() - t0 < 3) {
      const [, i, l, k, s] = hPend.pop();
      hC[s] = sembrar(f, i, l, k);
    }
    hSucio = true;
  }
  if (hSucio && (++hTic & 3) == 0) {
    hSucio = false;
    const n = [0, 0],
      m4 = new T.Matrix4(),
      e = V(),
      co_ = new T.Color(),
      lim = (G * 0.31) ** 2;
    for (const o of hC) {
      if (!o || o.t < 0 || (S.land && o.p.distanceToSquared(S.p) < 20)) continue;
      const d = o.p.distanceToSquared(j);
      if (d > lim) continue;
      // Hacia el borde la hierba es más baja, para que no aparezca de golpe
      e.setScalar(o.s * Math.min(1, (1 - Math.sqrt(d / lim)) * 4));
      mHier[o.t].setMatrixAt(n[o.t], m4.compose(co2.subVectors(o.p, hA), o.q, e));
      mHier[o.t].setColorAt(n[o.t]++, co_.setRGB(...o.c));
    }
    mHier.forEach((m, t) => {
      m.count = n[t];
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    });
  }
  mHier.forEach(m => m.position.subVectors(hA, C));
};
let vkH = '',
  hSucio = false,
  hTic = 0;
const co2 = V();
modulo({ dibujar: cesped });
