// FLORA: árboles, rocas, cactus, cristales y cápsulas, repartidos por celdas alrededor del jugador.
// Un solo lienzo con cuatro dibujos: rama de pino, ramillete de hojas, corteza y piedra
const ATL = 512,
  atlas = document.createElement('canvas');
atlas.width = atlas.height = ATL * 2;
const ax2 = atlas.getContext('2d');
{
  const x = ax2;
  let se = 7;
  const az = () => (se = (se * 16807) % 2147483647) / 2147483647;
  // Rama de pino: un tallo y agujas finas
  x.lineCap = 'round';
  const aguja = (a, b, l, g, t) => {
    x.strokeStyle = `hsl(${92 + az() * 28},${26 + az() * 18}%,${t + 5 + az() * 20}%)`;
    x.lineWidth = 2.2 + az() * 1.6;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(a + Math.cos(g) * l, b + Math.sin(g) * l);
    x.stroke();
  };
  const tallo = (a, b, g, l, n) => {
    for (let k = 0; k < n; k++) {
      const q = k / n,
        u = a + Math.cos(g) * l * q,
        v = b + Math.sin(g) * l * q;
      for (const s of [-1, 1]) aguja(u, v, 30 + 16 * (1 - q), g + s * (0.55 + az() * 0.6), 13 + q * 14);
    }
  };
  for (let k = 0; k < 15; k++) {
    const q = k / 15;
    for (const s of [-1, 1]) tallo(256, 500 - q * 430, -Math.PI / 2 + s * (1.02 - q * 0.35), 205 * (1 - q * 0.72), 24);
  }
  tallo(256, 505, -Math.PI / 2, 470, 60);
  // Ramillete de hojas
  for (let k = 0; k < 520; k++) {
    const r = Math.sqrt(az()) * 215,
      a = az() * 6.3,
      q = k / 520;
    x.save();
    x.translate(ATL + 256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
    x.rotate(az() * 6.3);
    x.fillStyle = `hsl(${72 + az() * 32},${34 + az() * 20}%,${20 + q * 24 + az() * 9}%)`;
    x.beginPath();
    x.ellipse(0, 0, 21 + az() * 9, 8 + az() * 4, 0, 0, 6.3);
    x.fill();
    x.restore();
  }
  x.fillStyle = '#8a7a68';
  x.fillRect(0, ATL, ATL, ATL);
  x.fillStyle = '#d0d0d0';
  x.fillRect(ATL, ATL, ATL, ATL);
}
const texAtlas = new T.CanvasTexture(atlas);
texAtlas.colorSpace = T.SRGBColorSpace;
texAtlas.anisotropy = 4;
// Corteza y piedra salen de las fotos en cuanto cargan
alCargar.push(c => {
  const l = TEXTURAS.lado;
  ax2.drawImage(c, 0, 5 * l, l, l, 0, ATL, ATL, ATL);
  ax2.drawImage(c, 0, l, l, l, ATL, ATL, ATL, ATL);
  ax2.globalCompositeOperation = 'screen';
  ax2.fillStyle = '#4a4a4a';
  ax2.fillRect(ATL, ATL, ATL, ATL);
  ax2.globalCompositeOperation = 'source-over';
  texAtlas.needsUpdate = true;
});
// Ajusta un material de plantas: la cara de atrás se ilumina igual y, si se pide, se mueve con el viento
const sinCara = (m, viento = '') => {
  m.onBeforeCompile = s => {
    s.uniforms.tm = U.tm;
    s.uniforms.solz = U.solz;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float tm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + viento);
    // Las hojas dejan pasar algo de luz: la del sol y, de noche, la de la lámpara del casco
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 solz;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=-normal;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(vec3(.75,.85,.3)*solz*.55+scas[3].rgb*.1*exp(-length(vViewPosition)/45.));',
      );
  };
  m.customProgramCacheKey = () => viento;
};
Object.assign(leaf, { map: texAtlas, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.85, envMapIntensity: 1.9 });
sinCara(
  leaf,
  'float vt=max(position.y-1.5,0.)*.012;transformed.xz+=vt*vec2(sin(tm*1.1+instanceMatrix[3].x*.1+position.y),cos(tm*.9+instanceMatrix[3].z*.1));',
);
// Junta piezas con su zona del lienzo: [geometría, zona, color, matriz, centro de copa]
const planta = ps => {
  const p = [],
    n = [],
    c = [],
    u = [],
    v = V(),
    k = new T.Color();
  for (const [g0, z, col, m, centro] of ps) {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m || new T.Matrix4()),
      q = g.attributes;
    for (let i = 0; i < q.position.count; i++) {
      v.fromBufferAttribute(q.position, i);
      p.push(v.x, v.y, v.z);
      // Las hojas reciben la luz como una copa redonda, no como láminas
      if (centro)
        v.sub(centro)
          .normalize()
          .add(V(0, 0.45, 0))
          .normalize();
      else v.fromBufferAttribute(q.normal, i);
      n.push(v.x, v.y, v.z);
      k.set(col);
      const s = centro ? 0.45 + 0.55 * Math.min(1, Math.hypot(p[p.length - 3], p[p.length - 1]) / 1.3) : 1;
      c.push(k.r * s, k.g * s, k.b * s);
      const a = Math.min(0.985, Math.max(0.015, q.uv.getX(i) % 1.0001)),
        b = Math.min(0.985, Math.max(0.015, q.uv.getY(i) % 1.0001));
      u.push(((z & 1) + a) / 2, 1 - ((z >> 1) + 1 - b) / 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  return g;
};
const pieza = (x, y, z, rx, ry, rz, s = 1, t = s, w = s) =>
    new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(s, t, w)),
  // Roca: esfera deformada con ruido
  rocaGeo = (det, sem, am) => {
    const g = new T.IcosahedronGeometry(1, det),
      a = g.attributes.position,
      f = v => {
        const d = v.clone().normalize(),
          r =
            1 +
            am *
              (pn(d.x * 1.3 + sem, d.y * 1.3, d.z * 1.3, 810) * 1.5 +
                pn(d.x * 3 + sem, d.y * 3, d.z * 3, 811) * 0.7 +
                pn(d.x * 8, d.y * 8 + sem, d.z * 8, 812) * 0.25);
        return V(d.x * r * 1.15, d.y * r * 0.72, d.z * r);
      },
      v = V(),
      n = [],
      c = [],
      u = [];
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).normalize();
      const e1 = tangente(v),
        e2 = V().crossVectors(v, e1),
        q = f(v),
        m = f(v.clone().addScaledVector(e1, 0.04))
          .sub(q)
          .cross(f(v.clone().addScaledVector(e2, 0.04)).sub(q))
          .normalize();
      a.setXYZ(i, q.x, q.y, q.z);
      n.push(m.x, m.y, m.z);
      const s = 0.5 + 0.5 * ss(-0.5, 0.7, q.y);
      c.push(s, s, s);
      u.push(
        0.515 + 0.47 * Math.abs(((v.x + v.z * 0.6) * 0.5 + 1) % 1),
        0.015 + 0.47 * Math.abs((v.y * 0.55 + v.z * 0.3 + 1) % 1),
      );
    }
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    return g;
  },
  tangente = v =>
    V(v.y, -v.x, 0)
      .addScaledVector(V(0, 0, 1), Math.abs(v.z) > 0.9 ? 0 : 0.001)
      .add(Math.abs(v.z) > 0.9 ? V(1, 0, 0) : V())
      .normalize();
