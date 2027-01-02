// ARMAS APOCALÍPTICAS: bombas atómicas (×10, ×100 y ×10000), lluvia de meteoros y rayo orbital. Sus números están en config/combate.js.
// Todas caen del cielo sobre el punto del suelo al que se apunta. Los meteoros, si se apunta a un enemigo, lo persiguen.
// No se recargan: se puede lanzar otra mientras la anterior sigue en marcha.
const marcaF = document.createElement('div');
marcaF.className = 'mk en';
marcaF.hidden = true;
$('marcas').append(marcaF);
let mundoF = -1,
  bombas = [], // { p destino, t, k }
  hongos = [], // { p, u, a, b, t, k escala, c números de la bomba, n nubes, dio si ya golpeó al jugador }
  lluvia = [], // meteoros en el aire: { p destino, o origen, d dirección, r radio, g si es grande, t, h, dur; si va a por un enemigo: e enemigo, off de dónde viene respecto a él }
  tormenta = null, // la lluvia en marcha: { c centro, quedan, h, e enemigo señalado }
  golpesM = [], // fogonazos de los meteoros pequeños: { p, r, t }
  ruidoM = 0,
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
  // Roca, llama ancha y llama clara: miles de meteoros en tres mallas
  MAXM = 2000,
  MAXG = 240,
  enjambreM = (g, m, n) => {
    const q = new T.InstancedMesh(g, m, n);
    q.frustumCulled = false;
    q.count = 0;
    scene.add(q);
    return q;
  },
  colasM = [cola(1.25, 14, '#ff5a1a', 2.5), cola(0.7, 8, '#ffd9a0', 4)],
  mMeteoros = [
    enjambreM(new T.IcosahedronGeometry(1, 1), matMeteoro, 60),
    ...colasM.map(c => enjambreM(c.geometry, c.material, 60)),
    // Los pequeños son una sola punta de fuego de pocos triángulos: caben miles
    enjambreM(new T.ConeGeometry(0.9, 9, 4, 1, true).rotateX(Math.PI / 2).translate(0, 0, 3.5), brilla('#ff8a3a', 3.2), MAXM),
  ],
  mGolpes = enjambreM(new T.IcosahedronGeometry(1, 1), brilla('#ffffff', 1), MAXG);
