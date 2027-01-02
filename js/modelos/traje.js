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
  const caja = (rx, ry, rz, e = 0.35, a = 18, b = 10) => {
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
  const juntar = () => ({ p: [], n: [], c: [], u: [], q: [], si: [], sw: [], ix: [], i2: [] });
  // Aspereza y metal de cada color de las piezas rígidas
  const acabado = {
      [BLANCO]: [0.34, 0],
      [GRIS]: [0.5, 0.15],
      [OSCURO]: [0.6, 0.05],
      [GOMA]: [0.9, 0],
      [NARANJA]: [0.42, 0],
      [METAL]: [0.3, 1],
    },
    polvoEn = y => ss(0.62, 0.04, y);
  // q: aspereza, metal y cuánto polvo del suelo recoge · nombre: para la luz ya calculada
  const cerrar = (d, m, nombre, fija) => {
    const g = new T.BufferGeometry();
    for (const [k, v, t] of [
      ['position', d.p, 3],
      ['normal', d.n, 3],
      ['color', d.c, 3],
      ['uv', d.u, 2],
      ['acaT', d.q, 3],
      ...(fija ? [] : [['skinWeight', d.sw, 4]]),
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(v, t));
    FORJA.aligera(g, d.ix, d.i2, 0);
    const ao = FORJA.ocluye(g, nombre) || new Uint8Array(d.p.length / 3).fill(255);
    g.setAttribute('oclu', new T.BufferAttribute(ao, 1, true));
    if (fija) return new T.Mesh(g, m);
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(d.si, 4));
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
    const [as, me] = acabado[hex] || [0.5, 0],
      Q = g.attributes.position,
      N_ = g.attributes.normal;
    for (let q = 0; q < n; q++) {
      const ax = Math.abs(N_.getX(q)),
        ay = Math.abs(N_.getY(q)),
        az = Math.abs(N_.getZ(q));
      // Coordenadas en metros, mirando por el eje que más se parece a la normal
      if (ay > ax && ay > az) d.u.push(Q.getX(q), Q.getZ(q));
      else if (ax > az) d.u.push(Q.getZ(q), Q.getY(q));
      else d.u.push(Q.getX(q), Q.getY(q));
      d.q.push(as, me, polvoEn(Q.getY(q)));
      d.c.push(k.r, k.g, k.b);
      d.si.push(i, 0, 0, 0);
      d.sw.push(1, 0, 0, 0);
    }
    g.computeBoundingSphere();
    for (let q = 0; q < (g.index ? g.index.count : n); q++) {
      const v = b + (g.index ? g.index.array[q] : q);
      d.ix.push(v);
      if (g.boundingSphere.radius > 0.019) d.i2.push(v);
    }
  };
  // Tubo de tela de arriba abajo. perfil(y) → [rx, rz, x, z]; peso(y) → [hueso, hueso, parte del segundo]; arruga(y, ángulo) en metros
  const tubo = (d, y0, y1, perfil, peso, tono, arruga, seg = 24, polvo = polvoEn) => {
    const n = Math.round(Math.abs(y1 - y0) / 0.007),
      vuelta = (perfil((y0 + y1) / 2)[0] + perfil((y0 + y1) / 2)[1]) * Math.PI,
      g = new T.BufferGeometry(),
      p = [],
      ix = [],
      b = d.p.length / 3;
    for (let i = 0; i <= n; i++) {
      const y = y0 + ((y1 - y0) * i) / n,
        [rx, rz, x, z] = perfil(y),
        [h1, h2, w] = peso(y);
      // La primera columna se repite al final para cerrar las coordenadas de la tela
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * 2 * Math.PI,
          r = arruga(y, a),
          k = color(tono(y, a));
        p.push(x + Math.cos(a) * (rx + r), y, z + Math.sin(a) * (rz + r));
        d.u.push((j / seg) * vuelta, y);
        d.q.push(0.88, 0, polvo(y));
        d.c.push(k.r, k.g, k.b);
        d.si.push(nombres.indexOf(h1), nombres.indexOf(h2), 0, 0);
        d.sw.push(1 - w, w, 0, 0);
        if (i < n && j < seg) {
          const q = i * (seg + 1) + j,
            e = q + seg + 1;
          if (y1 < y0) ix.push(q, q + 1, e, q + 1, e + 1, e);
          else ix.push(q, e, q + 1, q + 1, e, e + 1);
        }
      }
    }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    const N_ = g.attributes.normal;
    for (let i = 0; i <= n; i++) {
      const q = i * (seg + 1),
        v = V()
          .fromBufferAttribute(N_, q)
          .add(V().fromBufferAttribute(N_, q + seg))
          .normalize();
      for (const k of [q, q + seg]) N_.setXYZ(k, v.x, v.y, v.z);
    }
    for (const v of p) d.p.push(v);
    for (const v of g.attributes.normal.array) d.n.push(v);
    for (const v of ix) d.ix.push(b + v);
    // Versión ligera: una de cada dos filas y columnas
    for (let i = 0; i < n; i += 2)
      for (let j = 0; j < seg; j += 2) {
        const q = b + i * (seg + 1) + j,
          e = b + Math.min(n, i + 2) * (seg + 1) + j;
        if (y1 < y0) d.i2.push(q, q + 2, e, q + 2, e + 2, e);
        else d.i2.push(q, e, q + 2, q + 2, e, e + 2);
      }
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
  // Guante con los dedos doblados para sujetar el lanzador. La muñeca está en (x, y) y la mano cae hacia abajo
  const guante = (d, s, hBrazo, hMano, x, y) => {
    const g = (f, c, a, b, e, ...q) => pieza(d, f, c, hMano, x + s * a, y + b, e, ...q);
    pieza(d, new T.TorusGeometry(0.05, 0.011, 10, 24).rotateX(Math.PI / 2), METAL, hBrazo, x, y + 0.015, 0);
    for (let i = 0; i < 10; i++)
      pieza(
        d,
        cy(0.0035, 0.0035, 0.004, 6),
        OSCURO,
        hBrazo,
        x + Math.cos(i * 0.628) * 0.0605,
        y + 0.015,
        Math.sin(i * 0.628) * 0.0605,
        0,
        -i * 0.628,
        Math.PI / 2,
      );
    g(cy(0.046, 0.042, 0.05, 18), OSCURO, 0, -0.015, 0);
    g(new T.TorusGeometry(0.0435, 0.0045, 8, 24).rotateX(Math.PI / 2), GRIS, 0, -0.03, 0);
    g(caja(0.024, 0.045, 0.043, 0.55), OSCURO, 0, -0.065, 0);
    // Protección de los nudillos
    g(caja(0.011, 0.024, 0.037, 0.5), GRIS, 0.021, -0.054, 0);
    g(caja(0.009, 0.0075, 0.038, 0.5), NARANJA, 0.0235, -0.085, 0);
    for (let i = 0; i < 4; i++) {
      const z = -0.032 + i * 0.0212;
      g(sp(0.0135, 12, 8), OSCURO, 0.004, -0.099, z);
      g(new T.CapsuleGeometry(0.0115, 0.026, 4, 12), OSCURO, -0.005, -0.115, z, 0, 0, -s * 0.35);
      g(caja(0.004, 0.011, 0.0085, 0.5, 12, 8), GRIS, 0.0055, -0.113, z, 0, 0, -s * 0.35);
      g(new T.CapsuleGeometry(0.0108, 0.024, 4, 12), OSCURO, -0.03, -0.136, z, 0, 0, -s * 1.5);
      g(caja(0.0035, 0.0105, 0.008, 0.5, 12, 8), GRIS, -0.029, -0.1465, z, 0, 0, -s * 1.5);
      g(new T.CapsuleGeometry(0.01, 0.014, 4, 12), OSCURO, -0.05, -0.123, z, 0, 0, -s * 2.7);
    }
    g(new T.CapsuleGeometry(0.0125, 0.045, 4, 12), OSCURO, -0.022, -0.08, -0.046, 0.5, 0, -s * 0.5);
    g(caja(0.0045, 0.013, 0.009, 0.5, 12, 8), GRIS, -0.022, -0.082, -0.059, 0.5, 0, -s * 0.5);
  };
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
    guante(duro, s, 'antebrazo' + L, 'mano' + L, B, 0.92);
  }
  // Parches e insignias: trozos de la misma superficie, un poco por fuera, con el dibujo de las calcas de la nave
  const parches = juntar();
  const parche = ([u, v, w, h], hueso, punto, n = 8) => {
    const b = parches.p.length / 3,
      i = nombres.indexOf(hueso);
    for (let q = 0; q <= n; q++)
      for (let k = 0; k <= n; k++) {
        const [p, m] = punto(q / n, k / n);
        parches.p.push(...p);
        parches.n.push(...m);
        parches.c.push(1, 1, 1);
        parches.u.push((u + (w * q) / n) / 1024, (v + (h * k) / n) / 512);
        parches.q.push(0.75, 0, 0);
        parches.si.push(i, 0, 0, 0);
        parches.sw.push(1, 0, 0, 0);
        if (q < n && k < n) {
          const e = b + q * (n + 1) + k;
          for (const ix of [parches.ix, parches.i2]) ix.push(e, e + 1, e + n + 1, e + 1, e + n + 2, e + n + 1);
        }
      }
  };
  const EMB = [457, 5, 146, 146],
    MATR = [0, 0, 440, 156],
    NUM = [612, 4, 180, 150];
  // En una esfera aplastada (centro, semiejes): a lo largo del ángulo g y de la altura
  const enEsfera = (c, e, g, y, an, al) => (q, k) => {
    const a = g + (q - 0.5) * an,
      b = y - (k - 0.5) * al,
      n = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
    return [n.map((v, i) => c[i] + v * e[i] * 1.004), n];
  };
  for (const s of [1, -1]) parche(NUM, 'cabeza', enEsfera([0, 1.722, 0.008], [0.168, 0.174, 0.182], s * 2.15, 0.5, 0.42, 0.34));
  // Espalda de la mochila y placa del pecho
  const enPlano_ = (x, y, z, w, h, cara) => (q, k) => [
    [x + cara * (q - 0.5) * w, y - (k - 0.5) * h, z],
    [0, 0, cara],
  ];
  parche(MATR, 'torso', enPlano_(0, 1.556, 0.2692, 0.116, 0.041, 1), 1);
  parche(EMB, 'torso', enPlano_(0.112, 1.3, 0.2962, 0.056, 0.056, 1), 1);
  parche(EMB, 'torso', enPlano_(-0.112, 1.3, 0.2962, 0.056, 0.056, 1), 1);
  // ---- Materiales ----
  // Trama y pliegues de la tela, arañazos de las piezas, polvo del mundo en las piernas y luz del cielo ya calculada
  const manchaTraje = { value: new T.Color('#8a7a5c') },
    telaT = new T.TextureLoader().load(TEXMETAL.tela);
  telaT.wrapS = telaT.wrapT = T.RepeatWrapping;
  telaT.anisotropy = 4;
  const vestir = (m, tex, altura, color) => {
    m.defines = { ...m.defines, NIVELF: 2 };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { polvoT: manchaTraje, telaT: { value: tex } });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 acaT;attribute float oclu;varying vec3 vAT;varying vec2 vT;varying float vOc;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAT=acaT;vT=uv;vOc=oclu;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <bumpmap_pars_fragment>',
          `#include <bumpmap_pars_fragment>
uniform vec3 polvoT;uniform sampler2D telaT;varying vec3 vAT;varying vec2 vT;varying float vOc;
float altT(vec2 p){${altura}}
vec3 bultoT(vec3 n,float cara){vec2 a=dFdx(vT),b=dFdy(vT);float h=altT(vT);vec2 e=vec2(altT(vT+a)-h,altT(vT+b)-h);vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition),r1=cross(y,n),r2=cross(n,x);float d=dot(x,r1)*cara;return normalize(abs(d)*n-sign(d)*(e.x*r1+e.y*r2));}`,
        )
        .replace('#include <color_fragment>', `#include <color_fragment>\nfloat asT=vAT.x,meT=vAT.y;${color}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(asT,.05,1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=meT;')
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n#if NIVELF>0\nnormal=bultoT(normal,faceDirection);\n#endif',
        )
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=vOc;reflectedLight.directDiffuse*=.5+.5*vOc;reflectedLight.indirectSpecular*=saturate(pow(saturate(dot(geometryNormal,geometryViewDir))+vOc,exp2(-16.*material.roughness-1.))-1.+vOc);',
        );
    };
    m.customProgramCacheKey = () => altura;
    forjados.push(m);
    return m;
  };
  const mTela = vestir(
      new T.MeshStandardMaterial({ vertexColors: true }),
      telaT,
      `float h=texture2D(telaT,p*vec2(2.3,1.7)).g*.0062;
#if NIVELF>1
h+=texture2D(telaT,p*vec2(5.1,6.3)).g*.001+texture2D(telaT,p*21.).r*.00042;
#endif
return h;`,
      `vec3 tr=texture2D(telaT,vT*21.).rgb,pg=texture2D(telaT,vT*vec2(2.3,1.7)).rgb,ma=texture2D(telaT,vT*1.3+.37).rgb;
diffuseColor.rgb*=(.76+.38*tr.r)*(.86+.2*pg.g)*mix(vec3(1),vec3(.8,.75,.68),smoothstep(.45,.8,ma.b)*.7);
diffuseColor.rgb=mix(diffuseColor.rgb,polvoT*.75,clamp(vAT.z*(.25+.75*smoothstep(.25,.75,ma.b*.6+pg.g*.5))*.75,0.,.6));asT=.82+.16*tr.r;`,
    ),
    mDuro = vestir(
      new T.MeshStandardMaterial({ vertexColors: true }),
      texGrano,
      `return texture2D(telaT,p*9.).b*.00012;`,
      `vec3 gr=texture2D(telaT,vT*3.1).rgb;float ra=smoothstep(.6,.9,gr.r);diffuseColor.rgb*=.82+.26*gr.g;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.5+.16,ra*.5*(1.-meT));