// lejos: la misma silueta con muchas menos láminas
const hacerPino = lejos => {
    const l = [[cy(0.03, 0.24, 8.2, 8), 2, '#9a8a78', pieza(0, 4, 0, 0, 0, 0)]];
    for (let y = 1.3, k = 0; y < 8; y += lejos ? 1.25 : 0.42 + 0.02 * k, k++)
      for (let i = 0; i < (lejos ? 5 : 6); i++) {
        const q = 1 - y / 8.6,
          r = 2.5 * q ** 0.85 + (lejos ? 0.4 : 0.25),
          a = i * 1.047 + k * 0.7,
          ca = 0.28 + 0.35 * q;
        // Rama: lámina que sale del tronco y cae un poco, doblada en dos para que tenga cuerpo
        for (const b of lejos ? [0] : [-0.45, 0.45])
          l.push([
            new T.PlaneGeometry(r * (lejos ? 1.5 : 0.95), r * 1.12).translate(0, r * 0.55, 0),
            0,
            '#ffffff',
            new T.Matrix4()
              .makeTranslation(0, y, 0)
              .multiply(new T.Matrix4().makeRotationY(a))
              .multiply(new T.Matrix4().makeRotationX(Math.PI / 2 + ca))
              .multiply(new T.Matrix4().makeRotationY(b)),
            V(0, y - 1.1, 0),
          ]);
      }
    return planta(l);
  },
  hacerArbol = lejos => {
    const NH = lejos ? 16 : 74;
    const l = [[cy(0.12, 0.3, 3.4, 9), 2, '#b0a08c', pieza(0, 1.7, 0, 0, 0, 0)]],
      c = V(0, 4.6, 0);
    for (let i = 0; i < 6; i++)
      l.push([cy(0.03, 0.1, 2.4, 6).translate(0, 1.2, 0), 2, '#b0a08c', pieza(0, 2.5 + i * 0.16, 0, 0.75, i * 1.05, 0)]);
    for (let i = 0; i < NH; i++) {
      const t = 1 - (2 * (i + 0.5)) / NH,
        a = i * 2.4,
        r = Math.sqrt(1 - t * t),
        k = 1.75 + 0.55 * pn(Math.cos(a) * r * 1.6 + 5, t * 1.6, Math.sin(a) * r * 1.6, 820) * 2 - (i % 3) * 0.4;
      l.push([
        new T.PlaneGeometry(lejos ? 2.9 : 1.7, lejos ? 2.9 : 1.7),
        1,
        ['#ffffff', '#e9f2d8', '#d9e6c4'][i % 3],
        pieza(
          Math.cos(a) * r * k * 1.15,
          4.6 + t * k * 0.95,
          Math.sin(a) * r * k * 1.15,
          ((i * 1.7) % 1.2) - 0.6,
          a * 1.3,
          (i * 2.3) % 3,
        ),
        c,
      ]);
    }
    return planta(l);
  };
