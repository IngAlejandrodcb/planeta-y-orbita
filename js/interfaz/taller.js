// TALLER: panel para gastar minerales en mejoras. Se abre junto a la nave o dentro de ella, ya posada. Pausa el juego.
const puedeTaller = () => (mode == 'pie' ? P.p.distanceTo(S.p) < 12 : S.land);
const pintarTaller = foco => {
  const costeHtml = c =>
    Object.entries(c)
      .map(
        ([m, n]) =>
          `<span class="${inv[m] < n ? 'no' : ''}"><i style="background:${MINERALES[m].color}"></i>${MINERALES[m].n} ${inv[m]}/${n}</span>`,
      )
      .join('');
  const fila = k => {
    const m = MEJORAS[k],
      l = nivel[k],
      c = coste(k);
    return `<li><div><b>${m.n}</b> <small>Nivel ${l} de ${m.costes.length}</small><p>${m.dato(m.valores[l])}${c ? ' → ' + m.dato(m.valores[l + 1]) : ''}</p>
${c ? `<p class="mi">${costeHtml(c)}</p>` : ''}</div>${c ? `<button data-m="${k}" class="${puede(k) ? 'pri' : ''}" ${puede(k) ? '' : 'disabled'} aria-label="Mejorar ${m.n}">Mejorar</button>` : '<span>Al máximo</span>'}</li>`;
  };
  $('tinv').innerHTML = pintarInv() || 'Aún no tienes minerales. Acércate a las vetas de colores para extraerlos.';
  $('tlis').innerHTML = [...new Set(Object.values(MEJORAS).map(m => m.grupo))]
    .map(
      g =>
        `<section><h2>${g}</h2><ul>${Object.keys(MEJORAS)
          .filter(k => MEJORAS[k].grupo == g)
          .map(fila)
          .join('')}</ul></section>`,
    )
    .join('');
  const b = foco && $('tlis').querySelector(`[data-m="${foco}"]:not(:disabled)`);
  (b || $('tcer')).focus();
};
const abrirTaller = () => {
  if (!puedeTaller()) return toast(mode == 'pie' ? 'El taller está en la nave: acércate a ella' : 'Aterriza para usar el taller');
  play = false; // antes de soltar el ratón, para que no aparezca el menú de pausa
  key = {};
  $('taller').hidden = false;
  document.exitPointerLock?.();
  pintarTaller();
};
const cerrarTaller = () => {
  $('taller').hidden = true;
  go();
};
$('tlis').onclick = e => {
  const k = e.target.closest('[data-m]')?.dataset.m;
  if (k && mejorar(k)) {
    beep(990, 0.3);
    pintarTaller(k);
  }
};
$('tcer').onclick = cerrarTaller;
addEventListener(
  'keydown',
  e => {
    if ($('taller').hidden || (e.code != 'Escape' && mp(e.code) != ACCION.taller) || e.repeat) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // Con Escape se espera a soltar la tecla: si no, el navegador libera el ratón y aparece el menú de pausa
    if (e.code == 'Escape') addEventListener('keyup', cerrarTaller, { once: true });
    else cerrarTaller();
  },
  true,
);
modulo({
  accion(c) {
    if (c == ACCION.taller) abrirTaller();
  },
});
