// ARMAS: selección de arma, láser y misiles del jugador, a pie y en la nave. Sin recargas: se mantienen pulsadas para seguir disparando.
// Las bombas, los meteoros y el rayo orbital están en apocalipsis.js. La lista de armas, en config/combate.js.
const apuntar = () => {
  if (mode == 'pie') {
    const u = up(P.p);
    return {
      clase: 'pie',
      o: C.clone(),
      d: V(0, 0, -1).applyQuaternion(cq),
      t0: first ? 0.6 : 5,
      boca: bocaPie(),
      base: V(),
    };
  }
  return { clase: 'nave', o: S.p.clone(), d: V(0, 0, -1).applyQuaternion(S.q), t0: 7, boca: null, base: S.v.clone() };
};
// Distancia hasta el suelo siguiendo una línea
const alSuelo = (o, d, t, max) => {
  for (let i = 0; i < 110 && t < max; i++) {
    const p = o.clone().addScaledVector(d, t),
      l = p.length(),
      h = l - R - (l > R + 12000 ? 9000 : gr0(p.divideScalar(l)));
    if (h < 0.15) return t;
    t += Math.max(0.5 + t * 0.004, h * 0.5);
  }
  return max;
};
// El enemigo más centrado dentro de un cono (ángulo en radianes)
const fijar = (a, cono, max) => {
  let b = null;
  for (const o of objetivos()) {
    const v = o.p.clone().sub(a.o),
      l = v.length();
    if (l > max || l < 1) continue;
    const ang = Math.acos(Math.min(1, v.dot(a.d) / l)) - o.r / l;
    if (ang < cono) {
      cono = ang;
      b = o;
    }
  }
  return b;
};
const TAM = [[3, 1.8], [3.6, 2], [0.3, 0.9], [1.4, 0.7], [1.2, 0.8], null, [0.6, 1]],
  golpes = new Map();
const rayos = [...Array(16)].map(() => ({ t: 9, a: V(), b: V(), g: 1 })),
  rayasL = trazos(32, 'PAREJO');
let espL = 0,
  espM = 0,
  espF = 0,
  iR = 0,
  pedido = false, // un toque corto también dispara
  tocado = 0,
  fijo = null;
const laser = () => {
  const a = apuntar(),
    k = COMBATE.laser[a.clase],
    f = fijar(a, k.ayuda, k.alcance);
  if (f) a.d.copy(f.p).sub(a.o).normalize();
  let t = alSuelo(a.o, a.d, a.t0, k.alcance),
    suelo = t < k.alcance,
    da = null,
    pl = null;
  const toca = (p, r) => {
    const v = p.clone().sub(a.o),
      c = v.dot(a.d);
    return c > a.t0 - r && c < t && v.addScaledVector(a.d, -c).lengthSq() < r * r ? c : 0;
  };
  for (const o of objetivos()) {
    const c = toca(o.p, o.r * 1.15);
    if (c) ((t = c), (da = o));
  }
  for (const c of plantas) {
    const z = TAM[c[0]];
    if (!z || rotas.has(c.k) || minadas.has(c.k)) continue;
    const q = toca(c[1].clone().addScaledVector(up(c[1]), z[0] * c[3]), z[1] * c[3]);
    if (q) ((t = q), (da = null), (pl = c));
  }
  // Lo que haya suelto por medio sale empujado
  const cu = darCuerpo(a.o, a.d, t);
  if (cu) ((t = cu), (da = pl = null), (suelo = true));
  const fin = a.o.clone().addScaledVector(a.d, t),
    ref = jugador().p;
  // En la nave disparan las dos alas a la vez
  for (const boca of a.boca ? [a.boca] : [1, -1].map(x => a.o.clone().add(V(5.4 * x, -0.2, 0.5).applyQuaternion(S.q)))) {
    if (a.clase == 'nave') {
      trazar(boca, fin, a.base, enFuria() ? 'furia' : 'jugador', enFuria() ? 0.3 : 0.13);
      continue;
    }
    const r = rayos[iR++ % rayos.length];
    r.t = 0;
    r.a.subVectors(boca, ref);
    r.b.subVectors(fin, ref);
    r.g = 0.03;
  }
  disparoPie(0.45);
  ruidoLaser();
  if (da) {
    tocado = 1;
    da.herir(k.dano * (enFuria() ? LOCO.furia.laser : 1));
    if (enFuria() && da.nave) chispazo(da);
    esquirlas(fin, 4, 4, 0.1, '#ffd08a', da.v);
  } else if (pl) {
    const n = (golpes.get(pl.k) || 0) + k.dano;
    golpes.set(pl.k, n);
    esquirlas(fin, 4, 4, 0.1, pl[0] < 2 || pl[0] == 3 ? '#4f7a35' : '#9a938c');
    if (n >= (pl[0] == 6 ? 5 : 3)) {
      golpes.delete(pl.k);
      if (pl[0] == 6) cobrarVeta(pl);
      else {
        rotas.add(pl.k);
        arrancar(pl, a.o, 2.5);
      }
      esquirlas(fin, 16, 6, 0.25 * pl[3], pl[0] < 2 || pl[0] == 3 ? '#3d6b24' : '#8d867f');
      humo(fin, 2 * pl[3], 0.8, '#8a8078');
      vk = '';
    }
  } else if (suelo) {
    esquirlas(fin, 3, 3, 0.08, BD[act_].polvo);
    if (Math.random() < 0.4) humo(fin, a.clase == 'pie' ? 0.6 : 2.5, 0.6, BD[act_].polvo);
  }
};
const mallaMisil = geo([
    [cy(0.09, 0.09, 0.9, 8), W, 0, 0, 0, Math.PI / 2],
    [new T.ConeGeometry(0.09, 0.28, 8), O, 0, 0, -0.59, -Math.PI / 2],
    [bx(0.5, 0.03, 0.2), O, 0, 0, 0.36],
    [bx(0.03, 0.5, 0.2), O, 0, 0, 0.36],
  ]),
  misiles = [];
