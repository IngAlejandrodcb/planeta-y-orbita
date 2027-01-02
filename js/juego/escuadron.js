// ESCUADRÓN: dos compañeros que vuelan en formación, atacan a los cazas y a veces piden ayuda. También la radio.
// Números en config/combate.js (aire.aliados).
const ALI = COMBATE.aire.aliados,
  aliados = [];
let radioT = 0,
  apuroT = 12;
const radio = (quien, texto) => {
  $('radio').innerHTML = `<b>${quien}</b> ${tx(texto)}`;
  $('radio').hidden = false;
  radioT = 3.2;
  beep(1500, 0.04);
};
const una = l => l[Math.floor(Math.random() * l.length)];
const llamarEscuadron = () => {
  const j = jugador();
  for (let i = aliados.length; i < ALI.cuantos; i++) {
    const s = i % 2 ? 1 : -1,
      n = ['Halcón 1', 'Halcón 2', 'Halcón 3', 'Halcón 4'].find(q => !aliados.some(a => a.n == q)),
      m = crearAliada();
    scene.add(m);
    m.quaternion.copy(S.q);
    aliados.push({
      n,
      m,
      lado: n == 'Halcón 1' ? -1 : 1,
      p: j.p.clone().add(V(s * 120, 90, 420).applyQuaternion(S.q)),
      h: V(0, 0, -1).applyQuaternion(S.q),
      s: 300,
      v: j.v.clone(),
      min: 110,
      max: 480,
      giro: 0,
      modo: 'forma',
      t: 0,
      esp: 0,
      fase: azar(0, 6),
      est: [estela('#4a9cff', 1.3, 0.3, 0.9), estela('#4a9cff', 1.3, 0.3, 0.9)],
    });
  }
};
const quitarAliado = a => {
  scene.remove(a.m);
  const i = aliados.indexOf(a);
  if (i >= 0) aliados.splice(i, 1);
  for (const d of drones) if (d.obj == a) soltarPresa(d);
};
const quitarAliados = () => [...aliados].forEach(quitarAliado);
// El perseguidor de un compañero vuelve a por el jugador
const soltarPresa = d => {
  d.obj = null;
  d.n = d.nom;
  ponerModo(d, 'fuga');
};
// Elige un caza para que persiga a un compañero delante del jugador
const pedirAyuda = () => {
  const a = una(aliados.filter(q => q.modo == 'caza' || q.modo == 'forma')),
    d = una(drones.filter(q => q.nave && !q.obj && !q.pesado && !q.jefe && q.modo != 'cola' && q.modo != 'suicida'));
  if (!a || !d) return;
  a.modo = 'apuro';
  a.t = 0;
  a.de = d;
  d.obj = a;
  d.n = 'Persigue a ' + a.n;
  ponerModo(d, 'cola');
  radio(a.n, una(['¡Tengo uno en la cola! ¡Quítamelo!', '¡Me persiguen, ayuda!', '¡No me lo quito de encima!']));
};
const moverAliados = (dt, j) => {
  const e = ejesJ(j),
    pv = j.v.clone().sub(marco),
    hay = drones.some(d => d.nave);
  if (hay && aliados.length && (apuroT -= dt) <= 0) {
    apuroT = azar(...ALI.apuro);
    if (!aliados.some(a => a.modo == 'apuro')) pedirAyuda();
  }
  for (const a of [...aliados]) {
    a.t += dt;
    if (a.modo == 'forma') llevarEmpuje(a, dt);
    const dist = a.p.distanceTo(j.p);
    if (dist > 4500) {
      quitarAliado(a);
      continue;
    }
    if (a.modo == 'forma' && hay && a.t > 2.5) {
      a.modo = 'caza';
      a.t = 0;
    }
    if (a.modo == 'caza' && !hay) {
      a.modo = 'forma';
      a.t = 0;
    }
    if (a.modo == 'forma') {
      // Al lado y un poco por delante, girando a la vez que el jugador
      const meta = V(a.lado * 36, 5 + Math.sin(a.t * 0.9 + a.fase), -38)
          .applyQuaternion(S.q)
          .add(j.p),
        falta = meta.sub(a.p);
      a.v.copy(j.v).addScaledVector(falta, Math.min(2.6, 480 / Math.max(1, falta.length())));
      a.p.addScaledVector(a.v, dt);
      sobreSuelo(a.p, 8);
      a.m.quaternion.slerp(S.q, 1 - Math.exp(-3.2 * dt));
      a.h.set(0, 0, -1).applyQuaternion(a.m.quaternion);
      a.s = Math.max(a.min, pv.length());
    } else if (a.modo == 'caza') {
      // Primero, el que persigue al jugador
      if (!a.b?.vivo() || a.t > 9) {
        const l = drones.filter(d => d.nave && d.p.distanceTo(j.p) < 2200);
        a.b = l.find(d => d.modo == 'cola' && !d.obj && !aliados.some(q => q != a && q.b == d)) || una(l);
        a.t = 0;
      }
      if (!a.b) continue;
      const rel = a.b.p.clone().sub(a.p),
        l = rel.length(),
        vb = a.b.v.clone().sub(marco);
      volar(a, vb.addScaledVector(rel, 0.8 * (1 - 120 / Math.max(l, 1))), ALI.giro, dt);
      if ((a.esp -= dt) <= 0 && l < ALI.alcance && a.h.angleTo(rel) < 0.2) {
        a.esp = 0.14;
        const da = Math.random() < 0.55;
        trazar(
          a.p.clone().add(V((a.ala = -(a.ala || 5.4)), 0, -2).applyQuaternion(a.m.quaternion)),
          a.b.p.clone().add(azar3().multiplyScalar(da ? 6 : 40)),
          a.v,
          'aliado',
        );
        if (da) a.b.herir(ALI.dano, a);
      }
    } else if (a.modo == 'apuro') {
      // Serpentea delante del jugador con el caza detrás
      const meta = j.p
        .clone()
        .addScaledVector(e.f, 330)
        .addScaledVector(e.l, Math.sin(a.t * 1.5 + a.fase) * 110)
        .addScaledVector(e.u, 20 + Math.sin(a.t * 1.1) * 45);
      volar(a, pv.clone().addScaledVector(meta.sub(a.p), 0.9), ALI.giro, dt);
      if (!a.de?.vivo()) {
        a.modo = 'caza';
        a.b = null;
        a.t = 0;
      } else if (a.t > ALI.aguanta) {
        soltarPresa(a.de);
        a.modo = 'retirada';
        a.t = 0;
        estallido(a.p, 5, a.v);
        radio(a.n, una(['Me han dado. Me retiro.', 'Motor tocado, vuelvo a la base.']));
      }
    } else {
      volar(a, e.u.clone().multiplyScalar(0.9).addScaledVector(e.f, 0.5).multiplyScalar(420), 1.2, dt);
      if ((a.esp -= dt) <= 0) {
        a.esp = 0.07;
        humo(a.p, 3, 1.4, '#2b2624', a.v.clone().multiplyScalar(0.9));
      }
      if (a.t > 7) {
        quitarAliado(a);
        continue;
      }
    }
    a.est.forEach((s, i) => seguir(s, a.p.clone().add(V(i ? -5.5 : 5.5, 0, 3).applyQuaternion(a.m.quaternion)), dt, a.v));
  }
};
modulo({
  dibujar(dt) {
    if (radioT > 0 && (radioT -= dt) <= 0) $('radio').hidden = true;
    for (const a of aliados) a.m.position.subVectors(a.p, C);
  },
});
