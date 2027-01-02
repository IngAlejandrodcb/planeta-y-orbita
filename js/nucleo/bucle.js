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
// En automático prepara después, uno a uno, los niveles más ligeros: así bajar de calidad jugando tampoco para el juego.
let preparado = '',
  faltaPreparar = [],
  compilando = false;
const prepararMateriales = () => {
  const k = cfg.graf + nivelAuto;
  if (play || !shown.length) return;
  if (preparado != k) {
    preparado = k;
    faltaPreparar = cfg.graf == 'auto' ? [1, 2].filter(n => n > nivelAuto) : [];
    return compilarTodo();
  }
  // La tarjeta gráfica compila por su cuenta: se espera a que acabe antes de pedirle más
  if (compilando) compilando = !ren.info.programs.every(p => p.isReady());
  if (compilando || !faltaPreparar.length) return;
  const antes = nivelAuto;
  nivelAuto = faltaPreparar.shift();
  const aj = [ajustarDetalle, ajustarForja, cabina.ajustar];
  for (const f of [...aj, compilarTodo]) f();
  nivelAuto = antes;
  for (const f of aj) f();
};
const compilarTodo = () => {
  compilando = true;
  // El número de luces también cambia los materiales: en calidad baja no hay focos de explosión
  for (const q of focos) q.visible = grano() > 0;
  // Un suelo de cada clase, como se ve al llegar; de lejos los mundos se pintan con transparencia
  const suelos = new T.Group(),
    lejos = [];
  for (const s of new Set(BD.map(b => b.suelo))) {
    const i = BD.findIndex(b => b.suelo == s);
    for (const m of [tms[i], tmsL[i]]) {
      lejos.push([m, m.transparent, m.blending]);
      m.transparent = false;
      m.blending = T.NormalBlending;
      suelos.add(new T.Mesh(shown[0].mesh.geometry, m));
    }
  }
  suelos.add(new T.Mesh(fsq, matPlanas)); // nubes vistas desde muy lejos o en calidad baja
  ren.setRenderTarget(lienzo);
  ren.compile(scene, cam);
  ren.compile(suelos, cam, scene);
  for (const e of [...cabina.escenas, esVol]) ren.compile(e, cam); // cabina y hongo nuclear se pintan aparte
  for (const [m, t, b] of lejos) ((m.transparent = t), (m.blending = b));
  ren.setRenderTarget(null);
};
// ---- Calidad adaptable ----
// Se mide por ratos de menos de un segundo, sin contar los fotogramas más lentos: un tirón suelto no cambia nada. Si va lento, primero baja
// la nitidez y, en automático, después la calidad; si ya empieza muy lento, baja la calidad directamente. Cuando va sobrado, la nitidez vuelve
// a subir poco a poco; si al subir se atasca, se deshace y se espera cada vez más para volver a intentarlo.
const RITMO = {
  v: new Float32Array(120),
  n: 0,
  s: 0,
  salta: 1, // segundos que no se miden: tras un cambio siempre hay algún fotograma lento
  mal: 0, // ratos lentos seguidos
  bien: 0, // segundos seguidos sin problemas
  vistos: 0, // ratos buenos con esta calidad
  espera: 10, // segundos buenos antes de probar con más nitidez
  antes: 0, // nitidez a la que se vuelve si la prueba sale mal
  prueba: 0, // ratos buenos desde que se probó
};
const olvidarRitmo = (salta = 1) => Object.assign(RITMO, { n: 0, s: 0, salta, mal: 0, bien: 0, vistos: 0, antes: 0 });
const seguirRitmo = raw => {
  const r = RITMO;
  if (raw > 0.5) return; // la pestaña estaba oculta
  if (r.salta > 0) {
    r.salta -= raw;
    return;
  }
  r.v[r.n++] = raw;
  r.s += raw;
  if (r.n < 6 || (r.s < 0.6 && r.n < r.v.length)) return;
  const k = Math.ceil(r.n * 0.8),
    l = r.v.subarray(0, r.n).sort();
  let m = 0;
  for (let i = 0; i < k; i++) m += l[i] / k;
  const rato = r.s;
  r.n = r.s = 0;
  const cambia = (x, salta = 0.3) => {
    ratio = x;
    r.mal = r.bien = 0;
    r.salta = salta;
    size();
  };
  if (m < 0.0225) {
    r.mal = 0;
    r.vistos++;
    if (r.antes && ++r.prueba > 3) r.antes = 0;
    if (m > 0.0185 || ratio > nitidezMax() * 0.99) return;
    if ((r.bien += rato) < r.espera) return;
    r.antes = ratio;
    r.prueba = 0;
    return cambia(Math.min(nitidezMax(), ratio * 1.2));
  }
  r.bien = 0;
  if (r.antes) {
    r.espera = Math.min(600, r.espera * 3);
    const x = r.antes;
    r.antes = 0;
    return cambia(x);
  }
  if (++r.mal < 2 && m < 0.045) return;
  const auto = cfg.graf == 'auto' && nivelAuto < 2;
  // Si ya iba bien con esta calidad, lo de ahora puede ser pasajero: se aguanta más antes de bajarla
  if (auto && (r.vistos < 8 ? m > 0.034 || ratio < 0.87 : ratio < 0.7)) {
    nivelAuto++;
    vk = '';
    r.vistos = 0;
    cambia(Math.min(1, nitidezIni()), 0.6);
  } else if (ratio > 0.5) {
    r.espera = Math.min(600, r.espera * 1.5);
    cambia(Math.max(0.5, ratio * 0.82));
  }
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
  if (play || (ready && preparado && !compilando && !faltaPreparar.length)) seguirRitmo(raw);
};