const soltarMisil = (a, k, o, punto, lado = V()) => {
  const m = new T.Mesh(mallaMisil, mat),
    nave = a.clase == 'nave';
  m.scale.setScalar((nave ? 3.2 : 1) * (k.radio < 10 && nave ? 0.6 : 1));
  m.frustumCulled = false;
  m.add(cola(0.1, 1.6, '#ff8a3c', 5));
  scene.add(m);
  misiles.push({
    m,
    p: a.boca ? a.boca.clone() : a.o.clone().add(V(0, -1.6, -2).applyQuaternion(S.q)),
    v: a.base
      .clone()
      .addScaledVector(a.d, k.vel * 0.3)
      .addScaledVector(lado, k.vel * 0.45),
    base: a.base,
    vel: k.vel + Math.max(0, a.base.dot(a.d)),
    k,
    t: 0,
    h: 0,
    o,
    punto,
    e: estela('#ff9a4a', 4, nave ? 0.7 : 0.1, 0.14, nave ? 4.5 : 2.6, 0.6),
  });
};
// Sin enemigo fijado van al punto que marca la mira
const lanzar = () => {
  const a = apuntar(),
    k = COMBATE.misil[a.clase];
  soltarMisil(a, k, fijar(a, 0.3, alcanceMisil(a)), a.o.clone().addScaledVector(a.d, alSuelo(a.o, a.d, a.t0, 2500)));
  disparoPie(1);
  ruidoMisil();
};
const alcanceMisil = a => (a.clase == 'pie' ? 400 : 3000);
const lanzarEnjambre = () => {
  const a = apuntar(),
    k = COMBATE.enjambre[a.clase],
    n = COMBATE.enjambre.cantidad,
    t = alSuelo(a.o, a.d, a.t0, 2500),
    x = V(0, 1, 0).cross(a.d).normalize(),
    y = V().crossVectors(a.d, x),
    // Los enemigos que caben en un cono ancho, primero los más centrados
    l = objetivos()
      .map(o => {
        const v = o.p.clone().sub(a.o);
        return { o, l: v.length(), g: v.angleTo(a.d) };
      })
      .filter(q => q.g < 0.75 && q.l < alcanceMisil(a))
      .sort((p, q) => p.g - q.g);
  for (let i = 0; i < n; i++) {
    const g = (i / n) * 2 * Math.PI,
      lado = x.clone().multiplyScalar(Math.cos(g)).addScaledVector(y, Math.sin(g)),
      punto = a.o
        .clone()
        .addScaledVector(a.d, t)
        .addScaledVector(lado, Math.min(t * 0.06, 40));
    soltarMisil(a, k, l.length ? l[i % l.length].o : null, punto, lado);
  }
  disparoPie(1);
  ruidoMisil();
  barrido('sawtooth', 300, 900, 0.5, 0.05);
};
const quitarMisil = i => {
  scene.remove(misiles[i].m);
  misiles.splice(i, 1);
};
const moverMisiles = dt => {
  for (let i = misiles.length - 1; i >= 0; i--) {
    const m = misiles[i];
    m.t += dt;
    if (m.o && !m.o.vivo()) m.o = null;
    const meta = m.o ? m.o.p : m.punto,
      d = meta.clone().sub(m.p),
      l = d.length();
    // Al pasar de largo el punto sigue recto
    if (m.o || (l > 15 && d.dot(m.v) > 0))
      m.v.lerp(d.multiplyScalar(m.vel / l).add(m.o?.v || V()), 1 - Math.exp(-(2.5 + m.t * 4) * dt));
    else m.v.setLength(Math.min(m.vel, m.v.length() + m.vel * dt));
    const paso = m.v.length() * dt,
      n = Math.min(16, Math.max(1, Math.ceil(paso / 5)));
    let fin = m.t > 9;
    for (let q = 0; q < n && !fin; q++) {
      m.p.addScaledVector(m.v, dt / n);
      fin = m.p.length() - R - gr0(up(m.p)) < 0.3 || objetivos().some(o => o.p.distanceTo(m.p) < o.r + 1.5 + paso / n / 2);
    }
    if (fin) {
      const { p, k } = m;
      if (m.o) tocado = 1;
      quitarMisil(i);
      // En el aire la bola de fuego sigue al combate; el enjambre no abre cráteres
      explotar(p, k.radio, k.dano, k.radio >= 7, false, m.o?.v);
    } else {
      seguir(m.e, m.p, dt, m.base);
      // Sin estela de humo (calidad baja), nubes sueltas
      if (!m.e.humo && (m.h -= dt) <= 0) {
        m.h = 0.09;
        humo(m.p, m.k.radio * 0.07, 0.7, '#cfc8c2', m.base.clone().multiplyScalar(0.8));
      }
    }
  }
};
const puedeDisparar = () => mode == 'pie' || (!S.land && !cru && !gus);
// ---- Selección ----
// La bomba del inventario nuclear se arma con su tecla; al elegir otra arma se guarda sola
let armada = false;
const elegida = () => (armada ? ARSENAL[0][0] : cfg.arma),
  esFinal = k => !!COMBATE.finales[k],
  nombreArma = k => [...ARMAS, ...ARSENAL].find(a => a[0] == k)[1];