const TREE = [hacerPino(), hacerArbol(), rocaGeo(5, 3, 0.45)];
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
TREE.push(hacerPino(true), hacerArbol(true)); // 7 y 8: los de lejos
const glowO = new T.MeshStandardMaterial({ vertexColors: true, emissive: '#1fbf62', emissiveIntensity: 0.75, roughness: 0.3 });
const glow = new T.MeshStandardMaterial({
  vertexColors: true,
  emissive: '#1f9fd0',
  emissiveIntensity: 0.9,
  roughness: 0.15,
  flatShading: true,
});
const matRoca = new T.MeshStandardMaterial({ vertexColors: true, map: texAtlas, roughness: 0.92 }),
  matCac = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
// El color de las vetas cambia con el mundo
const glowM = new T.MeshStandardMaterial({ vertexColors: true, emissiveIntensity: 0.4, roughness: 0.25, flatShading: true });
const veg = TREE.map((g, i) => {
    const m = new T.InstancedMesh(
      g,
      i == 6 ? glowM : i == 5 ? glowO : i == 4 ? glow : i == 3 ? matCac : i == 2 ? matRoca : leaf,
      2600,
    );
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
  // Las rocas toman el tono del suelo
  matRoca.color.set(BD[act_].polvo).multiplyScalar(0.9);
  const n = TREE.map(() => 0),
    m4 = new T.Matrix4(),
    rr = calidad().flora;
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
      if (Math.max(n[t], n[t + 7] || 0) >= 2600 || (c[1].distanceTo(S.p) < 11 && S.land)) continue;
      if (t == 6) {
        if (minadas.has(c.k)) continue;
        vetas.push(c);
      }
      plantas.push(c);
      const z = t < 2 && c[1].distanceToSquared(p) > 8100 ? t + 7 : t;
      veg[z].setMatrixAt(n[z]++, m4.compose(c[1].clone().sub(anchor), c[2], V(c[3], c[3], c[3])));
    }
  veg.forEach((m, t) => {
    m.count = n[t];
    m.instanceMatrix.needsUpdate = true;
    m.position.subVectors(anchor, C);
  });
};
