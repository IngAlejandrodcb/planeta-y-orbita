// MODELOS: taller de formas, pintura y material de las naves, la nave del jugador, la baliza y las luces. El astronauta está en traje.js
// y las demás naves, en cazas.js. Todo se construye por código. Medidas en metros; el morro mira a -z y la derecha es +x.
const geo = ps => {
  const p = [],
    n = [],
    c = [];
  for (const [g0, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1] of ps) {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(
      new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz)),
    );
    if (sx * sy * sz < 0) {
      const a = g.attributes.position.array,
        b = g.attributes.normal.array;
      for (let i = 0; i < a.length; i += 9)
        for (let q = 0; q < 3; q++) {
          let t = a[i + q];
          a[i + q] = a[i + 3 + q];
          a[i + 3 + q] = t;
          t = b[i + q];
          b[i + q] = b[i + 3 + q];
          b[i + 3 + q] = t;
        }
    }
    p.push(...g.attributes.position.array);
    n.push(...g.attributes.normal.array);
    const k = new T.Color(hex);
    for (let i = 0; i < g.attributes.position.count; i++) c.push(k.r, k.g, k.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
};
const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }),
  leaf = new T.MeshStandardMaterial({ vertexColors: true });
const cy = (a, b, h, s = 14) => new T.CylinderGeometry(a, b, h, s),
  sp = (r, a = 18, b = 12) => new T.SphereGeometry(r, a, b),
  bx = (x, y, z) => new T.BoxGeometry(x, y, z),
  cap = (r, h) => new T.CapsuleGeometry(r, h, 6, 12);
const W = '#dfe3e6',
  O = '#ff5a2a',
  K = '#23282f';
// ---- Taller de formas ----
// Cada modelo es una sola malla que se va llenando por piezas. Cada vértice lleva, además de la posición:
//   tinte: color (raíz cuadrada del valor lineal) y luz del cielo que le llega · acab: aspereza, metal, cuánto usa el lienzo pintado y luz propia
//   pieza: 0 fija; si no, qué parte móvil es (alerones, patas, compuertas…), ver ARTICULA
const ESCM = 1 / 13, // metros a coordenadas del lienzo: un lado entero son 13 m
  LUZ = { nav: 1, destello: 2, faro: 3, tira: 4, calor: 5, pantalla: 6, ventana: 7 };
