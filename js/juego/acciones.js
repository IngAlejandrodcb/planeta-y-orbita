// ACCIONES: lo que ocurre al pulsar una tecla o botón (entrar, aterrizar, destino, hiperturbo, crucero, cámara).
const act = c => {
  if (!play) return;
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
        for (let i = 1; i < BD.length && seen(dest); i++) dest = (dest + 1) % BD.length;
        if (dest == act_) dest = (dest + 1) % BD.length;
      }
      save();
    } else toast('Primero aterriza: {pulsa} {aterrizar}');
  }
  if (mode == 'nave' && c == ACCION.destino && !cru) {
    do dest = (dest + 1) % BD.length;
    while (dest == act_);
    toast('Destino: ' + BD[dest].n);
  }
  if (mode == 'nave' && c == ACCION.hiper) {
    if (S.land || S.p.length() - R - gr0(up(S.p)) < 300) toast('Despega y sube a más de 300 m para usar el hiperturbo');
    else if (hyp) {
      cru = false;
      S.v.multiplyScalar(0);
      toast('Hiperturbo cancelado');
    } else {
      cru = true;
      hyp = 0.01;
      S.auto = false;
      S.thr = 0;
      toast('Hiperturbo hacia: ' + BD[dest].n, 2);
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
    toast(S.auto ? 'Aterrizaje automático. Cerca del suelo, mueve la nave con {mover}' : 'Control manual');
  }
  if (c == ACCION.camara) first = !first;
  avisar('accion', c);
};
