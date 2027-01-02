// INICIO: carga la partida y arranca. window.juego da acceso al estado para pruebas desde la consola.
const boot = d => {
  let o = null;
  try {
    o = JSON.parse(localStorage.getItem('planeta-orbita'));
  } catch (e) {}
  if (!load(d?.v ? d : o)) start();
  if (mode == 'nave') camQ.copy(S.q);
  size();
  requestAnimationFrame(frame);
};
window.juego = {
  combate: () => ({
    drones,
    balas,
    misiles,
    puesto,
    oleada,
    hoyos,
    rotas,
    sucios,
    plantas,
    explotar,
    nuevaOleada,
    cohetes,
    nodriza: () => nodriza,
    hongos,
    lluvia,
    tormenta: () => tormenta,
    bombas,
    estelas,
  }),
  gusano: abrirGusano,
  viaje: () => ({ gus: gus && { ...gus }, libre, destSis, hyp }),
  inv,
  nivel,
  minadas,
  mejorar,
  vetas: () => vetas,
  P,
  S,
  get key() {
    return key;
  },
  sim,
  act,
  st: () => ({
    mode,
    obj,
    vis,
    act: act_,
    cru,
    dest,
    ready,
    shown: shown.length,
    lv: Math.max(0, ...shown.map(n => n.l)),
    want: want.length,
  }),
  beacon: () => beacon,
  site,
  setBody,
  get R() {
    return R;
  },
  BD,
  up,
  gr0,
  setLand,
  cfg,
  look,
  W: WX,
  sun,
  get ox() {
    return ox;
  },
  set ox(v) {
    ox = v;
  },
  caps: () => caps,
  taken,
  vista: (p, y) => {
    P.pit = p;
    P.f.applyAxisAngle(up(P.p), y);
  },
  pausa: v => (play = v),
  shown: () => shown,
};
// Si la tarjeta gráfica se reinicia (al suspender el equipo, por ejemplo) se pierde todo lo preparado en ella. Se guarda la partida y,
// al volver, se recarga la página; salvo recién abierta, para no entrar en un bucle
const sinGrafica = () => {
  stop();
  $('play').disabled = true;
  $('msg').textContent =
    'La tarjeta gráfica se ha reiniciado. Tu avance está guardado: si el juego no vuelve solo, recarga la página.';
};
$('c').addEventListener('webglcontextlost', sinGrafica);
$('c').addEventListener('webglcontextrestored', () => performance.now() > 2e4 && location.reload());
const hot = window.claude?.hot;
hot?.snapshot?.(pack);
hot?.ready ? hot.ready(boot) : boot(hot?.data);
