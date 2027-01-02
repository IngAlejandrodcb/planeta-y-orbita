// HUD: objetivo, marcadores y datos en pantalla.
const nf = (v, d = 0) => v.toLocaleString('es', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }),
  km = m => (m < 1000 ? nf(m) + ' m' : m < 1e9 ? nf(m / 1000, m < 1e5 ? 1 : 0) + ' km' : nf(m / 1e9, 1) + ' millones de km');
let edge = false;
const mark = (e, p, t) => {
  const v = p.clone().sub(C),
    D = v.length();
  v.applyQuaternion(cq.clone().invert());
  const w = innerWidth,
    h = innerHeight,
    k = h / 2 / Math.tan((cam.fov * Math.PI) / 360);
  let x = (v.x / Math.abs(v.z || 1)) * k,
    y = (-v.y / Math.abs(v.z || 1)) * k;
  const o = v.z > 0;
  let mx = w / 2 - 70;
  const my = h / 2 - 70,
    lejos = Math.max(Math.abs(x) / mx, Math.abs(y) / my);
  edge = lejos > 1 || o;
  // Lo que queda fuera de la pantalla se marca en el borde, sin meterse bajo la columna de la derecha
  if (edge && x > 0 && w > 800 && !esTactil() && !enCabina()) mx -= 180 * (o ? 1 : Math.min(1, (lejos - 1) * 3));
  const s = Math.max(Math.abs(x) / mx, Math.abs(y) / my);
  if (edge) {
    const q = s || 1;
    x /= q;
    y /= q;
  }
  // En la cabina las marcas se quedan en el cristal, sin tapar el tablero
  if (enCabina()) y = Math.min(y, Math.tan(0.2 + MIRADA + cabeza.pit) * k);
  e.hidden = false;
  e.textContent = (t && t + ' · ') + km(D);
  puestas.push({ e, x: w / 2 + x, y: h / 2 + y, dcha: x > w / 2 - 215 }); // la coloca interfaz/marcas.js
};
const OB = ['Camina hasta la nave y {pulsa} {entrar}', 'Despega: {acelerar} o {subir}', 'Sube hasta el espacio, a 100 km'];
const goalT = () => {
  if (obj < 3) return OB[obj];
  const L = mode == 'pie';
  if (gus) return 'Cruzando hacia ' + SISTEMAS[gus.s].n;
  if (libre) return 'Hiperturbo libre: dirige con el morro';
  if (cru) return 'Viajando a: ' + BD[dest].n;
  if (open())
    return L
      ? 'Vuelve a la nave y vuela hasta la baliza'
      : S.land && S.p.distanceTo(beacon) < 600
        ? 'Sal de la nave con {entrar}'
        : 'Aterriza junto a la baliza: acércate y {pulsa} {aterrizar}';
  return vis == (1 << BD.length) - 1
    ? 'Todos los mundos están explorados. Vuela libre'
    : L
      ? 'Vuelve a la nave para ir a otro mundo'
      : '{mapa}: mapa. {ir}: viajar a ' + BD[dest].n + '. {hiper}: hiperturbo libre';
};
BD.forEach((_, i) => {
  const e = document.createElement('div');
  e.id = 'w' + i;
  e.className = 'mk w';
  e.hidden = true;
  $('marcas').append(e);
});
document.body.classList.add('pie');
let uiT = 0,
  stAnt = '';
const ui = dt => {
  const L = mode == 'pie';
  L && P.p.distanceTo(S.p) > 12 ? mark($('m0'), S.p.clone().addScaledVector(up(S.p), 3), 'Nave') : ($('m0').hidden = true);
  open() && !gus ? mark($('m1'), beacon, 'Baliza') : ($('m1').hidden = true);
  BD.forEach((b, i) => {
    const e = $('w' + i);
    if (L || i == act_ || gus || b.sis != BD[act_].sis || S.p.length() - R < 6e4) e.hidden = true;
    else {
      mark(e, BP[i].clone().sub(BP[act_]), b.n);
      e.classList.toggle('sel', i == dest);
      if (i != dest && edge) e.hidden = true;
    }
  });
  if (toastT > 0 && (toastT -= dt) <= 0) $('tip').textContent = '';
  if (toastT <= 0)
    $('tip').textContent = L && P.p.distanceTo(S.p) < 9 ? tx('{entrar} · Subir a la nave   {taller} · Taller') : '';
  if ((uiT -= dt) > 0) return;
  uiT = 0.1;
  const cin = conCintas();
  document.body.classList.toggle('pie', L);
  document.body.classList.toggle('vuela', !L && !S.land);
  document.body.classList.toggle('con-cintas', cin);
  $('obj').textContent = tx(goalT());
  // La radio va debajo del objetivo, ocupe lo que ocupe. En un móvil vertical, debajo de los datos; y calla si hay un aviso
  if (!$('radio').hidden) {
    const t = esTactil(),
      e = $(t && innerWidth < innerHeight ? 'hud' : 'obj');
    $('radio').style.top = e.offsetTop + e.offsetHeight + 4 + 'px';
    $('radio').style.visibility = t && $('tip').textContent ? 'hidden' : '';
  }
  const p = L ? P.p : S.p,
    a = p.length() - R,
    g = gr0(up(p));
  $('alt').textContent = km(Math.max(0, a - g - (L ? 0 : 2)));
  avisar('interfaz', L);
  const row = [['Mundo', BD[act_].n]].concat(
    L
      ? [
          ['Gravedad', nf(BD[act_].g, 1) + ' m/s²'],
          ['Jetpack', nf(P.fuel * 100) + ' %'],
        ].concat(WX.g > 0.05 ? [['Viento', nf(WX.g * 110) + ' km/h']] : [])
      : [
          // Con las cintas a la vista, estos ya están en ellas
          ...(cin
            ? []
            : [
                ['Velocidad', S.v.length() < 1000 ? nf(S.v.length() * 3.6) + ' km/h' : nf(S.v.length() / 1000, 1) + ' km/s'],
                [
                  'Vertical',
                  (q => (q > 0 ? '+' : '') + (Math.abs(q) < 1000 ? nf(q) + ' m/s' : nf(q / 1000, 1) + ' km/s'))(
                    Math.round(S.v.dot(up(S.p))) || 0,
                  ),
                ],
                ...(S.land
                  ? []
                  : [
                      ['Mach', AERO.mach > 0 ? nf(AERO.mach, 2) : '—'],
                      ['Carga', nf(AERO.g, 1) + ' G'],
                    ]),
              ]),
          ['Potencia', nf(S.thr * 100) + ' %'],
          ['Aire', nf(BD[act_].air * Math.exp(-a / 8500) * 100) + ' %'],
          ['Casco', nf(S.hp * 100) + ' %'],
        ],
    MODULOS.flatMap(m => m.datos?.(L) || []),
  );
  // Los porcentajes llevan una barra fina debajo
  const html = row
    .map(([n, v]) => {
      const q = / %$/.test(v) ? parseFloat(v.replace(/\./g, '').replace(',', '.')) : -1;
      return `<div${q < 0 ? '' : ` class="ba${q < 30 && n != 'Potencia' && n != 'Aire' ? ' mal' : ''}" style="--v:${Math.min(100, q)}%"`}><dt>${n}</dt><dd>${v}</dd></div>`;
    })
    .join('');
  if (html != stAnt) $('st').innerHTML = stAnt = html;
};
modulo({
  dibujar(dt) {
    if (ready) ui(dt);
  },
});
