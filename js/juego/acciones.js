// ACCIONES: lo que ocurre al pulsar una tecla o botón (entrar, aterrizar, destino, hiperturbo, crucero, cámara).
const faltaIr = () =>
  S.land || S.p.length() - R - gr0(up(S.p)) < 300 ? 'Despega y sube a más de 300 m para usar el hiperturbo' : '';
// Hiperturbo automático hasta el destino elegido
const irADestino = () => {
  if (faltaIr()) return toast(faltaIr());
  if (hyp) {
    cru = false;
    S.v.multiplyScalar(0);
    return toast('Hiperturbo cancelado');
  }
  cru = true;
  hyp = 0.01;
  libre = 0;
  S.auto = false;
  S.thr = 0;
  toast('Hiperturbo hacia: ' + BD[dest].n, 2);
};
const act = c => {
  if (!play) return;
  if (gus && c != ACCION.camara && c != ACCION.dios) return;
  if (c == ACCION.entrar) {
    if (mode == 'pie') {
      if (P.p.distanceTo(S.p) < 9) {
        mode = 'nave';
        if (obj < 1) obj = 1;
        toast('{Acelerar} para acelerar, {subir} para subir en vertical', 5);
        camQ.copy(S.q);
      } else toast('Acércate más a la nave');
    } else if (S.land) {
      leave();
      mode = 'pie';
      if (open() && S.p.distanceTo(beacon) < 600) {
        vis |= 1 << act_;
        const n = BD.filter((_, b) => seen(b)).length;
        toast(
          n == BD.length
            ? '¡Has explorado los ' + n + ' mundos! Sigue volando cuanto quieras'
            : 'Mundo explorado: ' + BD[act_].n + ' (' + n + ' de ' + BD.length + ')',
          8,
        );
        for (let i = 1; i < BD.length && (seen(dest) || dest == act_); i++) dest = otroMundo(dest);
      }
      save();
    } else toast('Primero aterriza: {pulsa} {aterrizar}');
  }
  if (mode == 'nave' && c == ACCION.destino && !cru) {
    dest = otroMundo(dest);
    toast('Destino: ' + BD[dest].n);
  }
  if (mode == 'nave' && c == ACCION.ir && !gus) irADestino();
  if (mode == 'nave' && c == ACCION.hiper && !gus) {
    if (libre) finLibre('Hiperturbo apagado');
    else if (faltaIr()) toast(faltaIr());
    else {
      cru = S.auto = false;
      libre = 0.01;
      libreDe = act_;
      S.thr = 0;
      toast('Hiperturbo libre: apunta con el morro. {Pulsa} {hiper} otra vez para parar', 4);
    }
  }
  if (mode == 'nave' && c == ACCION.viajar) {
    if (cru) {
      cru = false;
      toast('Crucero cancelado');
    } else if (S.land || S.p.length() - R < 8e4) toast('Sube a más de 80 km para viajar a otro mundo');
    else {
      cru = true;
      S.auto = false;
      toast('Crucero hacia: ' + BD[dest].n, 4);
    }
  }
  if (c == ACCION.aterrizar && mode == 'nave' && !S.land) {
    S.auto = !S.auto;
    S.nud = false;
    cru = false;
    libre = 0;
    toast(S.auto ? 'Aterrizaje automático. Cerca del suelo, mueve la nave con {mover}' : 'Control manual');
  }
  if (c == ACCION.camara) first = !first;
  avisar('accion', c);
};