const FORJA = (() => {
  const ACAB = {
    blanco: ['#dadad4', 0.36, 0],
    naranja: ['#dd4712', 0.38, 0],
    gris: ['#8d9296', 0.5, 0],
    grisOsc: ['#43484d', 0.55, 0],
    negro: ['#15171a', 0.6, 0],
    mate: ['#0c0d0f', 0.85, 0],
    hueco: ['#050505', 0.9, 0],
    goma: ['#17181a', 0.88, 0],
    alu: ['#b9bcc0', 0.34, 1],
    acero: ['#8c8f94', 0.38, 1],
    titanio: ['#8a8177', 0.42, 1],
    quemado: ['#4b443f', 0.48, 1],
    cromo: ['#e3e5e8', 0.1, 1],
    laton: ['#b08a4a', 0.35, 1],
    oro: ['#e0a54a', 0.16, 1],
    cable: ['#1d1f22', 0.7, 0],
    tela: ['#5d6248', 0.95, 0],
    rojo: ['#a3160e', 0.45, 0],
    amarillo: ['#e0a512', 0.5, 0],
    verdeCeb: ['#7f8a4a', 0.6, 0],
  };
  const tonos = {},
    tono = h => (tonos[h] ||= (c => [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b)])(new T.Color(h)));
  const acs = {};
  // Acabado: nombre de la tabla o [color, aspereza, metal]. o: { lienzo: usa la pintura del lienzo, luz: tipo de luz propia }
  const ac = (k, { lienzo = 0, luz = 0 } = {}) => {
    const id = k + '|' + lienzo + luz;
    if (acs[id]) return acs[id];
    const [h, r, m] = ACAB[k] || k;
    return (acs[id] = { c: tono(h), a: [r, m, lienzo, (luz * 32) / 255] });
  };
  const PINTADO = { c: [1, 1, 1], a: [0.5, 0, 1, 0] }; // todo lo decide el lienzo
  // k: escala del lienzo en lo que se pinta por proyección · min: tamaño por debajo del cual una pieza sobra en la versión ligera
  // Cada malla guarda dos listas de triángulos: la completa (ix) y la ligera (i2), con la mitad de filas y columnas y sin lo menudo
  const malla = (k = ESCM, min = 0.16) => ({ k, min, p: [], n: [], u: [], t: [], a: [], z: [], ix: [], i2: [] });
  const cuantos = d => d.p.length / 3;
  const vert = (d, x, y, z, nx, ny, nz, u, v, f, pz = 0) => {
    d.p.push(x, y, z);
    d.n.push(nx, ny, nz);
    d.u.push(u, v);
    d.t.push(f.c[0], f.c[1], f.c[2], 1);
    d.a.push(f.a[0], f.a[1], f.a[2], f.a[3]);
    d.z.push(pz);
    return d.z.length - 1;
  };
  // Proyección en metros, para lo que no trae sus propias coordenadas
  const plano = (d, x, y, z, nx, ny, nz) => {
    nx = Math.abs(nx);
    ny = Math.abs(ny);
    nz = Math.abs(nz);
    return ny > nx && ny > nz ? [z * d.k, x * d.k] : nx > nz ? [z * d.k, y * d.k] : [x * d.k, y * d.k];
  };
  // Red de puntos G[i][j] = [x, y, z]. o: f acabado o función (i, j) · uv(i, j) · cierra une el final de j con el principio
  // · rev mira al otro lado · n(i, j) normal ya calculada · pz pieza móvil
  const red = (d, G, o) => {
    const ni = G.length,
      nj = G[0].length,
      b = cuantos(d),
      s = o.rev ? -1 : 1,
      wj = o.cierra ? nj - 1 : 0;
    for (let i = 0; i < ni; i++)
      for (let j = 0; j < nj; j++) {
        const q = G[i][j];
        let n = o.n?.(i, j);
        if (!n) {
          const a = G[Math.max(0, i - 1)][j],
            e = G[Math.min(ni - 1, i + 1)][j],
            c = G[i][j ? j - 1 : wj ? wj - 1 : 0],
            f = G[i][j < nj - 1 ? j + 1 : wj ? 1 : nj - 1],
            ux = e[0] - a[0],
            uy = e[1] - a[1],
            uz = e[2] - a[2],
            vx = f[0] - c[0],
            vy = f[1] - c[1],
            vz = f[2] - c[2];
          n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
          const l = Math.hypot(...n) * s || 1;
          n = [n[0] / l, n[1] / l, n[2] / l];
        }
        const f = typeof o.f == 'function' ? o.f(i, j) : o.f,
          t = o.uv ? o.uv(i, j) : plano(d, ...q, ...n);
        vert(d, q[0], q[1], q[2], n[0], n[1], n[2], t[0], t[1], f, typeof o.pz == 'function' ? o.pz(i, j) : o.pz);
      }
    const junto = (a, e) => Math.abs(a[0] - e[0]) + Math.abs(a[1] - e[1]) + Math.abs(a[2] - e[2]) < 0.002,
      teje = (ix, fi, co) => {
        for (let i = 0; i < fi.length - 1; i++)
          for (let j = 0; j < co.length - 1; j++) {
            const p = b + fi[i] * nj,
              q = b + fi[i + 1] * nj,
              [u, v] = [co[j], co[j + 1]];
            if (s > 0) ix.push(p + u, q + u, q + v, p + u, q + v, p + v);
            else ix.push(p + u, q + v, q + u, p + u, p + v, q + v);
          }
      },
      fi = [...Array(ni).keys()],
      co = [...Array(nj).keys()];
    teje(d.ix, fi, co);
    teje(
      d.i2,
      ni > 7 ? fi.filter(i => i % 2 == 0 || i == ni - 1 || junto(G[i][0], G[i - 1][0]) || junto(G[i][0], G[i + 1][0])) : fi,
      nj > 9 ? co.filter(j => j % 2 == 0 || j == nj - 1) : co,
    );
  };
  // Tapa plana: abanico desde el centro
  const tapa = (d, pts, n, o) => {
    const c = [0, 1, 2].map(k => pts.reduce((a, p) => a + p[k], 0) / pts.length),
      b = cuantos(d);
    vert(d, ...c, ...n, ...plano(d, ...c, ...n), o.f, o.pz);
    for (const p of pts) vert(d, ...p, ...n, ...plano(d, ...p, ...n), o.f, o.pz);
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, e] = [pts[i], pts[i + 1]],
        k = V(a[0] - c[0], a[1] - c[1], a[2] - c[2]).cross(V(e[0] - c[0], e[1] - c[1], e[2] - c[2]));
      const t = k.x * n[0] + k.y * n[1] + k.z * n[2] >= 0 ? [b, b + 1 + i, b + 2 + i] : [b, b + 2 + i, b + 1 + i];
      d.ix.push(...t);
      d.i2.push(...t);
    }
  };
  // Geometría de Three.js con su sitio, giro y escala
  const poner = (d, g, k, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, pz = 0) => {
    const m = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz)),
      nm = new T.Matrix3().getNormalMatrix(m),
      P = g.attributes.position,
      N_ = g.attributes.normal,
      b = cuantos(d),
      f = k.c ? k : ac(k),
      v = V(),
      n = V(),
      inv = sx * sy * sz < 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      n.fromBufferAttribute(N_, i).applyMatrix3(nm).normalize();
      vert(d, v.x, v.y, v.z, n.x, n.y, n.z, ...plano(d, v.x, v.y, v.z, n.x, n.y, n.z), f, pz);
    }
    const q = g.index ? g.index.array : null,
      t = q ? q.length : P.count;
    g.boundingSphere || g.computeBoundingSphere();
    const grande = f.a[3] > 0 || g.boundingSphere.radius * Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)) > d.min;
    for (let i = 0; i < t; i += 3) {
      const a = b + (q ? q[i] : i),
        e = b + (q ? q[i + 1] : i + 1),
        c = b + (q ? q[i + 2] : i + 2);
      inv ? d.ix.push(a, c, e) : d.ix.push(a, e, c);
      if (grande) inv ? d.i2.push(a, c, e) : d.i2.push(a, e, c);
    }
  };
  // Marca el punto actual de la malla para mover o reflejar lo que se añada después
  const marca = d => ({ v: cuantos(d), i: d.ix.length, j: d.i2.length });
  const mover = (d, m0, M) => {
    const nm = new T.Matrix3().getNormalMatrix(M),
      v = V();
    for (let i = m0.v * 3; i < d.p.length; i += 3) {
      v.set(d.p[i], d.p[i + 1], d.p[i + 2]).applyMatrix4(M);
      ((d.p[i] = v.x), (d.p[i + 1] = v.y), (d.p[i + 2] = v.z));
      v.set(d.n[i], d.n[i + 1], d.n[i + 2])
        .applyMatrix3(nm)
        .normalize();
      ((d.n[i] = v.x), (d.n[i + 1] = v.y), (d.n[i + 2] = v.z));
    }
  };
  // Copia al otro lado (x → -x). Las piezas móviles impares pasan a la siguiente par
  const espejar = (d, m0, cambia) => {
    const v1 = cuantos(d);
    for (let i = m0.v; i < v1; i++) {
      const k = i * 3,
        q = i * 4;
      d.p.push(-d.p[k], d.p[k + 1], d.p[k + 2]);
      d.n.push(-d.n[k], d.n[k + 1], d.n[k + 2]);
      d.u.push(d.u[i * 2], d.u[i * 2 + 1]);
      d.t.push(d.t[q], d.t[q + 1], d.t[q + 2], 1);
      d.a.push(d.a[q], d.a[q + 1], d.a[q + 2], d.a[q + 3]);
      d.z.push(d.z[i] % 2 ? d.z[i] + 1 : d.z[i]);
      cambia?.(d, v1 + i - m0.v);
    }
    for (const [ix, i0] of [
      [d.ix, m0.i],
      [d.i2, m0.j],
    ]) {
      const i1 = ix.length;
      for (let i = i0; i < i1; i += 3) ix.push(ix[i] + v1 - m0.v, ix[i + 2] + v1 - m0.v, ix[i + 1] + v1 - m0.v);
    }
  };
  const ambos = (d, f, cambia) => {
    const m = marca(d);
    f();
    espejar(d, m, cambia);
  };
  const en = (d, x, y, z, rx, ry, rz, f) => {
    const m = marca(d);
    f();
    mover(d, m, new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)));
  };
  // Cuerpo de revolución alrededor de z. perfil: puntos [z, radio] que recorren la pieza; la cara visible queda a la izquierda
  // del avance (hacia +z, por fuera; hacia -z, por dentro). Las esquinas de más de 35° quedan vivas. f puede ser función de (z, r)
  const torno = (d, perfil, seg, f, { pz = 0, a0 = 0, a1 = Math.PI * 2, x = 0, y = 0 } = {}) => {
    const tr = [];
    let run = [perfil[0]];
    for (let i = 1; i < perfil.length; i++) {
      run.push(perfil[i]);
      if (i == perfil.length - 1) break;
      const g = Math.atan2(perfil[i][1] - perfil[i - 1][1], perfil[i][0] - perfil[i - 1][0]),
        h = Math.atan2(perfil[i + 1][1] - perfil[i][1], perfil[i + 1][0] - perfil[i][0]);
      let q = Math.abs(h - g);
      if (q > Math.PI) q = 2 * Math.PI - q;
      if (q > 0.6) {
        tr.push(run);
        run = [perfil[i]];
      }
    }
    tr.push(run);
    for (const r of tr)
      red(
        d,
        r.map(([z, q]) =>
          [...Array(seg + 1)].map((_, j) => {
            const a = a1 + ((a0 - a1) * j) / seg;
            return [x + Math.cos(a) * q, y + Math.sin(a) * q, z];
          }),
        ),
        {
          cierra: a1 - a0 > 6.28,
          pz,
          f: typeof f == 'function' ? i => f(...r[i]) : f.c ? f : ac(f),
          n: (i, j) => {
            const e = r[Math.max(0, i - 1)],
              g = r[Math.min(r.length - 1, i + 1)],
              l = Math.hypot(g[0] - e[0], g[1] - e[1]) || 1,
              a = a1 + ((a0 - a1) * j) / seg,
              nr = (g[0] - e[0]) / l;
            return [Math.cos(a) * nr, Math.sin(a) * nr, -(g[1] - e[1]) / l];
          },
        },
      );
  };
  // Caja con los cantos matados: el bisel recoge la luz como en una pieza real
  const caja = (x, y, z, b = Math.min(x, y, z) * 0.12) => {
    const h = [x / 2, y / 2, z / 2],
      p = [],
      n = [],
      ix = [],
      id = {};
    for (let c = 0; c < 8; c++)
      for (let e = 0; e < 3; e++) {
        const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
        id[c + '' + e] = p.length / 3;
        for (let k = 0; k < 3; k++) {
          p.push(s[k] * (h[k] - (k == e ? 0 : b)));
          n.push(k == e ? s[k] : 0);
        }
      }
    const tri = (a, c, e) => {
      const g = [a, c, e].map(i => V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])),
        m = g[1].clone().sub(g[0]).cross(g[2].clone().sub(g[0]));
      m.dot(g[0].clone().add(g[1]).add(g[2])) > 0 ? ix.push(a, c, e) : ix.push(a, e, c);
    };
    for (let e = 0; e < 3; e++) {
      const [u, v] = [(e + 1) % 3, (e + 2) % 3];
      for (const s of [0, 1]) {
        const q = [0, 1, 3, 2].map(i => (s << e) | ((i & 1) << u) | ((i >> 1) << v)),
          k = q.map(c => id[c + '' + e]);
        (tri(k[0], k[1], k[2]), tri(k[0], k[2], k[3]));
        // Bisel entre las caras u y v, a lo largo de e
        for (const t of [0, 1]) {
          const c0 = (s << u) | (t << v),
            c1 = c0 | (1 << e);
          (tri(id[c0 + '' + u], id[c1 + '' + u], id[c1 + '' + v]), tri(id[c0 + '' + u], id[c1 + '' + v], id[c0 + '' + v]));
        }
      }
    }
    for (let c = 0; c < 8; c++) tri(id[c + '0'], id[c + '1'], id[c + '2']);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.setIndex(ix);
    return g;
  };
  // Tubo liso por una lista de puntos
  const tubo = (pts, r, lados = 8, n = pts.length * 5) =>
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        pts.map(q => V(...q)),
        false,
        'centripetal',
      ),
      n,
      r,
      lados,
    );
  // Plancha: contorno [x, z] visto desde arriba, con grosor en y y canto biselado
  const plancha = (pts, grosor, bisel = Math.min(0.02, grosor / 3)) =>
    new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], -p[1]))), {
      depth: grosor - 2 * bisel,
      bevelSize: bisel,
      bevelThickness: bisel,
      bevelSegments: 1,
    })
      .translate(0, 0, bisel - grosor / 2)
      .rotateX(-Math.PI / 2);
  // Curva suave que pasa por puntos [t, valor, valor…] sin pasarse de largo
  const curva = pts => t => {
    let i = 0;
    while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
    const a = pts[i],
      b = pts[i + 1],
      h = b[0] - a[0],
      q = Math.max(0, Math.min(1, (t - a[0]) / h)),
      dif = (k, c) => (pts[k + 1][c] - pts[k][c]) / (pts[k + 1][0] - pts[k][0]),
      pend = (k, c) => {
        if (!k) return dif(0, c);
        if (k == pts.length - 1) return dif(k - 1, c);
        const e = dif(k - 1, c),
          f = dif(k, c);
        return e * f <= 0 ? 0 : (2 * e * f) / (e + f);
      },
      r = [];
    for (let c = 1; c < a.length; c++)
      r.push(
        a[c] * (1 + 2 * q) * (1 - q) ** 2 +
          b[c] * q * q * (3 - 2 * q) +
          h * (pend(i, c) * q * (1 - q) ** 2 + pend(i + 1, c) * q * q * (q - 1)),
      );
    return r;
  };
  // Distancia aproximada a una superelipse de semiejes a y b: n = 2 elipse, mayor que 2 más cuadrada, menor más afilada
  const selip = (x, y, a, b, n) => {
      x = Math.abs(x) + 1e-5;
      y = Math.abs(y) + 1e-5;
      const u = (x / a) ** (n - 1),
        v = (y / b) ** (n - 1),
        s = (u * x) / a + (v * y) / b,
        k = s ** (1 / n);
      return ((k - 1) * s) / k / Math.hypot(u / a, v / b);
    },
    // Unión redondeada: k es el ancho del empalme
    unir = (a, b, k) => {
      const h = Math.max(k - Math.abs(a - b), 0) / k;
      return Math.min(a, b) - h * h * k * 0.25;
    };
  // Casco: piel de una forma dada por F(x, y, z, zAnillo) < 0, cortada en anillos a lo largo de z y simétrica.
  // Cada anillo va de la línea de arriba (s = 0) a la de abajo (s = 1). Devuelve funciones para colocar calcas y pintar
  const casco = (d, { F, zs, lados = 40, y0 = 0, uv, f = PINTADO, lejos = 3 }) => {
    const anillos = [];
    let ant = null;
    for (const z of zs) {
      const toca = a => {
        const cx = Math.cos(a),
          sy = Math.sin(a);
        let r = lejos,
          u = lejos;
        if (ant) {
          // Se empieza cerca de donde estaba el anillo anterior
          const q = ant(a) + 0.12;
          if (F(cx * q, y0 + sy * q, z, z) > 0.1) r = u = q;
        }
        for (let i = 0; i < 90; i++) {
          const e = F(cx * r, y0 + sy * r, z, z);
          if (e < 0.0008) break;
          u = r;
          r -= Math.min(Math.max(e * 0.8, 0.0009), 0.1);
          if (r < 0.002) return 0.002;
        }
        for (let i = 0; i < 9; i++) {
          const m = (r + u) / 2;
          F(cx * m, y0 + sy * m, z, z) > 0 ? (u = m) : (r = m);
        }
        return (r + u) / 2;
      };
      const L = [],
        pt = a => {
          const r = toca(a);
          return [Math.cos(a) * r, y0 + Math.sin(a) * r, a, r];
        };
      const partir = (p, q, n) => {
        if (n && Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.06) {
          const m = pt((p[2] + q[2]) / 2);
          partir(p, m, n - 1);
          L.push(m);
          partir(m, q, n - 1);
        }
      };
      let p = pt(Math.PI / 2);
      L.push(p);
      for (let i = 1; i <= 24; i++) {
        const q = pt(Math.PI / 2 - (i / 24) * Math.PI);
        partir(p, q, 6);
        L.push((p = q));
      }
      const rs = L.map(q => [q[2], q[3]]);
      ant = a => {
        let i = 0;
        while (i < rs.length - 2 && rs[i + 1][0] > a) i++;
        return Math.max(rs[i][1], rs[i + 1][1]);
      };
      // Más vértices donde la curva es cerrada
      const ds = [0],
        w = [0];
      let g0 = Math.PI;
      for (let i = 1; i < L.length; i++) {
        const dx = L[i][0] - L[i - 1][0],
          dy = L[i][1] - L[i - 1][1],
          l = Math.hypot(dx, dy),
          g = l > 1e-4 ? Math.atan2(-dy, dx) : g0;
        let q = Math.abs(g - g0) % (2 * Math.PI);
        if (i == 1) q = 0;
        if (q > Math.PI) q = 2 * Math.PI - q;
        g0 = g;
        ds.push(ds[i - 1] + l);
        w.push(w[i - 1] + l + 0.1 * Math.min(q, 1));
      }
      const T_ = ds.at(-1) || 1,
        pts = [];
      for (let j = 0, i = 1; j <= lados; j++) {
        const q = (w.at(-1) * j) / lados;
        while (i < L.length - 1 && w[i] < q) i++;
        const k = Math.max(0, Math.min(1, (q - w[i - 1]) / (w[i] - w[i - 1] || 1))),
          x = L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k,
          y = L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k;
        pts.push([j == 0 || j == lados ? 0 : x, y, z, (ds[i - 1] + (ds[i] - ds[i - 1]) * k) / T_]);
      }
      anillos.push({ z, L: T_, pts });
    }
    const nor = (x, y, z, za) => {
      const e = 0.006,
        n = [
          F(x + e, y, z, za) - F(x - e, y, z, za),
          F(x, y + e, z, za) - F(x, y - e, z, za),
          F(x, y, z + e, za) - F(x, y, z - e, za),
        ],
        l = Math.hypot(...n) || 1;
      return n.map(v => v / l);
    };
    ambos(d, () =>
      red(
        d,
        anillos.map(a => a.pts),
        {
          f: typeof f == 'function' ? (i, j) => f(anillos[i].pts[j]) : f,
          uv: (i, j) => uv(anillos[i].z, anillos[i].pts[j][3]),
          n: (i, j) => {
            const [x, y, z] = anillos[i].pts[j],
              n = nor(x, y, z, z);
            if (!j || j == lados) n[0] = 0;
            return n;
          },
        },
      ),
    );
    const entre = z => {
      let i = 0;
      while (i < anillos.length - 2 && anillos[i + 1].z < z) i++;
      const a = anillos[i],
        b = anillos[i + 1];
      return [a, b, Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z || 1)))];
    };
    const enAnillo = (a, s) => {
      let j = 0;
      while (j < a.pts.length - 2 && a.pts[j + 1][3] < s) j++;
      const p = a.pts[j],
        q = a.pts[j + 1],
        k = Math.max(0, Math.min(1, (s - p[3]) / (q[3] - p[3] || 1)));
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    return {
      nor,
      // Punto de la piel en z y s (0 arriba, 1 abajo), y su contorno en metros
      punto(z, s) {
        const [a, b, k] = entre(z),
          p = enAnillo(a, s),
          q = enAnillo(b, s);
        return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, z];
      },
      largo(z) {
        const [a, b, k] = entre(z);
        return a.L + (b.L - a.L) * k;
      },
      // s del último punto, contando desde arriba, que queda por encima de la altura y
      altura(z, y) {
        const [a, b, k] = entre(z),
          s = q => {
            for (let j = q.pts.length - 1; j > 0; j--)
              if (q.pts[j - 1][1] >= y) {
                const t = (q.pts[j - 1][1] - y) / (q.pts[j - 1][1] - q.pts[j][1] || 1);
                return q.pts[j - 1][3] + (q.pts[j][3] - q.pts[j - 1][3]) * Math.min(1, t);
              }
            return 0;
          };
        return s(a) + (s(b) - s(a)) * k;
      },
    };
  };
  // Contorno cerrado de una superelipse, con los puntos repartidos por igual: [x, y, parte del contorno]
  const contorno = (a, b, n, m) => {
    const L = [[a, 0, 0]],
      K_ = 240;
    for (let i = 1; i <= K_; i++) {
      const t = (i / K_) * 2 * Math.PI,
        c = Math.cos(t),
        s = Math.sin(t),
        k = (Math.abs(c / a) ** n + Math.abs(s / b) ** n) ** (-1 / n),
        q = L[i - 1];
      L.push([c * k, s * k, q[2] + Math.hypot(c * k - q[0], s * k - q[1])]);
    }
    const t = L[K_][2],
      r = [];
    for (let j = 0, i = 1; j <= m; j++) {
      const q = (t * j) / m;
      while (i < K_ && L[i][2] < q) i++;
      const k = (q - L[i - 1][2]) / (L[i][2] - L[i - 1][2]);
      r.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k, j / m]);
    }
    return r;
  };
  // Ala o aleta: perfil aerodinámico entre la raíz y la punta. raiz y punta: [x, y, z del borde de ataque, cuerda, grosor relativo]
  // q: { c: [parte de la cuerda donde empieza, donde acaba], s: [parte de la envergadura], nc, ns, uv(x, z, abajo), f, pz, redonda }
  const ala = (d, raiz, punta, q) => {
    const [c0, c1] = q.c || [0, 1],
      [s0, s1] = q.s || [0, 1],
      nc = q.nc || 10,
      ns = q.ns || 6,
      f = q.f || PINTADO,
      comba = q.comba ?? 0.012;
    const mz = (k, w) => raiz[k] + (punta[k] - raiz[k]) * w;
    const grosor = (s, w) => {
      const t = mz(4, w) * (q.redonda && w > 0.94 ? Math.sqrt(Math.max(0, 1 - ((w - 0.94) / 0.06) ** 2)) : 1);
      return 5 * t * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4) + 0.0006;
    };
    const pt = (w, s, m) => {
      const c = mz(3, w);
      return [mz(0, w), mz(1, w) + c * (comba * 4 * s * (1 - s) + m * grosor(s, w)), mz(2, w) + s * c];
    };
    const filas = [...Array(ns + 1)].map((_, i) => s0 + ((s1 - s0) * i) / ns);
    if (q.redonda) filas.splice(-1, 0, 0.96, 0.985);
    const cols = [...Array(nc + 1)].map((_, j) => {
      const t = j / nc;
      return c0 + (c1 - c0) * (c0 == 0 ? 1 - Math.cos((t * Math.PI) / 2) : t);
    });
    for (const m of [1, -1])
      red(
        d,
        filas.map(w => cols.map(s => pt(w, s, m))),
        {
          f: typeof f == 'function' ? (i, j) => f(filas[i], cols[j], m) : f,
          pz: q.pz,
          rev: m > 0,
          uv: (i, j) => q.uv(mz(0, filas[i]) - raiz[0], mz(2, filas[i]) + cols[j] * mz(3, filas[i]), m < 0),
        },
      );
    const borde = q.fb || ac('grisOsc');
    // Canto delantero redondo de las partes móviles y cierre del hueco
    if (c0 > 0) {
      const na = 5;
      red(
        d,
        filas.map(w => {
          const a = pt(w, c0, 1),
            b = pt(w, c0, -1),
            r = (a[1] - b[1]) / 2;
          return [...Array(na + 1)].map((_, j) => {
            const g = (j / na) * Math.PI;
            return [a[0], (a[1] + b[1]) / 2 + Math.cos(g) * r, a[2] - Math.sin(g) * r * 0.9];
          });
        }),
        { f: borde, pz: q.pz },
      );
    }
    if (c1 < 1)
      red(
        d,
        filas.map(w => [pt(w, c1, 1), pt(w, c1, -1)]),
        { f: borde, pz: q.pz, rev: true },
      );
    for (const [w, s] of [
      [s0, -1],
      [s1, 1],
    ])
      if (s < 0 ? q.tapa0 : q.tapa1)
        tapa(d, [...cols.map(c => pt(w, c, 1)), ...[...cols].reverse().map(c => pt(w, c, -1))], [s, 0, 0], {
          f: borde,
          pz: q.pz,
        });
    return (x, z, m) => {
      const w = (x - raiz[0]) / (punta[0] - raiz[0]);
      return pt(w, Math.max(0, Math.min(1, (z - mz(2, w)) / mz(3, w))), m);
    };
  };
  // Luz del cielo que llega a cada vértice, ya calculada en js/datos/metal.js. Si la forma cambió y no coincide, no se usa
  const leerAO = {},
    ligeras = [],
    ocluye = (g, nombre) => {
      leerAO[nombre] = g;
      const s = atob(TEXMETAL.ao[nombre] || '');
      return s.length == g.attributes.position.count ? Uint8Array.from(s, q => q.charCodeAt(0)) : null;
    };
  // Deja en la geometría la lista completa y apunta la ligera. nivel: detalle gráfico hasta el que se usa la ligera
  const aligera = (g, ix, i2, nivel) => {
    const q = [ix, i2].map(a => new T.BufferAttribute(a.some(v => v > 65535) ? new Uint32Array(a) : new Uint16Array(a), 1));
    g.setIndex(q[0]);
    ligeras.push({ g, completa: q[0], ligera: q[1], nivel });
  };
  const cerrar = (d, nombre, nivel = 0) => {
    const g = new T.BufferGeometry(),
      n = cuantos(d),
      b8 = v => {
        const q = new Uint8Array(v.length);
        for (let i = 0; i < q.length; i++) q[i] = v[i] * 255 + 0.5;
        return new T.BufferAttribute(q, 4, true);
      };
    g.setAttribute('position', new T.Float32BufferAttribute(d.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(d.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(d.u, 2));
    g.setAttribute('tinte', b8(d.t));
    g.setAttribute('acab', b8(d.a));
    g.setAttribute('pieza', new T.Float32BufferAttribute(d.z, 1));
    aligera(g, d.ix, d.i2, nivel);
    const a = ocluye(g, nombre),
      t = g.attributes.tinte.array;
    if (a) for (let i = 0; i < n; i++) t[i * 4 + 3] = a[i];
    return g;
  };
  return {
    ACAB,
    PINTADO,
    LADOS: leerAO,
    ocluye,
    aligera,
    ligeras,
    ac,
    malla,
    marca,
    mover,
    espejar,
    ambos,
    en,
    red,
    tapa,
    poner,
    torno,
    caja,
    tubo,
    plancha,
    curva,
    selip,
    unir,
    casco,
    contorno,
    ala,
    cerrar,
  };
})();
// ---- Pintura ----
// Un lienzo son dos dibujos iguales: color, y máscara con las juntas y remaches (rojo), la aspereza (verde) y el metal (azul).
// Las juntas se guardan como distancia a la línea para que el material las dibuje finas de cerca y suaves de lejos.
const azarFijo =
  (s = 1) =>
  (a = 0, b = 1) =>
    a + ((s = (s * 16807) % 2147483647) / 2147483647) * (b - a);
