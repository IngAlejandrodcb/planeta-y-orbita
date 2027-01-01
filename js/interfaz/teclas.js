// CONFIGURAR TECLAS: panel del menú para asignar teclas y botones del ratón a cada acción.
let espera = null; // { a: acción, i: hueco } mientras se espera una tecla
let tragar = false, // ignorar el clic del ratón que se acaba de asignar
  sinSoltar = false;
const avisoT = t => ($('kmsg').textContent = t);
const pintarTeclas = foco => {
  const t = teclasDe();
  $('klis').innerHTML = Object.entries(GRUPOS)
    .map(
      ([g, l]) =>
        `<section><h2>${g}</h2>${Object.entries(l)
          .map(
            ([a, n]) =>
              `<div class="kf"><span>${n}</span>${[0, 1]
                .map(i => {
                  const es = espera?.a == a && espera.i == i,
                    c = t[a][i];
                  return `<button data-a="${a}" data-i="${i}" class="${es ? 'pri' : c ? '' : 'vac'}" aria-label="${n}, tecla ${i + 1}: ${nombreTecla(c)}">${es ? 'Pulsa…' : c ? mayus(nombreTecla(c)) : i && t[a][0] ? 'Añadir' : 'Sin tecla'}</button>`;
                })
                .join('')}</div>`,
          )
          .join('')}</section>`,
    )
    .join('');
  if (foco) $('klis').querySelector(`[data-a="${foco.a}"][data-i="${foco.i}"]`)?.focus();
};
const nombreDe = a => Object.values(GRUPOS).find(g => g[a])[a];
const guardarTeclas = foco => {
  espera = null;
  key = {};
  guardarCfg();
  hd();
  pintarArmas();
  pintarTeclas(foco);
};
const asignar = c => {
  const { a, i } = espera,
    t = teclasDe(),
    de = Object.keys(t).find(x => t[x].includes(c));
  // La tecla se quita de donde estaba, para que no haga dos cosas
  if (de) t[de] = t[de].filter(x => x != c);
  t[a].splice(Math.min(i, t[a].length), i < t[a].length ? 1 : 0, c);
  t[a] = t[a].slice(0, 2);
  const n = mayus(nombreTecla(c));
  avisoT(
    de && de != a
      ? `${n} ahora es: ${nombreDe(a)}. Antes era: ${nombreDe(de)}${t[de].length ? '.' : ', que se queda sin tecla.'}`
      : `${n} ahora es: ${nombreDe(a)}.`,
  );
  guardarTeclas({ a, i: Math.max(0, t[a].indexOf(c)) });
};
const cerrarTeclas = () => {
  espera = null;
  $('teclas').hidden = true;
  $('conf').focus();
};
$('conf').onclick = () => {
  $('teclas').hidden = false;
  $('ktit').textContent = cfg.left ? 'Teclas: flechas y ratón' : 'Teclas: WASD y ratón';
  avisoT('Elige una casilla y pulsa la tecla o el botón del ratón que quieras.');
  pintarTeclas();
  $('kcer').focus();
};
$('kcer').onclick = cerrarTeclas;
$('klis').onclick = e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  espera = { a: b.dataset.a, i: +b.dataset.i };
  avisoT(`Pulsa la tecla para: ${nombreDe(espera.a)}. Supr la deja vacía y Escape cancela.`);
  pintarTeclas(espera);
};
confirmar($('kbase'), 'Confirmar: teclas de fábrica', () => {
  const e = cfg.left ? 'flechas' : 'wasd';
  cfg.teclas[e] = copiaBase().teclas[e];
  avisoT('Teclas predeterminadas restauradas.');
  guardarTeclas();
});
addEventListener(
  'keydown',
  e => {
    if ($('teclas').hidden) return;
    tragar = false;
    sinSoltar = !!espera;
    if (!espera) {
      if (e.code != 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return cerrarTeclas();
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const f = espera,
      t = teclasDe();
    if (e.code == 'Escape') {
      espera = null;
      avisoT('Sin cambios.');
      pintarTeclas(f);
    } else if (e.code == 'Delete') {
      t[f.a].splice(f.i, 1);
      avisoT(t[f.a].length ? 'Tecla quitada.' : `${nombreDe(f.a)} se queda sin tecla.`);
      guardarTeclas(f);
    } else if (/^(Control|Alt|Meta|OS|ContextMenu|F\d)/.test(e.code) || !e.code)
      avisoT('Esa tecla la usa el navegador o el sistema. Elige otra.');
    else asignar(e.code);
  },
  true,
);
// Soltar la tecla recién asignada no debe volver a activar la casilla (pasa con el espacio)
addEventListener(
  'keyup',
  e => {
    if (sinSoltar) e.preventDefault();
    sinSoltar = false;
  },
  true,
);
// Mientras se espera una tecla, cualquier botón del ratón cuenta como respuesta
addEventListener(
  'pointerdown',
  e => {
    tragar = false;
    if (!espera || e.pointerType == 'touch') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    tragar = true;
    asignar('Mouse' + e.button);
  },
  true,
);
for (const t of ['mousedown', 'mouseup', 'click', 'auxclick', 'contextmenu'])
  addEventListener(
    t,
    e => {
      if (!tragar || $('teclas').hidden) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