asT+=(gr.g-.5)*.34+ra*.12;float poT=clamp(vAT.z*(.3+.7*gr.g)*.8,0.,.6);diffuseColor.rgb=mix(diffuseColor.rgb,polvoT*.75,poT);asT=mix(asT,.95,poT);meT*=1.-poT;`,
    ),
    // Visor: cristal con una capa de oro; refleja el cielo y guarda alguna huella
    visor = new T.MeshStandardMaterial({
      color: '#dba55a',
      roughness: 1,
      metalness: 1,
      envMapIntensity: 1.5,
      roughnessMap: texGrano,
    });
  visor.onBeforeCompile = s => {
    s.uniforms.Up = U.Up;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 Up;')
      // El suelo se refleja más oscuro que el horizonte
      .replace(
        '#include <aomap_fragment>',
        'float abV=dot(reflect(-normalize(vViewPosition),normal),(viewMatrix*vec4(Up,0.)).xyz);reflectedLight.indirectSpecular*=mix(.2,1.,smoothstep(-.16,.02,abV));',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'vec3 huV=texture2D(roughnessMap,vRoughnessMapUv*vec2(1.6,.8)).rgb;float roughnessFactor=.045+.16*smoothstep(.45,.9,huV.g)+.1*smoothstep(.75,1.,huV.r);',
      )
      // El borde refleja casi sin color, como las capas finas de metal
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor*.72,vec3(.85,.8,.95),pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*.6);',
      );
  };
  const esq = new T.Skeleton(nombres.map(n => huesos[n]));
  man.updateMatrixWorld(true);
  esq.calculateInverses();
  const mParche = new T.MeshStandardMaterial({
    map: NAVE.calcas,
    roughness: 0.75,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const m of [cerrar(tela, mTela, 'tela'), cerrar(duro, mDuro, 'duro'), cerrar(parches, mParche, 'parches')]) {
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
  // Faro: la lámpara en el centro, el reflector alrededor y el borde oscuro
  const gFaro = sp(0.018, 20, 14)
      .rotateX(Math.PI / 2)
      .scale(1, 1, 0.5),
    cF = gFaro.attributes.position;
  gFaro.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      [...Array(cF.count)].flatMap((_, i) => {
        const q = Math.hypot(cF.getX(i), cF.getY(i)) / 0.018,
          k = q < 0.3 ? 1.3 : 0.16 + 0.5 * Math.abs(Math.sin(q * 9)) * (1 - ss(0.75, 0.95, q));
        return [k, k, k];
      }),
      3,
    ),
  );
  const faros = [1, -1].map(s => {
      const m = luz(gFaro, '#eaf4ff', 1);
      m.material.vertexColors = true;
      return enHueso('cabeza', m, s * 0.166, 1.786, -0.094);
    }),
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
  // Metal anodizado, cerámica blanca y goma. Los cantos se gastan hasta el metal
  const armas3 = (() => {
    const F = FORJA,
      H = Math.PI / 2,
      d = F.malla(1 / 1.9, 0.009),
      gasta = (k, e) => ({ c: k.c, a: [k.a[0], k.a[1], e, k.a[3]] }),
      AN = F.ac(['#3b4046', 0.44, 0.7]),
      CE = F.ac(['#c3c3bc', 0.4, 0]),
      NA = F.ac(['#c9430f', 0.42, 0]),
      GO = F.ac(['#1d1f21', 0.85, 0]),
      AC = F.ac(['#8f9296', 0.28, 1]),
      HU = F.ac('hueco'),
      PAN = F.ac(['#3fd0ff', 0.2, 0], { luz: LUZ.pantalla });
    // Bloque con bisel cuyos cantos llevan desgaste: cada cara es una rejilla de 4 × 4 puntos
    const bloque = (k, x, y, z, w, h, l, b = 0.0022, giro = 0, e = 1) => {
      const m = F.marca(d),
        t = [w / 2, h / 2, l / 2],
        q = Math.min(0.004, Math.min(w, h, l) * 0.16);
      for (let c = 0; c < 3; c++)
        for (const s of [1, -1]) {
          const u = (c + 1) % 3,
            v = (c + 2) % 3,
            ej = c2 => [-t[c2] + b, -t[c2] + b + q, t[c2] - b - q, t[c2] - b],
            U_ = ej(u),
            W_ = ej(v),
            n = [0, 0, 0];
          n[c] = s;
          F.red(
            d,
            U_.map(a =>
              W_.map(r => {
                const p = [0, 0, 0];
                p[c] = s * t[c];
                p[u] = a;
                p[v] = r;
                return p;
              }),
            ),
            { f: (i, j) => gasta(k, i % 3 && j % 3 ? 0 : e), n: () => n, rev: s < 0 },
          );
        }
      F.poner(d, F.caja(w, h, l, b), gasta(k, e), 0, 0, 0, 0, 0, 0, 0.9995, 0.9995, 0.9995);
      F.mover(d, m, new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(giro, 0, 0)), V(1, 1, 1)));
    };
    // Cuerpo de revolución con los cantos gastados
    const giro = (k, perfil, seg, y, e = 1) => {
      const p = [];
      perfil.forEach((a, i) => {
        p.push([...a, e]);
        const s = perfil[i + 1];
        if (!s) return;
        const l = Math.hypot(s[0] - a[0], s[1] - a[1]);
        if (l > 0.008)
          for (const t of [0.0025 / l, 1 - 0.0025 / l]) p.push([a[0] + (s[0] - a[0]) * t, a[1] + (s[1] - a[1]) * t, 0]);
      });
      const m = new Map(p.map(a => [a[0] + '|' + a[1], a[2]]));
      F.torno(
        d,
        p.map(a => [a[0], a[1]]),
        seg,
        (z, r) => gasta(typeof k == 'function' ? k(z, r) : k, m.get(z + '|' + r)),
        { y },
      );
    };
    const pon = (g, k, ...x) => F.poner(d, g, k, ...x);
    // Cajón de mecanismos, carcasa superior y sus rejillas
    bloque(AN, 0, -0.008, 0.025, 0.05, 0.062, 0.31);
    bloque(CE, 0, 0.037, -0.075, 0.046, 0.042, 0.4, 0.006);
    bloque(CE, 0, 0.03, 0.13, 0.05, 0.03, 0.05, 0.005);
    for (let i = 0; i < 6; i++) {
      pon(F.caja(0.0475, 0.02, 0.006, 0.0008), HU, 0, 0.038, -0.245 + i * 0.0125, 0.45);
      pon(bx(0.0482, 0.0235, 0.0012), gasta(AN, 1), 0, 0.038, -0.2405 + i * 0.0125, 0.45);
    }
    // Costados: tapas atornilladas, franja de color y mando selector
    for (const s of [1, -1]) {
      bloque(NA, s * 0.0238, 0.0285, 0.005, 0.0025, 0.011, 0.19, 0.0008);
      bloque(AN, s * 0.0262, -0.006, 0.06, 0.004, 0.042, 0.1, 0.0014);
      bloque(AN, s * 0.0262, -0.004, -0.065, 0.004, 0.036, 0.085, 0.0014);
      for (const [y, z] of [
        [0.01, 0.1],
        [0.01, 0.018],
        [-0.022, 0.1],
        [-0.022, 0.018],
        [0.009, -0.03],
        [0.009, -0.1],
        [-0.017, -0.03],
        [-0.017, -0.1],
      ]) {
        pon(cy(0.0032, 0.0032, 0.002, 10), gasta(AC, 0.5), s * 0.0288, y, z, 0, 0, H);
        pon(cy(0.0016, 0.0016, 0.0022, 5), HU, s * 0.0289, y, z, 0, 0, H);
      }
      pon(cy(0.009, 0.009, 0.004, 20), gasta(AC, 0.6), s * 0.029, -0.006, 0.06, 0, 0, H);
      pon(bx(0.005, 0.0035, 0.018), NA, s * 0.031, -0.003, 0.055, 0.5);
      // Raíles que abrazan las bobinas
      for (const y of [0.046, -0.006]) bloque(AN, s * 0.018, y, -0.365, 0.007, 0.007, 0.2, 0.0012);
    }
    // Cañón: bobinas, tubo con colores de recalentado y bocacha con ventanas
    giro(
      AN,
      [
        [-0.27, 0.012],
        [-0.27, 0.029],
        [-0.29, 0.029],
        [-0.29, 0.016],
      ].reverse(),
      24,
      0.02,
    );
    giro(
      z => (z < -0.47 ? F.ac(['#6a5a78', 0.3, 1]) : z < -0.44 ? F.ac(['#8a6a45', 0.3, 1]) : AC),
      [
        [-0.5, 0.0145],
        [-0.47, 0.0146],
        [-0.4701, 0.0146],
        [-0.44, 0.0147],
        [-0.4401, 0.0147],
        [-0.28, 0.015],
      ],
      22,
      0.02,
      0,
    );
    for (const z of [-0.3275, -0.3625])
      giro(
        AC,
        [
          [z + 0.006, 0.014],
          [z + 0.006, 0.0225],
          [z - 0.006, 0.0225],
          [z - 0.006, 0.014],
        ].reverse(),
        22,
        0.02,
      );
    giro(
      AN,
      [
        [-0.41, 0.014],
        [-0.41, 0.026],
        [-0.395, 0.026],
        [-0.395, 0.014],
      ],
      22,
      0.02,
    );
    giro(
      AN,
      [
        [-0.535, 0.0105],
        [-0.558, 0.0135],
        [-0.56, 0.0165],
        [-0.557, 0.0215],
        [-0.545, 0.0235],
        [-0.53, 0.0235],
        [-0.5295, 0.0195],
        [-0.522, 0.0195],
        [-0.5215, 0.0235],
        [-0.512, 0.0235],
        [-0.5115, 0.0195],
        [-0.504, 0.0195],
        [-0.5035, 0.0235],
        [-0.49, 0.0235],
        [-0.478, 0.0185],
        [-0.478, 0.014],
      ],
      26,
      0.02,
    );
    giro(
      HU,
      [
        [-0.45, 0],
        [-0.45, 0.0095],
        [-0.536, 0.0105],
      ].map(a => a),
      18,
      0.02,
      0,
    );
    for (let i = 0; i < 6; i++)
      F.en(d, 0, 0.02, -0.517, 0, 0, i * 1.047, () => pon(bx(0.005, 0.006, 0.03), gasta(AN, 1), 0.0212));
    // Depósito de plasma bajo el cañón, con abrazaderas, válvula y latiguillo
    giro(
      CE,
      [
        [-0.39, 0],
        [-0.39, 0.012],
        [-0.38, 0.0205],
        [-0.365, 0.023],
        [-0.165, 0.023],
        [-0.15, 0.018],
        [-0.15, 0],
      ],
      26,
      -0.03,
      0.35,
    );
    for (const z of [-0.35, -0.185])
      giro(
        AN,
        [
          [z + 0.007, 0.022],
          [z + 0.007, 0.0262],
          [z - 0.007, 0.0262],
          [z - 0.007, 0.022],
        ].reverse(),
        26,
        -0.03,
      );
    giro(
      NA,
      [
        [-0.3, 0.0228],
        [-0.3, 0.0234],
        [-0.285, 0.0234],
        [-0.285, 0.0228],
      ],
      26,
      -0.03,
      0,
    );
    giro(
      F.ac('laton'),
      [
        [-0.405, 0],
        [-0.405, 0.006],
        [-0.398, 0.007],
        [-0.39, 0.007],
      ],
      12,
      -0.03,
      0,
    );
    bloque(AN, 0, -0.005, -0.36, 0.012, 0.03, 0.016, 0.0014);
    bloque(AN, 0, -0.005, -0.185, 0.03, 0.03, 0.03, 0.002);
    pon(
      F.tubo(
        [
          [0.012, -0.03, -0.395],
          [0.024, -0.026, -0.4],
          [0.032, -0.012, -0.37],
          [0.031, -0.008, -0.25],
          [0.029, -0.004, -0.14],
          [0.024, 0, -0.1],
        ],
        0.0038,
        8,
        30,
      ),
      F.ac('cable'),
    );
    pon(
      F.tubo(
        [
          [-0.02, -0.014, -0.17],
          [-0.03, -0.016, -0.14],
          [-0.03, -0.018, -0.1],
          [-0.024, -0.02, -0.08],
        ],
        0.003,
        8,
        14,
      ),
      F.ac('laton'),
    );
    // Empuñadura delantera con estrías
    bloque(GO, 0, -0.072, -0.2, 0.03, 0.044, 0.086, 0.007, 0, 0);
    for (let i = 0; i < 7; i++) pon(F.caja(0.0325, 0.03, 0.006, 0.0022), GO, 0, -0.074, -0.233 + i * 0.011);
    // Empuñadura, gatillo y guardamonte
    F.en(d, 0, -0.078, 0.073, -0.3, 0, 0, () => {
      bloque(GO, 0, 0, 0, 0.029, 0.1, 0.04, 0.007, 0, 0);
      for (let i = 0; i < 6; i++) pon(F.caja(0.0315, 0.0055, 0.0415, 0.002), GO, 0, -0.035 + i * 0.011, 0);
      bloque(AN, 0, -0.052, 0.001, 0.031, 0.007, 0.043, 0.002);
    });
    pon(
      F.tubo(
        [
          [0, -0.038, -0.01],
          [0, -0.062, -0.006],
          [0, -0.07, 0.02],
          [0, -0.068, 0.045],
        ],
        0.0032,
        8,
        16,
      ),
      gasta(AN, 0.7),
    );
    bloque(AC, 0, -0.049, 0.027, 0.006, 0.022, 0.006, 0.0014, 0.35);
    // Célula de energía, con su indicador
    bloque(AN, 0, -0.062, -0.058, 0.036, 0.062, 0.062, 0.003, 0.1);
    bloque(NA, 0, -0.0935, -0.061, 0.037, 0.006, 0.0625, 0.0014, 0.1);
    for (const s of [1, -1])
      for (let i = 0; i < 4; i++)
        pon(bx(0.0012, 0.0045, 0.03), i < 3 ? PAN : HU, s * 0.0182, -0.048 - i * 0.0085, -0.0575 - i * 0.0008, 0.1);
    // Raíl superior, visor óptico y pantalla de munición
    for (let i = 0; i < 19; i++) pon(F.caja(0.021, 0.0055, 0.0095, 0.0012), gasta(AN, 0.75), 0, 0.0625, -0.255 + i * 0.0165);
    bloque(AN, 0, 0.0595, -0.107, 0.016, 0.004, 0.31, 0.0008);
    for (const z of [-0.055, 0.012]) bloque(AN, 0, 0.073, z, 0.02, 0.018, 0.014, 0.0016);
    giro(
      AN,
      [
        [-0.098, 0.0205],
        [-0.1, 0.0235],
        [-0.06, 0.0235],
        [-0.045, 0.0175],
        [0.008, 0.0175],
        [0.02, 0.0195],
        [0.046, 0.0195],
        [0.046, 0.0155],
        [0.036, 0.0155],
      ],
      24,
      0.1,
    );
    giro(
      HU,
      [
        [-0.07, 0.0195],
        [-0.1, 0.0205],
      ],
      24,
      0.1,
      0,
    );
    giro(
      F.ac(['#1a3550', 0.04, 0.9]),
      [
        [-0.086, 0.0203],
        [-0.09, 0.014],
        [-0.092, 0],
      ].reverse(),
      24,
      0.1,
      0,
    );
    giro(
      F.ac(['#31204a', 0.04, 0.9]),
      [
        [0.038, 0.0155],
        [0.041, 0.008],
        [0.042, 0],
      ],
      24,
      0.1,
      0,
    );
    pon(cy(0.0085, 0.0085, 0.014, 20), gasta(AN, 0.5), 0, 0.123, -0.018);
    pon(cy(0.0085, 0.0085, 0.014, 20), gasta(AN, 0.5), 0.0235, 0.1, -0.018, 0, 0, H);
    bloque(AN, 0, 0.055, 0.122, 0.04, 0.026, 0.02, 0.003, -0.35);
    pon(bx(0.03, 0.016, 0.001), HU, 0, 0.0585, 0.1322, -0.35);
    for (const [x, w] of [
      [-0.0085, 0.009],
      [0.0035, 0.009],
    ])
      pon(bx(w, 0.011, 0.001), PAN, x, 0.0585, 0.1327, -0.35);
    // Culata plegable
    for (const y of [0.018, -0.022]) bloque(AC, 0, y, 0.215, 0.011, 0.011, 0.09, 0.0016);
    bloque(AN, 0, -0.012, 0.262, 0.03, 0.098, 0.018, 0.004);
    bloque(GO, 0, -0.014, 0.28, 0.033, 0.112, 0.022, 0.006, 0, 0);
    for (let i = 0; i < 6; i++) pon(F.caja(0.034, 0.005, 0.0235, 0.0015), GO, 0, -0.056 + i * 0.017, 0.2805);
    const geoL = F.cerrar(d, 'lanzador'),
      luces = new Float32Array([0, 0, 0, 0, 0, 0, 2.2, 0]);
    // Rótulos en los costados
    const r = F.malla(),
      uc = [];
    for (const s of [1, -1])
      for (const [[u, v, w, h], y, z, l] of [
        [[0, 0, 440, 156], 0.043, 0.005, 0.05],
        [[457, 5, 146, 146], 0.043, -0.065, 0.019],
        [[600, 240, 400, 28], -0.0008, 0.06, 0.07],
      ]) {
        const a = l / 2,
          b = (l * h) / w / 2,
          x = s * (y > 0.04 ? 0.0233 : 0.0284);
        F.red(
          r,
          [
            [
              [x, y + b, z + s * a],
              [x, y - b, z + s * a],
            ],
            [
              [x, y + b, z - s * a],
              [x, y - b, z - s * a],
            ],
          ],
          { f: { c: [1, 1, 1], a: [0.45, 0, 0, 0] }, n: () => [s, 0, 0], rev: false },
        );
        uc.push(u / 1024, v / 512, u / 1024, (v + h) / 512, (u + w) / 1024, v / 512, (u + w) / 1024, (v + h) / 512);
      }
    const geoR = F.cerrar(r, 'rotulos');
    geoR.setAttribute('uvc', new T.Float32BufferAttribute(uc, 2));
    return {
      geoL,
      geoR,
      mL: matForja(NAVE.lz, { uso: true, rel: 0.16, luces }),
      mR: matForja(NAVE.lz, { uso: true, rel: 0.1, calcas: NAVE.calcas, luces }),
    };
  })();
  const hacerLanzador = () => {
    const g = new T.Group(),
      cuerpo = new T.Mesh(armas3.geoL, armas3.mL),
      rotulos = new T.Mesh(armas3.geoR, armas3.mR),
      aros = luz(
        geo([-0.31, -0.345, -0.38].map(z => [new T.TorusGeometry(0.0185, 0.0045, 8, 24), '#fff', 0, 0.02, z])),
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
    g.add(cuerpo, rotulos, aros, fuego);
    g.userData = { aros, fuego };
    return g;
  };
  const lanzador = hacerLanzador(),
    lanzador1 = hacerLanzador();
  man.add(lanzador);
  scene.add(man);
  // En primera persona solo se ven el lanzador, los guantes y los antebrazos, puestos como en tercera persona
  {
    const t1 = juntar(),
      d1 = juntar();
    for (const [s, mun, pal, codo] of [
      [1, V(0.03, -0.1, 0.165), V(-0.01, -0.06, 0.04), V(0.15, -0.3, 0.46)],
      [-1, V(-0.065, -0.14, -0.13), V(0.005, -0.045, -0.24), V(-0.3, -0.4, 0.16)],
    ]) {
      const y = mun.clone().sub(pal).normalize(),
        x = V(1, s < 0 ? -0.9 : 0, 0);
      x.addScaledVector(y, -x.dot(y)).normalize();
      const M = new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y)).setPosition(mun),
        a = { v: d1.p.length / 3 };
      guante(d1, s, 'antebrazoD', 'manoD', 0, 0);
      FORJA.mover(d1, a, M);
      const e = codo.clone().sub(mun),
        l = e.length(),
        b = { v: t1.p.length / 3 };
      tubo(
        t1,
        l,
        -0.012,
        curva([
          [l, 0.07, 0.075, 0, 0],
          [l * 0.55, 0.063, 0.068, 0, 0],
          [0.06, 0.05, 0.053, 0, 0],
          [-0.012, 0.045, 0.047, 0, 0],
        ]),
        () => ['antebrazoD', 'antebrazoD', 0],
        q => (q > 0.1 && q < 0.125 ? NARANJA : BLANCO),
        (q, g) =>
          0.0034 * cerca(q, 0.05, 0.05) * Math.sin(q * 150 + 1.5 * Math.sin(g * 2)) +
          0.003 * cerca(q, l * 0.7, 0.09) * Math.sin(q * 110 + 2 * Math.sin(g + s)) +
          0.0016 * Math.sin(q * 55 + g * 2),
        28,
        () => 0.06,
      );
      e.normalize();
      const x2 = V(1, 0, 0).addScaledVector(e, -e.x).normalize();
      FORJA.mover(t1, b, new T.Matrix4().makeBasis(x2, e, V().crossVectors(x2, e)).setPosition(mun));
    }
    for (let i = 2; i < d1.q.length; i += 3) d1.q[i] = 0.04;
    lanzador1.add(cerrar(t1, mTela, 'manga1', true), cerrar(d1, mDuro, 'guante1', true));
  }
  lanzador1.visible = false;
  lanzador1.traverse(o => (o.frustumCulled = false));
  scene.add(lanzador1);
  Object.assign(man.userData, { tira, faros, piloto, pantallas });
  return { man, jet, huesos, HUESOS, lanzador, lanzador1, manchaTraje };
})();
