// ASTRONAUTA: caminar, saltar, jetpack y salir de la nave.
const stepMan = dt => {
  let u = up(P.p);
  tang(u, P.f);
  const r = V().crossVectors(P.f, u);
  let x = (key.KeyD ? 1 : 0) - (key.KeyA ? 1 : 0) + ax.x,
    y = (key.KeyW ? 1 : 0) - (key.KeyS ? 1 : 0) - ax.y,
    l = Math.hypot(x, y);
  if (l > 1) {
    x /= l;
    y /= l;
    l = 1;
  }
  const wet = gh(u) < -0.3 && P.gnd,
    sp = (key.ShiftLeft || key.ShiftRight || Math.hypot(ax.x, ax.y) > 0.95 ? 11 : 4.8) * (wet ? 0.5 : 1) * mejora('botas'),
    tv = P.f
      .clone()
      .multiplyScalar(y * sp)
      .addScaledVector(r, x * sp);
  if (WX.g > 0.05 && P.p.distanceTo(S.p) > 7) tv.addScaledVector(WX.d, WX.g * (P.gnd ? 1.7 : 6));
  P.v.lerp(tv, 1 - Math.exp(-(P.gnd ? 11 : 2.5) * dt));
  P.v.addScaledVector(u, -P.v.dot(u));
  const g0 = gr0(u),
    avanza = () => up(P.p.clone().addScaledVector(P.v, dt)),
    pared = () => g1 - g0 > P.v.length() * dt * 1.5 && P.v.length() * dt > 1e-5;
  let nu = avanza(),
    g1 = gr0(nu);
  if (P.gnd && pared()) {
    // Una pared no lo deja clavado: pierde lo que iba contra ella y sigue a lo largo
    const baja = tang(u, nrm(nu));
    P.v.addScaledVector(baja, Math.max(0, -P.v.dot(baja)));
    nu = avanza();
    g1 = gr0(nu);
  }
  if (P.gnd && pared()) {
    P.v.multiplyScalar(0.2);
    g1 = g0;
  } else u = nu;
  let alt = P.p.length() - R;
  if (key.Space && P.gnd) {
    P.vr = 5.5;
    P.gnd = false;
    P.hold = 0;
  }
  P.jet = false;
  if (key.Space && !P.gnd) {
    P.hold += dt;
    if (P.hold > 0.25 && P.fuel > 0) {
      P.vr = Math.min(P.vr + 22 * dt, 14);
      if (!cfg.dios) P.fuel = Math.max(0, P.fuel - (dt * 0.28) / mejora('jetpack'));
      P.jet = true;
    }
  }
  P.vr -= BD[act_].g * (R / (R + alt)) ** 2 * dt;
  alt += P.vr * dt;
  if (alt <= g1 || (P.gnd && P.vr <= 0 && alt - g1 < 0.35)) {
    alt = g1;
    P.vr = 0;
    P.gnd = true;
  } else P.gnd = false;
  if (P.gnd) P.fuel = Math.min(1, P.fuel + dt * 0.5);
  P.p.copy(u).multiplyScalar(R + alt);
  const d = P.p.clone().sub(S.p),
    h = d.dot(u);
  if (h < 1.5 && h > -4) {
    tang(u, P.f);
    d.addScaledVector(u, -h);
    const q = d.length();
    if (q < 2.2 && q > 1e-4) P.p.addScaledVector(d, (2.2 - q) / q);
  }
  P.walk += P.v.length() * dt;
  avisar('aPie', dt);
};
const leave = () => {
  const q = S.p.clone().addScaledVector(V(-1, 0, 0).applyQuaternion(S.q), 6.5),
    v = up(q);
  P.p.copy(v).multiplyScalar(R + gr0(v));
  P.f = tang(v, V(0, 0, -1).applyQuaternion(S.q));
  P.v.set(0, 0, 0);
  P.vr = 0;
  P.pit = -0.1;
  P.gnd = true;
  P.jet = false;
};
