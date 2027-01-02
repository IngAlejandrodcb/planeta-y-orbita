// MAPA LOCAL: círculo con el terreno alrededor, siempre orientado hacia donde miras. La tecla de zoom cambia la distancia.
const mmC = $('mini'),
  mmX = mmC.getContext('2d'),
  MMN = 52,
  mmB = [0, 1].map(() => {
    const c = document.createElement('canvas');
    c.width = c.height = MMN;
    return c;
  }),
  ZOOMS = [1, 3, 0.35];
let mmZ = 0,
  mmT = 0,
  mmVe = null, // terreno que se ve
  mmNu = null; // terreno que se está calculando, unas filas por fotograma
const mmBase = u => {
  const n = tang(u, V(0.0001, 1, 0));
  return { n, e: V().crossVectors(n, u) };
};
const mmFilas = k => {
  const m = mmNu,
    col = new T.Color(BD[act_].polvo),
    agua = new T.Color().setRGB(...BD[act_].wat.map(v => Math.min(1, v * 3 + 0.03)));
  for (; k-- && m.fila < MMN; m.fila++) {
    let ant = null;
    for (let i = 0; i < MMN; i++) {
      const x = ((i + 0.5) / MMN) * 2 - 1,
        y = 1 - ((m.fila + 0.5) / MMN) * 2,
        u = m.u
          .clone()
          .addScaledVector(m.e, (x * m.r) / R)
          .addScaledVector(m.n, (y * m.r) / R)
          .normalize(),
        h = hei(u.x, u.y, u.z, m.r / MMN),
        // Luz desde el oeste, para que se noten las cuestas
        luz = 0.75 + Math.max(-0.45, Math.min(0.45, ((h - (ant ?? h)) / ((2 * m.r) / MMN)) * 1.6)),
        c = h <= 0 ? agua : col,
        l = h <= 0 ? 1 : luz,
        o = (m.fila * MMN + i) * 4;
      ant = h;
      m.d.data[o] = c.r ** 0.45 * 235 * l;
      m.d.data[o + 1] = c.g ** 0.45 * 235 * l;
      m.d.data[o + 2] = c.b ** 0.45 * 235 * l;
      m.d.data[o + 3] = 255;
    }
  }
  if (m.fila < MMN) return;
  m.c.getContext('2d').putImageData(m.d, 0, 0);
  mmVe = m;
  mmNu = null;
};
const mmPinta = () => {
  const j = jugador(),
    L = mode == 'pie',
    u = up(j.p),
    alt = j.p.length() - R - gr0(u);
  mmC.hidden = !ready || !!gus || alt > R * 2;
  if (mmC.hidden) return;
  const radio = Math.min(R * 0.6, (L ? 260 : Math.max(1500, alt * 1.6)) * ZOOMS[mmZ]),
    { n, e } = mmBase(u),
    firma = act_ + ':' + hoyos[act_].length + ':' + hoyos[act_].at(-1),
    sirve = m => m && m.firma == firma && m.p.distanceTo(j.p) < radio * 0.35 && m.r > radio * 1.25 && m.r < radio * 2.4;
  if (!mmNu && !sirve(mmVe))
    mmNu = {
      fila: 0,
      u,
      n,
      e,
      r: radio * 1.7,
      p: j.p.clone(),
      firma,
      c: mmB.find(c => c !== mmVe?.c),
      d: mmX.createImageData(MMN, MMN),
    };
  const w = mmC.width,
    h = w / 2,
    k = h / radio,
    f = tang(u, L ? P.f.clone() : V(0, 0, -1).applyQuaternion(S.q)),
    giro = Math.atan2(f.dot(e), f.dot(n)),
    x = mmX;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, w, w);
  x.save();
  x.beginPath();
  x.arc(h, h, h - 2, 0, 7);
  x.fillStyle = '#0a101a';
  x.fill();
  x.clip();
  x.translate(h, h);
  x.rotate(-giro);
  if (mmVe && mmVe.firma.split(':')[0] == act_) {
    const d = mmVe.p.clone().sub(j.p),
      s = mmVe.r * k;
    x.drawImage(mmVe.c, d.dot(e) * k - s, -d.dot(n) * k - s, s * 2, s * 2);
  }
  // Símbolos: los importantes se quedan en el borde si están lejos
  const punto = (p, color, t, borde) => {
    const d = p.clone().sub(j.p);
    let a = d.dot(e) * k,
      b = -d.dot(n) * k;
    const l = Math.hypot(a, b),
      m = h - 9;
    if (l > m) {
      if (!borde) return;
      a *= m / l;
      b *= m / l;
    }
    x.fillStyle = color;
    x.strokeStyle = '#000a';
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(a, b, t, 0, 7);
    x.fill();
    x.stroke();
  };
  for (const [a, b, c, r] of hoyos[act_]) punto(V(a, b, c).multiplyScalar(R), '#0007', Math.max(1.5, r * k));
  if (L) {
    for (const c of vetas) if (!minadas.has(c.k)) punto(c[1], MINERALES[BD[act_].mineral].color, 3);
    if (falta()) for (const c of caps) if (!taken.has(c.k)) punto(c[1], '#59ff9c', 3);
    punto(S.p, '#fff', 5, true);
  }
  if (puesto.lista.length && puesto.mundo == act_) punto(puesto.c, '#ff3b2a', 5, puesto.c.distanceTo(j.p) < radio * 6);
  for (const a of aliados) punto(a.p, '#5aa9ff', 4, true);
  for (const d of drones) punto(d.p, '#ff3b2a', d.pesado ? 6 : 4, true);
  if (open()) punto(beacon, '#ff6a3d', 5, true);
  x.fillStyle = '#fff';
  x.font = '600 20px Saira Semi Condensed, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.save();
  x.translate(0, -h + 14);
  x.rotate(giro);
  x.fillText('N', 0, 0);
  x.restore();
  x.restore();
  x.beginPath();
  x.moveTo(h, h - 11);
  x.lineTo(h + 8, h + 9);
  x.lineTo(h, h + 4);
  x.lineTo(h - 8, h + 9);
  x.closePath();
  x.fillStyle = '#4fd0ff';
  x.strokeStyle = '#04121a';
  x.lineWidth = 2;
  x.fill();
  x.stroke();
  x.beginPath();
  x.arc(h, h, h - 2, 0, 7);
  x.strokeStyle = '#fff8';
  x.stroke();
};
modulo({
  dibujar(dt) {
    if (mmNu) {
      if (mmNu.firma.split(':')[0] == act_) mmFilas(3);
      else mmNu = null;
    }
    if ((mmT -= dt) > 0) return;
    mmT = 0.05;
    mmPinta();
  },
  accion(c) {
    if (c == ACCION.zoom) mmZ = (mmZ + 1) % ZOOMS.length;
  },
});
