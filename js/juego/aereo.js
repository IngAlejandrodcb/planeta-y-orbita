// COMBATE AÉREO: cazas, ases, bombarderos, nave nodriza, sus misiles y los derribos. Sus números están en config/combate.js (aire).
// Las naves están en modelos/cazas.js, los compañeros en escuadron.js y la maniobra evasiva en nave/tonel.js.
// Cada caza tiene rumbo (h) y velocidad (s) propios y vira con un límite, así que se le puede ganar la posición.
// Lo que el jugador pasa de AIRE.arrastre (turbo, altura) se suma a todos en "marco": el combate lo acompaña a cualquier velocidad.
const AIRE = COMBATE.aire,
  cohetes = [], // misiles enemigos; se pueden derribar
  caidos = []; // cazas ardiendo que caen
const TAMN = 2.4, // tamaño de la nodriza: unos 300 m de largo
  BOCA_N = V(0, -6.5, -80); // boca de su cañón principal
let nodriza = null,
  racha = 0,
  rachaT = 0,
  derribos = 0;
const matNodriza = chapa(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 }), 0.3);
const marco = V();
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
// Avanza una nave hacia la velocidad que quiere (vd, dentro del marco) sin virar más de lo que puede
const volar = (d, vd, giro, dt) => {
  const l = vd.length() || 1,
    dir = vd.divideScalar(l),
    u = up(d.p),
    agl = d.p.length() - R - gr0(u),
    antes = d.h.clone();
  if (agl < 140) dir.addScaledVector(u, (1 - Math.max(0, agl) / 140) * 1.3).normalize();
  let ang = antes.angleTo(dir);
  // Media vuelta justa: se elige un lado
  if (ang > 3.1) {
    dir.addScaledVector(V().crossVectors(antes, u), 0.3).normalize();
    ang = antes.angleTo(dir);
  }
  if (ang > 1e-4)
    d.h
      .applyQuaternion(
        new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(antes, dir), Math.min(1, (giro * dt) / ang)),
      )
      .normalize();
  d.s += (Math.max(d.min, Math.min(d.max, l)) - d.s) * (1 - Math.exp(-1.9 * dt));
  d.v.copy(marco).addScaledVector(d.h, d.s);
  d.p.addScaledVector(d.v, dt);
  llevarEmpuje(d, dt);
  sobreSuelo(d.p, 16);
  // Se inclina hacia el lado al que vira; giro es el tonel que le queda
  const lado = d.h
    .clone()
    .sub(antes)
    .multiplyScalar(d.s / Math.max(dt, 1e-3) / 70);
  d.giro *= Math.exp(-2.6 * dt);
  d.m.quaternion.slerp(
    mira_(d.h, u.clone().add(lado)).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), d.giro)),
    1 - Math.exp(-(Math.abs(d.giro) > 0.3 ? 20 : 7) * dt),
  );
};
const TIPOS = {
  caza: {
    n: 'Caza',
    g: geoCaza,
    m: matCaza,
    e: 1.7,
    r: 9,
    color: '#ff6a2a',
    toberas: [0.95, -0.95],
    z: 5.6,
    ala: [6.3, -0.4, -1],
  },
  as: {
    n: 'As enemigo',
    g: geoAs,
    m: matAs,
    e: 2.2,
    r: 12,
    color: '#ff2a5a',
    toberas: [0.95, -0.95],
    z: 5.6,
    ala: [6.3, -0.4, -1],
  },
  kamikaze: {
    n: 'Kamikaze',
    g: geoCaza,
    m: matAs,
    e: 1.15,
    r: 8,
    color: '#ffd02a',
    toberas: [0.95, -0.95],
    z: 5.6,
    ala: [6.3, -0.4, -1],
  },
  bombardero: {
    n: 'Bombardero',
    g: geoBomba,
    m: matCaza,
    e: 2.7,
    r: 27,
    color: '#ff8a3a',
    toberas: [3.6, 6.6, -3.6, -6.6],
    z: 6.1,
    ala: [13, 0.3, 5],
  },
};
// pos: [derecha, arriba, delante] respecto al jugador
const crearCaza = (tipo, pos, desde) => {
  const j = jugador(),
    e = ejesJ(j),
    k = AIRE[tipo],
    q = TIPOS[tipo],
    m = new T.Group();
  m.add(new T.Mesh(q.g, q.m));
  for (const x of q.toberas) {
    const c = cola(0.6, 5, q.color, 6);
    c.position.set(x, tipo == 'bombardero' ? 0.3 : 0, q.z);
    m.add(c);
  }
  m.scale.setScalar(q.e);
  m.traverse(o => (o.frustumCulled = false));
  scene.add(m);
  const p = desde || j.p.clone().add(enEjes(e, pos)),
    d = {
      m,
      k,
      tipo,
      as: tipo == 'as',
      pesado: tipo == 'bombardero',
      nave: true,
      n: q.n,
      nom: q.n,
      hp: k.vida,
      max_: k.vida,
      r: q.r,
      p,
      h: desde ? e.f.clone() : j.p.clone().sub(p).normalize(),
      s: k.vel,
      min: k.vel * 0.45,
      max: k.vel * 1.75,
      v: j.v.clone(),
      obj: null, // compañero al que persigue; si no, al jugador
      modo: 'ataque',
      t: 0,
      dura: 9,
      lado: signo(),
      fase: azar(0, 6),
      quiebro: 0,
      esp: azar(0.5, 2),
      rafaga: 0,
      mis: azar(4, 7),
      esq: azar(1, 3),
      hum: 0,
      giro: 0,
      cerca: false,
      est: [0, 1].map(() => estela(q.color, 1.6, 0.2, 0.3, 1.5, 1)),
    };
  if (d.pesado) ponerModo(d, 'crucero');
  if (tipo == 'kamikaze') ponerModo(d, 'suicida');
  d.vivo = () => d.hp > 0;
  d.herir = (n, aliado) => {
    if (d.hp <= 0) return;
    if ((d.hp -= n) > 0) return;
    drones.splice(drones.indexOf(d), 1);
    derribo(d, n, aliado);
  };
  drones.push(d);
  return d;
};
// Un trozo que cae ardiendo
const caer = (d, g, empuje, vida) => {
  if (caidos.length > 11) return;
  const m = new T.Group();
  m.add(new T.Mesh(g, d.m.children[0].material));
  m.scale.copy(d.m.scale);
  m.quaternion.copy(d.m.quaternion);
  m.traverse(o => (o.frustumCulled = false));
  scene.add(m);
  caidos.push({
    m,
    p: d.p.clone(),
    v: d.v.clone().add(empuje),
    giro: azar(3, 9) * signo(),
    vuelco: azar(-3, 3),
    t: 0,
    h: 0,
    vida,
    r: d.as ? 18 : 13,
    e: estela('#ff8a3a', 4, 1.1, 0.3, 5, 0.05),
  });
};
const derribo = (d, n, aliado) => {
  const l = V(1, 0, 0).applyQuaternion(d.m.quaternion);
  scene.remove(d.m);
  estallido(d.p, d.pesado ? 46 : d.as ? 20 : 12, d.v);
  onda(d.p, d.pesado ? 320 : d.as ? 120 : 60, d.pesado ? 1 : 0.6, d.v);
  esquirlas(d.p, calm ? 6 : 24, 45, d.pesado ? 2.4 : 1.1, '#3a3f4a', d.v);
  romper(d.p, d.v, d.pesado ? 14 : 4, d.pesado ? 5 : 1.8, 30, 'chapa', METAL);
  empujar(d.p, d.pesado ? 420 : 170, d.pesado ? 110 : 55);
  if (d.pesado) {
    // Revienta la carga de bombas
    for (let i = 0; i < 5; i++) estallido(d.p.clone().add(azar3().multiplyScalar(80)), azar(14, 30), d.v);
    shake = Math.max(shake, 0.6);
    barrido('sine', 110, 30, 1.6, 0.2);
  } else {
    const [ala, resto] = trozosCaza.get(TIPOS[d.tipo].g);
    caer(d, ala, l.clone().multiplyScalar(38), azar(1.4, 2.6));
    caer(d, resto, l.clone().multiplyScalar(-22), Math.random() < 0.4 ? 0.35 : azar(2, 3.6));
  }
  const m = BD[act_].mineral;
  if (aliado) {
    inv[m] += Math.ceil(d.k.premio / 2);
    radio(aliado.n, una(['¡Uno menos!', '¡Le di!', 'Ese ya no molesta.', '¡Derribado!']));
  } else {
    derribos++;
    racha = rachaT > 0 ? racha + 1 : 1;
    rachaT = 5;
    const x = Math.min(racha, 5),
      salvo = d.obj?.modo == 'apuro' ? AIRE.aliados.premio : 0,
      g = d.k.premio * x + salvo;
    inv[m] += g;
    celebrar(d, g, x);
    if (salvo) radio(d.obj.n, una(['¡Gracias! Te debo una.', '¡Buen tiro! Me has salvado.']));
    // Los puntos ya saltan en pantalla: solo se avisa de lo especial
    if (salvo || d.pesado || d.as)
      toast(
        (salvo ? '¡Compañero a salvo! ' : d.pesado ? '¡Bombardero destruido! ' : '¡As derribado! ') +
          `+${g} ${MINERALES[m].n.toLowerCase()}`,
        2,
      );
    if (racha > 1) barrido('triangle', 440 * x, 880 * x, 0.25, 0.05);
    if (d.jefe) {
      estallido(d.p, 60, d.v);
      onda(d.p, 600, 1.4, d.v);
      gritar('¡CAYÓ EL REY ROJO!');
    }
    if (racha == 5 || d.as || d.pesado || (!drones.length && !nodriza)) camaraLenta();
  }
  revisarOleada();
};
// Qué hace cada caza: ataque (pasada de frente), cola (se pega detrás), presa (huye por delante), fuga (se aleja y vuelve), crucero (bombardero)
const cuantos = modo => drones.filter(d => d.nave && !d.obj && d.modo == modo).length;
const ponerModo = (d, modo) => {
  d.modo = modo;
  d.t = 0;
  d.dura = { ataque: 10, cola: azar(7, 11), presa: azar(7, 12), fuga: azar(2, 3.5), crucero: 1e9, suicida: 1e9 }[modo];
  d.lado = signo();
  d.sep = modo == 'cola' ? azar(130, 190) : azar(170, 330);
  if (modo == 'fuga')
    d.dir = d.h
      .clone()
      .addScaledVector(up(d.p), azar(0.1, 0.7))
      .addScaledVector(V().crossVectors(d.h, up(d.p)), azar(0.3, 0.9) * d.lado)
      .normalize();
};
const elegirModo = d => {
  const cabe = cuantos('cola') < Math.min(AIRE.colaMax, 1 + Math.floor(oleada.n / 2));
  ponerModo(
    d,
    cabe && Math.random() < 0.6 ? 'cola' : cuantos('presa') < AIRE.presasMax ? 'presa' : Math.random() < 0.5 ? 'fuga' : 'ataque',
  );
};
const moverCaza = (d, dt, j, dist) => {
  const e = ejesJ(j),
    k = d.k,
    // Persigue al jugador o a un compañero
    b = d.obj ? { p: d.obj.p, v: d.obj.v.clone().sub(marco), f: d.obj.h } : { p: j.p, v: j.v.clone().sub(marco), f: e.f },
    l = V().crossVectors(b.f, e.u).normalize(),
    rel = d.p.clone().sub(b.p),
    db = rel.length(),
    delante = rel.dot(b.f);
  d.t += dt;
  let vd,
    giro = k.giro;
  // Sigue a un punto que se mueve con su blanco
  const seguirA = (z, x, y, fuerza = 0.9) =>
    b.v
      .clone()
      .addScaledVector(b.p.clone().addScaledVector(b.f, z).addScaledVector(l, x).addScaledVector(e.u, y).sub(d.p), fuerza);
  if (d.modo == 'ataque') {
    // Apunta a donde estará el blanco, con margen para no chocar
    vd = rel
      .clone()
      .negate()
      .addScaledVector(b.v, db / 900)
      .addScaledVector(l, d.lado * 26)
      .addScaledVector(e.u, 10)
      .setLength(k.vel);
    if (db < 110 || (d.t > 1.5 && db < 600 && rel.dot(d.h) > 0) || d.t > d.dura) elegirModo(d);
  } else if (d.modo == 'cola') {
    vd = seguirA(-d.sep, Math.sin(d.t * 0.9 + d.fase) * 26, 14 + Math.sin(d.t * 0.7) * 10);
    // Si frenas o esquivas se pasa de largo y queda en tu mira
    if (!d.obj && delante > 50 && db < 500 && d.t > 1) {
      ponerModo(d, 'presa');
      d.sep = 260;
      if (db < 260) barrido('sawtooth', 620, 90, 0.7, 0.09);
    } else if (!d.obj && d.t > d.dura) ponerModo(d, 'fuga');
  } else if (d.modo == 'presa') {
    const x = Math.sin(d.t * 1.25 + d.fase) * 120,
      // Adelanta por un costado
      lado = delante < 60 ? d.lado * 75 : x;
    vd = seguirA(d.sep, lado, 18 + Math.sin(d.t * 0.95 + d.fase) * 55);
    if (d.t > d.dura) ponerModo(d, Math.random() < 0.5 ? 'fuga' : 'ataque');
  } else if (d.modo == 'fuga') {
    vd = d.dir.clone().multiplyScalar(k.vel * 1.3);
    if (d.t > d.dura) ponerModo(d, db > 450 ? 'ataque' : 'presa');
  } else if (d.modo == 'suicida') {
    // Derecho al jugador; si se pasa, da la vuelta
    vd = rel.clone().negate().setLength(k.vel).addScaledVector(b.v, 0.9);
    if (dist < 34 && !enTonel() && !S.land) {
      herirJugador(k.dano);
      golpeo = 1;
      drones.splice(drones.indexOf(d), 1);
      scene.remove(d.m);
      estallido(d.p, 11, j.v);
      onda(d.p, 90, 0.5, j.v);
      revisarOleada();
      return;
    }
  } else vd = seguirA(720, Math.sin(d.t * 0.22 + d.fase) * 260, 90 + d.lado * 40, 0.6);
  // Si lo tienes en la mira, quiebra con un tonel y suelta bengalas
  const mirado = -rel.angleTo(e.f) + 0.07 > 0 && !d.obj;
  if (!d.pesado && d.modo != 'suicida' && (d.esq -= dt) <= 0 && mirado && dist < 1000) {
    d.esq = d.as ? azar(1.6, 2.6) : azar(3, 5.5);
    d.quiebro = 0.55;
    d.dq = e.l.clone().multiplyScalar(signo()).addScaledVector(e.u, azar(-0.4, 0.9)).normalize();
    d.giro = 2 * Math.PI * signo();
    esquirlas(d.p, calm ? 3 : 10, 14, 0.5, '#fff0b0', d.v);
  }
  if (d.quiebro > 0) {
    d.quiebro -= dt;
    vd.addScaledVector(d.dq, k.vel * 0.9);
    giro *= 2;
  }
  volar(d, vd, giro, dt);
  const [ax_, ay, az] = TIPOS[d.tipo].ala;
  d.est.forEach((s, i) =>
    seguir(
      s,
      d.p.clone().add(
        V(i ? -ax_ : ax_, ay, az)
          .multiplyScalar(d.m.scale.x)
          .applyQuaternion(d.m.quaternion),
      ),
      dt,
      d.v,
    ),
  );
  // Tocado: humo primero, llamas después
  const mal = 1 - d.hp / d.max_;
  if (mal > 0.35 && (d.hum -= dt) <= 0) {
    d.hum = mal > 0.7 ? 0.07 : 0.13;
    humo(d.p, d.r * 0.3, 0.9, mal > 0.7 && Math.random() < 0.5 ? '#ff7a2a' : '#37312e', d.v.clone().multiplyScalar(0.9));
  }
  // Silbido y sacudida cuando pasa rozando
  if (dist < 80 != d.cerca) {
    d.cerca = !d.cerca;
    if (d.cerca) {
      barrido('sawtooth', 620, 90, 0.7, 0.09);
      shake = Math.max(shake, 0.3);
    }
  }
  if (S.land || d.modo == 'suicida') return;
  d.esp -= dt;
  const boca = () =>
    d.p.clone().add(
      V(signo() * 6.3, -0.5, -5)
        .multiplyScalar(d.m.scale.x)
        .applyQuaternion(d.m.quaternion),
    );
  if (d.pesado) {
    // Las torretas tiran hacia cualquier lado y estalla metralla cerca
    if (d.esp <= 0 && dist < 1400) {
      if (d.rafaga <= 0) {
        d.rafaga = 4;
        metralla(j);
      }
      d.esp = --d.rafaga > 0 ? 0.1 : azar(1.3, 2.4);
      disparoEnemigo(d.p.clone().addScaledVector(e.u, signo() * 5), j, k.bala, k.dano, true);
    }
    return;
  }
  const apunta = d.h.angleTo(rel) > Math.PI - 0.16 && db < 950 && db > 70;
  if (d.esp <= 0 && (((d.modo == 'ataque' || d.modo == 'cola') && apunta) || d.rafaga > 0)) {
    if (d.rafaga <= 0) d.rafaga = d.as ? 9 : 6;
    d.esp = --d.rafaga > 0 ? 0.08 : azar(0.8, 1.8);
    if (d.obj) trazar(boca(), d.obj.p.clone().add(azar3().multiplyScalar(26)), d.v, 'enemigo');
    else disparoEnemigo(boca(), j, k.bala, k.dano, true);
  }
  if (d.as && !d.obj && (d.mis -= dt) <= 0 && dist < 1400 && dist > 220 && d.modo != 'presa') {
    d.mis = d.jefe ? azar(3, 4.5) : azar(6, 9);
    for (const x of d.jefe ? [-1, 0, 1] : [0])
      lanzarCohete(
        d.p,
        d.h
          .clone()
          .multiplyScalar(200)
          .addScaledVector(e.l, x * 160),
      );
  }
};
// Proyectiles que estallan en el aire alrededor del jugador: asustan y sacuden, pero no dañan
const metralla = j => {
  const p = j.p.clone().add(azar3().normalize().multiplyScalar(azar(45, 110))),
    v = j.v.clone().multiplyScalar(0.85);
  estallido(p, 4, v);
  humo(p, 7, 1.8, '#1f1c1b', v);
};
// ---- Misiles enemigos: se esquivan con un giro brusco o se derriban ----
const lanzarCohete = (p, vr) => {
  if (cohetes.length > 7) return;
  const m = new T.Mesh(mallaMisil, matAs),
    k = AIRE.cohete,
    c = {
      m,
      n: 'Misil',
      perdido: false,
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
      e: estela('#ff4a4a', 4, 0.7, 0.16, 3.5, 0.55),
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
// Las bengalas engañan a los misiles cercanos
const despistar = () => {
  const j = jugador();
  let ya = false;
  for (const c of cohetes) {
    const d = c.p.distanceTo(j.p);
    if (c.perdido || d > AIRE.tonel.engana) continue;
    c.perdido = true;
    c.n = 'Misil perdido';
    c.t = Math.max(c.t, AIRE.cohete.dura - 1.2);
    c.vr.addScaledVector(up(c.p), -60);
    if (d < 260) ya = true;
  }
  if (!ya) return;
  toast('¡Esquive perfecto!', 1.5);
  rachaT = Math.max(rachaT, 5);
  cargarFuria(0.25);
  camaraLenta();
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
    if (!c.perdido) c.vr.lerp(rel.clone().setLength(k.vel), 1 - Math.exp(-k.giro * dt));
    c.b.lerp(j.v, 1 - Math.exp(-3 * dt));
    c.v.copy(c.b).add(c.vr);
    c.p.addScaledVector(c.v, dt);
    seguir(c.e, c.p, dt, c.b);
    const choca = !c.perdido && !enTonel() && dist < j.r + 5 + c.vr.length() * dt,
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
    c.m.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(c.vuelco * dt, 0, c.giro * dt)));
    seguir(c.e, c.p, dt, c.v);
    if ((c.h -= dt) <= 0) {
      c.h = 0.06;
      humo(c.p, 4, 1.6, c.t % 0.2 < 0.1 ? '#ff7a2a' : '#26211f', c.v.clone().multiplyScalar(0.85));
    }
    const suelo = c.p.length() - R - gr0(u) < 3;
    if (suelo) {
      // El resto no desaparece: rebota y rueda ardiendo por el suelo
      caidos.splice(caidos.indexOf(c), 1);
      const e = c.m.scale.x,
        v = c.v.clone(),
        baja = Math.min(0, v.dot(u));
      v.addScaledVector(u, -baja * 1.35);
      if (v.length() > 130) v.setLength(130);
      soltar({
        tipo: 'resto',
        m: c.m,
        p: c.p.clone().addScaledVector(u, 2),
        v,
        q: c.m.quaternion,
        w: V(c.vuelco, 0, c.giro).applyQuaternion(c.m.quaternion),
        h: [3.4 * e, 0.7 * e, 3.6 * e],
        dura: azar(16, 24),
        humo: 14,
      });
      estallido(c.p, c.r, null, 3);
      crater(c.p.clone(), 7);
      continue;
    }
    if (c.t < c.vida) continue;
    scene.remove(c.m);
    caidos.splice(caidos.indexOf(c), 1);
    estallido(c.p, c.r, c.v);
    onda(c.p, c.r * 5, 0.6, c.v);
    romper(c.p, c.v, 4, 1.6, 24, 'chapa', METAL);
  }
};
// ---- Nave nodriza: se destruye por el puente o acabando con sus cuatro motores ----
const crearNodriza = () => {
  const j = jugador(),
    e = ejesJ(j),
    m = new T.Group(),
    k = AIRE.nodriza;
  m.add(new T.Mesh(geoNodriza, matNodriza));
  const luces = new T.Mesh(geoLuces, brilla('#ffcf8a', 2.6)),
    franja = new T.Mesh(bx(24.3, 0.25, 86), brilla('#ff3a1a', 2.2)),
    carga = new T.Mesh(sp(4.2, 24, 16), brilla('#ff5a3a', 7));
  franja.position.y = 4.6;
  carga.position.copy(BOCA_N);
  carga.scale.setScalar(0.001);
  m.add(luces, franja, carga);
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
    canon: 8, // segundos hasta que dispare el cañón principal
    carga,
    flak: 2,
  };
  const parte = (nombre, x, y, z, hp, r, llama) => {
    const q = { n: nombre, off: V(x, y, z).multiplyScalar(TAMN), hp, r: r * TAMN, p: V(), v: n.v, llama, max_: hp };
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
    const meta = enEjes(e, [Math.sin(n.t * 0.11 - 1) * 420, 170 + 40 * Math.sin(n.t * 0.2), 720]),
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
    romper(n.p, n.v, 60, 15, 90, 'chapa', METAL, 70);
    empujar(n.p, 1300, 160);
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
  moverCanon(n, dt, j, dist);
  if ((n.flak -= dt) <= 0 && dist < 2000) {
    n.flak = azar(0.35, 0.9);
    metralla(j);
  }
  if ((n.esp -= dt) <= 0 && dist < 1900) {
    n.esp = k.torreta * azar(0.7, 1.3);
    for (const x of [-34, -12, 12, 34])
      disparoEnemigo(V(x, 4, azar(-40, 20)).multiplyScalar(TAMN).applyQuaternion(n.m.quaternion).add(n.p), j, 480, k.dano, true);
  }
  if ((n.mis -= dt) <= 0 && dist < 2200) {
    n.mis = azar(5, 8);
    for (const x of [-20, 20])
      lanzarCohete(V(x, 8, -20).multiplyScalar(TAMN).applyQuaternion(n.m.quaternion).add(n.p), e.u.clone().multiplyScalar(90));
  }
  if ((n.caza -= dt) <= 0 && drones.length < 6) {
    n.caza = azar(7, 11);
    for (const x of [-30, 30])
      ponerModo(crearCaza('caza', null, V(x, -8, 0).multiplyScalar(TAMN).applyQuaternion(n.m.quaternion).add(n.p)), 'ataque');
  }
};
// Cañón principal: avisa mientras carga y dispara un rayo. Se evita con el tonel en el momento del disparo.
const rayoN = new T.Mesh(cy(1, 1, 1, 20).translate(0, 0.5, 0), brilla('#ff6a4a', 6)),
  rayoNd = { t: 0, a: V(), b: V(), falla: false };
