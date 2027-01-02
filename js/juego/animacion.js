// ANIMACIÓN: mueve el esqueleto del astronauta (js/modelos/traje.js). No guarda poses: calcula dónde va cada pie y cada mano
// y dobla rodillas y codos para llegar. Los pies se quedan quietos en el suelo mientras cargan peso y siguen la pendiente.
let tiro = 9, // segundos desde el último disparo a pie
  culata = 0; // retroceso, de 1 a 0
const disparoPie = fuerza => {
  if (mode != 'pie') return;
  tiro = 0;
  culata = Math.max(culata, fuerza);
};
const animar = (() => {
  const H = huesos,
    largo = (a, b) => HUESOS[a][2] - HUESOS[b][2],
    MUSLO = largo('musloD', 'piernaD'),
    PIERNA = largo('piernaD', 'pieD'),
    BRAZO = largo('brazoD', 'antebrazoD'),
    ANTE = largo('antebrazoD', 'manoD'),
    Q = (x, y, z, o) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, o)),
    suave = (v, dt) => 1 - Math.exp(-v * dt),
    base = new T.Matrix4();
  let fase = 0,
    pasoAnt = 0,
    mueve = 0, // 0 quieto, 1 en marcha
    aire = 0,
    mira = 0, // 0 arma baja, 1 apuntando
    rumbo = 0, // hacia dónde giran las caderas al ir de lado
    vr = 0,
    golpe = 0, // flexión al caer
    golpeV = 0,
    bajaP = 0,
    gira = 0;
  const fAnt = V(0, 0, 1),
    desnivel = [0, 0],
    // Articulación de dos huesos: pone a y b (longitudes l1 y l2) para que la punta llegue a meta
    doblar = (a, b, de, meta, l1, l2, polo, signo) => {
      const d = meta.clone().sub(de),
        l = Math.min(l1 + l2 - 0.002, Math.max(0.12, d.length()));
      d.normalize();
      const c = (l1 * l1 + l * l - l2 * l2) / (2 * l1 * l),
        p = polo.clone().addScaledVector(d, -polo.dot(d)).normalize(),
        codo = d
          .clone()
          .multiplyScalar(c * l1)
          .addScaledVector(p, Math.sqrt(Math.max(0, 1 - c * c)) * l1),
        x = V().crossVectors(d, p).multiplyScalar(signo),
        orienta = y => new T.Quaternion().setFromRotationMatrix(base.makeBasis(x, y, V().crossVectors(x, y))),
        q1 = orienta(codo.clone().divideScalar(-l1)),
        q2 = orienta(codo.clone().sub(d.multiplyScalar(l)).normalize());
      a.quaternion.copy(q1);
      b.quaternion.copy(q1.clone().invert().multiply(q2));
      return q2;
    };
  return (dt, t, u) => {
    const inv = man.quaternion.clone().invert(),
      vl = P.v.clone().applyQuaternion(inv),
      v = vl.length(),
      g = BD[act_].g,
      flot = Math.min(1.5, Math.max(1, (9.8 / g) ** 0.25)), // con poca gravedad, zancadas largas y altas
      corre = ss(5.5, 9.5, v);
    // ---- Estado ----
    mueve += (ss(0.15, 1.4, v) - mueve) * suave(9, dt);
    aire += ((P.gnd ? 0 : 1) - aire) * suave(P.gnd ? 14 : 8, dt);
    if (P.gnd && vr < -2) golpeV -= Math.min(2.6, -vr * 0.22);
    vr = P.vr;
    golpeV += (-golpe * 190 - golpeV * 17) * Math.min(dt, 0.03);
    golpe = Math.max(-0.3, golpe + golpeV * Math.min(dt, 0.03));
    tiro += play ? dt : 0;
    culata *= Math.exp(-11 * dt);
    const apunta = tiro < 1.4 || key[ACCION.fuego] || key[ACCION.disparar] || key[ACCION.misil] || fijo;
    mira += ((apunta ? 1 : 0) - mira) * suave(apunta ? 16 : 5, dt);
    const giro = dt > 0 ? fAnt.angleTo(P.f) / dt : 0;
    fAnt.copy(P.f);
    gira += (Math.min(1, giro * 0.5) * (1 - mueve) - gira) * suave(8, dt);
    // Las caderas miran hacia donde se camina; al ir hacia atrás, al revés
    let r = v > 0.3 ? Math.atan2(-vl.x, -vl.z) : 0;
    if (Math.abs(r) > 1.8) r -= Math.sign(r) * Math.PI;
    rumbo += (Math.max(-0.9, Math.min(0.9, r)) * 0.75 * mueve - rumbo) * suave(9, dt);
    // ---- Paso ----
    const zancada = Math.min(4.3, 1 + 0.27 * v) * flot,
      apoyo = Math.min(0.62, 0.78 / zancada),
      L = apoyo * zancada,
      avance = Math.min(1, Math.max(0, P.walk - pasoAnt));
    pasoAnt = P.walk;
    fase = (fase + avance / zancada + gira * dt * 1.3) % 1;
    const dir = v > 0.05 ? vl.clone().setY(0).normalize() : V(0, 0, -1),
      rebote = Math.cos(4 * Math.PI * (fase - apoyo / 2)),
      yawP = Q(0, rumbo, 0),
      agua = gh(u) < -0.3 && P.gnd,
      rp = P.p.length(),
      pies = [0, 1].map(i => {
        const s = i ? -1 : 1,
          f = (fase + i * 0.5) % 1;
        let k,
          y = 0,
          th; // giro de la puntera hacia abajo
        if (f < apoyo) {
          const q = f / apoyo;
          k = 0.36 - q;
          th = 0.75 * ss(0.5, 1, q) - 0.28 * (1 - ss(0, 0.16, q));
        } else {
          const q = (f - apoyo) / (1 - apoyo),
            e = q * q * (3 - 2 * q);
          k = -0.64 + e;
          y = Math.min(0.42, 0.06 + 0.032 * v) * Math.sin(Math.PI * q ** 0.8);
          th = 0.75 + (0.35 + 0.65 * corre) * Math.sin(Math.PI * Math.min(1, q * 1.7)) * 0.9 - 1.03 * ss(0.3, 0.95, q);
        }
        const pos = V(s * (0.13 - 0.035 * corre), 0, 0).applyQuaternion(yawP);
        pos.addScaledVector(dir, k * L * mueve);
        pos.y = y * mueve + 0.07 * gira * Math.max(0, Math.sin(2 * Math.PI * (fase + i * 0.5)));
        th *= mueve;
        // Altura del terreno debajo de cada pie
        const w = pos.clone().setY(0).applyQuaternion(man.quaternion).add(P.p),
          h = agua ? 0 : Math.max(-0.35, Math.min(0.35, gr0(up(w)) + R - rp)) * (1 - aire);
        desnivel[i] += (h - desnivel[i]) * suave(22, dt);
        pos.y += desnivel[i];
        // En el aire: una rodilla arriba y la otra pierna atrás; con el jetpack, las dos colgando
        if (aire > 0.01) {
          const j = P.jet ? 1 : 0,
            a = i
              ? V(s * 0.12, 0.16 + 0.05 * Math.sin(t * 2.1), 0.3 - 0.06 * j)
              : V(s * 0.12, 0.3 - 0.16 * j + 0.05 * Math.sin(t * 1.7), -0.2 + 0.34 * j);
          pos.lerp(a, aire);
          th += (0.75 - th) * aire;
        }
        return { s, pos, th };
      });
    bajaP += (Math.min(0, desnivel[0], desnivel[1]) * 0.85 - bajaP) * suave(14, dt);
    // ---- Tronco ----
    const bota = (0.022 + 0.032 * Math.min(1, v / 6)) * (flot * 2 - 1) * mueve * (1 - aire),
      sen = Math.sin(2 * Math.PI * (fase - apoyo / 2 + 0.25)),
      respira = Math.sin(t * 1.7) * (1 - mueve),
      incl = (0.05 * mueve + 0.2 * corre) * -dir.z * (1 - aire) + (P.jet ? 0.22 : 0.08) * aire * Math.min(1, v / 4) - golpe * 1.1;
    H.pelvis.position.set(
      0.018 * Math.sin(2 * Math.PI * (fase - apoyo / 2) + Math.PI / 2) * mueve * (1 - corre) +
        0.006 * Math.sin(t * 0.6) * (1 - mueve),
      0.9 - 0.035 * mueve - 0.03 * corre - bota * rebote + golpe + bajaP - 0.02 * gira,
      0,
    );
    const qPel = Q(-incl * 0.45, rumbo + 0.13 * sen * mueve, 0.04 * sen * mueve * (1 - corre), 'YXZ');
    H.pelvis.quaternion.copy(qPel);
    // El pecho sigue mirando al frente; al apuntar se pone de lado, con el hombro izquierdo delante
    const qTor = Q(
      -incl * 0.75 + P.pit * 0.3 * mira + 0.012 * respira,
      -0.55 * mira - 0.16 * sen * mueve * (1 - mira * 0.7),
      -0.03 * sen * mueve - vl.x * 0.012 * mueve,
      'YXZ',
    );
    H.torso.quaternion.copy(qPel.clone().invert().multiply(qTor));
    const pTor = H.torso.position.clone().applyQuaternion(qPel).add(H.pelvis.position),
      qCab = Q(
        P.pit * 0.75,
        (0.18 * Math.sin(t * 0.43) + 0.1 * Math.sin(t * 1.1)) * (1 - mueve) * (1 - mira),
        -0.07 * mira,
        'YXZ',
      );
    H.cabeza.quaternion.copy(qTor.clone().invert().multiply(qCab));
    // ---- Piernas ----
    pies.forEach(({ s, pos, th }) => {
      const L_ = s > 0 ? 'D' : 'I',
        // El pie gira sobre la puntera: el talón sube y el tobillo con él
        qPie = Q(0, rumbo - s * 0.12 * (1 - corre), 0).multiply(Q(-th, 0, 0)),
        punta = V(0, -0.075, -0.115),
        tob = pos
          .clone()
          .add(V(0, 0.1, 0))
          .add(
            th > 0
              ? punta
                  .clone()
                  .applyQuaternion(Q(0, rumbo, 0))
                  .sub(punta.clone().applyQuaternion(Q(0, rumbo, 0).multiply(Q(-th, 0, 0))))
              : V(0, Math.sin(-th) * 0.06, 0),
          ),
        cad = H['muslo' + L_].position.clone().applyQuaternion(qPel).add(H.pelvis.position),
        iP = qPel.clone().invert(),
        meta = tob.sub(cad).applyQuaternion(iP),
        polo = V(s * 0.12, 0.05, -1)
          .applyQuaternion(Q(0, rumbo, 0))
          .applyQuaternion(iP),
        q2 = doblar(H['muslo' + L_], H['pierna' + L_], V(), meta, MUSLO, PIERNA, polo, 1);
      H['pie' + L_].quaternion.copy(q2.clone().invert().multiply(iP).multiply(qPie));
    });
    // ---- Lanzador ----
    const baja = Q(-0.42 + 0.05 * rebote * mueve, 0.82 + 0.1 * sen * mueve, 0.25, 'YXZ'),
      alza = Q(P.pit + culata * 0.07, 0, 0),
      qA = baja.clone().slerp(alza, mira),
      pecho = pTor.clone().add(V(0, 0.38, 0).applyQuaternion(qTor)),
      pA = pecho
        .clone()
        .add(V(0.055, -0.255 + 0.015 * sen * mueve, -0.275).applyQuaternion(Q(-incl, 0, 0)))
        .lerp(
          pecho
            .clone()
            .add(V(0.11, -0.02, 0))
            .add(V(0, 0, -0.3 + culata * 0.07).applyQuaternion(alza)),
          mira,
        );
    // Con el jetpack o cayendo, los brazos se abren un poco
    lanzador.position.copy(pA);
    lanzador.quaternion.copy(qA);
    const iT = qTor.clone().invert(),
      enTor = p => p.clone().applyQuaternion(qA).add(pA).sub(pTor).applyQuaternion(iT);
    for (const [L_, s, mun, pal, polo] of [
      ['D', 1, V(0.03, -0.1, 0.165), V(-0.01, -0.06, 0.04), V(0.75, -0.75, 0.55)],
      ['I', -1, V(-0.065, -0.14, -0.13), V(0.005, -0.045, -0.24), V(-0.65, -1, 0.35)],
    ]) {
      const m = enTor(mun),
        b = H['brazo' + L_],
        q2 = doblar(b, H['antebrazo' + L_], b.position, m, BRAZO, ANTE, polo, -1),
        y = m.clone().sub(enTor(pal)).normalize(),
        // La palma mira al arma
        x = V(1, 0, 0).applyQuaternion(iT.clone().multiply(qA)).addScaledVector(y, 0);
      if (s < 0) x.add(V(0, -0.9, 0).applyQuaternion(iT.clone().multiply(qA)));
      x.addScaledVector(y, -x.dot(y)).normalize();
      H['mano' + L_].quaternion.copy(
        q2
          .clone()
          .invert()
          .multiply(new T.Quaternion().setFromRotationMatrix(base.makeBasis(x, y, V().crossVectors(x, y)))),
      );
    }
    // ---- Luces ----
    const { tira, faros, piloto, pantallas } = man.userData,
      noche = U.lamp.value;
    tira.forEach((m, i) => {
      const on = ox * tira.length > i + 0.05;
      m.material.color.set(ox < 0.25 ? '#ff3a24' : ox < 0.5 ? '#ffb02e' : '#39ffb0').multiplyScalar(on ? 2.2 : 0.06);
    });
    for (const m of faros) m.material.color.setRGB(0.8, 0.9, 1).multiplyScalar(0.7 + 7 * noche);
    for (const m of pantallas) m.material.color.set('#4fd8ff').multiplyScalar(0.8 + noche);
    piloto.visible = calm || t % 1.6 < 0.16;
    manchaTraje.value.set(BD[act_].polvo);
    jet.visible = !!P.jet;
    if (P.jet) jet.scale.set(1, 1 + (calm ? 0 : 0.25 * Math.sin(t * 61) + 0.15 * Math.sin(t * 97)), 1);
  };
})();
// Brillo de los aros y fogonazo, iguales en los dos lanzadores
const lucirArma = (o, t) => {
  const { aros, fuego } = o.userData;
  aros.material.color.set('#ff5a3a').multiplyScalar(1.6 + 7 * culata);
  fuego.visible = tiro < 0.05;
  if (fuego.visible) fuego.scale.set(1, 1, 0.7 + 0.5 * Math.random());
};
// En primera persona se ve el lanzador abajo a la derecha, con vaivén al andar
const animarPrimera = t => {
  const v = calm ? 0 : Math.min(1, P.v.length() / 6) * (P.gnd ? 1 : 0.2),
    f = P.walk * 1.9;
  lanzador1.position
    .set(
      0.19 + 0.012 * Math.sin(f) * v,
      -0.2 - 0.012 * Math.abs(Math.cos(f)) * v + 0.003 * Math.sin(t * 1.7),
      -0.5 + culata * 0.06,
    )
    .applyQuaternion(cq);
  lanzador1.quaternion.copy(cq).multiply(new T.Quaternion().setFromEuler(new T.Euler(culata * 0.06, 0.035, 0)));
};
// Punto del que salen los disparos a pie, en coordenadas del mundo
const bocaPie = () =>
  first
    ? C.clone().add(V(0.17, -0.18, -1.06).applyQuaternion(cq))
    : P.p
        .clone()
        .addScaledVector(up(P.p), 1.4)
        .add(V(0.11, 0, -0.86).applyQuaternion(cq));
