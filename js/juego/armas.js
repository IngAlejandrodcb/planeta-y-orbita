// ARMAS: láser y misiles del jugador, a pie y en la nave. Se mantienen pulsados para seguir disparando.
const apuntar = () => {
  if (mode == 'pie') {
    const u = up(P.p);
    return {
      clase: 'pie',
      o: C.clone(),
      d: V(0, 0, -1).applyQuaternion(cq),
      t0: first ? 0.6 : 5,
      boca: P.p
        .clone()
        .addScaledVector(u, 1.3)
        .add(V(0.42, 0, -0.5).applyQuaternion(cq)),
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
const rayos = [...Array(8)].map(() => {
  const m = new T.Mesh(cy(1, 1, 1, 6).translate(0, 0.5, 0), fm('#ff5d4a'));
  m.visible = false;
  m.frustumCulled = false;
  scene.add(m);
  return { m, t: 9, a: V(), b: V(), g: 1 };
});
let espL = 0,
  espM = 0,
  iR = 0,
  ladoL = 1,
  misilesN = COMBATE.misil.maximo,
  recarga = 0;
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
  const fin = a.o.clone().addScaledVector(a.d, t),
    boca = a.boca || a.o.clone().add(V(5.4 * (ladoL = -ladoL), -0.2, 0.5).applyQuaternion(S.q)),
    ref = jugador().p,
    r = rayos[iR++ % rayos.length];
  r.t = 0;
  r.a.subVectors(boca, ref);
  r.b.subVectors(fin, ref);
  r.g = a.clase == 'pie' ? 0.03 : 0.14;
  ruidoLaser();
  if (da) {
    da.herir(k.dano);
    esquirlas(fin, 4, 4, 0.1, '#ffd08a', da.v);
  } else if (pl) {
    const n = (golpes.get(pl.k) || 0) + k.dano;
    golpes.set(pl.k, n);
    esquirlas(fin, 4, 4, 0.1, pl[0] < 2 || pl[0] == 3 ? '#4f7a35' : '#9a938c');
    if (n >= (pl[0] == 6 ? 5 : 3)) {
      golpes.delete(pl.k);
      if (pl[0] == 6) cobrarVeta(pl);
      else rotas.add(pl.k);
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
const lanzar = () => {
  if (!cfg.dios && misilesN < 1) {
    espM = 0.5;
    return toast('Sin misiles: se recargan solos en unos segundos', 1.5);
  }
  misilesN--;
  const a = apuntar(),
    k = COMBATE.misil[a.clase],
    m = new T.Mesh(mallaMisil, mat),
    p = a.boca || a.o.clone().add(V(0, -1.6, -2).applyQuaternion(S.q));
  // Sin enemigo fijado va al punto que marca la mira
  const punto = a.o.clone().addScaledVector(a.d, alSuelo(a.o, a.d, a.t0, 2500));
  m.scale.setScalar(a.clase == 'pie' ? 1 : 3.2);
  m.frustumCulled = false;
  scene.add(m);
  misiles.push({
    m,
    p,
    v: a.base.clone().addScaledVector(a.d, k.vel * 0.3),
    vel: k.vel + Math.max(0, a.base.dot(a.d)),
    k,
    t: 0,
    h: 0,
    o: fijar(a, 0.3, a.clase == 'pie' ? 400 : 3000),
    punto,
  });
  ruidoMisil();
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
      quitarMisil(i);
      explotar(p, k.radio, k.dano, true);
    } else if ((m.h -= dt) <= 0) {
      m.h = 0.03;
      humo(m.p, m.k.radio * 0.07, 0.7, '#cfc8c2');
    }
  }
};
const puedeDisparar = () => mode == 'pie' || (!S.land && !cru && !gus);
modulo({
  simular(dt) {
    espL -= dt;
    espM -= dt;
    if (cfg.dios) misilesN = COMBATE.misil.maximo;
    else if (misilesN < COMBATE.misil.maximo && (recarga += dt) > COMBATE.misil.recarga) {
      recarga = 0;
      misilesN++;
    }
    if (puedeDisparar()) {
      if (key[ACCION.disparar] && espL <= 0) {
        espL = COMBATE.laser.cadencia;
        laser();
      }
      if (key[ACCION.misil] && espM <= 0) {
        espM = COMBATE.misil.cadencia;
        lanzar();
      }
    }
    moverMisiles(dt);
  },
  dibujar(dt) {
    const ref = jugador().p;
    for (const r of rayos) {
      r.t += dt;
      r.m.visible = r.t < 0.07;
      if (!r.m.visible) continue;
      const d = r.b.clone().sub(r.a),
        l = d.length();
      r.m.position.copy(r.a).add(ref).sub(C);
      r.m.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l));
      r.m.scale.set(r.g, l, r.g);
    }
    for (const m of misiles) {
      m.m.position.subVectors(m.p, C);
      m.m.quaternion.setFromUnitVectors(V(0, 0, -1), m.v.clone().normalize());
    }
    $('mira').hidden = !ready || mode != 'pie';
  },
  datos: () => [['Misiles', cfg.dios ? 'Sin límite' : misilesN + ' de ' + COMBATE.misil.maximo]],
  reiniciar() {
    while (misiles.length) quitarMisil(0);
    misilesN = COMBATE.misil.maximo;
    golpes.clear();
  },
});