rayoN.visible = rayoN.frustumCulled = false;
scene.add(rayoN);
const moverCanon = (n, dt, j, dist) => {
  const k = AIRE.nodriza.canon;
  n.canon -= dt;
  const c = Math.max(0, 1 - n.canon / k.carga);
  n.carga.scale.setScalar(Math.max(0.001, c * (1 + 0.12 * Math.sin(n.t * 40))));
  if (n.canon <= k.carga && !n.avisado) {
    n.avisado = true;
    barrido('sawtooth', 70, 900, k.carga, 0.06);
  }
  if (n.canon > 0) return;
  n.canon = azar(...k.espera);
  n.avisado = false;
  if (dist > 2600) return;
  const falla = enTonel();
  Object.assign(rayoNd, { t: 0.45, falla, lado: azar3().setLength(falla ? 26 : 0) });
  barrido('square', 200, 40, 0.7, 0.12);
  shake = Math.max(shake, falla ? 0.4 : 0.9);
  if (falla) {
    toast('¡Esquivaste el cañón!', 2);
    camaraLenta();
  } else {
    herirJugador(k.dano);
    estallido(j.p.clone().addScaledVector(V(0, 0, -1).applyQuaternion(S.q), 9), 2.5, j.v);
  }
};
// ---- Oleadas ----
// Llegan de frente en formación de uve, cada escuadrilla por un lado
const escuadrilla = (tipo, cuantas, x, y, z) => {
  for (let i = 0; i < cuantas; i++) {
    const f = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
    const d = crearCaza(tipo, [x + f * 46, y + Math.abs(f) * 7, z + Math.abs(f) * 40]);
    if (tipo != 'kamikaze') ponerModo(d, 'ataque');
  }
};
const oleadaAerea = n => {
  const conN = n % AIRE.nodrizaCada == 0,
    conB = n % AIRE.nodrizaCada == 2,
    cazas = Math.min(AIRE.cazasMax, conN ? 4 : 5 + n),
    j = jugador();
  arrastrar(j, 1);
  const mitad = cazas > 4 ? Math.ceil(cazas / 2) : cazas;
  escuadrilla('caza', mitad, azar(-350, 350), azar(80, 200), 1500);
  escuadrilla('caza', cazas - mitad, azar(500, 800) * signo(), azar(120, 300), 1900);
  if (!conN) escuadrilla('as', Math.min(3, Math.floor(n / 2)), azar(-200, 200), 320, 2100);
  if (conB)
    for (let i = 0; i < Math.min(3, 1 + Math.floor(n / 6)); i++)
      crearCaza('bombardero', [azar(-300, 300), 160 + i * 70, 1700 + i * 200]);
  if (conN) crearNodriza();
  llamarEscuadron();
  const aviso = sorpresa(n);
  toast(conN ? '¡Nave nodriza! Dispara a los motores o al puente' : aviso, 3);
  if (aliados.length) radio(aliados[0].n, una(['Contactos al frente. ¡Vamos!', 'Los veo. Rompemos formación.', 'Te cubrimos.']));
};
const arrastrar = (j, k) => {
  const l = j.v.length();
  marco.lerp(j.v.clone().multiplyScalar(Math.max(0, 1 - AIRE.arrastre / Math.max(1, l))), k);
};
// Avisos de peligro: cañón, misil que te sigue o un caza recién pegado a la cola
let alarmaT = 0;
const alarmas = (dt, j) => {
  const mis = cohetes.filter(c => !c.perdido).map(c => c.p.distanceTo(j.p)),
    cerca = Math.min(...mis, 1e9),
    canon = nodriza && !nodriza.muere && nodriza.canon < AIRE.nodriza.canon.carga && nodriza.p.distanceTo(j.p) < 2600,
    detras = drones.some(d => d.modo == 'cola' && !d.obj && d.t > 1 && d.t < 5 && d.p.distanceTo(j.p) < 420),
    t = S.land
      ? ''
      : canon
        ? `¡Cañón principal! Esquiva en ${nf(Math.max(0, nodriza.canon), 1)} s`
        : cerca < 1100
          ? '¡Misil! Doble toque a {izquierda}'
          : detras
            ? '¡En tu cola! Esquiva o frena: {frenar}'
            : '';
  const a = $('alarma');
  a.hidden = !t;
  if (a.dataset.t != t) a.textContent = tx((a.dataset.t = t));
  if (cerca < 1100 && (alarmaT -= dt) <= 0) {
    alarmaT = 0.08 + cerca / 2200;
    beep(1400, 0.05);
  }
};
// Vapor en las puntas de las alas al virar fuerte
const vapor = [null, null];
const moverAire = (dt, j) => {
  rachaT = Math.max(0, rachaT - dt);
  moverCaidos(dt);
  const fuera = mode != 'nave' || S.land || cru || libre || gus || !cfg.enem;
  if (fuera && aliados.length) quitarAliados();
  if (mode != 'nave') {
    if (nodriza || cohetes.length) limpiarAire();
    $('alarma').hidden = true;
    return;
  }
  arrastrar(j, 1 - Math.exp(-4 * dt));
  if (!fuera) moverAliados(dt, j);
  alarmas(dt, j);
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
  dibujar(dt) {
    for (const c of [...cohetes, ...caidos, ...(nodriza ? [nodriza] : [])]) c.m.position.subVectors(c.p, C);
    for (const c of cohetes) c.m.quaternion.copy(mira_(c.vr, up(c.p)));
    rayoN.visible = rayoNd.t > 0 && !!nodriza;
    if (!rayoN.visible) return;
    rayoNd.t -= dt;
    const a = BOCA_N.clone().multiplyScalar(TAMN).applyQuaternion(nodriza.m.quaternion).add(nodriza.p),
      d = S.p.clone().add(rayoNd.lado).sub(a),
      l = d.length(),
      g = 1.5 * Math.min(1, rayoNd.t * 6);
    rayoN.position.subVectors(a, C);
    rayoN.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l));
    // Si falla, sigue de largo
    rayoN.scale.set(g, rayoNd.falla ? l * 4 : l, g);
  },
  datos: L => (L || !cfg.enem ? [] : [['Derribos', nf(derribos)]]),
  guardar: () => ({ derribos }),
  cargar: d => (derribos = Math.max(0, d.derribos | 0)),
  reiniciar: () => (derribos = 0),
});
