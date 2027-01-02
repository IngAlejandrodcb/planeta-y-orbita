// TEXTOS: avisos en pantalla y nombres de las teclas. {entrar}, {aterrizar}, {hiper}... se cambian por la tecla asignada o el botón táctil.
const esTactil = () => document.body.classList.contains('touch'),
  teclasDe = () => cfg.teclas[cfg.left ? 'flechas' : 'wasd'];
// Letras según el teclado del jugador (por ejemplo Ñ), si el navegador lo permite
let disposicion = null;
navigator.keyboard?.getLayoutMap?.().then(
  m => (disposicion = m),
  () => {},
);
const mayus = t => t[0].toUpperCase() + t.slice(1),
  nombreTecla = c => {
    if (!c) return 'sin tecla';
    const d = disposicion?.get(c);
    if (d && !/^(Key|Digit)/.test(c)) return d == ',' ? 'coma' : d == '.' ? 'punto' : d.toUpperCase();
    if (NOMBRE_TECLA[c]) return NOMBRE_TECLA[c];
    if (/^Numpad\d$/.test(c)) return c.slice(6) + ' del teclado numérico';
    return (disposicion?.get(c) || c.replace(/^(Key|Digit)/, '')).toUpperCase();
  },
  // Varias acciones juntas: "flechas", "W A S D"
  nombreVarias = l => {
    const c = l.map(a => teclasDe()[a][0]);
    if (c.length == 4 && c.every(x => x?.startsWith('Arrow'))) return 'flechas';
    return c
      .map(nombreTecla)
      .join(c.every(x => /^Key/.test(x)) && c.length > 2 ? ' ' : ' / ')
      .replace(/ del teclado numérico(?= \/)/g, '');
  },
  nombreAccion = k => {
    // El botón de fuego lleva el nombre del arma elegida
    if (esTactil()) return /^fuego$/i.test(k) ? 'toca ' + nombreArma(elegida()) : TACTIL[k];
    if (k == 'pulsa' || k == 'Pulsa') return k;
    if (k == 'mover') return nombreVarias(['avanzar', 'izquierda', 'atras', 'derecha']).replace(/^flechas$/, 'las flechas');
    if (k == 'acelerar' || k == 'Acelerar')
      return k == 'acelerar' ? nombreTecla(teclasDe().avanzar[0]) : mayus(nombreTecla(teclasDe().avanzar[0]));
    const a = k[0].toLowerCase() + k.slice(1);
    if (!teclasDe()[a]) return;
    const n = nombreTecla(teclasDe()[a][0]);
    return a == k ? n : mayus(n);
  };
const tx = t => t.replace(/\{(\w+)\}/g, (m, k) => nombreAccion(k) ?? m),
  toast = (t, s = 3) => {
    $('tip').textContent = tx(t);
    toastT = s;
  };
