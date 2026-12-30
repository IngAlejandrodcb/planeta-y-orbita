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
const load = d => {
  try {
    if (!(d?.v == 1 || d?.v == 2) || ![...d.pp, ...d.pf, ...d.sp, ...d.sq, ...d.b].every(Number.isFinite)) return false;
    mode = d.mode == 'nave' ? 'nave' : 'pie';
    obj = Math.min(3, d.obj | 0);
    vis = d.v == 1 ? (d.count > 0 ? 1 : 0) : d.vis & ((1 << BD.length) - 1);
    dest = d.v == 1 ? 1 : (d.dest | 0) % BD.length;
    sites[0] = V(...d.b);
    avisar('cargar', d);
    setBody(d.v == 1 ? 0 : (d.body | 0) % BD.length);
    P.p.fromArray(d.pp);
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
