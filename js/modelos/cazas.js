// NAVES DE COMBATE: caza, as, bombardero y nodriza enemigos, sus misiles, y los compañeros del jugador. El morro mira a -z.
// Comparten el taller de formas y el material de modelos.js
const { geoCaza, geoAs, geoBomba, geoNodriza, geoLuces, geoMisil, matCaza, matAs, matMisil, trozosCaza, crearAliada, chapa } =
  (() => {
    const F = FORJA,
      { ac, curva, selip, unir, poner, torno, red, tapa, caja, tubo, plancha, ala, ambos, en } = F,
      H = Math.PI / 2,
      AN = 2048, // lienzo de los cazas (mitad izquierda) y del bombardero (mitad derecha)
      AL = 1024,
      PC = 75, // píxeles por metro en el casco del caza
      PA = 62, // y en sus alas
      PB = 61, // casco del bombardero
      PD = 54, // y sus alas
      memo = f => {
        const m = new Map();
        return z => {
          let v = m.get(z);
          if (!v) m.set(z, (v = f(z)));
          return v;
        };
      },
      sec = (a, b, n) => [...Array(n)].map((_, i) => a + ((b - a) * i) / n),
      OSC = ac(['#1d2024', 0.55, 0.3]),
      CALIENTE = ac(['#2a211c', 0.6, 0.7], { luz: LUZ.calor }),
      ROJA = ac(['#ff2a14', 0.25, 0], { luz: LUZ.tira }),
      uvAla = (x, z, abajo) => [((z + 3.1) * PA + 4 + (abajo ? 443 : 0)) / AN, (x * PA + 414) / AL],
      uvAleta = (x, z) => [((z + 0.1) * PA + 6) / AN, (x * PA + 764) / AL],
      uvCan = (x, z) => [((z + 0.1) * PA + 262) / AN, (x * PA + 764) / AL];
    // ---- Caza ----
    const Z0 = -1,
      Z1 = 4.7,
      cuerpo = memo(
        curva([
          [-7.9, 0.02, 0.02, 0.02, -0.16],
          [-7.5, 0.13, 0.08, 0.07, -0.16],
          [-6.4, 0.42, 0.22, 0.2, -0.13],
          [-4.8, 0.78, 0.42, 0.36, -0.06],
          [-2.8, 1.02, 0.6, 0.48, 0],
          [-0.5, 1.1, 0.66, 0.54, 0],
          [2, 1, 0.58, 0.52, 0],
          [4, 0.72, 0.42, 0.42, 0],
          [5.1, 0.34, 0.2, 0.22, 0],
          [5.7, 0.1, 0.07, 0.07, 0],
        ]),
      ),
      // Cabina blindada y lomo
      joroba = memo(
        curva([
          [-5.4, 0.1, 0.24],
          [-4.9, 0.3, 0.5],
          [-4, 0.43, 0.86],
          [-3.1, 0.47, 1.02],
          [-2, 0.46, 0.99],
          [0, 0.38, 0.86],
          [2.5, 0.24, 0.62],
          [4.4, 0.12, 0.3],
        ]),
      ),
      hombro = memo(
        curva([
          [-5.2, 0.7, 0.012],
          [-3.6, 1.16, 0.03],
          [-2, 1.5, 0.05],
          [-0.8, 1.8, 0.09],
          [0.6, 2, 0.13],
          [3.2, 1.9, 0.06],
          [4.4, 1.4, 0.02],
        ]),
      ),
      motor = memo(
        curva([
          [-2.6, 1.22, -0.12, 0.42, 0.4, 5],
          [-1, 1.16, -0.1, 0.48, 0.48, 5],
          [1.5, 1.02, -0.03, 0.58, 0.58, 3],
          [3.4, 0.95, 0, 0.63, 0.63, 2.2],
          [4.7, 0.95, 0, 0.6, 0.6, 2],
        ]),
      ),
      forma = (x, y, z, za) => {
        const [a, t, b, c] = cuerpo(z),
          [w, h] = joroba(z);
        // Exponentes bajos: aristas a los lados, como un avión furtivo
        let d = selip(x, y - c, a, y > c ? t : b, 1.55);
        if (za > -5.4) d = unir(d, selip(x, y - 0.1, w, y > 0.1 ? h - 0.1 : 0.4, 1.9) + 0.3 * ss(3.6, 4.6, z), 0.16);
        if (za > -5.1 && za < 4.4) {
          const [q, g] = hombro(z);
          d = unir(d, selip(x, y + 0.08, q, g, 2.2), 0.09);
        }
        if (za > Z0 && za < Z1) {
          const [gx, gy, e, f, n] = motor(z);
          d = unir(d, selip(x - gx, y - gy, e, f, n), 0.05 + 0.2 * ss(Z0, 1, z));
        }
        return d;
      };
    const RA = [1.5, -0.08, -1.05, 4.9, 0.05],
      PU = [6.25, -0.44, -2.75, 1.55, 0.045],
      R2 = [0, 0, 0, 2.6, 0.055],
      P2 = [2.35, 0, 1.55, 1.05, 0.045],
      // Toma de aire afilada hacia delante por arriba, con su túnel
      NC = 20,
      unidad = F.contorno(1, 1, 5, NC);
    const hacerCaza = as => {
      const d = F.malla(),
        E = 1e-4;
      const casco = F.casco(d, {
        F: forma,
        zs: [-7.88, -7.75, -7.3, ...sec(-6.7, Z0, 11), Z0, Z0 + E, ...sec(Z0 + 0.4, Z1, 8), Z1 - E, Z1, 5.2, 5.7],
        lados: 21,
        uv: (z, s) => [((z + 8.1) * PC) / AN, (2 + s * 396) / AL],
      });
      tapa(
        d,
        [...Array(9)].map((_, i) => [0.09 * Math.cos(i * 0.785), 0.07 * Math.sin(i * 0.785), 5.7]),
        [0, 0, 1],
        { f: ac('quemado') },
      );
      // Ojo rojo del buscador, en una ranura del morro
      poner(d, caja(0.5, 0.05, 0.05, 0.012), ROJA, 0, -0.1, -6.5);
      for (const s of [1, -1]) poner(d, caja(0.42, 0.045, 0.045, 0.01), ROJA, s * 0.37, -0.1, -6.15, 0, s * -1.05);
      torno(
        d,
        [
          [-5.35, 0],
          [-5.33, 0.08],
          [-5.22, 0.13],
          [-5, 0.12],
        ],
        12,
        ac(['#3a0805', 0.08, 0.7]),
        { y: 0.36 },
      );
      ambos(d, () => {
        // Tomas de aire
        const filas = [
          ...sec(0, 1, 4).map(t => [0, 1 - t, 0]),
          [0, 0, 0],
          [1, -0.03, 0.012],
          [1, 0.0, 0.05],
          ...sec(0.25, 1.01, 4).map(t => [2, t, 0.06]),
        ];
        red(
          d,
          filas.map(([t, a, mete]) =>
            unidad.map(q => {
              const z0 = -2.75 + 0.9 * ((1 - q[1]) / 2),
                z = t == 1 ? z0 + a : z0 + (Z0 + 0.02 - z0) * a,
                [x, y, w, h] = motor(z),
                k = t == 2 ? 1 - 0.25 * a : 1;
              return [x + q[0] * (w - mete) * k, y + q[1] * (h - mete) * k, z];
            }),
          ),
          {
            cierra: true,
            f: i => (i <= 4 ? F.PINTADO : i <= 6 ? ac('acero') : OSC),
            uv: (i, j) => [(892 + filas[i][1] * 126) / AN, (416 + (j / NC) * 330) / AL],
          },
        );
        tapa(
          d,
          unidad.map(q => [1.16 + q[0] * 0.34, -0.1 + q[1] * 0.34, Z0 - 0.03]),
          [0, 0, -1],
          { f: ac('hueco') },
        );
        // Alas en flecha invertida y aletas delanteras
        const pt = ala(d, RA, PU, { nc: 10, ns: 8, uv: uvAla, comba: 0.008, redonda: false, tapa1: true });
        en(d, 0.72, -0.05, -5.15, 0, 0, 0.1, () =>
          ala(d, [0, 0, 0, 1.25, 0.06], [1.5, 0, 0.75, 0.5, 0.05], {
            nc: 7,
            ns: 3,
            uv: uvCan,
            comba: 0,
            redonda: true,
            tapa1: true,
          }),
        );
        // Cañones en las puntas
        torno(
          d,
          [
            [-2.55, 0.07],
            [-2.5, 0.15],
            [-2.2, 0.2],
            [-1.4, 0.2],
            [-0.7, 0.13],
            [-0.35, 0.04],
            [-0.35, 0],
          ],
          12,
          OSC,
          { x: 6.3, y: -0.48 },
        );
        torno(
          d,
          [
            [-5.55, 0.05],
            [-5.56, 0.09],
            [-5.2, 0.1],
            [-5.19, 0.062],
            [-3.6, 0.07],
            [-3.59, 0.11],
            [-2.5, 0.13],
          ],
          12,
          'acero',
          { x: 6.3, y: -0.48 },
        );
        torno(
          d,
          [
            [-5.2, 0],
            [-5.55, 0.05],
          ],
          10,
          'hueco',
          { x: 6.3, y: -0.48 },
        );
        poner(d, caja(0.05, 0.1, 0.8, 0.01), 'negro', 6.3, -0.36, -3);
        // Derivas inclinadas y quillas
        const m = F.marca(d);
        ala(d, R2, P2, { nc: 9, ns: 5, uv: uvAleta, comba: 0, redonda: true, tapa1: true });
        poner(d, caja(0.5, 0.06, 0.12, 0.015), ROJA, 2.12, 0, 2.58);
        F.mover(
          d,
          m,
          new T.Matrix4().compose(V(1.18, 0.4, 2.3), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.13), V(1, 1, 1)),
        );
        const k = F.marca(d);
        ala(d, [0, 0, 0, 1.5, 0.06], [0.95, 0, 0.8, 0.6, 0.05], { nc: 6, ns: 2, uv: uvCan, comba: 0, tapa1: true });
        F.mover(
          d,
          k,
          new T.Matrix4().compose(V(1.15, -0.45, 2.7), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -1.15), V(1, 1, 1)),
        );
        // Toberas con pétalos en diente de sierra
        const NT = 15,
          xs = 0.95;
        const te = [
          [4.66, 0.61, 0],
          [4.8, 0.63, 0],
          [4.82, 0.59, 0],
          [5.2, 0.57, 0],
          [5.52, 0.52, 0.1],
          [5.5, 0.47, 0.1],
          [5.1, 0.44, 0],
          [4.6, 0.5, 0],
          [4, 0.46, 0],
        ];
        red(
          d,
          te.map(([z, r, e]) =>
            [...Array(NT * 2 + 1)].map((_, j) => {
              const a = -(j / (NT * 2)) * 2 * Math.PI;
              return [xs + Math.cos(a) * r, Math.sin(a) * r, z + (j % 2 ? e : -e)];
            }),
          ),
          { cierra: true, f: i => (i < 3 ? ac('quemado') : i < 5 ? ac(['#3d3532', 0.45, 1]) : CALIENTE) },
        );
        torno(
          d,
          [
            [4.02, 0.46],
            [4.02, 0.2],
            [4.3, 0.12],
            [4.4, 0],
          ],
          16,
          CALIENTE,
          { x: xs },
        );
        // Soporte y misil bajo el ala
        const y = pt(3.2, 0, -1)[1];
        poner(d, caja(0.09, 0.2, 1.3, 0.02), OSC, 3.2, y - 0.08, 0.1);
        torno(
          d,
          [
            [-1.55, 0],
            [-1.45, 0.05],
            [-1.2, 0.11],
            [-1, 0.13],
            [1.25, 0.13],
            [1.3, 0.1],
            [1.3, 0],
          ],
          10,
          z => (z < -1.1 ? ac('rojo') : ac('gris')),
          { x: 3.2, y: y - 0.3 },
        );
        for (const g of [0.78, -0.78]) poner(d, bx(0.72, 0.015, 0.3), 'grisOsc', 3.2, y - 0.3, 1, 0, 0, g);
        // Luces rojas a lo largo de la arista y antenas
        poner(d, caja(0.035, 0.035, 1.5, 0.008), ROJA, 1.02, -0.02, -3.45, 0, -0.16);
        poner(d, cy(0.012, 0.018, 0.5, 5), 'negro', 0.5, -0.52, -4.6, 0.5);
        if (!as) return;
        // El as lleva un segundo par de alas hacia abajo, en tijera
        const q = F.marca(d);
        ala(d, [0, 0, 0, 3.4, 0.05], [4.5, 0, -1.6, 0.9, 0.04], {
          nc: 8,
          ns: 5,
          uv: (x, z, b) => uvAla(x, z - 1, b),
          comba: 0,
          tapa1: true,
        });
        torno(
          d,
          [
            [-3.1, 0],
            [-3, 0.04],
            [-1.9, 0.07],
            [-1.4, 0.12],
            [-0.9, 0.1],
            [-0.6, 0],
          ],
          8,
          'laton',
          { x: 4.5 },
        );
        F.mover(
          d,
          q,
          new T.Matrix4().compose(V(0.9, -0.32, 1), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -0.5), V(1, 1, 1)),
        );
        const n = F.marca(d);
        ala(d, [0, 0, 0, 1.9, 0.06], [1.5, 0, 1.2, 0.7, 0.05], { nc: 6, ns: 3, uv: uvCan, comba: 0, tapa1: true });
        F.mover(
          d,
          n,
          new T.Matrix4().compose(V(0.32, 0.72, 0.4), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.25), V(1, 1, 1)),
        );
      });
      if (as)
        torno(
          d,
          [
            [-10, 0],
            [-9.9, 0.02],
            [-8.5, 0.045],
            [-7.7, 0.1],
          ],
          10,
          'laton',
          { y: -0.16 },
        );
      return [F.cerrar(d, as ? 'as' : 'caza', 1), casco];
    };
    const [geoCaza, cascoCaza] = hacerCaza(false),
      [geoAs] = hacerCaza(true);

    // ---- Bombardero: un ala volante con torretas y cuatro motores ----
    const db = F.malla(ESCM, 0.3),
      panza = memo(
        curva([
          [-8.7, 0.05, 0.05, 0.05],
          [-8.2, 0.55, 0.3, 0.3],
          [-7, 1.15, 0.72, 0.62],
          [-5, 1.72, 1.25, 1],
          [-2, 2.1, 1.5, 1.3],
          [2, 2.1, 1.4, 1.35],
          [5, 1.5, 0.95, 1],
          [7, 0.7, 0.4, 0.5],
          [7.8, 0.12, 0.08, 0.08],
        ]),
      ),
      fusion = memo(
        curva([
          [-7, 0.8, 0.04],
          [-4.5, 2.2, 0.2],
          [-2.5, 3.1, 0.5],
          [1, 3.4, 0.62],
          [4.5, 3.2, 0.3],
          [6.2, 1.6, 0.05],
        ]),
      ),
      formaB = (x, y, z) => {
        const [a, t, b] = panza(z);
        let d = selip(x, y - 0.35, a, y > 0.35 ? t : b, 1.9);
        if (z > -7 && z < 6.2) {
          const [w, g] = fusion(z);
          d = unir(d, selip(x, y - 0.3, w, g, 2.4), 0.5);
        }
        return d;
      };
    const cascoBomba = F.casco(db, {
      F: formaB,
      zs: [-8.68, -8.5, -8.1, ...sec(-7.6, 7, 15), 7, 7.5, 7.8],
      lados: 20,
      lejos: 5,
      uv: (z, s) => [(1028 + (z + 8.75) * PB) / AN, (2 + s * 276) / AL],
    });
    const uvAlaB = (x, z, b) => [(1030 + (z + 3.9) * PD + (b ? 508 : 0)) / AN, (x * PD + 290) / AL];
    ambos(db, () => {
      const pt = ala(db, [2.4, 0.3, -3.45, 8.7, 0.075], [13.1, 0.34, 3.35, 1.7, 0.06], {
        nc: 12,
        ns: 10,
        uv: uvAlaB,
        comba: 0.004,
        redonda: true,
        tapa1: true,
      });
      // Aletas de las puntas
      const m = F.marca(db);
      ala(db, [0, 0, 0, 2.5, 0.06], [2.3, 0, 1.5, 1, 0.05], {
        nc: 8,
        ns: 3,
        uv: (x, z) => [(1030 + z * PD) / AN, (x * PD + 890) / AL],
        comba: 0,
        redonda: true,
        tapa1: true,
      });
      F.mover(
        db,
        m,
        new T.Matrix4().compose(V(12.7, 0.3, 2.9), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.42), V(1, 1, 1)),
      );
      for (const x of [3.6, 6.6]) {
        // Góndola con toma rectangular, álabes y tobera
        const uc = F.contorno(1, 1, 4.5, 20),
          pf = [
            [1.05, 0.74, 0.62, 0.3, 1],
            [1.6, 0.8, 0.7, 0.28, 1],
            [3, 0.84, 0.82, 0.18, 0.6],
            [4.6, 0.8, 0.8, 0.05, 0.1],
            [5.3, 0.76, 0.76, 0, 0],
          ],
          anillo = (z, w, h, dy, c, f) =>
            uc.map(([a, b], j) => {
              const g = (j / 20) * 2 * Math.PI;
              return [x + f * w * (Math.cos(g) * (1 - c) + a * c), 0.3 + dy + f * h * (Math.sin(g) * (1 - c) + b * c), z];
            });
        red(
          db,
          [...pf].reverse().map(q => anillo(...q, 1)),
          {
            cierra: true,
            f: F.PINTADO,
            uv: (i, j) => [(1230 + pf[4 - i][0] * 60) / AN, (890 + (j / 20) * 126) / AL],
          },
        );
        red(
          db,
          [anillo(1.05, 0.74, 0.62, 0.3, 1, 1), anillo(1, 0.74, 0.62, 0.3, 1, 0.94), anillo(1.1, 0.74, 0.62, 0.3, 1, 0.88)],
          { cierra: true, f: ac('acero') },
        );
        red(db, [anillo(1.1, 0.74, 0.62, 0.3, 1, 0.88), anillo(2.1, 0.74, 0.62, 0.25, 0.6, 0.8)], { cierra: true, f: OSC });
        tapa(db, anillo(2.1, 0.74, 0.62, 0.25, 0.6, 0.8), [0, 0, -1], { f: ac('hueco') });
        for (let i = -1; i < 2; i++) poner(db, bx(0.03, 0.96, 0.3), 'titanio', x + i * 0.3, 0.58, 1.45);
        torno(
          db,
          [
            [5.25, 0.77],
            [5.45, 0.8],
            [5.47, 0.72],
            [6.05, 0.64],
            [6.08, 0.58],
            [5.5, 0.54],
            [4.9, 0.58],
            [4.9, 0.25],
            [5.3, 0.14],
            [5.4, 0],
          ],
          18,
          (z, r) => (r < 0.59 ? CALIENTE : ac('quemado')),
          { x, y: 0.3 },
        );
        for (let i = 0; i < 12; i++)
          en(db, x, 0.3, 5.75, 0, 0, i * 0.5236, () => poner(db, bx(0.06, 0.05, 0.56), 'quemado', 0.68, 0, 0, 0, 0.12));
      }
      // Bombas colgadas
      for (const x of [1.4, 2.5, 4.6]) {
        poner(db, caja(0.1, 0.34, 1.1, 0.02), OSC, x, -0.42, 0.9);
        torno(
          db,
          [
            [-0.45, 0],
            [-0.4, 0.08],
            [-0.1, 0.22],
            [0.4, 0.27],
            [1.3, 0.26],
            [1.9, 0.12],
            [2.2, 0.08],
            [2.2, 0],
          ],
          10,
          z => (z < -0.11 ? ac('amarillo') : ac(['#3d4232', 0.5, 0.1])),
          { x, y: -0.78 },
        );
        for (const g of [0.78, -0.78]) poner(db, bx(0.7, 0.02, 0.4), 'grisOsc', x, -0.78, 1.95, 0, 0, g);
      }
      // Tiras rojas en el borde de ataque
      const a = V(...pt(4.4, -9, 1)),
        b = V(...pt(11.6, -9, 1)),
        e = b.clone().sub(a);
      poner(
        db,
        caja(0.05, 0.05, e.length(), 0.01),
        ROJA,
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        (a.z + b.z) / 2 - 0.03,
        0,
        Math.atan2(e.x, e.z),
      );
      poner(db, caja(0.05, 0.05, 1.6, 0.01), ROJA, 1.02, 0.34, -7.1, 0, -0.42);
    });
    // Torretas: base giratoria, cúpula y dos cañones
    for (const [y, z, s] of [
      [1.62, 2.6, 1],
      [-0.9, 0.5, -1],
    ])
      en(db, 0, y, z, 0, 0, s > 0 ? 0 : Math.PI, () => {
        const m = F.marca(db);
        torno(
          db,
          [
            [0, 0.98],
            [0.2, 0.98],
            [0.24, 0.92],
            [0.24, 0.8],
          ],
          22,
          OSC,
        );
        torno(
          db,
          [
            [0.2, 0.84],
            [0.45, 0.8],
            [0.72, 0.6],
            [0.85, 0.3],
            [0.87, 0],
          ],
          22,
          'rojo',
        );
        F.mover(db, m, new T.Matrix4().makeRotationX(-H));
        poner(db, caja(0.8, 0.34, 0.5, 0.06), OSC, 0, 0.42, s > 0 ? 0.68 : -0.68);
        for (const x of [0.24, -0.24]) {
          const k = F.marca(db);
          torno(
            db,
            [
              [0, 0.1],
              [0.6, 0.1],
              [0.62, 0.06],
              [1.7, 0.055],
              [1.72, 0.085],
              [2, 0.085],
              [2, 0],
            ],
            10,
            'acero',
          );
          F.mover(db, k, new T.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(x, 0.42, s * 0.8));
        }
      });
    const geoBomba = F.cerrar(db, 'bomba', 1);

    // ---- Misil: el de los enemigos y el del jugador ----
    const dm = F.malla();
    torno(
      dm,
      [
        [-0.74, 0],
        [-0.735, 0.02],
        [-0.7, 0.045],
        [-0.64, 0.07],
        [-0.55, 0.088],
        [-0.54, 0.088],
        [-0.44, 0.09],
        [-0.438, 0.09],
        [0.4, 0.09],
        [0.402, 0.085],
        [0.46, 0.075],
        [0.46, 0.055],
        [0.38, 0.03],
        [0.38, 0],
      ],
      20,
      (z, r) =>
        z < -0.6
          ? ac(['#1a1c20', 0.08, 0.3])
          : z < -0.539
            ? ac('acero')
            : z < -0.439
              ? ac('naranja')
              : z < 0.401
                ? ac('blanco')
                : r > 0.056
                  ? ac('quemado')
                  : CALIENTE,
    );
    for (let i = 0; i < 4; i++)
      en(dm, 0, 0, 0, 0, 0, H * i, () => {
        poner(
          dm,
          plancha(
            [
              [0.08, 0.2],
              [0.25, 0.34],
              [0.25, 0.43],
              [0.08, 0.44],
            ],
            0.014,
            0.004,
          ),
          'naranja',
        );
        poner(
          dm,
          plancha(
            [
              [0.08, -0.34],
              [0.17, -0.26],
              [0.17, -0.23],
              [0.08, -0.2],
            ],
            0.01,
            0.003,
          ),
          'grisOsc',
        );
        poner(dm, caja(0.012, 0.012, 0.5, 0.003), 'gris', 0.09 * 0.72, 0.09 * 0.72, 0.02);
      });
    const geoMisil = F.cerrar(dm, 'misil', 1);

    // ---- Nodriza: casco escalonado, hangares, torretas y cientos de piezas pequeñas que dan la escala ----
    const az = azarFijo(7),
      dn = F.malla(1 / 26, 0.9),
      gr = ['#4b5058', '#5b616a', '#555a63', '#666c76', '#43484f'].map(c => ac([c, 0.5, 0.4], { lienzo: 1 })),
      RJ = ac(['#7e1a14', 0.45, 0.2], { lienzo: 1 }),
      NG = ac(['#131519', 0.7, 0.2]),
      MT = ac(['#3a3d42', 0.42, 0.9]),
      pn = (...x) => poner(dn, ...x),
      ventanas = [];
    // Prisma entre contornos iguales de puntos [x, y] en cada z, con las aristas vivas
    const prisma = (secs, f) => {
      for (let i = 0; i < secs.length - 1; i++) {
        const [z0, A] = secs[i],
          [z1, B] = secs[i + 1];
        for (let j = 0; j < A.length; j++) {
          const k = (j + 1) % A.length;
          red(
            dn,
            [
              [
                [...A[j], z0],
                [...A[k], z0],
              ],
              [
                [...B[j], z1],
                [...B[k], z1],
              ],
            ],
            { f },
          );
        }
      }
      const [z, A] = secs[0],
        [y, B] = secs.at(-1);
      tapa(
        dn,
        [...A, A[0]].map(p => [...p, z]),
        [0, 0, -1],
        { f },
      );
      tapa(
        dn,
        [...B, B[0]].map(p => [...p, y]),
        [0, 0, 1],
        { f },
      );
    };
    const perfil = (a, t, b, c) => [
      [a, t - c],
      [a - c * 1.6, t],
      [-a + c * 1.6, t],
      [-a, t - c],
      [-a, -b + c],
      [-a + c * 1.6, -b],
      [a - c * 1.6, -b],
      [a, -b + c],
    ];
    prisma(
      [
        [-91, perfil(1.1, 0.5, 0.9, 0.2)],
        [-80, perfil(4, 1.5, 1.7, 0.5)],
        [-50, perfil(11.2, 4.4, 4.4, 0.9)],
        [-46, perfil(12, 5, 5, 0.34)],
        [46, perfil(12, 5, 5, 0.34)],
        [48, perfil(11, 4, 4, 0.8)],
      ],
      gr[0],
    );
    // Espolón blindado, en dos capas
    for (const s of [1, -1]) {
      pn(
        plancha(
          [
            [0, -89],
            [3.2, -79],
            [9.6, -52],
            [0, -52],
          ],
          0.7,
          0.12,
        ),
        gr[1],
        0,
        s * 9,
        0,
        s * -0.089,
      );
      pn(
        plancha(
          [
            [0, -89],
            [-3.2, -79],
            [-9.6, -52],
            [0, -52],
          ].reverse(),
          0.7,
          0.12,
        ),
        gr[1],
        0,
        s * 9,
        0,
        s * -0.089,
      );
    }
    pn(caja(1.6, 2, 30, 0.3), RJ, 0, 3.5, -65, -0.092);
    // Alas-hangar con planchas de blindaje encima
    const alaN = [
        [0, -14],
        [37, 14],
        [37, 36],
        [0, 40],
      ],
      enc = [
        [13, 1],
        [34, 16.6],
        [34, 21],
        [13, 12],
      ],
      enc2 = [
        [13, 13.2],
        [34, 22.2],
        [34, 33.6],
        [13, 36.4],
      ],
      vuelta = p => p.map(([x, z]) => [-x, z]).reverse();
    for (const f of [p => p, vuelta]) {
      pn(plancha(f(alaN), 3.6, 0.35), gr[1], 0, -1, 0);
      pn(plancha(f(enc), 0.5, 0.1), gr[3], 0, 1.02, 0);
      pn(plancha(f(enc2), 0.5, 0.1), gr[2], 0, 1.02, 0);
      pn(plancha(f(enc2), 0.5, 0.1), gr[2], 0, -3.02, 0);
    }
    pn(caja(46, 5, 22, 0.7), gr[0], 0, 0, -14);
    pn(caja(44, 0.5, 9, 0.12), gr[3], 0, 2.7, -19);
    // Puente escalonado
    prisma(
      [
        [3.9, perfil(6.5, 13.5, -4.4, 0.5)],
        [24, perfil(6.5, 13.5, -4.4, 0.5)],
      ],
      gr[3],
    );
    pn(caja(17, 2.4, 8, 0.3), gr[1], 0, 14.2, 11);
    pn(caja(9, 5, 10, 0.5), RJ, 0, 15.5, 11);
    pn(caja(7.6, 1.1, 0.5, 0.1), NG, 0, 16.6, 5.95);
    pn(caja(5, 1.4, 6, 0.25), gr[2], 0, 18.6, 11.6);
    pn(cy(0.25, 0.8, 16, 8), MT, 2, 24, 15);
    pn(cy(0.15, 0.5, 11, 8), MT, -2.5, 21, 13);
    for (const [x, y, z, l] of [
      [2, 27, 15, 4],
      [2, 24.5, 15, 6],
      [-2.5, 24, 13, 3],
    ])
      pn(caja(l, 0.16, 0.16, 0.03), MT, x, y, z);
    en(dn, -2.5, 20.6, 17, -0.7, 0, 0, () => {
      torno(
        dn,
        [
          [0, 0],
          [0.1, 1.2],
          [0.5, 2.5],
          [1.2, 3.6],
          [1.3, 3.6],
          [0.55, 2.4],
          [0.2, 1.1],
          [0.1, 0],
        ].map(([z, r]) => [-z, r]),
        26,
        gr[3],
      );
      pn(cy(0.06, 0.06, 2.4, 6), MT, 0, 0, -1.2, H);
    });
    const torreta = (x, y, z, e = 1) =>
      en(dn, x, y, z, 0, 0, 0, () => {
        pn(cy(1.7 * e, 2 * e, 0.7, 20), gr[4], 0, 0, 0);
        pn(caja(2.5 * e, 1.1 * e, 2.8 * e, 0.28), RJ, 0, 0.8 * e, 0.2);
        pn(caja(2 * e, 0.8 * e, 0.8, 0.15), gr[4], 0, 0.9 * e, -1.5 * e);
        for (const s of [0.5, -0.5])
          torno(
            dn,
            [
              [-4.8, 0],
              [-4.8, 0.3],
              [-4.1, 0.3],
              [-4.08, 0.2],
              [-2.8, 0.22],
              [-2.78, 0.3],
              [-1.2, 0.32],
            ].map(([a, r]) => [a * e, r * e]),
            10,
            MT,
            { x: s * e, y: 0.9 * e },
          );
      });
    for (const s of [1, -1]) {
      // Derivas blindadas de las puntas
      pn(caja(2, 12, 18, 0.4), RJ, s * 36, 4, 24);
      pn(caja(2.4, 1, 18.6, 0.2), gr[4], s * 36, 7, 24);
      pn(caja(2.5, 3, 3, 0.3), gr[1], s * 36, 1.2, 17);
      // Torres laterales sobre cubierta
      pn(caja(6, 3, 70, 0.35), gr[4], s * 9, 6, 0);
      for (let z = -32; z < 34; z += 5.5) pn(caja(6.5, 0.7, 1.2, 0.12), gr[1], s * 9, 7.35, z);
      // Boca del hangar: marco y fondo encendido
      pn(caja(14, 0.35, 1.2, 0.08), MT, s * 26.5, 0.55, 5.4, 0, s * -0.643);
      en(dn, s * 25, -1, 4.55, 0, s * -0.643, 0, () => {
        pn(caja(13, 2.1, 0.5, 0.05), NG, 0, 0, -0.1);
        pn(caja(13.6, 0.3, 0.9, 0.06), RJ, 0, -1.2, -0.2);
        for (let i = -3; i < 4; i++) pn(caja(0.3, 2.2, 0.8, 0.06), MT, i * 2.1, 0, -0.2);
      });
      torreta(s * 9, 8, -30);
      torreta(s * 9, 8, 30);
      torreta(s * 28, 1.7, 24);
      torreta(s * 5, 5.2, -40, 0.7);
      // Motores: anillos, costillas y tobera encendida por dentro
      for (const [x, z] of [
        [24, 42],
        [9, 52],
      ]) {
        const q = F.marca(dn);
        torno(
          dn,
          [
            [-10, 4.6],
            [-8, 5.6],
            [-7.9, 6.2],
            [-5.6, 6.3],
            [-5.5, 5.7],
            [-1, 5.5],
            [-0.9, 6],
            [0.3, 6],
            [0.4, 5.4],
            [7.6, 5],
            [8, 4.9],
            [8, 4.5],
            [4, 4.1],
            [1, 4.4],
          ],
          36,
          (z, r) => (z > 0.9 && r < 4.6 ? ac(['#3a1a0c', 0.6, 0.7], { luz: LUZ.calor }) : z > 0.35 ? MT : gr[1]),
        );
        torno(
          dn,
          [
            [1, 4.4],
            [1, 1.4],
            [3, 0.9],
            [3.4, 0],
          ],
          28,
          ac(['#a8481c', 0.6, 0.5], { luz: LUZ.calor }),
        );
        for (let i = 0; i < 18; i++)
          en(dn, 0, 0, 4, 0, 0, (i / 18) * 2 * Math.PI, () => pn(caja(0.35, 0.3, 7, 0.06), MT, 5.25, 0, 0, 0, 0.055));
        for (let i = 0; i < 8; i++)
          en(dn, 0, 0, 2.2, 0, 0, (i / 8) * 2 * Math.PI, () =>
            pn(caja(3.6, 0.22, 0.5, 0.05), ac(['#7a4526', 0.5, 0.8], { luz: LUZ.calor }), 2.5),
          );
        F.mover(dn, q, new T.Matrix4().makeTranslation(s * x, -1, z));
      }
      // Conducciones a lo largo del costado
      for (const [y, r] of [
        [-1.6, 0.34],
        [-2.5, 0.22],
        [1.9, 0.26],
      ])
        pn(
          tubo(
            [
              [s * 12.25, y, -45],
              [s * 12.3, y, -28],
              [s * 12.3, y + 0.5, -26],
              [s * 12.3, y + 0.5, 2],
            ],
            r,
            6,
            14,
          ),
          MT,
        );
    }
    // Cañón principal, bajo el morro: raíles, anillos y boca
    torno(
      dn,
      [
        [-79, 2.1],
        [-79.2, 2.7],
        [-78.6, 3.3],
        [-75.6, 3.3],
        [-75.4, 2.4],
        [-61.6, 2.5],
        [-61.5, 3.7],
        [-58.5, 3.7],
        [-58.4, 2.7],
        [-36, 3.1],
        [-33, 3.2],
        [-32, 0],
      ],
      32,
      z => (z > -61.55 && z < -58.45 ? RJ : z < -75 ? gr[3] : MT),
      { y: -6.5 },
    );
    torno(
      dn,
      [
        [-60, 0],
        [-60, 1.4],
        [-79, 2.1],
      ],
      24,
      NG,
      { y: -6.5 },
    );
    for (let z = -73; z < -62; z += 2.2)
      torno(
        dn,
        [
          [z, 2.3],
          [z, 2.85],
          [z + 0.7, 2.85],
          [z + 0.7, 2.3],
        ],
        24,
        gr[4],
        { y: -6.5 },
      );
    for (let z = -56; z < -38; z += 2.6)
      torno(
        dn,
        [
          [z, 2.6],
          [z, 3.3],
          [z + 0.8, 3.3],
          [z + 0.8, 2.6],
        ],
        24,
        gr[1],
        { y: -6.5 },
      );
    for (const s of [1, -1]) pn(caja(0.7, 0.7, 42, 0.1), gr[2], s * 2.5, -4.4, -54);
    // Piezas menudas
    for (let i = 0; i < 300; i++) {
      const s = i % 2 ? 1 : -1,
        z = az(-43, 45),
        h = az(0.25, 1.3),
        q = i % 5,
        k = gr[Math.floor(az(0, 4.99))];
      if (q < 2) pn(caja(az(0.7, 3), h, az(0.9, 5), 0.08), k, s * az(1, 5.4), 5 + h / 2, z);
      else if (q == 2) pn(caja(h * 0.8, az(0.5, 2), az(1, 6), 0.08), k, s * (12 + h * 0.4), az(-4, 3.2), z);
      else if (q == 3) pn(caja(az(1.5, 6), h * 0.6, az(1, 4), 0.08), k, s * az(15, 32), 1.2 + h * 0.3, az(17, 32));
      else pn(caja(az(1, 5), h, az(1, 8), 0.1), k, s * az(1, 10), -5 - h / 2, z);
    }
    for (let i = 0; i < 24; i++) pn(cy(0.35, 0.45, az(0.5, 1.4), 10), MT, (i % 2 ? 1 : -1) * az(1, 5), 5.5, az(-42, 2));
    for (let i = 0; i < 260; i++) {
      const s = i % 2 ? 1 : -1;
      ventanas.push(
        i % 4
          ? [bx(0.1, 0.16, az(0.25, 0.9)), '#fff', s * 12.06, Math.round(az(-3, 3)) + 0.4, az(-45, 45)]
          : i % 8
            ? [bx(0.1, 0.2, az(0.25, 0.7)), '#fff', s * 6.56, 8 + Math.round(az(-2, 3)), az(5, 23)]
            : [bx(az(0.4, 1.4), 0.18, 0.1), '#fff', az(-6, 6), 8 + Math.round(az(-1, 3)), 3.85],
      );
    }
    for (let i = 0; i < 9; i++) ventanas.push([bx(0.62, 0.5, 0.1), '#fff', -3.2 + i * 0.8, 16.6, 5.68]);
    for (const s of [1, -1])
      for (let i = 0; i < 6; i++)
        ventanas.push([bx(1, 0.16, 0.1), '#fff', s * (20.6 + i * 1.72), -0.2, 1 + i * 1.29, 0, s * -0.643]);
    const geoNodriza = F.cerrar(dn, 'nodriza', 1),
      geoLuces = geo(ventanas);

    // ---- Pintura de los cazas y del bombardero ----
    const pintarCaza = ({ base, mancha, acento, filete, cristal, semilla, solo }) => {
      const P = pintor(solo ? AL : AN, AL, { hex: base, aspero: 0.5, metal: 0.15, semilla }),
        { c, az } = P;
      // Camuflaje en astillas: polígonos grandes de cantos rectos
      const astillas = (x, y, w, h, n, t) => {
        c.save();
        c.beginPath();
        c.rect(x, y, w, h);
        c.clip();
        for (let i = 0; i < n; i++) {
          const a = x + az(0, w),
            b = y + az(0, h),
            g = az(-0.5, 0.5);
          P.zona(
            [-0.5, 0.1, 0.5, 0.2, -0.35].map((k, j) => [
              a + t * (k * Math.cos(g) * 2 - (j < 3 ? -0.3 : 0.4) * Math.sin(g)),
              b + t * (k * Math.sin(g) * 2 + (j < 3 ? -0.3 : 0.4) * Math.cos(g)),
            ]),
            az() < 0.72 ? mancha : '#000',
            null,
            0,
            az(0.55, 0.95),
          );
        }
        c.restore();
      };
      const gasta = (x, y, w, h, k = 1) => {
        P.ensucia(x, y, w, h, '#0c0b0a', 0.3, 1);
        P.ensucia(x, y, w, h, '#8b8f94', 0.1, 0.6);
        for (let i = 0; i < 30 * k; i++)
          P.chorreo(x + az(0, w * 0.9), y + az(0, h), az(20, 90), az(2, 6), '#0c0b0a', az(0.1, 0.35));
        P.desconchones(x, y, w, h, 40 * k, 1.8);
      };
      const X = z => (z + 8.1) * PC,
        Y = s => 2 + s * 396;
      astillas(0, 0, 1022, 400, 22, 62);
      for (const [a, b] of [
        [-7, -5.6],
        [-5.6, -4.2],
        [-4.2, -2.4],
        [-2.4, -1],
        [-1, 0.8],
        [0.8, 2.4],
        [2.4, 3.7],
      ]) {
        P.planchas(X(a), 0, (b - a) * PC, 400, 110, { tono: 0.1, remache: 6 });
        P.junta(
          [
            [X(b), 0],
            [X(b), 400],
          ],
          false,
          0.9,
        );
      }
      // Cabina: cristal oscuro con marco
      const cab = [...Array(18)].map((_, i) => -5.25 + (i * 3.2) / 17);
      P.zona(
        [
          ...cab.map(z => [X(z), cascoCaza.altura(z, 0.5 + 0.1 * ss(-5, -3, z) - 0.28 * ss(-4.6, -5.3, z)) * 396 + 2]),
          [X(-2.05), 0],
          [X(-5.25), 0],
        ],
        cristal,
        0.07,
        0.85,
      );
      for (const z of [-4.5, -3.1])
        P.zona(
          [
            [X(z), 0],
            [X(z) + 5, 0],
            [X(z) + 9, Y(0.19)],
            [X(z) + 4, Y(0.19)],
          ],
          '#15171a',
          0.5,
          0.2,
        );
      // Motores requemados
      const g = c.createLinearGradient(X(3.3), 0, X(5), 0);
      g.addColorStop(0, '#4a403800');
      g.addColorStop(0.5, '#4a4038');
      g.addColorStop(1, '#191411');
      c.fillStyle = g;
      c.fillRect(X(3.3), 0, 1022 - X(3.3), 400);
      P.zona(
        [
          [X(3.7), 0],
          [1022, 0],
          [1022, 400],
          [X(3.7), 400],
        ],
        null,
        0.45,
        0.9,
      );
      P.planchas(X(3.7), 0, X(4.7) - X(3.7), 400, 70, { tono: 0.2, remache: 5 });
      // Franja de mando y galones del morro
      for (const [a, k] of [
        [2.55, acento],
        [2.95, acento],
      ])
        P.zona(
          [
            [X(a), 0],
            [X(a) + 17, 0],
            [X(a) + 45, 400],
            [X(a) + 28, 400],
          ],
          k,
          0.45,
          0.1,
        );
      for (const q of [0, 1, 2])
        P.zona(
          [
            [X(-6.9) + q * 14, 0],
            [X(-6.9) + q * 14 + 7, 0],
            [X(-6.3) + q * 14 + 7, Y(0.34)],
            [X(-6.3) + q * 14, Y(0.34)],
          ],
          q == 1 ? filete : acento,
          0.45,
          0.1,
        );
      for (const [z, s, w, h] of [
        [-1.7, 0.1, 40, 15],
        [0.9, 0.13, 46, 17],
        [1.9, 0.12, 36, 15],
        [-0.5, 0.85, 50, 18],
      ])
        P.rejilla(X(z), Y(s), w, h, 7);
      for (let i = 0; i < 16; i++)
        P.registro(X(az(-6, 3)), Y(az(0.16, 0.95)), az(16, 42), az(12, 26), { tono: az(-0.12, 0.12), r: 3, paso: 7 });
      gasta(0, 0, 1000, 400, 2);
      // Alas por arriba y por abajo
      for (const b of [0, 1]) {
        const bi = (x, s) => {
          const w = (x - 1.5) / 4.75;
          return [(-1.05 - 1.7 * w + (4.9 - 3.35 * w) * s + 3.1) * PA + 4 + b * 443, (x - 1.5) * PA + 414];
        };
        P.rect(b * 443, 404, 441, 352, base, 0.5, 0.15);
        astillas(b * 443, 404, 441, 352, 9, 58);
        for (const s of [0.07, 0.3, 0.52, 0.76]) P.junta([bi(1.5, s), bi(6.25, s)], false, 0.85);
        for (const s of [0.3, 0.52]) P.remaches(bi(1.5, s + 0.015), bi(6.25, s + 0.015), 6);
        for (const x of [2.2, 3, 3.7, 4.4, 5.1]) {
          P.junta([bi(x, 0.07), bi(x, 0.76)], false, 0.75);
          P.remaches(bi(x + 0.06, 0.08), bi(x + 0.06, 0.75), 6);
        }
        for (const x of [2.1, 3.9, 5.5]) P.junta([bi(x, 0.76), bi(x, 1)], false, 1.1);
        P.zona([bi(1.5, -0.02), bi(6.3, -0.02), bi(6.3, 0.07), bi(1.5, 0.07)], '#26282b', 0.4, 0.6);
        P.zona([bi(5.35, 0.07), bi(5.95, 0.07), bi(5.95, 1.02), bi(5.35, 1.02)], acento, 0.45, 0.1);
        P.zona([bi(5.2, 0.07), bi(5.27, 0.07), bi(5.27, 1.02), bi(5.2, 1.02)], filete, 0.45, 0.1);
        // Emblema: un ojo en un rombo, igual visto del derecho o del revés
        const [ex, ey] = bi(3.5, 0.45);
        P.zona(
          [
            [ex - 26, ey],
            [ex, ey - 19],
            [ex + 26, ey],
            [ex, ey + 19],
          ],
          acento,
          0.45,
          0.1,
        );
        P.zona(
          [
            [ex - 17, ey],
            [ex, ey - 11],
            [ex + 17, ey],
            [ex, ey + 11],
          ],
          '#0d0e10',
          0.45,
          0.1,
        );
        P.zona(
          [
            [ex - 5, ey],
            [ex, ey - 9],
            [ex + 5, ey],
            [ex, ey + 9],
          ],
          filete,
          0.45,
          0.1,
        );
        P.registro(...bi(2.4, 0.36), 26, 20, { tono: 0.1, paso: 6 });
        P.registro(...bi(4.6, 0.56), 20, 16, { tono: -0.1, paso: 6 });
        gasta(b * 443, 404, 441, 352);
      }
      // Tomas de aire, derivas y aletas
      P.rect(888, 404, 136, 352, base, 0.5, 0.15);
      astillas(888, 404, 136, 352, 4, 50);
      P.rect(888, 404, 26, 352, acento, 0.45, 0.1);
      for (const y of [470, 540, 610, 690])
        P.junta(
          [
            [914, y],
            [1022, y],
          ],
          false,
          0.8,
        );
      P.junta(
        [
          [960, 404],
          [960, 756],
        ],
        false,
        0.8,
      );
      gasta(888, 404, 136, 352, 0.5);
      P.rect(0, 758, 256, 200, acento, 0.45, 0.1);
      for (const x of [26, 60, 95, 120])
        P.junta(
          [
            [6, 764 + x],
            [256, 764 + x],
          ],
          false,
          0.8,
        );
      P.junta(
        [
          [80, 764],
          [190, 920],
        ],
        false,
        0.8,
      );
      P.junta(
        [
          [130, 764],
          [215, 920],
        ],
        false,
        1,
      );
      P.zona(
        [
          [0, 870],
          [256, 870],
          [256, 880],
          [0, 880],
        ],
        filete,
        0.45,
        0.1,
      );
      gasta(0, 758, 256, 200, 0.6);
      P.rect(258, 758, 200, 200, base, 0.5, 0.15);
      astillas(258, 758, 200, 200, 4, 40);
      P.rect(258, 818, 200, 140, acento, 0.45, 0.1);
      P.rect(258, 814, 200, 4, filete, 0.45, 0.1);
      gasta(258, 758, 200, 200, 0.4);
      if (solo) return P.fin(6);
      // ---- Bombardero ----
      const XB = z => 1028 + (z + 8.75) * PB,
        YB = s => 2 + s * 276;
      P.rect(1026, 0, 1022, 282, base, 0.5, 0.15);
      astillas(1026, 0, 1022, 282, 16, 60);
      for (let z = -7.4; z < 6.6; z += 1.75) {
        P.planchas(XB(z), 0, 1.75 * PB, 282, 70, { tono: 0.1, remache: 5 });
        P.junta(
          [
            [XB(z), 0],
            [XB(z), 282],
          ],
          false,
          0.8,
        );
      }
      // Ventanal de la cabina, compuertas de bombas y franjas
      P.zona(
        [
          [XB(-7.3), 0],
          [XB(-5.3), 0],
          [XB(-5.5), YB(0.17)],
          [XB(-6.7), YB(0.2)],
          [XB(-7.5), YB(0.13)],
        ],
        cristal,
        0.07,
        0.85,
      );
      for (const z of [-6.9, -6.4, -5.9]) P.rect(XB(z), 0, 4, YB(0.19), '#15171a', 0.5, 0.2);
      for (const k of [0, 1]) P.registro(XB(-2.6 + k * 3), YB(0.86), 2.8 * PB, 36, { tono: -0.25, r: 2, paso: 6, f: 1 });
      for (const z of [-4.2, -3.9]) P.rect(XB(z), 0, 9, 282, acento, 0.45, 0.1);
      for (const z of [3.4, 4.4]) P.rejilla(XB(z), YB(0.1), 36, 18, 7);
      gasta(1026, 0, 1022, 282, 2);
      for (const b of [0, 1]) {
        const bi = (x, s) => {
          const w = (x - 2.4) / 10.7;
          return [1030 + (-3.45 + 6.8 * w + (8.7 - 7 * w) * s + 3.9) * PD + b * 508, (x - 2.4) * PD + 290];
        };
        P.rect(1026 + b * 508, 284, 506, 598, base, 0.5, 0.15);
        astillas(1026 + b * 508, 284, 506, 598, 14, 66);
        for (const s of [0.08, 0.28, 0.5, 0.78]) P.junta([bi(2.4, s), bi(13.1, s)], false, 0.8);
        for (let x = 3.2; x < 13; x += 0.95) {
          P.junta([bi(x, 0.08), bi(x, 0.78)], false, 0.7);
          P.remaches(bi(x + 0.08, 0.09), bi(x + 0.08, 0.77), 5);
        }
        for (const x of [4.9, 7.8, 10.6]) P.junta([bi(x, 0.78), bi(x, 1)], false, 1.1);
        P.zona([bi(2.4, -0.02), bi(13.2, -0.02), bi(13.2, 0.08), bi(2.4, 0.08)], '#26282b', 0.4, 0.6);
        for (const x of [9.2, 9.9]) P.zona([bi(x, 0.08), bi(x + 0.4, 0.08), bi(x + 0.4, 1.02), bi(x, 1.02)], acento, 0.45, 0.1);
        if (b) for (const x of [3.6, 6.6]) P.rect(...bi(x - 0.7, 0.7), 100, 76, '#15110e', 0.6, 0.3, 0.7);
        gasta(1026 + b * 508, 284, 506, 598, 1.4);
      }
      P.rect(1026, 884, 196, 140, acento, 0.45, 0.1);
      for (const y of [920, 960, 1000])
        P.junta(
          [
            [1030, y],
            [1220, y],
          ],
          false,
          0.8,
        );
      gasta(1026, 884, 196, 140, 0.4);
      P.rect(1224, 884, 340, 140, base, 0.5, 0.15);
      P.planchas(1224, 884, 340, 140, 60, { tono: 0.14, remache: 5 });
      P.rect(1500, 884, 64, 140, '#3d3530', 0.45, 0.9);
      gasta(1224, 884, 340, 140, 0.5);
      return P.fin(6);
    };
    const lucesC = new Float32Array([0, 1, 1, 0, 5, 1.6, 1, 1]),
      matCaza = matForja(
        pintarCaza({ base: '#565d66', mancha: '#33383f', acento: '#7c1810', filete: '#b9bcc0', cristal: '#2a0705', semilla: 21 }),
        { luces: lucesC, aire: true },
      ),
      matAs = matForja(
        pintarCaza({
          base: '#1e1f23',
          mancha: '#5e0f0b',
          acento: '#8a160d',
          filete: '#b98d36',
          cristal: '#3d2205',
          semilla: 33,
          solo: true,
        }),
        { luces: lucesC, esc: [2, 1], aire: true },
      ),
      // Blindaje de la nodriza: una plancha grande que se repite
      lzNodriza = (() => {
        const P = pintor(1024, 1024, { hex: '#c9cbce', aspero: 0.52, metal: 0.35, semilla: 5 }),
          { az } = P;
        P.planchas(0, 0, 1024, 1024, 230, {
          tono: 0.14,
          remache: 7,
          sigue: (x, y, w, h) => {
            const q = az();
            if (q < 0.4) P.planchas(x, y, w, h, 80, { tono: 0.12, remache: 0, f: 0.6 });
            if (q > 0.84 && w > 60 && h > 40) P.rejilla(x + w * 0.2, y + h * 0.25, w * 0.5, h * 0.4, 8);
            if (q > 0.5 && q < 0.8) P.registro(x + w * 0.2, y + h * 0.2, w * 0.4, h * 0.4, { tono: az(-0.2, 0.2), paso: 6 });
          },
        });
        P.ensucia(0, 0, 1024, 1024, '#14110e', 0.34, 1.6);
        for (let i = 0; i < 160; i++) P.chorreo(az(0, 950), az(0, 1024), az(30, 200), az(2, 9), '#14110e', az(0.1, 0.4));
        P.desconchones(0, 0, 1024, 1024, 90, 2);
        return P.fin(6, true);
      })(),
      chapa = () => matForja(lzNodriza, { luces: new Float32Array([0, 1, 1, 0, 4, 2.4, 1, 1]), aire: true }),
      matMisil = matForja(NAVE.lz, { barniz: 0.5, luces: lucesC, aire: true });
    matCaza.side = matAs.side = T.DoubleSide;
    // Al derribar un caza se parte en dos: un ala por un lado y el resto por otro
    const partir = (g, es) => {
      const n = new T.BufferGeometry(),
        p = g.attributes.position.array,
        ix = g.index.array,
        si = [];
      for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
      for (let i = 0; i < ix.length; i += 3)
        if (es((p[ix[i] * 3] + p[ix[i + 1] * 3] + p[ix[i + 2] * 3]) / 3)) si.push(ix[i], ix[i + 1], ix[i + 2]);
      n.setIndex(si);
      return n;
    };
    const trozosCaza = new Map([geoCaza, geoAs].map(g => [g, [partir(g, x => x > 1.7), partir(g, x => x <= 1.7)]]));
    // Los compañeros llevan la misma nave que el jugador, en azul
    const mAliada = matForja(NAVE.lz, {
        barniz: 0.75,
        tobera: V(NAVE.TOB.x, NAVE.TOB.y, 0.07),
        luces: new Float32Array([0, 4, 0.5, 0, 0.1, 6, 0.8, 0]),
        cambio: 1,
        aire: true,
      }),
      crearAliada = () => {
        const g = new T.Group();
        g.add(new T.Mesh(NAVE.geoNave, mAliada), new T.Mesh(NAVE.geoPiloto, mAliada), new T.Mesh(NAVE.geoVidrio, matVidrio));
        for (const s of [1, -1]) {
          const l = cola(0.42, 4.5, '#2a8cff', 5);
          l.position.set(s * NAVE.TOB.x, NAVE.TOB.y, 5.3);
          g.add(l);
        }
        g.traverse(o => (o.frustumCulled = false));
        return g;
      };
    return { geoCaza, geoAs, geoBomba, geoNodriza, geoLuces, geoMisil, matCaza, matAs, matMisil, trozosCaza, crearAliada, chapa };
  })();
