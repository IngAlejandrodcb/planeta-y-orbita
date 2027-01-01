// ARMAS APOCALÍPTICAS: bombas atómicas (normal, ×10, ×100 y ×10000), lluvia de meteoros y rayo orbital. Sus números están en config/combate.js.
// Todas caen del cielo sobre el punto del suelo al que se apunta.
// No se recargan: se puede lanzar otra mientras la anterior sigue en marcha.
const marcaF = document.createElement('div');
marcaF.className = 'mk en';
marcaF.hidden = true;
$('marcas').append(marcaF);
let mundoF = -1,
  bombas = [], // { p destino, t, k }
  hongos = [], // { p, u, a, b, t, k escala, c números de la bomba, n nubes, dio si ya golpeó al jugador }
  lluvia = [], // { p destino, o origen, d dirección, r cráter, t, h, m malla }
  haz = null, // { p, t, fin, tic, cr, ult }
  destello = 0;
// ---- Modelos ----
const oculto = m => {
  m.visible = false;
  m.traverse(o => (o.frustumCulled = false));
  scene.add(m);
  return m;
};
const mBombas = [...Array(5)].map(() => {
  const g = new T.Group();
  g.add(new T.Mesh(mallaMisil, mat), cola(0.12, 2.4, '#ff8a3c', 4));
  return oculto(g);
});
const matMeteoro = new T.MeshStandardMaterial({
    color: '#2a1c16',
    emissive: '#ff4a12',
    emissiveIntensity: 1.6,
    roughness: 1,
    flatShading: true,
  }),
  mMeteoros = [...Array(COMBATE.finales.meteoros.cantidad * 3)].map(() => {
    const g = new T.Group();
    g.add(new T.Mesh(new T.IcosahedronGeometry(1, 1), matMeteoro), cola(1.25, 14, '#ff5a1a', 2.5), cola(0.7, 8, '#ffd9a0', 4));
    return oculto(g);
  });
const mHaz = ['#ffffff', '#ff5a2a'].map((c, i) => {
  const m = new T.Mesh(cy(1, 1, 1, 24).translate(0, 0.5, 0), brilla(c, i ? 1.6 : 5));
  m.material.side = T.DoubleSide;
  m.material.opacity = i ? 0.35 : 0.9;
  return oculto(m);
});
// Hongo: columna (0), sombrero (1) y polvo a ras de suelo (2)
const nubesH = [...Array(74 * 3)].map((_, j) =>
  ((i, h) => ({
    h,
    m: oculto(new T.Sprite(new T.SpriteMaterial({ map: texHumo, transparent: true, depthWrite: false }))),
    c: i < 20 ? 0 : i < 56 ? 1 : 2,
    a: i * 2.4,
    f: Math.random(),
    g: Math.random(),
  }))(j % 74, (j / 74) | 0),
);
const DURA = 20,
  cFuego = new T.Color(3.2, 1.05, 0.2),
  cHumo = new T.Color('#4b4440'),
  cPolvo = new T.Color();
