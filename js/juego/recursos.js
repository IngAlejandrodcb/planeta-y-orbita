// RECURSOS: extraer minerales a pie, inventario y niveles de mejora.
const inv = {},
  nivel = {},
  minadas = new Set();
let veta = null,
  prog = 0;
const vaciar = () => {
  for (const k in MINERALES) inv[k] = 0;
  for (const k in MEJORAS) nivel[k] = 0;
  minadas.clear();
  veta = null;
  prog = 0;
};
vaciar();
const mejora = k => MEJORAS[k].valores[nivel[k]],
  coste = k => MEJORAS[k].costes[nivel[k]],
  puede = k => !!coste(k) && Object.entries(coste(k)).every(([m, n]) => inv[m] >= n);
const mejorar = k => {
  if (!puede(k)) return false;
  for (const [m, n] of Object.entries(coste(k))) inv[m] -= n;
  nivel[k]++;
  save();
  return true;
};
const vetaCerca = max => {
  let b = null;
  for (const c of vetas) {
    const d = c[1].distanceTo(P.p);
    if (d < max && !minadas.has(c.k)) {
      max = d;
      b = c;
    }
  }
  return b;
};
const cobrarVeta = c => {
  const m = BD[act_].mineral,
    antes = Object.keys(MEJORAS).filter(puede);
  inv[m] += mejora('extractor');
  minadas.add(c.k);
  vk = '';
  beep(700, 0.25);
  const nueva = Object.keys(MEJORAS).find(k => puede(k) && !antes.includes(k));
  toast(
    '+' +
      mejora('extractor') +
      ' ' +
      MINERALES[m].n.toLowerCase() +
      (nueva ? '. Ya puedes mejorar en la nave: ' + MEJORAS[nueva].n : ''),
    nueva ? 5 : 2,
  );
};
// Basta con acercarse: la extracción tarda 1,2 segundos
const extraer = dt => {
  const c = vetaCerca(3.8);
  if (c != veta) {
    veta = c;
    prog = 0;
    if (c) beep(330, 0.2);
  }
  if (!c || (prog += dt / 1.2) < 1) return;
  veta = null;
  prog = 0;
  cobrarVeta(c);
};
const rayo = new T.Mesh(cy(0.035, 0.035, 1, 6).translate(0, 0.5, 0), fm('#fff'));
rayo.frustumCulled = false;
scene.add(rayo);
const pintarInv = () =>
  Object.entries(MINERALES)
    .filter(([k]) => inv[k])
    .map(([k, m]) => `<span><i style="background:${m.color}"></i>${m.n} ${inv[k]}</span>`)
    .join('');
modulo({
  aPie: extraer,
  dibujar(dt, t) {
    const L = mode == 'pie';
    rayo.visible = L && !!veta;
    if (rayo.visible) {
      const u = up(P.p),
        a = P.p.clone().addScaledVector(u, 1.15),
        d = veta[1].clone().addScaledVector(u, 0.6).sub(a),
        g = 1 + (calm ? 0 : 0.35 * Math.sin(t * 40));
      rayo.material.color.set(MINERALES[BD[act_].mineral].color);
      rayo.position.subVectors(a, C);
      rayo.scale.set(g, d.length(), g);
      rayo.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    }
    const c = ready && L ? vetaCerca(alcance(mejora('extractor'))) : null;
    if (c) {
      const m = MINERALES[BD[act_].mineral];
      $('m3').style.setProperty('--c', m.color);
      mark($('m3'), c[1].clone().addScaledVector(up(c[1]), 1.8), m.n);
      if (veta) $('m3').textContent = 'Extrayendo ' + Math.round(prog * 100) + ' %';
    } else $('m3').hidden = true;
  },
  interfaz(L) {
    $('inv').innerHTML = L || S.land ? pintarInv() : '';
  },
  guardar: () => ({ inv: { ...inv }, nivel: { ...nivel }, minadas: [...minadas].slice(-600) }),
  cargar(d) {
    vaciar();
    const n = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    for (const k in inv) inv[k] = n(d.inv?.[k], 9999);
    for (const k in nivel) nivel[k] = n(d.nivel?.[k], MEJORAS[k].costes.length);
    if (Array.isArray(d.minadas)) for (const c of d.minadas) if (typeof c == 'string') minadas.add(c);
  },
  reiniciar: vaciar,
});
