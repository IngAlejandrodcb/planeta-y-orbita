// CÁMARA: seguimiento a pie y en la nave, vaivén, zoom por velocidad y temblor.
let kick = 0,
  sway = 0,
  fov0 = 62;
const camQ = new T.Quaternion(),
  cq = new T.Quaternion();
const camera = dt => {
  const L = mode == 'pie';
  if (L) {
    const u = up(P.p),
      k = 2.2 * dt,
      ax_ = ((key.ArrowLeft ? 1 : 0) - (key.ArrowRight ? 1 : 0)) * k + look.x * 0.0024 * cfg.sens;
    P.f.applyAxisAngle(u, ax_);
    P.pit = Math.max(
      -1.4,
      Math.min(
        1.4,
        P.pit + look.y * 0.0024 * cfg.sens * (cfg.inv ? -1 : 1) + ((key.ArrowUp ? 1 : 0) - (key.ArrowDown ? 1 : 0)) * k,
      ),
    );
    look.x = look.y = 0;
    tang(u, P.f);
    cq.copy(level(u, P.f)).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), P.pit));
    C.copy(P.p).addScaledVector(u, 1.7);
    if (!first) C.add(V(0.5, 0.35, 4.6).applyQuaternion(cq));
  } else {
    camQ.slerp(S.q, 1 - Math.exp(-(cfg.arc ? 8 : 4.6) * dt));
    cq.copy(camQ);
    if (first) C.copy(S.p).add(V(0, 1.35, -3.2).applyQuaternion(S.q));
    else {
      const tb = S.land
        ? 0
        : gus || libre
          ? 2.6
          : cru
            ? hyp
              ? 2.6
              : 1
            : (key.ShiftLeft || key.ShiftRight) && S.thr > 0.1
              ? 0.7
              : 0;
      kick += (tb + S.thr * 0.25 - kick) * (1 - Math.exp(-2 * dt));
      sway += ((S.land ? 0 : S.st.x) * 2.4 - sway) * (1 - Math.exp(-4 * dt));
      C.copy(S.p).add(V(sway, 4.2, 17 + (calm ? 0 : kick * 3.5)).applyQuaternion(cq));
    }
  }
  const fv = fov0 + (L || calm ? 0 : kick * 15);
  if (Math.abs(fv - cam.fov) > 0.05) {
    cam.fov += (fv - cam.fov) * (1 - Math.exp(-5 * dt));
    cam.updateProjectionMatrix();
  }
  if (first && !L) cq.copy(S.q);
  shake = Math.max(0, shake - dt * 2);
  const z = calm ? 0 : shake * 0.5 + heatV * 0.12;
  if (z > 0.01) C.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(z));
  avisar('camara', dt);
  const u = up(C),
    m = gr0(u) + (L ? 0.35 : 1.2);
  if (C.length() - R < m) C.copy(u).multiplyScalar(R + m);
  cam.quaternion.copy(cq);
  cam.position.set(0, 0, 0);
};
