// ENEMIGOS: drones por oleadas y un puesto con torretas cerca de la baliza de cada mundo. También la salud del jugador.
P.hp = 1;
let golpeT = 0,
  sinGolpe = 99;
const jugador = () => {
  if (mode == 'pie') {
    const u = up(P.p);
    return { p: P.p.clone().addScaledVector(u, 1.1), v: P.v.clone().addScaledVector(u, P.vr), r: 0.9 };
  }
  return { p: S.p.clone(), v: S.land ? V() : S.v.clone(), r: enTonel() ? 0 : 4.5 };
};
const herirJugador = n => {
  golpeT = 1;
  sinGolpe = 0;
  shake = Math.max(shake, 0.35);
  if (cfg.dios) return;
  if (mode == 'pie') {
    P.hp -= n;
    if (P.hp > 0) return;
    P.hp = 1;
    ox = 1;
    faint = 0;
    P.p.copy(S.p);
    leave();
    limpiarDrones();
    toast('Has caído. La nave te ha rescatado', 5);
    save();
  } else {
    S.hp -= n / mejora('blindaje');
    if (S.hp <= 0) {
      limpiarDrones();
      destruirNave();
    }
  }
};
const premio = n => {
  const m = BD[act_].mineral;
  inv[m] += n;
  toast('+' + n + ' ' + MINERALES[m].n.toLowerCase(), 1.5);
};
// ---- Drones ----
const geoDron = geo([
    [new T.OctahedronGeometry(0.8, 1), '#3a3f4a', 0, 0, 0, 0, 0, 0, 1, 0.6, 1.1],
    [sp(0.3, 10, 8), '#ff2a1f', 0, 0, -0.72],
    [bx(2.6, 0.08, 0.4), '#8b1d18', 0, 0.05, 0.1],
    [cy(0.34, 0.34, 0.12, 12), '#1a1d23', 1.35, 0.08, 0.1],
    [cy(0.34, 0.34, 0.12, 12), '#1a1d23', -1.35, 0.08, 0.1],
    [bx(0.08, 0.7, 0.4), '#8b1d18', 0, 0.4, 0.4],
  ]),
  drones = [],
  balas = [],
  oleada = { t: COMBATE.oleada.primera, n: 0 };
