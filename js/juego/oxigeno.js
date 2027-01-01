// OXÍGENO: consumo, cápsulas, rescate, barra y marcador. Solo falta en los mundos que no son respirables.
let ox = 1,
  faint = 0,
  beepT = 0,
  told = 0;
const falta = () => !BD[act_].respirable;
const oxUse = () => (P.jet ? 2 : P.v.length() > 7 ? 1.7 : 1) * (1 + 0.5 * WX.s);
const breathe = dt => {
  const near = P.p.distanceTo(S.p) < 12;
  if (cfg.dios) ((ox = 1), (faint = 0));
  else if (!falta() || near) {
    ox = Math.min(1, ox + dt * (falta() ? 0.2 : 0.5));
    faint = 0;
  } else ox = Math.max(0, ox - (dt * oxUse()) / mejora('oxigeno'));
  for (const c of caps)
    if (!taken.has(c.k) && c[1].distanceTo(P.p) < 2.4) {
      if (ox > 0.97) continue;
      taken.add(c.k);
      vk = '';
      ox = Math.min(1, ox + 0.5);
      faint = 0;
      toast('Cápsula de oxígeno: +50 %', 2.5);
      beep(880, 0.25);
      break;
    }
  if (falta() && !near && !told) {
    told = 1;
    toast('Aquí no se puede respirar. Recarga junto a la nave o con cápsulas verdes', 7);
  }
  if (ox < 0.25 && !near && falta()) {
    if ((beepT -= dt) <= 0) {
      beepT = ox < 0.1 ? 0.8 : 2.5;
      beep(ox < 0.1 ? 620 : 440);
    }
  }
  if (ox <= 0 && falta()) {
    faint += dt;
    if (faint > 6) {
      ox = 1;
      faint = 0;
      P.p.copy(S.p);
      leave();
      toast('Te quedaste sin oxígeno. La nave te ha rescatado', 6);
      save();
    }
  }
};
modulo({
  aPie: breathe,
  enNave(dt) {
    ox = Math.min(1, ox + dt * 0.4);
    faint = 0;
  },
  dibujar() {
    if (!ready) return;
    const L = mode == 'pie';
    $('ox').hidden = !L;
    $('vig').style.opacity = L && falta() ? Math.max(0, 1 - ox / 0.2) * 0.6 + (faint / 6) * 0.4 : 0;
    {
      let b = null,
        m = ox < 0.6 ? 400 : 60;
      if (L && falta())
        for (const c of caps) {
          const d = c[1].distanceTo(P.p);
          if (d < m && !taken.has(c.k)) {
            m = d;
            b = c;
          }
        }
      b ? mark($('m2'), b[1].clone().addScaledVector(up(b[1]), 2), 'Oxígeno') : ($('m2').hidden = true);
    }
  },
  interfaz() {
    $('oxb').style.width = ox * 100 + '%';
    $('ox').className = ox < 0.1 ? 'x' : ox < 0.25 ? 'l' : '';
    const sec = Math.ceil((ox * mejora('oxigeno')) / oxUse());
    $('oxt').textContent = !falta()
      ? 'Aire respirable'
      : P.p.distanceTo(S.p) < 12
        ? ox < 1
          ? 'Recargando oxígeno'
          : 'Oxígeno lleno'
        : ox <= 0
          ? '¡Sin oxígeno!'
          : 'Oxígeno · ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  },
  guardar: () => ({ ox, caps: [...taken].slice(-400) }),
  cargar(d) {
    ox = Number.isFinite(d.ox) ? Math.min(1, Math.max(0.15, d.ox)) : 1;
    taken.clear();
    if (Array.isArray(d.caps)) for (const c of d.caps) if (typeof c == 'string') taken.add(c);
  },
  reiniciar() {
    ox = 1;
    faint = 0;
    told = 0;
    taken.clear();
  },
});
