// MAPA ESPACIAL: los mundos del sistema y las demás estrellas. Desde aquí se elige destino y se viaja. Pausa el juego.
let mapaSel = { mundo: -1, sis: -1 };
const pintarMapa = () => {
  const s0 = BD[act_].sis,
    aqui = (mode == 'pie' ? P.p : S.p).clone().add(BP[act_]),
    ms = BD.map((m, i) => i).filter(i => BD[i].sis == s0),
    // Escala logarítmica alrededor de la posición media, para que quepan una luna y un planeta lejano
    lg = v => Math.log10(1 + v.length() / 1e7),
    max = Math.max(...ms.map(i => lg(BP[i])), 0.1),
    xy = v => {
      const r = (lg(v) / max) * 62,
        a = Math.atan2(v.z, v.x);
      return [50 + Math.cos(a) * r, 48 + Math.sin(a) * r * 0.55];
    },
    nave = xy(aqui);
  $('msis').innerHTML =
    ms
      .map(i => `<ellipse cx="50" cy="48" rx="${(lg(BP[i]) / max) * 62}" ry="${(lg(BP[i]) / max) * 34.1}" class="orb"/>`)
      .join('') +
    ms
      .map(i => {
        const [x, y] = xy(BP[i]),
          r = 2.2 + BD[i].R / 2.2e6;
        return `<g data-mundo="${i}" class="${mapaSel.mundo == i ? 'sel' : ''}"><circle cx="${x}" cy="${y}" r="${r + 2.5}" class="aro"/><circle cx="${x}" cy="${y}" r="${r}" fill="${BD[i].punto}"/><text x="${x}" y="${y + r + 6}">${BD[i].n}</text></g>`;
      })
      .join('') +
    `<path d="M0-3.2L2.4 2.6 0 1.2-2.4 2.6Z" transform="translate(${nave[0] + 5},${nave[1] - 6})" class="yo"/>`;
  $('mest').innerHTML = SISTEMAS.map(
    (s, i) =>
      (i ? `<line x1="${SISTEMAS[i - 1].x}" y1="${SISTEMAS[i - 1].y}" x2="${s.x}" y2="${s.y}" class="orb"/>` : '') +
      `<g data-sis="${i}" class="${mapaSel.sis == i ? 'sel' : ''}"><circle cx="${s.x}" cy="${s.y}" r="7" class="aro"/><circle cx="${s.x}" cy="${s.y}" r="4" fill="${s.color}"/><text x="${s.x}" y="${s.y + 13}">${s.n}</text>${i == s0 ? `<text x="${s.x}" y="${s.y - 9}" class="tu">Estás aquí</text>` : ''}</g>`,
  ).join('');
  $('mtit').textContent = 'Sistema ' + SISTEMAS[s0].n;
  $('mlis').innerHTML = ms
    .map(i => {
      const b = BD[i],
        d = aqui.distanceTo(BP[i]) - b.R;
      return `<li class="${mapaSel.mundo == i ? 'sel' : ''}"><div><b>${b.n}</b><p>${i == act_ ? 'Estás aquí' : 'A ' + km(Math.max(0, d))} · ${MINERALES[b.mineral].n}${b.respirable ? ' · Aire respirable' : ''}${seen(i) ? ' · Explorado' : ''}</p></div>${i == act_ ? '' : `<button data-ir="${i}" class="pri">Viajar</button>`}</li>`;
    })
    .join('');
  $('mels').innerHTML = SISTEMAS.map((s, i) => {
    const w = BD.filter(b => b.sis == i);
    return i == s0
      ? ''
      : `<li class="${mapaSel.sis == i ? 'sel' : ''}"><div><b>${s.n}</b><p>${s.tipo} · ${w.length} mundos: ${w.map(b => b.n).join(', ')}</p></div><button data-gus="${i}" class="pri">Cruzar</button></li>`;
  }).join('');
};
const abrirMapa = () => {
  if (gus) return;
  play = false; // antes de soltar el ratón, para que no aparezca el menú de pausa
  key = {};
  mapaSel = { mundo: dest, sis: destSis };
  $('mapa').hidden = false;
  document.exitPointerLock?.();
  pintarMapa();
  $('mcer').focus();
};
const cerrarMapa = () => {
  $('mapa').hidden = true;
  go();
};
$('mapa').onclick = e => {
  const q = s => e.target.closest(`[data-${s}]`)?.dataset[s],
    ir = q('ir'),
    gu = q('gus'),
    mu = q('mundo'),
    si = q('sis');
  if (ir != null) {
    dest = +ir;
    cerrarMapa();
    if (mode == 'nave' && !faltaIr()) irADestino();
    else toast('Destino: ' + BD[dest].n + '. ' + (mode == 'pie' ? 'Sube a la nave, despega' : 'Despega') + ' y {pulsa} {ir}', 5);
  } else if (gu != null) {
    destSis = +gu;
    cerrarMapa();
    if (!abrirGusano(destSis)) toast('Estrella elegida: ' + SISTEMAS[destSis].n + '. En vuelo, {pulsa} {gusano}', 5);
  } else if (mu != null && +mu != act_) {
    dest = mapaSel.mundo = +mu;
    pintarMapa();
  } else if (si != null && +si != BD[act_].sis) {
    destSis = mapaSel.sis = +si;
    pintarMapa();
  }
};
$('mcer').onclick = cerrarMapa;
addEventListener(
  'keydown',
  e => {
    if ($('mapa').hidden || (e.code != 'Escape' && mp(e.code) != ACCION.mapa) || e.repeat) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code == 'Escape') addEventListener('keyup', cerrarMapa, { once: true });
    else cerrarMapa();
  },
  true,
);
modulo({
  accion(c) {
    if (c == ACCION.mapa) abrirMapa();
  },
});