const matDron = mat.clone();
matDron.emissive = new T.Color('#3a0806');
const limpiarDrones = () => {
  for (const d of drones) scene.remove(d.m);
  limpiarAire();
  quitarAliados();
  pararLocura();
  drones.length = balas.length = 0;
  oleada.t = COMBATE.oleada.minimo;
};
// Una oleada a pie. Los cazas de la nave están en aereo.js.
const crearDron = (i, n) => {
  const j = jugador(),
    u = up(j.p),
    d = {
      m: new T.Mesh(geoDron, matDron),
      hp: COMBATE.dron.vida,
      r: 1.5,
      nave: false,
      fase: (i / n) * 6.28 + Math.random(),
      esp: 2 + Math.random() * 2,
      p: j.p.clone().addScaledVector(P.f, 130).addScaledVector(u, 50).add(azar3().multiplyScalar(60)),
      v: j.v.clone(),
      n: 'Dron',
    };
  d.vivo = () => d.hp > 0;
  d.herir = k => {
    if (d.hp <= 0 || (d.hp -= k) > 0) return;
    scene.remove(d.m);
    drones.splice(drones.indexOf(d), 1);
    estallido(d.p, 4, d.v.clone().multiplyScalar(0.3));
    onda(d.p, 22, 0.5);
    romper(d.p, d.v, 7, 0.45, 9, 'chapa', METAL);
    empujar(d.p, 14, 9);
    racha = rachaT > 0 ? racha + 1 : 1;
    rachaT = 5;
    celebrar(d, COMBATE.dron.premio, Math.min(racha, 5));
    premio(COMBATE.dron.premio);
    revisarOleada();
  };
  d.m.frustumCulled = false;
  scene.add(d.m);
  drones.push(d);
};
// Cuando no queda nadie, cuenta atrás para la siguiente
const revisarOleada = () => {
  // Aún vienen refuerzos
  if (drones.length || nodriza || (mode == 'nave' && evento.refuerzos > 0)) return;
  const [a, b] = mode == 'nave' ? COMBATE.aire.espera : [COMBATE.oleada.minimo, COMBATE.oleada.maximo];
  oleada.t = a + Math.random() * (b - a);
  toast('Oleada ' + oleada.n + ' superada', 3);
};
const nuevaOleada = () => {
  oleada.n++;
  oleada.t = 6; // por si quedan refuerzos por llegar
  if (mode == 'nave') oleadaAerea(oleada.n);
  else {
    const n = Math.min(COMBATE.oleada.dronesMax, 1 + Math.ceil(oleada.n / 2));
    for (let i = 0; i < n; i++) crearDron(i, n);
    toast('¡Drones enemigos! Fuego: {fuego}. Otra arma: {cambiar}', 4);
  }
  beep(220, 0.5);
};
const disparoEnemigo = (p, j, vel, dano, nave) => {
  const t = p.distanceTo(j.p) / vel,
    d = j.p.clone().sub(p).normalize().add(azar3().multiplyScalar(0.06)).normalize();
  balas.push({ p: p.clone(), v: d.multiplyScalar(vel).addScaledVector(j.v, nave ? 1 : 0.5), t: t + 1.5, dano, g: nave ? 3 : 1 });
  if (balas.length > 200) balas.shift();
};
const moverDrones = (dt, j) => {
  const nave = mode == 'nave',
    u = up(j.p),
    f = tang(u, V(0.3, 0.8, 0.5)),
    l = V().crossVectors(f, u).normalize();
  for (let i = drones.length - 1; i >= 0; i--) {
    const d = drones[i];
    if (!d) return; // un kamikaze acaba de derribar la nave y ya no quedan enemigos
    const dist = d.p.distanceTo(j.p);
    if (dist > 5000 || d.nave != nave) {
      scene.remove(d.m);
      drones.splice(i, 1);
      if (!drones.length) oleada.t = 20;
      continue;
    }
    if (d.nave) {
      moverCaza(d, dt, j, dist);
      continue;
    }
    d.fase += dt * 0.4;
    const q = j.p
      .clone()
      .addScaledVector(f, Math.cos(d.fase) * 34)
      .addScaledVector(l, Math.sin(d.fase) * 34)
      .addScaledVector(u, 9 + 4 * Math.sin(d.fase * 2.3))
      .sub(d.p)
      .multiplyScalar(1.3);
    if (q.length() > 26) q.setLength(26);
    d.v.lerp(q.add(j.v), 1 - Math.exp(-3 * dt));
    d.p.addScaledVector(d.v, dt);
    llevarEmpuje(d, dt);
    sobreSuelo(d.p, 3);
    if ((d.esp -= dt) <= 0 && dist < 110) {
      d.esp = 1.6 + Math.random() * 1.8;
      disparoEnemigo(d.p, j, 42, COMBATE.dron.danoPie, false);
    }
  }
};
const sobreSuelo = (p, h) => {
  const u = up(p),
    min = R + gr0(u) + h;
  if (p.length() < min) p.copy(u).multiplyScalar(min);
};
const moverBalas = (dt, j) => {
  for (let i = balas.length - 1; i >= 0; i--) {
    const b = balas[i],
      a = b.p.clone().sub(j.p).addScaledVector(j.v, dt);
    b.p.addScaledVector(b.v, dt);
    // Punto más cercano al jugador durante este paso
    const s = b.p.clone().sub(j.p).sub(a),
      k = Math.max(0, Math.min(1, -a.dot(s) / (s.lengthSq() || 1)));
    const paso = a.addScaledVector(s, k).length();
    // Zumbido de las que pasan cerca
    if (mode == 'nave' && paso < 16 && !b.zum && Math.random() < 0.5) {
      b.zum = true;
      barrido('triangle', 900, 260, 0.12, 0.03);
    }
    if (paso < j.r) {
      balas.splice(i, 1);
      herirJugador(b.dano);
      if (!balas.length) return;
    } else if ((b.t -= dt) < 0 || b.p.length() - R < gr0(up(b.p))) {
      if (b.t > 0) esquirlas(b.p, 3, 3, 0.1, '#ff8a5c');
      balas.splice(i, 1);
    }
  }
};
// ---- Puesto enemigo ----
const GEOP = {
  radar: geo([
    [cy(0.5, 1.1, 8, 8), '#5a606c', 0, 4, 0],
    [bx(5, 1.4, 5), '#3a3f4a', 0, 0.7, 0],
    [new T.SphereGeometry(2.6, 16, 8, 0, 6.3, 0, 1.1), '#b9bec8', 0, 7.2, 0, 2.3, 0, 0],
    [sp(0.35, 8, 6), '#ff2a1f', 0, 9, 0],
  ]),
  cupula: geo([
    [new T.SphereGeometry(4.6, 20, 10, 0, 6.3, 0, 1.6), '#7d838f', 0, 0, 0],
    [cy(4.8, 4.9, 0.6, 20), '#8b1d18', 0, 0.3, 0],
    [bx(1.8, 2.6, 1.4), '#23282f', 0, 1.3, -4.4],
  ]),
  tanque: geo([
    [cap(1.5, 1.8), '#d9791e', 0, 2.3, 0],
    [cy(1.56, 1.56, 0.35), '#23282f', 0, 2.3, 0],
    [cy(1.3, 1.6, 0.5), '#3a3f4a', 0, 0.25, 0],
  ]),
  torreta: geo([
    [cy(1, 1.6, 1.6, 10), '#3a3f4a', 0, 0.8, 0],
    [sp(1, 12, 8), '#8b1d18', 0, 2, 0],
    [cy(0.16, 0.2, 2.6, 8), '#1a1d23', 0.35, 2.1, -1.4, Math.PI / 2],
    [cy(0.16, 0.2, 2.6, 8), '#1a1d23', -0.35, 2.1, -1.4, Math.PI / 2],
  ]),
};
const NOMBRES = { radar: 'Radar', cupula: 'Cúpula', tanque: 'Combustible', torreta: 'Torreta' },
  rotosP = BD.map(() => 0);