mGolpes.setColorAt(0, new T.Color());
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
  cPolvo = new T.Color(),
  cGolpe = new T.Color();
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
  golpesM = [];
  tormenta = null;
  destello = 0;
};
const atomica = (k, c) => {
  if (bombas.length >= mBombas.length) return;
  bombas.push({ p: puntoF(c), t: 0, k: c });
  barrido('sine', 420, 880, 1.3, 0.08);
  toast(nombreArma(k) + ' en camino: aléjate' + (c.onda > 2000 ? ' más de ' + km(c.onda) : ''), 3);
};
// El enemigo que se señala para los meteoros, o nada si se apunta al suelo
const senalado = () => {
  const a = apuntar();
  return fijar(a, COMBATE.finales.meteoros.ayuda, alcanceMisil(a));
};
const LANZAR = {
  // Si ya está lloviendo, la tormenta se muda a donde apuntas y vuelve a empezar
  meteoros(k) {
    const nueva = !tormenta;
    const e = senalado();
    tormenta = { c: e ? alPiso(e.p) : puntoF(), quedan: k.cantidad, h: 0, e, guiada: !!e, i: 0 };
    if (!nueva) return;
    barrido('sawtooth', 50, 160, 2.5, 0.07);
    toast(e ? 'Lluvia de meteoros sobre el enemigo' : 'Lluvia de meteoros ×1000: mira al cielo', 3);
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
  if (!(k == 'meteoros' && senalado()) && j.length() - R - gr0(up(j)) > (c.alcance || COMBATE.alcanceFinal.nave)) {
    toast(`Baja a menos de ${km(c.alcance || COMBATE.alcanceFinal.nave)} del suelo para usar esta arma`);
    return 1;
  }
  disparoPie(1);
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
// Enemigo al que mandar el siguiente meteoro: el señalado y, cuando ya le caen bastantes, los que tenga cerca
const presaMeteoro = k => {
  const q = tormenta,
    l = objetivos().filter(o => o.vivo() && !cohetes.includes(o));
  if (!l.includes(q.e)) {
    const c = q.pos || q.c;
    q.e = l.filter(o => o.p.distanceTo(c) < k.salta).sort((a, b) => a.p.distanceTo(c) - b.p.distanceTo(c))[0] || null;
  }
  if (!q.e) return null;
  q.pos = q.e.p.clone();
  const falta = o => lluvia.filter(m => m.e == o).length * k.dano < o.hp;
  return [q.e, ...l.filter(o => o != q.e && o.p.distanceTo(q.pos) < k.salta)].find(falta) || null;
};
const moverMeteoros = dt => {
  const k = COMBATE.finales.meteoros;
  ruidoM -= dt;
  if (tormenta) {
    if (tormenta.guiada) {
      const e = tormenta.e;
      if (e?.vivo()) tormenta.c = alPiso(e.p.clone().addScaledVector(e.v || V(), k.caida * 0.8));
    }
    const u = up(tormenta.c),
      a = tang(u, V(0.3, 0.8, 0.5)),
      b = V().crossVectors(u, a);
    for (tormenta.h += dt * k.tasa; tormenta.h >= 1 && tormenta.quedan > 0; tormenta.h--) {
      // El primero cae justo donde se apunta y es grande
      if (tormenta.guiada && ++tormenta.i % k.guiados == 0 && lluvia.length < MAXM) {
        const e = presaMeteoro(k);
        if (e) {
          const off = up(e.p)
            .multiplyScalar(1300)
            .addScaledVector(a, 700)
            .addScaledVector(b, (Math.random() - 0.5) * 900);
          tormenta.quedan--;
          lluvia.push({
            p: e.p.clone(),
            o: e.p.clone().add(off),
            d: off.clone().negate().normalize(),
            r: k.radio * (0.9 + Math.random() * 0.6),
            g: false,
            t: 0,
            h: 0,
            dur: k.caidaGuiado,
            e,
            off,
          });
          continue;
        }
      }
      const primero = !tormenta.guiada && tormenta.quedan == k.cantidad,
        g = primero || tormenta.quedan % k.grandes == 0,
        ang = Math.random() * 6.28,
        s = primero ? 0 : k.zona * Math.sqrt(Math.random()),
        p = alPiso(
          tormenta.c
            .clone()
            .addScaledVector(a, Math.cos(ang) * s)
            .addScaledVector(b, Math.sin(ang) * s),
        ),
        o = p.clone().addScaledVector(u, 2400).addScaledVector(a, 1300);
      tormenta.quedan--;
      if (lluvia.length >= MAXM) continue;
      const r = g ? k.radioG[0] + Math.random() * (k.radioG[1] - k.radioG[0]) : k.radio * (0.5 + Math.random());
      lluvia.push({ p, o, d: p.clone().sub(o).normalize(), r, g, t: 0, h: 0, dur: k.caida });
    }
    if (tormenta.quedan <= 0) tormenta = null;
  }
  const caen = [];
  lluvia = lluvia.filter(m => {
    // Los guiados se mueven con su enemigo: no fallan
    if (m.e) {
      if (m.e.vivo()) m.p.copy(m.e.p);
      else m.p.addScaledVector(m.e.v || V(), dt);
      m.o.copy(m.p).add(m.off);
    }
    if ((m.t += dt) >= m.dur) caen.push(m);
    else if (m.g && (m.h -= dt) <= 0) {
      m.h = 0.1;
      humo(m.o.clone().lerp(m.p, m.t / m.dur), m.r * 0.5, 1.1, '#5a4a42');
    }
    return m.t < m.dur;
  });
  if (!caen.length) return;
  const l = objetivos(),
    j = jugador();
  for (const m of caen) {
    if (m.e) {
      estallido(m.p, m.r, m.e.v);
      if (m.e.vivo()) {
        tocado = 1;
        m.e.herir(k.dano);
      }
      continue;
    }
    const p = alPiso(m.p);
    if (m.g) {
      explotar(p, m.r, k.dano * 2, true, false, null, 1);
      continue;
    }
    // Los pequeños hacen daño y levantan polvo, sin cráter
    for (const o of l) if (o.p.distanceTo(p) - o.r < m.r * 1.5) o.herir(k.dano);
    const d = j.p.distanceTo(p) - j.r;
    if (d < m.r) herirJugador(0.25 * (1 - Math.max(0, d) / m.r));
    golpesM.push({ p, r: m.r, t: 0 });
    if (golpesM.length > MAXG) golpesM.shift();
    if (ruidoM <= 0) {
      ruidoM = 0.13;
      ruidoExplosion(d, m.r);
    }
    // El polvo y las chispas, solo en unos 80 golpes por segundo
    if (Math.random() > 80 / k.tasa) continue;
    esquirlas(p, calm ? 1 : 4, 16, 0.5, '#ffb35c');
    if (Math.random() < 0.35) humo(p, m.r, 1.2, BD[act_].polvo);
  }
};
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
      // El frente de la onda arrastra lo que va alcanzando
      for (const c of cuerpos) {
        const d = c.p.distanceTo(h.p);
        if (c.onda == h || d > radio || d > k.onda) continue;
        c.onda = h;
        const f = (90 * (1 - d / k.onda) ** 2 * Math.sqrt(h.k)) / (1 + c.r * 0.4);
        golpear(
          c,
          c.p.clone().addScaledVector(up(c.p), -c.r),
          c.p
            .clone()
            .sub(h.p)
            .normalize()
            .addScaledVector(up(c.p), 0.4)
            .multiplyScalar(f / c.im),
        );
      }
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
  moverMeteoros(dt);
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
    const m4 = new T.Matrix4(),
      q4 = new T.Quaternion(),
      e3 = V();
    const nM = [0, 0];
    lluvia.forEach(m => {
      m4.compose(
        m.o
          .clone()
          .lerp(m.p, m.t / m.dur)
          .sub(C),
        q4.setFromUnitVectors(ade, m.d),
        e3.setScalar(m.r * 0.4),
      );
      const i = nM[+m.g]++;
      if (!m.g) mMeteoros[3].setMatrixAt(i, m4);
      else if (i < 60) for (const q of mMeteoros.slice(0, 3)) q.setMatrixAt(i, m4);
    });
    mMeteoros.forEach((q, i) => {
      q.count = i == 3 ? nM[0] : Math.min(60, nM[1]);
      q.visible = q.count > 0;
      if (q.visible) q.instanceMatrix.needsUpdate = true;
    });
    golpesM = golpesM.filter(g => (g.t += play ? dt : 0) < 0.45);
    golpesM.forEach((g, i) => {
      const f = g.t / 0.45;
      mGolpes.setMatrixAt(i, m4.compose(g.p.clone().sub(C), q4.identity(), e3.setScalar(g.r * (0.3 + 0.8 * Math.sqrt(f)))));
      mGolpes.setColorAt(i, cGolpe.setRGB(5, 1.9, 0.4).multiplyScalar((1 - f) ** 2));
    });
    mGolpes.count = golpesM.length;
    mGolpes.instanceMatrix.needsUpdate = mGolpes.instanceColor.needsUpdate = true;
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
    const k = ['meteoros', 'orbital'].find(f => ACCION[f] == c);
    if (!k) return;
    if (puedeDisparar()) dispararFinal(k);
    else toast(cru || gus ? 'No se puede disparar durante el viaje' : 'Despega para usar las armas de la nave');
  },
  reiniciar: limpiarF,
});
