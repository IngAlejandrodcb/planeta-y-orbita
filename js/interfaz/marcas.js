// MARCAS: el rombo de cada marca se queda en su sitio exacto y el texto se aparta para no pisar a otras marcas ni a los paneles.
// mark() (interfaz/hud.js) deja aquí cada marca del fotograma; colocarMarcas() las reparte al final.
const puestas = [], // { e, x, y, dcha }
  textoM = new WeakMap(); // dónde quedó el texto de cada una: { dy, meta, lado }
const colocarMarcas = (() => {
  const PANELES = [
      'obj',
      'radio',
      'tip',
      'alarma',
      'hud',
      'mini',
      'armas',
      'arsenal',
      'furia',
      'pau',
      'tb',
      'j',
      'cinV',
      'cinA',
      'cinR',
    ],
    ALTO = 17, // alto de un renglón
    PASOS = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5];
  let fijos = [],
    turno = 0,
    vez = 0;
  const medir = () => {
      fijos = [];
      for (const k of PANELES) {
        const r = $(k).getBoundingClientRect();
        if (r.width) fijos.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4, 30]);
      }
      // La mira queda despejada
      fijos.push([innerWidth / 2 - 34, innerHeight / 2 - 34, innerWidth / 2 + 34, innerHeight / 2 + 34, 12]);
    },
    pisa = (a, b) =>
      Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])) > 0;
  return dt => {
    vez++;
    if ((turno -= dt) <= 0) {
      turno = 0.4;
      medir();
    }
    for (let i = puestas.length - 1; i >= 0; i--) if (puestas[i].e.hidden) puestas.splice(i, 1);
    const hechos = puestas.map(m => [m.x - 6, m.y - 6, m.x + 6, m.y + 6, 9]);
    for (const m of puestas) {
      const largo = m.e.textContent.length * 6.6 + 15,
        s = textoM.get(m.e) || textoM.set(m.e, { dy: 0, meta: 0, lado: m.dcha }).get(m.e);
      let mejor = 1e9,
        caja = null,
        meta = 0,
        lado = m.dcha;
      for (const d of [m.dcha, !m.dcha])
        for (const p of PASOS) {
          const y = m.y + p * ALTO,
            c = d ? [m.x - largo, y - 8, m.x - 9, y + 8] : [m.x + 9, y - 8, m.x + largo, y + 8];
          let n = Math.abs(p) + (d != m.dcha ? 1.5 : 0) + (p != s.meta ? 1.5 : 0) + (d != s.lado ? 2.5 : 0);
          if (c[0] < 4 || c[2] > innerWidth - 4 || c[1] < 2 || c[3] > innerHeight - 2) n += 40;
          for (const f of fijos) if (pisa(c, f)) n += f[4];
          for (const h of hechos) if (pisa(c, h)) n += h[4];
          if (n < mejor) {
            mejor = n;
            caja = c;
            meta = p;
            lado = d;
          }
        }
      caja.push(20);
      hechos.push(caja);
      // Recién aparecida o cambiada de lado: directa a su sitio; si ya estaba, se desliza
      if (lado != s.lado || s.vez != vez - 1) s.dy = meta * ALTO;
      s.vez = vez;
      s.meta = meta;
      s.lado = lado;
      s.dy += (meta * ALTO - s.dy) * (1 - Math.exp(-14 * dt));
      const dy = Math.round(s.dy);
      m.e.classList.toggle('r', lado);
      m.e.classList.toggle('lejos', Math.abs(dy) > 9);
      m.e.style.transform = `translate(${m.x.toFixed(1)}px,${(m.y - 9 + dy).toFixed(1)}px)` + (lado ? ' translateX(-100%)' : '');
      if (s.ult != dy) m.e.style.setProperty('--dy', (s.ult = dy) + 'px');
    }
    puestas.length = 0;
  };
})();
modulo({ dibujar: colocarMarcas });
