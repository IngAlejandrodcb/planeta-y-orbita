// GUÍAS DE VUELO: mira, vector de velocidad, horizonte y aviso de terreno.
const pj = d => {
  const v = d.applyQuaternion(cq.clone().invert());
  if (v.z > -0.01) return null;
  const k = innerHeight / 2 / Math.tan((cam.fov * Math.PI) / 360);
  return [innerWidth / 2 + (v.x / -v.z) * k, innerHeight / 2 - (v.y / -v.z) * k];
};
const guide = () => {
  const on = mode == 'nave' && !S.land && !gus;
  $('fly').style.display = on ? '' : 'none';
  $('warn').hidden = !(on && S.warn);
  if (!on) return;
  const o = S.p.clone().sub(C),
    f = V(0, 0, -1).applyQuaternion(S.q),
    a = pj(o.clone().addScaledVector(f, 900)),
    sp = S.v.length(),
    b = sp > 8 ? pj(o.clone().addScaledVector(S.v, 900 / sp)) : null;
  const put = (e, p) => {
    e.style.display = p ? '' : 'none';
    if (p) e.setAttribute('transform', `translate(${p[0]},${p[1]})`);
  };
  put($('nose'), a);
  put($('vec'), b);
  $('stk').setAttribute('x2', -S.st.x * 44);
  $('stk').setAttribute('y2', -S.st.y * 44 * (cfg.inv ? -1 : 1));
  $('dot').setAttribute('cx', -S.st.x * 44);
  $('dot').setAttribute('cy', -S.st.y * 44 * (cfg.inv ? -1 : 1));
  const u = up(C),
    h = pj(tang(u, f.clone()));
  const r = V(1, 0, 0).applyQuaternion(cq),
    t = V(0, 1, 0).applyQuaternion(cq);
  const hz = $('hor');
  if (h && S.p.length() - R < 1e5) {
    hz.style.display = '';
    hz.setAttribute('transform', `translate(${h[0]},${h[1]}) rotate(${(Math.atan2(r.dot(u), t.dot(u)) * 180) / Math.PI})`);
  } else hz.style.display = 'none';
};
modulo({
  dibujar() {
    if (ready) guide();
  },
});
