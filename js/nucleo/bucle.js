// BUCLE: simulación, orden de cada fotograma y resolución adaptable. No suele hacer falta tocarlo: usa modulo().
const size = () => {
  ren.setPixelRatio(ratio);
  ren.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.fov = fov0 = innerWidth < innerHeight ? 75 : 62;
  cam.updateProjectionMatrix();
};
let last = 0,
  slow = 0,
  sv = 0;
const sim = dt => {
  const n = Math.max(1, Math.ceil(dt * 60));
  avisar('simular', dt);
  for (let i = 0; i < n; i++) {
    mode == 'pie' ? stepMan(dt / n) : stepShip(dt / n);
  }
  if (mode == 'pie') heatV = 0;
  if (mode == 'pie' && (sv += dt) > 5) {
    sv = 0;
    save();
  }
};
// Cámara lenta: todo va más despacio un momento (derribos importantes y esquives)
let lentoT = 0,
  pulso = 1;
const camaraLenta = () => {
  if (!calm) lentoT = COMBATE.aire.lenta.dura;
};
const frame = t => {
  const raw = (t - last) / 1000;
  if (play) lentoT = Math.max(0, lentoT - Math.min(0.1, raw));
  pulso += ((lentoT > 0 ? COMBATE.aire.lenta.ritmo : 1) - pulso) * Math.min(1, Math.max(0, raw) * 10);
  const dt = Math.min(0.1, Math.max(0, raw)) * pulso;
  last = t;
  if (play) sim(dt);
  camera(dt);
  terrain();
  if (ready || shown.length) plants(mode == 'pie' ? P.p : S.p, (mode == 'pie' ? P.p : S.p).length() - R - gr0(up(C)));
  place(t / 1000);
  avisar('dibujar', dt, t / 1000);
  moverSombras();
  reflejoCielo(t / 1000);
  pintarImagen(t / 1000);
  if (!ready) {
    const s = shown.length ? Math.max(...shown.map(n => n.l)) : 0;
    $('msg').textContent = 'Preparando el planeta: detalle ' + s + ' de 18';
    if ((s >= 17 && want.length < 8) || (t > 25000 && s > 8)) {
      ready = true;
      $('play').disabled = false;
      $('msg').textContent = 'Cinco sistemas y doce mundos, calculados con fórmulas. Explora, combate y viaja entre ellos.';
    }
  }
  if (play && raw < 0.5) {
    slow += raw > 0.03 ? 1 : raw < 0.02 ? -0.25 : 0;
    slow = Math.max(0, slow);
    if (slow > 25 && ratio > 0.5) {
      // Primero se reduce la nitidez; si no basta y los gráficos son automáticos, la calidad
      if (ratio < 0.85 && cfg.graf == 'auto' && nivelAuto < 2) {
        nivelAuto++;
        vk = '';
        ratio = Math.min(1, calidad().pixeles);
      } else ratio = Math.max(0.5, ratio * 0.8);
      slow = 0;
      size();
    }
  }
  requestAnimationFrame(frame);
};
