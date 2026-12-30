// TEXTOS: avisos en pantalla. {entrar}, {aterrizar}, {hiper}... se cambian por el nombre de la tecla o botón (ver config/controles.js).
const esTactil = () => document.body.classList.contains('touch'),
  esquema = () => CONTROLES[cfg.left ? 'flechas' : 'wasd'];
const tx = t => {
    const n = (esTactil() ? CONTROLES.tactil : esquema()).nombres;
    return t.replace(/\{(\w+)\}/g, (m, k) => n[k] ?? m);
  },
  toast = (t, s = 3) => {
    $('tip').textContent = tx(t);
    toastT = s;
  };
