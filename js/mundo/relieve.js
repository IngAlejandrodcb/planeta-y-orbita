// RELIEVE: forma y color del terreno, solo con fórmulas.
// Todo va dentro de una función porque se ejecuta igual en la página (colisiones) y en los workers (malla):
// aquí dentro no se puede usar nada de otros archivos.
function crearRelieve(BD) {
  const N = 32;
  let bi = 0,
    R = BD[0].R,
    SEED = BD[0].seed,
    frio = false, // mundo helado: laderas suavizadas por la nieve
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
    frio = BD[i].suelo == 'nieve';
    if (BD[i].suelo == 'regolito') grandes = impactos[i] || (impactos[i] = sortearImpactos());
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
  // Las 16 direcciones del ruido, en tablas: así es varias veces más rápido que con condiciones
  const GX = new Float64Array(16),
    GY = new Float64Array(16),
    GZ = new Float64Array(16);
  for (let h = 0; h < 16; h++) {
    const a = h & 1 ? -1 : 1,
      b = h & 2 ? -1 : 1;
    (h < 8 ? GX : GY)[h] += a;
    (h < 4 ? GY : h == 12 || h == 14 ? GX : GZ)[h] += b;
  }
  function gm(n, x, y, z) {
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n = (n ^ (n >>> 16)) & 15;
    return GX[n] * x + GY[n] * y + GZ[n] * z;
  }
  const gi = n => {
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) & 15;
  };
  // Ruido suave entre -1 y 1, con una celda por unidad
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
  // El mismo ruido que pn, pero además deja en dX, dY y dZ hacia dónde sube y cuánto
  let dX = 0,
    dY = 0,
    dZ = 0;
  function pd(x, y, z, k) {
    const i = Math.floor(x),
      j = Math.floor(y),
      l = Math.floor(z);
    x -= i;
    y -= j;
    z -= l;
    const u = x * x * x * (x * (x * 6 - 15) + 10),
      v = y * y * y * (y * (y * 6 - 15) + 10),
      w = z * z * z * (z * (z * 6 - 15) + 10),
      U = 30 * x * x * (x - 1) * (x - 1),
      V = 30 * y * y * (y - 1) * (y - 1),
      W = 30 * z * z * (z - 1) * (z - 1),
      A = Math.imul(i, 374761393),
      B = Math.imul(j, 668265263),
      D = (Math.imul(l, 1440662683) + Math.imul(k + SEED, 1274126177)) | 0,
      A1 = (A + 374761393) | 0,
      B1 = (B + 668265263) | 0,
      D1 = (D + 1440662683) | 0,
      X = x - 1,
      Y = y - 1,
      Z = z - 1,
      a = gi((A + B + D) | 0),
      b = gi((A1 + B + D) | 0),
      c = gi((A + B1 + D) | 0),
      d = gi((A1 + B1 + D) | 0),
      e = gi((A + B + D1) | 0),
      f = gi((A1 + B + D1) | 0),
      g = gi((A + B1 + D1) | 0),
      h = gi((A1 + B1 + D1) | 0),
      na = GX[a] * x + GY[a] * y + GZ[a] * z,
      nb = GX[b] * X + GY[b] * y + GZ[b] * z,
      nc = GX[c] * x + GY[c] * Y + GZ[c] * z,
      nd = GX[d] * X + GY[d] * Y + GZ[d] * z,
      ne = GX[e] * x + GY[e] * y + GZ[e] * Z,
      nf = GX[f] * X + GY[f] * y + GZ[f] * Z,
      ng = GX[g] * x + GY[g] * Y + GZ[g] * Z,
      nh = GX[h] * X + GY[h] * Y + GZ[h] * Z,
      k1 = nb - na,
      k2 = nc - na,
      k3 = ne - na,
      k4 = na - nb - nc + nd,
      k5 = na - nc - ne + ng,
      k6 = na - nb - ne + nf,
      k7 = nb + nc + ne + nh - na - nd - nf - ng,
      ca = (1 - u) * (1 - v) * (1 - w),
      cb = u * (1 - v) * (1 - w),
      cc = (1 - u) * v * (1 - w),
      cd = u * v * (1 - w),
      ce = (1 - u) * (1 - v) * w,
      cf = u * (1 - v) * w,
      cg = (1 - u) * v * w,
      ch = u * v * w;
    dX = GX[a] * ca + GX[b] * cb + GX[c] * cc + GX[d] * cd + GX[e] * ce + GX[f] * cf + GX[g] * cg + GX[h] * ch;
    dY = GY[a] * ca + GY[b] * cb + GY[c] * cc + GY[d] * cd + GY[e] * ce + GY[f] * cf + GY[g] * cg + GY[h] * ch;
    dZ = GZ[a] * ca + GZ[b] * cb + GZ[c] * cc + GZ[d] * cd + GZ[e] * ce + GZ[f] * cf + GZ[g] * cg + GZ[h] * ch;
    dX += U * (k1 + k4 * v + k6 * w + k7 * v * w);
    dY += V * (k2 + k4 * u + k5 * w + k7 * u * w);
    dZ += W * (k3 + k5 * v + k6 * u + k7 * u * v);
    return na + k1 * u + k2 * v + k3 * w + k4 * u * v + k5 * v * w + k6 * w * u + k7 * u * v * w;
  }
  // Cárcavas: ondas en la dirección (p, q, r), una por celda, con el ritmo cambiado en cada esquina.
  // Devuelve la altura entre -1 y 1 y deja en dX cuánto sube en esa dirección.
  function carcava(x, y, z, k, p, q, r) {
    const i = Math.floor(x),
      j = Math.floor(y),
      l = Math.floor(z);
    x -= i;
    y -= j;
    z -= l;
    const u = x * x * (3 - 2 * x),
      v = y * y * (3 - 2 * y),
      w = z * z * (3 - 2 * z),
      K = Math.imul(k + SEED, 1274126177);
    let s = 0,
      g = 0;
    for (let c = 0; c < 8; c++) {
      const a = c & 1,
        b = (c >> 1) & 1,
        e = c >> 2,
        f = (a ? u : 1 - u) * (b ? v : 1 - v) * (e ? w : 1 - w);
      if (f < 0.002) continue;
      let n = (Math.imul(i + a, 374761393) + Math.imul(j + b, 668265263) + Math.imul(l + e, 1440662683) + K) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      n ^= n >>> 16;
      const o =
        (x - a - (n & 255) / 300 + 0.42) * p +
        (y - b - ((n >>> 8) & 255) / 300 + 0.42) * q +
        (z - e - ((n >>> 16) & 255) / 300 + 0.42) * r +
        0.25;
      const t = o - Math.round(o),
        m = Math.abs(t);
      s += f * (8 * t - 16 * t * m);
      g += f * (8 - 32 * m);
    }
    dX = g;
    return s;
  }
  // Forma de un cráter según la distancia al centro en radios. D: 1 = recién hecho, menos = gastado. g: 1 = muy grande, con fondo plano y pico central
  function cuenco(d, D, g) {
    if (d >= 1) {
      d = (1.6 - d) / 0.6;
      return 0.3 * D * d * d * (0.4 + 0.6 * d);
    }
    let f = d * d * 1.3 - 1;
    if (g) f += g * (Math.max(f, -0.5 + 0.06 * Math.cos(d * 26)) + 0.34 * (1 - ss(0.02, 0.2, d)) - f);
    return f * (0.45 + 0.55 * D) + 0.3 * (D - 0.45 - 0.55 * D) * d * d;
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
      X = x / w - i - m - e * q(8),
      Y = y / w - j - m - e * q(16),
      Z = z / w - l - m - e * q(24),
      d = Math.sqrt(X * X + Y * Y + Z * Z) / r;
    if (d > 1.6) return 0;
    const D = 0.35 + 0.65 * q(20) * q(20);
    surco += (d < 1 ? -0.5 : 0.25 + D * 0.5) * (1 - ss(1, 1.6, d)) * 0.5;
    return r * w * 0.27 * cuenco(d, D, ss(9e3, 2.5e4, r * w));
  }
  // Impactos grandes de cada luna, repartidos al azar: cuencas que llenó la lava y cráteres jóvenes con rayos [x, y, z, radio]
  const impactos = [];
  let grandes,
    brillo = 0; // rayos claros del último punto calculado (0 a 1)
  function sortearImpactos() {
    let n = 0;
    const az = () => hash(n++, 7, 3, 470) / 4294967296,
      punto = () => {
        const z = az() * 2 - 1,
          a = az() * 2 * Math.PI,
          r = Math.sqrt(1 - z * z);
        return [r * Math.cos(a), r * Math.sin(a), z];
      },
      // Las cuencas se juntan hacia un lado, como en la cara visible de la Luna
      lado = punto(),
      hacia = () => {
        const p = punto(),
          q = p.map((v, i) => v + lado[i] * 0.75),
          L = Math.hypot(...q);
        return q.map(v => v / L);
      };
    return {
      cuencas: Array.from({ length: 16 }, () => [...hacia().map(v => v * R), R * (0.1 + 0.19 * az() * az())]),
      jovenes: Array.from({ length: 30 }, () => [...punto().map(v => v * R), 9000 + 42000 * az() ** 4]),
    };
  }
  // Cráter joven centrado a (X, Y, Z) metros y radio r: borde limpio y rayos claros
  function joven(X, Y, Z, r, k) {
    const D = X * X + Y * Y + Z * Z;
    if (D > 81 * r * r) return 0;
    const L = Math.sqrt(D) + 1,
      d = L / r,
      t = pn((X / L) * 5 + k, (Y / L) * 5, (Z / L) * 5, 440) + 0.5 * pn((X / L) * 13, (Y / L) * 13 + k, (Z / L) * 13, 441);
    brillo = Math.max(brillo, d < 1.6 ? 0.9 : ss(9, 1, d) * (0.3 * ss(4, 1.5, d) + ss(0.05, 0.5, t)));
    return d < 1.6 ? ((r * 0.3) / (1 + r / 3e4)) * cuenco(d, 1, ss(9e3, 2.5e4, r)) : 0;
  }
  // Los pequeños: como mucho uno por celda de w metros
  function jovenes(x, y, z, w) {
    const i = Math.floor(x / w),
      j = Math.floor(y / w),
      l = Math.floor(z / w),
      h = hash(i, j, l, 442),
      q = n => ((h >>> n) & 255) / 255,
      a = (i + 0.4 + 0.2 * q(8)) * w,
      b = (j + 0.4 + 0.2 * q(16)) * w,
      c = (l + 0.4 + 0.2 * q(24)) * w,
      s = R / Math.hypot(a, b, c);
    return Math.abs(1 / s - 1) * R < 0.1 * w
      ? joven(x - a * s, y - b * s, z - c * s, w * (0.01 + 0.022 * q(0) * q(4)), h & 1023)
      : 0;
  }
  // Lo que se sabe de cada punto al calcular su altura, para pintarlo después:
  let rio = 9e3, // metros hasta el cauce más cercano (con signo: cada orilla tiene el suyo)
    cauce = 0, // 1 donde puede haber río, 0 en la montaña
    surco = 0; // -1 fondo de barranco, 1 lomo
  const nitido = (w, minW) => (w < minW ? 0 : w > minW * 2 ? 1 : w / minW - 1); // un detalle entra poco a poco al acercarse
  // Barrancos que bajan por la ladera y se ramifican. gx, gy, gz: cuesta que ya hay en el punto.
  // En las cumbres (cuesta nula) la onda vale 1, así que quedan enteras y los barrancos nacen de ellas.
  function erosion(x, y, z, gx, gy, gz, minW, fuerza, cima) {
    let h = 0,
      w = 5200;
    const L = Math.sqrt(x * x + y * y + z * z),
      ux = x / L,
      uy = y / L,
      uz = z / L;
    surco = 0;
    for (let i = 0; i < 7; i++) {
      const f = nitido(w, minW);
      if (!f) break;
      const c = gx * ux + gy * uy + gz * uz;
      gx -= c * ux;
      gy -= c * uy;
      gz -= c * uz;
      const G = Math.sqrt(gx * gx + gy * gy + gz * gz) + 0.004 + 0.026 * fuerza,
        p = (uy * gz - uz * gy) / G,
        q = (uz * gx - ux * gz) / G,
        r = (ux * gy - uy * gx) / G,
        a =
          w *
          (i < 2 ? 0.088 : 0.066) *
          fuerza *
          f *
          (1 - 0.7 * ss(0.6, 1.5, G)) *
          (cima + (1 - cima) * ss(0.2, 1, G / (0.016 + 0.15 * fuerza))),
        v = carcava(x / w, y / w, z / w, 110 + i, p, q, r);
      // Lomos redondos y fondos estrechos
      h += a * (v - 0.35 * v * v);
      const g = (a / w) * dX * (1 - 0.7 * v);
      gx += g * p;
      gy += g * q;
      gz += g * r;
      surco += v * f * (i < 2 ? 0.35 : i < 4 ? 0.3 : 0.15);
      w *= 0.45;
    }
    pend = Math.sqrt(gx * gx + gy * gy + gz * gz);
    return h;
  }
  let pend = 0;
  function continentes(x, y, z, minW) {
    let c = 0.02,
      a = 0.5,
      w = 3.2e6;
    for (let i = 0; i < 6; i++) {
      c += a * pn(x / w + 0.3, y / w + 0.3, z / w + 0.3, i);
      a *= 0.52;
      w *= 0.5;
    }
    rio = 9e3;
    surco = cauce = 0;
    let h = c * 3500;
    // Costa recortada: cabos, bahías e islas
    if (c > -0.16 && c < 0.16) {
      const k = ss(0.16, 0.05, Math.abs(c));
      a = 46;
      w = 52000;
      for (let i = 0; i < 6 && w >= minW; i++) {
        h += k * a * nitido(w, minW) * pn(x / w + 0.3, y / w + 0.3, z / w + 0.3, 6 + i);
        a *= 0.56;
        w *= 0.47;
      }
    }
    const l = ss(-10, 190, h);
    if (l > 0) {
      const m = ss(-0.05, 0.35, pn(x / 18e4, y / 18e4, z / 18e4, 20));
      // El terreno se retuerce para que las crestas no salgan en círculos
      pd(x / 46000, y / 46000, z / 46000, 21);
      let X = x + dX * 7500,
        Y = y + dY * 7500,
        Z = z + dZ * 7500,
        s = 0,
        t = 1,
        gx = 0,
        gy = 0,
        gz = 0,
        cx = 0,
        cy = 0,
        cz = 0;
      const wx = dX,
        wy = dY,
        wz = dZ;
      a = 0.5;
      w = 36000;
      for (let i = 0; i < 3; i++) {
        const f = nitido(w, minW);
        if (!f) break;
        const n = pd(X / w + 0.7, Y / w + 0.7, Z / w + 0.7, 30 + i),
          r = Math.max(0, 1 - Math.abs(n) * 1.4),
          v = r * r;
        s += a * v * t * f;
        const g = (((-2.8 * n) / Math.sqrt(n * n + 0.02)) * r * a * t * f) / w; // la cresta se redondea para que los barrancos no se corten
        gx += g * dX;
        gy += g * dY;
        gz += g * dZ;
        // Las ondas pequeñas se corren ladera abajo
        const e = n * r * a * t * f * w * 1.1;
        X += e * dX;
        Y += e * dY;
        Z += e * dZ;
        t = Math.min(1, 0.25 + v);
        a *= 0.47;
        w *= 0.5;
      }
      const A = l * (0.05 + 0.15 * ss(0, 0.45, pn(x / 75000, y / 75000, z / 75000, 22)) + m) * 4600;
      h += A * s;
      // Colinas de las llanuras
      const B = l * (1 - m) * (0.25 + 0.75 * ss(-0.25, 0.3, wx));
      a = 75;
      w = 7800;
      for (let i = 0; i < 2; i++) {
        const f = nitido(w, minW) * B;
        if (!f) break;
        h += a * f * pd(x / w + 0.2, y / w + 0.2, z / w + 0.2, 24 + i);
        cx += ((a * f) / w) * dX;
        cy += ((a * f) / w) * dY;
        cz += ((a * f) / w) * dZ;
        a *= 0.42;
        w *= 0.36;
      }
      // Ríos: el valle los acompaña y, cerca del mar, el agua entra por el cauce
      const q = pd(x / 64000 + wx * 0.05, y / 64000 + wy * 0.05, z / 64000 + wz * 0.05, 90),
        G = Math.max(0.25, Math.sqrt(dX * dX + dY * dY + dZ * dZ)),
        mi = minW < 9000 ? pn(x / 5200, y / 5200, z / 5200, 91) * 1150 + pn(x / 1700, y / 1700, z / 1700, 92) * 330 : 0;
      rio = (q / G) * 64000 + mi;
      cauce = ss(0.5, 0.15, m) * l;
      const d = Math.abs(rio);
      let k = 0;
      if (d < 2000 && minW < 2000) {
        k = ss(2000, 60, d) * cauce * nitido(2000, minW);
        h -= k * Math.min(70, h * 0.45);
        h -= ss(1.5, 0.8, d / (34 + 160 * ss(60, 5, h))) * 7 * k * nitido(300, minW);
      }
      h += erosion(
        x,
        y,
        z,
        gx * A + cx,
        gy * A + cy,
        gz * A + cz,
        minW,
        (frio ? 0.65 : 1) * (1 - 0.9 * k * ss(1000, 60, d)) * Math.max(0.12 * B, ss(0, 0.4, s) * Math.min(1, A / 2600)),
        ss(0.35, 0.7, s),
      );
      // Detalle menudo
      a = (frio ? 5 : 9) * l * (0.12 + m * 0.4 + Math.min(1, pend) * 0.9) * (1 - 0.8 * k);
      w = 210;
      for (let i = 0; i < 6; i++) {
        const f = nitido(w, minW);
        if (!f) break;
        h += a * f * pn(x / w + 0.7, y / w + 0.7, z / w + 0.7, 36 + i);
        a *= 0.47;
        w *= 0.5;
      }
    }
    // La orilla: el terreno es casi llano junto al mar, así que los primeros metros suben (y bajan) más deprisa.
    // La costa no se mueve: solo cambia la cuesta de la playa.
    return h > 0 ? h + 6.5 * (1 - Math.exp(-h / 0.4)) : h - 4 * (1 - Math.exp(h / 0.5));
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
  // Mares de lava de las lunas: llenan las cuencas; oscuros, lisos y con pocos cráteres (0 a 1)
  function mares(x, y, z) {
    let m = 0;
    for (const c of grandes.cuencas) {
      const X = x - c[0],
        Y = y - c[1],
        Z = z - c[2],
        d = X * X + Y * Y + Z * Z;
      if (d < 3 * c[3] * c[3]) m = Math.max(m, 1.5 - Math.sqrt(d) / c[3]);
    }
    if (!m) return 0;
    return ss(
      0.25,
      0.7,
      m + Math.min(1, m * 4) * (pn(x / 5e5, y / 5e5, z / 5e5, 75) * 0.6 + pn(x / 14e4, y / 14e4, z / 14e4, 76) * 0.26),
    );
  }
  function crateres(x, y, z, minW) {
    surco = brillo = 0;
    const L = mares(x, y, z);
    let h =
        9000 + fb(x, y, z, 9e5, 1, 6, minW, 0.5) * 2600 - 900 * L + fb(x, y, z, 9000, 10, 11, minW, 0.47) * 260 * (1 - 0.55 * L),
      w = 5.2e5;
    for (let i = 0; i < 14 && w * 0.3 > minW; i++) {
      const g = (w > 2e5 ? 0.5 : w > 4e4 ? 0.8 : 1) * (w > 5e3 ? 1 - 0.75 * L : 1);
      h += crat(x + i * 977, y + i * 577, z + i * 331, w, 40 + i) * g;
      if (i > 1) h += crat(x + i * 1511 + w * 0.37, y - i * 733, z + i * 1237, w * 0.83, 400 + i) * g;
      w *= 0.46;
    }
    if (minW < 2e4) h += jovenes(x, y, z, 1.9e5);
    for (const c of grandes.jovenes) h += joven(x - c[0], y - c[1], z - c[2], c[3], c[3] & 1023);
    return Math.max(5, h);
  }
  const VIENTO = [0.62, 0.36, -0.7]; // hacia dónde sopla el viento que forma las dunas
  // Duna: sube despacio por el lado del viento y cae de golpe por el otro
  function duna(x, y, z, w, k, minW) {
    const f = nitido(w * 0.5, minW);
    if (!f) return 0;
    const s =
        (x * VIENTO[0] + y * VIENTO[1] + z * VIENTO[2]) / w +
        1.5 * pn(x / (w * 3.6), y / (w * 3.6), z / (w * 3.6), k) +
        0.4 * pn(x / w, y / w, z / w, k + 1),
      t = s - Math.floor(s),
      a = t < 0.72 ? t / 0.72 : (1 - t) / 0.28,
      v = t < 0.72 ? a * (1.5 - 0.5 * a) : a * (0.75 + 0.25 * a);
    surco += f * (v - 0.5) * 0.7;
    return f * v * w * 0.135 * ss(-0.5, 0.45, pn(x / (w * 2.3), y / (w * 2.3), z / (w * 2.3), k + 2));
  }
  function dunas(x, y, z, minW) {
    surco = 0;
    let h = 5200 + fb(x, y, z, 2.4e6, 1, 6, minW, 0.5) * 3000;
    const m = ss(-0.02, 0.28, pn(x / 15e4, y / 15e4, z / 15e4, 20));
    if (m > 0) {
      let q = (0.35 + Math.max(0, fb(x, y, z, 26000, 30, 9, minW, 0.52) + 0.2)) * 1500 * m;
      const f = q / 260,
        i = Math.floor(f);
      // Mesas: paredes verticales, derrubios al pie y cima llana
      q = (i + 0.3 * ss(0.3, 0.72, f - i) + 0.7 * ss(0.7, 0.86, f - i)) * 260;
      h += q;
    }
    const c =
      1 -
      Math.abs(
        pn(x / 6e4, y / 6e4, z / 6e4, 60) +
          0.25 * pn(x / 9000, y / 9000, z / 9000, 61) +
          0.07 * fb(x, y, z, 2400, 130, 6, minW, 0.5),
      ) *
        2;
    h -= 1100 * (0.25 * ss(0.83, 0.86, c) + 0.15 * ss(0.86, 0.9, c) + 0.3 * ss(0.9, 0.915, c) + 0.3 * ss(0.925, 0.965, c));
    roquedo = Math.max(ss(0.02, 0.2, m), ss(0.8, 0.84, c));
    const d = (1 - ss(0.02, 0.3, m)) * (1 - ss(0.78, 0.86, c));
    if (d > 0) {
      const g = ss(-0.35, 0.25, pn(x / 31000, y / 31000, z / 31000, 65));
      h += d * g * duna(x, y, z, 560, 62, minW) + d * (0.35 + 0.65 * g) * duna(x, y, z, 74, 66, minW) * 0.55;
    }
    return Math.max(5, h + fb(x, y, z, 340, 70, 8, minW, 0.47) * (7 - 5.5 * d));
  }
  let roquedo = 0; // 1 en las mesas y los cañones del desierto, 0 en el mar de dunas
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
      v = Math.min(v, ss(-0.02, 0.02, (r - R - Math.max(0, hei(q[0] / r, q[1] / r, q[2] / r, Math.max(s * 0.12, sp)))) / s));
      if (!v) break;
    }
    return v;
  }
  // Lo mismo dentro de un trozo, con las alturas ya calculadas: sombras nítidas de crestas, dunas y cráteres cercanos
  function solCerca(P, D, Hh, M, sp, som) {
    const m = (M >> 1) * M + (M >> 1),
      eje = k => {
        const v = [0, 1, 2].map(g => P[(m + k) * 3 + g] - P[(m - k) * 3 + g]),
          l = Math.hypot(...v);
        return (v[0] * SOL[0] + v[1] * SOL[1] + v[2] * SOL[2]) / l;
      },
      a = eje(1),
      b = eje(M),
      g = Math.max(Math.abs(a), Math.abs(b));
    if (g < 0.02) return;
    const ux = a / g,
      uy = b / g,
      paso = sp * Math.hypot(ux, uy);
    for (let y = 1; y < M - 1; y++)
      for (let x = 1; x < M - 1; x++) {
        const k = y * M + x,
          mu = D[k * 3] * SOL[0] + D[k * 3 + 1] * SOL[1] + D[k * 3 + 2] * SOL[2];
        if (mu < -0.05 || mu > 0.75) continue;
        const sube = (mu / Math.sqrt(1 - mu * mu)) * paso,
          h0 = Math.max(0, Hh[k]) + sp * 0.02;
        let v = 1,
          X = x + ux,
          Y = y + uy;
        for (let i = 1; X >= 0 && Y >= 0 && X <= M - 1 && Y <= M - 1; i++, X += ux, Y += uy) {
          const i0 = Math.min(M - 2, X | 0),
            j0 = Math.min(M - 2, Y | 0),
            p = X - i0,
            q = Y - j0,
            o = j0 * M + i0,
            t = (Hh[o] * (1 - p) + Hh[o + 1] * p) * (1 - q) + (Hh[o + M] * (1 - p) + Hh[o + M + 1] * p) * q,
            e = (h0 + sube * i - t) / (paso * i);
          if (e < 0.02) v = Math.min(v, e < -0.04 ? 0 : (e + 0.04) / 0.06);
          if (!v) break;
        }
        som[k * 3] = Math.min(som[k * 3], v);
      }
  }
  // Colores del suelo (cuánta luz devuelve cada uno, en rojo, verde y azul). Los usan el shader del terreno y lo que crece encima.
  const PALETA = {
    pastoV: [0.058, 0.07, 0.026], // hierba fresca
    pastoS: [0.133, 0.138, 0.052], // hierba seca
    bosque: [0.021, 0.032, 0.0105], // copas de los árboles
    hojas: [0.075, 0.052, 0.03], // suelo del bosque
    tierra: [0.126, 0.112, 0.063],
    playa: [0.4, 0.33, 0.225],
    canchal: [0.17, 0.155, 0.135],
    rocaA: [0.166, 0.157, 0.144], // capas claras y oscuras de la roca
    rocaB: [0.085, 0.076, 0.068],
    nieve: [0.52, 0.55, 0.59],
    hielo: [0.28, 0.46, 0.58],
    duna: [0.47, 0.265, 0.125],
    dunaR: [0.33, 0.145, 0.066],
    costra: [0.43, 0.31, 0.2], // barro seco
    paramo: [0.31, 0.275, 0.165], // desierto de los mundos con pradera
    estratoA: [0.45, 0.235, 0.125],
    estratoB: [0.2, 0.075, 0.04],
    mar: [0.07, 0.069, 0.071], // mares de lava de las lunas
    alta: [0.215, 0.207, 0.196],
  };
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // Clima a gran escala de los mundos con pradera: humedad (0 a 1) y temperatura a nivel del mar (grados).
  // Cambia tan despacio que basta calcularlo cada 256 metros: así lo pueden consultar los árboles uno a uno.
  let cliK = '',
    cliX = NaN,
    cliY = 0,
    cliZ = 0,
    cliH = 0,
    cliT = 0;
  function clima(x, y, z) {
    x = Math.round(x / 256);
    y = Math.round(y / 256);
    z = Math.round(z / 256);
    if (x == cliX && y == cliY && z == cliZ && cliK == bi) return;
    cliK = bi;
    cliX = x;
    cliY = y;
    cliZ = z;
    x *= 256;
    y *= 256;
    z *= 256;
    const L = (Math.asin(Math.min(1, Math.abs(y / R))) * 2) / Math.PI;
    cliH =
      0.64 +
      Math.exp(-((L / 0.11) ** 2)) * 0.2 -
      Math.exp(-(((L - 0.29) / 0.1) ** 2)) * 0.2 +
      0.7 * pn(x / 21e5, y / 21e5, z / 21e5, 80) +
      0.45 * pn(x / 31e4, y / 31e4, z / 31e4, 81);
    cliT = 33 - 44 * L ** 3.2 + 7 * pn(x / 26e5, y / 26e5, z / 26e5, 82);
  }
  // Cuánto bosque hay en un punto a altura a: [fertilidad, de 0 a 1]. Masas grandes con claros, más en lo húmedo y en las riberas,
  // nada en el hielo. r: metros a la orilla. El shader del suelo (superficie.js) hace la misma cuenta para pintar las copas lejanas.
  function arbolado(x, y, z, a, r = 9e3) {
    const w = pn(x / 420, y / 420, z / 420, 501) * 1.4 + pn(x / 2600, y / 2600, z / 2600, 502);
    clima(x, y, z);
    const s = (cliH + 0.3 * (1 - ss(10, 670, r)) - 0.58) * 1.3,
      m = w + Math.max(-0.45, Math.min(0.2, s)) + pn(x / 110, y / 110, z / 110, 504) * 0.45;
    return [w, ss(-0.1, 0.28, m) * ss(7, 16, a) * (1 - ss(1250, 1750, a + w * 250)) * ss(-12, -5, cliT - 0.0122 * a)];
  }
  // Qué hay en cada punto: tres números por mundo. sp: separación entre vértices, h altura, d dirección, w* posición en metros
  const AMBIENTE = {
    // humedad (0 a 1), temperatura (en cuarentavos: 1 = 40 grados), fertilidad del bosque (la misma que usa js/mundo/flora.js)
    pradera(d, h, sp, wx, wy, wz, o) {
      clima(wx, wy, wz);
      o[0] = cliH;
      o[1] = (cliT - 0.0122 * Math.max(0, h)) / 40;
      o[2] =
        (sp < 210 ? 1.4 * ss(210, 90, sp) * pn(wx / 420, wy / 420, wz / 420, 501) : 0) +
        (sp < 1300 ? ss(1300, 600, sp) * pn(wx / 2600, wy / 2600, wz / 2600, 502) : 0);
    },
    // arena oscura o clara, costra de barro, roca
    arena(d, h, sp, wx, wy, wz, o) {
      o[0] = 0.5 + pn(wx / 12e5, wy / 12e5, wz / 12e5, 74) + pn(wx / 4e5, wy / 4e5, wz / 4e5, 75) * 0.5;
      o[1] = 0.5 + pn(wx / 9e4, wy / 9e4, wz / 9e4, 70) * 0.9 + pn(wx / 11000, wy / 11000, wz / 11000, 71) * 0.5;
      o[2] = roquedo;
    },
    // nieve sucia, hielo azul, profundidad del glaciar
    nieve(d, h, sp, wx, wy, wz, o) {
      o[0] = 0.5 + pn(wx / 12e5, wy / 12e5, wz / 12e5, 74) + pn(wx / 4e5, wy / 4e5, wz / 4e5, 75) * 0.5;
      o[1] = 0.5 + pn(wx / 9e4, wy / 9e4, wz / 9e4, 70) * 0.9 + pn(wx / 11000, wy / 11000, wz / 11000, 71) * 0.5;
      o[2] = 0.5 + pn(wx / 27000, wy / 27000, wz / 27000, 73);
    },
    // mares de lava, rayos de los cráteres jóvenes, variación
    regolito(d, h, sp, wx, wy, wz, o) {
      const b = brillo;
      o[0] = mares(wx, wy, wz);
      o[1] = b;
      o[2] = 0.5 + pn(wx / 7e5, wy / 7e5, wz / 7e5, 70) * 0.7 + pn(wx / 16e4, wy / 16e4, wz / 16e4, 71) * 0.4;
    },
  };
  // Color del suelo en un punto cualquiera, para lo que crece encima. sl: pendiente (0 llano, 1 vertical)
  const PINTA = {
    pradera(o, h, sl, v) {
      const hu = o[0] + v * 0.3;
      let q = mix3(PALETA.pastoS, PALETA.pastoV, ss(0.26, 0.58, hu));
      q = mix3(q, PALETA.tierra, ss(0.3, 0.14, hu) * 0.8);
      q = mix3(q, PALETA.rocaA, ss(0.14, 0.26, sl));
      q = mix3(PALETA.playa, q, ss(4.5, 7.5, h + v * 4));
      return mix3(q, PALETA.nieve, ss(1.5, -2.5, o[1] * 40 + v * 8) * (1 - ss(0.22, 0.42, sl)));
    },
    arena: (o, h, sl, v) =>
      mix3(
        mix3(PALETA.duna, PALETA.dunaR, ss(0.45, 0.85, o[0] + v * 0.3)),
        mix3(PALETA.estratoA, PALETA.estratoB, 0.5),
        ss(0.08, 0.2, sl),
      ),
    nieve: (o, h, sl) => mix3(PALETA.nieve, PALETA.rocaB, ss(0.16, 0.34, sl)),
    regolito: (o, h, sl, v) => mix3(PALETA.alta, PALETA.mar, o[0]).map(a => a * (1 + 0.9 * o[1]) * (1 + v * 0.3)),
  };
  function colorSuelo(x, y, z, h, sl) {
    const wx = x * R,
      wy = y * R,
      wz = z * R,
      o = [0, 0, 0],
      b = BD[bi];
    AMBIENTE[b.suelo]([x, y, z], h, 1, wx, wy, wz, o);
    const q = PINTA[b.suelo](o, h, sl, pn(wx / 700, wy / 700, wz / 700, 71) * 0.6 + pn(wx / 60, wy / 60, wz / 60, 72) * 0.4),
      t = b.tinte;
    return t ? q.map((a, g) => a * t[g]) : q;
  }
  // Metros hasta la orilla del río en el último punto pedido a hei, que estaba a altura h. Negativo dentro del agua
  const ribera = h => Math.abs(rio) + (1 - cauce) * 2500 - 30 - 150 * ss(60, 5, h);
  // Lo que necesita saber quien coloque plantas, hierba o rocas. Temperatura en grados; rio: metros hasta la orilla (negativo dentro del agua); roca: 0 a 1
  function habitat(x, y, z) {
    const h = hei(x, y, z, 0),
      o = [0, 0, 0],
      s = BD[bi].suelo,
      r = ribera(h);
    AMBIENTE[s]([x, y, z], h, 1, x * R, y * R, z * R, o);
    return s == 'pradera'
      ? { h, humedad: o[0], temperatura: o[1] * 40, fertilidad: o[2], rio: r, roca: 0 }
      : { h, humedad: 0, temperatura: s == 'nieve' ? -20 : 15, fertilidad: 0, rio: 9e3, roca: s == 'arena' ? o[2] : 0 };
  }
  const LADO = 4096; // cada cuántos metros se repiten las coordenadas de las texturas
  // Genera la malla de un trozo: cara f del cubo, nivel l, casilla (i, j), centro c.
  //   pos, nor · col: AMBIENTE y altura · aux: coordenadas de textura en metros, distancia al río y surco · som: sol que llega, tierra quemada y cauce
  function build(f, l, i, j, c) {
    const M = N + 3,
      sz = 2 / 2 ** l,
      st = sz / N,
      arco = (R * Math.PI) / 4,
      sp = arco * st,
      P = new Float64Array(M * M * 3),
      D = new Float64Array(M * M * 3),
      Hh = new Float64Array(M * M),
      pos = new Float32Array(M * M * 3),
      nor = new Float32Array(M * M * 3),
      col = new Float32Array(M * M * 4),
      aux = new Float32Array(M * M * 4),
      som = new Float32Array(M * M * 3),
      sk = Math.min(sp * 1.5 + 2, 60000),
      resto = v => v - Math.floor(v / LADO) * LADO,
      u0 = resto((-1 + i * sz) * arco),
      v0 = resto((-1 + j * sz) * arco),
      amb = AMBIENTE[BD[bi].suelo],
      a3 = [0, 0, 0];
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
        aux[k * 4] = u0 + (x - 1) * sp;
        aux[k * 4 + 1] = v0 + (y - 1) * sp;
        aux[k * 4 + 2] = rio;
        aux[k * 4 + 3] = surco;
        som[k * 3] = 1;
        som[k * 3 + 2] = cauce;
        const wx = d[0] * R,
          wy = d[1] * R,
          wz = d[2] * R;
        amb(d, h, sp, wx, wy, wz, a3);
        col[k * 4] = a3[0];
        col[k * 4 + 1] = a3[1];
        col[k * 4 + 2] = a3[2];
        col[k * 4 + 3] = Math.max(-300, h);
        // Tierra removida dentro y alrededor de los cráteres del jugador
        for (const z of HO) {
          const e = (Math.hypot(d[0] - z[0], d[1] - z[1], d[2] - z[2]) * R) / z[3];
          if (e < 2.4) som[k * 3 + 1] = Math.max(som[k * 3 + 1], 1 - ss(0.4, 2.4, e));
        }
      }
    // La luz se calcula en uno de cada cuatro vértices y se reparte; las crestas del propio trozo la afinan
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
          som[(y * M + x) * 3] = (G[k] * (1 - p) + G[k + 1] * p) * (1 - q) + (G[k + E + 1] * (1 - p) + G[k + E + 2] * p) * q;
        }
      solCerca(P, D, Hh, M, sp, som);
    }
    for (let y = 0; y < M; y++)
      for (let x = 0; x < M; x++) {
        // Los vértices del borde forman un faldón que tapa las rendijas entre trozos
        const X = Math.min(N + 1, Math.max(1, x)),
          Y = Math.min(N + 1, Math.max(1, y)),
          k = Y * M + X,
          o = y * M + x,
          e = X != x || Y != y,
          A = (k + 1) * 3,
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
        const s = e ? sk : 0;
        pos[o * 3] = P[k * 3] - dx * s;
        pos[o * 3 + 1] = P[k * 3 + 1] - dy * s;
        pos[o * 3 + 2] = P[k * 3 + 2] - dz * s;
        nor[o * 3] = nx / L;
        nor[o * 3 + 1] = ny / L;
        nor[o * 3 + 2] = nz / L;
        if (e) {
          for (let g = 0; g < 4; g++) {
            col[o * 4 + g] = col[k * 4 + g];
            aux[o * 4 + g] = aux[k * 4 + g];
          }
          for (let g = 0; g < 3; g++) som[o * 3 + g] = som[k * 3 + g];
        }
      }
    return { pos, nor, col, aux, som };
  }
  return { setHoyos, colorSuelo, setB, N, hei, dirOf, build, pn, ss, hash, PALETA, habitat, ribera, arbolado };
}
