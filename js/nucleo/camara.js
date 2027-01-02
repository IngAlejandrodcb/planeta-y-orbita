// CÁMARA: seguimiento a pie y en la nave, vaivén, zoom por velocidad y temblor.
let kick = 0,
  sway = 0,
  fov0 = 62;
const camQ = new T.Quaternion(),
  cq = new T.Quaternion();
// ---- Cabeza del piloto en la cabina ----
// La cabeza cede con la aceleración y tiembla con el aire; con Alt pulsada el ratón mira alrededor en vez de dirigir.
const cabQ = new T.Quaternion(), // giro de la cabina: el de la nave más el del tonel
  cabeza = { p: V(), v: V(), yaw: 0, pit: 0, giro: 0, g: 1, a: V(), va: V(), libre: false },
  MIRADA = -0.155; // la vista descansa un poco por debajo del morro, para ver los instrumentos
const moverCabeza = dt => {
  const h = cabeza;
  cabQ.copy(S.q);
  if (enTonel() && !calm) {
    const k = 1 - tonel.t / TONEL.dura;
    cabQ.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -tonel.lado * 2 * Math.PI * k * k * (3 - 2 * k)));
  }
  if (dt > 0) {
    // Aceleración que siente el piloto, suavizada y limitada: la nave aguanta giros que nadie resistiría
    const a = S.v.clone().sub(h.va).divideScalar(dt),
      viaje = cru || libre || hyp || gus || a.length() > 4000;
    h.va.copy(S.v);
    if (viaje || S.land) a.set(0, 0, 0);
    h.a.lerp(a.applyQuaternion(cabQ.clone().invert()), 1 - Math.exp(-5 * dt));
    const peso = (BD[act_].g / 9.81) * up(S.p).dot(V(0, 1, 0).applyQuaternion(cabQ)),
      n = peso + h.a.y / 9.81;
    h.g += (Math.sign(n) * 9 * Math.tanh(Math.abs(n) / 14) * (Math.abs(n) < 3 ? 14 / 9 : 1) - h.g) * (1 - Math.exp(-7 * dt));
    const s = v => Math.tanh(v / 120),
      t = performance.now() / 1000,
      aire = S.land ? 0 : Math.min(1, BD[act_].air * Math.exp(-Math.max(0, S.p.length() - R) / 8500) * (S.v.length() / 700)),
      tiembla = 0.0011 * aire + 0.006 * heatV + 0.016 * shake,
      meta = calm
        ? V()
        : V(-0.022 * s(h.a.x), -0.026 * s(h.a.y), -0.035 * s(h.a.z)).add(
            V(Math.sin(t * 31) + Math.sin(t * 47.3), Math.sin(t * 37.7) + Math.sin(t * 53.1), Math.sin(t * 29.3)).multiplyScalar(
              tiembla,
            ),
          );
    h.v.addScaledVector(meta.sub(h.p), 90 * dt).multiplyScalar(Math.exp(-13 * dt));
    h.p.addScaledVector(h.v, dt).clampLength(0, 0.07);
    const k = 1 - Math.exp(-6 * dt);
    if (!h.libre) {
      h.yaw += ((calm || S.land ? 0 : S.st.x * 0.1) - h.yaw) * k;
      h.pit += ((calm || S.land ? 0 : S.st.y * 0.035) - h.pit) * k;
    }
    h.giro += ((calm ? 0 : S.st.x * 0.03) - h.giro) * k;
  }
  cq.copy(cabQ).multiply(new T.Quaternion().setFromEuler(new T.Euler(MIRADA + h.pit, h.yaw, h.giro, 'YXZ')));
};
// Sirven las dos teclas Alt: con las flechas en la mano derecha, la que queda cerca es Alt Gr
const esAlt = c => c == 'AltLeft' || c == 'AltRight';
addEventListener('keydown', e => {
  if (!esAlt(e.code) || mp(e.code) || !play || mode != 'nave' || !first) return;
  e.preventDefault();
  cabeza.libre = true;
});
addEventListener('keyup', e => {
  if (!esAlt(e.code) || !cabeza.libre) return;
  e.preventDefault(); // si no, el navegador abre su menú
  cabeza.libre = false;
});
addEventListener('blur', () => (cabeza.libre = false));
modulo({
  simular() {
    if (!cabeza.libre || mode != 'nave' || !first) return;
    cabeza.yaw = Math.max(-2.1, Math.min(2.1, cabeza.yaw + look.x * 0.0026 * cfg.sens));
    cabeza.pit = Math.max(-1.05, Math.min(1.25, cabeza.pit + look.y * 0.0026 * cfg.sens * (cfg.inv ? -1 : 1)));
    look.x = look.y = 0;
  },
  accion(c) {
    if (c == ACCION.camara && enCabina() && !esTactil() && !mp('AltLeft'))
      toast('Mantén Alt y mueve el ratón para mirar alrededor', 4);
  },
});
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
    if (first) {
      moverCabeza(dt);
      C.copy(S.p)
        .add(V(0, 1.35, -3.2).applyQuaternion(S.q))
        .add(cabeza.p.clone().applyQuaternion(cabQ));
    } else {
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
  const fv = fov0 + (L || calm || first ? 0 : kick * 15);
  if (Math.abs(fv - cam.fov) > 0.05) {
    cam.fov += (fv - cam.fov) * (1 - Math.exp(-5 * dt));
    cam.updateProjectionMatrix();
  }
  shake = Math.max(0, shake - dt * 2);
  const z = calm ? 0 : shake * 0.5 + heatV * 0.12;
  if (z > 0.01 && (L || !first)) C.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(z));
  avisar('camara', dt);
  const u = up(C),
    m = gr0(u) + (L ? 0.35 : 1.2);
  if (C.length() - R < m) C.copy(u).multiplyScalar(R + m);
  cam.quaternion.copy(cq);
  cam.position.set(0, 0, 0);
};
