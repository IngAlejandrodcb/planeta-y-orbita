// NAVES DE COMBATE: caza, as, bombardero y nodriza enemigos, y los compañeros del jugador. El morro mira a -z.
const { geoCaza, geoAs, geoBomba, geoNodriza, geoLuces, matCaza, matAs, trozosCaza, crearAliada } = (() => {
  const H = Math.PI / 2,
    CASCO = '#3b414c',
    OSCURO = '#23272f',
    ROJO = '#a3211a',
    NEGRO = '#111318',
    // Plancha con forma: puntos [x, z] vistos desde arriba
    plancha = (pts, grosor) =>
      new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), {
        depth: grosor,
        bevelSize: 0.05,
        bevelThickness: 0.05,
        bevelSegments: 1,
      })
        .rotateX(H)
        .translate(0, grosor / 2, 0),
    fuselaje = (pts, lados = 20) =>
      new T.LatheGeometry(
        pts.map(p => new T.Vector2(...p)),
        lados,
      ).rotateX(H),
    ambos = f => [1, -1].flatMap(f);
  const ala = plancha(
      [
        [0, -1.4],
        [5.9, -3.4],
        [6.4, -3.3],
        [6.1, -1.9],
        [2.6, 2.2],
        [0, 3.6],
      ],
      0.13,
    ),
    aleta = plancha(
      [
        [0, 0],
        [2.1, 1.3],
        [2.2, 2.2],
        [0, 2.1],
      ],
      0.1,
    ),
    cuerpo = fuselaje([
      [0, -7.6],
      [0.16, -7.2],
      [0.5, -5.4],
      [0.92, -2.8],
      [1.12, 0],
      [1.05, 3],
      [0.8, 4.9],
      [0, 5],
    ]);
  const partesCaza = [
    [cuerpo, CASCO, 0, 0, 0, 0, 0, 0, 1, 0.72, 1],
    [sp(0.55, 18, 12), '#5c0f0a', 0, 0.58, -2.3, 0.12, 0, 0, 0.85, 0.7, 2.3],
    [bx(0.34, 0.5, 5.2), OSCURO, 0, 0.72, 1.6],
    ...ambos(s => [
      [ala, CASCO, s * 0.7, -0.05, 0.6, 0, 0, s * -0.07, s],
      [
        plancha(
          [
            [0, 0],
            [1.5, 0.5],
            [1.5, 1],
            [0, 1.2],
          ],
          0.08,
        ),
        ROJO,
        s * 0.55,
        0.05,
        -4.9,
        0,
        0,
        0,
        s,
      ],
      [bx(1.1, 0.03, 3.1), ROJO, s * 4.1, -0.17, -0.7, 0, s * 0.62, s * -0.07],
      [aleta, ROJO, s * 1.15, 0.35, 2.7, 0, 0, s * 1.15, s],
      [bx(0.75, 0.85, 3.2), OSCURO, s * 1.2, -0.05, 0.9],
      [bx(0.6, 0.66, 0.2), NEGRO, s * 1.2, -0.05, -0.75],
      [cy(0.58, 0.68, 2.4, 18), OSCURO, s * 0.95, 0, 4, H],
      [cy(0.7, 0.56, 0.7, 18), NEGRO, s * 0.95, 0, 5.3, H],
      [cy(0.09, 0.12, 3.4, 10), NEGRO, s * 6.3, -0.5, -3.9, H],
      [bx(0.34, 0.3, 2), OSCURO, s * 6.3, -0.48, -2.3],
      [cy(0.16, 0.16, 2.2, 10), '#c9ccd2', s * 3.2, -0.5, 0.2, H],
      [new T.ConeGeometry(0.16, 0.5, 10), ROJO, s * 3.2, -0.5, -1.15, -H],
    ]),
  ];
  const geoCaza = geo(partesCaza),
    geoAs = geo([
      ...partesCaza,
      ...ambos(s => [
        [ala, ROJO, s * 0.6, -0.45, 1.6, 0, 0, s * -0.55, s * 0.8, 1, 0.8],
        [aleta, OSCURO, s * 0.4, 0.7, 1.5, 0, 0, s * 1.4, s * 1.3, 1, 1.3],
      ]),
      [new T.ConeGeometry(0.12, 2.6, 8), '#d8b25a', 0, 0, -8.6, -H],
    ]);
  // Bombardero: un ala volante con torretas y cuatro motores
  const geoBomba = geo([
    [
      plancha(
        [
          [0, -7],
          [1.6, -6.2],
          [3, -3],
          [13, 3.4],
          [13.4, 5],
          [4.5, 5.2],
          [3, 7],
          [0, 7],
        ],
        0.9,
      ),
      CASCO,
      0,
      0.3,
      0,
    ],
    [
      plancha(
        [
          [0, -7],
          [1.6, -6.2],
          [3, -3],
          [13, 3.4],
          [13.4, 5],
          [4.5, 5.2],
          [3, 7],
          [0, 7],
        ],
        0.9,
      ),
      CASCO,
      0,
      0.3,
      0,
      0,
      0,
      0,
      -1,
    ],
    [
      fuselaje(
        [
          [0, -8.6],
          [0.7, -8],
          [1.5, -5],
          [1.9, 0],
          [1.6, 5],
          [0.9, 7.6],
          [0, 7.8],
        ],
        28,
      ),
      OSCURO,
      0,
      0.4,
      0,
      0,
      0,
      0,
      1,
      0.8,
      1,
    ],
    [sp(0.9, 20, 12), '#5c0f0a', 0, 1.4, -5.1, 0.2, 0, 0, 1, 0.6, 1.9],
    [sp(0.9, 18, 10), ROJO, 0, 1.9, 2.6],
    [sp(0.9, 18, 10), ROJO, 0, -1.2, 0.5],
    ...[0.24, -0.24].flatMap(x => [
      [cy(0.09, 0.09, 2, 8), NEGRO, x, 2.1, 3.9, H],
      [cy(0.09, 0.09, 2, 8), NEGRO, x, -1.4, -0.8, H],
    ]),
    ...ambos(s => [
      ...[3.6, 6.6].flatMap(x => [
        [cy(0.75, 0.9, 4.2, 18), OSCURO, s * x, 0.3, 3.4, H],
        [cy(0.92, 0.7, 0.8, 18), NEGRO, s * x, 0.3, 5.7, H],
        [cy(0.62, 0.62, 0.3, 18), NEGRO, s * x, 0.3, 1.25, H],
      ]),
      [aleta, ROJO, s * 12.6, 0.3, 3, 0, 0, s * 1.5, s * 1.3, 1, 1.1],
      [bx(5.6, 0.04, 0.7), ROJO, s * 8.4, 0.4, 2.4, 0, s * -0.57],
      ...[1.4, 2.5, 4.6].map(x => [cap(0.24, 1.7), '#8a8f98', s * x, -0.7, 0.9, H]),
    ]),
  ]);
  // Nodriza: casco escalonado, hangares, torretas y cientos de piezas pequeñas que dan la escala
  let sem = 7;
  const az = (a, b) => a + ((sem = (sem * 16807) % 2147483647) / 2147483647) * (b - a),
    gris = ['#2b2f38', '#3a3f4a', '#333843', '#454b57', '#262a32'],
    relieve = [],
    ventanas = [];
  for (let i = 0; i < 330; i++) {
    const s = i % 2 ? 1 : -1,
      z = az(-44, 46),
      h = az(0.3, 1.6),
      q = i % 5;
    if (q < 2) relieve.push([bx(az(0.8, 3.4), h, az(1, 6)), gris[i % 5], s * az(1, 11), 5 + h / 2, z]);
    else if (q == 2) relieve.push([bx(h, az(0.6, 2.4), az(1, 7)), gris[i % 5], s * (12 + h / 2), az(-4, 4), z]);
    else if (q == 3) relieve.push([bx(az(1.5, 7), h * 0.7, az(1, 5)), gris[i % 5], s * az(14, 34), 1 + h * 0.35, az(5, 36)]);
    else relieve.push([bx(az(1, 5), h, az(1, 8)), gris[i % 5], s * az(1, 10), -5 - h / 2, z]);
  }
  for (let i = 0; i < 260; i++) {
    const s = i % 2 ? 1 : -1;
    ventanas.push(
      i % 4
        ? [bx(0.1, 0.22, az(0.3, 1.2)), '#fff', s * 12.06, Math.round(az(-3, 4)) + 0.4, az(-46, 46)]
        : i % 8
          ? [bx(0.1, 0.25, az(0.3, 0.9)), '#fff', s * 6.56, 8 + Math.round(az(-2, 3)), az(5, 23)]
          : [bx(az(0.4, 1.4), 0.22, 0.1), '#fff', az(-6, 6), 8 + Math.round(az(-1, 3)), 3.95],
    );
  }
  const torre = (x, y, z) => [
      [cy(1.5, 1.9, 1.2, 14), '#8b1d18', x, y, z],
      [cy(0.25, 0.3, 4.6, 8), '#16181d', x + 0.5, y + 0.9, z - 2.2, H],
      [cy(0.25, 0.3, 4.6, 8), '#16181d', x - 0.5, y + 0.9, z - 2.2, H],
    ],
    geoNodriza = geo([
      [bx(24, 10, 96), '#2b2f38'],
      [new T.ConeGeometry(13, 44, 4).rotateY(Math.PI / 4), '#3a3f4a', 0, 0, -70, -H, 0, 0, 1.2, 1, 0.5],
      [
        plancha(
          [
            [0, -14],
            [37, 14],
            [37, 36],
            [0, 40],
          ],
          3.6,
        ),
        '#3a3f4a',
        0,
        -1,
        0,
      ],
      [
        plancha(
          [
            [0, -14],
            [37, 14],
            [37, 36],
            [0, 40],
          ],
          3.6,
        ),
        '#3a3f4a',
        0,
        -1,
        0,
        0,
        0,
        0,
        -1,
      ],
      [bx(46, 5, 22), '#2b2f38', 0, 0, -14],
      [bx(13, 9, 20), '#4d535f', 0, 9, 14],
      [bx(17, 2.4, 8), '#3a3f4a', 0, 14.2, 11],
      [bx(9, 5, 10), '#8b1d18', 0, 15.5, 11],
      [cy(0.4, 0.8, 16, 6), '#5a606c', 2, 24, 15],
      [cy(0.25, 0.5, 11, 6), '#5a606c', -2.5, 21, 13],
      [cy(3.4, 3.4, 0.5, 20), '#5a606c', -2.5, 20, 17, 0.9],
      ...ambos(s => [
        [bx(2, 12, 18), '#8b1d18', s * 36, 4, 24],
        [bx(6, 3, 70), '#1a1d23', s * 9, 6, 0],
        [bx(13, 2.2, 0.4), '#0a0b0e', s * 27, -1.1, 14],
        ...torre(s * 9, 8, -30),
        ...torre(s * 9, 8, 30),
        ...torre(s * 28, 1.4, 24),
        [cy(5, 6, 16, 24), '#16181d', s * 24, -1, 42, H],
        [cy(5, 6, 16, 24), '#16181d', s * 9, -1, 52, H],
        [cy(6.3, 6.3, 2, 24), '#3a3f4a', s * 24, -1, 38, H],
        [cy(6.3, 6.3, 2, 24), '#3a3f4a', s * 9, -1, 48, H],
      ]),
      // Cañón principal, bajo el morro
      [cy(2.4, 3.2, 46, 20), '#16181d', 0, -6.5, -56, H],
      [cy(3.6, 3.6, 3, 20), '#8b1d18', 0, -6.5, -60, H],
      [cy(3.2, 3.2, 3, 20), '#5a606c', 0, -6.5, -74, H],
      ...relieve,
    ]),
    geoLuces = geo(ventanas);
  const matCaza = chapa(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55, emissive: '#1a0403' }),
    ),
    matAs = chapa(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.6, emissive: '#2e0503' }));
  matCaza.side = matAs.side = T.DoubleSide;
  // Al derribar un caza se parte en dos: un ala por un lado y el resto por otro
  const partir = (g, es) => {
    const n = new T.BufferGeometry(),
      p = g.attributes.position.array,
      si = [];
    for (let i = 0; i < p.length; i += 9) if (es((p[i] + p[i + 3] + p[i + 6]) / 3)) si.push(i);
    for (const k of ['position', 'normal', 'color']) {
      const a = g.attributes[k].array;
      n.setAttribute(
        k,
        new T.Float32BufferAttribute(
          si.flatMap(i => [...a.subarray(i, i + 9)]),
          3,
        ),
      );
    }
    return n;
  };
  const trozosCaza = new Map([geoCaza, geoAs].map(g => [g, [partir(g, x => x > 1.7), partir(g, x => x <= 1.7)]]));
  // Los compañeros llevan la nave del jugador con las marcas en azul
  const gA = ship.children[0].geometry.clone(),
    cA = gA.attributes.color,
    nar = new T.Color(O),
    azul = new T.Color('#1f7bff');
  for (let i = 0; i < cA.count; i++)
    if (Math.abs(cA.getX(i) - nar.r) + Math.abs(cA.getY(i) - nar.g) < 0.02) cA.setXYZ(i, azul.r, azul.g, azul.b);
  const crearAliada = () => {
    const g = new T.Group();
    g.add(new T.Mesh(gA, sm), new T.Mesh(ship.children[1].geometry, cristal));
    for (const x of [1.75, -1.75]) {
      const l = cola(0.42, 4.5, '#2a8cff', 5);
      l.position.set(x, 0.15, 5.1);
      g.add(l);
    }
    g.traverse(o => (o.frustumCulled = false));
    return g;
  };
  return { geoCaza, geoAs, geoBomba, geoNodriza, geoLuces, matCaza, matAs, trozosCaza, crearAliada };
})();
