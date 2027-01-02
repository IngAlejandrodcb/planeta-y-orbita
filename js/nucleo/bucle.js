// BUCLE: simulación, orden de cada fotograma y resolución adaptable. No suele hacer falta tocarlo: usa modulo().
let densidad = devicePixelRatio;
const size = () => {
  // Una ventana minimizada mide 0. Al cambiar de pantalla o de zoom cambia la densidad y se recalcula la nitidez
  const w = Math.max(1, innerWidth),
    h = Math.max(1, innerHeight);
  if (devicePixelRatio != densidad) {
    densidad = devicePixelRatio;
    ratio = Math.min(densidad || 1, calidad().pixeles);
  }
  ren.setPixelRatio(ratio);
  ren.setSize(w, h, false);
  cam.aspect = w / h;
  cam.fov = fov0 = w < h ? 75 : 62;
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
// Con el menú delante, la tarjeta gráfica prepara todos los materiales, también los que aún no se ven (explosiones, cabina, otros
// mundos). Así no hay tirones la primera vez que aparecen.
let preparado = '';
const prepararMateriales = () => {
  const k = cfg.graf + nivelAuto;
  if (play || preparado == k || !shown.length) return;
  preparado = k;
  // Un suelo de cada clase, como se ve al llegar; de lejos los mundos se pintan con transparencia
  const suelos = new T.Group(),
    lejos = [];
  for (const s of new Set(BD.map(b => b.suelo))) {
    const m = tms[BD.findIndex(b => b.suelo == s)];
    lejos.push([m, m.transparent, m.blending]);
    m.transparent = false;
    m.blending = T.NormalBlending;
    suelos.add(new T.Mesh(shown[0].mesh.geometry, m));
  }
  ren.setRenderTarget(lienzo);
  ren.compile(scene, cam);
  ren.compile(suelos, cam, scene);
  for (const [m, t, b] of lejos) ((m.transparent = t), (m.blending = b));
  ren.setRenderTarget(null);
};
const frame = t => {
  requestAnimationFrame(frame); // lo primero: así un fallo suelto no congela la partida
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
  prepararMateriales();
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
    slow += raw > 0.03 ? Math.min(3, raw / 0.03) : raw < 0.02 ? -0.25 : 0; // cuanto más lento va, antes se aligera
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
};
