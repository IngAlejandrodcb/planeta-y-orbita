// COMBATE AÉREO: cazas que pasan rozando, ases con misiles, naves nodriza y derribos. Sus números están en config/combate.js (aire).
// Todo se mueve respecto al jugador: b es la velocidad del combate (la de la nave) y vr la propia de cada enemigo.
const AIRE = COMBATE.aire,
  cohetes = [], // misiles enemigos; se pueden derribar
  caidos = []; // cazas ardiendo que caen
const TAMN = 2.4; // tamaño de la nodriza: unos 300 m de largo
let nodriza = null,
  racha = 0,
  rachaT = 0;
const PI2 = Math.PI / 2,
  geoCaza = geo([
    [cy(0.3, 1.25, 7.5, 8), '#2b2f38', 0, 0, -1.8, -PI2],
    [cy(1.25, 0.95, 3.4, 8), '#3a3f4a', 0, 0, 3.6, PI2],
    [sp(0.62, 12, 8), '#ff3a24', 0, 0.75, -1.2, 0, 0, 0, 0.8, 0.7, 2],
    [bx(6.2, 0.16, 2.6), '#3a3f4a', 3.6, 0, 2.2, 0, -0.38, -0.1],
    [bx(6.2, 0.16, 2.6), '#3a3f4a', -3.6, 0, 2.2, 0, 0.38, 0.1],
    [bx(0.2, 0.3, 4.6), '#8b1d18', 6.3, -0.3, 2.6],
    [bx(0.2, 0.3, 4.6), '#8b1d18', -6.3, -0.3, 2.6],
    [bx(0.16, 2.6, 1.9), '#8b1d18', 1.4, 1.5, 4.2, -0.35, 0, -0.35],
    [bx(0.16, 2.6, 1.9), '#8b1d18', -1.4, 1.5, 4.2, -0.35, 0, 0.35],
    [cy(0.72, 0.6, 1.2, 12), '#16181d', 0.9, 0, 5.4, PI2],
    [cy(0.72, 0.6, 1.2, 12), '#16181d', -0.9, 0, 5.4, PI2],
  ]),
  geoNodriza = geo([
    [bx(24, 10, 96), '#2b2f38'],
    [new T.ConeGeometry(13, 44, 4).rotateY(Math.PI / 4), '#3a3f4a', 0, 0, -70, -PI2, 0, 0, 1.2, 1, 0.5],
    [bx(74, 4, 36), '#3a3f4a', 0, -1, 20],
    [bx(46, 5, 22), '#2b2f38', 0, 0, -14],
    [bx(13, 9, 20), '#4d535f', 0, 9, 14],
    [bx(9, 5, 10), '#8b1d18', 0, 15.5, 11],
    [cy(0.4, 0.8, 16, 6), '#5a606c', 2, 24, 15],
    [bx(2, 12, 18), '#8b1d18', 36, 4, 24],
    [bx(2, 12, 18), '#8b1d18', -36, 4, 24],
    [bx(6, 3, 70), '#1a1d23', 9, 6, 0],
    [bx(6, 3, 70), '#1a1d23', -9, 6, 0],
    [cy(5, 6, 16, 14), '#16181d', 24, -1, 42, PI2],
    [cy(5, 6, 16, 14), '#16181d', -24, -1, 42, PI2],
    [cy(5, 6, 16, 14), '#16181d', 9, -1, 52, PI2],
    [cy(5, 6, 16, 14), '#16181d', -9, -1, 52, PI2],
  ]),
  matAs = mat.clone();
matAs.emissive = new T.Color('#7a0d04');
const mira_ = (dir, arriba) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(), dir, arriba)),
  ejesJ = j => {
    const f = V(0, 0, -1).applyQuaternion(S.q),
      u = up(j.p);
    // Ejes del combate: delante del morro, arriba y a la derecha
    return { f, u, l: V().crossVectors(f, u).normalize() };
  },
  enEjes = (e, [x, y, z]) => e.f.clone().multiplyScalar(z).addScaledVector(e.l, x).addScaledVector(e.u, y),
  azar = (a, b) => a + Math.random() * (b - a),
  signo = () => (Math.random() < 0.5 ? -1 : 1);
