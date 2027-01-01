// AGUJERO DE GUSANO: lleva la nave a otra estrella. Se abre delante, se atraviesa un túnel y se sale junto a un mundo del otro sistema.
let gus = null,
  destSis = 1;
const tunel = full(
  `uniform float gu,gv,gm;uniform vec3 gc;void main(){${ray}float ca=dot(d,cz);if(ca<.05&&gu<4.)discard;ca=max(ca,.05);float r=sqrt(max(1.-ca*ca,0.))/ca;if(r>gu||r<gv)discard;
vec3 e=d-cz*ca,rt=normalize(cross(cz,abs(cz.y)<.9?vec3(0,1,0):vec3(1,0,0))),vu=cross(rt,cz);float a=atan(dot(e,rt),dot(e,vu)),z=.4/(r+.03),g=a+z*.35;
vec3 q=vec3(cos(g)*2.4,sin(g)*2.4,z*1.3+tm*gm);float n=vn(q+50.,0.)*.55+vn(q*vec3(3.1,3.1,1.)+90.,0.)*.45;
vec3 c=gc*pow(n,3.)*4.5+mix(gc,vec3(1),.7)*pow(n,8.)*16.+gc*.05/(r*r+.03);c*=mix(1.,.25,smoothstep(.5,2.5,r));
float b1=gu<4.?smoothstep(.09,0.,gu-r):0.,b2=gv>0.?smoothstep(.09,0.,r-gv):0.;c+=mix(gc,vec3(1),.5)*(b1+b2)*2.;
gl_FragDepth=log2(1.+90.)*logDepthBufFC*.5;gl_FragColor=vec4(1.-exp(-c*1.3),1.);}`,
  { transparent: true, depthWrite: false },
);
tunel.renderOrder = 8;
tunel.visible = false;
// Por qué no se puede abrir ahora, o '' si se puede
const faltaGusano = () =>
  mode == 'pie'
    ? 'Sube a la nave para abrir un agujero de gusano'
    : S.land || S.p.length() - R - gr0(up(S.p)) < 300
      ? 'Despega y sube a más de 300 m para abrir un agujero de gusano'
      : '';
const abrirGusano = s => {
  if (gus) return false;
  const no = faltaGusano();
  if (no) {
    toast(no);
    return false;
  }
  if (s == BD[act_].sis) s = (s + 1) % SISTEMAS.length;
  cru = S.auto = false;
  libre = 0;
  S.thr = 0;
  gus = { s, t: 0, cruzado: false, fin: 0 };
  const c = new T.Color(SISTEMAS[s].color);
  U.gc.value.set(c.r, c.g, c.b);
  ruidoGusano();
  toast('Agujero de gusano hacia ' + SISTEMAS[s].n, 3);
  return true;
};
// Coloca la nave frente al primer mundo del sistema, del lado iluminado
const cruzar = s => {
  const b = BD.findIndex(m => m.sis == s),
    viejo = BD[act_].sis;
  setBody(b);
  const u = sun
    .clone()
    .addScaledVector(tang(sun, V(0.2, 1, 0.3)), 0.75)
    .normalize();
  S.p.copy(u).multiplyScalar(R * 2.3);
  S.v.set(0, 0, 0);
  S.q.setFromRotationMatrix(new T.Matrix4().lookAt(S.p, tang(u, V(0, 1, 0)).multiplyScalar(R * 0.7), V(0, 1, 0)));
  camQ.copy(S.q);
  CO.copy(S.p);
  destSis = viejo;
  if (obj < 3) obj = 3;
  // Libera la malla de los mundos que se dejan atrás
  BD.forEach((m, i) => {
    if (m.sis == viejo)
      for (const n of roots[i]) {
        n.kids?.forEach(drop);
        n.kids = null;
      }
  });
};
modulo({
  simular(dt) {
    if (!gus) return;
    gus.t += dt;
    if (!gus.cruzado && gus.t > 1) {
      gus.cruzado = true;
      cruzar(gus.s);
    }
    if (gus.cruzado && !gus.fin && ((gus.t > 3.4 && want.length < 30) || gus.t > 7)) gus.fin = gus.t;
    if (gus.fin && gus.t > gus.fin + 0.9) {
      gus = null;
      toast('Bienvenido a ' + SISTEMAS[BD[act_].sis].n + '. {Pulsa} {mapa} para ver sus mundos', 7);
      save();
    }
  },
  dibujar() {
    tunel.visible = !!gus;
    if (!gus) return;
    U.gu.value = gus.cruzado ? 9 : 2.6 * gus.t ** 3;
    U.gv.value = gus.fin ? 3 * ((gus.t - gus.fin) / 0.9) ** 2 : 0;
    U.gm.value = calm ? 0.6 : 5;
  },
  accion(c) {
    if (c == ACCION.gusano) abrirGusano(destSis);
  },
  reiniciar() {
    gus = null;
  },
});
