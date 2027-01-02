// EXPLOSIONES: bolas de fuego, humo, escombros, chispas y estelas. explotar() además hace daño y abre cráteres.
// El aspecto del fuego y del humo está en fuego.js; aquí se decide qué sale en cada explosión.
const brilla = (c, k) => fm(new T.Color(c).multiplyScalar(k)),
  azar3 = () => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
// Ondas expansivas: el aire comprimido solo se nota en el borde
const ondas = [...Array(8)].map(() => {
  const m = new T.Mesh(
    sp(1, 64, 40),
    new T.ShaderMaterial({
      uniforms: { k: { value: 0 } },
      vertexShader:
        ld +
        `varying vec3 n,w;void main(){n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*m;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        `varying vec3 n,w;uniform float k;void main(){
#include <logdepthbuf_fragment>
float a=pow(1.-abs(dot(normalize(n),normalize(w))),7.)*(1.-k)*(1.-k)*.5;gl_FragColor=vec4(vec3(1.,.97,.93)*a,a*.35);}`,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      premultipliedAlpha: true,
    }),
  );
  m.visible = m.frustumCulled = false;
  m.renderOrder = 6.5;
  scene.add(m);
  return { m, t: 9, dur: 1, r: 1, p: V(), v: V() };
});
let iO = 0;
const onda = (p, r, dur, v) => {
  const o = ondas[iO++ % ondas.length];
  o.t = 0;
  o.r = r;
  o.dur = dur;
  o.p.copy(p);
  v ? o.v.copy(v) : o.v.set(0, 0, 0);
};
// ---- Estelas ----
// Cintas que dejan cazas, misiles y trozos ardiendo: siguen a su dueño con seguir() y se apagan solas.
// Cerca del motor brillan; con humo (segundos que dura) dejan detrás una estela de humo que se ensancha y se deshace.
const MAXS = 150,
  TRAMOS = 40,
  estelas = [],
  gE = new T.InstancedBufferGeometry();
gE.setAttribute('position', gSoplos.attributes.position);
gE.setIndex(gSoplos.index);
const [eA, eB, eT, eU, eC, eH] = [
    ['iA', 4],
    ['iB', 4],
    ['iT', 4],
    ['iU', 4],
    ['iC', 4],
    ['iH', 4],
  ].map(([n, k]) => atr(gE, n, MAXS * TRAMOS, k)),
  mallaE = new T.Mesh(
    gE,
    new T.ShaderMaterial({
      uniforms: { ...U, ...uVol },
      // iA, iB: los dos extremos y su edad · iT, iU: rumbo de la cinta en cada uno y metros recorridos · iC: color y ancho · iH: vida del brillo, vida del humo, semilla y blancura
      vertexShader:
        ld +
        atm +
        glLuzAire +
        glLuces +
        `attribute vec4 iA,iB,iT,iU,iC,iH;varying vec2 v_;varying vec3 e_,ex,ins,so,am;flat varying vec4 h_;flat varying vec3 c_;varying float l_;
void main(){bool f=position.x>0.;vec4 a=f?iB:iA,t=f?iU:iT;float pu=a.w<0.?0.:1.;a.w=abs(a.w);vec3 p=a.xyz;float d=length(p),s=clamp(a.w/max(iH.y,.01),0.,1.),w=iC.w,an=iH.y>0.?w*(1.+5.*sqrt(s)*min(1.,a.w*3.)+2.*s):w*(1.-.6*clamp(a.w/iH.x,0.,1.));
an=min(an,d*.05+w*.2);float q=max(an,d*.0011);vec3 l=cross(p/d,t.xyz);float m=length(l);l=m>1e-4?l/m:vec3(0);
v_=vec2(t.w,position.y);e_=vec3(a.w,s,min(1.,w/q*(iH.y>0.?1.6:1.)));l_=an/q*pu;h_=iH;c_=iC.rgb;
luzAire(p*.001,so,am);float cs=dot(l*position.y,sun);so*=.45+.4*cs+.35*pow(max(dot(p/d,sun),0.),6.);am+=luzF(p,-p/d);ins=velo(p*.001,3,ex);
gl_Position=projectionMatrix*viewMatrix*vec4(p+l*position.y*q,1.);
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        atm +
        glBrasa +
        `precision highp sampler3D;uniform sampler3D ruido;varying vec2 v_;varying vec3 e_,ex,ins,so,am;flat varying vec4 h_;flat varying vec3 c_;varying float l_;void main(){
#include <logdepthbuf_fragment>
float y=v_.y*v_.y,k=clamp(1.-e_.x/h_.x,0.,1.),g=exp(-y*6.)*k*k*(1.-y)*e_.z*min(l_*2.,1.);vec3 o=c_*g+dot(c_,vec3(.3))*exp(-y*22.)*k*k*k*k;float al=0.;
if(h_.y>0.){vec4 n=texture(ruido,vec3(v_.x*.011+h_.z,v_.y*.17+h_.z*3.,e_.x*.03+h_.z));float q=(n.r*.5+n.g*.35+n.b*.15),u=smoothstep(.12+.5*e_.y,1.15,(1.-y)*(1.-y*.4)*(.55+q*.95));
al=u*(1.-e_.y)*(1.-e_.y)*smoothstep(0.,.12,e_.x)*.85*e_.z*l_;vec3 b=mix(vec3(.13,.12,.115),vec3(.78),h_.w);o+=b*(so*(.55+.7*n.g)+am)*.318*.42*al;o=o*ex+ins*al;}
if(al<.002&&o.r+o.g+o.b<.002)discard;gl_FragColor=vec4(o,max(al,min(.7,dot(c_,vec3(.25))*g)));}`,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
mallaE.frustumCulled = false;
mallaE.renderOrder = 6.5;
scene.add(mallaE);
// humo: segundos que dura el humo · claro: 0 hollín, 1 vapor blanco
const estela = (color, brillo, ancho, vida = 0.8, humo_ = 0, claro = 0.55) => {
    const e = {
      c: new T.Color(color).multiplyScalar(brillo),
      ancho,
      vida,
      humo: calidad().detalle ? humo_ : 0,
      claro,
      sem: Math.random(),
      pts: [],
      h: 0,
      sin: 0,
    };
    estelas.push(e);
    // Si no caben, se quitan antes las de los trozos que las de cazas y misiles
    if (estelas.length > MAXS)
      estelas.splice(
        Math.max(
          0,
          estelas.findIndex(q => q.breve),
        ),
        1,
      );
    return e;
  },
  // base: velocidad del combate; la cinta la acompaña en parte para que se vea la curva
  seguir = (e, p, dt, base) => {
    if ((e.h -= dt) <= 0) {
      e.h = Math.max(e.vida, e.humo) / (TRAMOS - 3);
      // Se reutiliza el punto más viejo
      const q = e.pts.length >= TRAMOS ? e.pts.pop() : { p: V(), t: 0, v: V(), l: 0 };
      q.p.copy(p);
      q.t = 0;
      base ? q.v.copy(base).multiplyScalar(0.8) : q.v.set(0, 0, 0);
      q.l = e.pts[0] ? e.pts[0].l + e.pts[0].p.distanceTo(p) : 0;
      e.pts.unshift(q);
    } else if (e.pts[0]) {
      const [q, o] = e.pts;
      q.p.copy(p);
      q.t = 0;
      if (o) q.l = o.l + o.p.distanceTo(p);
    }
  },
  moverEstelas = dt => {
    for (let i = estelas.length - 1; i >= 0; i--) {
      const e = estelas[i],
        dura = Math.max(e.vida, e.humo);
      for (const q of e.pts) {
        q.t += dt;
        q.p.addScaledVector(q.v, dt);
        if (e.humo) q.p.addScaledVector(vientoF, dt * 0.5);
      }
      while (e.pts.length && e.pts.at(-1).t > dura) e.pts.pop();
      e.sin = e.pts.length ? 0 : e.sin + dt;
      if (e.sin > 1) estelas.splice(i, 1);
    }
  },
  rumboE = V(),
  puntoE = (a, t, o, l, i) => {
    const q = l[i];
    a.array[o] = q.p.x - C.x;
    a.array[o + 1] = q.p.y - C.y;
    a.array[o + 2] = q.p.z - C.z;
    // El último punto va en negativo para que la cinta se acabe poco a poco
    a.array[o + 3] = i == l.length - 1 ? -q.t - 1e-4 : q.t;
    rumboE.subVectors(l[Math.max(0, i - 1)].p, l[Math.min(l.length - 1, i + 1)].p).normalize();
    t.array[o] = rumboE.x;
    t.array[o + 1] = rumboE.y;
    t.array[o + 2] = rumboE.z;
    t.array[o + 3] = q.l;
  },
  llamasE = trazos(MAXS),
  dibujarEstelas = () => {
    let n = 0;
    for (const e of estelas) {
      // La llama del motor, mientras siga encendido
      const [q, z] = e.pts;
      if (e.humo && z && q.t < 0.05) {
        rumboE
          .subVectors(z.p, q.p)
          .normalize()
          .multiplyScalar(e.ancho * 7);
        const { r, g, b } = e.c;
        llamasE.pon(
          q.p.x - C.x,
          q.p.y - C.y,
          q.p.z - C.z,
          rumboE.x,
          rumboE.y,
          rumboE.z,
          e.ancho * 0.24,
          r * 1.3,
          g * 1.3,
          b * 1.3,
        );
      }
      for (let i = 0; i < e.pts.length - 1; i++) {
        const o = n++ * 4;
        puntoE(eA, eT, o, e.pts, i);
        puntoE(eB, eU, o, e.pts, i + 1);
        eC.array[o] = e.c.r;
        eC.array[o + 1] = e.c.g;
        eC.array[o + 2] = e.c.b;
        eC.array[o + 3] = e.ancho;
        eH.array[o] = e.vida;
        eH.array[o + 1] = e.humo;
        eH.array[o + 2] = e.sem;
        eH.array[o + 3] = e.claro;
      }
    }
    llamasE.fin();
    gE.instanceCount = n;
    mallaE.visible = n > 0;
    if (n) subirAtr([eA, eB, eT, eU, eC, eH], n);
  };
// ---- Chispas y astillas ----
// Lo que brilla deja una raya de luz que se enfría; lo demás son trozos pequeños que da el sol
const MAXE = 520,
  trozos = [...Array(MAXE)].map(() => ({ t: 9, dur: 1, s: 1, p: V(), v: V(), c: new T.Color(), luce: false, roza: 0 })),
  rayasE = trazos(MAXE),
  mallaTrozos = new T.InstancedMesh(
    new T.TetrahedronGeometry(1),
    new T.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    MAXE,
  );
mallaTrozos.frustumCulled = false;
mallaTrozos.count = 0;
mallaTrozos.setColorAt(0, new T.Color('#fff'));
scene.add(mallaTrozos);
let iT = 0;
const colorE = new T.Color(),
  esquirlas = (p, n, vel, tam, color, base) => {
    const u = up(p);
    colorE.set(color);
    const luce = Math.max(colorE.r, colorE.g, colorE.b) > 0.75;
    for (let i = 0; i < n; i++) {
      const q = trozos[iT++ % MAXE];
      q.t = 0;
      q.dur = (0.4 + Math.random() * 0.9) * (luce ? 1.3 : 1);
      q.s = tam * (0.4 + Math.random());
      q.p.copy(p);
      q.v
        .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .multiplyScalar(vel * (luce ? 2.6 : 2) * (0.5 + Math.random()))
        .addScaledVector(u, vel * 0.6);
      if (base) q.v.add(base);
      q.c.copy(colorE);
      q.luce = luce;
      q.roza = luce ? 0.9 : 0.4;
    }
  };
const mE = new T.Matrix4(),
  qE = new T.Quaternion(),
  gEu = new T.Euler(),
  vE = V(),
  wE = V(),
  moverTrozos = (d, ref) => {
    let n = 0;
    const g = BD[act_].g;
    for (const q of trozos) {
      if ((q.t += d) >= q.dur) continue;
      q.v.addScaledVector(q.p, (-g * d) / q.p.length());
      q.p.addScaledVector(q.v, d);
      const k = q.t / q.dur;
      vE.subVectors(q.p, C);
      if (q.luce) {
        // La raya es lo que se mueve durante la exposición de la imagen, sin contar lo que se mueve la cámara
        wE.subVectors(q.v, ref).multiplyScalar(-0.045);
        const b = 9 * (1 - k) ** 1.3,
          f = 1 - k * 0.75;
        rayasE.pon(vE.x, vE.y, vE.z, wE.x, wE.y, wE.z, q.s * 0.28 * (1 - k * 0.5), q.c.r * b, q.c.g * b * f, q.c.b * b * f * f);
        continue;
      }
      qE.setFromEuler(gEu.set(q.t * 9, q.s * 40 + q.t * 7, 0));
      mallaTrozos.setMatrixAt(n, mE.compose(vE, qE, wE.setScalar(q.s * (1 - k * k))));
      mallaTrozos.setColorAt(n++, q.c);
    }
    rayasE.fin();
    mallaTrozos.count = n;
    mallaTrozos.visible = n > 0;
    if (n) mallaTrozos.instanceMatrix.needsUpdate = mallaTrozos.instanceColor.needsUpdate = true;
  };
// ---- Pavesas: trozos ardiendo que salen despedidos y dejan una estela de humo ----
const pavesas = [...Array(28)].map(() => ({ t: 9, dur: 1, p: V(), v: V(), e: null }));
let iPa = 0;
const pavesa = (p, v, dur, tam) => {
  const q = pavesas[iPa++ % pavesas.length];
  q.t = 0;
  q.dur = dur;
  q.p.copy(p);
  q.v.copy(v);
  q.e = estela('#ff9238', 5, tam, 0.25, dur * 1.6, 0.12);
  q.e.breve = true;
};
// ---- Hogueras: humo que sigue saliendo de donde hubo una explosión y se lleva el viento ----
const hogueras = [...Array(6)].map(() => ({ t: 9, dur: 0, r: 1, p: V(), h: 0, m: -1 }));
let iHo = 0;
const hoguera = (p, r, dur) => {
  const n = [0, 2, 4, 6][grano()];
  if (!n || BD[act_].air < 0.05) return;
  const q = hogueras[iHo++ % n];
  q.t = 0;
  q.dur = dur;
  q.r = r;
  q.p.copy(p);
  q.h = 0.5;
  q.m = act_;
};
const moverHogueras = d => {
  for (const q of hogueras) {
    if (q.m != act_ || (q.t += d) >= q.dur || (q.h -= d) > 0) continue;
    const k = q.t / q.dur;
    q.h = 0.42 + 0.3 * k;
    const r = q.r * (1 - 0.5 * k),
      s = soplo(F_HUMO, q.p, r * 0.7, r * (2.6 + Math.random()), 6.5 + Math.random() * 2);
    s.p.x += (Math.random() - 0.5) * r * 0.5;
    s.p.z += (Math.random() - 0.5) * r * 0.5;
    s.f0 = 4;
    s.sube = 3.5 + Math.sqrt(q.r) * 0.9;
    s.vi = 1;
    s.fre = 0.6;
    s.a = 0.62 * (1 - k * 0.6);
    s.nace = 0.12;
    s.muere = 0.25;
    s.g = Math.random() * 6.28;
    s.gv = (Math.random() - 0.5) * 0.25;
    s.c.setScalar(0.035 + 0.1 * k);
  }
};
// ---- Humo suelto: lo llaman todas las armas. r es el ancho de la nube al nacer ----
const colorH = new T.Color(),
  humo = (p, r, dur, color, v) => {
    colorH.set(color);
    const arde = colorH.r > 0.9 && colorH.b < colorH.r * 0.6,
      s = soplo(arde ? F_AIRE : F_HUMO, p, r * 0.62, r * 1.55, arde ? dur : dur * 1.5, v);
    s.g = Math.random() * 6.28;
    s.gv = (Math.random() - 0.5) * 0.8;
    s.vi = 0.6;
    s.fre = 0.9;
    if (arde) {
      s.cal = 0.85;
      s.f0 = 7;
      s.f1 = 34;
      s.c.setScalar(0.06);
    } else {
      s.a = 0.8;
      s.f0 = 5;
      s.muere = 0.2;
      s.c.copy(colorH).multiplyScalar(0.9);
    }
  };
const dirT = V(),
  ladoT = V(),
  // Corona de polvo que sale a ras de suelo
  corona = (p, r, n, color, u, dur) => {
    const a = tang(u, V(0.3, 0.8, 0.5)),
      b = ladoT.crossVectors(u, a);
    for (let i = 0; i < n; i++) {
      const g = ((i + Math.random() * 0.8) / n) * 6.283;
      dirT.copy(a).multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g));
      const s = soplo(F_HUMO, p, r * 0.5, r * (1.1 + Math.random() * 0.7), dur * (0.7 + Math.random() * 0.6));
      s.p.addScaledVector(dirT, r * 0.5).addScaledVector(u, r * 0.16);
      s.v
        .copy(dirT)
        .multiplyScalar(r * (1.6 + Math.random() * 1.4))
        .addScaledVector(u, r * 0.16);
      s.fre = 1.7;
      s.vi = 0.5;
      s.f0 = 3;
      s.a = 0.7;
      s.muere = 0.15;
      s.h = r * 0.16;
      s.g = Math.random() * 6.28;
      s.c.copy(color).multiplyScalar(0.75 + Math.random() * 0.3);
    }
  };
const colorP = new T.Color(),
  estallido = (p, r, base, humos_ = 6) => {
    const u = up(p),
      q = grano(),
      alto = p.length() - R - gh(u),
      piso = alto < r * 1.2,
      poco = humos_ < 3,
      aire = BD[act_].air,
      dur = Math.min(13, 1.1 + 0.6 * Math.sqrt(r)) * (aire < 0.05 ? 0.6 : 1), // lo que tarda en enfriarse
      v = base || null;
    // Bola de fuego que se enfría y acaba en humo
    const s = soplo(piso ? F_SUELO : F_AIRE, p, r * 2.1, r * 2.9, dur * 1.7, v);
    s.rit = 0.5;
    s.cal = 1;
    s.muere = 0.3;
    s.fre = v ? 0.35 : 1;
    s.sube = piso ? 0 : 2;
    s.c.setRGB(0.07, 0.062, 0.058);
    if (piso) {
      s.base = 1;
      s.h = 0;
      s.p.addScaledVector(u, -Math.max(0, alto) - r * 0.06);
    } else s.g = Math.random() * 6.28;
    // Otras más pequeñas a los lados, para que no haya dos explosiones iguales
    for (let i = 0; i < (r < 3 || poco || !q ? 0 : 2); i++) {
      const o = soplo(F_AIRE, p, r * 1.1, r * 2.1, dur * (0.95 + 0.5 * Math.random()), v);
      o.rit = 0.5;
      o.p.addScaledVector(azar3(), r * 1.5).addScaledVector(u, piso ? r * 0.7 : 0);
      o.t = -0.05 - Math.random() * 0.08 * Math.sqrt(r);
      o.cal = 0.95;
      o.muere = 0.35;
      o.g = Math.random() * 6.28;
      o.gv = (Math.random() - 0.5) * 0.3;
      o.fre = v ? 0.35 : 1;
      o.sube = 2 + r * 0.06;
      o.h = piso ? r : 1e9;
      o.c.copy(s.c);
    }
    luzDe(dirT.copy(p).addScaledVector(u, r * 0.7), r, dur * 0.42, 1, '#ffb066', v);
    esquirlas(p, calm ? 8 : 26, 5 + r * 1.2, 0.12 + r * 0.02, '#ffb35c', base);
    if (piso && q && r > 2) {
      colorP.set(gh(u) < 0 ? '#dfe9ee' : BD[act_].polvo);
      if (gh(u) >= 0) colorP.multiplyScalar(0.55);
      corona(s.p, r, poco ? 4 : q > 1 ? 11 : 7, colorP, u, 1.6 + Math.sqrt(r) * 0.55);
    }
    // Trozos ardiendo
    if (q > 1 && !calm && !poco && r > 3)
      for (let i = 0; i < 3 + q; i++) {
        const w = azar3()
          .normalize()
          .multiplyScalar(r * 2.4 + 9)
          .addScaledVector(u, piso ? r * 1.6 + 8 : 0);
        if (piso && w.dot(u) < 0) w.addScaledVector(u, -2 * w.dot(u));
        if (v) w.add(v);
        pavesa(p, w, 0.7 + Math.random() * 0.9 + Math.sqrt(r) * 0.12, 0.12 + r * 0.035);
      }
    const d = p.distanceTo(mode == 'pie' ? P.p : S.p);
    if (d < r * 14) shake = Math.max(shake, Math.min(1, (r * 2) / (d + 4)));
    ruidoExplosion(d, r, p);
  };
// ---- Huellas: el suelo quemado que queda después ----
// Mallas pequeñas pegadas al terreno. Las más viejas se reutilizan. En los cráteres enormes ya oscurece el propio terreno (relieve.js).
const HUELLAS = 24,
  LH = 9, // puntos por lado
  huellas = [...Array(HUELLAS)].map(() => ({ p: V(), r: 0, t: 0, m: -1 })),
  gHu = new T.BufferGeometry(),
  hP = new T.BufferAttribute(new Float32Array(HUELLAS * LH * LH * 3), 3),
  hQ = new T.BufferAttribute(new Float32Array(HUELLAS * LH * LH * 4), 4),
  puntoH = V(),
  huellaA = V();
let iHu = 0;
for (let i = 0; i < hQ.count; i++) {
  const k = i % (LH * LH);
  hQ.setXYZW(i, ((k % LH) / (LH - 1)) * 2 - 1, (Math.floor(k / LH) / (LH - 1)) * 2 - 1, Math.floor(i / (LH * LH)), 0);
}
gHu.setAttribute('position', hP);
gHu.setAttribute('iQ', hQ);
gHu.setIndex(
  [...Array(HUELLAS * (LH - 1) ** 2)].flatMap((_, i) => {
    const h = Math.floor(i / (LH - 1) ** 2),
      c = i % (LH - 1) ** 2,
      a = h * LH * LH + Math.floor(c / (LH - 1)) * LH + (c % (LH - 1));
    return [a, a + 1, a + LH, a + 1, a + LH + 1, a + LH];
  }),
);
const mallaH = new T.Mesh(
  gHu,
  new T.ShaderMaterial({
    uniforms: { ...uVol, ce: { value: huellas.map(() => new T.Vector4()) } }, // centro respecto a la cámara · edad, o -1 si no se ve
    vertexShader:
      ld +
      `attribute vec4 iQ;uniform vec4 ce[${HUELLAS}];varying vec4 q_;varying float d_;void main(){vec4 c=ce[int(iQ.z)];vec3 p=position+c.xyz;d_=length(p);q_=vec4(iQ.xy,iQ.z*.37,c.w);gl_Position=c.w<0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
#include <logdepthbuf_vertex>
}`,
    fragmentShader:
      lf +
      glBrasa +
      `precision highp sampler3D;uniform sampler3D ruido;varying vec4 q_;varying float d_;void main(){
float r=length(q_.xy);vec2 u=q_.xy/max(r,.01);vec4 n=texture(ruido,vec3(q_.xy*.55,q_.z)),m=texture(ruido,vec3(u*.5,q_.z+r*.12)),f=texture(ruido,vec3(q_.xy*2.1,q_.z+.5));
float a=smoothstep(1.,.18,r+(m.g-.55)*.42+(n.a-.5)*.6)*(.72+.3*f.g)*smoothstep(1.,.85,r)*exp(-d_*.00022);if(a<.01)discard;
gl_FragDepth=log2(vFragDepth*(1.-min(.004,.25/d_)))*logDepthBufFC*.5;
gl_FragColor=vec4(vec3(.0035,.003,.0026)*a+brasa(.42*exp(-q_.w*.2)*smoothstep(.72,1.05,f.g+.3*n.b)*smoothstep(.5,.1,r)),min(a*.93,.93));}`,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
mallaH.frustumCulled = false;
mallaH.renderOrder = -1;
scene.add(mallaH);
const huella = (p, r) => {
    const i = iHu++ % HUELLAS,
      h = huellas[i],
      u = up(p),
      a = tang(u, huellaA.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)),
      b = ladoT.crossVectors(u, a);
    h.p.copy(u).multiplyScalar(R + gr0(u));
    h.t = 0;
    h.m = act_;
    for (let k = 0, o = i * LH * LH; k < LH * LH; k++, o++) {
      puntoH
        .copy(h.p)
        .addScaledVector(a, hQ.getX(o) * r)
        .addScaledVector(b, hQ.getY(o) * r)
        .normalize();
      puntoH.multiplyScalar(R + Math.max(0, gr0(puntoH)) + 0.04).sub(h.p);
      hP.setXYZ(o, puntoH.x, puntoH.y, puntoH.z);
    }
    hP.needsUpdate = true;
  },
  dibujarHuellas = d => {
    let n = 0;
    huellas.forEach((h, i) => {
      const q = mallaH.material.uniforms.ce.value[i],
        // Aparece cuando el terreno ya ha tomado la forma del cráter
        ve = h.m == act_ && h.t > 0.6 && h.p.distanceToSquared(C) < 4e8;
      h.t += d;
      q.set(h.p.x - C.x, h.p.y - C.y, h.p.z - C.z, ve ? h.t : -1);
      n += ve;
    });
    mallaH.visible = n > 0;
  };
// r es el radio del cráter. La onda expansiva llega al doble y pierde fuerza con la distancia.
const danar = (p, r, dano, conCrater, deEnemigo) => {
  empujar(p, r * 4, 9 * Math.sqrt(r));
  for (const o of objetivos()) {
    const d = o.p.distanceTo(p) - o.r;
    if (d < r * 2) o.herir(dano * (1 - (Math.max(0, d) / (r * 2)) * 0.7));
  }
  const j = jugador(),
    d = j.p.distanceTo(p) - j.r,
    alto = p.length() - R - gr0(up(p));
  if (d < r * 1.5) herirJugador((deEnemigo ? 0.25 : 0.4) * (1 - Math.max(0, d) / (r * 1.5)));
  if (conCrater && alto < r * 0.9) crater(p, r);
  else if (alto < r) arrasar(p, r * 0.7);
  if (alto < r * 0.6 && r > 1.5 && r < 30 && gh(up(p)) > 0) huella(p, r * 2);
};
// Lo mismo con todo lo que se ve y se oye
const explotar = (p, r, dano, conCrater, deEnemigo, base, humos_) => {
  estallido(p, r, base, humos_);
  danar(p, r, dano, conCrater, deEnemigo);
  if (conCrater && gh(up(p)) > 0 && p.length() - R - gr0(up(p)) < r * 2) hoguera(p, r, 10 + Math.sqrt(r) * 2.5);
};
const quietoE = V();
modulo({
  simular: moverEstelas,
  dibujar(dt) {
    const d = play ? dt : 0;
    dibujarEstelas();
    dibujarHuellas(d);
    for (const o of ondas) {
      const k = (o.t += d) / o.dur;
      o.m.visible = k < 1;
      if (k >= 1) continue;
      o.p.addScaledVector(o.v, d);
      o.m.position.subVectors(o.p, C);
      o.m.scale.setScalar(Math.max(1, o.r * k));
      o.m.material.uniforms.k.value = k;
    }
    for (const q of pavesas) {
      if ((q.t += d) >= q.dur) continue;
      q.v.addScaledVector(q.p, (-BD[act_].g * d) / q.p.length()).multiplyScalar(1 - 0.35 * d);
      q.p.addScaledVector(q.v, d);
      seguir(q.e, q.p, d);
    }
    moverHogueras(d);
    moverTrozos(d, mode == 'nave' ? S.v : quietoE);
  },
  reiniciar() {
    for (const q of hogueras) q.t = q.dur;
  },
});
