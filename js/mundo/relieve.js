// RELIEVE: forma y color del terreno, solo con fórmulas.
// Todo va dentro de una función porque se ejecuta igual en la página (colisiones) y en los workers (malla):
// aquí dentro no se puede usar nada de otros archivos.
function crearRelieve(BD) {
  const N = 32;
  let bi = 0,
    R = BD[0].R,
    SEED = BD[0].seed,
    HO = [];
  // Cráteres abiertos por el jugador (ver mundo/crateres.js)
  const hoyos = [];
  function setHoyos(i, l) {
    hoyos[i] = l;
    if (i == bi) HO = l;
  }
  function setB(i) {
    bi = i;
    R = BD[i].R;
    HO = hoyos[i] || [];
    SEED = BD[i].seed;
    return i;
  }
  const ss = (a, b, x) => {
    x = (x - a) / (b - a);
    x = x < 0 ? 0 : x > 1 ? 1 : x;
    return x * x * (3 - 2 * x);
  };
  function hash(x, y, z, k) {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) + Math.imul(k + SEED, 1274126177)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
  }
  function gr(h, x, y, z) {
    h &= 15;
    const u = h < 8 ? x : y,
      v = h < 4 ? y : h == 12 || h == 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  }
  function gm(n, x, y, z) {
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return gr(n ^ (n >>> 16), x, y, z);
  }
  function pn(x, y, z, k) {
    const i = Math.floor(x),
      j = Math.floor(y),
      l = Math.floor(z);
    x -= i;
    y -= j;
    z -= l;
    const u = x * x * x * (x * (x * 6 - 15) + 10),
      v = y * y * y * (y * (y * 6 - 15) + 10),
      w = z * z * z * (z * (z * 6 - 15) + 10),
      A = Math.imul(i, 374761393),
      A1 = (A + 374761393) | 0,
      B = Math.imul(j, 668265263),
      B1 = (B + 668265263) | 0,
      K = Math.imul(k + SEED, 1274126177),
      D = (Math.imul(l, 1440662683) + K) | 0,
      D1 = (D + 1440662683) | 0,
      X = x - 1,
      Y = y - 1,
      Z = z - 1;
    const a = gm((A + B + D) | 0, x, y, z),
      b = gm((A + B1 + D) | 0, x, Y, z),
      c = gm((A + B + D1) | 0, x, y, Z),
      d = gm((A + B1 + D1) | 0, x, Y, Z);
    const e = a + (gm((A1 + B + D) | 0, X, y, z) - a) * u,
      f = b + (gm((A1 + B1 + D) | 0, X, Y, z) - b) * u,
      m = c + (gm((A1 + B + D1) | 0, X, y, Z) - c) * u,
      n = d + (gm((A1 + B1 + D1) | 0, X, Y, Z) - d) * u,
      o = e + (f - e) * v;
    return o + (m + (n - m) * v - o) * w;
  }
  // Cráter: como mucho uno por celda, contenido en ella
  function crat(x, y, z, w, k) {
    const i = Math.floor(x / w),
      j = Math.floor(y / w),
      l = Math.floor(z / w),
      h = hash(i, j, l, k),
      q = n => ((h >>> n) & 255) / 255,
      r = 0.1 + 0.2 * q(0) * q(4),
      m = r * 1.6,
      e = 1 - 2 * m,
      d = Math.hypot(x / w - i - m - e * q(8), y / w - j - m - e * q(16), z / w - l - m - e * q(24)) / r;
    return d > 1.6 ? 0 : r * w * 0.2 * (d < 1 ? d * d * 1.3 - 1 : 0.3 * (1 - ss(1, 1.6, d)));
  }
  function continentes(x, y, z, minW) {
    let c = 0.02,
      a = 0.5,
      w = 3.2e6;
    for (let i = 0; i < 6; i++) {
      c += a * pn(x / w + 0.3, y / w + 0.3, z / w + 0.3, i);
      a *= 0.52;
      w *= 0.5;
    }
    let h = c * 3500;
    const l = ss(-0.004, 0.05, c);
    if (l > 0) {
      const m = ss(-0.05, 0.35, pn(x / 18e4, y / 18e4, z / 18e4, 20));
      let s = 0,
        t = 1;
      a = 0.5;
      w = 36000;
      for (let i = 0; i < 14; i++) {
        if (w < minW) break;
        const n = pn(x / w + 0.7, y / w + 0.7, z / w + 0.7, 30 + i);
        if (w > 500) {
          const v = Math.max(0, 1 - Math.abs(n) * 1.7);
          s += a * v * v * t;
          t = Math.min(1, 0.25 + v);
        } else s += a * n * 1.2;
        a *= 0.47;
        w *= 0.5;
      }
      h += l * (0.09 + m) * s * 4600;
    }
    return h;
  }
  function fb(x, y, z, w, k, n, minW, g) {
    let s = 0,
      a = 1;
    for (let i = 0; i < n && w >= minW; i++) {
      s += a * pn(x / w + 0.4, y / w + 0.4, z / w + 0.4, k + i);
      a *= g;
      w *= 0.5;
    }
    return s;
  }
  function crateres(x, y, z, minW) {
    let h = 9000 + fb(x, y, z, 9e5, 1, 6, minW, 0.5) * 2600 + fb(x, y, z, 9000, 10, 11, minW, 0.47) * 260,
      w = 5.2e5;
    for (let i = 0; i < 13 && w * 0.3 > minW; i++) {
      h += crat(x + i * 977, y + i * 577, z + i * 331, w, 40 + i) * (w > 2e5 ? 0.35 : w > 4e4 ? 0.6 : 1);
      w *= 0.46;
    }
    return Math.max(5, h);
  }
  function dunas(x, y, z, minW) {
    let h = 5200 + fb(x, y, z, 2.4e6, 1, 6, minW, 0.5) * 3000;
    const m = ss(-0.02, 0.28, pn(x / 15e4, y / 15e4, z / 15e4, 20));
    if (m > 0) {
      let q = (0.35 + Math.max(0, fb(x, y, z, 26000, 30, 8, minW, 0.5) + 0.2)) * 1500 * m;
      const f = q / 260,
        i = Math.floor(f);
      q = (i + ss(0.6, 0.97, f - i)) * 260;
      h += q;
    }
    const c = 1 - Math.abs(pn(x / 6e4, y / 6e4, z / 6e4, 60) + 0.25 * pn(x / 9000, y / 9000, z / 9000, 61)) * 2;
    h -= 1100 * ss(0.86, 0.97, c);
    const d = (1 - m) * (1 - ss(0.8, 0.9, c));
    if (d > 0 && minW < 700) {
      const v = 1 - Math.abs(pn(x / 620 + pn(x / 2600, y / 2600, z / 2600, 63) * 2, y / 620, z / 620, 62)) * 2;
      h += d * v * v * 38;
    }
    return Math.max(5, h + fb(x, y, z, 340, 70, 8, minW, 0.47) * 7);
  }
  // Cada relieve recibe una posición en metros y devuelve la altura. minW: detalle mínimo que se aprecia.
  const RELIEVE = { continentes, crateres, dunas };
  function hei(x, y, z, minW) {
    const h = RELIEVE[BD[bi].relieve](x * R, y * R, z * R, minW);
    if (!HO.length || h <= 0) return h;
    let s = 0,
      m = 0; // el cráter más grande decide cuánto se puede hundir el suelo
    for (const o of HO) {
      if (minW > o[3] * 1.5) continue;
      const d = (Math.hypot(x - o[0], y - o[1], z - o[2]) * R) / o[3];
      if (d < 1.6) {
        s += o[3] * 0.35 * (d < 1 ? d * d * 1.3 - 1 : 0.3 * (1 - ss(1, 1.6, d)));
        m = Math.max(m, o[3]);
      }
    }
    return s ? Math.max(0.5, h + Math.max(-Math.max(16, m * 0.4), Math.min(Math.max(5, m * 0.11), s))) : h;
  }
  const FACE = [
    (a, b) => [1, a, b],
    (a, b) => [-1, a, b],
    (a, b) => [a, 1, b],
    (a, b) => [a, -1, b],
    (a, b) => [a, b, 1],
    (a, b) => [a, b, -1],
  ];
  function dirOf(f, a, b) {
    const v = FACE[f](Math.tan((a * Math.PI) / 4), Math.tan((b * Math.PI) / 4)),
      l = Math.hypot(v[0], v[1], v[2]);
    v[0] /= l;
    v[1] /= l;
    v[2] /= l;
    return v;
  }
  // Cuánto sol llega a cada punto: se recorre el terreno hacia el sol buscando montañas que lo tapen
  const SOL = [0.35, 0.55, 0.76].map(v => v / Math.hypot(0.35, 0.55, 0.76));
  function solEn(d, h, sp) {
    const mu = d[0] * SOL[0] + d[1] * SOL[1] + d[2] * SOL[2];
    if (mu < -0.12 || mu > 0.8) return 1;
    let v = 1;
    for (let s = Math.max(sp * 4, 30), k = 0; k < 7 && s < 7e4; k++, s *= 2.3) {
      const q = [0, 1, 2].map(g => d[g] * (R + h + 1) + SOL[g] * s),
        r = Math.hypot(q[0], q[1], q[2]);
      if (r - R > 12000) break;
      v = Math.min(v, ss(-0.035, 0.03, (r - R - Math.max(0, hei(q[0] / r, q[1] / r, q[2] / r, Math.max(s * 0.12, sp)))) / s));
      if (!v) break;
    }
    return v;
  }
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // Color del suelo. v variación local, h altura, sl pendiente, sp separación entre vértices, w* posición en metros.
  const manchas = (wx, wy, wz) => 0.5 + pn(wx / 12e5, wy / 12e5, wz / 12e5, 74) + pn(wx / 4e5, wy / 4e5, wz / 4e5, 75) * 0.5;
  const SUELO = {
    regolito(v, h, sl, sp, far, wx, wy, wz) {
      const G = manchas(wx, wy, wz);
      let q = mix3([0.085, 0.084, 0.083], [0.27, 0.265, 0.255], ss(0.3, 0.62, G + v * 0.15));
      let e = 0,
        w = 5.2e5;
      for (let i = 0; i < 6; i++) {
        e += crat(wx + i * 977, wy + i * 577, wz + i * 331, w, 40 + i) / w;
        w *= 0.46;
      }
      q = q.map(t => t * Math.max(0.35, Math.min(2, 1 + e * (e > 0 ? 55 : 13))));
      q = mix3(q, [0.33, 0.32, 0.31], ss(0.06, 0.25, sl));
      return q;
    },
    arena(v, h, sl, sp, far, wx, wy, wz) {
      const G = manchas(wx, wy, wz);
      let q = mix3(mix3([0.52, 0.25, 0.1], [0.4, 0.15, 0.06], ss(0.3, 0.8, v)), [0.2, 0.075, 0.04], ss(0.5, 0.85, G) * 0.75);
      q = mix3(
        q,
        [0.15, 0.05, 0.03],
        0.8 *
          ss(
            0.86,
            0.95,
            1 - Math.abs(pn(wx / 6e4, wy / 6e4, wz / 6e4, 60) + 0.25 * pn(wx / 9000, wy / 9000, wz / 9000, 61)) * 2,
          ) *
          ss(8e3, 2e4, sp),
      );
      const b = Math.sin(h / 38 + v * 3) * 0.5 + 0.5;
      q = mix3(q, mix3([0.24, 0.085, 0.04], [0.44, 0.2, 0.1], b), ss(0.05, 0.2, sl));
      return q;
    },
    nieve(v, h, sl, sp, far, wx, wy, wz) {
      const G = manchas(wx, wy, wz);
      let q = mix3(mix3([0.72, 0.79, 0.86], [0.5, 0.62, 0.73], ss(0.3, 0.85, v)), [0.3, 0.42, 0.54], ss(0.45, 0.8, G) * 0.7);
      q = mix3(q, [0.17, 0.2, 0.25], ss(0.12, 0.34, sl));
      q = mix3([0.4, 0.62, 0.72], q, ss(3, 40, h));
      return q;
    },
    pradera(v, h, sl, sp, far, wx, wy, wz) {
      let q = mix3([0.06, 0.13, 0.028], [0.2, 0.18, 0.075], ss(0.35, 0.85, v));
      q = mix3(q, [0.16, 0.135, 0.11], ss(0.1, 0.28, sl));
      q = mix3([0.46, 0.39, 0.25], q, ss(3, 22, h + v * 6));
      q = mix3(q, [0.17, 0.15, 0.13], ss(1500, 2300, h + v * 500));
      q = mix3(q, [0.85, 0.89, 0.95], ss(2400, 3000 + far * 600, h + v * 700) * (1 - ss(0.3, 0.5, sl)));
      return q;
    },
  };
  // Color del suelo en un punto cualquiera, para lo que crece encima
  function colorSuelo(x, y, z, h, sl) {
    const wx = x * R,
      wy = y * R,
      wz = z * R,
      v =
        0.5 +
        pn(wx / 9e4, wy / 9e4, wz / 9e4, 70) * 0.9 +
        pn(wx / 3000, wy / 3000, wz / 3000, 71) * 0.4 +
        pn(wx / 60, wy / 60, wz / 60, 72) * 0.4,
      q = SUELO[BD[bi].suelo](v, h, sl, 1, 0, wx, wy, wz),
      t = BD[bi].tinte;
    return t ? q.map((a, g) => a * t[g]) : q;
  }
  function build(f, l, i, j, c) {
    const M = N + 3,
      sz = 2 / 2 ** l,
      st = sz / N,
      sp = ((R * Math.PI) / 4) * st,
      P = new Float64Array(M * M * 3),
      D = new Float64Array(M * M * 3),
      Hh = new Float64Array(M * M);
    for (let y = 0; y < M; y++)
      for (let x = 0; x < M; x++) {
        const d = dirOf(f, -1 + i * sz + (x - 1) * st, -1 + j * sz + (y - 1) * st),
          h = hei(d[0], d[1], d[2], sp * 2),
          k = y * M + x,
          r = R + Math.max(h, 0);
        Hh[k] = h;
        for (let q = 0; q < 3; q++) {
          D[k * 3 + q] = d[q];
          P[k * 3 + q] = d[q] * r - c[q];
        }
      }
    const pos = new Float32Array(M * M * 3),
      nor = new Float32Array(M * M * 3),
      col = new Float32Array(M * M * 4),
      som = new Float32Array(M * M).fill(1),
      sk = Math.min(sp * 1.5 + 2, 60000);
    for (let y = 0; y < M; y++)
      for (let x = 0; x < M; x++) {
        const X = Math.min(N + 1, Math.max(1, x)),
          Y = Math.min(N + 1, Math.max(1, y)),
          k = Y * M + X,
          o = y * M + x,
          e = X != x || Y != y;
        const A = (k + 1) * 3,
          B = (k - 1) * 3,
          C = (k + M) * 3,
          E = (k - M) * 3,
          ax = P[A] - P[B],
          ay = P[A + 1] - P[B + 1],
          az = P[A + 2] - P[B + 2],
          bx = P[C] - P[E],
          by = P[C + 1] - P[E + 1],
          bz = P[C + 2] - P[E + 2];
        let nx = ay * bz - az * by,
          ny = az * bx - ax * bz,
          nz = ax * by - ay * bx,
          L = Math.hypot(nx, ny, nz);
        const dx = D[k * 3],
          dy = D[k * 3 + 1],
          dz = D[k * 3 + 2];
        if (nx * dx + ny * dy + nz * dz < 0) L = -L;
        nx /= L;
        ny /= L;
        nz /= L;
        const s = e ? sk : 0;
        pos[o * 3] = P[k * 3] - dx * s;
        pos[o * 3 + 1] = P[k * 3 + 1] - dy * s;
        pos[o * 3 + 2] = P[k * 3 + 2] - dz * s;
        nor[o * 3] = nx;
        nor[o * 3 + 1] = ny;
        nor[o * 3 + 2] = nz;
        const h = Hh[k],
          sl = 1 - (nx * dx + ny * dy + nz * dz),
          wx = dx * R,
          wy = dy * R,
          wz = dz * R,
          v =
            0.5 +
            pn(wx / 9e4, wy / 9e4, wz / 9e4, 70) * 0.9 +
            pn(wx / 3000, wy / 3000, wz / 3000, 71) * 0.4 +
            (sp < 60 ? pn(wx / 60, wy / 60, wz / 60, 72) * 0.4 : 0),
          far = Math.min(sp / 4e4, 1);
        const q = SUELO[BD[bi].suelo](v, h, sl, sp, far, wx, wy, wz);
        const tin = BD[bi].tinte;
        if (tin) for (let g = 0; g < 3; g++) q[g] *= tin[g];
        // Tierra quemada dentro de los cráteres
        for (const z of HO) {
          const e = (Math.hypot(dx - z[0], dy - z[1], dz - z[2]) * R) / z[3];
          if (e < 1.5) {
            const m = 0.35 + 0.65 * ss(0.5, 1.5, e);
            for (let g = 0; g < 3; g++) q[g] *= m;
          }
        }
        col[o * 4] = q[0];
        col[o * 4 + 1] = q[1];
        col[o * 4 + 2] = q[2];
        col[o * 4 + 3] = Math.max(-300, Math.min(300, h));
      }
    // La luz se calcula en uno de cada cuatro vértices y se reparte
    if (l > 6) {
      const E = N / 4,
        G = [];
      for (let y = 0; y <= E; y++)
        for (let x = 0; x <= E; x++) {
          const k = (y * 4 + 1) * M + x * 4 + 1;
          G.push(solEn([D[k * 3], D[k * 3 + 1], D[k * 3 + 2]], Math.max(0, Hh[k]), sp));
        }
      for (let y = 0; y < M; y++)
        for (let x = 0; x < M; x++) {
          const a = Math.min(N, Math.max(0, x - 1)) / 4,
            b = Math.min(N, Math.max(0, y - 1)) / 4,
            i0 = Math.min(E - 1, Math.floor(a)),
            j0 = Math.min(E - 1, Math.floor(b)),
            p = a - i0,
            q = b - j0,
            k = j0 * (E + 1) + i0;
          som[y * M + x] = (G[k] * (1 - p) + G[k + 1] * p) * (1 - q) + (G[k + E + 1] * (1 - p) + G[k + E + 2] * p) * q;
        }
    }
    return { pos, nor, col, som };
  }
  return { setHoyos, colorSuelo, setB, N, hei, dirOf, build, pn, ss, hash };
}