let puesto = { b: null, mundo: -1, lista: [], c: V() };
const armarPuesto = () => {
  for (const e of puesto.lista) scene.remove(e.m);
  const o = up(beacon),
    a = tang(o, V(0.2, 0.9, 0.3)),
    b = V().crossVectors(o, a);
  let mejor = null,
    mq = -1e9;
  for (let i = 0; i < 36; i++) {
    const k = i * 0.7,
      s = 380 + (i % 3) * 60,
      u = o
        .clone()
        .addScaledVector(a, (Math.cos(k) * s) / R)
        .addScaledVector(b, (Math.sin(k) * s) / R)
        .normalize(),
      h = gh(u),
      nx = tang(u, V(0.3, 0.8, 0.5)),
      nz = V().crossVectors(u, nx);
    let q = -(h < 6 ? 1000 : 0) - Math.abs(h - gh(o)) * 0.05;
    // Cuenta la peor pieza, no solo el centro: ninguna debe quedar en una pared ni muy por debajo de las demás
    let peor = nrm(u).dot(u) * 100;
    for (const k of COMBATE.puesto) {
      const v = u
        .clone()
        .addScaledVector(nx, k.x / R)
        .addScaledVector(nz, k.z / R)
        .normalize();
      peor = Math.min(peor, nrm(v).dot(v) * 100 - Math.abs(gh(v) - h) * 0.5);
    }
    q += peor;
    if (q > mq) {
      mq = q;
      mejor = u;
    }
  }
  const nx = tang(mejor, V(0.3, 0.8, 0.5)),
    nz = V().crossVectors(mejor, nx);
  puesto = { b: beacon, mundo: act_, c: mejor.clone().multiplyScalar(R + gr0(mejor)), lista: [] };
  COMBATE.puesto.forEach((k, i) => {
    if ((rotosP[act_] >> i) & 1) return;
    const e = {
      m: new T.Mesh(GEOP[k.tipo], k.tipo == 'torreta' ? matDron : mat),
      tipo: k.tipo,
      n: NOMBRES[k.tipo],
      hp: k.vida,
      r: k.r,
      esp: 1 + i * 0.3,
      u: mejor
        .clone()
        .addScaledVector(nx, k.x / R)
        .addScaledVector(nz, k.z / R)
        .normalize(),
      pie: V(),
      p: V(),
    };
    e.vivo = () => e.hp > 0;
    e.herir = n => {
      if (e.hp <= 0 || (e.hp -= n) > 0) return;
      rotosP[act_] |= 1 << i;
      scene.remove(e.m);
      puesto.lista.splice(puesto.lista.indexOf(e), 1);
      const fin = !puesto.lista.length;
      premio(k.premio + (fin ? COMBATE.premioPuesto : 0));
      if (fin)
        toast(
          '¡Puesto enemigo destruido! +' + (k.premio + COMBATE.premioPuesto) + ' ' + MINERALES[BD[act_].mineral].n.toLowerCase(),
          6,
        );
      romper(e.p, V(), k.tipo == 'tanque' ? 12 : 22, k.r * 0.3, 14, k.tipo == 'tanque' ? 'chapa' : 'bloque', HORMIGON, k.r * 0.5);
      explotar(e.p.clone(), k.crater, k.tipo == 'tanque' ? 10 : 4, true, true);
    };
    e.alto = k.alto;
    e.m.quaternion.copy(level(e.u, nx.clone().applyAxisAngle(mejor, i)));
    e.m.frustumCulled = false;
    scene.add(e.m);
    puesto.lista.push(e);
  });
  recolocarPuesto();
};
const recolocarPuesto = () => {
  for (const e of puesto.lista) {
    e.pie.copy(e.u).multiplyScalar(R + gr0(e.u) - 0.3);
    e.p.copy(e.pie).addScaledVector(e.u, e.alto);
  }
};
const moverPuesto = (dt, j) => {
  const nave = mode == 'nave',
    k = COMBATE.torreta;
  for (const e of puesto.lista) {
    const d = e.p.distanceTo(j.p);
    if (mode == 'pie') {
      // Las construcciones no se atraviesan
      const q = P.p.clone().sub(e.pie);
      q.addScaledVector(e.u, -q.dot(e.u));
      const l = q.length();
      if (l < e.r * 0.9 && l > 0.01 && d < 9) P.p.addScaledVector(q, (e.r * 0.9 - l) / l);
    }
    if (e.tipo != 'torreta' || !cfg.enem || (nave && S.land) || cru) continue;
    if (d > (nave ? k.alcanceNave : k.alcancePie)) continue;
    e.m.quaternion.slerp(level(e.u, j.p.clone().sub(e.p)), 1 - Math.exp(-4 * dt));
    if ((e.esp -= dt) <= 0) {
      e.esp = k.espera * (0.8 + Math.random() * 0.5);
      disparoEnemigo(
        e.p.clone().addScaledVector(e.u, 0.2),
        j,
        nave ? 320 : 50,
        nave ? COMBATE.dron.danoNave : COMBATE.dron.danoPie,
        nave,
      );
    }
  }
};
const objetivos = () => [...drones, ...cohetes, ...(nodriza ? nodriza.partes : []), ...puesto.lista];
// ---- Dibujo y avisos ----
const mallaBalas = new T.InstancedMesh(
  sp(0.16, 8, 6).scale(1, 1, 5),
  new T.MeshBasicMaterial({ color: '#ff4a33', toneMapped: false, fog: false }),
  200,
);
mallaBalas.frustumCulled = false;
mallaBalas.count = 0;
scene.add(mallaBalas);
const marcasE = [...Array(4)].map(() => {
  const e = document.createElement('div');
  e.className = 'mk en';
  e.hidden = true;
  $('marcas').append(e);
  return e;
});
modulo({
  simular(dt) {
    const j = jugador();
    if (puesto.b !== beacon || puesto.mundo != act_) {
      limpiarDrones();
      armarPuesto();
    }
    sinGolpe += dt;
    if (sinGolpe > 5) P.hp = Math.min(1, P.hp + dt * 0.08);
    if (sinGolpe > 8 && mode == 'nave' && !S.land) S.hp = Math.min(1, S.hp + dt * 0.02);
    const alt = j.p.length() - R,
      rapido = cru || libre || gus || S.v.length() > 2500,
      calma = !cfg.enem || obj < 1 || (mode == 'nave' && (S.land || rapido || S.auto || alt - gr0(up(j.p)) < 60));
    if (!cfg.enem || (mode == 'nave' && (S.land || cru))) {
      if (drones.length || balas.length || nodriza) limpiarDrones();
    } else if (mode == 'nave' && rapido) {
      // Con el hiperturbo se los deja atrás
      if (drones.length || nodriza) limpiarDrones();
    } else if (!drones.length && !nodriza && !calma && !(mode == 'nave' && evento.refuerzos > 0) && (oleada.t -= dt) <= 0)
      nuevaOleada();
    if (mode == 'nave') oleada.t = Math.min(oleada.t, COMBATE.oleada.vuelo);
    moverDrones(dt, j);
    moverAire(dt, j);
    moverPuesto(dt, j);
    moverBalas(dt, j);
  },
  accion(c) {
    if (c != ACCION.dios) return;
    cfg.dios = !cfg.dios;
    $('dios').checked = cfg.dios;
    guardarCfg();
    toast(cfg.dios ? 'Modo dios activado: nada te hace daño' : 'Modo dios desactivado: ten cuidado');
  },
  dibujar(dt) {
    const j = jugador(),
      m4 = new T.Matrix4(),
      z = V(0, 0, 1);
    for (const d of drones) {
      d.m.position.subVectors(d.p, C);
      if (d.nave) continue;
      const u = up(d.p);
      d.m.quaternion.slerp(level(u, j.p.clone().sub(d.p)), 1 - Math.exp(-6 * dt));
    }
    for (const e of puesto.lista) {
      e.m.visible = e.p.distanceTo(C) < 9000 && puesto.mundo == act_;
      e.m.position.subVectors(e.pie, C);
    }
    balas.forEach((b, i) => {
      const rel = b.v.clone().sub(mode == 'nave' ? j.v : V());
      mallaBalas.setMatrixAt(
        i,
        m4.compose(
          b.p.clone().sub(C),
          new T.Quaternion().setFromUnitVectors(z, rel.normalize()),
          V(1, 1, 1).multiplyScalar(Math.min(b.g, 0.5 + b.p.distanceTo(C) / 120)),
        ),
      );
    });
    mallaBalas.count = balas.length;
    mallaBalas.instanceMatrix.needsUpdate = true;
    golpeT = Math.max(0, golpeT - dt * 2.5);
    $('golpe').style.opacity = golpeT * 0.7;
    // Los enemigos más cercanos; las construcciones solo de cerca
    const l = ready
      ? [
          ...cohetes,
          ...drones,
          ...(nodriza ? nodriza.partes : []),
          ...puesto.lista.filter(e => e.tipo == 'torreta' && e.p.distanceTo(j.p) < (mode == 'pie' ? 250 : 900)),
        ]
          .sort((a, b) => a.p.distanceTo(j.p) - b.p.distanceTo(j.p))
          .slice(0, 4)
      : [];
    marcasE.forEach((e, i) =>
      l[i]
        ? mark(e, l[i].p.clone().addScaledVector(up(l[i].p), l[i].r), l[i].tipo == 'caza' && !l[i].obj ? '' : l[i].n)
        : (e.hidden = true),
    );
    const lejos = puesto.c.distanceTo(j.p);
    ready && puesto.lista.length && puesto.mundo == act_ && lejos < 3000 && !l.some(e => e.tipo)
      ? mark($('m4'), puesto.c.clone().addScaledVector(up(puesto.c), 12), 'Puesto enemigo')
      : ($('m4').hidden = true);
  },
  datos: L => (cfg.dios ? [['Modo dios', 'Sí']] : L ? [['Salud', nf(P.hp * 100) + ' %']] : []),
  guardar: () => ({ rotosP: [...rotosP], oleadas: oleada.n }),
  cargar(d) {
    BD.forEach((_, b) => (rotosP[b] = d.rotosP?.[b] & 255));
    oleada.n = Math.max(0, d.oleadas | 0);
  },
  reiniciar() {
    rotosP.fill(0);
    limpiarDrones();
    puesto.b = null;
    oleada.n = 0;
    oleada.t = COMBATE.oleada.primera;
    P.hp = 1;
  },
});