const limpiarAire = () => {
  for (const c of cohetes) scene.remove(c.m);
  for (const c of caidos) scene.remove(c.m);
  cohetes.length = caidos.length = 0;
  if (nodriza) scene.remove(nodriza.m);
  nodriza = null;
};
// ---- Cazas ----
const crearCaza = (as, desde) => {
  const j = jugador(),
    e = ejesJ(j),
    k = as ? AIRE.as : AIRE.caza,
    m = new T.Group();
  m.add(new T.Mesh(geoCaza, as ? matAs : matDron));
  for (const x of [0.9, -0.9]) {
    const c = cola(0.62, 5, as ? '#ff2a5a' : '#ff6a2a', 6);
    c.position.set(x, 0, 5.8);
    m.add(c);
  }
  m.scale.setScalar(as ? 2.2 : 1.7);
  m.traverse(o => (o.frustumCulled = false));
  scene.add(m);
  const d = {
    m,
    k,
    as,
    nave: true,
    n: as ? 'As enemigo' : 'Caza',
    hp: k.vida,
    r: as ? 12 : 9,
    p: desde || j.p.clone().add(enEjes(e, [azar(-500, 500), azar(60, 320), azar(1000, 1500)])),
    b: j.v.clone(),
    vr: e.f.clone().multiplyScalar(-k.vel),
    v: j.v.clone(),
    modo: 'ataque',
    meta: [azar(25, 60) * signo(), azar(-8, 28), 0],
    t: 0,
    esp: azar(0.5, 2),
    rafaga: 0,
    mis: azar(3, 6),
    esq: azar(1, 3),
    giro: 0,
    cerca: false,
    est: [estela(as ? '#ff2a5a' : '#ff6a2a', 1.4, 0.4, 1), estela(as ? '#ff2a5a' : '#ff6a2a', 1.4, 0.4, 1)],
  };
  d.vivo = () => d.hp > 0;
  d.herir = n => {
    if (d.hp <= 0) return;
    if ((d.hp -= n) > 0) {
      if (d.hp < k.vida * 0.4) humo(d.p, 3, 0.8, '#3a3533', d.b.clone().multiplyScalar(0.9));
      return;
    }
    drones.splice(drones.indexOf(d), 1);
    derribo(d, n);
  };
  drones.push(d);
};
// Cerca de la mitad cae ardiendo; el resto revienta en el aire
const derribo = (d, n) => {
  estallido(d.p, d.as ? 20 : 11, d.v);
  if (d.as) onda(d.p, 120, 0.7, d.v);
  if (n < 50 && Math.random() < 0.5 && caidos.length < 6)
    caidos.push({ m: d.m, p: d.p, v: d.v.clone(), giro: azar(4, 9) * signo(), t: 0, h: 0, e: d.est[0] });
  else {
    scene.remove(d.m);
    esquirlas(d.p, calm ? 6 : 22, 45, 1.1, '#3a3f4a', d.v);
    onda(d.p, 55, 0.45, d.v);
  }
  racha = rachaT > 0 ? racha + 1 : 1;
  rachaT = 4;
  const x = Math.min(racha, 5),
    m = BD[act_].mineral,
    g = d.k.premio * x;
  inv[m] += g;
  toast(
    (d.as ? '¡As derribado! ' : ['', '', 'Doble derribo. ', 'Triple derribo. ', '¡Imparable! ', '¡Leyenda del aire! '][x]) +
      `+${g} ${MINERALES[m].n.toLowerCase()}`,
    2,
  );
  if (racha > 1) barrido('triangle', 440 * x, 880 * x, 0.25, 0.05);
  revisarOleada();
};
const moverCaza = (d, dt, j, dist) => {
  const e = ejesJ(j),
    rel = d.p.clone().sub(j.p),
    k = d.k;
  d.t += dt;
  // Ataca de paso, se aleja hacia delante dando un rodeo y vuelve
  let meta = enEjes(e, d.meta);
  if (d.modo == 'ataque' ? rel.distanceTo(meta) < 60 || rel.dot(e.f) < -40 || d.t > 9 : rel.distanceTo(meta) < 140 || d.t > 8) {
    d.modo = d.modo == 'ataque' ? 'fuga' : 'ataque';
    d.t = 0;
    d.meta =
      d.modo == 'ataque' ? [azar(18, 60) * signo(), azar(-8, 30), 0] : [azar(160, 420) * signo(), azar(10, 260), azar(550, 950)];
    meta = enEjes(e, d.meta);
  }
  const quiere = meta.sub(rel).setLength(k.vel * (d.modo == 'fuga' ? 1.35 : 1)),
    antes = d.vr.clone();
  d.vr.lerp(quiere, 1 - Math.exp(-1.7 * dt));
  // Si lo tienes en la mira, esquiva con un tonel y suelta bengalas
  if ((d.esq -= dt) <= 0 && dist < 1100 && rel.angleTo(e.f) < 0.08) {
    d.esq = d.as ? azar(1.4, 2.4) : azar(2.5, 5);
    d.vr.addScaledVector(e.l, azar(90, 150) * signo()).addScaledVector(e.u, azar(-30, 90));
    d.giro = 2 * Math.PI * signo();
    esquirlas(d.p, calm ? 3 : 10, 14, 0.5, '#fff0b0', d.b);
  }
  d.giro *= Math.exp(-2.6 * dt);
  d.b.lerp(j.v, 1 - Math.exp(-5 * dt));
  d.v.copy(d.b).add(d.vr);
  d.p.addScaledVector(d.v, dt);
  sobreSuelo(d.p, 22);
  // Se inclina hacia el lado al que vira
  const gira = d.vr.clone().sub(antes).divideScalar(Math.max(dt, 1e-3)),
    arriba = e.u.clone().addScaledVector(gira, 0.008);
  d.m.quaternion.slerp(
    mira_(d.vr, arriba).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), d.giro)),
    1 - Math.exp(-(Math.abs(d.giro) > 0.3 ? 20 : 7) * dt),
  );
  d.est.forEach((s, i) =>
    seguir(
      s,
      d.p.clone().add(
        V(i ? -6.3 : 6.3, -0.3, 4)
          .multiplyScalar(d.m.scale.x)
          .applyQuaternion(d.m.quaternion),
      ),
      dt,
      d.b,
    ),
  );
  // Silbido y sacudida cuando pasa rozando
  if (dist < 85 != d.cerca) {
    d.cerca = !d.cerca;
    if (d.cerca) {
      barrido('sawtooth', 620, 90, 0.7, 0.09);
      shake = Math.max(shake, 0.3);
    }
  }
  if (S.land) return;
  // Ráfagas de trazadoras mientras viene de frente
  const encara = d.vr.dot(rel) < -0.6 * d.vr.length() * dist;
  if ((d.esp -= dt) <= 0 && ((d.modo == 'ataque' && encara && dist < 950 && dist > 110) || d.rafaga > 0)) {
    if (d.rafaga <= 0) d.rafaga = d.as ? 9 : 5;
    d.esp = --d.rafaga > 0 ? 0.08 : azar(1, 2.2);
    disparoEnemigo(d.p.clone().add(V(signo() * 3, 0, -5).applyQuaternion(d.m.quaternion)), j, k.bala, k.dano, true);
  }
  if (d.as && (d.mis -= dt) <= 0 && dist < 1300 && dist > 200) {
    d.mis = azar(6, 9);
    lanzarCohete(d.p, d.vr);
  }
};
// ---- Misiles enemigos: se esquivan con un giro brusco o se derriban ----
const lanzarCohete = (p, vr) => {
  if (cohetes.length > 7) return;
  const m = new T.Mesh(mallaMisil, matAs),
    k = AIRE.cohete,
    c = {
      m,
      n: '¡Misil!',
      hp: k.vida,
      r: 4,
      p: p.clone(),
      b: jugador().v,
      vr: vr
        .clone()
        .setLength(k.vel * 0.5)
        .add(azar3().multiplyScalar(90)),
      v: V(),
      t: 0,
      e: estela('#ff3a5a', 2.5, 0.7, 1),
    };
  m.scale.setScalar(4);
  m.frustumCulled = false;
  m.add(cola(0.12, 2.2, '#ff4a6a', 6));
  scene.add(m);
  c.vivo = () => c.hp > 0;
  c.herir = n => {
    if (c.hp <= 0 || (c.hp -= n) > 0) return;
    quitarCohete(c);
    estallido(c.p, 6, c.v);
  };
  cohetes.push(c);
  beep(980, 0.35);
};
const quitarCohete = c => {
  scene.remove(c.m);
  cohetes.splice(cohetes.indexOf(c), 1);
};
const moverCohetes = (dt, j) => {
  const k = AIRE.cohete;
  for (const c of [...cohetes]) {
    c.t += dt;
    const rel = j.p.clone().sub(c.p),
      dist = rel.length();
    c.vr.lerp(rel.clone().setLength(k.vel), 1 - Math.exp(-k.giro * dt));
    c.b.lerp(j.v, 1 - Math.exp(-3 * dt));
    c.v.copy(c.b).add(c.vr);
    c.p.addScaledVector(c.v, dt);
    seguir(c.e, c.p, dt, c.b);
    const choca = dist < j.r + 5 + c.vr.length() * dt,
      suelo = c.p.length() - R - gr0(up(c.p)) < 1;
    if (!choca && !suelo && c.t < k.dura) continue;
    c.hp = 0;
    quitarCohete(c);
    estallido(c.p, 8, c.v);
    if (choca) herirJugador(k.dano);
  }
};
// ---- Cazas derribados que caen en barrena ----
const moverCaidos = dt => {
  for (const c of [...caidos]) {
    c.t += dt;
    const u = up(c.p);
    c.v.multiplyScalar(Math.exp(-0.25 * dt)).addScaledVector(u, -28 * dt);
    c.p.addScaledVector(c.v, dt);
    c.m.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(0.6 * dt, 0, c.giro * dt)));
    seguir(c.e, c.p, dt, c.v);
    if ((c.h -= dt) <= 0) {
      c.h = 0.06;
      humo(c.p, 4, 1.6, c.t % 0.2 < 0.1 ? '#ff7a2a' : '#26211f', c.v.clone().multiplyScalar(0.85));
    }
    const suelo = c.p.length() - R - gr0(u) < 3;
    if (!suelo && c.t < 3.5) continue;
    scene.remove(c.m);
    caidos.splice(caidos.indexOf(c), 1);
    estallido(c.p, 15, suelo ? null : c.v);
    onda(c.p, 90, 0.6, suelo ? null : c.v);
    if (suelo) crater(c.p, 9);
  }
};
// ---- Nave nodriza: se destruye por el puente o acabando con sus cuatro motores ----
const crearNodriza = () => {
  const j = jugador(),
    e = ejesJ(j),
    m = new T.Group(),
    k = AIRE.nodriza;
  m.add(new T.Mesh(geoNodriza, mat));
  const luces = new T.Mesh(bx(24.4, 0.7, 80), brilla('#ff3a1a', 2.2));
  luces.position.y = 2;
  m.add(luces);
  const n = {
    m,
    p: j.p.clone().add(enEjes(e, [-900, 420, 2600])),
    b: j.v.clone(),
    v: V(),
    t: 0,
    esp: 3,
    caza: 9,
    mis: 5,
    muere: 0,
    h: 0,
  };
  const parte = (nombre, x, y, z, hp, r, llama) => {
    const q = { n: nombre, off: V(x, y, z).multiplyScalar(TAMN), hp, r: r * TAMN, p: V(), v: n.v, llama };
    q.vivo = () => q.hp > 0;
    q.herir = d => {
      if (q.hp <= 0 || (q.hp -= d) > 0) return;
      n.partes.splice(n.partes.indexOf(q), 1);
      if (q.llama) q.llama.visible = false;
      estallido(q.p, 24, n.v);
      onda(q.p, 130, 0.7, n.v);
      if (!n.muere && (q.n == 'Puente' || !n.partes.some(s => s.n == 'Motor'))) {
        n.muere = 0.01;
        toast('¡La nave nodriza se viene abajo!', 4);
      }
    };
    return q;
  };
  n.partes = [
    ...[
      [24, 42],
      [-24, 42],
      [9, 52],
      [-9, 52],
    ].map(([x, z]) => {
      const l = cola(5, 46, '#ff7a3a', 5);
      l.position.set(x, -1, z + 8);
      m.add(l);
      return parte('Motor', x, -1, z + 4, k.motor, 9, l);
    }),
    parte('Puente', 0, 13, 12, k.puente, 13),
  ];
  m.scale.setScalar(TAMN);
  m.traverse(o => (o.frustumCulled = false));
  scene.add(m);
  nodriza = n;
  m.quaternion.copy(mira_(e.l, e.u));
  colocarPartes();
};
const colocarPartes = () => {
  for (const q of nodriza.partes) q.p.copy(q.off).applyQuaternion(nodriza.m.quaternion).add(nodriza.p);
};
const moverNodriza = (dt, j) => {
  const n = nodriza;
  if (!n) return;
  const e = ejesJ(j),
    k = AIRE.nodriza;
  n.t += dt;
  n.b.lerp(j.v, 1 - Math.exp(-4 * dt));
  if (!n.muere) {
    // Cruza despacio por delante, de costado, y da la vuelta
    const meta = enEjes(e, [Math.sin(n.t * 0.11 - 1) * 420, 190 + 40 * Math.sin(n.t * 0.2), 900]),
      q = meta.sub(n.p.clone().sub(j.p)).multiplyScalar(0.55);
    if (q.length() > 420) q.setLength(420);
    n.v.lerp(q.add(n.b), 1 - Math.exp(-2.2 * dt));
    n.m.quaternion.slerp(mira_(e.l.clone().addScaledVector(e.f, 0.35), e.u), 1 - Math.exp(-0.5 * dt));
  } else {
    n.v.addScaledVector(e.u, -26 * dt);
    n.m.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(0.1 * dt, 0, 0.16 * dt)));
  }
  n.p.addScaledVector(n.v, dt);
  sobreSuelo(n.p, n.muere ? 20 : 140);
  colocarPartes();
  const dist = n.p.distanceTo(j.p);
  if (dist > 9000) {
    scene.remove(n.m);
    nodriza = null;
    return;
  }
  if (n.muere) {
    // Explosiones en cadena y una última que lo borra todo
    n.muere += dt;
    if ((n.h -= dt) <= 0) {
      n.h = 0.14;
      estallido(
        V(azar(-28, 28), azar(-3, 12), azar(-60, 50)).multiplyScalar(TAMN).applyQuaternion(n.m.quaternion).add(n.p),
        azar(18, 42),
        n.v,
      );
    }
    if (n.muere < 4) return;
    scene.remove(n.m);
    nodriza = null;
    estallido(n.p, 130, n.v);
    estallido(n.p.clone().addScaledVector(e.u, 30), 90, n.v);
    onda(n.p, 1100, 2.2, n.v);
    onda(n.p, 500, 0.9, n.v);
    esquirlas(n.p, calm ? 20 : 90, 130, 4, '#4a505c', n.v);
    destello = Math.max(destello, 0.75);
    shake = 1;
    barrido('sine', 80, 24, 4, 0.3);
    if (n.p.length() - R - gr0(up(n.p)) < 90) crater(n.p, 60);
    premio(k.premio);
    toast(`¡Nave nodriza destruida! +${k.premio} ${MINERALES[BD[act_].mineral].n.toLowerCase()}`, 5);
    // La explosión arrastra a los cazas que queden cerca
    for (const d of [...drones]) if (d.nave && d.p.distanceTo(n.p) < 700) d.herir(60);
    revisarOleada();
    return;
  }
  if (S.land) return;
  if ((n.esp -= dt) <= 0 && dist < 1900) {
    n.esp = k.torreta * azar(0.7, 1.3);
    for (const x of [-34, -12, 12, 34])
      disparoEnemigo(
        V(x, 4, azar(-40, 20)).multiplyScalar(TAMN).applyQuaternion(n.m.quaternion).add(n.p),
        j,
        480,
        AIRE.caza.dano,
        true,
      );
  }
  if ((n.mis -= dt) <= 0 && dist < 2200) {
    n.mis = azar(5, 8);
    for (const x of [-20, 20])
      lanzarCohete(V(x, 8, -20).multiplyScalar(TAMN).applyQuaternion(n.m.quaternion).add(n.p), e.u.clone().multiplyScalar(90));
  }
  if ((n.caza -= dt) <= 0 && drones.length < 6) {
    n.caza = azar(7, 11);
    for (const x of [-30, 30]) crearCaza(false, V(x, -8, 0).multiplyScalar(TAMN).applyQuaternion(n.m.quaternion).add(n.p));
  }
};
// ---- Oleadas ----
const oleadaAerea = n => {
  const conN = n % AIRE.nodrizaCada == 0;
  for (let i = 0; i < Math.min(AIRE.cazasMax, conN ? 4 : 3 + Math.ceil(n * 0.7)); i++) crearCaza(false);
  for (let i = 0; i < Math.min(3, Math.floor(n / 2)) && !conN; i++) crearCaza(true);
  if (conN) crearNodriza();
  toast(
    conN ? '¡Nave nodriza! Dispara a los motores o al puente' : '¡Cazas enemigos! {Fuego}: disparar. {cambiar}: cambiar de arma',
    4,
  );
};
// Vapor en las puntas de las alas al virar fuerte
const vapor = [null, null];
const moverAire = (dt, j) => {
  rachaT = Math.max(0, rachaT - dt);
  moverCaidos(dt);
  if (mode != 'nave') {
    if (nodriza || cohetes.length) limpiarAire();
    return;
  }
  moverCohetes(dt, j);
  moverNodriza(dt, j);
  const vira = !S.land && !cru && !libre && S.v.length() > 90 && S.v.length() < 2500 && Math.hypot(S.st.x, S.st.y) > 0.45;
  [6.6, -6.6].forEach((x, i) => {
    if (!vira) return (vapor[i] = null);
    vapor[i] ||= estela('#dfeeff', 0.5, 0.16, 0.7);
    seguir(vapor[i], S.p.clone().add(V(x, 0, 2.5).applyQuaternion(S.q)), dt, j.v);
  });
};
modulo({
  dibujar() {
    for (const c of [...cohetes, ...caidos, ...(nodriza ? [nodriza] : [])]) c.m.position.subVectors(c.p, C);
    for (const c of cohetes) c.m.quaternion.copy(mira_(c.vr, up(c.p)));
  },
});
