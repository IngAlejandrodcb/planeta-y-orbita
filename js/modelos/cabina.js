// CABINA: interior de la nave en primera persona: geometría, pintura, luz propia (sol con sombras, cielo tapado por la carlinga y focos) y cristales.
// El ojo del piloto es el origen: x derecha, y arriba, -z delante, en metros. Se construye una sola vez, cuando el juego está listo.
// Las pantallas y el visor los dibuja js/interfaz/instrumentos.js; la cabeza del piloto la mueve js/nucleo/camara.js.
const cabina = (() => {
  // ---- Pinturas: color, rugosidad, metal, tipo de superficie y testigo (ver el shader) ----
  const PINTURA = 0,
    LISO = 1,
    TELA = 2,
    METAL = 3,
    LAMINA = 4,
    TESTIGO = 5,
    PANTALLA = 7;
  const pin = (hex, rug = 0.6, met = 0, tipo = PINTURA, luz = 0) => {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255, rug * 255, met * 255, tipo, luz];
  };
  const GRIS = pin('#828a8d', 0.62),
    GRISC = pin('#969d9e', 0.66),
    CONSOLA = pin('#737b7e', 0.6),
    MANDOS = pin('#35393c', 0.58), // placas con mandos
    NEGRO = pin('#2c2f31', 0.5),
    NEGROM = pin('#1c1e20', 0.8),
    PLASTICO = pin('#212427', 0.42, 0, LISO),
    GOMA = pin('#17191a', 0.85, 0, LISO),
    CUERO = pin('#26282a', 0.78, 0, TELA),
    HILO = pin('#6d6a60', 0.9, 0, LISO),
    ACERO = pin('#a9adb0', 0.32, 0.95, METAL),
    ACEROM = pin('#5d6266', 0.45, 0.9, METAL),
    ROJO = pin('#a8201a', 0.45),
    AMARILLO = pin('#d8a516', 0.5),
    BLANCO = pin('#d9d9d2', 0.5, 0, LISO),
    PAPEL = pin('#cfcbb8', 0.9, 0, LISO);
  // ---- Molde: acumula triángulos con su pintura y desgaste ----
  const molde = () => {
    const p = [],
      n = [],
      k = [],
      m = [],
      l = [],
      ix = [],
      ixF = [], // triángulos de las piezas menudas, que la calidad baja no dibuja
      a = V(),
      b = V(),
      NM = new T.Matrix3(),
      pila = [];
    let M = new T.Matrix4(),
      destino = ix;
    const g = {
      p,
      ix,
      ixF,
      fino(f) {
        const antes = destino;
        destino = ixF;
        f();
        destino = antes;
      },
      // Dibuja f con los ejes movidos y girados
      en(x, y, z, rx, ry, rz, f) {
        pila.push(M);
        M = M.clone().multiply(
          new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)),
        );
        NM.getNormalMatrix(M);
        f();
        M = pila.pop();
        NM.getNormalMatrix(M);
      },
      v(x, y, z, nx, ny, nz, q, des = 0, u = 0, w = 0) {
        a.set(x, y, z).applyMatrix4(M);
        b.set(nx, ny, nz).applyMatrix3(NM).normalize();
        p.push(a.x, a.y, a.z);
        n.push(b.x * 127, b.y * 127, b.z * 127);
        k.push(q[0], q[1], q[2], Math.min(1, des) * 255);
        m.push(q[3], q[4], q[5], q[6]);
        l.push(u, w);
        return p.length / 3 - 1;
      },
      // Triángulo orientado según las normales de sus puntos
      t(i, j, h) {
        const q = (e, c) => p[e * 3 + c],
          x1 = q(j, 0) - q(i, 0),
          y1 = q(j, 1) - q(i, 1),
          z1 = q(j, 2) - q(i, 2),
          x2 = q(h, 0) - q(i, 0),
          y2 = q(h, 1) - q(i, 1),
          z2 = q(h, 2) - q(i, 2),
          s = c => n[i * 3 + c] + n[j * 3 + c] + n[h * 3 + c],
          d = (y1 * z2 - z1 * y2) * s(0) + (z1 * x2 - x1 * z2) * s(1) + (x1 * y2 - y1 * x2) * s(2);
        d < 0 ? destino.push(i, h, j) : destino.push(i, j, h);
      },
      c(i, j, h, o) {
        g.t(i, j, h);
        g.t(i, h, o);
      },
      // Caja con los cantos redondeados, que es donde se gasta la pintura. lam: zona de la lámina para la cara +z; fondo: si se ve por detrás
      caja(w, h, d, r, q, { lam, frente = q, des = 0.8, fondo = true } = {}) {
        const e = [w / 2, h / 2, d / 2];
        r = Math.min(r, ...e.map(v => v * 0.99));
        const P = (c, ax, de, pi = q, u, v) => {
          const o = c.map((s, i) => s * (e[i] - (i == ax ? 0 : r))),
            no = [0, 0, 0];
          no[ax] = c[ax];
          return g.v(...o, ...no, pi, de, u, v);
        };
        for (let ax = 0; ax < 3; ax++)
          for (const s of [1, -1]) {
            if (!fondo && ax == 2 && s < 0) continue;
            const cara = [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([i, j]) => {
              const c = [0, 0, 0];
              c[ax] = s;
              c[(ax + 1) % 3] = i;
              c[(ax + 2) % 3] = j;
              const f = ax == 2 && s > 0;
              return P(c, ax, 0, f ? frente : q, f && lam ? lam[c[0] < 0 ? 0 : 2] : 0, f && lam ? lam[c[1] < 0 ? 1 : 3] : 0);
            });
            g.c(...cara);
          }
        for (let x = 0; x < 3; x++) {
          const y = (x + 1) % 3,
            z = (x + 2) % 3;
          for (const s of [1, -1])
            for (const t of [1, -1]) {
              if (!fondo && (y == 2 ? s : z == 2 ? 1 : t) < 0) continue;
              const c = f => {
                const o = [0, 0, 0];
                o[x] = s;
                o[y] = t;
                o[z] = f;
                return o;
              };
              g.c(P(c(-1), x, des), P(c(1), x, des), P(c(1), y, des), P(c(-1), y, des));
            }
        }
        for (const x of [1, -1])
          for (const y of [1, -1]) for (const z of fondo ? [1, -1] : [1]) g.t(...[0, 1, 2].map(i => P([x, y, z], i, des * 1.2)));
      },
      // Superficie f(u, v) → [x, y, z]; lado elige hacia dónde mira
      rejilla(nu, nv, f, q, { lado = 1, des = () => 0 } = {}) {
        const pt = [];
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pt.push(V(...f(i / nu, j / nv)));
        const id = [],
          en = (i, j) => pt[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))];
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            const c = en(i, j),
              no = en(i + 1, j)
                .clone()
                .sub(en(i - 1, j))
                .cross(
                  en(i, j + 1)
                    .clone()
                    .sub(en(i, j - 1)),
                )
                .multiplyScalar(lado);
            if (no.lengthSq() < 1e-16) no.set(0, 1, 0);
            id.push(g.v(c.x, c.y, c.z, ...no.normalize().toArray(), q, des(i / nu, j / nv)));
          }
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const o = j * (nu + 1) + i;
            g.c(id[o], id[o + 1], id[o + nu + 2], id[o + nu + 1]);
          }
      },
      // Pasa un perfil a lo largo de un camino. ref: hacia dónde queda el eje a del perfil
      barrido(pts, perfil, q, { ref = V(0, 1, 0), tapas = true, des = 1, escala = () => 1 } = {}) {
        const marco_ = pts.map((c, i) => {
          const t = pts[Math.min(pts.length - 1, i + 1)]
              .clone()
              .sub(pts[Math.max(0, i - 1)])
              .normalize(),
            r = (ref.isVector3 ? ref : ref(i, c)).clone();
          const N_ = r.addScaledVector(t, -r.dot(t)).normalize();
          return { c, N_, B: V().crossVectors(t, N_), t };
        });
        for (const [A, B_] of perfil) {
          let an = null;
          marco_.forEach(({ c, N_, B }, i) => {
            const k_ = escala(i / (pts.length - 1)),
              P = [A, B_].map(([x, y, nx, ny, de]) => {
                const o = c
                    .clone()
                    .addScaledVector(N_, x * k_)
                    .addScaledVector(B, y * k_),
                  no = N_.clone().multiplyScalar(nx).addScaledVector(B, ny);
                return g.v(o.x, o.y, o.z, no.x, no.y, no.z, q, de * des);
              });
            if (an) g.c(an[0], an[1], P[1], P[0]);
            an = P;
          });
        }
        if (tapas)
          for (const [i, s] of [
            [0, -1],
            [pts.length - 1, 1],
          ]) {
            const { c, N_, B, t } = marco_[i],
              no = t.clone().multiplyScalar(s),
              k_ = escala(i ? 1 : 0),
              o = g.v(c.x, c.y, c.z, no.x, no.y, no.z, q, 0);
            for (const par of perfil)
              g.t(
                o,
                ...par.map(([x, y]) => {
                  const w = c
                    .clone()
                    .addScaledVector(N_, x * k_)
                    .addScaledVector(B, y * k_);
                  return g.v(w.x, w.y, w.z, no.x, no.y, no.z, q, des);
                }),
              );
          }
      },
      // Pieza torneada alrededor de z. perfil: [radio, z]...; estrias: hondura del moleteado
      torno(perfil, seg, q, { estrias = 0, des = 0.5 } = {}) {
        const no = [];
        for (let i = 0; i < perfil.length - 1; i++) {
          const d = [perfil[i + 1][0] - perfil[i][0], perfil[i + 1][1] - perfil[i][1]],
            h = Math.hypot(...d) || 1;
          no.push([d[1] / h, -d[0] / h]);
        }
        const suave = (i, j) => {
          const a_ = no[i],
            b_ = no[j];
          if (!b_ || a_[0] * b_[0] + a_[1] * b_[1] < 0.75) return [a_, a_ == b_ ? 0 : des];
          const h = Math.hypot(a_[0] + b_[0], a_[1] + b_[1]);
          return [[(a_[0] + b_[0]) / h, (a_[1] + b_[1]) / h], 0];
        };
        for (let i = 0; i < perfil.length - 1; i++) {
          const A = suave(i, i - 1),
            B = suave(i, i + 1);
          let an = null;
          for (let j = 0; j <= seg; j++) {
            const t = (j / seg) * 2 * Math.PI,
              c = Math.cos(t),
              s = Math.sin(t),
              f = j % 2 ? 1 - estrias : 1,
              par = [
                [perfil[i], A],
                [perfil[i + 1], B],
              ].map(([[r, z], [v, d]]) => g.v(c * r * f, s * r * f, z, c * v[0], s * v[0], v[1], q, d));
            if (an) perfil[i + 1][0] ? g.c(an[0], an[1], par[1], par[0]) : g.t(an[0], an[1], par[0]);
            an = par;
          }
        }
      },
      // Malla de una forma dada por su distancia f(x, y, z): manos, mangas, empuñaduras y cojines. q puede depender del punto
      modelar(f, a_, b_, h, q, des = () => 0) {
        const nn = a_.map((v, i) => Math.ceil((b_[i] - v) / h) + 1),
          [nx, ny, nz] = nn,
          va = new Float32Array(nx * ny * nz),
          id = new Int32Array(nx * ny * nz).fill(-1),
          I = (i, j, o) => (o * ny + j) * nx + i;
        for (let o = 0; o < nz; o++)
          for (let j = 0; j < ny; j++)
            for (let i = 0; i < nx; i++) va[I(i, j, o)] = f(a_[0] + i * h, a_[1] + j * h, a_[2] + o * h);
        for (let o = 0; o < nz - 1; o++)
          for (let j = 0; j < ny - 1; j++)
            for (let i = 0; i < nx - 1; i++) {
              let c = 0,
                X = 0,
                Y = 0,
                Z = 0;
              const e = (x1, y1, z1, x2, y2, z2) => {
                const s = va[I(i + x1, j + y1, o + z1)],
                  t = va[I(i + x2, j + y2, o + z2)];
                if (s < 0 == t < 0) return;
                const w = s / (s - t);
                X += x1 + (x2 - x1) * w;
                Y += y1 + (y2 - y1) * w;
                Z += z1 + (z2 - z1) * w;
                c++;
              };
              for (const u of [0, 1])
                for (const w of [0, 1]) {
                  e(0, u, w, 1, u, w);
                  e(u, 0, w, u, 1, w);
                  e(u, w, 0, u, w, 1);
                }
              if (!c) continue;
              const x = a_[0] + (i + X / c) * h,
                y = a_[1] + (j + Y / c) * h,
                z = a_[2] + (o + Z / c) * h,
                d = h * 0.35;
              id[I(i, j, o)] = g.v(
                x,
                y,
                z,
                f(x + d, y, z) - f(x - d, y, z),
                f(x, y + d, z) - f(x, y - d, z),
                f(x, y, z + d) - f(x, y, z - d),
                typeof q == 'function' ? q(x, y, z) : q,
                des(x, y, z),
              );
            }
        for (let o = 1; o < nz - 1; o++)
          for (let j = 1; j < ny - 1; j++)
            for (let i = 1; i < nx - 1; i++) {
              const s = va[I(i, j, o)] < 0;
              if (s != va[I(i + 1, j, o)] < 0)
                g.c(id[I(i, j, o)], id[I(i, j - 1, o)], id[I(i, j - 1, o - 1)], id[I(i, j, o - 1)]);
              if (s != va[I(i, j + 1, o)] < 0)
                g.c(id[I(i, j, o)], id[I(i - 1, j, o)], id[I(i - 1, j, o - 1)], id[I(i, j, o - 1)]);
              if (s != va[I(i, j, o + 1)] < 0)
                g.c(id[I(i, j, o)], id[I(i - 1, j, o)], id[I(i - 1, j - 1, o)], id[I(i, j - 1, o)]);
            }
      },
      cerrar() {
        const q = new T.BufferGeometry();
        q.setAttribute('position', new T.Float32BufferAttribute(p, 3));
        // Con un cuarto byte de relleno, que es como mejor lo lee la tarjeta gráfica
        const n4 = new Int8Array((n.length / 3) * 4);
        for (let i = 0; i < n.length; i++) n4[((i / 3) | 0) * 4 + (i % 3)] = Math.round(n[i]);
        q.setAttribute('normal', new T.BufferAttribute(n4, 4, true));
        q.setAttribute('pint', new T.BufferAttribute(new Uint8Array(k.map(Math.round)), 4, true));
        q.setAttribute('mate', new T.BufferAttribute(new Uint8Array(m.map(Math.round)), 4, true));
        q.setAttribute('lam', new T.Float32BufferAttribute(l, 2));
        q.setIndex(ix.concat(ixF));
        q.userData.grueso = ix.length;
        return q;
      },
    };
    return g;
  };
  // Perfiles para barrer: pares de puntos [a, b, normal a, normal b, desgaste]
  const perfilCaja = (w, h, r) => {
      const X = w / 2,
        Y = h / 2,
        s = [];
      for (const [i, j] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        const pt = (f, d, n = [i, j]) => [i ? i * X : f * (X - r), j ? j * Y : f * (Y - r), ...n, d];
        s.push([pt(-1, 0), pt(1, 0)]);
      }
      for (const i of [1, -1])
        for (const j of [1, -1])
          s.push([
            [i * X, j * (Y - r), i, 0, 1],
            [i * (X - r), j * Y, 0, j, 1],
          ]);
      return s;
    },
    perfilRedondo = (r, n = 10) =>
      [...Array(n)].map((_, i) =>
        [i, i + 1].map(j => {
          const a = (j / n) * 2 * Math.PI;
          return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a), 0];
        }),
      ),
    curva3 = (pts, n) =>
      new T.CatmullRomCurve3(
        pts.map(q => V(...q)),
        false,
        'centripetal',
      ).getPoints(n);
  // ---- Lámina: un solo dibujo con los rótulos, tornillos y suciedad de todos los paneles ----
  const LADO = 2048,
    dibL = document.createElement('canvas'),
    LETRA = '"Saira Semi Condensed","Arial Narrow",Arial,sans-serif';
  let xl,
    ex = 2,
    ey = 2,
    ea = 0;
  // Reserva una zona de w × h metros y la pinta con dibuja(x, ancho, alto), en milímetros desde arriba a la izquierda
  const hoja = (w, h, dibuja, dens = 1500) => {
    const a = Math.ceil(w * dens),
      b = Math.ceil(h * dens);
    if (ex + a + 2 > LADO) {
      ex = 2;
      ey += ea + 4;
      ea = 0;
    }
    if (ey + b > LADO) throw Error('lámina de la cabina llena');
    const x = ex,
      y = ey;
    ex += a + 4;
    ea = Math.max(ea, b);
    xl.save();
    xl.beginPath();
    xl.rect(x - 1, y - 1, a + 2, b + 2);
    xl.clip();
    xl.translate(x, y);
    xl.scale(dens / 1000, dens / 1000);
    dibuja(xl, w * 1000, h * 1000);
    xl.restore();
    return [x / LADO, 1 - (y + b) / LADO, (x + a) / LADO, 1 - y / LADO];
  };
  const TINTA = '#d6d8d0';
  const rotulo = (x, t, cx, cy, mm = 3.4, color = TINTA, max = 99) => {
      x.font = `600 ${mm * 1.38}px ${LETRA}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = color;
      x.fillText(t, cx, cy, max);
    },
    sombraL = (x, cx, cy, r, f = 0.55) => {
      const g = x.createRadialGradient(cx, cy + r * 0.12, r * 0.55, cx, cy + r * 0.12, r * 1.5);
      g.addColorStop(0, `rgba(0,0,0,${f})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(cx - r * 2, cy - r * 2, r * 4, r * 4);
    },
    tornillo = (x, cx, cy, r = 2.6) => {
      sombraL(x, cx, cy, r, 0.7);
      const g = x.createLinearGradient(cx, cy - r, cx, cy + r);
      g.addColorStop(0, '#9b9fa1');
      g.addColorStop(1, '#4e5254');
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy, r, 0, 7);
      x.fill();
      x.strokeStyle = '#0a0a0a';
      x.lineWidth = r * 0.32;
      const a = cx * 1.7 + cy;
      x.beginPath();
      for (const q of [a, a + Math.PI / 2]) {
        x.moveTo(cx - Math.cos(q) * r * 0.6, cy - Math.sin(q) * r * 0.6);
        x.lineTo(cx + Math.cos(q) * r * 0.6, cy + Math.sin(q) * r * 0.6);
      }
      x.stroke();
    },
    // Manchas de grasa, arañazos y oscurecido de los bordes, iguales en cada partida
    gastar = (x, w, h, n = 1) => {
      let s = (w * 31 + h * 17) | 0;
      const az = () => ((s = (s * 16807 + 11) % 2147483647) % 10007) / 10007;
      for (const [x0, y0, x1, y1] of [
        [0, 0, 0, 5],
        [0, h, 0, h - 7],
        [0, 0, 5, 0],
        [w, 0, w - 5, 0],
      ]) {
        const g = x.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, 'rgba(0,0,0,.34)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      }
      for (let i = 0; i < n * 9; i++) {
        const cx = az() * w,
          cy = az() * h,
          r = 5 + az() * 22,
          g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(12,10,8,${0.05 + az() * 0.13})`);
        g.addColorStop(1, 'rgba(12,10,8,0)');
        x.fillStyle = g;
        x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
      x.lineWidth = 0.35;
      for (let i = 0; i < n * 16; i++) {
        const cx = az() * w,
          cy = az() * h,
          a = az() * 6.3,
          q = 2 + az() * 13;
        x.strokeStyle = `rgba(${az() > 0.4 ? '205,208,205' : '10,10,10'},${0.1 + az() * 0.28})`;
        x.beginPath();
        x.moveTo(cx, cy);
        x.quadraticCurveTo(
          cx + Math.cos(a) * q * 0.5 + az() * 2,
          cy + Math.sin(a) * q * 0.5,
          cx + Math.cos(a) * q,
          cy + Math.sin(a) * q,
        );
        x.stroke();
      }
    },
    // Recuadro de un grupo de mandos con su título partido en la línea
    grupoL = (x, t, x0, y0, w, h, mm = 3.6) => {
      x.strokeStyle = TINTA;
      x.lineWidth = 0.55;
      x.globalAlpha = 0.75;
      x.beginPath();
      x.roundRect(x0, y0, w, h, 2.5);
      x.stroke();
      x.globalAlpha = 1;
      if (!t) return;
      x.font = `600 ${mm * 1.38}px ${LETRA}`;
      const a = Math.min(w - 8, x.measureText(t).width) + 3;
      x.save();
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = '#000';
      x.fillRect(x0 + w / 2 - a / 2, y0 - 1, a, 2);
      x.restore();
      rotulo(x, t, x0 + w / 2, y0, mm, TINTA, a);
    };
  const con = (q, tipo, luz = 0) => [...q.slice(0, 5), tipo, luz];
  // Placa atornillada: cara en z = 0. mandos(g, pon) coloca piezas con pon(mm x, mm y, función)
  const placa = (g, w, h, f, q, dibuja, mandos, { r = 0.002, dens = 1500, des = 0.8 } = {}) => {
    const lam = hoja(w - 2 * r, h - 2 * r, dibuja, dens);
    g.en(0, 0, -f / 2, 0, 0, 0, () => g.caja(w, h, f, r, q, { lam, frente: con(q, LAMINA), des, fondo: false }));
    mandos?.((x, y, fn) => g.fino(() => g.en(x / 1000 - w / 2 + r, h / 2 - r - y / 1000, 0, 0, 0, 0, fn)));
  };
  // ---- Mandos ----
  const interruptor = (g, a = 0.42) => {
      g.torno(
        [
          [0.0062, 0],
          [0.0058, 0.003],
          [0.0025, 0.0036],
        ],
        6,
        ACEROM,
      );
      g.en(0, 0, 0.003, a, 0, 0, () =>
        g.torno(
          [
            [0.0016, 0],
            [0.0031, 0.0145],
            [0.0027, 0.0185],
            [0, 0.0193],
          ],
          8,
          ACERO,
        ),
      );
    },
    perilla = (g, r, h, a = 0, q = PLASTICO) =>
      g.en(0, 0, 0, 0, 0, a, () => {
        g.torno(
          [
            [r * 1.28, 0],
            [r * 1.28, h * 0.16],
            [r * 1.05, h * 0.26],
          ],
          20,
          q,
        );
        g.torno(
          [
            [r, h * 0.24],
            [r * 0.94, h * 0.92],
            [r * 0.84, h],
            [0, h],
          ],
          28,
          q,
          { estrias: 0.07 },
        );
        g.en(0, r * 0.52, h * 1.005, 0, 0, 0, () => g.caja(r * 0.16, r * 0.66, 0.0006, 0.0002, BLANCO));
      }),
    pulsador = (g, r, h, q = PLASTICO) =>
      g.torno(
        [
          [r * 1.25, 0],
          [r * 1.25, h * 0.35],
          [r, h * 0.35],
          [r, h * 0.85],
          [r * 0.85, h],
          [0, h * 0.94],
        ],
        14,
        q,
      ),
    tapaRoja = (g, abierta = 0) => {
      g.en(0, 0, 0.001, 0, 0, 0, () => g.caja(0.017, 0.03, 0.002, 0.0006, ACEROM));
      g.en(0, 0.013, 0.003, -abierta, 0, 0, () =>
        g.en(0, -0.0125, 0.0055, 0, 0, 0, () => g.caja(0.0145, 0.026, 0.012, 0.0022, ROJO)),
      );
    };
  // ---- Medidas ----
  const ANCHO = 0.545, // media anchura entre los marcos
    ALTO = -0.165, // altura del marco lateral
    FRENTE = -0.8; // dónde nace el arco
  const seno = a => Math.sin((a * Math.PI) / 2),
    cose = a => Math.cos((a * Math.PI) / 2),
    pot = (v, k) => Math.sign(v) * Math.abs(v) ** k,
    // Contornos de la carlinga, con a de -1 (izquierda) a 1 (derecha): base del parabrisas, arco y sección trasera
    baseP = a => [ANCHO * seno(a), ALTO - 0.07 * cose(a), FRENTE - 0.5 * cose(a)],
    arcoP = a => [ANCHO * pot(seno(a), 0.85), ALTO + 0.6 * Math.max(0, cose(a)) ** 0.9, FRENTE + 0.22 * cose(a)],
    labio = u => [ANCHO * u, -0.156 - 0.02 * u * u, -0.6 + 0.08 * u * u],
    visera = (u, v) => {
      const a = (Math.asin(u) * 2) / Math.PI,
        A = labio(u),
        B = baseP(a),
        x = A[0];
      return [
        x,
        A[1] + (B[1] - A[1]) * v + 0.012 * Math.sin(Math.PI * v) + 0.016 * Math.exp(-((x / 0.17) ** 2)) * (1 - v) ** 2,
        A[2] + (B[2] - A[2]) * v,
      ];
    };
  // ---- Formas blandas ----
  const capsula = (x, y, z, s) => {
      const dx = s[3] - s[0],
        dy = s[4] - s[1],
        dz = s[5] - s[2],
        px = x - s[0],
        py = y - s[1],
        pz = z - s[2],
        t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
      return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (s[6] + (s[7] - s[6]) * t);
    },
    unir = (a, b, k) => {
      const h = Math.max(k - Math.abs(a - b), 0) / k;
      return Math.min(a, b) - h * h * k * 0.25;
    },
    cojin = (x, y, z, cx, cy, cz, a, b, c, r) => {
      const qx = Math.abs(x - cx) - a + r,
        qy = Math.abs(y - cy) - b + r,
        qz = Math.abs(z - cz) - c + r;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
    };
  const GUANTE = pin('#33373b', 0.72, 0, TELA),
    GUANTEC = pin('#8b8f90', 0.8, 0, TELA),
    MANGA = pin('#656e58', 0.9, 0, TELA),
    NARANJA = pin('#d4521c', 0.8, 0, TELA),
    CINTA = pin('#2f3530', 0.85, 0, TELA);
  // Tela sobre un brazo o una pierna: camino(t) da el centro, radio(t) el grosor y pliegue(t) cuánto se arruga en cada punto
  const manguito = (g, camino, radio, pliegue, nu, nv, q, aplasta = 1) => {
    const c = [...Array(nv + 1)].map((_, i) => V(...camino(i / nv))),
      ejes = c.map((p, i) => {
        const t = c[Math.min(nv, i + 1)]
            .clone()
            .sub(c[Math.max(0, i - 1)])
            .normalize(),
          x = V(1, 0, 0).addScaledVector(t, -t.x).normalize();
        return [x, V().crossVectors(t, x)];
      }),
      cresta = v => (1 - Math.abs(Math.sin(v))) ** 1.6;
    g.rejilla(
      nu,
      nv,
      (u, t) => {
        const i = Math.round(t * nv),
          a = u * 2 * Math.PI + Math.PI / 2,
          [x, y] = ejes[i],
          f = pliegue(t),
          r =
            radio(t) +
            f *
              (0.011 * cresta(t * 17 + 0.9 * Math.sin(a + 1) + 0.5 * Math.sin(2 * a + t * 9)) +
                0.006 * cresta(t * 41 + 1.7 * Math.sin(a * 2 + 2)) -
                0.005) +
            0.0018 * Math.sin(a * 3 + t * 13);
        return c[i]
          .clone()
          .addScaledVector(x, Math.cos(a) * r)
          .addScaledVector(y, Math.sin(a) * r * aplasta)
          .toArray();
      },
      q,
    );
  };
  const MUNECA = [0.0345, -0.033, 0.155], // en los ejes de la mano
    CODO = [0.478, -0.352, -0.045],
    HOMBRO = [0.1, -0.29, 0.2],
    LARGO_M = 0.3;
  // Mano enguantada que agarra una empuñadura vertical en el origen. s = 1 derecha, -1 izquierda
  const mano = (g, s) => {
    const dedos = [0, 1, 2, 3].map(i => {
        const y0 = 0.027 - i * 0.0192,
          r0 = [0.0098, 0.0103, 0.0099, 0.0088][i],
          pt = [];
        for (let j = 0; j <= 7; j++) {
          const t = j / 7,
            f = ((i ? 18 : 30) + (i ? 190 : 120) * t) * (Math.PI / 180),
            R_ = (i ? 0.0305 : 0.033) + 0.005 * (1 - t) ** 3 + (i ? 0 : 0.01 * Math.sin(Math.PI * t));
          pt.push([
            Math.cos(f) * R_,
            y0 - 0.005 * t + (i ? 0 : 0.004),
            -Math.sin(f) * R_,
            r0 - 0.0016 * t + (j == 3 || j == 5 ? 0.0007 : 0),
          ]);
        }
        return pt.slice(1).map((b, j) => [...pt[j].slice(0, 3), ...b.slice(0, 3), pt[j][3], b[3]]);
      }),
      muneca = [0.03, -0.014, 0.082],
      dorso = dedos.map((d, i) => [
        0.026 + 0.004 * i * 0.3,
        -0.004 - i * 0.007,
        0.074,
        d[0][0],
        d[0][1],
        d[0][2],
        0.0135,
        0.0122,
      ]),
      palma = [
        [0.02, -0.006, 0.06, 0.03, -0.006, 0.006, 0.018, 0.016],
        [...muneca, 0.035, -0.032, 0.17, 0.0265, 0.031],
      ],
      pulgar = [
        [0.012, 0.004, 0.064, -0.012, 0.027, 0.036, 0.0155, 0.0128],
        [-0.012, 0.027, 0.036, -0.029, 0.038, 0.008, 0.0124, 0.0108],
        [-0.029, 0.038, 0.008, -0.03, 0.041, -0.016, 0.0106, 0.009],
      ];
    const f = (x_, y, z) => {
      const x = x_ * s;
      let d = 9;
      for (const e of dorso) d = unir(d, capsula(x, y, z, e), 0.012);
      for (const e of palma) d = unir(d, capsula(x, y, z, e), 0.02);
      let q = 9;
      for (const e of pulgar) q = unir(q, capsula(x, y, z, e), 0.006);
      d = unir(d, q, 0.011);
      for (const w of dedos) {
        let h = 9;
        for (const e of w) h = Math.min(h, capsula(x, y, z, e));
        d = unir(d, h, 0.0035);
      }
      // Arrugas en la muñeca y los nudillos
      return d + 0.0009 * Math.sin(z * 520 + y * 90) * Math.exp(-(((z - 0.088) / 0.02) ** 2));
    };
    const a = s > 0 ? [-0.052, -0.066, -0.058] : [-0.078, -0.066, -0.058],
      b = s > 0 ? [0.078, 0.07, 0.118] : [0.052, 0.07, 0.118];
    g.modelar(f, a, b, 0.0063, (x, y, z) => {
      const u = x * s;
      return u > 0.027 && z < 0.07 && z > -0.016 ? GUANTEC : GUANTE;
    });
    // Puño del guante; la manga va aparte, porque el codo se queda en su sitio
    const eje = [
      V(...MUNECA)
        .setX(MUNECA[0] * s)
        .setZ(0.115),
      V(...MUNECA).setX(MUNECA[0] * s),
    ];
    eje.push(eje[1].clone().add(V(0, -0.002, 0.014)));
    g.barrido(eje.slice(0, 2), perfilRedondo(0.037, 18), GUANTE, { escala: t => 0.94 + 0.1 * t });
    g.barrido(eje.slice(1), perfilRedondo(0.0405, 18), NARANJA);
  };
  // Empuñadura con gatillo, botones y mando de cruceta
  const empunadura = (g, s) => {
    g.modelar(
      (x, y, z) => {
        let d = capsula(x, y, z, [0, -0.06, 0.006, 0, 0.03, 0, 0.0185, 0.0195]);
        d = unir(d, capsula(x, y, z, [0, 0.045, 0.002, -0.006 * s, 0.07, -0.016, 0.022, 0.0215]), 0.014);
        d = unir(d, cojin(x, y, z, 0, -0.064, 0.004, 0.026, 0.008, 0.026, 0.007), 0.01);
        return unir(d, capsula(x, y, z, [0, 0.03, -0.018, 0, 0.04, -0.03, 0.007, 0.006]), 0.008);
      },
      [-0.04, -0.08, -0.05],
      [0.04, 0.1, 0.04],
      0.0064,
      PLASTICO,
    );
    for (const [x, y, z, a, b, r, h, q] of [
      [-0.01 * s, 0.0895, -0.014, -1.25, 0, 0.0052, 0.006, ROJO],
      [0.008 * s, 0.087, 0.002, -1.0, 0, 0.0062, 0.008, ACEROM],
      [-0.024 * s, 0.072, 0.002, -0.3, -1.1 * s, 0.005, 0.005, PLASTICO],
      [0.006 * s, 0.073, 0.0145, -0.25, 0, 0.0055, 0.006, GOMA],
    ])
      g.en(x, y, z, a, b, 0, () => pulsador(g, r, h, q));
  };
  const fuelle = (g, r0, r1, h, n = 6) => {
    const pf = [];
    for (let i = 0; i <= n * 2; i++) {
      const t = i / (n * 2);
      pf.push([r0 + (r1 - r0) * t + (i % 2 ? 0.0045 : 0), h * t]);
    }
    g.en(0, 0, 0, -Math.PI / 2, 0, 0, () => g.torno(pf, 22, GOMA));
  };
  // ---- Pantallas: dónde va cada una. w y h son la zona que se ve ----
  const SITIOS = {
    izq: { w: 0.25, h: 0.2, p: [-0.301, -0.342, -0.598], r: [-0.42, 0.2, 0] },
    cen: { w: 0.25, h: 0.2, p: [0, -0.342, -0.625], r: [-0.42, 0, 0] },
    der: { w: 0.25, h: 0.2, p: [0.301, -0.342, -0.598], r: [-0.42, -0.2, 0] },
    ped: { w: 0.15, h: 0.12, p: [0, -0.585, -0.475], r: [-0.78, 0, 0] },
    ced: { w: 0.215, h: 0.028, p: [0, -0.1955, -0.6025], r: [-0.28, 0, 0] },
  };
  const TESTIGOS = ['TERRENO', 'MISIL', 'CASCO', 'CALOR', 'NUCLEAR', 'PILOTO AUT.', 'TREN', 'ENEMIGO'];
  const monitor = (g, w, h, tecla) => {
    const b = 0.0175,
      q = con(PLASTICO, LAMINA);
    g.en(0, 0, -0.016, 0, 0, 0, () => g.caja(w + 2 * b, h + 2 * b, 0.032, 0.004, NEGRO));
    for (const s of [1, -1]) {
      g.en(0, s * (h / 2 + b / 2), 0.0035, 0, 0, 0, () => g.caja(w + 2 * b, b, 0.008, 0.0024, NEGRO));
      g.en(s * (w / 2 + b / 2), 0, 0.0035, 0, 0, 0, () => g.caja(b, h + 0.001, 0.008, 0.0024, NEGRO));
      for (let i = -2; i <= 2; i++)
        g.en(i * w * 0.19, s * (h / 2 + b / 2), 0.009, 0, 0, 0, () =>
          g.caja(0.0145, 0.0098, 0.005, 0.0013, PLASTICO, { lam: tecla[0], frente: q, fondo: false }),
        );
      for (let i = 0; i < 4; i++)
        g.en(s * (w / 2 + b / 2), (i - 1.5) * h * 0.215, 0.009, 0, 0, 0, () =>
          g.caja(0.0098, 0.0145, 0.005, 0.0013, PLASTICO, { lam: tecla[1], frente: q, fondo: false }),
        );
      for (const t of [1, -1])
        g.en(s * (w / 2 + b / 2), t * (h / 2 + b / 2), 0.0075, 0, 0, 0, () =>
          g.fino(() => (t > 0 ? perilla(g, 0.0046, 0.008, s) : pulsador(g, 0.0028, 0.0022, ACEROM))),
        );
    }
  };
  // Consola con filas de mandos: cada mando es [tipo, mm x, mm y, rótulo, ángulo]
  const consola = (g, w, h, titulo, cosas, dens = 1050) =>
    placa(
      g,
      w,
      h,
      0.014,
      MANDOS,
      (x, W_, H_) => {
        gastar(x, W_, H_, 1);
        grupoL(x, titulo, 8, 11, W_ - 16, H_ - 20, 6.4);
        for (const [a, b] of [
          [5, 4.6],
          [W_ - 5, 4.6],
          [5, H_ - 4],
          [W_ - 5, H_ - 4],
        ])
          tornillo(x, a, b, 2.3);
        for (const [k, cx, cy, t] of cosas) {
          const r = { i: 6, p: 13, b: 5, t: 15 }[k];
          sombraL(x, cx, cy, r);
          if (k == 'p')
            for (let i = -5; i <= 5; i++) {
              const a = i * 0.46;
              x.strokeStyle = TINTA;
              x.lineWidth = 0.6;
              x.beginPath();
              x.moveTo(cx + Math.sin(a) * 15, cy - Math.cos(a) * 15);
              x.lineTo(cx + Math.sin(a) * 18, cy - Math.cos(a) * 18);
              x.stroke();
            }
          rotulo(x, t, cx, cy - (k == 'p' ? 24 : k == 't' ? 21 : 14), 5, TINTA, 46);
        }
      },
      pon => {
        for (const [k, cx, cy, , a = 0.42] of cosas)
          pon(cx, cy, () =>
            k == 'i'
              ? interruptor(g, a)
              : k == 'p'
                ? perilla(g, 0.0105, 0.015, a)
                : k == 't'
                  ? tapaRoja(g)
                  : pulsador(g, 0.0048, 0.006, a > 1 ? ROJO : PLASTICO),
          );
      },
      { dens },
    );
  // Reparte mandos en filas: cada texto es "tipo:RÓTULO"
  const filas = (W_, y0, paso, listas) =>
    listas.flatMap((l, j) =>
      l.map((c, i) => [
        c[0],
        ((i + 0.5) / l.length) * (W_ - 22) + 11,
        y0 + j * paso,
        c.slice(2),
        (i * 7 + j * 3) % 4 ? 0.42 : -0.42,
      ]),
    );
  const armar = () => {
    dibL.width = dibL.height = LADO;
    xl = dibL.getContext('2d');
    const g = molde(),
      palo = molde(),
      gas = molde(),
      pedal = molde(),
      manga = molde(),
      cuerpo = molde(), // lo que queda pegado al ojo: respaldo, tronco y hombros
      solo = molde(); // solo da sombra: cabeza, hombros y morro
    const P = a => V(...a),
      tramo = (f, a, b, n) => [...Array(n + 1)].map((_, i) => P(f(a + ((b - a) * i) / n)));
    // ---- Visera ----
    g.rejilla(40, 16, (u, v) => visera(u * 2 - 1, v), CUERO);
    const bordeV = tramo(
      u => {
        const q = labio(u);
        return [q[0], q[1] - 0.0075 + 0.016 * Math.exp(-((q[0] / 0.17) ** 2)), q[2]];
      },
      -1,
      1,
      40,
    );
    g.barrido(bordeV, perfilRedondo(0.0088, 12), CUERO);
    // Costura doble de la funda
    for (const v of [0.035, 0.05])
      for (let i = 0; i < 60; i++) {
        const q = u => P(visera((u / 60) * 1.9 - 0.95, v)).add(V(0, 0.0006, 0));
        g.fino(() => g.barrido([q(i), q(i + 0.62)], perfilRedondo(0.0009, 3), HILO, { tapas: false }));
      }
    // ---- Ceja: testigos y pantalla estrecha ----
    g.en(0, -0.1955, -0.6055, -0.28, 0, 0, () => {
      placa(
        g,
        0.66,
        0.045,
        0.02,
        NEGRO,
        (x, w, h) => {
          gastar(x, w, h, 2);
          for (const q of [4, w - 4, w * 0.5 - 117, w * 0.5 + 117]) for (const y of [5, h - 5]) tornillo(x, q, y, 1.9);
        },
        null,
        { dens: 1300 },
      );
      g.en(0, 0, 0.002, 0, 0, 0, () => {
        for (const s of [1, -1]) {
          g.en(0, s * 0.0172, 0, 0, 0, 0, () => g.caja(0.228, 0.005, 0.006, 0.0015, PLASTICO));
          g.en(s * 0.111, 0, 0, 0, 0, 0, () => g.caja(0.005, 0.034, 0.006, 0.0015, PLASTICO));
        }
      });
      TESTIGOS.forEach((t, i) => {
        const s = i < 4 ? -1 : 1,
          lam = hoja(
            0.0435,
            0.0165,
            (x, w, h) => rotulo(x, t, w / 2, h / 2 + 0.3, t.length > 8 ? 5.6 : 6.6, '#fff', w - 4),
            1500,
          );
        g.en(s * (0.14 + (i % 4) * 0.0475), 0, 0.002, 0, 0, 0, () => {
          g.caja(0.0462, 0.0205, 0.005, 0.0012, PLASTICO);
          g.en(0, 0, 0.0028, 0, 0, 0, () =>
            g.caja(0.0435, 0.0165, 0.003, 0.0008, pin('#26282a', 0.3, 0, LISO), {
              lam,
              frente: pin('#1b1d1f', 0.28, 0, TESTIGO, i + 1),
            }),
          );
        });
      });
    });
    // ---- Tablero y monitores ----
    g.en(0, -0.345, -0.668, -0.42, 0, 0, () =>
      placa(
        g,
        1.02,
        0.3,
        0.012,
        GRIS,
        (x, w, h) => {
          gastar(x, w, h, 4);
          for (const q of [6, w * 0.335, w * 0.665, w - 6]) for (const y of [6, h / 2, h - 6]) tornillo(x, q, y, 2.8);
        },
        null,
        { dens: 640 },
      ),
    );
    const marca = (w, h, r) =>
      hoja(w, h, (x, a, b) => {
        x.fillStyle = TINTA;
        r ? x.fillRect(a / 2 - 0.5, b / 2 - 3, 1, 6) : x.fillRect(a / 2 - 3, b / 2 - 0.5, 6, 1);
      });
    const teclas = [marca(0.0119, 0.0072, 1), marca(0.0072, 0.0119, 0)];
    for (const k of ['izq', 'cen', 'der', 'ped']) {
      const s = SITIOS[k];
      g.en(...s.p, ...s.r, () => monitor(g, s.w, s.h, teclas));
    }
    // ---- Placas junto a los monitores ----
    g.en(-0.492, -0.318, -0.575, -0.3, 0.62, 0.1, () =>
      placa(
        g,
        0.084,
        0.2,
        0.014,
        GRIS,
        (x, w, h) => {
          gastar(x, w, h, 1);
          for (const a of [5, w - 5]) for (const b of [5, h - 5]) tornillo(x, a, b, 2.5);
          rotulo(x, 'TREN', w / 2, 15, 6.4);
          rotulo(x, 'ARRIBA', w / 2 + 20, 34, 3.8, TINTA, 26);
          rotulo(x, 'ABAJO', w / 2 + 20, 84, 3.8, TINTA, 26);
          x.fillStyle = '#050505';
          x.beginPath();
          x.roundRect(w / 2 - 15, 28, 12, 62, 4);
          x.fill();
          grupoL(x, 'LUCES', 8, 110, w - 16, 34);
          rotulo(x, 'POSICIÓN', 24, 120, 3.6, TINTA, 26);
          rotulo(x, 'ATERRIZAJE', 56, 120, 3.6, TINTA, 26);
          grupoL(x, 'MOTOR', 8, 153, w - 16, 34);
          rotulo(x, 'IZQ.', 24, 163, 3.6);
          rotulo(x, 'DER.', 56, 163, 3.6);
          for (const [a, b] of [
            [24, 133],
            [56, 133],
            [24, 176],
            [56, 176],
          ])
            sombraL(x, a, b, 6);
        },
        pon => {
          pon(33, 76, () => {
            g.en(0, 0, 0.012, 0, 0, 0, () => g.caja(0.007, 0.007, 0.034, 0.002, ACERO));
            g.en(0, 0, 0.034, 0, Math.PI / 2, 0, () =>
              g.torno(
                [
                  [0, -0.008],
                  [0.012, -0.008],
                  [0.0145, -0.005],
                  [0.0145, 0.005],
                  [0.012, 0.008],
                  [0, 0.008],
                ],
                22,
                BLANCO,
              ),
            );
          });
          for (const [a, b, c] of [
            [24, 133, 0.42],
            [56, 133, -0.42],
            [24, 176, 0.42],
            [56, 176, 0.42],
          ])
            pon(a, b, () => interruptor(g, c));
        },
        { dens: 1300 },
      ),
    );
    // Dos relojes de aguja de reserva
    g.en(0.492, -0.318, -0.575, -0.3, -0.62, -0.1, () =>
      placa(
        g,
        0.084,
        0.2,
        0.014,
        GRIS,
        (x, w, h) => {
          gastar(x, w, h, 1);
          for (const a of [5, w - 5]) for (const b of [5, h - 5]) tornillo(x, a, b, 2.5);
          for (const [cy, t, u, n] of [
            [48, 'PRESIÓN', 'kPa', 12],
            [128, 'BATERÍA', 'V', 30],
          ]) {
            sombraL(x, w / 2, cy, 33, 0.6);
            x.fillStyle = '#070809';
            x.beginPath();
            x.arc(w / 2, cy, 30, 0, 7);
            x.fill();
            for (let i = 0; i <= 20; i++) {
              const a = -2.3 + (i / 20) * 4.6;
              x.strokeStyle = i > 16 ? '#e0442c' : '#e4e6df';
              x.lineWidth = i % 5 ? 0.6 : 1.3;
              x.beginPath();
              x.moveTo(w / 2 + Math.sin(a) * 27, cy - Math.cos(a) * 27);
              x.lineTo(w / 2 + Math.sin(a) * (i % 5 ? 23.5 : 21), cy - Math.cos(a) * (i % 5 ? 23.5 : 21));
              x.stroke();
              if (i % 5 == 0)
                rotulo(x, '' + Math.round((i / 20) * n * 10), w / 2 + Math.sin(a) * 15.5, cy - Math.cos(a) * 15.5, 4);
            }
            rotulo(x, t, w / 2, cy + 13, 3.6);
            rotulo(x, u, w / 2, cy + 20, 3);
          }
        },
        pon => {
          for (const [cy, a] of [
            [48, 0.5],
            [128, -0.7],
          ])
            pon(40, cy, () => {
              g.torno(
                [
                  [0.0335, 0],
                  [0.0335, 0.006],
                  [0.0315, 0.0075],
                  [0.0295, 0.0055],
                  [0.0295, 0.0005],
                ],
                36,
                NEGRO,
                { des: 0.9 },
              );
              g.en(0, 0, 0.003, 0, 0, a, () => {
                g.en(0, 0.009, 0, 0, 0, 0, () => g.caja(0.0016, 0.03, 0.0006, 0.0002, BLANCO));
                g.torno(
                  [
                    [0.0035, 0],
                    [0.003, 0.0015],
                    [0, 0.0015],
                  ],
                  12,
                  NEGRO,
                );
              });
            });
        },
        { dens: 1300 },
      ),
    );
    // ---- Faldón y pedestal ----
    g.en(0, -0.489, -0.548, -0.66, 0, 0, () => {
      const W_ = 616;
      consola(
        g,
        0.62,
        0.07,
        '',
        filas(W_, 36, 0, [
          ['p:BRILLO', 'i:AVIÓNICA', 'i:RADAR', 'i:ESCUDO', 'p:VISOR', 'i:LUCES', 'i:OXÍGENO', 'i:BALIZA', 'p:RADIO'],
        ]),
        1100,
      );
    });
    g.en(0, -0.75, -0.55, 0, 0, 0, () => g.caja(0.2, 0.46, 0.26, 0.02, CONSOLA));
    for (const s of [1, -1]) g.en(s * 0.088, -0.68, -0.409, -0.78, 0, 0, () => pulsador(g, 0.006, 0.006));
    // ---- Consolas laterales ----
    for (const s of [1, -1]) {
      g.en(s * 0.45, -0.665, 0.005, 0, 0, 0, () => g.caja(0.225, 0.5, 0.87, 0.012, CONSOLA));
      const t =
        s < 0
          ? [
              [
                'OXÍGENO',
                [
                  ['p:FLUJO', 'i:100 %', 'i:MEZCLA'],
                  ['b:PRUEBA', 'i:RESERVA', 'b:PURGA'],
                  ['i:CABINA', 'i:TRAJE', 'p:PRESIÓN'],
                ],
              ],
              [
                'COMBUSTIBLE',
                [
                  ['i:BOMBA 1', 'i:BOMBA 2', 'i:CRUCE'],
                  ['t:VACIADO', 'p:REPARTO', 't:CORTE'],
                  ['i:ALA IZQ.', 'i:ALA DER.', 'i:CENTRAL'],
                ],
              ],
              [
                'ESTABILIDAD',
                [
                  ['i:CABECEO', 'i:ALABEO', 'i:GUIÑADA'],
                  ['p:COMPENSAR', 'b:REARME', 'p:LÍMITE G'],
                  ['i:AMORTIG.', 'b:PRUEBA', 'i:AUTOM.'],
                ],
              ],
            ]
          : [
              [
                'COMUNICACIÓN',
                [
                  ['p:CANAL', 'i:RADIO', 'p:VOLUMEN'],
                  ['b:CIFRADO', 'i:BALIZA', 'b:LLAMAR'],
                  ['i:ESCUADRÓN', 'i:BASE', 'i:AVISOS'],
                ],
              ],
              [
                'CLIMA',
                [
                  ['p:TEMPERATURA', 'i:AIRE', 'i:DESEMPAÑAR'],
                  ['i:PRESIÓN', 'b:PURGA', 'i:ASIENTO'],
                  ['i:SONDA', 'i:CRISTAL', 'p:CAUDAL'],
                ],
              ],
              [
                'LUCES',
                [
                  ['p:TABLERO', 'p:CONSOLA', 'p:VISOR'],
                  ['i:FOCOS', 'b:PRUEBA', 'i:NOCHE'],
                  ['i:POSICIÓN', 'i:DESTELLO', 'i:MORRO'],
                ],
              ],
            ];
      t.forEach(([n, l], i) =>
        g.en(s * 0.45, -0.408, -0.29 + i * 0.252, -Math.PI / 2, 0, 0, () => consola(g, 0.205, 0.246, n, filas(201, 53, 70, l))),
      );
      // Base de los mandos, algo más alta
      g.en(s * 0.472, -0.43, -0.515, 0, 0, 0, () => g.caja(0.13, 0.075, 0.2, 0.012, CONSOLA));
      g.en(s * 0.472, -0.3915, -0.515, -Math.PI / 2, 0, 0, () =>
        placa(g, 0.122, 0.19, 0.003, NEGRO, (x, w, h) => {
          gastar(x, w, h, 1);
          for (const a of [5, w - 5]) for (const b of [5, h - 5]) tornillo(x, a, b, 2.3);
          if (s < 0) {
            x.fillStyle = '#030303';
            x.beginPath();
            x.roundRect(w / 2 - 5, 24, 10, h - 48, 5);
            x.fill();
            rotulo(x, 'MÁX.', 24, 30, 5);
            rotulo(x, 'POTENCIA', 24, h / 2, 4.2, TINTA, 36);
            rotulo(x, 'PARADA', 24, h - 30, 4.2, TINTA, 34);
            for (let i = 0; i <= 10; i++) {
              x.fillStyle = TINTA;
              x.fillRect(w / 2 + 10, 30 + i * (h - 60) * 0.1, i % 5 ? 5 : 9, 0.9);
            }
          }
        }),
      );
      if (s > 0) g.en(0.472, -0.39, -0.505, 0, 0, 0, () => fuelle(g, 0.042, 0.016, 0.055));
    }
    // ---- Casco interior: paredes, suelo y mamparos ----
    for (const s of [1, -1]) {
      const pared = (z, t) => [s * (0.566 - 0.02 * t), ALTO + 0.01 - (z < -0.8 ? 0.1 : 0) - 0.84 * t, z];
      g.rejilla(8, 4, (u, v) => pared(-1.32 + 2.17 * u, v), GRISC, { lado: -s });
      // Costillas y larguero
      for (const z of [-0.765, -0.47, -0.17, 0.13, 0.43])
        g.barrido(
          [0, 0.12, 0.3, 0.6, 1].map(t => P(pared(z, t))),
          perfilCaja(0.014, 0.03, 0.003),
          GRISC,
          { ref: V(s, 0, 0), des: 0.7 },
        );
      g.barrido(
        [-0.8, -0.5, 0, 0.75].map(z => P(pared(z, 0.075))),
        perfilCaja(0.012, 0.022, 0.003),
        GRISC,
        { ref: V(s, 0, 0), des: 0.7 },
      );
    }
    const lado = (s, fn) => g.en(s * 0.5545, -0.29, -0.617, 0, -s * (Math.PI / 2 - 0.02), 0, fn);
    lado(-1, () =>
      placa(
        g,
        0.262,
        0.15,
        0.016,
        GRIS,
        (x, w, h) => {
          gastar(x, w, h, 2);
          for (const a of [5, w / 2, w - 5]) for (const b of [5, h - 5]) tornillo(x, a, b, 2.4);
          grupoL(x, 'ARRANQUE', 9, 12, 112, 56);
          grupoL(x, 'ELÉCTRICO', 130, 12, w - 139, 56);
          grupoL(x, 'EMERGENCIA', 9, 80, w - 18, 58);
          ['GENERADOR 1', 'GENERADOR 2', 'TURBINA'].forEach((t, i) => rotulo(x, t, 30 + i * 36, 26, 4, TINTA, 33));
          ['BATERÍA', 'RED', 'RESERVA'].forEach((t, i) => rotulo(x, t, 150 + i * 36, 26, 4, TINTA, 33));
          ['SOLTAR CARGA', 'EXTINTOR', 'EYECCIÓN'].forEach((t, i) => rotulo(x, t, 46 + i * 62, 93, 4.4, '#f0c23a', 54));
          rotulo(x, 'APAGADO', w / 2, 62, 3);
          for (const a of [30, 66, 102, 150, 186, 222]) sombraL(x, a, 46, 7);
          for (let i = 0; i < 3; i++) sombraL(x, 46 + i * 62, 116, 17);
        },
        pon => {
          [30, 66, 102, 150, 186, 222].forEach((a, i) => pon(a, 46, () => interruptor(g, i == 2 ? -0.42 : 0.42)));
          for (let i = 0; i < 3; i++) pon(46 + i * 62, 116, () => tapaRoja(g));
        },
        { dens: 1250 },
      ),
    );
    lado(1, () =>
      placa(
        g,
        0.262,
        0.15,
        0.016,
        GRIS,
        (x, w, h) => {
          gastar(x, w, h, 2);
          for (const a of [5, w / 2, w - 5]) for (const b of [5, h - 5]) tornillo(x, a, b, 2.4);
          grupoL(x, 'FUSIBLES', 9, 12, w - 18, h - 24);
          const n =
            'VISOR RADAR MOTOR TREN RADIO MAPA LUCES ESCUDO LÁSER MISIL BOMBA AIRE TIMÓN FRENO PILOTO SONDA CALEF. FOCOS'.split(
              ' ',
            );
          n.forEach((t, i) => {
            const a = 30 + (i % 6) * 39.5,
              b = 40 + ((i / 6) | 0) * 38;
            sombraL(x, a, b, 6);
            rotulo(x, t, a, b - 14, 3.9, TINTA, 34);
          });
        },
        pon => {
          for (let i = 0; i < 18; i++)
            pon(30 + (i % 6) * 39.5, 40 + ((i / 6) | 0) * 38, () =>
              g.torno(
                [
                  [0.0062, 0],
                  [0.0062, 0.002],
                  [0.0042, 0.0025],
                  [0.0042, i == 9 ? 0.011 : 0.0075],
                  [0.0034, i == 9 ? 0.012 : 0.0085],
                  [0, i == 9 ? 0.012 : 0.0085],
                ],
                12,
                i % 5 == 2 ? BLANCO : PLASTICO,
              ),
            );
        },
        { dens: 1250 },
      ),
    );
    g.rejilla(2, 2, (u, v) => [(u - 0.5) * 1.1, -1.0, -1.32 + 2.2 * v], NEGROM, { lado: -1 });
    g.rejilla(2, 2, (u, v) => [(u - 0.5) * 1.12, -1.0 + 0.75 * v, -1.3], NEGROM);
    g.rejilla(2, 2, (u, v) => [(u - 0.5) * 1.14, -1.0 + 1.0 * v, 0.84], GRISC, { lado: -1 });
    // ---- Marcos de la carlinga ----
    const arcoT = tramo(arcoP, -1, 1, 48);
    g.barrido(arcoT, perfilCaja(0.056, 0.034, 0.005), pin('#555c60', 0.5), { ref: V(0, 0.15, 1), tapas: false });
    // Junta de goma y cordón interior
    for (const [dz, r] of [
      [0.03, 0.005],
      [-0.03, 0.006],
    ])
      g.barrido(
        arcoT.map(q => q.clone().add(V(-q.x * 0.018, -0.006, dz))),
        perfilRedondo(r, 6),
        GOMA,
        { tapas: false },
      );
    const carril = [
      V(-ANCHO, ALTO, 0.84),
      ...[0.5, 0.2, -0.1, -0.4, -0.65].map(z => V(-ANCHO, ALTO, z)),
      ...tramo(baseP, -1, 1, 44),
      ...[-0.65, -0.4, -0.1, 0.2, 0.5].map(z => V(ANCHO, ALTO, z)),
      V(ANCHO, ALTO, 0.84),
    ];
    g.barrido(carril, perfilCaja(0.036, 0.05, 0.005), pin('#5d6569', 0.5), { tapas: false });
    g.barrido(
      carril.map(q => q.clone().add(V(-Math.sign(q.x) * 0.018, 0.021, 0))),
      perfilRedondo(0.0055, 8),
      GOMA,
      { tapas: false },
    );
    const remache = (q = ACEROM) =>
      g.fino(() =>
        g.torno(
          [
            [0.0042, 0],
            [0.0032, 0.0018],
            [0, 0.0022],
          ],
          7,
          q,
        ),
      );
    // Tornillos del arco, en la cara que mira al piloto, y del carril
    for (let i = 2; i < 47; i += 3) {
      const q = arcoT[i];
      g.en(q.x, q.y + 0.0045, q.z + 0.0285, -0.15, 0, 0, () => remache());
    }
    for (const s of [1, -1]) {
      for (let z = -0.72; z < 0.7; z += 0.085)
        g.en(s * (ANCHO - 0.0255), ALTO - 0.002, z, 0, (-s * Math.PI) / 2, 0, () => remache());
      // Asideros del arco y cierres de la carlinga
      const A = P(arcoP(s * 0.72)),
        B = P(arcoP(s * 0.5)),
        fuera = V(-s * 0.5, -0.25, 1)
          .normalize()
          .multiplyScalar(0.05);
      g.barrido(
        curva3(
          [
            A,
            A.clone().addScaledVector(fuera, 0.8),
            A.clone().lerp(B, 0.25).add(fuera),
            A.clone().lerp(B, 0.75).add(fuera),
            B.clone().addScaledVector(fuera, 0.8),
            B,
          ].map(q => q.toArray()),
          26,
        ),
        perfilRedondo(0.0075, 8),
        PLASTICO,
      );
      for (const q of [A, B])
        g.en(q.x - s * 0.006, q.y - 0.004, q.z + 0.027, 0, 0, 0, () => g.caja(0.026, 0.026, 0.008, 0.003, ACEROM));
      g.en(s * (ANCHO - 0.03), ALTO + 0.004, -0.6, 0, 0, 0, () => g.caja(0.018, 0.03, 0.07, 0.005, NEGRO));
      g.en(s * (ANCHO - 0.04), ALTO + 0.01, -0.585, 0, 0, s * 0.3, () => g.caja(0.01, 0.014, 0.085, 0.004, AMARILLO));
      // Mazo de cables y tubos junto a la pared
      for (const [dy, dx, r, q] of [
        [0, 0, 0.007, GOMA],
        [-0.016, 0.004, 0.005, ACEROM],
        [-0.028, 0.002, 0.006, NEGRO],
      ])
        g.barrido(
          curva3(
            [
              [s * (0.54 - dx), -0.205 + dy * 0.5, -0.98],
              [s * (0.546 - dx), -0.208 + dy * 0.6, -0.8],
              [s * (0.546 - dx), -0.2 + dy, -0.5],
              [s * (0.546 - dx), -0.205 + dy, 0],
              [s * (0.546 - dx), -0.205 + dy, 0.7],
            ],
            14,
          ),
          perfilRedondo(r, 7),
          q,
        );
    }
    // ---- Visor: proyector, soportes y canto del cristal ----
    g.en(0, -0.158, -0.9, 0.05, 0, 0, () => g.caja(0.19, 0.05, 0.3, 0.008, NEGRO));
    g.en(0, -0.1305, -0.885, 0.05, 0, 0, () => g.caja(0.13, 0.004, 0.2, 0.0015, pin('#05070a', 0.06, 0, LISO)));
    for (const s of [1, -1]) {
      g.barrido(
        curva3(
          [
            [s * 0.1, -0.165, -0.8],
            [s * 0.15, -0.155, -0.745],
            [s * 0.1565, -0.13, -0.703],
            [s * 0.1565, -0.03, -0.655],
          ],
          16,
        ),
        perfilCaja(0.012, 0.02, 0.003),
        NEGRO,
        { ref: V(s, 0, 0) },
      );
      for (const y of [-0.115, -0.06])
        g.en(s * 0.1628, y, -0.6955 + (y + 0.115) * 0.47, 0, (s * Math.PI) / 2, 0, () => remache(ACERO));
    }
    // ---- Asiento ----
    const asiento = pin('#2a2d2b', 0.85, 0, TELA),
      acolchado = (u, v) => 0.004 * Math.abs(Math.sin(u * 42)) ** 0.5 + 0.002 * Math.sin(v * 31);
    g.modelar(
      (x, y, z) => cojin(x, y, z, 0, -0.77, 0.06, 0.22, 0.07, 0.27, 0.045) + 0.006 - acolchado(x, z),
      [-0.25, -0.86, -0.24],
      [0.25, -0.67, 0.36],
      0.03,
      asiento,
    );
    cuerpo.modelar(
      (x, y, z) => cojin(x, y, z + (y + 0.4) * 0.2, 0, -0.33, 0.33, 0.21, 0.42, 0.06, 0.04) + 0.006 - acolchado(x, y),
      [-0.24, -0.78, 0.12],
      [0.24, 0.12, 0.5],
      0.034,
      asiento,
    );
    cuerpo.en(0, 0.05, 0.29, 0, 0, 0, () => cuerpo.caja(0.27, 0.2, 0.09, 0.03, CUERO));
    for (const s of [1, -1]) cuerpo.en(s * 0.235, -0.36, 0.38, -0.2, 0, 0, () => cuerpo.caja(0.03, 1.0, 0.1, 0.008, ACEROM));
    // Tirador de eyección, a rayas
    const tirador = curva3(
      [
        [-0.035, -0.68, -0.22],
        [-0.04, -0.6, -0.235],
        [-0.02, -0.565, -0.24],
        [0.02, -0.565, -0.24],
        [0.04, -0.6, -0.235],
        [0.035, -0.68, -0.22],
      ],
      24,
    );
    for (let i = 0; i < 24; i += 2) g.barrido(tirador.slice(i, i + 3), perfilRedondo(0.008, 10), (i / 2) % 2 ? NEGRO : AMARILLO);
    // ---- Cuerpo del piloto ----
    for (const s of [1, -1]) {
      // Pierna: del asiento a la rodilla y de ahí al pedal
      const ca = new T.CatmullRomCurve3(
          [
            [0.1, -0.66, 0.22],
            [0.125, -0.625, 0.02],
            [0.155, -0.585, -0.2],
            [0.168, -0.565, -0.335],
            [0.166, -0.64, -0.43],
            [0.158, -0.77, -0.55],
            [0.152, -0.9, -0.69],
          ].map(([x, y, z]) => V(x * s, y, z)),
          false,
          'centripetal',
        ),
        rodilla = t => Math.exp(-(((t - 0.58) / 0.13) ** 2));
      manguito(
        g,
        t => ca.getPointAt(t).toArray(),
        t => 0.088 - 0.03 * t - 0.012 * Math.max(0, t - 0.6) + 0.004 * rodilla(t),
        t => 0.35 + 0.9 * rodilla(t) + 0.5 * Math.exp(-((t / 0.14) ** 2)) + 0.5 * Math.exp(-(((t - 0.95) / 0.1) ** 2)),
        18,
        42,
        MANGA,
        0.92,
      );
      g.barrido(
        [V(s * 0.152, -0.89, -0.675), V(s * 0.151, -0.94, -0.745), V(s * 0.15, -0.955, -0.9)],
        perfilCaja(0.085, 0.095, 0.03),
        NEGROM,
        { ref: V(0, 1, 0) },
      );
      // Bolsillo del muslo con su cremallera
      g.en(s * 0.196, -0.555, -0.13, -Math.PI / 2 - 0.16, s * 0.62, 0, () => {
        g.caja(0.075, 0.13, 0.02, 0.008, MANGA, { fondo: false });
        g.en(-s * 0.02, 0, 0.0105, 0, 0, 0.1 * s, () => g.caja(0.0045, 0.11, 0.002, 0.0008, ACEROM, { fondo: false }));
      });
      // Brazo, del hombro al codo
      const br = curva3(
        [HOMBRO, [0.235, -0.245, 0.215], [0.36, -0.3, 0.11], [0.455, -0.345, 0.0], CODO].map(([x, y, z]) => [x * s, y, z]),
        22,
      );
      manguito(
        cuerpo,
        t => br[Math.round(t * 22)].toArray(),
        t => 0.064 - 0.01 * t,
        t => 0.45 + 0.4 * t ** 3,
        16,
        22,
        MANGA,
      );
      // Arnés
      cuerpo.barrido(
        curva3(
          [
            [s * 0.1, -0.16, 0.2],
            [s * 0.095, -0.3, 0.085],
            [s * 0.07, -0.5, 0.045],
            [s * 0.03, -0.64, 0.03],
          ],
          12,
        ),
        perfilCaja(0.006, 0.045, 0.002),
        CINTA,
        { ref: V(0, 0.1, -1) },
      );
      cuerpo.en(s * 0.092, -0.33, 0.066, -0.25, 0, 0.1 * s, () => {
        cuerpo.caja(0.056, 0.034, 0.012, 0.004, ACEROM, { fondo: false });
        cuerpo.en(0, 0, 0.007, 0, 0, 0, () => cuerpo.caja(0.03, 0.014, 0.004, 0.0015, NEGRO, { fondo: false }));
      });
    }
    cuerpo.modelar(
      (x, y, z) =>
        cojin(x, y, z - (y + 0.5) * 0.12, 0, -0.46, 0.17, 0.17, 0.24, 0.1, 0.08) +
        0.003 * Math.sin(y * 55 + Math.sin(x * 20) * 2),
      [-0.2, -0.74, 0.02],
      [0.2, -0.19, 0.32],
      0.03,
      MANGA,
    );
    // Tablilla con la lista de vuelo, atada al muslo derecho
    g.en(0.146, -0.493, -0.2, -Math.PI / 2 + 0.12, 0.1, -0.06, () => {
      placa(g, 0.118, 0.17, 0.006, NEGRO, () => {}, null, { dens: 20 });
      g.en(0, -0.006, 0.0022, 0, 0, 0, () =>
        placa(
          g,
          0.104,
          0.145,
          0.002,
          PAPEL,
          (x, w) => {
            rotulo(x, 'LISTA DE VUELO', w / 2, 10, 6.4, '#16181a', w - 8);
            x.fillStyle = '#16181a';
            x.fillRect(6, 16, w - 12, 0.8);
            [
              'OXÍGENO ABIERTO',
              'CARLINGA CERRADA',
              'PRESIÓN DE CABINA',
              'GENERADORES 1 Y 2',
              'DESTINO EN EL MAPA',
              'ARMAS EN SEGURO',
              'NUCLEAR DESARMADA',
              'TREN ARRIBA',
              'BALIZA A LA VISTA',
            ].forEach((t, i) => {
              x.strokeStyle = '#16181a';
              x.lineWidth = 0.7;
              x.strokeRect(8, 23 + i * 12.4, 6, 6);
              if (i < 7) {
                x.strokeStyle = '#1b3f9c';
                x.lineWidth = 1.3;
                x.beginPath();
                x.moveTo(8.5, 25.5 + i * 12.4);
                x.lineTo(11, 29 + i * 12.4);
                x.lineTo(16, 21 + i * 12.4);
                x.stroke();
              }
              x.font = `600 7px ${LETRA}`;
              x.textAlign = 'left';
              x.fillStyle = '#16181a';
              x.fillText(t, 19, 26.4 + i * 12.4, w - 24);
            });
          },
          null,
          { r: 0.0008, dens: 1700, des: 0.1 },
        ),
      );
      g.en(0, 0.077, 0.006, 0, 0, 0, () => g.caja(0.05, 0.014, 0.008, 0.002, ACEROM));
    });
    g.barrido(
      [...Array(15)].map((_, i) => {
        const a = (i / 14) * 2 * Math.PI;
        return V(0.15 + Math.cos(a) * 0.086, -0.579 + Math.sin(a) * 0.082, -0.2);
      }),
      perfilCaja(0.004, 0.03, 0.001),
      CINTA,
      { ref: (i, c) => V(c.x - 0.15, c.y + 0.579, 0), tapas: false },
    );
    // ---- Piezas que se mueven ----
    fuelle(palo, 0.016, 0.0125, 0.06, 5);
    palo.en(0, 0.118, 0, -0.16, 0, 0.1, () => {
      empunadura(palo, 1);
      palo.en(0, 0, 0, 0, 0.1, 0, () => mano(palo, 1));
    });
    gas.en(0, 0.03, 0, 0, 0, 0, () => gas.caja(0.008, 0.09, 0.022, 0.002, ACEROM));
    gas.en(0, 0.118, 0, -0.16, 0, -0.1, () => {
      empunadura(gas, -1);
      gas.en(0, 0, 0, 0, -0.1, 0, () => mano(gas, -1));
    });
    manguito(
      manga,
      t => [0, 0.006 * Math.sin(Math.PI * t), LARGO_M * t],
      t => 0.041 + 0.015 * ss(0, 0.9, t),
      t => 0.45 * ss(0, 0.12, t) + 0.35 * t ** 4,
      18,
      34,
      MANGA,
    );
    pedal.en(0, 0, 0, 0.5, 0, 0, () => {
      pedal.caja(0.11, 0.15, 0.014, 0.004, ACEROM);
      for (let i = -2; i <= 2; i++) pedal.en(0, i * 0.027, 0.009, 0, 0, 0, () => pedal.caja(0.1, 0.008, 0.006, 0.002, GOMA));
    });
    pedal.en(0, 0.11, -0.08, 0.3, 0, 0, () => pedal.caja(0.02, 0.24, 0.02, 0.004, ACEROM));
    // ---- Solo para la sombra ----
    solo.en(0, 0.02, 0.09, 0, 0, 0, () => solo.caja(0.22, 0.27, 0.25, 0.09, GOMA));
    solo.en(0, -0.2, 0.16, 0, 0, 0, () => solo.caja(0.46, 0.16, 0.2, 0.05, GOMA));
    solo.en(0, -0.62, -1.02, 0, 0, 0, () => solo.caja(1.14, 0.75, 0.6, 0.02, GOMA));
    return { g, palo, gas, pedal, manga, cuerpo, solo };
  };
  // ---- Cielo que llega a cada rincón: 26 direcciones barridas por una rejilla ----
  // Guarda la parte de cielo visible y hacia dónde queda; sirve también para las piezas que se mueven
  const CAJA = [-0.62, -1.06, -1.42],
    CEL = 0.0325,
    NC = [39, 50, 72];
  const penumbra = mallas => {
    const [nx, ny, nz] = NC,
      total = nx * ny * nz,
      op = new Float32Array(total);
    for (const { p, ix, dx = 0, dy = 0, dz = 0 } of mallas)
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3],
          u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]],
          v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]],
          area = 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]),
          n = Math.ceil(area / (CEL * CEL * 0.25));
        for (let q = 0; q < n; q++) {
          let s = (0.5 + q * 0.7548777) % 1,
            t = (0.5 + q * 0.5698403) % 1;
          if (s + t > 1) {
            s = 1 - s;
            t = 1 - t;
          }
          const X = ((p[a] + dx + u[0] * s + v[0] * t - CAJA[0]) / CEL) | 0,
            Y = ((p[a + 1] + dy + u[1] * s + v[1] * t - CAJA[1]) / CEL) | 0,
            Z = ((p[a + 2] + dz + u[2] * s + v[2] * t - CAJA[2]) / CEL) | 0;
          if (X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz) op[(Z * ny + Y) * nx + X] += area / n / (CEL * CEL);
        }
      }
    const m = new Float32Array(total * 4),
      vi = new Float32Array(total),
      sobre = Math.ceil((ALTO - CAJA[1]) / CEL);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const q = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
          if (!q) continue;
          const w = [0, 1 / 21, 4 / 105, 9 / 280][q],
            l = Math.sqrt(q);
          for (let a = 0; a < nz; a++)
            for (let b = 0; b < ny; b++)
              for (let c = 0; c < nx; c++) {
                const z = dz > 0 ? nz - 1 - a : a,
                  y = dy > 0 ? ny - 1 - b : b,
                  x = dx > 0 ? nx - 1 - c : c,
                  i = (z * ny + y) * nx + x,
                  X = x + dx,
                  Y = y + dy,
                  Z = z + dz;
                let v;
                if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) v = y > sobre ? 1 : 0;
                else {
                  const j = (Z * ny + Y) * nx + X;
                  v = Math.max(0, 1 - op[j]) * vi[j];
                }
                vi[i] = v;
                m[i * 4] += v * w;
                m[i * 4 + 1] += (v * w * dx) / l;
                m[i * 4 + 2] += (v * w * dy) / l;
                m[i * 4 + 3] += (v * w * dz) / l;
              }
        }
    const d = new Uint8Array(total * 4);
    for (let i = 0; i < total * 4; i++) d[i] = Math.max(0, Math.min(255, Math.round((m[i] + (i % 4 ? 0.5 : 0)) * 255)));
    const t = new T.Data3DTexture(d, nx, ny, nz);
    t.minFilter = t.magFilter = T.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    return t;
  };
  // ---- Grano: rugosidad fina, arañazos, manchas y trama de tela, que se repiten sin juntas ----
  const LG = 512,
    ruidoG = (n, s) => {
      // Ruido suave de n celdas por lado
      const a = new Float32Array(n * n);
      for (let i = 0; i < a.length; i++) a[i] = ((s = (s * 16807 + 7) % 2147483647) % 65536) / 65536;
      const o = new Float32Array(LG * LG),
        k = n / LG,
        sv = t => t * t * (3 - 2 * t);
      for (let y = 0; y < LG; y++) {
        const fy = y * k,
          y0 = fy | 0,
          ty = sv(fy - y0),
          r0 = y0 * n,
          r1 = ((y0 + 1) % n) * n;
        for (let x = 0; x < LG; x++) {
          const fx = x * k,
            x0 = fx | 0,
            tx = sv(fx - x0),
            x1 = (x0 + 1) % n,
            p = a[r0 + x0] + (a[r0 + x1] - a[r0 + x0]) * tx,
            q = a[r1 + x0] + (a[r1 + x1] - a[r1 + x0]) * tx;
          o[y * LG + x] = p + (q - p) * ty;
        }
      }
      return o;
    },
    // Rayas al azar sobre un lienzo, con la dirección en rojo y verde si orienta
    rayar = (cuantas, orienta) => {
      const c = document.createElement('canvas');
      c.width = c.height = LG;
      const x = c.getContext('2d', { willReadFrequently: true });
      let s = 91;
      const az = () => (s = (s * 16807 + 7) % 2147483647) / 2147483647;
      x.lineCap = 'round';
      for (let i = 0; i < cuantas; i++) {
        const a = az() * 2 * Math.PI,
          l = 8 + az() ** 3 * 190,
          X = az() * LG,
          Y = az() * LG,
          f = 0.15 + az() ** 2 * 0.85,
          cv = (az() - 0.5) * l * 0.25;
        x.lineWidth = 0.6 + az() * 0.7;
        x.strokeStyle = orienta
          ? `rgba(${(Math.cos(2 * a) * 0.5 + 0.5) * 255},${(Math.sin(2 * a) * 0.5 + 0.5) * 255},255,${f})`
          : `rgba(255,255,255,${f})`;
        for (const dx of [-LG, 0, LG])
          for (const dy of [-LG, 0, LG]) {
            if (X + dx + l < 0 || X + dx - l > LG || Y + dy + l < 0 || Y + dy - l > LG) continue;
            x.beginPath();
            x.moveTo(X + dx, Y + dy);
            x.quadraticCurveTo(
              X + dx + Math.cos(a) * l * 0.5 - Math.sin(a) * cv,
              Y + dy + Math.sin(a) * l * 0.5 + Math.cos(a) * cv,
              X + dx + Math.cos(a) * l,
              Y + dy + Math.sin(a) * l,
            );
            x.stroke();
          }
      }
      return x.getImageData(0, 0, LG, LG).data;
    },
    textura = d => {
      const t = new T.DataTexture(d, LG, LG);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.magFilter = T.LinearFilter;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    },
    hacerGrano = () => {
      const a = ruidoG(128, 5),
        b = ruidoG(200, 9),
        m = [5, 11, 23, 47, 97].map((n, i) => ruidoG(n, 20 + i)),
        r = rayar(150, false),
        d = new Uint8Array(LG * LG * 4);
      for (let i = 0; i < LG * LG; i++) {
        const x = i % LG,
          y = (i / LG) | 0,
          f = m[0][i] * 0.32 + m[1][i] * 0.27 + m[2][i] * 0.2 + m[3][i] * 0.13 + m[4][i] * 0.08,
          par = ((x >> 3) + (y >> 3)) & 1,
          h = Math.sin((((x & 7) + 0.5) / 8) * Math.PI),
          v = Math.sin((((y & 7) + 0.5) / 8) * Math.PI);
        d[i * 4] = 255 * (1 - Math.abs(a[i] * 1.2 + b[i] * 0.8 - 1));
        d[i * 4 + 1] = r[i * 4 + 3];
        d[i * 4 + 2] = 255 * Math.max(0, Math.min(1, (f - 0.5) * 1.9 + 0.5));
        d[i * 4 + 3] = 255 * (par ? h * (0.55 + 0.45 * v) : v * (0.55 + 0.45 * h));
      }
      return textura(d);
    },
    hacerAranazos = () => {
      const r = rayar(420, true),
        p = ruidoG(256, 3),
        q = ruidoG(13, 4),
        d = new Uint8Array(LG * LG * 4);
      for (let i = 0; i < LG * LG; i++) {
        d[i * 4] = r[i * 4 + 3] ? r[i * 4] : 128;
        d[i * 4 + 1] = r[i * 4 + 3] ? r[i * 4 + 1] : 128;
        d[i * 4 + 2] = r[i * 4 + 3];
        d[i * 4 + 3] = 255 * Math.max(0, Math.min(1, (p[i] - 0.83) * 9 * (0.3 + q[i]) + (q[i] - 0.45) * 0.28));
      }
      return textura(d);
    };
  // ---- Material: pintura, desgaste, rótulos, sombra del sol y cielo tapado, sobre el material estándar ----
  const UC = {
    lamina: { value: null },
    grano: { value: null },
    vol: { value: null },
    vMin: { value: V(...CAJA) },
    vTam: { value: V(...NC.map(n => n * CEL)) },
    solM: { value: null },
    solP: { value: new T.Matrix4() },
    solC: { value: V(0, 1, 0) }, // dirección del sol y posición del ojo en ejes de la cabina
    ojo: { value: V() },
    cabI: { value: new T.Matrix4() },
    cabV: { value: new T.Matrix3() },
    luz: { value: [...Array(TESTIGOS.length + 1)].map(() => V()) },
    noche: { value: new T.Vector4(0, 0, 1, 0) }, // rótulos encendidos, focos, brillo de las pantallas, calor en el cristal
    rebote: { value: V() },
    brilloP: { value: [V(), V(), V()] }, // luz media de cada monitor
    nube: { value: null }, // un solo punto: cuánto sol dejan pasar las nubes hasta la nave
    tomas: { value: 4 }, // muestras de la sombra (0 = sin mapa de sombras)
  };
  const PANT = ['izq', 'cen', 'der'].map(k => {
    const s = SITIOS[k],
      q = new T.Quaternion().setFromEuler(new T.Euler(...s.r));
    return { p: s.p, n: V(0, 0, 1).applyQuaternion(q), x: V(1, 0, 0).applyQuaternion(q), y: V(0, 1, 0).applyQuaternion(q) };
  });
  const gl3 = v => `vec3(${(v.toArray?.() || v).map(c => c.toFixed(5)).join()})`;
  const cabF = `uniform sampler2D lamina,grano,pant;uniform highp sampler3D vol;uniform highp sampler2DShadow solM;
uniform mat4 solP;uniform mat3 cabV;uniform vec3 solC,rebote,vMin,vTam,luz[${TESTIGOS.length + 1}],brilloP[3];uniform vec4 noche;uniform int tomas;uniform sampler2D nube;
varying vec4 vPi,vMa;varying vec2 vLa;varying vec3 vO,vOn,vC,vCn;
vec4 cieloC(vec3 p){vec4 a=texture(vol,(p-vMin)/vTam);return vec4(a.x,a.yzw-.5);}
float solCab(vec3 p,vec3 n,vec4 a){float s=smoothstep(.15,.7,a.x+3.*dot(a.yzw,solC));
if(tomas==0)return s;vec3 q=(solP*vec4(p+n*.0035,1.)).xyz*.5+.5;if(any(greaterThan(abs(q-.5),vec3(.495))))return s;q.z-=.0009;
if(tomas==1)return texture(solM,q);float r=0.,e=1./float(textureSize(solM,0).x);
if(tomas==4){for(int i=0;i<4;i++)r+=texture(solM,q+vec3(vec2(i%2,i/2)*1.5-.75,0.)*e);return r*.25;}
for(int i=0;i<9;i++)r+=texture(solM,q+vec3(vec2(i%3-1,i/3-1)*1.4,0.)*e);return r/9.;}
vec3 foco(vec3 p,vec3 n,vec3 l,vec3 d,vec3 c){vec3 v=l-p;float q=dot(v,v);v/=sqrt(q);return c*max(dot(n,v),0.)*max(dot(-v,d),0.)/(q+.012);}
`;
  // Profundidad propia, parecida a la logarítmica del juego pero exacta sin escribirla en cada píxel: así la tarjeta gráfica descarta
  // lo que queda detrás del tablero. Lo que está a menos de 35 cm del ojo sí la escribe, para que no lo corte el plano cercano.
  const PROF_V = 'gl_Position.z=.3026*(4.*gl_Position.w-1.)*logDepthBufFC-gl_Position.w;',
    PROF_F = '{float w=vFragDepth-1.;gl_FragDepth=(w<.35?.9886*w:.3026*(4.-1./w))*logDepthBufFC*.5;}';
  const deNoche = `if(noche.y>0.){vec3 f=vec3(.62,.8,1.)*noche.y*.2;irradiance+=(foco(vC,cN,vec3(-.3,-.2,-.6),vec3(0,-.8,-.6),f)+foco(vC,cN,vec3(.3,-.2,-.6),vec3(0,-.8,-.6),f)
+foco(vC,cN,vec3(-.52,-.19,-.35),vec3(.3,-.95,0),f*1.3)+foco(vC,cN,vec3(.52,-.19,-.35),vec3(-.3,-.95,0),f*1.3))*(.3+.7*am.x);
if(tp!=7){${PANT.map((q, i) => `irradiance+=foco(vC,cN,${gl3(q.p)},${gl3(q.n)},brilloP[${i}]*noche.z*.05);`).join('')}}}`;
  // Luz de la calidad baja: un sol y un ambiente, sin las cuentas completas de reflejos
  const luzSencilla = `
#ifdef SENCILLO
{vec3 cN=normalize(vCn)*faceDirection,vd=normalize(vViewPosition);vec4 am=cieloC(vC+cN*.047);float vi=pow(clamp(am.x+2.*dot(am.yzw,cN),0.,1.),.72);
vec3 irradiance=ambientLightColor*vi*1.7+rebote*(.4+.6*am.x)*(.7-.3*cN.y),amb=vec3(0),F0=material.specularColor;
#if NUM_HEMI_LIGHTS>0
irradiance+=getHemisphereLightIrradiance(hemisphereLights[0],normal)*vi*1.7;
#endif
#ifdef USE_ENVMAP
amb=getIBLIrradiance(normalize(cabV*normalize(am.yzw+cN*.1)))*vi*1.7;
#endif
#if NUM_DIR_LIGHTS>0
vec3 ld=directionalLights[0].direction,hh=normalize(ld+vd),sol=directionalLights[0].color*max(dot(normal,ld),0.)*.9*texture(nube,vec2(.5)).r*solCab(vC,cN,am);
float a2=material.roughness*material.roughness;a2*=a2;float nh=max(dot(normal,hh),0.),lh=max(dot(ld,hh),.1),de=nh*nh*(a2-1.)+1.;
reflectedLight.directDiffuse=sol*RECIPROCAL_PI*material.diffuseColor;reflectedLight.directSpecular=sol*F0*a2/(4.*PI*de*de*lh*lh*(material.roughness+.5));
#endif
${deNoche}
reflectedLight.indirectDiffuse=(irradiance+amb)*RECIPROCAL_PI*material.diffuseColor;reflectedLight.indirectSpecular=(amb*.3+rebote*.12)*F0;}
#else
`;
  const vestir = (m, pant, cerca = false) => {
    m.customProgramCacheKey = () => 'cabina' + cerca;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, UC, { pant });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 pint,mate;attribute vec2 lam;uniform mat4 cabI;varying vec4 vPi,vMa;varying vec2 vLa;varying vec3 vO,vOn,vC,vCn;uniform float logDepthBufFC;',
        )
        .replace('#include <logdepthbuf_vertex>', cerca ? '#include <logdepthbuf_vertex>' : PROF_V)
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPi=pint;vMa=mate;vLa=lam;vO=position;vOn=normal;vC=(cabI*modelMatrix*vec4(position,1.)).xyz;vCn=mat3(cabI)*mat3(modelMatrix)*normal;',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <logdepthbuf_fragment>', cerca ? PROF_F : '')
        .replace('#include <common>', '#include <common>\n' + cabF)
        .replace(
          '#include <color_fragment>',
          `int tp=int(vMa.z*255.+.5);vec3 an=abs(vOn);vec2 q_=an.y>an.x&&an.y>an.z?vO.xz:an.x>an.z?vO.zy:vO.xy;
vec4 gA=texture2D(grano,q_*3.1),la_=vec4(0);
#ifdef SENCILLO
vec4 gB=gA;
#else
vec4 gB=texture2D(grano,q_*12.7+.37);
#endif
vec3 bas=vPi.rgb*vPi.rgb;float ru=vMa.x,me=vMa.y,ma_=gA.b*.62+gB.b*.38,alt_=0.;
if(tp==4||tp==5)la_=texture2D(lamina,vLa,-.7);
if(tp==0||tp==4){bas*=.8+.4*ma_;float d=ma_-.8+vPi.a*.27;vec3 im=vec3(.16,.17,.07);
bas=bas*(1.-la_.a)+la_.rgb*(.78+.44*ma_);bas=mix(bas,bas*1.4+.02,gA.g*.45);
bas=mix(bas,im,smoothstep(-.035,-.005,d));float c=smoothstep(0.,.02,d);bas=mix(bas,vec3(.43,.44,.45)*(.7+.6*gB.r),c);me=mix(me,.9,c);ru=mix(ru+.2*(ma_-.5)-.16*gA.g,.36,c);alt_=gB.r*.00016-c*.0002;}
else if(tp==1){ru=clamp(ru+.45*(ma_-.5),.05,1.);bas*=.8+.4*ma_;alt_=gB.r*.00006;}
else if(tp==2){float fib=texture2D(grano,q_*9.).a;bas*=(.72+.38*fib)*(.78+.44*ma_);alt_=fib*.0004+gA.b*.0016;}
else if(tp==3){bas*=.66+.5*gB.r;ru=clamp(ru+.5*(ma_-.5),.12,1.);bas=mix(bas,vec3(.1,.09,.07),smoothstep(.6,.8,ma_)*.5);}
else if(tp==5){bas=bas*(1.-la_.a*.5)+la_.a*.11;ru=clamp(ru+.3*(ma_-.5),.1,1.);}
else if(tp==7){bas=vec3(.006,.007,.008);ru=.13+.5*max(ma_-.52,0.);}
// El polvo se queda en lo que mira hacia arriba
if(tp!=7){float po=smoothstep(.45,1.,vCn.y)*(.2+.8*gA.b);bas=mix(bas,vec3(.25,.235,.21),po*.13);ru=mix(ru,.95,po*.35);}
diffuseColor.rgb=bas;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=ru;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=me;')
        .replace(
          '#include <normal_fragment_maps>',
          `
#ifndef SENCILLO
{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float de=dot(px,r1)*faceDirection;
normal=normalize(abs(de)*normal-sign(de)*(dFdx(alt_)*r1+dFdy(alt_)*r2));}
#endif
`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `if(tp==4)totalEmissiveRadiance+=la_.rgb*noche.x*smoothstep(.12,.5,max(la_.r,la_.g));
else if(tp==5)totalEmissiveRadiance+=luz[int(vMa.w*255.+.5)]*(la_.a+.012);
else if(tp==7){vec3 c=texture2D(pant,vLa,-.8).rgb;totalEmissiveRadiance+=c*noche.z;}`,
        )
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#endif')
        .replace(
          '#include <lights_fragment_begin>',
          // La lámpara del casco, si la hay, no alumbra dentro de la cabina
          luzSencilla +
            T.ShaderChunk.lights_fragment_begin
              .replace('scas[3].w>0.', 'false')
              .replace(
                'IncidentLight directLight;',
                'IncidentLight directLight;vec3 nG=normalize(vCn);vec4 am=cieloC(vC+nG*.047);float soC=.9*texture(nube,vec2(.5)).r*solCab(vC,nG,am);',
              )
              .replace(
                'getDirectionalLightInfo( directionalLight, directLight );',
                'getDirectionalLightInfo( directionalLight, directLight );directLight.color*=soC;',
              ),
        )
        .replace(
          '#include <lights_fragment_maps>',
          `vec3 cN=normalize(normal*cabV);float vi=pow(clamp(am.x+2.*dot(am.yzw,cN),0.,1.),.72);
irradiance*=vi*1.7;
#ifdef USE_ENVMAP
iblIrradiance+=getIBLIrradiance(normalize(cabV*normalize(am.yzw+cN*.1)))*vi*1.7;
vec3 rC=reflect(-geometryViewDir,normal)*cabV;float vr=smoothstep(.05,.75,am.x+3.*dot(am.yzw,rC));
radiance+=getIBLRadiance(geometryViewDir,normal,material.roughness)*vr+rebote*.12*(1.-vr);
#endif
irradiance+=rebote*(.4+.6*am.x)*(.7-.3*cN.y);
${deNoche}`,
        );
    };
    return m;
  };
  // ---- Cristal: arañazos que brillan alrededor del sol, polvo, reflejo del interior y resplandor del roce con el aire ----
  const cristalM = new T.ShaderMaterial({
    uniforms: { ...U, ...UC, aran: { value: null }, solI: { value: V() } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    vertexShader:
      'uniform float logDepthBufFC;varying vec3 vC,vN;void main(){vC=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);' +
      PROF_V +
      '}',
    fragmentShader: `uniform sampler2D aran;uniform vec3 ojo,solC,solI,rebote,brilloP[3];uniform vec4 noche;uniform float tm;uniform int tomas;uniform sampler2D nube;varying vec3 vC,vN;
vec3 pan(vec3 r,vec3 p,vec3 n,vec3 x,vec3 y,vec3 c){float d=dot(r,n);if(d>-.02)return vec3(0);vec3 h=vC+r*dot(p-vC,n)/d-p;vec2 q=abs(vec2(dot(h,x)/.125,dot(h,y)/.1));vec2 s=1.-smoothstep(.82,1.12,q);return c*s.x*s.y;}
void main(){
vec3 v=normalize(vC-ojo),n=normalize(vN);float cn=abs(dot(v,n)),F=.03+.97*pow(1.-cn,5.);if(dot(v,n)>0.)n=-n;
vec2 q=vec2(atan(vC.x,vC.y+.5)*.55,vC.z);vec4 a=texture2D(aran,q*2.3),b=tomas>0?textureGrad(aran,q.yx*1.3+.31,dFdx(q.yx)*1.3,dFdy(q.yx)*1.3):vec4(.5,.5,0.,a.a);
vec3 tx=normalize(cross(n,vec3(0,0,1))),ty=cross(n,tx),d=solC-v;float l=length(d);vec2 e=vec2(dot(d,tx),dot(d,ty));e/=max(length(e),1e-4);
float ca=atan(a.g*2.-1.,a.r*2.-1.)*.5,cb=atan(b.g*2.-1.,b.r*2.-1.)*.5,da=dot(e,vec2(cos(ca),-sin(ca))),db=dot(e,vec2(sin(cb),-cos(cb)));
float ra=a.b*a.b*exp(-da*da*26.)+b.b*b.b*exp(-db*db*26.)*.7,cerca=exp(-l*2.6)+.008;
float po=(a.a+b.a*.7)*(.01+.26*exp(-l*3.2)),velo=.012*exp(-l*1.7)+.05*exp(-l*9.);
vec3 c=solI*texture(nube,vec2(.5)).r*(ra*cerca*.42+po*.11+velo*.35),r=reflect(v,n);
c+=F*rebote*.35;if(tomas>0)c+=F*(vec3(0)${PANT.map((p, i) => `+pan(r,${gl3(p.p)},${gl3(p.n)},${gl3(p.x)},${gl3(p.y)},brilloP[${i}])*noche.z*.7`).join('')});
if(noche.w>.01){float f=.5+.5*sin(vC.x*31.+tm*17.)*sin(vC.y*27.-tm*23.);c+=vec3(3.4,.9,.22)*noche.w*pow(clamp(1.-(vC.y+.17)/.62,0.,1.),1.6)*(.55+.45*f)*smoothstep(-.2,-.9,vC.z);}
gl_FragColor=vec4(c,.05+.1*F+(a.a+b.a)*.03);}`,
  });
  // ---- Montaje ----
  const grupo = new T.Group(),
    ESCALA_S = { c: V(0, -0.2, -0.35), r: 0.97, l: 1.7 },
    matSombra = new T.ShaderMaterial({
      vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
      side: T.DoubleSide,
      colorWrite: false,
    }),
    escS = new T.Scene(),
    camS = new T.OrthographicCamera(-ESCALA_S.r, ESCALA_S.r, ESCALA_S.r, -ESCALA_S.r, 0.05, ESCALA_S.l * 2);
  const rtN = new T.WebGLRenderTarget(1, 1, { depthBuffer: false }),
    escN = new T.Scene().add(
      new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: U,
          vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader: atm + 'void main(){gl_FragColor=vec4(nubeS(vec3(0.)));}',
          depthTest: false,
        }),
      ),
    );
  escN.children[0].frustumCulled = false;
  UC.nube.value = rtN.texture;
  grupo.visible = false;
  const vacia = new T.DepthTexture(1, 1);
  let rtS = null,
    lista = false,
    piezas = {},
    triangulos = 0;
  const pantalla = (k, tex) => {
    const s = SITIOS[k],
      g = molde(),
      q = pin('#000000', 0.1, 0, PANTALLA),
      P = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => g.v((x * s.w) / 2, (y * s.h) / 2, 0, 0, 0, 1, q, 0, x * 0.5 + 0.5, y * 0.5 + 0.5));
    g.c(...P);
    const m = new T.Mesh(g.cerrar(), vestir(new T.MeshStandardMaterial(), { value: tex }));
    m.position.set(...s.p).addScaledVector(V(0, 0, 1).applyEuler(new T.Euler(...s.r)), k == 'ced' ? 0.0045 : 0.0006);
    m.rotation.set(...s.r);
    m.renderOrder = 0.2;
    return m;
  };
  const construir = texs => {
    const o = armar();
    UC.grano.value = hacerGrano();
    cristalM.uniforms.aran.value = hacerAranazos();
    const l = new T.CanvasTexture(dibL);
    l.colorSpace = T.SRGBColorSpace;
    l.premultiplyAlpha = true;
    l.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy());
    l.onUpdate = () => (dibL.width = dibL.height = 1); // ya está en la tarjeta gráfica
    UC.lamina.value = l;
    UC.vol.value = penumbra([
      o.g,
      o.cuerpo,
      { ...o.palo, p: o.palo.p, ix: o.palo.ix, dx: 0.472, dy: -0.39, dz: -0.505 },
      { p: o.gas.p, ix: o.gas.ix, dx: -0.472, dy: -0.39, dz: -0.505 },
    ]);
    const base = vestir(new T.MeshStandardMaterial(), { value: null }),
      cercana = vestir(new T.MeshStandardMaterial(), { value: null }, true);
    const pon = (k, m, sombra = true, ver = true, material = base) => {
      const q = new T.Mesh(m.cerrar(), material);
      triangulos += (m.ix.length + m.ixF.length) / 3;
      q.castShadow = q.receiveShadow = false;
      if (ver) grupo.add(q);
      piezas[k] = [q];
      if (sombra) {
        const s = new T.Mesh(q.geometry, matSombra);
        s.frustumCulled = false;
        escS.add(s);
        piezas[k].push(s);
      }
    };
    pon('fija', o.g);
    pon('palo', o.palo);
    pon('gas', o.gas);
    pon('manD', o.manga);
    pon('manI', o.manga);
    pon('pedI', o.pedal, false);
    pon('pedD', o.pedal, false);
    pon('cuerpo', o.cuerpo, true, true, cercana);
    pon('solo', o.solo, true, false);
    for (const k in texs) grupo.add(pantalla(k, texs[k]));
    const v = molde(),
      cub = (u, w) => {
        const a = u * 2 - 1,
          A = V(...arcoP(a));
        if (w > 0.5) return [A.x, A.y, A.z + (w - 0.5) * 2 * (0.84 - A.z)];
        const B = V(...baseP(a)),
          k = w * 2;
        return B.lerp(A, k)
          .add(V(a * 0.05, 0.9, -0.9).multiplyScalar(0.055 * Math.sin(Math.PI * k) * cose(a)))
          .toArray();
      };
    v.rejilla(40, 12, cub, NEGRO, { lado: -1 });
    triangulos += v.ix.length / 3;
    const vid = new T.Mesh(v.cerrar(), cristalM);
    vid.renderOrder = 60;
    grupo.add(vid);
    piezas.vidrio = [vid];
    grupo.traverse(m => (m.frustumCulled = m.castShadow = m.receiveShadow = false));
    // Primero lo que tapa: manos, pantallas y tablero
    for (const k of ['palo', 'gas', 'manD', 'manI']) piezas[k][0].renderOrder = 0.1;
    // Una malla vacía, la primera de todas, recorta el mundo; la primera pieza de la cabina quita el recorte
    const telon = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(9, 3)), matSombra);
    telon.renderOrder = -1e6;
    telon.frustumCulled = false;
    telon.onBeforeRender = () => recortar(true);
    piezas.palo[0].renderOrder = 0.05;
    piezas.palo[0].onBeforeRender = () => recortar(false);
    grupo.add(telon);
    piezas.fija[0].renderOrder = 0.3;
    for (const k of ['pedI', 'pedD', 'cuerpo']) piezas[k][0].renderOrder = 0.4;
    scene.add(grupo);
    lista = true;
  };
  // Mapa de sombras propio: la sombra de los marcos y del piloto recorre el tablero al girar la nave
  const sombrear = lado => {
    if (rtS?.width != lado) {
      rtS?.dispose();
      rtS = new T.WebGLRenderTarget(lado, lado, { depthTexture: new T.DepthTexture(lado, lado, T.UnsignedIntType) });
      Object.assign(rtS.depthTexture, {
        compareFunction: T.LessEqualCompare,
        magFilter: T.LinearFilter,
        minFilter: T.LinearFilter,
      });
    }
    const s = UC.solC.value,
      { c, l } = ESCALA_S;
    camS.up.set(0, 0, 1);
    if (Math.abs(s.z) > 0.95) camS.up.set(0, 1, 0);
    camS.position.copy(c).addScaledVector(s, l);
    camS.lookAt(c);
    camS.updateMatrixWorld();
    UC.solP.value.multiplyMatrices(camS.projectionMatrix, camS.matrixWorldInverse);
    const antes = ren.getRenderTarget();
    ren.setRenderTarget(rtS);
    ren.render(escS, camS);
    ren.setRenderTarget(antes);
    UC.solM.value = rtS.depthTexture;
  };
  vacia.compareFunction = T.LessEqualCompare;
  vacia.needsUpdate = true;
  UC.solM.value = vacia;
  // ---- Ahorro: el mundo no se pinta en la franja de abajo, que la cabina tapa entera ----
  // Una dirección queda tapada si cruza la altura del marco dentro de su contorno. Ese cono es convexo, así que basta con las esquinas
  let franja = 0,
    sencillo = false;
  const CONOS = [
      // A la altura del marco, hasta el borde de la visera; y algo más abajo, hasta el fondo de la visera
      [0, 0.033, () => -0.59],
      [0.035, 0.045, x => FRENTE - 0.25 * Math.sqrt(1 - (x / ANCHO) ** 2)],
    ],
    tapada = (d, ojo, [baja, borde, frente]) => {
      if (d.y > -0.01) return false;
      const s = (ojo.y - ALTO + baja) / -d.y,
        x = ojo.x + d.x * s,
        z = ojo.z + d.z * s;
      return Math.abs(x) < ANCHO - borde && z < 0.7 && z > frente(x);
    },
    medirFranja = (q, ojo, cono) => {
      const ty = Math.tan((cam.fov * Math.PI) / 360),
        tx_ = ty * cam.aspect,
        fila = y => [-1, 1].every(x => tapada(V(x * tx_, y * ty, -1).applyQuaternion(q), ojo, cono));
      if (!fila(-1)) return 0;
      let a = -1,
        b = 1;
      for (let i = 0; i < 9; i++) {
        const m = (a + b) / 2;
        fila(m) ? (a = m) : (b = m);
      }
      return (a + 1) / 2;
    },
    recortar = on => {
      const e = ren.state;
      if (!on || franja < 0.02) return e.setScissorTest(false);
      const rt = ren.getRenderTarget(),
        w = rt ? rt.width : ren.domElement.width,
        h = rt ? rt.height : ren.domElement.height,
        y = Math.max(0, Math.floor(franja * h) - 2);
      e.scissor(new T.Vector4(0, y, w, h - y));
      e.setScissorTest(true);
    },
    palanca = { x: 0, y: 0, g: 0 },
    munecas = Object.fromEntries(
      [1, -1].map(s => [
        s,
        V(MUNECA[0] * s, MUNECA[1] - 0.001, MUNECA[2] + 0.01)
          .applyEuler(new T.Euler(0, 0.1 * s, 0))
          .applyEuler(new T.Euler(-0.16, 0, 0.1 * s))
          .add(V(0, 0.118, 0)),
      ]),
    );
  // ---- Cada fotograma: q giro de la cabina, ojo posición de la cabeza en sus ejes ----
  const mover = (dt, q, ojo) => {
    const inv = q.clone().invert(),
      e = calidad(),
      atras = V(0, 0, 1).applyQuaternion(cq).applyQuaternion(inv);
    const mira = inv.clone().multiply(cq);
    franja = Math.max(...CONOS.map(c => medirFranja(mira, ojo, c)));
    // El asiento y el cuerpo solo se dibujan al mirar hacia los lados o hacia abajo
    piezas.cuerpo[0].visible = atras.z < 0.86 || atras.y > 0.42;
    grupo.quaternion.copy(q);
    grupo.position.copy(ojo).applyQuaternion(q).negate();
    grupo.updateMatrixWorld();
    UC.cabI.value.copy(grupo.matrixWorld).invert();
    UC.cabV.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(cam.quaternion.clone().invert().multiply(q)));
    UC.ojo.value.copy(ojo);
    UC.solC.value.copy(sun).applyQuaternion(inv);
    // Mandos
    const k = 1 - Math.exp(-14 * dt),
      ro = (key.KeyA ? 1 : 0) - (key.KeyD ? 1 : 0) - ax.x,
      px = Math.max(-1, Math.min(1, S.st.x + ro * 0.8)),
      pg = hyp || libre || cru ? 1 : S.thr;
    palanca.x += (px - palanca.x) * k;
    palanca.y += (S.st.y - palanca.y) * k;
    palanca.g += (pg - palanca.g) * k;
    for (const m of piezas.palo) {
      m.position.set(0.472, -0.39, -0.505);
      m.rotation.set(palanca.y * 0.2, 0, palanca.x * 0.22);
    }
    for (const m of piezas.gas) {
      m.position.set(-0.472, -0.39, -0.47 - 0.085 * palanca.g);
      m.rotation.set(-0.16 * palanca.g, 0, 0);
    }
    // Las mangas unen la muñeca, que va con el mando, y el codo, que se queda quieto
    for (const [man, mando, s] of [
      [piezas.manD, piezas.palo, 1],
      [piezas.manI, piezas.gas, -1],
    ]) {
      const a = munecas[s].clone().applyEuler(mando[0].rotation).add(mando[0].position),
        d = V(CODO[0] * s, CODO[1], CODO[2]).sub(a),
        l = d.length();
      for (const m of man) {
        m.position.copy(a);
        m.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().divideScalar(l));
        m.scale.z = l / LARGO_M;
      }
    }
    piezas.pedI[0].position.set(-0.15, -0.9, -1.0 - S.st.x * 0.035);
    piezas.pedD[0].position.set(0.15, -0.9, -1.0 + S.st.x * 0.035);
    // Luces: de noche y en el vacío se encienden los focos y los rótulos
    const dia = 1 - U.lamp.value,
      aire = BD[act_].air * Math.exp(-Math.max(0, C.length() - R) / 9000),
      luzA = dia * Math.min(1, aire * 2.5),
      n = UC.noche.value;
    n.set(0.6 * (1 - luzA), 1 - luzA, 0.34 + 0.66 * luzA, heatV);
    const s = UC.solC.value,
      entra = Math.max(0, Math.min(1, (s.y + 0.25) * 1.6)) * dl.intensity;
    UC.rebote.value.set(dl.color.r, dl.color.g, dl.color.b).multiplyScalar(entra * 0.11);
    cristalM.uniforms.solI.value.set(dl.color.r, dl.color.g, dl.color.b).multiplyScalar(
      // Con el cielo negro el ojo se abre más, y el polvo del cristal parecería nieve
      dl.intensity * (0.5 + Math.min(1, BD[act_].air * Math.exp((R - C.length()) / 8500))),
    );
    const lado = e.sombras >= 4096 ? 2048 : e.sombras >= 2048 ? 1024 : e.sombras ? 512 : 0,
      hay = lado && dl.intensity > 0.01 && s.y > -0.75;
    UC.tomas.value = hay ? (lado > 1024 ? 9 : lado > 512 ? 4 : 1) : 0;
    if (hay) sombrear(lado);
    const antes = ren.getRenderTarget();
    ren.setRenderTarget(rtN);
    ren.render(escN, camS);
    ren.setRenderTarget(antes);
    // En la calidad baja, superficies sin relieve fino ni reflejos nítidos, y el cristal solo se ve al calentarse
    piezas.vidrio[0].visible = !!e.sombras || heatV > 0.03;
    ajustar();
  };
  const ajustar = () => {
    const e = calidad();
    if (!UC.grano.value || !e.sombras == sencillo) return;
    sencillo = !e.sombras;
    UC.grano.value.anisotropy = sencillo ? 1 : 4;
    UC.grano.value.needsUpdate = true;
    grupo.traverse(m => {
      if (!m.material?.isMeshStandardMaterial) return;
      sencillo ? (m.material.defines.SENCILLO = 1) : delete m.material.defines.SENCILLO;
      m.material.needsUpdate = true;
      m.geometry.setDrawRange(0, sencillo ? m.geometry.userData.grueso : Infinity);
    });
  };
  return {
    grupo,
    SITIOS,
    TESTIGOS,
    UC,
    PROF_V,
    get franja() {
      return franja;
    },
    aran: cristalM.uniforms.aran,
    luzS: cristalM.uniforms.solI,
    LETRA,
    construir,
    ajustar,
    escenas: [escS, escN],
    mover,
    get lista() {
      return lista;
    },
    get triangulos() {
      return triangulos;
    },
  };
})();