// ---- Disparo ----
const alPiso = p => {
  const u = up(p);
  return u.multiplyScalar(R + gr0(u));
};
const puntoF = c => {
  const a = apuntar(),
    max = (a.clase == 'nave' && c?.alcance) || COMBATE.alcanceFinal[a.clase];
  return alPiso(a.o.addScaledVector(a.d, alSuelo(a.o, a.d, a.t0, max)));
};
const limpiarF = () => {
  haz = null;
  bombas = [];
  hongos = [];
  lluvia = [];
  destello = 0;
};
const atomica = (k, c) => {
  if (bombas.length >= mBombas.length) return;
  bombas.push({ p: puntoF(c), t: 0, k: c });
  barrido('sine', 420, 880, 1.3, 0.08);
  toast(nombreArma(k) + ' en camino: aléjate' + (c.onda > 2000 ? ' más de ' + km(c.onda) : ''), 3);
};
const LANZAR = {
  meteoros(k) {
    const c = puntoF(),
      u = up(c),
      a = tang(u, V(0.3, 0.8, 0.5)),
      b = V().crossVectors(u, a);
    const libres = mMeteoros.filter(m => !lluvia.some(q => q.m == m)).slice(0, k.cantidad);
    libres.forEach((m, i) => {
      const g = Math.random() * 6.28,
        s = k.zona * Math.sqrt(Math.random()) * (i ? 1 : 0),
        p = alPiso(
          c
            .clone()
            .addScaledVector(a, Math.cos(g) * s)
            .addScaledVector(b, Math.sin(g) * s),
        ),
        o = p.clone().addScaledVector(u, 1500).addScaledVector(a, 800);
      lluvia.push({ p, o, d: p.clone().sub(o).normalize(), r: k.radio * (0.6 + Math.random() * 0.8), t: -i * 0.25, h: 0, m });
    });
    barrido('sawtooth', 50, 160, 2.5, 0.07);
    toast('Lluvia de meteoros: mira al cielo', 3);
  },
  orbital() {
    if (haz) return;
    haz = { p: puntoF(), t: 0, fin: 0, tic: 0, cr: 0, ult: null };
    barrido('sawtooth', 1400, 70, 1, 0.07);
    toast('Rayo orbital: mantén pulsado y muévelo con la mira', 3);
  },
};
// Devuelve lo que falta para poder lanzar otra
const dispararFinal = k => {
  const c = COMBATE.finales[k],
    j = jugador().p;
  if (j.length() - R - gr0(up(j)) > (c.alcance || COMBATE.alcanceFinal.nave)) {
    toast(`Baja a menos de ${km(c.alcance || COMBATE.alcanceFinal.nave)} del suelo para usar esta arma`);
    return 1;
  }
  mundoF = act_;
  LANZAR[k] ? LANZAR[k](c) : atomica(k, c);
  return c.cadencia;
};
const detonar = (p, k) => {
  const u = up(p),
    a = tang(u, V(0.3, 0.8, 0.5)),
    d = jugador().p.distanceTo(p),
    e = k.radio / 90,
    n = [0, 1, 2].find(i => !hongos.some(h => h.n == i)) ?? hongos.shift().n;
  hongos.push({ p, u, a, b: V().crossVectors(u, a), t: 0, k: e, c: k, n, dio: false });
  destello = Math.max(destello, Math.min(1, (3000 * e) / (d + 1)));
  explotar(p.clone().addScaledVector(u, 2), k.radio, k.dano, true);
  estallido(p.clone().addScaledVector(u, k.radio * 0.6), k.radio * 0.8);
  onda(p, k.onda, k.onda / k.velOnda);
  if (e > 10) {
    // La más grande: fogonazo largo, segunda onda y un anillo de explosiones
    if (destello > 0.5) destello = 2;
    onda(p, k.onda * 0.4, (k.onda * 0.6) / k.velOnda);
    for (let i = 0; i < 8; i++) {
      const g = (i / 8) * 2 * Math.PI,
        q = p
          .clone()
          .addScaledVector(a, Math.cos(g) * k.radio * 1.1)
          .addScaledVector(V().crossVectors(u, a), Math.sin(g) * k.radio * 1.1);
      estallido(alPiso(q), k.radio * (0.35 + Math.random() * 0.25));
    }
  }
  barrido('sine', 75 / Math.sqrt(e), 22, 5 * Math.sqrt(e), 0.35);
};
// ---- Simulación ----
const moverFinales = dt => {
  if (mundoF != act_ || gus) return limpiarF();
  for (const b of [...bombas]) {
    if ((b.t += dt) < b.k.caida) continue;
    bombas.splice(bombas.indexOf(b), 1);
    detonar(alPiso(b.p), b.k);
  }
  for (const h of [...hongos]) {
    const k = h.c,
      radio = (h.t += dt) * k.velOnda;
    if (radio < k.onda + 60) {
      for (const o of objetivos()) if (o.p.distanceTo(h.p) < Math.min(radio, k.onda)) o.herir(k.dano);
      const d = jugador().p.distanceTo(h.p);
      if (!h.dio && d < k.onda && d < radio) {
        h.dio = true;
        herirJugador(1.1 * (1 - d / k.onda));
        shake = 1;
        // Las grandes empujan la nave
        if (h.k > 10 && mode == 'nave' && !S.land)
          S.v.addScaledVector(S.p.clone().sub(h.p).normalize().addScaledVector(up(S.p), 0.4), 260 * (1 - d / k.onda));
      }
    }
    if (h.t < 4) shake = Math.max(shake, 0.5 * (1 - h.t / 4) * Math.min(1, (1500 * h.k) / (jugador().p.distanceTo(h.p) + 1)));
    if (h.t > DURA * Math.sqrt(h.k)) hongos.splice(hongos.indexOf(h), 1);
  }
  for (const m of [...lluvia]) {
    if ((m.t += dt) < 0) continue;
    if (m.t >= COMBATE.finales.meteoros.caida) {
      lluvia.splice(lluvia.indexOf(m), 1);
      explotar(alPiso(m.p), m.r, COMBATE.finales.meteoros.dano, true);
    } else if ((m.h -= dt) <= 0) {
      m.h = 0.08;
      humo(m.o.clone().lerp(m.p, m.t / COMBATE.finales.meteoros.caida), m.r * 0.5, 1.1, '#5a4a42');
    }
  }
  if (haz) {
    const k = COMBATE.finales.orbital,
      meta = puntoF().sub(haz.p),
      paso = (mode == 'pie' ? 80 : 450) * dt;
    if (meta.length() > paso) meta.setLength(paso);
    haz.p.copy(alPiso(haz.p.add(meta)));
    haz.t += dt;
    // Dura lo que se mantenga pulsado; un toque corto da poco más de un segundo
    if (!sostiene('orbital') && !key[ACCION.orbital] && haz.t > 1.4) haz.fin += dt;
    if (haz.fin > 0.4 || !puedeDisparar()) haz = null;
    else if (haz.t > 0.7) {
      const u = up(haz.p),
        eje = p => {
          const v = p.clone().sub(haz.p);
          return v.addScaledVector(u, -v.dot(u)).length();
        };
      shake = Math.max(shake, 0.4 * Math.min(1, 200 / (jugador().p.distanceTo(haz.p) + 1)));
      if ((haz.tic -= dt) <= 0) {
        haz.tic = 0.12;
        for (const o of objetivos()) if (eje(o.p) < k.radio * 1.3 + o.r) o.herir(k.dano);
        const j = jugador();
        if (eje(j.p) < k.radio * 0.8 + j.r) herirJugador(0.12);
        esquirlas(haz.p, 7, 16, 0.5, '#ffb35c');
        humo(haz.p, k.radio * 0.8, 1.4, '#5a504a', u.clone().multiplyScalar(14));
      }
      if ((haz.cr -= dt) <= 0 && !(haz.ult && haz.ult.distanceTo(haz.p) < k.radio * 0.7)) {
        haz.cr = 0.35;
        haz.ult = haz.p.clone();
        estallido(haz.p, k.radio * 0.6);
        crater(haz.p, k.radio);
      }
    }
  }
};
// ---- Dibujo ----
const dibujarHongo = i => {
  const h = hongos.find(q => q.n == i),
    nubes = nubesH.filter(n => n.h == i);
  if (!h) {
    for (const n of nubes) n.m.visible = false;
    return;
  }
  const t = h.t / Math.sqrt(h.k),
    alto = 30 + 300 * (1 - Math.exp(-t / 3.5)),
    ancho = 22 + 95 * (1 - Math.exp(-t / 4)),
    fin = 1 - ss(DURA * 0.6, DURA, t),
    luz = 1 - U.lamp.value * 0.8;
  cPolvo.set(BD[act_].polvo);
  for (const n of nubes) {
    let y, r, s, op, calor;
    if (n.c == 0) {
      y = n.f * alto;
      r = 8 + 14 * n.g + 18 * (1 - n.f) ** 3;
      s = 44 + 20 * n.g;
      op = 0.8;
      calor = 1 - ss(0.5, 6, t + (1 - n.f) * 2);
    } else if (n.c == 1) {
      // El sombrero gira sobre sí mismo como un anillo de humo
      const g = n.f * 6.28 - t * 0.9 * Math.exp(-t / 9);
      r = ancho * (0.62 + 0.38 * Math.cos(g)) * (0.5 + 0.5 * Math.sqrt(n.g));
      y = alto + ancho * 0.36 * Math.sin(g);
      s = 50 + ancho * 0.42;
      op = 0.85;
      calor = 1 - ss(1, 8, t + 1.5 * Math.sin(g));
    } else {
      r = 40 + 330 * (1 - Math.exp(-t / 2.5)) * (0.75 + 0.25 * n.g);
      y = 10;
      s = 50 + 70 * (1 - Math.exp(-t / 3));
      op = 0.55 * (1 - ss(4, 11, t));
      calor = 0;
    }
    n.m.visible = true;
    n.m.position
      .copy(h.p)
      .addScaledVector(h.u, y * h.k)
      .addScaledVector(h.a, Math.cos(n.a) * r * h.k)
      .addScaledVector(h.b, Math.sin(n.a) * r * h.k)
      .sub(C);
    n.m.scale.setScalar(s * h.k);
    n.m.material.color
      .copy(n.c == 2 ? cPolvo : cHumo)
      .multiplyScalar(luz)
      .lerp(cFuego, calor);
    n.m.material.opacity = op * fin * Math.min(1, t * 3);
  }
};
modulo({
  simular: moverFinales,
  dibujar(dt, t) {
    const ade = V(0, 0, -1),
      k = COMBATE.finales;
    mBombas.forEach((m, i) => {
      const b = bombas[i];
      m.visible = !!b;
      if (!b) return;
      const u = up(b.p);
      m.position
        .copy(b.p)
        .addScaledVector(u, 1400 * Math.sqrt(b.k.radio / 90) * (1 - b.t / b.k.caida))
        .sub(C);
      m.scale.setScalar(11 * (b.k.radio / 90));
      m.quaternion.setFromUnitVectors(ade, u.negate());
    });
    for (const m of mMeteoros) m.visible = false;
    for (const m of lluvia) {
      if (m.t < 0) continue;
      m.m.visible = true;
      m.m.position
        .copy(m.o)
        .lerp(m.p, m.t / k.meteoros.caida)
        .sub(C);
      m.m.quaternion.setFromUnitVectors(ade, m.d);
      m.m.scale.setScalar(m.r * 0.4);
    }
    mHaz.forEach((m, i) => {
      m.visible = !!haz;
      if (!haz) return;
      // Primero un hilo de luz que marca el sitio y después toda la potencia
      const f = ss(0.5, 0.9, haz.t) * (1 - haz.fin / 0.4),
        r = (0.4 + k.orbital.radio * (i ? 0.95 : 0.4) * f) * (1 + (calm ? 0 : 0.08 * Math.sin(t * 45 + i)));
      m.position.copy(haz.p).addScaledVector(up(haz.p), -4).sub(C);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), up(haz.p));
      m.scale.set(r, 12000, r);
    });
    for (const i of [0, 1, 2]) dibujarHongo(i);
    if (play) destello = Math.max(0, destello - dt * 0.7);
    $('destello').style.opacity = calm ? destello * 0.25 : destello;
    const b = bombas[0];
    if (b && ready) mark(marcaF, b.p, 'Impacto en ' + Math.ceil(b.k.caida - b.t) + ' s');
    else marcaF.hidden = true;
  },
  // Teclas directas, sin elegir el arma antes
  accion(c) {
    const k = ['nuclear', 'meteoros', 'orbital'].find(f => ACCION[f] == c);
    if (!k) return;
    if (puedeDisparar()) dispararFinal(k);
    else toast(cru || gus ? 'No se puede disparar durante el viaje' : 'Despega para usar las armas de la nave');
  },
  reiniciar: limpiarF,
});
