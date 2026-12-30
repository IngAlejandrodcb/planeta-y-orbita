// AJUSTES: lo que el jugador elige en el menú. sens sensibilidad, inv invertir, safe antichoque, left flechas+ratón zurdo, arc vuelo ágil.
const cfg = { sens: 1, inv: false, safe: true, left: true, arc: true };
try {
  const o = JSON.parse(localStorage.getItem('planeta-ajustes'));
  if (o) {
    cfg.sens = Math.min(2.5, Math.max(0.3, +o.sens || 1));
    cfg.inv = !!o.inv;
    cfg.safe = o.safe !== false;
    cfg.left = o.left !== false;
    cfg.arc = o.arc !== false;
  }
} catch (e) {}
