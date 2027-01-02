// DIBUJO: coloca los modelos y actualiza luces y uniformes en cada fotograma.
let hundida = 0, // metros que baja el casco en el agua
  tAgua = 0;
// El cristal y las calcas no dan sombra
for (const m of ship.userData.sinSombra) m.castShadow = false;
const colSol = V();
const place = t => {
  const L = mode == 'pie',
    us = up(S.p),
    meta = S.land ? Math.min(CALADO, hondo(us)) : 0;
  const dta = Math.min(0.1, Math.max(0, t - tAgua));
  hundida += (meta - hundida) * (1 - Math.exp(-3 * dta));
  tAgua = t;
  ship.position.subVectors(S.p, C).addScaledVector(us, -hundida);
  ship.quaternion.copy(S.q);
  // A flote, la nave se mece con las olas
  if (S.land && !calm && flota(us)) {
    const k = hundida / CALADO;
    ship.position.addScaledVector(us, Math.sin(t * 1.3) * 0.12 * k);
    ship.quaternion.multiply(
      new T.Quaternion().setFromEuler(new T.Euler(Math.sin(t * 1.1) * 0.022 * k, 0, Math.sin(t * 0.8 + 1) * 0.035 * k)),
    );
  }
  ship.visible = L || !first;
  moverNave(t);
  const pw = L || S.land ? 0 : 0.25 + S.thr + (key.Space || S.auto ? 0.25 : 0);
  fl.forEach(g => {
    g.visible = pw > 0;
    g.scale.set(1, 1, pw * (1 + (calm ? 0 : 0.12 * Math.sin(t * 50))));
  });
  heat.visible = heatV > 0.02 && !L;
  heat.material.opacity = heatV * 0.45;
  man.visible = L && !first;
  if (L) {
    const u = up(P.p);
    man.position.subVectors(P.p, C).addScaledVector(u, gh(u) < -0.3 && P.gnd ? -0.75 : 0);
    man.quaternion.copy(level(u, P.f));
    // En primera persona el cuerpo no se ve, pero su sombra sí
    animar(dta, t, u);
    if (first) animarPrimera(t);
    lucirArma(first ? lanzador1 : lanzador, t);
  }
  lanzador1.visible = L && first;
  beam.visible = open();
  const bd = beacon.distanceTo(C),
    bw = Math.max(3, bd * 0.0035);
  beam.position.subVectors(beacon, C);
  beam.quaternion.setFromUnitVectors(V(0, 1, 0), up(beacon));
  beam.material.opacity = 0.08 + 0.37 * ss(80, 900, bd);
  beam.scale.set(bw, Math.max(4000, bd * 0.12), bw);
  const u = up(C),
    h = C.length() - R,
    e = u.dot(sun);
  U.H.value = Math.max(0.0005, h / 1000);
  U.Up.value.copy(u);
  U.cp.value.copy(u).multiplyScalar((R + h) / 1000);
  U.sh.value[0].set(...S.p.clone().sub(C).toArray(), 4.2);
  const pp = P.p.clone().addScaledVector(up(P.p), 0.9).sub(C);
  U.sh.value[1].set(pp.x, pp.y, pp.z, L ? 0.62 : 0.0001);
  const day = ss(-0.06, 0.12, e),
    air = BD[act_].air * Math.exp(-h / 8500);
  U.af.value = 1 - ss(4e7, 9e7, h);
  U.cl.value = BD[act_].cl;
  clouds.visible = BD[act_].cl > 0 && h < 9e7;
  clouds.material.uniforms.cf.value = 1 - ss(3e7, 9e7, h);
  U.lamp.value = ss(0.03, -0.08, e); // la lámpara se enciende cuando el sol ya se ha puesto
  U.solc.value.set(...SISTEMAS[BD[act_].sis].luz);
  U.cie.value = BD[act_].sis * 37;
  // El sol ilumina los objetos con el mismo color que el suelo: amarillo alto, rojo al ponerse
  luzSol(h / 1000, e, colSol);
  dl.color.setRGB(colSol.x, colSol.y, colSol.z);
  dl.intensity = 4.3 * (h > 3e4 ? ss(-0.2, 0, e + Math.sqrt((2 * h) / R)) : ss(-0.05, 0.06, e));
  U.solz.value.copy(colSol).multiplyScalar(dl.intensity / 3.4);
  // Claridad general muy suave: cielo nocturno, auroras y luz que rebota de un lado a otro
  hl.position.copy(u);
  hl.color.set(U.au.value > 0.3 ? '#8fe8c4' : '#a9c8ff');
  const luna = ss(0.02, -0.14, e) * Math.min(1, air * 1.5); // luna llena, como en el suelo (luzLuna en atmosfera.js)
  hl.intensity = 0.07 + 0.55 * U.au.value + 0.1 * day + 0.2 * luna;
  cam.updateMatrixWorld();
  U.ip.value.copy(new T.Matrix4().extractRotation(cam.matrixWorld)).multiply(cam.projectionMatrixInverse);
  U.cz.value.set(0, 0, -1).applyQuaternion(cam.quaternion);
};
