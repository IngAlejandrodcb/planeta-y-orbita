// TRAJE: el astronauta. Tela, piezas rígidas y visor sobre un esqueleto de huesos, y el lanzador que lleva en las manos.
// Medidas en metros, de pie y con los brazos caídos: x derecha, y arriba, -z delante. Lo mueve js/juego/animacion.js.
const { man, jet, huesos, HUESOS, lanzador, lanzador1, manchaTraje } = (() => {
  const BLANCO = '#d6d4cc',
    GRIS = '#7f868d',
    OSCURO = '#24282e',
    GOMA = '#121417',
    NARANJA = '#e8501c',
    METAL = '#9aa0a6';
  // ---- Esqueleto: [padre, x, y, z] ----
  const HUESOS = {
    pelvis: [null, 0, 0.92, 0],
    torso: ['pelvis', 0, 1.04, 0],
    cabeza: ['torso', 0, 1.56, 0],
    musloD: ['pelvis', 0.105, 0.92, 0],
    piernaD: ['musloD', 0.105, 0.5, 0],
    pieD: ['piernaD', 0.105, 0.1, 0],
    musloI: ['pelvis', -0.105, 0.92, 0],
    piernaI: ['musloI', -0.105, 0.5, 0],
    pieI: ['piernaI', -0.105, 0.1, 0],
    brazoD: ['torso', 0.225, 1.47, 0],
    antebrazoD: ['brazoD', 0.225, 1.18, 0],
    manoD: ['antebrazoD', 0.225, 0.92, 0],
    brazoI: ['torso', -0.225, 1.47, 0],
    antebrazoI: ['brazoI', -0.225, 1.18, 0],
    manoI: ['antebrazoI', -0.225, 0.92, 0],
  };
  const nombres = Object.keys(HUESOS),
    huesos = {},
    man = new T.Group();
  for (const n of nombres) {
    const [p, x, y, z] = HUESOS[n],
      h = (huesos[n] = new T.Bone()),
      o = p ? HUESOS[p] : [0, 0, 0, 0];
    h.position.set(x - o[1], y - o[2], z - o[3]);
    (p ? huesos[p] : man).add(h);
  }
  // ---- Formas ----
  // Caja de bordes redondeados: e cerca de 0.2 es una caja y 1, una esfera aplastada
  const caja = (rx, ry, rz, e = 0.35, a = 20, b = 12) => {
    const p = [],
      n = [],
      ix = [],
      f = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    for (let i = 0; i <= b; i++)
      for (let j = 0; j <= a; j++) {
        const v = (i / b - 0.5) * Math.PI,
          u = (j / a) * 2 * Math.PI,
          c = [Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)],
          cv = Math.max(0, Math.cos(v));
        p.push(rx * f(cv, e) * f(Math.cos(u), e), ry * f(c[1], e), rz * f(cv, e) * f(Math.sin(u), e));
        const q = V(
          (f(cv, 2 - e) * f(Math.cos(u), 2 - e)) / rx,
          f(c[1], 2 - e) / ry,
          (f(cv, 2 - e) * f(Math.sin(u), 2 - e)) / rz,
        ).normalize();
        n.push(q.x, q.y, q.z);
        if (i < b && j < a) {
          const k = i * (a + 1) + j;
          ix.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.setIndex(ix);
    return g;
  };
  // Curva suave que pasa por puntos [y, valor, valor...]
  const curva = pts => y => {
    const s = pts[0][0] < pts.at(-1)[0] ? 1 : -1;
    let i = 0;
    while (i < pts.length - 2 && (y - pts[i + 1][0]) * s > 0) i++;
    const a = pts[i],
      b = pts[i + 1],
      t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))),
      m = (k, c) => {
        const p = pts[Math.max(0, k - 1)],
          q = pts[Math.min(pts.length - 1, k + 1)];
        return ((q[c] - p[c]) / (q[0] - p[0])) * (b[0] - a[0]);
      };
    return a
      .slice(1)
      .map(
        (v, c) =>
          v * (2 * t ** 3 - 3 * t * t + 1) +
          m(i, c + 1) * (t ** 3 - 2 * t * t + t) +
          b[c + 1] * (3 * t * t - 2 * t ** 3) +
          m(i + 1, c + 1) * (t ** 3 - t * t),
      );
  };
  // Junta mallas con color y peso de cada hueso en una sola
  const juntar = () => ({ p: [], n: [], c: [], si: [], sw: [], ix: [] });
  const cerrar = (d, m) => {
    const g = new T.BufferGeometry();
    for (const [k, v, t] of [
      ['position', d.p, 3],
      ['normal', d.n, 3],
      ['color', d.c, 3],
      ['skinWeight', d.sw, 4],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(v, t));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(d.si, 4));
    g.setIndex(d.ix);
    const q = new T.SkinnedMesh(g, m);
    q.frustumCulled = false;
    return q;
  };
  const col = {},
    color = h => (col[h] ||= new T.Color(h));
  const pieza = (d, g, hex, hueso, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    g = g
      .clone()
      .applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)));
    const b = d.p.length / 3,
      n = g.attributes.position.count,
      k = color(hex),
      i = nombres.indexOf(hueso);
    for (const v of g.attributes.position.array) d.p.push(v);
    for (const v of g.attributes.normal.array) d.n.push(v);
    for (let q = 0; q < n; q++) {
      d.c.push(k.r, k.g, k.b);
      d.si.push(i, 0, 0, 0);
      d.sw.push(1, 0, 0, 0);
    }
    for (let q = 0; q < (g.index ? g.index.count : n); q++) d.ix.push(b + (g.index ? g.index.array[q] : q));
  };
  // Tubo de tela de arriba abajo. perfil(y) → [rx, rz, x, z]; peso(y) → [hueso, hueso, parte del segundo]; arruga(y, ángulo) en metros
  const tubo = (d, y0, y1, perfil, peso, tono, arruga, seg = 24) => {
    const n = Math.round(Math.abs(y1 - y0) / 0.007),
      g = new T.BufferGeometry(),
      p = [],
      ix = [],
      b = d.p.length / 3;
    for (let i = 0; i <= n; i++) {
      const y = y0 + ((y1 - y0) * i) / n,
        [rx, rz, x, z] = perfil(y),
        [h1, h2, w] = peso(y);
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * 2 * Math.PI,
          r = arruga(y, a),
          k = color(tono(y, a));
        p.push(x + Math.cos(a) * (rx + r), y, z + Math.sin(a) * (rz + r));
        d.c.push(k.r, k.g, k.b);
        d.si.push(nombres.indexOf(h1), nombres.indexOf(h2), 0, 0);
        d.sw.push(1 - w, w, 0, 0);
        if (i < n) {
          const q = i * seg + j,
            s = i * seg + ((j + 1) % seg);
          if (y1 < y0) ix.push(q, s, q + seg, s, s + seg, q + seg);
          else ix.push(q, q + seg, s, s, q + seg, s + seg);
        }
      }
    }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    for (const v of p) d.p.push(v);
    for (const v of g.attributes.normal.array) d.n.push(v);
    for (const v of ix) d.ix.push(b + v);
  };
  const mez = (a, b, y) => ss(a, b, y), // 0 en a, 1 en b
    cerca = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
  // ---- Tela ----
  const tela = juntar();
  const perfilT = curva([
    [0.8, 0.03, 0.03, 0, 0],
    [0.83, 0.1, 0.085, 0, 0],
    [0.89, 0.172, 0.128, 0, 0.004],
    [0.96, 0.172, 0.132, 0, 0.006],
    [1.06, 0.152, 0.115, 0, 0],
    [1.2, 0.178, 0.132, 0, -0.006],
    [1.36, 0.198, 0.142, 0, -0.004],
    [1.46, 0.188, 0.126, 0, 0],
    [1.53, 0.135, 0.1, 0, 0],
    [1.58, 0.1, 0.1, 0, 0],
  ]);
  tubo(
    tela,
    0.8,
    1.58,
    perfilT,
    y => ['pelvis', 'torso', mez(0.98, 1.14, y)],
    (y, a) => (y > 1.0 && y < 1.1 ? GRIS : Math.abs(Math.cos(a)) > 0.86 && y > 1.1 && y < 1.42 ? GRIS : BLANCO),
    (y, a) =>
      0.0045 * cerca(y, 1.05, 0.07) * Math.sin(y * 190 + 0.8 * Math.sin(a * 2)) +
      0.0035 * cerca(y, 0.87, 0.06) * Math.sin(y * 120 + 3 * Math.sin(a)) +
      0.002 * Math.sin(y * 60 + a * 3),
    36,
  );
  for (const s of [1, -1]) {
    const L = s > 0 ? 'D' : 'I',
      X = s * 0.105,
      B = s * 0.225;
    tubo(
      tela,
      0.95,
      0.1,
      curva([
        [0.95, 0.07, 0.09, X * 0.9, 0.004],
        [0.88, 0.1, 0.118, X, 0.006],
        [0.76, 0.098, 0.108, X, 0.002],
        [0.6, 0.082, 0.088, X, -0.002],
        [0.5, 0.074, 0.08, X, -0.002],
        [0.42, 0.072, 0.079, X, 0.008],
        [0.33, 0.076, 0.084, X, 0.014],
        [0.2, 0.066, 0.07, X, 0.01],
        [0.1, 0.06, 0.066, X, 0.006],
      ]),
      y => ['muslo' + L, 'pierna' + L, mez(0.57, 0.43, y)],
      (y, a) =>
        y > 0.655 && y < 0.685 ? NARANJA : y > 0.435 && y < 0.565 ? GRIS : Math.cos(a) * s < -0.75 && y > 0.56 ? GRIS : BLANCO,
      // Fuelle en la rodilla y arrugas sueltas encima de la bota
      (y, a) =>
        0.0048 * cerca(y, 0.5, 0.06) * Math.sin(y * 230) +
        0.005 * cerca(y, 0.18, 0.06) * Math.sin(y * 130 + 1.6 * Math.sin(a + s)) +
        0.0045 * cerca(y, 0.84, 0.07) * Math.sin(y * 105 + 2.2 * Math.sin(a * 1 + 1)) +
        0.0022 * Math.sin(y * 48 + 2 * Math.sin(a * 2 + s)),
    );
    tubo(
      tela,
      1.535,
      0.91,
      curva([
        [1.535, 0.012, 0.012, B * 0.93, 0],
        [1.515, 0.05, 0.056, B * 0.95, 0],
        [1.47, 0.078, 0.084, B, 0],
        [1.38, 0.071, 0.077, B, 0],
        [1.26, 0.06, 0.066, B, 0],
        [1.18, 0.056, 0.06, B, 0],
        [1.1, 0.058, 0.062, B, 0],
        [0.98, 0.049, 0.052, B, 0],
        [0.91, 0.046, 0.048, B, 0],
      ]),
      y => ['brazo' + L, 'antebrazo' + L, mez(1.24, 1.12, y)],
      (y, a) => (y > 1.335 && y < 1.36 ? NARANJA : y > 1.13 && y < 1.23 ? GRIS : BLANCO),
      (y, a) =>
        0.0042 * cerca(y, 1.18, 0.05) * Math.sin(y * 250) +
        0.0035 * cerca(y, 1.36, 0.07) * Math.sin(y * 120 + 2 * Math.sin(a + s)) +
        0.0032 * cerca(y, 0.98, 0.05) * Math.sin(y * 150 + 1.5 * Math.sin(a * 2)) +
        0.0014 * Math.sin(y * 55 + a * 2),
      20,
    );
  }
  // ---- Piezas rígidas ----
  const duro = juntar(),
    P = (...x) => pieza(duro, ...x),
    manguera = (pts, r, hex, hueso) =>
      P(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => V(...q))), 28, r, 10), hex, hueso),
    tor = (r, t, a = 32) => new T.TorusGeometry(r, t, 10, a).rotateX(Math.PI / 2);
  // Casco: cáscara, marco del visor, cresta, aro del cuello y faros
  P(new T.SphereGeometry(1, 36, 24).scale(0.168, 0.174, 0.182), BLANCO, 'cabeza', 0, 1.722, 0.008);
  P(new T.SphereGeometry(0.1745, 40, 24, 4.712 - 1.14, 2.28, 0.86, 1.24), OSCURO, 'cabeza', 0, 1.722, -0.008);
  P(caja(0.05, 0.1, 0.03, 0.5), GRIS, 'cabeza', 0, 1.745, 0.172, 0.18);
  P(
    new T.TorusGeometry(0.1745, 0.008, 8, 40, 1.15)
      .rotateY(Math.PI / 2)
      .rotateX(0.95)
      .scale(2, 1, 1.04),
    NARANJA,
    'cabeza',
    0,
    1.722,
    0.008,
  );
  P(tor(0.122, 0.021), METAL, 'torso', 0, 1.572, 0);
  P(tor(0.14, 0.018), GRIS, 'torso', 0, 1.545, 0);
  for (const s of [1, -1]) {
    P(cy(0.046, 0.05, 0.05, 20), GRIS, 'cabeza', s * 0.172, 1.715, 0.012, 0, 0, Math.PI / 2);
    P(caja(0.022, 0.024, 0.05, 0.45), OSCURO, 'cabeza', s * 0.166, 1.786, -0.045);
  }
  P(cy(0.0035, 0.005, 0.2, 6), OSCURO, 'torso', 0.135, 1.66, 0.215);
  // Mochila
  P(caja(0.182, 0.26, 0.09, 0.3), BLANCO, 'torso', 0, 1.27, 0.205);
  P(caja(0.145, 0.055, 0.078, 0.4), GRIS, 'torso', 0, 1.535, 0.19);
  P(caja(0.14, 0.05, 0.07, 0.35), OSCURO, 'torso', 0, 1.005, 0.19);
  P(caja(0.052, 0.19, 0.016, 0.25), OSCURO, 'torso', 0, 1.285, 0.292);
  P(caja(0.1, 0.012, 0.012, 0.5), NARANJA, 'torso', 0, 1.075, 0.293);
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) P(caja(0.032, 0.006, 0.008, 0.5, 12, 8), OSCURO, 'torso', s * 0.112, 1.16 + i * 0.024, 0.293);
    P(caja(0.036, 0.05, 0.012, 0.3), GRIS, 'torso', s * 0.112, 1.39, 0.291);
    for (const y of [1.35, 1.43]) P(cy(0.006, 0.006, 0.012, 8), METAL, 'torso', s * 0.112, y, 0.304, Math.PI / 2);
    // Botellas de oxígeno a los lados
    P(new T.CapsuleGeometry(0.044, 0.3, 8, 18), METAL, 'torso', s * 0.212, 1.25, 0.205);
    for (const y of [1.15, 1.35]) P(tor(0.046, 0.007, 24), NARANJA, 'torso', s * 0.212, y, 0.205);
    P(cy(0.014, 0.02, 0.04, 12), OSCURO, 'torso', s * 0.212, 1.465, 0.205);
    // Toberas del jetpack
    P(cy(0.03, 0.05, 0.08, 20), METAL, 'torso', s * 0.095, 0.945, 0.205);
    P(cy(0.041, 0.043, 0.004, 20), GOMA, 'torso', s * 0.095, 0.906, 0.205);
    // Mangueras y correas
    manguera(
      [
        [s * 0.212, 1.48, 0.205],
        [s * 0.2, 1.58, 0.13],
        [s * 0.15, 1.585, 0],
        [s * 0.12, 1.5, -0.12],
        [s * 0.07, 1.38, -0.165],
      ],
      0.013,
      OSCURO,
      'torso',
    );
    manguera(
      [
        [s * 0.1, 1.5, 0.14],
        [s * 0.105, 1.555, 0.03],
        [s * 0.11, 1.49, -0.115],
        [s * 0.115, 1.34, -0.15],
        [s * 0.14, 1.2, -0.13],
        [s * 0.17, 1.12, -0.03],
        [s * 0.16, 1.08, 0.13],
      ],
      0.016,
      OSCURO,
      'torso',
    );
  }
  manguera(
    [
      [-0.06, 1.575, 0.2],
      [-0.05, 1.61, 0.2],
      [0.05, 1.61, 0.2],
      [0.06, 1.575, 0.2],
    ],
    0.009,
    OSCURO,
    'torso',
  );
  // Pecho: caja de control con mandos
  P(caja(0.088, 0.06, 0.035, 0.3), GRIS, 'torso', 0, 1.3, -0.165);
  P(caja(0.05, 0.026, 0.008, 0.3), OSCURO, 'torso', -0.022, 1.31, -0.2);
  for (const y of [1.28, 1.305, 1.33]) P(cy(0.009, 0.009, 0.014, 10), NARANJA, 'torso', 0.055, y, -0.202, Math.PI / 2);
  // Cinturón y bolsas
  P(new T.TorusGeometry(1, 0.13, 8, 40).rotateX(Math.PI / 2).scale(0.166, 0.17, 0.126), OSCURO, 'pelvis', 0, 1.0, 0.004);
  P(caja(0.03, 0.024, 0.012, 0.3), METAL, 'pelvis', 0, 1.0, -0.135);
  for (const s of [1, -1]) {
    const L = s > 0 ? 'D' : 'I',
      X = s * 0.105,
      B = s * 0.225;
    P(caja(0.045, 0.045, 0.024, 0.35), GRIS, 'pelvis', s * 0.1, 0.965, 0.142, 0.1);
    P(caja(0.026, 0.05, 0.042, 0.35), GRIS, 'pelvis', s * 0.186, 0.965, -0.01);
    P(caja(0.022, 0.075, 0.05, 0.35), s > 0 ? GRIS : OSCURO, 'muslo' + L, X + s * 0.105, 0.755, 0);
    // Hombros, codos y rodillas
    P(caja(0.083, 0.068, 0.094, 0.62), s > 0 ? BLANCO : NARANJA, 'brazo' + L, B + s * 0.014, 1.482, 0, 0, 0, -s * 0.18);
    P(caja(0.06, 0.006, 0.096, 0.6), GRIS, 'brazo' + L, B + s * 0.026, 1.432, 0, 0, 0, -s * 0.18);
    P(caja(0.036, 0.05, 0.02, 0.6), OSCURO, 'antebrazo' + L, B, 1.165, 0.056);
    P(caja(0.05, 0.066, 0.026, 0.6), OSCURO, 'pierna' + L, X, 0.505, -0.072);
    P(caja(0.036, 0.046, 0.012, 0.6), GRIS, 'pierna' + L, X, 0.508, -0.093);
    P(caja(0.045, 0.085, 0.018, 0.5), GRIS, 'pierna' + L, X, 0.3, -0.062, 0.05);
    // Pantalla de la muñeca izquierda
    if (s < 0) {
      P(caja(0.024, 0.05, 0.036, 0.3), OSCURO, 'antebrazo' + L, B - 0.046, 1.02, 0);
    }
    // Botas
    P(tor(0.068, 0.012), NARANJA, 'pierna' + L, X, 0.185, 0.008);
    P(caja(0.066, 0.055, 0.072, 0.6), GRIS, 'pie' + L, X, 0.125, 0.012);
    P(caja(0.053, 0.052, 0.058, 0.55), GRIS, 'pie' + L, X, 0.075, 0.036);
    P(caja(0.053, 0.042, 0.1, 0.7), GRIS, 'pie' + L, X, 0.066, -0.068);
    P(caja(0.052, 0.033, 0.045, 0.7), OSCURO, 'pie' + L, X, 0.052, -0.14);
    P(caja(0.06, 0.02, 0.148, 0.42), GOMA, 'pie' + L, X, 0.022, -0.05);
    for (let i = 0; i < 6; i++) P(caja(0.06, 0.008, 0.012, 0.35, 12, 8), GOMA, 'pie' + L, X, 0.006, 0.07 - i * 0.046);
    for (const z of [-0.04, -0.075]) P(caja(0.05, 0.008, 0.012, 0.5, 12, 8), OSCURO, 'pie' + L, X, 0.105 + z * 0.2, z);
    // Guantes, con los dedos doblados para sujetar el lanzador
    P(tor(0.05, 0.011, 24), METAL, 'antebrazo' + L, B, 0.935, 0);
    P(cy(0.046, 0.042, 0.05, 18), OSCURO, 'mano' + L, B, 0.905, 0);
    P(caja(0.024, 0.045, 0.043, 0.55), OSCURO, 'mano' + L, B, 0.855, 0);
    P(caja(0.012, 0.03, 0.036, 0.5), GRIS, 'mano' + L, B + s * 0.02, 0.86, 0);
    for (let i = 0; i < 4; i++) {
      const z = -0.032 + i * 0.0212;
      P(new T.CapsuleGeometry(0.0115, 0.026, 4, 10), OSCURO, 'mano' + L, B - s * 0.005, 0.805, z, 0, 0, -s * 0.35);
      P(new T.CapsuleGeometry(0.0108, 0.024, 4, 10), GRIS, 'mano' + L, B - s * 0.03, 0.784, z, 0, 0, -s * 1.5);
      P(new T.CapsuleGeometry(0.01, 0.014, 4, 10), OSCURO, 'mano' + L, B - s * 0.05, 0.797, z, 0, 0, -s * 2.7);
    }
    P(new T.CapsuleGeometry(0.0125, 0.045, 4, 10), OSCURO, 'mano' + L, B - s * 0.022, 0.84, -0.046, 0.5, 0, -s * 0.5);
  }
  // ---- Materiales ----
  // Relieve fino por ruido, polvo del mundo en las piernas y manchas de uso
  const manchaTraje = { value: new T.Color('#8a7a5c') },
    ruido = `varying vec3 po;uniform vec3 polvoT;
float t1(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float t3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(mix(t1(i),t1(i+vec3(1,0,0)),f.x),mix(t1(i+vec3(0,1,0)),t1(i+vec3(1,1,0)),f.x),f.y),mix(mix(t1(i+vec3(0,0,1)),t1(i+vec3(1,0,1)),f.x),mix(t1(i+vec3(0,1,1)),t1(i+1.),f.x),f.y),f.z);}
vec3 bulto(vec3 n,float h,float f){vec3 v=-vViewPosition,a=dFdx(v),b=dFdy(v),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1)*f;return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}`,
    conRuido = (m, color, normal) => {
      m.onBeforeCompile = s => {
        s.uniforms.polvoT = manchaTraje;
        s.uniforms.lampT = U.lamp;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 po;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\npo=position;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <bumpmap_pars_fragment>', '#include <bumpmap_pars_fragment>\nuniform float lampT;\n' + ruido)
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>\nfloat px=length(fwidth(po)),su=smoothstep(.62,.04,po.y)*(.35+.65*t3(po*vec3(16.,9.,16.)));${color}
diffuseColor.rgb=mix(diffuseColor.rgb,polvoT*.8,clamp(su*.6,0.,.5));`,
          )
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`);
      };
      return m;
    };
  const mTela = conRuido(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      'diffuseColor.rgb*=.84+.2*t3(po*vec3(9.,13.,9.))+.1*(t3(po*420.)-.5)*smoothstep(.004,.001,px);',
      `float pl=t3(vec3(po.x*16.,po.y*52.,po.z*16.)+2.*t3(po*9.))*.0075+t3(po*vec3(70.,110.,70.))*.0016*smoothstep(.008,.002,px);normal=bulto(normal,pl,faceDirection);`,
    ),
    mDuro = conRuido(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.18 }),
      `float ry=t3(po*vec3(60.,240.,60.)),de=t3(po*14.);diffuseColor.rgb*=.86+.18*de;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3),smoothstep(.8,.9,ry*.6+de*.45)*.45);`,
      'normal=bulto(normal,t3(po*130.)*.00012,faceDirection);',
    );
  const esq = new T.Skeleton(nombres.map(n => huesos[n]));
  man.updateMatrixWorld(true);
  esq.calculateInverses();
  for (const m of [cerrar(tela, mTela), cerrar(duro, mDuro)]) {
    man.add(m);
    m.bind(esq, new T.Matrix4());
  }
  // ---- Visor y luces ----
  const enHueso = (h, m, x, y, z) => {
    const o = HUESOS[h];
    m.position.set(x - o[1], y - o[2], z - o[3]);
    huesos[h].add(m);
    return m;
  };
  enHueso('cabeza', new T.Mesh(new T.SphereGeometry(0.178, 48, 32, 4.712 - 1.04, 2.08, 0.95, 1.06), visor), 0, 1.722, -0.01);
  const luz = (g, c, k) => new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) }));
  // La tira de la mochila es el medidor de oxígeno
  const tira = [...Array(6)].map((_, i) =>
    enHueso('torso', luz(caja(0.027, 0.0125, 0.005, 0.3, 12, 8), '#39ffb0', 2), 0, 1.15 + i * 0.053, 0.309),
  );
  const faros = [1, -1].map(s =>
      enHueso('cabeza', luz(sp(0.018, 14, 10).scale(1, 1, 0.5), '#eaf4ff', 1), s * 0.166, 1.786, -0.094),
    ),
    piloto = enHueso('torso', luz(sp(0.009, 8, 6), '#ff2a1a', 5), 0.135, 1.764, 0.215),
    pantallas = [
      enHueso('torso', luz(caja(0.042, 0.018, 0.003, 0.3, 12, 8), '#4fd8ff', 1.4), -0.022, 1.31, -0.208),
      enHueso('antebrazoI', luz(caja(0.003, 0.036, 0.024, 0.3, 12, 8), '#4fd8ff', 1.4), -0.296, 1.02, 0),
    ];
  // Llamas del jetpack
  const jet = new T.Group();
  for (const s of [1, -1])
    for (const [r, l, c, k] of [
      [0.04, 0.75, '#2a6cff', 4],
      [0.022, 0.42, '#dcecff', 6],
    ]) {
      const m = new T.Mesh(
        new T.ConeGeometry(r, l, 14, 1, true).rotateX(Math.PI).translate(0, -l / 2, 0),
        fm(new T.Color(c).multiplyScalar(k)),
      );
      m.position.x = s * 0.095;
      jet.add(m);
    }
  enHueso('torso', jet, 0, 0.905, 0.205);
  // ---- Lanzador: la boca está en (0, 0.02, -0.56) ----
  const hacerLanzador = () => {
    const g = new T.Group(),
      cuerpo = new T.Mesh(
        geo([
          [caja(0.03, 0.045, 0.165, 0.3), OSCURO],
          [caja(0.026, 0.026, 0.2, 0.35), BLANCO, 0, 0.034, -0.09],
          [caja(0.031, 0.008, 0.1, 0.4), NARANJA, 0, 0.012, 0.03],
          [cy(0.015, 0.015, 0.26, 16), METAL, 0, 0.02, -0.4, Math.PI / 2],
          [cy(0.025, 0.022, 0.075, 16), OSCURO, 0, 0.02, -0.515, Math.PI / 2],
          [cy(0.024, 0.024, 0.24, 16), GRIS, 0, -0.03, -0.27, Math.PI / 2],
          [cy(0.026, 0.026, 0.03, 16), OSCURO, 0, -0.03, -0.385, Math.PI / 2],
          [caja(0.014, 0.014, 0.09, 0.4), GRIS, 0, 0.01, 0.2],
          [caja(0.018, 0.055, 0.03, 0.35), OSCURO, 0, -0.012, 0.275],
          [caja(0.015, 0.052, 0.021, 0.45), GOMA, 0, -0.085, 0.075, -0.3],
          [caja(0.019, 0.03, 0.055, 0.45), GOMA, 0, -0.065, -0.2],
          [cy(0.019, 0.019, 0.13, 16), OSCURO, 0, 0.092, -0.02, Math.PI / 2],
          [caja(0.008, 0.016, 0.03, 0.3), GRIS, 0, 0.068, -0.02],
          [cy(0.015, 0.015, 0.004, 16), '#3a7fd0', 0, 0.092, 0.047, Math.PI / 2],
        ]),
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.45 }),
      ),
      aros = luz(
        geo([-0.31, -0.345, -0.38].map(z => [new T.TorusGeometry(0.02, 0.0055, 8, 20), '#fff', 0, 0.02, z])),
        '#ff5a3a',
        2.5,
      ),
      fuego = new T.Mesh(
        geo([
          [new T.ConeGeometry(0.05, 0.34, 10, 1, true).rotateX(-Math.PI / 2), '#fff', 0, 0.02, -0.72],
          [new T.ConeGeometry(0.11, 0.1, 8, 1, true).rotateX(-Math.PI / 2), '#fff', 0, 0.02, -0.59],
          [sp(0.04, 10, 8), '#fff', 0, 0.02, -0.57],
        ]),
        fm(new T.Color('#ff8a4a').multiplyScalar(7)),
      );
    fuego.visible = false;
    fuego.material.side = T.DoubleSide;
    g.add(cuerpo, aros, fuego);
    g.userData = { aros, fuego };
    return g;
  };
  const lanzador = hacerLanzador(),
    lanzador1 = hacerLanzador();
  man.add(lanzador);
  scene.add(man);
  const mTelaPrimera = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  // En primera persona solo se ven el lanzador y los antebrazos
  const manga = (mano, codo) => {
    const a = V(...mano),
      d = V(...codo).sub(a),
      l = d.length(),
      m = new T.Matrix4().compose(a, new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)),
      en = (g, y) => g.translate(0, y, 0).applyMatrix4(m);
    return [
      [en(caja(0.032, 0.05, 0.045, 0.55), 0), OSCURO],
      [en(caja(0.022, 0.032, 0.049, 0.5), 0.012), GRIS],
      [en(cy(0.047, 0.043, 0.05, 20), 0.06), OSCURO],
      [en(tor(0.049, 0.011, 24), 0.09), METAL],
      [en(cy(0.068, 0.048, l - 0.09, 20), 0.09 + (l - 0.09) / 2), BLANCO],
      [en(tor(0.0535, 0.006, 24), 0.2), NARANJA],
    ];
  };
  lanzador1.add(
    new T.Mesh(
      geo([...manga([0.005, -0.085, 0.085], [0.13, -0.36, 0.5]), ...manga([-0.015, -0.085, -0.2], [-0.3, -0.42, 0.22])]),
      mTelaPrimera,
    ),
  );
  lanzador1.visible = false;
  lanzador1.traverse(o => (o.frustumCulled = false));
  scene.add(lanzador1);
  Object.assign(man.userData, { tira, faros, piloto, pantallas });
  return { man, jet, huesos, HUESOS, lanzador, lanzador1, manchaTraje };
})();