const pintor = (ancho, alto, { hex = '#dadad4', aspero = 0.36, metal = 0, semilla = 7 } = {}) => {
  const az = azarFijo(semilla),
    nuevo = () => {
      const c = document.createElement('canvas');
      c.width = ancho;
      c.height = alto;
      return c.getContext('2d');
    },
    c = nuevo(),
    m = nuevo(),
    b = v => Math.round(Math.max(0, Math.min(1, v)) * 255);
  c.fillStyle = hex;
  c.fillRect(0, 0, ancho, alto);
  m.fillStyle = `rgb(0,${b(aspero)},${b(metal)})`;
  m.fillRect(0, 0, ancho, alto);
  c.lineCap = m.lineCap = 'butt';
  c.lineJoin = m.lineJoin = 'round';
  // Un null entre los puntos levanta el lápiz
  const camino = (x, pts, cierra) => {
    x.beginPath();
    pts.forEach((p, i) => p && (i && pts[i - 1] ? x.lineTo(...p) : x.moveTo(...p)));
    if (cierra) x.closePath();
  };
  // Mancha irregular para envejecer: ruido suave en mosaico
  const nube = (() => {
    const n = 128,
      k = document.createElement('canvas'),
      x = k.getContext('2d'),
      v = new Float32Array(n * n);
    k.width = k.height = n;
    for (const [q, w] of [
      [4, 0.5],
      [9, 0.3],
      [23, 0.2],
    ]) {
      const t = [...Array(q * q)].map(() => az());
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * q,
            e = (j / n) * q,
            i0 = a | 0,
            j0 = e | 0,
            s = z => z * z * (3 - 2 * z),
            fx = s(a - i0),
            fy = s(e - j0),
            g = (x_, y_) => t[(y_ % q) * q + (x_ % q)];
          v[j * n + i] +=
            w *
            ((g(i0, j0) * (1 - fx) + g(i0 + 1, j0) * fx) * (1 - fy) + (g(i0, j0 + 1) * (1 - fx) + g(i0 + 1, j0 + 1) * fx) * fy);
        }
    }
    const d = x.createImageData(n, n);
    v.forEach((q, i) => d.data.set([0, 0, 0, 255 * Math.max(0, Math.min(1, (q - 0.42) * 3.2))], i * 4));
    x.putImageData(d, 0, 0);
    return k;
  })();
  const P = {
    c,
    m,
    az,
    ancho,
    alto,
    // Rellena un contorno con color, aspereza y metal
    zona(pts, color, r, me, alfa = 1) {
      if (color) {
        camino(c, pts, 1);
        c.globalAlpha = alfa;
        c.fillStyle = color;
        c.fill();
        c.globalAlpha = 1;
      }
      if (r == null) return;
      camino(m, pts, 1);
      m.globalCompositeOperation = 'darken';
      m.fillStyle = '#f00';
      m.fill();
      m.globalCompositeOperation = 'lighten';
      m.fillStyle = `rgb(0,${b(r)},${b(me || 0)})`;
      m.fill();
      m.globalCompositeOperation = 'source-over';
    },
    rect(x, y, w, h, ...r) {
      P.zona(
        [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ],
        ...r,
      );
    },
    // Junta entre planchas. f: ancho relativo
    junta(pts, cierra = false, f = 1) {
      m.globalCompositeOperation = 'lighten';
      for (const [w, v] of [
        [9, 0.16],
        [6.5, 0.34],
        [4.6, 0.54],
        [3, 0.78],
        [1.6, 1],
      ]) {
        m.strokeStyle = `rgb(${b(v)},0,0)`;
        m.lineWidth = w * f;
        camino(m, pts, cierra);
        m.stroke();
      }
      m.globalCompositeOperation = 'source-over';
    },
    remaches(a, e, paso = 7, v = 0.66) {
      const l = Math.hypot(e[0] - a[0], e[1] - a[1]),
        n = Math.max(1, Math.round(l / paso));
      m.globalCompositeOperation = 'lighten';
      m.fillStyle = `rgb(${b(v)},0,0)`;
      for (let i = 0; i <= n; i++) m.fillRect(a[0] + ((e[0] - a[0]) * i) / n - 1, a[1] + ((e[1] - a[1]) * i) / n - 1, 2, 2);
      m.globalCompositeOperation = 'source-over';
    },
    // Registro: tapa pequeña con sus tornillos. r: radio de las esquinas
    registro(x, y, w, h, { r = 4, paso = 9, tono = 0, f = 0.8 } = {}) {
      const pts = [];
      for (const [cx, cy_, a] of [
        [x + w - r, y + r, -90],
        [x + w - r, y + h - r, 0],
        [x + r, y + h - r, 90],
        [x + r, y + r, 180],
      ])
        for (let i = 0; i <= 3; i++) {
          const g = ((a + i * 30) * Math.PI) / 180;
          pts.push([cx + Math.cos(g) * r, cy_ + Math.sin(g) * r]);
        }
      if (tono) P.zona(pts, tono > 0 ? '#fff' : '#000', null, 0, Math.abs(tono));
      P.junta(pts, true, f);
      if (paso) {
        const k = 4;
        P.remaches([x + k, y + k], [x + w - k, y + k], paso, 0.85);
        P.remaches([x + k, y + h - k], [x + w - k, y + h - k], paso, 0.85);
        P.remaches([x + k, y + k], [x + k, y + h - k], paso, 0.85);
        P.remaches([x + w - k, y + k], [x + w - k, y + h - k], paso, 0.85);
      }
    },
    // Rejilla de ventilación: láminas inclinadas, oscuras por dentro
    rejilla(x, y, w, h, n, vert = true) {
      P.rect(x, y, w, h, '#1a1b1d', 0.7, 0.2);
      const l = (vert ? w : h) / n;
      for (let i = 0; i < n; i++) {
        const g = vert
          ? c.createLinearGradient(x + i * l, 0, x + (i + 1) * l, 0)
          : c.createLinearGradient(0, y + i * l, 0, y + (i + 1) * l);
        g.addColorStop(0, '#000');
        g.addColorStop(0.45, '#0d0e0f');
        g.addColorStop(0.55, '#8d8f90');
        g.addColorStop(1, '#55585a');
        c.fillStyle = g;
        vert ? c.fillRect(x + i * l, y, l, h) : c.fillRect(x, y + i * l, w, l);
      }
      P.registro(x - 3, y - 3, w + 6, h + 6, { r: 3, paso: 0, f: 0.7 });
    },
    // Parte una zona en planchas de tamaños distintos, con tonos casi iguales y remaches junto a los bordes
    planchas(x, y, w, h, max, { tono = 0.05, remache = 8, f = 0.8, sigue } = {}) {
      const parte = (x, y, w, h, n) => {
        const ancha = w / h > az(0.75, 1.5);
        if (n && (w > max || h > max * 0.6) && Math.max(w, h) > max * 0.45) {
          const q = az(0.36, 0.64);
          if (ancha) {
            const e = Math.round(w * q);
            P.junta(
              [
                [x + e, y],
                [x + e, y + h],
              ],
              false,
              f,
            );
            if (remache) for (const s of [-5, 5]) P.remaches([x + e + s, y + 3], [x + e + s, y + h - 3], remache);
            (parte(x, y, e, h, n - 1), parte(x + e, y, w - e, h, n - 1));
          } else {
            const e = Math.round(h * q);
            P.junta(
              [
                [x, y + e],
                [x + w, y + e],
              ],
              false,
              f,
            );
            if (remache) for (const s of [-5, 5]) P.remaches([x + 3, y + e + s], [x + w - 3, y + e + s], remache);
            (parte(x, y, w, e, n - 1), parte(x, y + e, w, h - e, n - 1));
          }
          return;
        }
        c.globalAlpha = az(0, tono);
        c.fillStyle = az() < 0.5 ? '#000' : az() < 0.5 ? '#fff' : '#6b5a3a';
        c.fillRect(x, y, w, h);
        c.globalAlpha = 1;
        sigue?.(x, y, w, h);
      };
      parte(x, y, w, h, 9);
    },
    // Suciedad: mancha de ruido con el color dado. k: fuerza
    ensucia(x, y, w, h, color, k, escala = 1) {
      const q = document.createElement('canvas');
      q.width = Math.ceil(w);
      q.height = Math.ceil(h);
      const e = q.getContext('2d');
      const pt = e.createPattern(nube, 'repeat');
      pt.setTransform(new DOMMatrix().translate(az(0, 99), az(0, 99)).scale(escala * 2.2, escala));
      e.fillStyle = pt;
      e.fillRect(0, 0, w, h);
      e.globalCompositeOperation = 'source-in';
      e.fillStyle = color;
      e.fillRect(0, 0, w, h);
      c.globalAlpha = k;
      c.drawImage(q, x, y);
      c.globalAlpha = 1;
    },
    // Chorreones que el aire arrastra hacia atrás (+x)
    chorreo(x, y, l, w, color = '#2b241c', k = 0.25) {
      const g = c.createLinearGradient(x, 0, x + l, 0);
      g.addColorStop(0, color);
      g.addColorStop(1, color + '00');
      c.globalAlpha = k;
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y - w / 2);
      c.quadraticCurveTo(x + l * 0.4, y - w * 0.8, x + l, y);
      c.quadraticCurveTo(x + l * 0.4, y + w * 0.8, x, y + w / 2);
      c.fill();
      c.globalAlpha = 1;
    },
    // Desconchones: la pintura saltada deja ver el metal
    desconchones(x, y, w, h, n, max = 3) {
      for (let i = 0; i < n; i++) {
        const a = x + az(0, w),
          e = y + az(0, h),
          q = az(0.6, max),
          p = [...Array(5)].map((_, j) => [a + Math.cos(j * 1.26) * q * az(0.5, 1.6), e + Math.sin(j * 1.26) * q * az(0.3, 1)]);
        P.zona(p, az() < 0.7 ? '#85888b' : '#5b4a3a', 0.45, 0.8);
      }
    },
    fin(anis = 8, mosaico = false) {
      const t = (q, srgb) => {
        const r = new T.CanvasTexture(q.canvas);
        r.flipY = false;
        if (mosaico) r.wrapS = r.wrapT = T.RepeatWrapping;
        r.anisotropy = Math.min(anis, ren.capabilities.getMaxAnisotropy());
        if (srgb) r.colorSpace = T.SRGBColorSpace;
        return r;
      };
      return { color: t(c, true), mascara: t(m), lado: new T.Vector2(ancho, alto) };
    },
  };
  return P;
};
// ---- Material de las naves ----
const texGrano = new T.TextureLoader().load(TEXMETAL.grano);
texGrano.wrapS = texGrano.wrapT = T.RepeatWrapping;
texGrano.anisotropy = 4;
const NPIEZAS = 16,
  forjados = [], // materiales que cambian con la calidad gráfica
  piezasQuietas = [...Array(NPIEZAS)].map(() => new T.Matrix4()),
  glPieza = `attribute float pieza;uniform mat4 piezas[${NPIEZAS}];uniform vec3 tobera;`,
  // Las toberas (piezas 17 y 18) se abren y se cierran; las demás giran con su matriz
  glMueve = `if(pieza>.5){if(pieza<${NPIEZAS}.)transformed=(piezas[int(pieza+.5)]*vec4(transformed,1.)).xyz;else{vec2 ce=vec2(pieza>17.5?-tobera.x:tobera.x,tobera.y);float ab=smoothstep(4.7,5.5,position.z);transformed.xy=ce+(transformed.xy-ce)*(1.+tobera.z*ab);}}`;
// lz: lienzo de pintor().fin() · barniz: capa transparente sobre la pintura · piezas: matrices de las partes móviles · calcas: otro lienzo con alfa
// luces: fuerza de cada tipo de luz propia · cambio: 1 pasa el naranja a azul · esc: cuántas veces cabe el lienzo en las coordenadas
// uso: no hay lienzo; el tercer número del acabado dice cuánto se gasta ahí la pintura · rel: altura del relieve, para cosas pequeñas
const matForja = (
  lz,
  {
    barniz = 0,
    piezas = piezasQuietas,
    tobera = V(1, 0, 0),
    luces,
    calcas,
    cambio = 0,
    esc = [1, 1],
    rel = 1,
    uso = false,
    aire = false,
  } = {},
) => {
  const m = new T.MeshPhysicalMaterial({ roughness: 1, metalness: 1, clearcoat: barniz, clearcoatRoughness: 0.09 }),
    un = {
      lzC: { value: lz.color },
      lzM: { value: lz.mascara },
      calC: { value: calcas || null },
      escL: { value: new T.Vector2(...esc) },
      ladoL: { value: lz.lado.clone().multiply(new T.Vector2(...esc)) },
      grano: { value: texGrano },
      piezas: { value: piezas },
      tobera: { value: tobera },
      lucesF: { value: luces || new Float32Array(8) },
      cambio: { value: cambio },
      relF: { value: rel },
    };
  m.defines = { ...m.defines, NIVELF: 2 };
  if (calcas) {
    m.defines.CALCO = 1;
    m.transparent = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = -4;
  }
  if (uso) m.defines.USO = 1;
  m.userData.un = un;
  m.userData.barniz = barniz;
  m.customProgramCacheKey = () => 'forja';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, un);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${glPieza}attribute vec4 tinte,acab;varying vec4 vTin,vAca;varying vec2 vU;