// Mientras se mantiene pulsado el disparo con esa arma elegida
const sostiene = k => key[ACCION.fuego] && elegida() == k;
const filaArma = ([k, n], a) => {
  const c = teclasDe()[a][0];
  return `<li class="${k == elegida() ? 'sel' : ''}">${n}<b>${/^(Numpad|Digit)\d$/.test(c || '') ? c.slice(-1) : c ? mayus(nombreTecla(c)) : ''}</b></li>`;
};
const pintarArmas = () => {
  $('armas').innerHTML = ARMAS.map((a, i) => filaArma(a, 'arma' + (i + 1))).join('');
  $('arsenal').classList.toggle('armada', armada);
  $('arsl').innerHTML = filaArma(ARSENAL[0], 'bomba');
  $('tfue').textContent = nombreArma(elegida());
};
const elegir = k => {
  cfg.arma = k;
  armada = false;
  espF = Math.min(espF, 0.1);
  guardarCfg();
  pintarArmas();
  toast(nombreArma(k) + ': {fuego}', 1.5);
  beep(620, 0.08);
};
const armarBomba = () => {
  armada = !armada;
  espF = Math.min(espF, 0.1);
  pintarArmas();
  toast(
    armada
      ? nombreArma(elegida()) + ' armada. Lanzar: {fuego}. Guardar: {bomba}'
      : 'Bomba guardada. ' + nombreArma(elegida()) + ': {fuego}',
    3,
  );
  beep(armada ? 330 : 520, 0.2);
};
// Dispara el arma elegida y devuelve cuánto falta para el siguiente disparo
const disparar = () => {
  const k = elegida();
  if (esFinal(k)) return dispararFinal(k);
  ({ laser, misil: lanzar, enjambre: lanzarEnjambre, gravedad: lanzarPozo })[k]();
  return COMBATE[k].cadencia;
};
const moverFija = () => {
  const k = elegida(),
    a = ready && puedeDisparar() && (!esFinal(k) || k == 'meteoros') ? apuntar() : null,
    o =
      a &&
      (k == 'meteoros'
        ? senalado()
        : k == 'laser'
          ? fijar(a, COMBATE.laser[a.clase].ayuda, COMBATE.laser[a.clase].alcance)
          : fijar(a, 0.3, alcanceMisil(a))),
    q = o && pj(o.p.clone().sub(C));
  if (o && o != fijo && mode == 'nave') beep(1250, 0.05);
  fijo = o;
  $('fija').hidden = !q;
  if (!q) return;
  $('fija').style.transform = `translate(${q[0]}px,${q[1]}px)`;
  o.max_ ||= o.hp;
  $('fijv').style.width = Math.max(0, (100 * o.hp) / o.max_) + '%';
};
modulo({
  simular(dt) {
    espL -= dt;
    espM -= dt;
    espF -= dt;
    if (puedeDisparar()) {
      if (key[ACCION.disparar] && espL <= 0) {
        espL = COMBATE.laser.cadencia;
        laser();
      }
      if (key[ACCION.misil] && espM <= 0) {
        espM = COMBATE.misil.cadencia;
        lanzar();
      }
      if ((key[ACCION.fuego] || pedido) && espF <= 0) {
        espF = disparar();
        pedido = false;
      }
    }
    moverMisiles(dt);
  },
  dibujar(dt) {
    const ref = jugador().p;
    for (const r of rayos) {
      if ((r.t += dt) >= 0.09) continue;
      // Núcleo blanco y halo rojo que se apagan enseguida
      const f = 1 - r.t / 0.09,
        x = r.b.x + ref.x - C.x,
        y = r.b.y + ref.y - C.y,
        z = r.b.z + ref.z - C.z,
        dx = r.a.x - r.b.x,
        dy = r.a.y - r.b.y,
        dz = r.a.z - r.b.z;
      rayasL.pon(x, y, z, dx, dy, dz, r.g * 0.55, 12 * f, 6 * f, 5 * f);
      rayasL.pon(x, y, z, dx, dy, dz, r.g * 2.6, 1.6 * f, 0.22 * f, 0.12 * f);
    }
    rayasL.fin();
    for (const m of misiles) {
      m.m.position.subVectors(m.p, C);
      m.m.quaternion.setFromUnitVectors(V(0, 0, -1), m.v.clone().normalize());
    }
    $('mira').hidden = !ready || mode != 'pie';
    // Aviso de que el disparo dio en un enemigo
    tocado = Math.max(0, tocado - dt * 5);
    $('toc').style.opacity = tocado;
    $('mira').classList.toggle('toc', tocado > 0);
    moverFija();
  },
  accion(c) {
    const i = ARMAS.findIndex((_, i) => ACCION['arma' + (i + 1)] == c);
    if (i >= 0) elegir(ARMAS[i][0]);
    if (c == ACCION.bomba) armarBomba();
    if (c == ACCION.cambiar) elegir(ARMAS[(ARMAS.findIndex(a => a[0] == cfg.arma) + 1) % ARMAS.length][0]);
    if (c != ACCION.fuego) return;
    if (puedeDisparar()) pedido = true;
    else toast(cru || gus ? 'No se puede disparar durante el viaje' : 'Despega para usar las armas de la nave');
  },
  reiniciar() {
    while (misiles.length) quitarMisil(0);
    golpes.clear();
    armada = false;
    pintarArmas();
  },
});
