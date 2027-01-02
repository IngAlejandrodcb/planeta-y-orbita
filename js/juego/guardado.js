// GUARDADO: partida en localStorage. Los módulos añaden sus datos con guardar() y cargar().
const pack = () => ({
  v: 2,
  mode,
  obj,
  vis,
  dest,
  body: mode == 'pie' || S.land ? act_ : safeB,
  pp: P.p.toArray(),
  pf: P.f.toArray(),
  sp: (S.land ? S.p : S.safe).toArray(),
  sq: S.q.toArray(),
  b: sites[0].toArray(),
  ...Object.assign({}, ...MODULOS.map(m => m.guardar?.())),
});
// El relieve puede ser distinto al de la versión con la que se guardó: lo que tocaba el suelo se vuelve a apoyar en él
const apoyar = p => p.setLength(R + gr0(up(p)));
const indice = v => Math.abs(v | 0) % BD.length;
const load = d => {
  try {
    if (!(d?.v == 1 || d?.v == 2) || ![...d.pp, ...d.pf, ...d.sp, ...d.sq, ...d.b].every(Number.isFinite)) return false;
    mode = d.mode == 'nave' ? 'nave' : 'pie';
    obj = Math.min(3, d.obj | 0);
    vis = d.v == 1 ? (d.count > 0 ? 1 : 0) : d.vis & ((1 << BD.length) - 1);
    dest = d.v == 1 ? 1 : indice(d.dest);
    avisar('cargar', d);
    // La baliza del primer mundo: si ahora cae en el mar o en una ladera, se busca otro sitio a la misma distancia que al empezar
    const b = V(...d.b),
      u = up(b),
      a = act_;
    use((act_ = 0));
    sites = [apoyar(gh(u) > 5 && nrm(u).dot(u) > 0.94 ? b : spot(up(V(...d.sp)), 45000, 3))];
    use((act_ = a));
    setBody(d.v == 1 ? 0 : indice(d.body));
    P.p.fromArray(d.pp);
    if (mode == 'pie') apoyar(P.p);
    P.f.fromArray(d.pf);
    S.p.fromArray(d.sp);
    S.q.fromArray(d.sq);
    setLand();
    return true;
  } catch (e) {
    return false;
  }
};
const save = () => {
  try {
    localStorage.setItem('planeta-orbita', JSON.stringify(pack()));
  } catch (e) {}
};