#ifdef CALCO
attribute vec2 uvc;varying vec2 vUc;
#endif`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
if(pieza>.5&&pieza<${NPIEZAS}.)objectNormal=mat3(piezas[int(pieza+.5)])*objectNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
${glMueve}vTin=tinte;vAca=acab;vU=uv;
#ifdef CALCO
vUc=uvc;
#endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <clearcoat_pars_fragment>',
        `#include <clearcoat_pars_fragment>
varying vec4 vTin,vAca;varying vec2 vU;uniform sampler2D lzC,lzM,grano;uniform vec2 ladoL,escL;uniform float cambio,relF,lucesF[8];
#ifdef CALCO
varying vec2 vUc;uniform sampler2D calC;
#endif
float altF(vec2 p){float h=.00016*texture2D(grano,p*41.).b;
#ifndef USO
h-=.004*smoothstep(.6,.97,texture2D(lzM,p*escL).r)*vAca.z;
#endif
#if NIVELF>1
h+=.0016*texture2D(grano,p*2.7).g;
#endif
return h*relF;}
vec3 bultoF(vec3 n,float cara,float k){vec2 a=dFdx(vU),b=dFdy(vU);float h=altF(vU);vec2 e=vec2(altF(vU+a)-h,altF(vU+b)-h)*k;vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition),r1=cross(y,n),r2=cross(n,x);float d=dot(x,r1)*cara;return normalize(abs(d)*n-sign(d)*(e.x*r1+e.y*r2));}`,
      )
      .replace(
        '#include <map_fragment>',
        `#if NIVELF>0
vec3 gr=texture2D(grano,vU*7.).rgb;
#else
vec3 gr=vec3(.4,.5,.5);
#endif
#ifdef USO
vec3 mk=vec3(0);float pw=0.;
#else
vec3 mk=texture2D(lzM,vU*escL).rgb;float pw=vAca.z;
#endif
vec2 pxF=fwidth(vU)*ladoL;float hp=max(pxF.x,pxF.y),
ju=pw*mix(smoothstep(.74,.97,mk.r),mk.r*.42,clamp(hp*.8-.7,0.,1.)),su=pw*smoothstep(.05,.75,mk.r);
vec3 cf=vTin.rgb*vTin.rgb*mix(vec3(1.),texture2D(lzC,vU*escL).rgb,pw);
#ifdef CALCO
vec4 ca=texture2D(calC,vUc);cf=ca.rgb;diffuseColor.a*=ca.a*smoothstep(.16,.3,gr.r+.12);
#endif
cf=mix(cf,cf.bgr,cambio*smoothstep(.06,.2,cf.r-cf.b));
float meF=mix(vAca.y,mk.b,pw),roF=mix(vAca.x,mk.g,pw);
#ifdef CALCO
meF=0.;roF=.42;
#endif
cf*=(1.-.7*ju)*(1.-.12*su*gr.g)*(.93+.14*gr.g);cf=mix(cf,cf*.62+.035,smoothstep(.68,.95,gr.r)*.35*(1.-meF));
#ifdef USO
float deF=smoothstep(.5,.72,vAca.z*.72+gr.r*.34+gr.g*.3-.16);cf=mix(cf,mix(vec3(.5,.49,.47),cf*1.5,meF),deF*.9);meF=mix(meF,1.,deF);roF=mix(roF,.34,deF);
#endif
roF=clamp(roF+(gr.r-.5)*.22+(gr.g-.5)*.26+.25*ju,.06,1.);diffuseColor.rgb=cf;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roF;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=meF;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
#if NIVELF>0
normal=bultoF(normal,faceDirection,clamp(3.-hp,0.,1.));
#endif`,
      )
      .replace(
        '#include <clearcoat_normal_fragment_maps>',
        `#include <clearcoat_normal_fragment_maps>
#ifdef USE_CLEARCOAT
clearcoatNormal=normalize(mix(clearcoatNormal,normal,.5));
#endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        'int lu=int(vAca.w*7.97+.5);if(lu>0)totalEmissiveRadiance+=vTin.rgb*vTin.rgb*lucesF[lu];',
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat*=(1.-metalnessFactor)*smoothstep(.66,.44,roF)*(1.-ju);
#endif`,
      )
      .replace(
        '#include <aomap_fragment>',
        `float ocF=vTin.a*(1.-.5*ju);reflectedLight.indirectDiffuse*=ocF;reflectedLight.directDiffuse*=.55+.45*ocF;reflectedLight.directSpecular*=smoothstep(0.,.5,ocF);
float ovF=saturate(pow(saturate(dot(geometryNormal,geometryViewDir))+ocF,exp2(-16.*material.roughness-1.))-1.+ocF);reflectedLight.indirectSpecular*=ovF;
#ifdef USE_CLEARCOAT
clearcoatSpecularIndirect*=ovF;clearcoatSpecularDirect*=smoothstep(0.,.5,ocF);
#endif`,
      );
  };
  forjados.push(m);
  return aire ? conAire(m) : m;
};
// Sombra de las piezas móviles en su sitio
const sombraForja = (piezas, tobera) => {
  const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  m.customProgramCacheKey = () => 'forjaS';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { piezas: { value: piezas }, tobera: { value: tobera } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + glPieza)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + glMueve);
  };
  return m;
};
// La calidad gráfica decide si hay barniz y relieve, y cuántos triángulos
let nivelForja = -1;
modulo({
  dibujar() {
    const n = calidad().detalle;
    if (n == nivelForja) return;
    nivelForja = n;
    for (const m of forjados) {
      m.defines.NIVELF = Math.min(2, n);
      m.clearcoat = n > 1 ? m.userData.barniz : 0;
      m.needsUpdate = true;
    }
    for (const q of FORJA.ligeras) q.g.setIndex(n > q.nivel ? q.completa : q.ligera);
  },
});
// Carenado en forma de gota: redondo delante y afilado detrás. mitad: -1 solo la parte de delante, 1 solo la de detrás
const gota = (rx, ry, l, mitad = 0) => {
  const g = (mitad ? new T.SphereGeometry(1, 16, 8, 0, 6.2832, 0, Math.PI / 2) : new T.SphereGeometry(1, 18, 16)).rotateX(
      ((mitad || 1) * Math.PI) / 2,
    ),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      k = z > 0 ? 1 - 0.55 * z * z : 1;
    p.setXYZ(i, p.getX(i) * rx * k, p.getY(i) * ry * k, z * l);
  }
  g.computeVertexNormals();
  return g;
};
// La luz de posición de la izquierda es roja
const aRojo = (d, i) => {
  if (Math.round((d.a[i * 4 + 3] * 255) / 32) == LUZ.nav) d.t.splice(i * 4, 3, 1, 0.16, 0.1);
};
// Cristal: refleja el cielo y deja ver el interior, teñido de dorado
const matVidrio = new T.MeshStandardMaterial({
  color: '#54524c',
  roughness: 0.03,
  metalness: 0.45,
  envMapIntensity: 1.25,
  transparent: true,
});
matVidrio.premultipliedAlpha = true;
matVidrio.depthWrite = false;
matVidrio.onBeforeCompile = s => {
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <opaque_fragment>',
      `float frV=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),4.),alV=mix(.42,.96,frV);
gl_FragColor=vec4(totalSpecular+vec3(.012,.011,.008)*reflectedLight.indirectDiffuse*alV*8.,alV);`,
    )
    .replace('#include <premultiplied_alpha_fragment>', '');
};
// Pintura del casco, las alas y las derivas
const pintarNave = ({ casco, px, PM, HH, LADO, techo, borde }) => {
  const P = pintor(LADO, LADO, { hex: '#d3d3cd', semilla: 11 }),
    { c, az } = P,
    NAR = '#cf430f',
    LOSA = '#1a1b1d',
    CARB = '#4b4a48',
    franja = (z0, z1, f0, f1, n = 40) => [
      ...[...Array(n + 1)].map((_, i) => z0 + ((z1 - z0) * i) / n).map(z => [px(z), f0(z) * HH]),
      ...[...Array(n + 1)].map((_, i) => z1 + ((z0 - z1) * i) / n).map(z => [px(z), f1(z) * HH]),
    ];
  // Losetas térmicas: negras, mates y casi iguales
  const losetas = (pts, [x, y, w, h], q = 23) => {
    P.zona(pts, LOSA, 0.72, 0);
    const rayas = [];
    for (const k of [c, P.m]) {
      k.save();
      k.beginPath();
      pts.forEach((p, i) => (i ? k.lineTo(...p) : k.moveTo(...p)));
      k.clip();
    }
    for (let j = 0; j * q < h; j++)
      for (let i = -1; i * q < w; i++) {
        const a = x + (i + (j % 2) * 0.5) * q,
          b = y + j * q,
          t = az();
        c.globalAlpha = 0.05 + 0.16 * az();
        c.fillStyle = t < 0.45 ? '#000' : t < 0.9 ? '#5b5a57' : '#a39c8f';
        c.fillRect(a, b, q, q);
        rayas.push([a + q, b], [a, b], [a, b + q], null);
      }
    P.junta(rayas, false, 0.42);
    c.globalAlpha = 1;
    c.restore();
    P.m.restore();
  };
  // ---- Casco: x = z, y = contorno de arriba abajo ----
  const cuad = [-6.32, -5.3, -4.15, -3.0, -1.95, -0.9, 0.35, 1.5, 2.62, 3.72, 4.72, 5.9];
  for (let i = 0; i < cuad.length - 1; i++) {
    const x = px(cuad[i]),
      w = px(cuad[i + 1]) - x;
    P.planchas(x, 0, w, HH, 165, { tono: 0.045 });
  }
  for (const z of cuad.slice(0, -1)) {
    P.junta(
      [
        [px(z), 0],
        [px(z), HH],
      ],
      false,
      0.95,
    );
    for (const s of [-6, 6]) P.remaches([px(z) + s, 3], [px(z) + s, HH - 3], 7);
  }
  // Panza
  const alt = curvaPanza,
    sB = z => casco.altura(z, alt(z));
  const panza = franja(-7.1, 3.72, sB, () => 1.006, 90);
  losetas(panza, [0, 0, px(3.72), HH]);
  P.junta(panza.slice(0, 91), false, 0.9);
  // Morro de carbono y banda naranja
  P.zona(
    franja(
      -7.1,
      -6.5,
      () => 0,
      () => 1,
      2,
    ),
    CARB,
    0.5,
    0.05,
  );
  P.junta(
    [
      [px(-6.5), 0],
      [px(-6.5), HH],
    ],
    false,
    1,
  );
  P.zona(
    franja(-6.32, -6.14, () => 0, sB, 4),
    NAR,
    0.34,
    0,
  );
  // Franja lateral que nace en el morro y se abre hacia la toma de aire
  const sM = z => casco.altura(z, 0.05 + 0.035 * (z + 6)),
    gr = z => 0.012 + 0.006 * (z + 6.2);
  P.zona(
    franja(
      -6.14,
      -2.9,
      z => Math.min(sB(z), sM(z)) - gr(z),
      z => Math.min(sB(z), sM(z)) + gr(z),
      40,
    ),
    NAR,
    0.34,
    0,
  );
  P.zona(
    franja(
      -6.14,
      -2.9,
      z => sM(z) - gr(z) - 0.012,
      z => sM(z) - gr(z) - 0.007,
      40,
    ),
    '#2b2e31',
    0.4,
    0,
  );
  // Franja trasera con filetes
  for (const [a, b, k] of [
    [2.72, 3.34, NAR],
    [2.6, 2.655, '#2b2e31'],
    [3.4, 3.455, '#2b2e31'],
  ])
    P.zona(
      franja(a, b, () => 0, sB, 3),
      k,
      0.34,
      0,
    );
  // Antirreflejos delante de la cabina e interior de la cabina
  P.zona(
    [
      [px(-6.0), 0],
      [px(-5.3), 0.11 * HH],
      ...[...Array(20)]
        .map((_, i) => -4.95 + (i * 2.98) / 19)
        .map(z => [px(z), (casco.altura(z, techo(z, borde(z))[1]) - 0.004) * HH]),
      [px(-1.97), 0],
    ],
    '#131416',
    0.82,
    0,
  );
  // Zona caliente de los motores: titanio desnudo que se tuesta hacia la tobera
  {
    const x = px(3.72),
      w = px(4.72) - x,
      g = c.createLinearGradient(x, 0, x + w, 0);
    for (const [k, h] of [
      [0, '#8f8a83'],
      [0.35, '#857b6e'],
      [0.6, '#6f5f52'],
      [0.78, '#54506a'],
      [0.9, '#5a4536'],
      [1, '#2a2523'],
    ])
      g.addColorStop(k, h);
    P.rect(x, 0, w, HH, '#888', 0.4, 0.95);
    c.fillStyle = g;
    c.fillRect(x, 0, w, HH);
    P.planchas(x, 0, w, HH, 90, { tono: 0.16, remache: 6 });
    P.junta(
      [
        [x, 0],
        [x, HH],
      ],
      false,
      1.2,
    );
    P.rect(px(4.72), 0, px(5.95) - px(4.72), HH, '#47423d', 0.5, 0.85);
    P.planchas(px(4.72), 0, px(5.9) - px(4.72), HH, 110, { tono: 0.15, remache: 6 });
  }
  // Registros, rejillas y tomas
  const reg = (z, s, w, h, o) => P.registro(px(z), s * HH, w, h, o);
  reg(-5.75, 0.3, 74, 40, { tono: 0.06, r: 6 });
  reg(-5.15, 0.34, 46, 60, { tono: -0.05 });
  reg(-4.7, 0.33, 60, 38, { r: 18, tono: 0.05 });
  reg(-3.75, 0.36, 92, 44, { tono: -0.04, r: 7 });
  reg(-1.55, 0.06, 88, 36, { tono: 0.07, r: 7 });
  reg(-0.3, 0.09, 64, 64, { r: 30, tono: -0.05 });
  reg(0.75, 0.05, 96, 40, { tono: 0.06 });
  reg(1.75, 0.12, 120, 46, { tono: -0.05, r: 8 });
  reg(0.9, 0.2, 60, 34, { tono: 0.05 });
  reg(2.05, 0.23, 70, 30, { r: 14, tono: 0.05 });
  for (const [z, s, w, h, n, v] of [
    [-1.3, 0.14, 62, 22, 9, true],
    [0.45, 0.145, 84, 26, 12, true],
    [2.15, 0.055, 56, 24, 8, true],
    [3.05, 0.1, 54, 30, 8, true],
    [4.9, 0.3, 60, 60, 8, true],
  ])
    P.rejilla(px(z), s * HH, w, h, n, v);
  // Tapón de repostaje
  c.lineWidth = 3;
  c.strokeStyle = '#a3160e';
  c.beginPath();
  c.arc(px(-0.12), 0.132 * HH, 15, 0, 7);
  c.stroke();
  // ---- Alas ----
  for (const bajo of [0, 1]) {
    const X = z => (z + 1.2) * PM + bajo * 680,
      Y = x => (x - 1.9) * PM + 770,
      bi = (x, s) => {
        const w = (x - 1.9) / 3.42;
        return [X(-1.1 + 2.35 * w + (4.2 - 2.52 * w) * s), Y(x)];
      },
      tira = (x0, x1, s0, s1) => [bi(x0, s0), bi(x0, s1), bi(x1, s1), bi(x1, s0)];
    P.rect(X(-1.2), 765, 680, 553, '#d3d3cd', 0.36, 0);
    if (bajo) losetas(tira(1.85, 5.4, -0.02, 1.02), [X(-1.2), 770, 680, 546]);
    else {
      // Largueros y costillas de verdad: a lo largo y a lo ancho del ala
      for (const s of [0.24, 0.42, 0.6, 0.735]) P.junta([bi(1.9, s), bi(5.32, s)], false, 0.8);
      for (const s of [0.24, 0.42, 0.6]) for (const e of [-0.008, 0.008]) P.remaches(bi(1.9, s + e), bi(5.32, s + e), 7);
      const cos_ = [2.55, 3.15, 3.7, 4.25, 4.8];
      cos_.forEach((x, i) => {
        const a = [0.07, 0.24, 0.42, 0.6, 0.735];
        for (let k = 0; k < 4; k++)
          if ((i + k) % 3) {
            P.junta([bi(x, a[k]), bi(x, a[k + 1])], false, 0.75);
            P.remaches(bi(x - 0.035, a[k] + 0.01), bi(x - 0.035, a[k + 1] - 0.01), 7);
          }
      });
      for (let i = 0; i < 26; i++) {
        const x = az(1.9, 5),
          s = az(0.08, 0.7);
        P.zona(tira(x, x + az(0.3, 0.6), s, s + az(0.1, 0.18)), az() < 0.5 ? '#fff' : '#3a3428', null, 0, az(0.02, 0.06));
      }
      for (const [x, s, w, h] of [
        [2.4, 0.3, 46, 30],
        [3.3, 0.47, 40, 26],
        [4.4, 0.3, 30, 24],
        [2.9, 0.63, 42, 20],
      ])
        P.registro(...bi(x, s), w, h, { r: 8, tono: 0.05 });
      // Zona por la que se puede pisar
      P.c.setLineDash([12, 7]);
      P.c.strokeStyle = '#3b3e42';
      P.c.lineWidth = 2;
      P.c.beginPath();
      [bi(2.2, 0.2), bi(4.6, 0.2), bi(4.6, 0.7), bi(2.2, 0.7)].forEach((p, i) => (i ? P.c.lineTo(...p) : P.c.moveTo(...p)));
      P.c.stroke();
      P.c.setLineDash([]);
    }
    // Borde de ataque de carbono
    P.zona(tira(1.85, 5.4, -0.02, 0.07), CARB, 0.48, 0.05);
    P.junta([bi(1.85, 0.07), bi(5.4, 0.07)], false, 0.9);
    for (let x = 2.3; x < 5.3; x += 0.42) P.junta([bi(x, 0), bi(x, 0.07)], false, 0.7);
    // Puntas naranjas
    P.zona(tira(4.86, 5.4, 0.07, 1.01), NAR, 0.34, 0);
    P.zona(tira(4.72, 4.765, 0.07, 1.01), '#2b2e31', 0.4, 0);
    P.junta([bi(4.86, 0.07), bi(4.86, 1)], false, 0.7);
    P.desconchones(X(-1), 772, 440, 520, 30, 2);
    if (!bajo) {
      P.ensucia(X(-1.2), 762, 680, 556, '#4a4436', 0.2, 1.1);
      for (let i = 0; i < 46; i++)
        P.chorreo(...bi(az(1.95, 5.2), az(0.2, 0.74)), az(30, 130), az(2, 7), '#3b352c', az(0.06, 0.2));
    }
  }
  // ---- Derivas ----
  {
    const X = z => (z - 2) * PM + 1362,
      Y = x => x * PM + 775,
      bi = (x, s) => {
        const w = x / 2.12;
        return [X(2.05 + 1.45 * w + (2.55 - 1.27 * w) * s), Y(x)];
      },
      tira = (x0, x1, s0, s1) => [bi(x0, s0), bi(x0, s1), bi(x1, s1), bi(x1, s0)];
    P.rect(1362, 767, 440, 372, NAR, 0.34, 0);
    P.zona(tira(-0.05, 0.2, -0.02, 1.02), '#d3d3cd', 0.36, 0);
    P.zona(tira(1.72, 1.86, 0.06, 1.02), '#e2e2dc', 0.36, 0);
    P.zona(tira(-0.05, 2.2, -0.02, 0.06), CARB, 0.48, 0.05);
    for (const s of [0.06, 0.3, 0.5]) P.junta([bi(0, s), bi(2.12, s)], false, 0.8);
    for (const x of [0.2, 0.62, 1.05, 1.45, 1.86]) {
      P.junta([bi(x, 0.06), bi(x, 0.7)], false, 0.75);
      P.remaches(bi(x + 0.035, 0.07), bi(x + 0.035, 0.69), 7);
    }
    P.registro(...bi(0.3, 0.14), 40, 34, { tono: 0.06 });
    P.registro(...bi(0.75, 0.55), 26, 40, { tono: -0.05 });
    P.ensucia(1362, 766, 440, 372, '#3a1206', 0.2, 1);
    for (let i = 0; i < 24; i++) P.chorreo(...bi(az(0.1, 2), az(0.1, 0.6)), az(30, 110), az(2, 6), '#3a1a10', az(0.08, 0.2));
  }
  // ---- Estabilizadores ----
  {
    const X = z => (z - 3.4) * PM + 1412,
      Y = x => x * PM + 1150,
      bi = (x, s) => {
        const w = x / 1.72;
        return [X(3.55 + 1.17 * w + (1.8 - 0.94 * w) * s), Y(x)];
      },
      tira = (x0, x1, s0, s1) => [bi(x0, s0), bi(x0, s1), bi(x1, s1), bi(x1, s0)];
    P.rect(1404, 1142, 386, 300, '#d3d3cd', 0.38, 0);
    P.zona(tira(-0.05, 1.8, -0.02, 0.08), CARB, 0.48, 0.05);
    P.zona(tira(1.36, 1.8, 0.08, 1.02), NAR, 0.34, 0);
    P.zona(tira(0, 0.5, 0.45, 1.02), '#6b6257', 0.45, 0.8, 0.85);
    for (const s of [0.08, 0.4, 0.68]) P.junta([bi(0, s), bi(1.72, s)], false, 0.75);
    for (const x of [0.5, 0.95, 1.36]) {
      P.junta([bi(x, 0.08), bi(x, 1)], false, 0.75);
      P.remaches(bi(x + 0.035, 0.1), bi(x + 0.035, 0.98), 7);
    }
    P.ensucia(1404, 1142, 386, 300, '#2c2620', 0.3, 1);
    for (let i = 0; i < 22; i++) P.chorreo(...bi(az(0.1, 1.6), az(0.1, 0.6)), az(30, 90), az(2, 6), '#2c2620', az(0.08, 0.24));
  }
  // ---- Tomas de aire: y = alrededor de la boca, desde el costado de fuera ----
  {
    const X = 1804,
      Y = v => 775 + v * 540;
    P.rect(X, 768, 244, 556, '#d3d3cd', 0.36, 0);
    losetas(
      [
        [X, Y(0.63)],
        [X + 244, Y(0.63)],
        [X + 244, Y(0.87)],
        [X, Y(0.87)],
      ],
      [X, Y(0.63), 244, 130],
    );
    P.rect(X, 768, 62, 556, NAR, 0.34, 0);
    P.rect(X + 68, 768, 7, 556, '#2b2e31', 0.4, 0);
    for (const x of [62, 150]) {
      P.junta(
        [
          [X + x, 768],
          [X + x, 1324],
        ],
        false,
        0.8,
      );
      P.remaches([X + x + 6, 770], [X + x + 6, 1322], 7);
    }
    for (const v of [0.12, 0.2, 0.3, 0.44, 0.56, 0.9])
      P.junta(
        [
          [X + 62, Y(v)],
          [X + 250, Y(v)],
        ],
        false,
        0.7,
      );
    P.registro(X + 90, Y(0.95), 44, 26, { tono: 0.05 });
    P.ensucia(X, 768, 244, 556, '#4a4436', 0.22, 1);
    P.desconchones(X, 768, 40, 556, 60, 2.4);
  }
  // ---- Hueco del tren ----
  P.rect(1036, 1496, 262, 120, '#3c3e3b', 0.75, 0.1);
  for (let i = 0; i <= 8; i++) {
    P.rect(1040 + i * 31, 1498, 7, 114, '#7d8079', 0.6, 0.2);
    P.rect(1047 + i * 31, 1498, 9, 114, '#0c0d0c', 0.9, 0);
  }
  for (const [y, k] of [
    [1516, '#b08a4a'],
    [1526, '#191a1b'],
    [1583, '#c9cac6'],
    [1592, '#191a1b'],
  ])
    P.rect(1040, y, 254, 4, k, 0.5, 0.2);
  {
    const g = c.createRadialGradient(1167, 1555, 20, 1167, 1555, 150);
    g.addColorStop(0, '#00000044');
    g.addColorStop(1, '#000000ee');
    c.fillStyle = g;
    c.fillRect(1036, 1496, 262, 120);
  }
  // ---- Uso: polvo, chorreones, hollín y pintura saltada ----
  P.ensucia(0, 0, px(3.7), HH, '#4a4436', 0.17, 1.3);
  for (let i = 0; i < 120; i++) {
    const z = cuad[1 + Math.floor(az(0, 9))];
    P.chorreo(px(z), az(0.03, 0.97) * HH, az(30, 150), az(2, 8), '#3b352c', az(0.05, 0.2));
  }
  for (const [z, s] of [
    [-0.9, 0.15],
    [1, 0.16],
    [2.5, 0.07],
    [3.4, 0.12],
    [-0.02, 0.13],
  ])
    for (let i = 0; i < 5; i++) P.chorreo(px(z), (s + az(-0.02, 0.025)) * HH, az(60, 190), az(5, 12), '#1f1b17', az(0.1, 0.26));
  {
    const g = c.createLinearGradient(px(3.1), 0, px(4.72), 0);
    g.addColorStop(0, '#1a161300');
    g.addColorStop(0.65, '#1a161355');
    g.addColorStop(1, '#0d0b0acc');
    c.fillStyle = g;
    c.fillRect(px(3.1), 0, px(4.72) - px(3.1), HH);
  }
  P.desconchones(px(-6.4), 0, px(-4) - px(-6.4), 0.5 * HH, 46, 2.2);
  P.desconchones(px(-1), 0, px(3.5) - px(-1), HH, 60, 2);
  return P.fin();
};
// Altura a la que empiezan las losetas de la panza
const curvaPanza = FORJA.curva([
  [-7.1, 0.06],
  [-6.5, -0.02],
  [-5.4, -0.15],
  [-4, -0.25],
  [-2, -0.33],
  [0, -0.38],
  [3, -0.36],
  [4.72, -0.3],
]);
// Calcas: letreros y emblemas sobre la piel, legibles por los dos lados
const calcasNave = ({ casco, PM, alas, ptDer, mDer, aroPiel }) => {
  const c = document.createElement('canvas').getContext('2d'),
    AN = 1024,
    AL = 512;
  c.canvas.width = AN;
  c.canvas.height = AL;
  const letra = (t, x, y, px_, max, color = '#26292c', peso = 700) => {
    c.font = `${peso} ${px_}px "Arial Narrow","Liberation Sans Narrow","Roboto Condensed",Arial,sans-serif`;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(t, x, y, max);
  };
  letra('PX-07', 6, 78, 168, 430);
  // Emblema: planeta con su órbita
  const emblema = (x, y, r) => {
    c.save();
    c.translate(x, y);
    c.fillStyle = '#1d3557';
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.fill();
    c.strokeStyle = '#e9e9e4';
    c.lineWidth = r * 0.07;
    c.beginPath();
    c.arc(0, 0, r * 0.9, 0, 7);
    c.stroke();
    c.fillStyle = '#e0561c';
    c.beginPath();
    c.arc(0, 0, r * 0.42, 0, 7);
    c.fill();
    c.fillStyle = '#f0a04a';
    c.beginPath();
    c.ellipse(-r * 0.1, -r * 0.12, r * 0.26, r * 0.1, -0.4, 0, 7);
    c.fill();
    c.rotate(-0.45);
    c.strokeStyle = '#f2f2ec';
    c.lineWidth = r * 0.08;
    c.beginPath();
    c.ellipse(0, 0, r * 0.78, r * 0.24, 0, -0.25, Math.PI + 0.25);
    c.stroke();
    c.fillStyle = '#f2f2ec';
    c.beginPath();
    c.arc(r * 0.74, -r * 0.08, r * 0.09, 0, 7);
    c.fill();
    c.restore();
  };
  emblema(530, 78, 72);
  letra('07', 620, 78, 150, 166, '#cf430f');
  letra('PLANETA Y ÓRBITA', 6, 200, 62, 546, '#26292c', 600);
  // Triángulo de peligro
  const peligro = (x, y, r) => {
    c.fillStyle = '#b3180e';
    c.beginPath();
    c.moveTo(x, y - r);
    c.lineTo(x + r, y + r * 0.8);
    c.lineTo(x - r, y + r * 0.8);
    c.fill();
    c.fillStyle = '#efefe9';
    c.fillRect(x - r * 0.1, y - r * 0.4, r * 0.2, r * 0.65);
    c.fillRect(x - r * 0.1, y + r * 0.4, r * 0.2, r * 0.2);
  };
  peligro(34, 288, 28);
  letra('PELIGRO', 72, 272, 38, 220, '#b3180e');
  letra('TOMA DE AIRE', 72, 308, 30, 220, '#b3180e');
  // Flecha de rescate
  c.fillStyle = '#e0a512';
  c.fillRect(330, 250, 210, 76);
  c.beginPath();
  c.moveTo(540, 236);
  c.lineTo(596, 288);
  c.lineTo(540, 340);
  c.fill();
  letra('RESCATE', 342, 276, 40, 190, '#141516');
  letra('TIRAR PARA ABRIR', 342, 310, 21, 190, '#141516');
  letra('NO PISAR', 6, 374, 40, 188);
  letra('PELIGRO · CHORRO DEL MOTOR', 210, 374, 32, 415, '#b3180e');
  // Franjas de aviso
  for (let i = 0; i < 20; i++) {
    c.fillStyle = i % 2 ? '#141516' : '#e0a512';
    c.beginPath();
    c.moveTo(620 + i * 20, 240);
    c.lineTo(640 + i * 20, 240);
    c.lineTo(620 + i * 20, 268);
    c.lineTo(600 + i * 20, 268);
    c.fill();
  }
  // Rótulos pequeños de mantenimiento
  [
    ['OXÍGENO LÍQUIDO', 'LLENAR ANTES DEL VUELO'],
    ['PUNTO DE GATO', 'CARGA MÁX. 9 t'],
    ['CORRIENTE 28 V', 'CERRAR TRAS EL USO'],
    ['TOMA DE TIERRA', 'CONECTAR PRIMERO'],
  ].forEach(([a, b], i) => {
    c.strokeStyle = '#26292c';
    c.lineWidth = 2.5;
    c.strokeRect(8 + i * 252, 412, 236, 88);
    letra(a, 20 + i * 252, 438, 26, 212);
    letra(b, 20 + i * 252, 472, 18, 212);
  });
  // Registro repetido en pequeño
  letra('PX-07', 640, 320, 60, 180);
  const d = FORJA.malla(),
    uc = [],
    f = { c: [1, 1, 1], a: [0.42, 0, 1, 0] };
  const pega = (G, N_, uvL, r) => {
    const ni = G.length - 1,
      nj = G[0].length - 1;
    FORJA.red(d, G, { f, uv: (i, j) => uvL[i][j], n: (i, j) => N_[i][j], rev: true });
    for (let i = 0; i <= ni; i++)
      for (let j = 0; j <= nj; j++) uc.push((r[0] + (r[2] * i) / ni) / AN, (r[1] + (r[3] * j) / nj) / AL);
  };
  // En el casco: centro z y s, ancho en metros, lado 1 derecho, -1 izquierdo, 0 los dos
  const enCasco = (r, z, s, w, lado = 0) => {
    const h = (w * r[3]) / r[2],
      L = casco.largo(z),
      n = Math.max(3, Math.ceil(w / 0.12)),
      k = Math.max(2, Math.ceil(h / 0.08));
    for (const q of lado ? [lado] : [1, -1]) {
      const G = [],
        M = [],
        U_ = [];
      for (let i = 0; i <= n; i++) {
        (G.push([]), M.push([]), U_.push([]));
        for (let j = 0; j <= k; j++) {
          const zz = z + q * (0.5 - i / n) * w,
            ss_ = s + ((j / k - 0.5) * h) / L,
            p = casco.punto(zz, ss_),
            e = casco.nor(p[0], p[1], p[2], p[2]);
          G[i].push([q * (p[0] + e[0] * aroPiel), p[1] + e[1] * aroPiel, zz]);
          M[i].push([q * e[0], e[1], e[2]]);
          U_[i].push([((zz + 7.1) * PM) / 2048, (ss_ * 760) / 2048]);
        }
      }
      pega(G, M, U_, r);
    }
  };
  const R_ = {
    grande: [0, 0, 440, 156],
    emblema: [457, 5, 146, 146],
    num: [612, 4, 180, 150],
    nombre: [0, 164, 560, 72],
    toma: [0, 244, 300, 90],
    rescate: [324, 232, 276, 112],
    pisar: [0, 350, 200, 48],
    chorro: [204, 350, 430, 48],
    franja: [600, 240, 400, 28],
    r0: [4, 408, 244, 96],
    r1: [256, 408, 244, 96],
    r2: [508, 408, 244, 96],
    r3: [760, 408, 244, 96],
    chico: [636, 286, 190, 68],
  };
  enCasco(R_.num, -5.55, 0.33, 0.44);
  enCasco(R_.rescate, -3.85, 0.3, 0.44);
  enCasco(R_.nombre, -2.85, 0.27, 1.05);
  enCasco(R_.r0, -4.45, 0.38, 0.2);
  enCasco(R_.r2, -5.0, 0.42, 0.17);
  enCasco(R_.pisar, 0.55, 0.245, 0.3);
  enCasco(R_.chorro, 3.25, 0.2, 0.72);
  enCasco(R_.r3, 2.0, 0.07, 0.22);
  enCasco(R_.r1, 1.2, 0.17, 0.2);
  // En superficies planas: pt(a, b) → punto; los ejes dan el sentido de la lectura
  const enPlano = (r, pt, n, uvp) => {
    const G = [],
      M = [],
      U_ = [];
    for (let i = 0; i <= 8; i++) {
      (G.push([]), M.push([]), U_.push([]));
      for (let j = 0; j <= 4; j++) {
        const p = pt(i / 8, j / 4);
        G[i].push([p.x + n.x * aroPiel, p.y + n.y * aroPiel, p.z + n.z * aroPiel]);
        M[i].push([n.x, n.y, n.z]);
        U_[i].push(uvp(i / 8, j / 4));
      }
    }
    pega(G, M, U_, r);
  };
  // Alas: matrícula en la derecha y emblema en la izquierda, para leerlas desde atrás
  const alaCalca = (r, x0, z0, w, lado) => {
    const h = (w * r[3]) / r[2],
      n = V(0, 1, 0);
    enPlano(
      r,
      (a, b) => {
        const x = lado > 0 ? x0 + a * w : x0 + (1 - a) * w,
          p = alas.pt(x, z0 + b * h, 1);
        return V(lado * p[0], p[1], p[2]);
      },
      n,
      (a, b) => [((z0 + b * h + 1.2) * PM) / 2048, ((lado > 0 ? a : 1 - a) * w + x0 - 1.9) * (PM / 2048) + 770 / 2048],
    );
  };
  alaCalca(R_.grande, 2.95, 1, 1.5, 1);
  alaCalca(R_.emblema, 3.3, 0.85, 0.78, -1);
  alaCalca(R_.pisar, 2.5, 1.86, 0.34, 1);
  alaCalca(R_.pisar, 2.5, 1.86, 0.34, -1);
  // Derivas, por fuera y por dentro
  const nDer = V(0, 1, 0).transformDirection(mDer);
  for (const lado of [1, -1])
    for (const cara of [1, -1])
      for (const [r, x0, z0, w] of [
        [R_.emblema, 1.0, 3.25, 0.5],
        [R_.chico, 0.5, 2.72, 1],
      ]) {
        // cara 1: la de dentro (arriba del perfil)
        const h = (w * r[3]) / r[2],
          haciaAtras = cara > 0 == lado > 0,
          q = (a, b) => [x0 + (1 - b) * h, z0 + (haciaAtras ? a : 1 - a) * w],
          n = nDer.clone().multiplyScalar(cara);
        n.x *= lado;
        enPlano(
          r,
          (a, b) => {
            const [x, z] = q(a, b),
              p = V(...ptDer(x, z, cara)).applyMatrix4(mDer);
            p.x *= lado;
            return p;
          },
          n,
          (a, b) => {
            const [x, z] = q(a, b);
            return [((z - 2) * PM + 1362) / 2048, (x * PM + 775) / 2048];
          },
        );
      }
  const g = FORJA.cerrar(d, 'calcas');
  g.setAttribute('uvc', new T.Float32BufferAttribute(uc, 2));
  const tex = new T.CanvasTexture(c.canvas);
  tex.flipY = false;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return { geo: g, tex };
};
// ---- Nave del jugador ----
// Avión espacial blanco y naranja: fuselaje fundido con las góndolas de los dos motores, alas con alerones, derivas gemelas y panza de
// losetas negras contra el calor de la reentrada.
const { ship, gear, fl, moverNave, NAVE } = (() => {
  const F = FORJA,
    { ac, curva, selip, unir, poner, torno, red, tapa, caja, tubo, plancha, ala, ambos, en } = F,
    H = Math.PI / 2,
    ZB = -1.95, // mamparo detrás de la cabina
    Z0 = -0.9, // donde acaba la toma de aire y empieza la góndola
    Z1 = 4.72, // borde de la góndola: a partir de aquí, la tobera
    TOB = V(1.34, 0, 0), // centro de la tobera derecha; z: cuánto se abre
    LADO = 2048,
    PM = LADO / 13, // píxeles del lienzo por metro
    HH = 760; // alto de la piel del casco en el lienzo
  const px = z => (z + 7.1) * PM,
    memo = f => {
      const m = new Map();
      return z => {
        let v = m.get(z);
        if (!v) m.set(z, (v = f(z)));
        return v;
      };
    };
  // ---- Forma del casco ----
  // z, semiancho, alto por encima, alto por debajo, centro
  const cuerpo = memo(
      curva([
        [-7.1, 0.02, 0.02, 0.02, -0.12],
        [-6.95, 0.1, 0.085, 0.08, -0.12],
        [-6.6, 0.2, 0.165, 0.155, -0.11],
        [-6, 0.34, 0.285, 0.26, -0.08],
        [-5.2, 0.52, 0.435, 0.4, -0.04],
        [-4.3, 0.68, 0.57, 0.53, -0.01],
        [-3.2, 0.81, 0.66, 0.63, 0],
        [-1.8, 0.9, 0.71, 0.71, 0],
        [0, 0.94, 0.7, 0.75, 0],
        [1.6, 0.9, 0.64, 0.72, 0],
        [3, 0.8, 0.56, 0.6, 0],
        [4.2, 0.62, 0.42, 0.44, 0.01],
        [5.2, 0.34, 0.22, 0.24, 0.02],
        [5.9, 0.13, 0.085, 0.085, 0.03],
      ]),
    ),
    // Cúpula y, detrás, el lomo que la continúa: semiancho y altura del punto más alto
    cupula = memo(
      curva([
        [-5.1, 0.05, 0.4],
        [-4.75, 0.28, 0.66],
        [-4.35, 0.4, 0.93],
        [-3.85, 0.48, 1.17],
        [-3.3, 0.515, 1.31],
        [-2.7, 0.53, 1.355],
        [-2, 0.52, 1.31],
        [-1.1, 0.48, 1.19],
        [0.2, 0.42, 1.03],
        [1.6, 0.35, 0.86],
        [3, 0.27, 0.68],
        [4.4, 0.18, 0.4],
      ]),
    ),
    RAIZ = [1.9, 0.22, -1.1, 4.2, 0.066],
    PUNTA = [5.32, 0.02, 1.25, 1.68, 0.052],
    // Extensión del borde de ataque y arranque del ala: semiancho y grosor
    raizAla = memo(z => {
      const [x, g] = curva([
          [-4.8, 0.4, 0.01],
          [-4.2, 0.74, 0.03],
          [-3.2, 1.04, 0.042],
          [-2.2, 1.32, 0.05],
          [-1.5, 1.62, 0.055],
          [-1, 1.98, 0.06],
          [-0.6, 2.16, 0.08],
          [3, 2.16, 0.05],
          [3.4, 1.9, 0.03],
        ])(z),
        s = (z - RAIZ[2]) / RAIZ[3],
        e =
          s > 0.02 && s < 1
            ? 5 * RAIZ[4] * RAIZ[3] * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4)
            : 0;
      return [x, Math.max(g, e * 1.26 + 0.012), z < -1.3 ? 2.4 : 2.4 + 3.6 * ss(-1.3, -0.4, z)];
    }),
    // Góndola: centro x y, semiejes, cuadratura
    gondola = memo(
      curva([
        [-2.6, 1.42, -0.25, 0.37, 0.4, 4.6],
        [-0.9, 1.43, -0.2, 0.42, 0.46, 4.6],
        [1, 1.4, -0.11, 0.52, 0.55, 3.2],
        [2.6, 1.36, -0.03, 0.59, 0.6, 2.4],
        [4, 1.34, 0, 0.605, 0.605, 2],
        [4.75, 1.34, 0, 0.575, 0.575, 2],
      ]),
    );
  const soloCuerpo = (x, y, z) => {
    const [a, t, b, c] = cuerpo(z);
    return selip(x, y - c, a, y > c ? t : b, y > c ? 2 : 2.25);
  };
  const forma = (x, y, z, za) => {
    let d = soloCuerpo(x, y, z);
    if (za > ZB) {
      const [w, h] = cupula(z);
      d = unir(d, selip(x, y - 0.3, w, y > 0.3 ? h - 0.3 : 0.6, 2.25) + 0.45 * ss(3.9, 5.3, z), 0.3);
    }
    if (za > -4.7 && za < 3.4) {
      const [w, g, n] = raizAla(z);
      d = unir(d, selip(x, y - 0.22, w, g, n), 0.13);
    }
    if (za > Z0 && za < Z1) {
      const [gx, gy, a, b, n] = gondola(z);
      d = unir(d, selip(x - gx, y - gy, a, b, n), 0.06 + 0.3 * ss(Z0, 1.5, z));
    }
    return d;
  };
  const sec = (a, b, n) => [...Array(n)].map((_, i) => a + ((b - a) * i) / n),
    E = 1e-4,
    zs = [
      ...[-7.08, -7.05, -7, -6.92, -6.8, -6.65, -6.45, -6.25],
      ...sec(-6.05, ZB, 24),
      ZB,
      ZB + E,
      ...sec(ZB + 0.12, Z0, 8),
      Z0,
      Z0 + E,
      ...sec(Z0 + 0.12, 3.3, 27),
      ...sec(3.3, Z1, 11),
      Z1 - E,
      Z1,
      ...sec(Z1 + 0.1, 5.9, 8),
      5.9,
    ];
  const d = F.malla(),
    casco = F.casco(d, { F: forma, zs, lados: 42, uv: (z, s) => [px(z) / LADO, (s * HH) / LADO] });
  // Coloca algo sobre la piel: el eje y local es la normal y -z el morro
  const enPiel = (z, s, lado, f, hunde = 0) => {
    const p = casco.punto(z, s),
      n = V(...casco.nor(p[0], p[1], p[2], p[2])),
      eje = V(0, 0, 1).addScaledVector(n, -n.z).normalize(),
      x = V().crossVectors(n, eje),
      m = F.marca(d);
    f();
    F.mover(
      d,
      m,
      new T.Matrix4().makeBasis(x, n, eje).setPosition(
        V(...p)
          .addScaledVector(n, -hunde)
          .multiply(V(1, 1, 1)),
      ),
    );
    if (lado > 1) F.espejar(d, m);
  };
  torno(
    d,
    [
      [5.9, 0.1],
      [5.95, 0.1],
      [5.97, 0.085],
      [5.97, 0.055],
    ],
    20,
    'quemado',
    { y: 0.03 },
  );
  torno(
    d,
    [
      [5.955, 0.055],
      [5.985, 0.045],
      [6, 0],
    ],
    16,
    ac(['#ffffff', 0.2, 0], { luz: LUZ.nav }),
    { y: 0.03 },
  );
  // Sonda del morro
  torno(
    d,
    [
      [-7.86, 0.004],
      [-7.85, 0.009],
      [-7.4, 0.011],
      [-7.38, 0.02],
      [-7.06, 0.03],
    ],
    12,
    'acero',
    { y: -0.12 },
  );

  // ---- Tomas de aire ----
  const NC = 52,
    unidad = F.contorno(1, 1.09, 4.6, NC), // proporción de la boca
    bocaZ = y => -2.62 + 0.62 * ((1 - y / 1.09) / 2),
    en1 = (z, j, mete = 0) => {
      const [gx, gy, a, b] = gondola(z),
        q = unidad[j];
      return [gx + q[0] * (a - mete), gy + (q[1] / 1.09) * (b - mete), z];
    },
    filasT = [];
  for (let i = 0; i <= 9; i++) filasT.push([0, 1 - i / 9, 0.0]);
  for (const [z, m] of [
    [-0.012, 0.006],
    [-0.018, 0.016],
    [-0.01, 0.028],
    [0.012, 0.036],
  ])
    filasT.push([1, z, m]);
  for (let i = 1; i <= 9; i++) filasT.push([2, i / 9, 0.04]);
  const interior = ac(['#b9bab6', 0.5, 0]),
    hondo1 = ac(['#3a3b3c', 0.6, 0.3]);
  ambos(d, () => {
    red(
      d,
      filasT.map(([t, a, mete]) =>
        unidad.map((q, j) => {
          const z0 = bocaZ(q[1]);
          if (t == 0) return en1(z0 + (Z0 + 0.01 - z0) * a, j);
          if (t == 1) return en1(z0 + a, j, mete);
          const z = z0 + (Z0 - 0.16 - z0) * a,
            p = en1(z, j, mete + 0.03 * a),
            g = (j / NC) * 2 * Math.PI,
            k = ss(0.35, 1, a),
            [gx, gy] = gondola(z);
          return [p[0] + (gx + 0.345 * Math.cos(g) - p[0]) * k, p[1] + (gy + 0.345 * Math.sin(g) - p[1]) * k, z];
        }),
      ),
      {
        cierra: true,
        f: i => (i <= 9 ? F.PINTADO : i <= 13 ? ac('acero') : i <= 15 ? interior : hondo1),
        uv: (i, j) => [(1808 + filasT[i][1] * 236) / LADO, (775 + (j / NC) * 540) / LADO],
      },
    );
    // Ventilador al fondo
    const [gx, gy] = gondola(Z0 - 0.15),
      zf = Z0 - 0.17;
    torno(
      d,
      [
        [zf + 0.1, 0.36],
        [zf + 0.1, 0.06],
      ].reverse(),
      20,
      'hueco',
      { x: gx, y: gy },
    );
    torno(
      d,
      [
        [zf - 0.24, 0],
        [zf - 0.2, 0.035],
        [zf - 0.1, 0.075],
        [zf + 0.06, 0.1],
      ],
      20,
      'acero',
      { x: gx, y: gy },
    );
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * 2 * Math.PI;
      en(d, gx, gy, zf + 0.02, 0, 0, a, () => poner(d, caja(0.28, 0.01, 0.1, 0.003), 'titanio', 0.21, 0, 0, 0.75, 0, 0));
    }
    // Placa que separa el aire pegado al fuselaje
    en(d, 1.0, -0.22, -2.25, 0, 0, -H, () =>
      poner(
        d,
        plancha(
          [
            [-0.36, -0.62],
            [0.3, -0.12],
            [0.34, 0.75],
            [-0.36, 0.75],
          ],
          0.03,
          0.008,
        ),
        'grisOsc',
      ),
    );
  });

  // ---- Alas ----
  const uvAla = (x, z, abajo) => [((z + 1.2) * PM + (abajo ? 680 : 0)) / LADO, (x * PM + 770) / LADO],
    alas = {};
  const enPiezas = {};
  ambos(
    d,
    () => {
      const c = { uv: uvAla };
      alas.pt = ala(d, RAIZ, PUNTA, { ...c, c: [0, 0.735], nc: 16, ns: 14 });
      ala(d, RAIZ, PUNTA, { ...c, c: [0.735, 1], s: [0, 0.088], ns: 1, nc: 5, tapa1: true });
      ala(d, RAIZ, PUNTA, { ...c, c: [0.735, 1], s: [0.93, 1], ns: 1, nc: 5, tapa0: true });
      ala(d, RAIZ, PUNTA, { ...c, c: [0.747, 1], s: [0.093, 0.5], ns: 6, nc: 6, pz: 3, tapa0: true, tapa1: true });
      ala(d, RAIZ, PUNTA, { ...c, c: [0.747, 1], s: [0.505, 0.925], ns: 6, nc: 6, pz: 1, tapa0: true, tapa1: true });
      // Carenados de los mecanismos de los flaps
      for (const w of [0.2, 0.42, 0.62, 0.85]) {
        const x = RAIZ[0] + (PUNTA[0] - RAIZ[0]) * w,
          c0 = RAIZ[3] + (PUNTA[3] - RAIZ[3]) * w,
          z = RAIZ[2] + (PUNTA[2] - RAIZ[2]) * w + c0 * 0.74,
          y = alas.pt(x, z - 0.1, -1)[1];
        for (const q of [-1, 1])
          poner(
            d,
            gota(0.055, 0.055 + 0.016 * c0, 0.34 + 0.13 * c0, q),
            'blanco',
            x,
            y - 0.012,
            z + 0.02,
            0,
            0,
            0,
            1,
            1,
            1,
            q < 0 ? 0 : w < 0.5 ? 3 : 1,
          );
      }
      // Punta: góndola del cañón, luz de posición y descargadores de estática
      torno(
        d,
        [
          [0.5, 0.045],
          [0.52, 0.07],
          [0.66, 0.105],
          [0.661, 0.1052],
          [0.9, 0.131],
          [0.901, 0.1312],
          [1.06, 0.139],
          [1.061, 0.139],
          [1.5, 0.145],
          [1.9, 0.145],
          [1.901, 0.145],
          [1.925, 0.145],
          [1.926, 0.145],
          [2.6, 0.14],
          [2.601, 0.14],
          [2.74, 0.132],
          [2.741, 0.132],
          [3.15, 0.1],
          [3.5, 0.045],
          [3.53, 0.02],
          [3.53, 0],
        ],
        24,
        z =>
          z > 0.9 && z < 1.0605
            ? ac('naranja')
            : z < 0.6605 || (z > 1.9005 && z < 1.9255) || (z > 2.6005 && z < 2.7405)
              ? ac('grisOsc')
              : ac('blanco'),
        { x: 5.42, y: -0.06 },
      );
      torno(
        d,
        [
          [0.6, 0],
          [0.6, 0.02],
          [0.12, 0.02],
          [0.1, 0.026],
          [0.0, 0.026],
          [-0.01, 0.031],
          [0.1, 0.034],
          [0.6, 0.034],
        ],
        14,
        'quemado',
        { x: 5.42, y: -0.1 },
      );
      torno(
        d,
        [
          [0.505, 0],
          [0.505, 0.05],
        ],
        14,
        'negro',
        { x: 5.42, y: -0.06 },
      );
      poner(d, sp(1, 16, 10), ac(['#1dff6a', 0.15, 0], { luz: LUZ.nav }), 5.55, -0.05, 1.36, 0, 0, 0, 0.022, 0.034, 0.13);
      for (const [x, z] of [
        [3.1, 3.05],
        [4.3, 3],
        [5.1, 2.95],
      ])
        poner(d, cy(0.004, 0.007, 0.16, 5), 'negro', x, 0.2 - (x - 1.9) * 0.058, z + 0.1, H);
    },
    aRojo,
  );

  // ---- Derivas ----
  const CANTO = (68 * Math.PI) / 180,
    uvDer = (x, z) => [((z - 2) * PM + 1362) / LADO, (x * PM + 775) / LADO],
    DR = [0, 0, 2.05, 2.55, 0.06],
    DP = [2.12, 0, 3.5, 1.28, 0.05],
    mDer = new T.Matrix4().compose(V(1.44, 0.42, 0), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), CANTO), V(1, 1, 1));
  let ptDer;
  ambos(d, () => {
    const m = F.marca(d),
      c = { uv: uvDer, comba: 0 };
    ptDer = ala(d, DR, DP, { ...c, c: [0, 0.7], nc: 12, ns: 9, redonda: true, tapa1: true });
    ala(d, DR, DP, { ...c, c: [0.7, 1], s: [0, 0.14], ns: 1, nc: 4, tapa1: true });
    ala(d, DR, DP, { ...c, c: [0.7, 1], s: [0.88, 1], ns: 1, nc: 4, tapa0: true, tapa1: true, redonda: true });
    ala(d, DR, DP, { ...c, c: [0.713, 1], s: [0.145, 0.875], ns: 6, nc: 5, pz: 7, tapa0: true, tapa1: true });
    // Remate con la luz de destello, y antenas
    torno(
      d,
      [
        [3.44, 0],
        [3.5, 0.03],
        [3.7, 0.052],
        [4.5, 0.052],
        [4.78, 0.03],
        [4.84, 0],
      ],
      14,
      z => ac(z > 4.6 ? 'negro' : 'grisOsc'),
      { x: 2.13 },
    );
    poner(d, sp(1, 12, 8), ac(['#ffffff', 0.15, 0], { luz: LUZ.destello }), 2.175, 0, 3.66, 0, 0, 0, 0.03, 0.03, 0.06);
    for (const s of [0.35, 0.5, 0.65]) poner(d, cy(0.004, 0.007, 0.14, 5), 'negro', s * 2.1, 0, 4.66 + s * 0.15, H);
    // Tira luminosa de formación
    for (const s of [1, -1])
      poner(d, caja(0.035, 0.006, 0.5, 0.002), ac(['#8d977c', 0.35, 0], { luz: LUZ.tira }), 1.5, s * 0.051, 3.82, 0, 0.28);
    F.mover(d, m, mDer);
    // Arranque carenado sobre la góndola
    poner(d, gota(0.13, 0.16, 1.5), 'blanco', 1.45, 0.46, 3.3, 0, 0, -0.38);
  });

  // ---- Estabilizadores enteros ----
  const uvEst = (x, z) => [((z - 3.4) * PM + 1412) / LADO, (x * PM + 1150) / LADO];
  ambos(d, () => {
    const m = F.marca(d);
    ala(d, [0, 0, 3.55, 1.8, 0.055], [1.72, 0, 4.72, 0.86, 0.045], {
      uv: uvEst,
      comba: 0,
      nc: 12,
      ns: 7,
      pz: 5,
      redonda: true,
      tapa0: true,
      tapa1: true,
    });
    F.mover(d, m, new T.Matrix4().compose(V(1.93, -0.12, 0), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -0.06), V(1, 1, 1)));
    poner(d, cy(0.09, 0.09, 0.2, 16), 'acero', 1.9, -0.12, 4.42, 0, 0, H);
  });

  // ---- Toberas: pétalos móviles por fuera y por dentro, túnel, aros del quemador y turbina ----
  const NP = 16,
    azP = azarFijo(41);
  // Color del metal recalentado: del gris al azul, morado y paja, y hollín en el borde
  const calor = curva([
    [0, 0.2, 0.19, 0.185],
    [0.22, 0.27, 0.25, 0.235],
    [0.42, 0.2, 0.22, 0.34],
    [0.56, 0.3, 0.2, 0.28],
    [0.7, 0.42, 0.3, 0.17],
    [0.86, 0.2, 0.165, 0.15],
    [1, 0.075, 0.07, 0.07],
  ]);
  const tobera = () => {
    const X = TOB.x,
      Y = TOB.y,
      quem = (k, q) => {
        const c = calor(k).map(v => Math.sqrt(v * q));
        return { c, a: [0.36 + 0.3 * ss(0.7, 1, k), 1, 0, 0] };
      };
    torno(
      d,
      [
        [4.55, 0.565],
        [4.78, 0.565],
        [4.8, 0.555],
        [4.8, 0.5],
      ],
      48,
      'quemado',
      { x: X, y: Y },
    );
    const ro = z => 0.56 - 0.1 * ss(4.72, 5.55, z) - 0.018 * (z - 4.72),
      ri = z => 0.36 + 0.06 * ((z - 4.95) / 0.55);
    for (let i = 0; i < NP; i++) {
      const q = azP(0.8, 1.15),
        a0 = (i / NP) * 2 * Math.PI,
        an = (2 * Math.PI) / NP;
      // Pétalo: lomo levantado y bordes a menor altura
      const filas = [0, 0.2, 0.42, 0.62, 0.8, 0.96, 1],
        cols = [-0.47, -0.43, 0, 0.43, 0.47];
      red(
        d,
        filas.map(t =>
          cols.map(c => {
            const z = 4.74 + 0.74 * t,
              r = ro(z) + (Math.abs(c) > 0.46 ? -0.022 : 0.004 + 0.012 * (1 - (c / 0.47) ** 2)) - (t == 1 ? 0.016 : 0),
              a = a0 - c * an;
            return [X + Math.cos(a) * r, Y + Math.sin(a) * r, z];
          }),
        ),
        { f: r => quem(filas[r], q), pz: 17 },
      );
      // Nervio central
      red(
        d,
        [0.03, 0.1, 0.5, 0.8, 0.86].map((t, e) =>
          [-0.05, -0.035, 0.035, 0.05].map((c, g) => {
            const z = 4.74 + 0.74 * t,
              r = ro(z) + (g % 3 && e % 4 ? 0.036 : 0.008),
              a = a0 - c * an;
            return [X + Math.cos(a) * r, Y + Math.sin(a) * r, z];
          }),
        ),
        { f: r => quem([0.03, 0.1, 0.5, 0.8, 0.86][r], q * 1.15), pz: 17 },
      );
      // Cara interior, clara y con hollín
      red(
        d,
        [0, 0.3, 0.6, 1].map(t =>
          [-0.48, -0.44, 0, 0.44, 0.48].map(c => {
            const z = 5.485 - 0.53 * t,
              r = ri(z) + (Math.abs(c) > 0.46 ? 0.014 : 0) + (t ? 0 : 0.012),
              a = a0 - c * an;
            return [X + Math.cos(a) * r, Y + Math.sin(a) * r, z];
          }),
        ),
        {
          f: r => ac([['#3d3833', '#7a7066', '#8d8175', '#4a433d'][r], 0.62, 0.55], { luz: LUZ.calor }),
          pz: 17,
        },
      );
      // Tirante hidráulico
      const ac1 = a0 + an / 2;
      en(d, X, Y, 0, 0, 0, ac1, () => {
        poner(d, caja(0.03, 0.028, 0.2, 0.006), 'acero', 0.572, 0, 4.66);
        poner(d, cy(0.007, 0.007, 0.17, 6), 'cromo', 0.56, 0, 4.82, H - 0.1, 0, 0, 1, 1, 1, 17);
      });
    }
    // Sellos entre pétalos
    torno(
      d,
      [
        [4.74, 0.538],
        [5.0, 0.52],
        [5.25, 0.478],
        [5.47, 0.437],
      ],
      48,
      ac(['#2a2725', 0.6, 0.8]),
      { x: X, y: Y, pz: 17 },
    );
    torno(
      d,
      [
        [5.47, 0.437],
        [5.475, 0.432],
        [5.2, 0.4],
        [4.95, 0.372],
      ],
      48,
      ac(['#26221f', 0.7, 0.6], { luz: LUZ.calor }),
      { x: X, y: Y, pz: 17 },
    );
    // Túnel
    torno(
      d,
      [
        [4.96, 0.385],
        [4.8, 0.42],
        [4.4, 0.45],
        [3.7, 0.45],
      ],
      40,
      ac(['#2c2825', 0.7, 0.5], { luz: LUZ.calor }),
      { x: X, y: Y },
    );
    torno(
      d,
      [
        [3.72, 0.45],
        [3.72, 0.1],
      ],
      32,
      ac(['#191715', 0.8, 0.4], { luz: LUZ.calor }),
      { x: X, y: Y },
    );
    torno(
      d,
      [
        [3.7, 0.2],
        [3.85, 0.19],
        [4.1, 0.1],
        [4.16, 0],
      ],
      24,
      ac(['#4d463f', 0.5, 0.9], { luz: LUZ.calor }),
      { x: X, y: Y },
    );
    for (const r of [0.14, 0.26, 0.37])
      torno(
        d,
        [
          [4.29, r],
          [4.36, r - 0.018],
          [4.31, r],
          [4.36, r + 0.018],
          [4.29, r],
        ].reverse(),
        26,
        ac(['#57493d', 0.5, 0.9], { luz: LUZ.calor }),
        { x: X, y: Y },
      );
    for (let i = 0; i < 12; i++)
      en(d, X, Y, 4.32, 0, 0, (i / 12) * 2 * Math.PI, () =>
        poner(d, caja(0.4, 0.014, 0.05, 0.004), ac(['#4d4138', 0.5, 0.9], { luz: LUZ.calor }), 0.23),
      );
    for (let i = 0; i < 18; i++)
      en(d, X, Y, 3.8, 0, 0, (i / 18) * 2 * Math.PI, () =>
        poner(d, caja(0.24, 0.008, 0.07, 0.003), ac(['#5a5048', 0.45, 0.9], { luz: LUZ.calor }), 0.32, 0, 0, 0.6),
      );
  };
  ambos(d, tobera);

  // ---- Detalles de la piel ----
  // Propulsores de maniobra: placa con tres toberas pequeñas
  const rcs = () => {
    poner(d, caja(0.2, 0.02, 0.34, 0.007), 'grisOsc', 0, 0, 0);
    for (const z of [-0.1, 0, 0.1]) {
      const m = F.marca(d);
      torno(
        d,
        [
          [-0.01, 0.012],
          [0.012, 0.018],
          [0.03, 0.036],
          [0.034, 0.039],
          [0.03, 0.041],
          [-0.01, 0.041],
        ].reverse(),
        14,
        'quemado',
      );
      F.mover(d, m, new T.Matrix4().compose(V(0, 0, z), new T.Quaternion().setFromEuler(new T.Euler(-H, 0, 0)), V(1, 1, 1)));
      poner(d, cy(0.02, 0.02, 0.002, 10), 'hueco', 0, 0.011, z);
    }
  };
  enPiel(-5.95, 0.3, 2, rcs, 0.004);
  enPiel(-5.95, 0.72, 2, rcs, 0.004);
  enPiel(4.0, 0.14, 2, rcs, 0.004);
  // Antenas de hoja, baliza y sensores
  const hoja = (h, c) => () => ala2(0, 0, 0, h, c);
  function ala2(x, y, z, h, c) {
    const m = F.marca(d);
    ala(d, [0, 0, -c / 2, c, 0.1], [h, 0, -c / 2 + h * 0.75, c * 0.5, 0.1], {
      uv: () => [0, 0],
      f: ac('grisOsc'),
      comba: 0,
      nc: 6,
      ns: 2,
      redonda: true,
      tapa1: true,
    });
    F.mover(d, m, new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), H), V(1, 1, 1)));
  }
  enPiel(0.15, 0, 1, hoja(0.26, 0.3), 0.01);
  enPiel(-5.0, 1, 1, hoja(0.16, 0.22), 0.01);
  enPiel(2.3, 1, 1, hoja(0.2, 0.26), 0.01);
  const bulbo = luz => () => {
    poner(d, cy(0.05, 0.06, 0.02, 18), 'alu', 0, 0.006, 0);
    poner(d, sp(0.036, 14, 8), ac(['#ff2410', 0.12, 0], { luz }), 0, 0.014, 0);
  };
  enPiel(1.5, 0, 1, bulbo(LUZ.destello), 0);
  enPiel(0.6, 1, 1, bulbo(LUZ.destello), 0);
  // Sondas de ángulo de ataque y presión a los lados del morro
  enPiel(-6.15, 0.47, 2, () => {
    poner(d, cy(0.035, 0.04, 0.012, 14), 'alu', 0, 0.004, 0);
    poner(d, caja(0.008, 0.07, 0.04, 0.003), 'acero', 0, 0.04, 0.03, 0.35);
  });
  enPiel(-5.55, 0.52, 2, () => {
    poner(
      d,
      tubo(
        [
          [0, 0, 0],
          [0, 0.06, -0.01],
          [0, 0.075, -0.05],
          [0, 0.075, -0.16],
        ],
        0.008,
        6,
      ),
      'acero',
    );
  });
  // Bola de sensores delante del parabrisas
  enPiel(-5.42, 0, 1, () => {
    poner(d, cy(0.095, 0.11, 0.05, 22), 'grisOsc', 0.0, 0.015, 0);
    poner(d, sp(0.085, 20, 14), ac(['#0b1a22', 0.06, 0.6]), 0, 0.04, 0);
  });
  // Tiras luminosas de formación en los costados del morro
  enPiel(-4.35, 0.44, 2, () => poner(d, caja(0.07, 0.006, 0.55, 0.002), ac(['#8d977c', 0.35, 0], { luz: LUZ.tira })));

  // ---- Cabina ----
  const techo = (z, a, sale = 0) => {
    // Punto de la cúpula: a, ángulo desde lo alto
    const [w, h] = cupula(z),
      c = Math.cos(a),
      s = Math.sin(a),
      k = (Math.abs(s / w) ** 2.25 + Math.abs(c / (h - 0.3)) ** 2.25) ** (-1 / 2.25);
    return [s * (k + sale), 0.3 + c * (k + sale), z];
  };
  const borde = memo(z => {
    let a = 0,
      b = 2.2;
    for (let i = 0; i < 24; i++) {
      const m = (a + b) / 2;
      soloCuerpo(...techo(z, m)) > 0 ? (a = m) : (b = m);
    }
    return a;
  });
  const ZC = -5.0,
    zc = [...Array(23)].map((_, i) => ZC + ((ZB - 0.02 - ZC) * i) / 22),
    dv = F.malla(),
    vidrioF = { c: [1, 1, 1], a: [0.04, 0, 0, 0] };
  red(
    dv,
    zc.map(z => [...Array(33)].map((_, j) => techo(z, borde(z) * (1.03 - (j / 32) * 2.06)))),
    { f: vidrioF, rev: true },
  );
  // Marco: durmientes a los lados y arcos
  const fm_ = ac(['#c9cac6', 0.4, 0]),
    sello = ac('goma');
  for (const s of [1, -1])
    red(
      d,
      zc.map(z => {
        const a = borde(z),
          [w] = cupula(z),
          e = 0.06 / Math.max(0.2, w);
        return [
          techo(z, s * (a + 0.12), 0.016),
          techo(z, s * (a - e * 0.2), 0.016),
          techo(z, s * (a - e), 0.014),
          techo(z, s * (a - e * 1.05), 0),
        ];
      }),
      { f: (i, j) => (j > 2 ? sello : fm_), rev: s > 0 },
    );
  const arco = (z, ancho, f, sale = 0.014) => {
    const a = borde(z);
    red(
      d,
      [-0.5, -0.5, -0.4, 0.4, 0.5, 0.5].map((t, i) =>
        [...Array(33)].map((_, j) =>
          techo(z + t * ancho, a * (1.04 - (j / 32) * 2.08), i == 0 || i == 5 ? -0.03 : i == 1 || i == 4 ? sale * 0.6 : sale),
        ),
      ),
      { f, rev: true },
    );
  };
  arco(-4.12, 0.055, fm_);
  arco(ZB - 0.03, 0.09, fm_);
  // Mamparo, tablero, visor de datos y asiento
  const bu = ac(['#1b1d20', 0.75, 0]);
  tapa(
    d,
    [...Array(25)].map((_, j) => techo(ZB - 0.03, 1.9 - (j / 24) * 3.8)),
    [0, 0, -1],
    { f: bu },
  );
  red(
    d,
    [-4.72, -4.5, -4.2, -3.9, -3.86, -3.86].map((z, i) =>
      [...Array(13)].map((_, j) => {
        const q = (j / 12) * 2 - 1,
          [w, h] = cupula(z);
        return [q * w * 0.86, i == 5 ? 0.4 : Math.min(h - 0.1, 0.52 + 0.3 * ss(-4.8, -4.1, z)) - 0.1 * q * q, z];
      }),
    ),
    { f: ac('mate') },
  );
  poner(d, caja(0.16, 0.05, 0.24, 0.012), 'grisOsc', 0, 0.83, -4.02);
  for (const s of [1, -1]) {
    poner(d, caja(0.1, 0.3, 1.5, 0.02), bu, s * 0.4, 0.5, -3.1);
    poner(d, caja(0.02, 0.13, 0.02, 0.005), 'grisOsc', s * 0.075, 0.9, -3.97, -0.35);
  }
  // Suelo de la bañera
  poner(d, caja(0.8, 0.02, 2.2, 0.004), bu, 0, 0.64, -3.1);
  for (const [x, w] of [
    [-0.13, 0.11],
    [0, 0.11],
    [0.13, 0.11],
  ])
    poner(d, caja(w, 0.1, 0.004, 0.002), ac([x ? '#2ec8ff' : '#35ff8f', 0.3, 0], { luz: LUZ.pantalla }), x, 0.66, -3.853);
  const AS = -2.72;
  en(d, 0, 0, AS, 0.2, 0, 0, () => {
    poner(d, caja(0.44, 0.72, 0.12, 0.03), 'verdeCeb', 0, 0.72, 0.34);
    poner(d, caja(0.34, 0.24, 0.13, 0.04), bu, 0, 1.06, 0.36);
    for (const s of [1, -1]) {
      poner(d, caja(0.035, 1, 0.07, 0.008), 'grisOsc', s * 0.2, 0.75, 0.46);
      poner(d, caja(0.03, 0.18, 0.05, 0.012), 'amarillo', s * 0.11, 1.17, 0.31);
    }
    poner(d, caja(0.3, 0.05, 0.16, 0.015), 'acero', 0, 1.2, 0.4);
  });

  // Piloto: solo está cuando el jugador va dentro
  const dp = F.malla();
  {
    const p = (...x) => poner(dp, ...x),
      BL = ac(['#d5d6d2', 0.3, 0]),
      TE = ac(['#b8491c', 0.9, 0]),
      OSC = ac(['#25282c', 0.75, 0]);
    p(sp(1, 26, 18), BL, 0, 1.06, -2.8, 0, 0, 0, 0.145, 0.155, 0.17);
    p(new T.SphereGeometry(1, 24, 14, 4.712 - 1.15, 2.3, 0.95, 1.05), ac('oro'), 0, 1.06, -2.806, 0, 0, 0, 0.152, 0.158, 0.176);
    p(caja(0.13, 0.1, 0.09, 0.03), OSC, 0, 0.965, -2.93);
    p(
      tubo(
        [
          [0.02, 0.95, -2.97],
          [0.1, 0.84, -3.02],
          [0.17, 0.74, -2.9],
        ],
        0.022,
        8,
      ),
      OSC,
    );
    p(caja(0.42, 0.44, 0.25, 0.09), TE, 0, 0.74, -2.62, 0.12);
    p(caja(0.3, 0.3, 0.06, 0.025), OSC, 0, 0.76, -2.76, 0.12);
    for (const s of [1, -1]) {
      p(sp(0.085, 14, 10), TE, s * 0.235, 0.88, -2.66);
      p(
        tubo(
          [
            [s * 0.24, 0.87, -2.66],
            [s * 0.3, 0.66, -2.78],
            [s * 0.22, 0.6, -3.1],
          ],
          0.056,
          10,
        ),
        TE,
      );
      p(caja(0.08, 0.07, 0.11, 0.025), OSC, s * 0.21, 0.61, -3.16);
      p(caja(0.045, 0.34, 0.02, 0.006), 'grisOsc', s * 0.1, 0.78, -2.795, 0.12);
    }
  }

  // ---- Tren de aterrizaje ----
  const dt = F.malla();
  const rueda = (x, y, z, r, w, pz, cara) => {
    const m = F.marca(dt),
      g = w / 2;
    torno(
      dt,
      [
        [-g * 0.72, r * 0.6],
        [-g * 0.95, r * 0.72],
        [-g, r * 0.84],
        [-g * 0.82, r * 0.95],
        [-g * 0.5, r * 0.99],
        [-g * 0.42, r],
        [-g * 0.38, r * 0.972],
        [-g * 0.3, r * 0.972],
        [-g * 0.26, r],
        [g * 0.26, r],
        [g * 0.3, r * 0.972],
        [g * 0.38, r * 0.972],
        [g * 0.42, r],
        [g * 0.5, r * 0.99],
        [g * 0.82, r * 0.95],
        [g, r * 0.84],
        [g * 0.95, r * 0.72],
        [g * 0.72, r * 0.6],
      ],
      34,
      'goma',
      { pz },
    );
    for (const s of [1, -1]) {
      const p = [
        [0.62, 0.6],
        [0.74, 0.58],
        [0.7, 0.5],
        [0.4, 0.44],
        [0.34, 0.26],
        [0.62, 0.22],
        [0.68, 0.14],
        [0.68, 0],
      ].map(([a, b]) => [s * a * g, b * r]);
      torno(dt, s > 0 ? p : p.reverse(), 24, 'blanco', { pz });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * Math.PI;
        poner(
          dt,
          cy(r * 0.05, r * 0.05, 0.012, 6),
          'acero',
          Math.cos(a) * r * 0.35,
          Math.sin(a) * r * 0.35,
          s * g * 0.42,
          H,
          0,
          0,
          1,
          1,
          1,
          pz,
        );
      }
    }
    F.mover(dt, m, new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, H, 0)), V(1, 1, 1)));
  };
  // Pata: cilindro, vástago cromado, compás, tirante y latiguillos entre dos puntos
  const pata = (a, b, r, pz, { compas = 1 } = {}) => {
    const A = V(...a),
      B = V(...b),
      l = A.distanceTo(B),
      m = F.marca(dt);
    torno(
      dt,
      [
        [0, 0],
        [0, r],
        [l * 0.08, r * 1.25],
        [l * 0.16, r * 1.25],
        [l * 0.18, r],
        [l * 0.56, r],
        [l * 0.57, r * 1.18],
        [l * 0.63, r * 1.18],
        [l * 0.64, r * 0.7],
      ],
      18,
      'blanco',
      { pz },
    );
    torno(
      dt,
      [
        [l * 0.6, r * 0.66],
        [l * 0.9, r * 0.66],
      ],
      16,
      'cromo',
      { pz },
    );
    torno(
      dt,
      [
        [l * 0.88, r * 0.6],
        [l * 0.88, r],
        [l + r * 0.9, r],
        [l + r * 0.9, 0],
      ],
      16,
      'grisOsc',
      { pz },
    );
    for (const [s, z0, z1] of [
      [1, 0.62, 0.77],
      [-1, 0.77, 0.93],
    ])
      poner(
        dt,
        caja(r * 0.9, r * 0.42, l * 0.2, r * 0.1),
        'acero',
        0,
        compas * r * 1.75,
        l * ((z0 + z1) / 2),
        s * 0.52 * compas,
        0,
        0,
        1,
        1,
        1,
        pz,
      );
    poner(
      dt,
      tubo(
        [
          [r, 0, l * 0.05],
          [r * 1.35, r * 0.3, l * 0.3],
          [r * 1.2, 0, l * 0.58],
          [r * 1.7, r * 0.4, l * 0.75],
          [r, 0, l * 0.96],
        ],
        r * 0.13,
        6,
      ),
      'cable',
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      pz,
    );
    poner(
      dt,
      tubo(
        [
          [-r, 0, l * 0.1],
          [-r * 1.25, -r * 0.2, l * 0.35],
          [-r * 1.1, 0, l * 0.6],
          [-r * 1.6, -r * 0.3, l * 0.78],
          [-r, 0, l * 0.96],
        ],
        r * 0.1,
        6,
      ),
      'laton',
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      pz,
    );
    const z = B.clone().sub(A).normalize(),
      x = V(1, 0, 0).addScaledVector(z, -z.x).normalize();
    F.mover(dt, m, new T.Matrix4().makeBasis(x, V().crossVectors(z, x), z).setPosition(A));
  };
  const barra = (a, b, r, k, pz) => {
    const A = V(...a),
      B = V(...b),
      m = F.marca(dt);
    torno(
      dt,
      [
        [0, 0],
        [0, r * 1.5],
        [0.04, r * 1.5],
        [0.05, r],
        [A.distanceTo(B) - 0.05, r],
        [A.distanceTo(B) - 0.04, r * 1.5],
        [A.distanceTo(B), r * 1.5],
        [A.distanceTo(B), 0],
      ],
      10,
      k,
      { pz },
    );
    F.mover(
      dt,
      m,
      new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(V(0, 0, 1), B.sub(A).normalize()), V(1, 1, 1)),
    );
  };
  // Morro: dos ruedas juntas, faro de aterrizaje y horquilla
  const ejeM = [0, -0.5, -4.05],
    PM_ = 15;
  pata([0, -0.42, -4.05], [0, -1.72, -4.2], 0.06, PM_);
  barra([0, -0.5, -3.35], [0, -1.15, -4.1], 0.028, 'blanco', PM_);
  poner(dt, cy(0.035, 0.035, 0.34, 14), 'acero', 0, -1.73, -4.2, 0, 0, H, 1, 1, 1, PM_);
  for (const s of [1, -1]) rueda(s * 0.14, -1.73, -4.2, 0.27, 0.15, PM_);
  for (const [x, y, r] of [
    [0.1, -1.02, 0.07],
    [-0.1, -1.02, 0.07],
    [0, -0.86, 0.05],
  ]) {
    const m = F.marca(dt);
    torno(
      dt,
      [
        [0.09, 0],
        [0.09, r * 0.6],
        [0.02, r],
        [-0.02, r * 1.08],
        [-0.03, r * 1.02],
      ].reverse(),
      18,
      'alu',
      { pz: PM_ },
    );
    torno(
      dt,
      [
        [-0.012, r],
        [-0.02, r * 0.5],
        [-0.024, 0],
      ].reverse(),
      18,
      ac(['#eef4ff', 0.1, 0], { luz: LUZ.faro }),
      { pz: PM_ },
    );
    F.mover(dt, m, new T.Matrix4().makeTranslation(x, y, -4.2));
  }
  // Principales, abiertas hacia fuera
  const ejeP = [1.42, -0.5, 1.55];
  ambos(dt, () => {
    pata([1.42, -0.45, 1.55], [1.74, -1.58, 1.72], 0.085, 9, { compas: -1 });
    barra([1.42, -0.5, 2.5], [1.66, -1.2, 1.7], 0.036, 'blanco', 9);
    barra([1.0, -0.56, 1.6], [1.6, -1.05, 1.64], 0.03, 'acero', 9);
    poner(dt, cy(0.05, 0.05, 0.36, 16), 'acero', 1.86, -1.58, 1.72, 0, 0, H, 1, 1, 1, 9);
    rueda(1.9, -1.58, 1.72, 0.42, 0.26, 9);
    // Freno
    poner(dt, cy(0.2, 0.2, 0.06, 20), 'quemado', 1.74, -1.58, 1.72, 0, 0, H, 1, 1, 1, 9);
  });
  // Huecos del tren: fondo oscuro con cuadernas, pegado a la panza; se ven solo con las compuertas abiertas
  const hueco = (z0, z1, x0, x1) =>
    red(
      dt,
      [...Array(9)].map((_, i) =>
        [...Array(7)].map((_, j) => {
          const z = z0 + ((z1 - z0) * i) / 8,
            x = x0 + ((x1 - x0) * j) / 6;
          let a = -1.6,
            b = -0.2;
          for (let k = 0; k < 22; k++) {
            const m = (a + b) / 2;
            forma(Math.abs(x), m, z, z) > 0 ? (a = m) : (b = m);
          }
          return [x, a - 0.006, z];
        }),
      ),
      { f: F.PINTADO, uv: (i, j) => [(1040 + (i / 8) * 250) / LADO, (1500 + (j / 6) * 110) / LADO] },
    );
  hueco(-4.9, -3.3, 0.2, -0.2);
  ambos(dt, () => hueco(0.95, 2.55, 1.66, 1.14));
  // Compuertas: la piel de la panza, cortada y con grosor
  const puerta = (x0, x1, z0, z1, pz) => {
    const pun = (x, z, h) => {
      let a = -1.6,
        b = -0.2;
      for (let k = 0; k < 22; k++) {
        const m = (a + b) / 2;
        forma(Math.abs(x), m, z, z) > 0 ? (a = m) : (b = m);
      }
      return [x, a + h, z];
    };
    for (const h of [-0.012, 0.022])
      red(
        dt,
        [...Array(7)].map((_, i) => [...Array(5)].map((_, j) => pun(x0 + ((x1 - x0) * j) / 4, z0 + ((z1 - z0) * i) / 6, h))),
        {
          f: h > 0 ? ac(['#c4c5bd', 0.55, 0]) : ac(['#1d1e20', 0.6, 0]),
          pz,
          rev: h < 0,
        },
      );
    const c = [...Array(7)].map((_, i) => z0 + ((z1 - z0) * i) / 6);
    for (const x of [x0, x1])
      red(
        dt,
        c.map(z => [pun(x, z, -0.012), pun(x, z, 0.022)]),
        { f: ac('alu'), pz, rev: x == x1 },
      );
    for (const z of [z0, z1])
      red(
        dt,
        [0, 1, 2, 3, 4].map(j => x0 + ((x1 - x0) * j) / 4).map(x => [pun(x, z, -0.012), pun(x, z, 0.022)]),
        { f: ac('alu'), pz, rev: z == z0 },
      );
    return pun(x1, (z0 + z1) / 2, 0);
  };
  let ejeCm, ejeCp;
  ambos(dt, () => {
    ejeCm = puerta(0.004, 0.22, -4.92, -3.28, 11);
    ejeCp = puerta(1.12, 1.68, 0.93, 2.57, 13);
  });

  // ---- Pintura ----
  const lz = pintarNave({ casco, px, PM, HH, LADO, techo, borde });
  const calcas = calcasNave({ casco, d, PM, alas, ptDer, mDer, aroPiel: 0.0045 });
  // ---- Mallas ----
  const piezas = [...Array(NPIEZAS)].map(() => new T.Matrix4()),
    tob = TOB.clone(),
    luces = new Float32Array(8),
    op = { barniz: 0.75, piezas, tobera: tob, luces },
    mNave = matForja(lz, op),
    mCalca = matForja(lz, { ...op, calcas: calcas.tex }),
    geoNave = F.cerrar(d, 'nave'),
    geoTren = F.cerrar(dt, 'tren'),
    geoPiloto = F.cerrar(dp, 'piloto'),
    geoVidrio = F.cerrar(dv, 'vidrio'),
    sombra = sombraForja(piezas, tob);
  const ship = new T.Group(),
    malla = (g, m) => {
      const q = new T.Mesh(g, m);
      q.customDepthMaterial = sombra;
      ship.add(q);
      return q;
    };
  malla(geoNave, mNave);
  const gear = malla(geoTren, mNave),
    piloto = malla(geoPiloto, mNave),
    calca = malla(calcas.geo, mCalca),
    vidrio = malla(geoVidrio, matVidrio);
  vidrio.renderOrder = 2;
  calca.renderOrder = 1;
  ship.userData.sinSombra = [calca, vidrio];
  // Salidas de los motores: dos grupos que apuntan a +z, para las llamas
  const fl = [1, -1].map(s => {
    const g = new T.Group();
    g.position.set(s * TOB.x, TOB.y, 5.3);
    ship.add(g);
    return g;
  });
  // ---- Movimiento ----
  const qv = V(),
    giraEn = (i, p, eje, a, sube = 0, mete = 0) => {
      const m = piezas[i];
      m.makeRotationAxis(eje, a);
      const q = qv.copy(p).applyMatrix4(m);
      m.setPosition(p.x - q.x + mete, p.y - q.y + sube, p.z - q.z);
    };
  const bis = (pt, x0, x1, c) => {
      // Línea de bisagra entre dos puntos del ala
      const a = V(...pt(...x0, c)),
        b = V(...pt(...x1, c));
      return [a, b.clone().sub(a).normalize()];
    },
    zBis = w => [
      RAIZ[0] + (PUNTA[0] - RAIZ[0]) * w,
      RAIZ[2] + (PUNTA[2] - RAIZ[2]) * w + (RAIZ[3] + (PUNTA[3] - RAIZ[3]) * w) * 0.75,
    ],
    [pA, eA] = bis(alas.pt, zBis(0.505), zBis(0.925), 1),
    dBis = w => [DP[0] * w, DR[2] + (DP[2] - DR[2]) * w + (DR[3] + (DP[3] - DR[3]) * w) * 0.72],
    [pD, eD] = bis(ptDer, dBis(0.145), dBis(0.875), 1),
    otro = v => V(v.x, -v.y, -v.z), // el mismo eje visto en el espejo
    esp = v => V(-v.x, v.y, v.z);
  pD.applyMatrix4(mDer);
  eD.applyQuaternion(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), CANTO));
  const pE = V(1.93, -0.12, 4.42),
    X1 = V(1, 0, 0),
    Z_ = V(0, 0, 1),
    eje = {
      m: V(...ejeM),
      p: V(...ejeP),
      cm: V(...ejeCm),
      cp: V(...ejeCp),
    },
    // Cada pareja de piezas: bisagra y eje a la derecha, y los mismos vistos en el espejo
    parejas = [
      [1, pA, eA],
      [3, pA, eA],
      [5, pE, X1],
      [7, pD, eD],
      [9, eje.p, X1],
      [11, eje.cm, Z_],
      [13, eje.cp, Z_],
    ].map(([i, p, e]) => [i, p, e, esp(p), otro(e)]),
    par = (k, a, b, sube = 0, mete = 0) => {
      const [i, p, e, p2, e2] = parejas[k];
      giraEn(i, p, e, a, sube, -mete);
      giraEn(i + 1, p2, e2, b, sube, mete);
    },
    estado = { ab: 0, cab: 0, emp: 0, t: 0 };
  // Mandos, toberas, tren y luces. t: segundos
  const moverNave = t => {
    const dt_ = Math.min(0.1, Math.max(0, t - estado.t)),
      k = 1 - Math.exp(-9 * dt_),
      vuela = !S.land;
    estado.t = t;
    estado.ab += ((vuela ? S.st.x : 0) - estado.ab) * k;
    estado.cab += ((vuela ? S.st.y : 0) - estado.cab) * k;
    estado.emp += ((vuela ? Math.min(1, 0.25 + S.thr) : 0) - estado.emp) * (1 - Math.exp(-3 * dt_));
    const { ab, cab, emp } = estado,
      g = S.gear;
    par(0, 0.42 * ab, -0.42 * ab);
    par(1, 0.3 * ab + 0.35 * g, -0.3 * ab + 0.35 * g);
    par(2, -0.32 * cab + 0.14 * ab, -0.32 * cab - 0.14 * ab);
    par(3, -0.25 * ab, 0.25 * ab);
    // El tren se recoge primero, subiendo para caber en el hueco, y las compuertas se cierran al final
    const r = ss(0.95, 0.3, g),
      c = ss(0.08, 0.4, g);
    giraEn(15, eje.m, X1, -1.62 * r, 0.3 * r);
    par(4, 1.6 * r, 1.6 * r, 0.5 * r, 0.25 * r);
    par(5, 1.75 * c, 1.75 * c);
    par(6, 1.9 * c, 1.9 * c);
    tob.z = 0.02 + 0.1 * emp;
    gear.visible = g > 0.05;
    piloto.visible = mode != 'pie';
    const n = U.lamp.value;
    luces[LUZ.nav] = 2.5 + 12 * n;
    luces[LUZ.destello] = (calm ? 0.5 : t % 1.4 < 0.07 || (t % 1.4 > 0.16 && t % 1.4 < 0.22) ? 1 : 0.02) * (14 + 40 * n);
    luces[LUZ.faro] = g > 0.6 ? 2 + 22 * n : 0.1;
    luces[LUZ.tira] = 0.02 + 2 * n;
    luces[LUZ.calor] = 7 * emp * emp;
    luces[LUZ.pantalla] = 0.7 + 0.6 * n;
  };
  const NAVE = { geoNave, geoPiloto, geoVidrio, lz, calcas: calcas.tex, TOB };
  return { ship, gear, fl, moverNave, NAVE };
})();
const fm = c =>
  new T.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: 0.8,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
// Llamas de los motores
fl.forEach(g => {
  for (const [r, l, c] of [
    [0.4, 4, '#2a6cff'],
    [0.24, 2.6, '#cfe6ff'],
  ])
    g.add(
      new T.Mesh(
        new T.ConeGeometry(r, l, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, l / 2),
        fm(new T.Color(c).multiplyScalar(4)),
      ),
    );
});
// Aire ardiendo al entrar en la atmósfera
const heat = new T.Mesh(
  new T.SphereGeometry(1, 20, 12, 0, 6.3, 0, 1.5).rotateX(-Math.PI / 2).scale(3.6, 2.4, 7.6),
  fm('#ff5a1a'),
);
ship.add(heat);
scene.add(ship);
const beam = new T.Mesh(cy(1, 1, 1, 16).translate(0, 0.5, 0), fm('#ff7a3d'));
beam.material.side = T.DoubleSide;
beam.material.opacity = 0.45;
beam.frustumCulled = false;
scene.add(beam);
const dl = new T.DirectionalLight('#fff3e0', 3),
  hl = new T.HemisphereLight('#a9c8ff', '#4d4a35', 1);
scene.add(dl, dl.target, hl);
