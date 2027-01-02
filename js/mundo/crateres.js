// CRÁTERES: terreno destruible. Cada cráter se suma a la fórmula de altura (relieve.js), así que se ve, se pisa y se guarda.
// hoyos[mundo] = lista de [x, y, z, radio], con x y z como dirección desde el centro del mundo.
const hoyos = BD.map(() => []),
  rotas = new Set();
// Vuelve a pedir los trozos de malla que toca un cráter. La malla vieja se ve hasta que llega la nueva.
const rehacer = (b, h) => {
  const r0 = BD[b].R,
    u = V(h[0], h[1], h[2]),
    ver = n => {
      if (n.d.distanceTo(u) * r0 > n.size * 0.75 + h[3] * 2.5) return;
      if ((n.mesh || n.wait) && n.size / N < h[3] && !sucios.includes(n)) sucios.push(n);
      n.kids?.forEach(ver);
    };
  roots[b].forEach(ver);
};
// Quita plantas y rocas alrededor de p; las del borde se recolocan a la nueva altura
const arrasar = (p, r) => {
  let n = 0;
  for (const [k, c] of cells) {
    if (!c.length) continue;
    const d = c[1].distanceTo(p);
    if (d > r * 2.2) continue;
    if (c[0] == 6 && d < r * 1.3 && !minadas.has(c.k)) cobrarVeta(c);
    else if (c[0] != 5 && d < r * 1.3) {
      // Las primeras salen volando enteras; el resto desaparece
      if (!rotas.has(c.k) && n++ < 16) arrancar(c, p, 3 + Math.sqrt(r) * 2.4 * (1.4 - d / (r * 1.3)));
      rotas.add(c.k);
    }
    cells.delete(k);
  }
  vk = '';
  claveH += '*'; // la hierba también se entera, aunque el número de cráteres ya no cambie por haber llegado al máximo
};
// Al llegar al máximo se borra el más pequeño, sin contar el que se acaba de abrir
const masChico = l => l.reduce((m, h, i) => (i < l.length - 1 && h[3] < l[m][3] ? i : m), 0);
const crater = (p, r) => {
  const u = up(p),
    l = hoyos[act_];
  if (gh(u) < 1) return; // en el agua no queda marca
  const h = [u.x, u.y, u.z, r];
  l.push(h);
  const viejo = l.length > COMBATE.crateresMax ? l.splice(masChico(l), 1)[0] : null;
  setHoyos(act_, l);
  rehacer(act_, h);
  if (viejo) rehacer(act_, viejo);
  arrasar(p, r);
  escupir(p, r);
  // El suelo ha cambiado: lo que estaba encima vuelve a caer
  for (const c of cuerpos)
    if (c.p.distanceTo(p) < r * 2.2 + c.R) {
      c.n = null;
      despertar(c);
    }
  if (S.land && S.p.distanceTo(p) < r * 2.5) setLand();
  recolocarPuesto();
};
modulo({
  guardar: () => ({ hoyos: hoyos.map(l => [...l].sort((a, b) => b[3] - a[3]).slice(0, 40)), rotas: [...rotas].slice(-1200) }),
  cargar(d) {
    BD.forEach((_, b) => {
      const l = Array.isArray(d.hoyos?.[b]) ? d.hoyos[b] : [];
      hoyos[b] = l
        .filter(h => Array.isArray(h) && h.length == 4 && h.every(Number.isFinite) && h[3] > 0 && h[3] < 5000)
        .slice(-40);
      setHoyos(b, hoyos[b]);
    });
    rotas.clear();
    if (Array.isArray(d.rotas)) for (const k of d.rotas) if (typeof k == 'string') rotas.add(k);
  },
  reiniciar() {
    BD.forEach((_, b) => {
      const l = hoyos[b];
      hoyos[b] = [];
      setHoyos(b, []);
      for (const h of l) rehacer(b, h);
    });
    use(act_);
    rotas.clear();
    cells.clear();
    vk = '';
  },
});
