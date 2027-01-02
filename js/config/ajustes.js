// AJUSTES: lo que el jugador elige en el menú. Los valores de fábrica están en config/predeterminado.js.
const copiaBase = () => JSON.parse(JSON.stringify(PREDETERMINADO));
const cfg = copiaBase();
try {
  const o = JSON.parse(localStorage.getItem('planeta-ajustes'));
  if (o) {
    cfg.sens = Math.min(2.5, Math.max(0.3, +o.sens || 1));
    for (const k of ['inv', 'safe', 'left', 'arc', 'dios', 'enem']) if (typeof o[k] == 'boolean') cfg[k] = o[k];
    if (['auto', 'ultra', 'alta', 'media', 'baja'].includes(o.graf)) cfg.graf = o.graf;
    if (ARMAS.some(a => a[0] == o.arma)) cfg.arma = o.arma;
    // Una acción que no esté en lo guardado (porque es nueva) toma su tecla de fábrica, si sigue libre
    for (const e in cfg.teclas) {
      const g = o.teclas?.[e];
      if (!g) continue;
      // Antes el clic derecho era el misil; ahora dispara el arma elegida
      if (!g.fuego && Array.isArray(g.misil)) g.misil = g.misil.filter(c => c != 'Mouse2');
      const t = cfg.teclas[e],
        usadas = new Set();
      for (const con of [true, false])
        for (const a in t) {
          if (Array.isArray(g[a]) != con) continue;
          t[a] = (con ? g[a] : t[a]).filter(c => typeof c == 'string' && !usadas.has(c)).slice(0, 2);
          t[a].forEach(c => usadas.add(c));
        }
    }
  }
} catch (e) {}
const guardarCfg = () => {
  try {
    localStorage.setItem('planeta-ajustes', JSON.stringify(cfg));
  } catch (e) {}
};
const restaurarCfg = () => {
  Object.assign(cfg, copiaBase());
  guardarCfg();
};
