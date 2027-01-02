// FUEGO: fuego y humo con volumen que usan las explosiones, los motores y los incendios.
//   soplo() nube de humo o fuego sacada de una simulación de fluidos (datos/fuego.js) · luzDe() luz que alumbra el entorno
//   cola() chorro de un motor · trazos() rayas de luz (chispas, trazadoras, meteoros) · pintarVolumenes() nubes calculadas rayo a rayo, a menor resolución
const grano = () => calidad().detalle;
// Color de lo que arde según su temperatura: 0 apagado, rojo oscuro, naranja, amarillo y 1 blanco
const glBrasa = `vec3 brasa(float e){e=max(e,0.);return 11.*pow(e,1.7)*vec3(1.,.125+.7*pow(e,1.35),.008+.5*pow(max(e-.25,0.),2.));}
`,
  // Luz del sol y del cielo en un punto, igual que en el terreno. k: posición en km respecto a la cámara
  glLuzAire = `void luzAire(vec3 k,out vec3 so,out vec3 am){vec3 u=normalize(k+Up*(R+H));float mu=dot(u,sun),al=max(H+dot(k,Up),0.);so=lightT(al,mu)*20.*smoothstep(-.05,.06,mu)*nubeS(k);
am=vec3(.35,.5,.8)*1.5*luzSombra(mu)*mix(.04,1.,min(ar*1.3,1.))*mix(vec3(1),solc,.5)+vec3(.03,.04,.065)+vec3(.02,.1,.06)*au;}
vec3 velo(vec3 k,int n,out vec3 ex){float t=length(k);vec3 d=k/max(t,1e-6);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up));vec2 q=shell(b,s,90.);ex=vec3(1);return t>.02&&q.y>0.&&ar*af>0.?tone(scat(d,b,max(q.x,0.),min(t,q.y),n,ex)):vec3(0);}
`;
// ---- Ruido en tres dimensiones, para deshacer bordes y dar relieve a las nubes ----
// Rojo, verde y azul: bultos redondos de grandes a pequeños · alfa: ruido suave. Se calcula por capas para no parar el juego.
const LADOR = 64,
  ruido3 = new T.Data3DTexture(new Uint8Array(LADOR ** 3 * 4).fill(128), LADOR, LADOR, LADOR);
Object.assign(ruido3, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping });
Object.assign(ruido3, { magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true });
ruido3.needsUpdate = true;
const haceRuido = (function* () {
  let s = 77123;
  const az = () => (s = (s * 16807) % 2147483647) / 2147483647,
    redes = [4, 8, 16].map(n => ({
      n,
      p: Float32Array.from({ length: n ** 3 * 3 }, az),
      v: Float32Array.from({ length: n ** 3 }, az),
    })),
    d = ruido3.image.data;
  const bulto = ({ n, p }, x, y, z) => {
    const i = Math.floor((x *= n)),
      j = Math.floor((y *= n)),
      k = Math.floor((z *= n));
    let m = 9;
    for (let c = -1; c < 2; c++)
      for (let b = -1; b < 2; b++)
        for (let a = -1; a < 2; a++) {
          const o = ((((k + c + n) % n) * n + ((j + b + n) % n)) * n + ((i + a + n) % n)) * 3,
            e = i + a + p[o] - x,
            f = j + b + p[o + 1] - y,
            g = k + c + p[o + 2] - z,
            l = e * e + f * f + g * g;
          if (l < m) m = l;
        }
    return Math.max(0, 1 - m * 1.15);
  };
  const suave = ({ n, v }, x, y, z) => {
    const i = Math.floor((x *= n)),
      j = Math.floor((y *= n)),
      k = Math.floor((z *= n)),
      h = q => q * q * (3 - 2 * q),
      a = h(x - i),
      b = h(y - j),
      c = h(z - k),
      q = (e, f, g) => v[(((k + g) % n) * n + ((j + f) % n)) * n + ((i + e) % n)],
      l = (f, g) => q(0, f, g) * (1 - a) + q(1, f, g) * a;
    return (l(0, 0) * (1 - b) + l(1, 0) * b) * (1 - c) + (l(0, 1) * (1 - b) + l(1, 1) * b) * c;
  };
  for (let z = 0, o = 0; z < LADOR; z++) {
    for (let y = 0; y < LADOR; y++)
      for (let x = 0; x < LADOR; x++) {
        const a = x / LADOR,
          b = y / LADOR,
          c = z / LADOR;
        for (const r of redes) d[o++] = 255 * bulto(r, a, b, c);
        d[o++] = 255 * (suave(redes[0], a, b, c) * 0.55 + suave(redes[1], a, b, c) * 0.3 + suave(redes[2], a, b, c) * 0.15);
      }
    yield;
  }
  ruido3.needsUpdate = true;
})();
let ruidoListo = false;
const prepararRuido = ms => {
  for (const t = performance.now(); !ruidoListo && performance.now() - t < ms;) ruidoListo = haceRuido.next().done;
};
// ---- Luz de las explosiones: alumbra el suelo, las naves, los árboles y el humo ----
const LUCES = U.fuP.value.length,
  luces = [...Array(LUCES)].map(() => ({ p: V(), v: V(), c: new T.Color(), i: 0, r: 1, t: 9, dur: 1, f: 0, pulso: null })),
  focos = [0, 1].map(() => new T.PointLight('#fff', 0, 0, 2));
scene.add(...focos);
// r: radio de la bola de fuego · fuerza: 1 alumbra como el sol a unos cuatro radios
const luzDe = (p, r, dur, fuerza = 1, color = '#ffb066', v) => {
  let l = luces[0];
  for (const o of luces) if (o.f < l.f) l = o;
  l.p.copy(p);
  v ? l.v.copy(v) : l.v.set(0, 0, 0);
  l.c.set(color);
  l.i = 55 * r * r * fuerza;
  l.r = r;
  l.t = 0;
  l.dur = dur;
  l.pulso = null; // curva propia, para las que no se apagan sin más
  return l;
};
const moverLuces = d => {
  for (const l of luces) {
    l.t += d;
    const k = l.t / l.dur;
    l.p.addScaledVector(l.v, d);
    l.f = k < 1 ? l.i * (l.pulso ? l.pulso(l.t) : (1 - k) ** 2) * (calm ? Math.min(1, l.t * 4) * 0.5 : 1) : 0;
  }
  luces.sort((a, b) => b.f - a.f);
  let n = 0;
  for (const l of luces) {
    if (l.f <= 0 || (n && !grano())) break;
    U.fuP.value[n].set(l.p.x - C.x, l.p.y - C.y, l.p.z - C.z, l.r * l.r);
    U.fuC.value[n++].set(l.c.r, l.c.g, l.c.b).multiplyScalar(l.f * 6);
  }
  U.fuN.value = n;
  // Los objetos normales de Three.js las reciben por dos focos
  const on = grano() > 0;
  focos.forEach((q, i) => {
    const l = luces[i];
    q.visible = on;
    q.intensity = l.f;
    q.color.copy(l.c);
    q.position.subVectors(l.p, C);
  });
};
// ---- Soplos: nubes de humo y fuego animadas ----
// Cada capa es una simulación de 48 fotogramas: explosión en el suelo, en el aire y humo que se deshace.
const F_SUELO = 0,
  F_AIRE = 1,
  F_HUMO = 2,
  COLS = 8,
  FILAS = 6,
  FOTOS = COLS * FILAS,
  LADOF = FUEGO.lado,
  capaF = () => {
    const t = new T.DataArrayTexture(new Uint8Array(LADOF * COLS * LADOF * FILAS * 4 * 3), LADOF * COLS, LADOF * FILAS, 3);
    Object.assign(t, { magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true });
    return t;
  },
  // Luz que llega desde la izquierda, la derecha, arriba y el frente · opacidad, fuego y movimiento hasta el fotograma siguiente
  texLuzF = capaF(),
  texFormaF = capaF();
FUEGO.capas.forEach((src, c) => {
  const i = new Image();
  i.onload = () => {
    const w = LADOF * COLS,
      h = LADOF * FILAS,
      l = document.createElement('canvas');
    l.width = w;
    l.height = h;
    const x = l.getContext('2d', { willReadFrequently: true });
    // La imagen lleva ocho planos grises, uno debajo de otro
    for (let k = 0; k < 8; k++) {
      x.drawImage(i, 0, k * h, w, h, 0, 0, w, h);
      const q = x.getImageData(0, 0, w, h).data,
        t = (k < 4 ? texLuzF : texFormaF).image.data;
      for (let a = 0, o = w * h * 4 * c + (k & 3); a < q.length; a += 4, o += 4) t[o] = q[a];
    }
    texLuzF.needsUpdate = texFormaF.needsUpdate = true;
  };
  i.src = src;
});
const MAXNUBES = 720,
  soplos = [...Array(MAXNUBES)].map(() => ({
    t: 9,
    dur: 1,
    capa: 0,
    f0: 0, // fotogramas que recorre, de f0 a f1, y con qué ritmo
    f1: 47,
    rit: 0.66,
    p: V(),
    v: V(),
    r0: 1, // medio lado, al nacer y al morir
    r1: 1,
    g: 0, // giro y cuánto gira por segundo
    gv: 0,
    esp: 1, // -1 en espejo
    a: 1, // opacidad
    nace: 0.05,
    muere: 0.5,
    cal: 0, // fuego
    c: new T.Color(),
    sube: 0, // velocidad con la que sube, viento que lo lleva y freno
    vi: 0,
    fre: 1,
    base: 0, // 1 si se apoya en el suelo
    h: 0,
    d: 0,
    en: false,
  })),
  orden = [],
  vientoF = V();
let iS = 0;
const soplo = (capa, p, r0, r1, dur, v) => {
  let s = soplos[iS++ % MAXNUBES];
  for (let i = 0; i < 60 && s.t < s.dur; i++) s = soplos[iS++ % MAXNUBES];
  s.t = 0;
  s.dur = dur;
  s.capa = capa;
  s.f0 = 0;
  s.f1 = FOTOS - 1;
  s.rit = 0.66;
  s.p.copy(p);
  v ? s.v.copy(v) : s.v.set(0, 0, 0);
  s.r0 = r0;
  s.r1 = r1;
  s.g = 0;
  s.gv = 0;
  s.esp = Math.random() < 0.5 ? -1 : 1;
  s.a = 1;
  s.nace = 0.04;
  s.muere = 0.55;
  s.cal = 0;
  s.c.setRGB(0.1, 0.09, 0.085);
  s.sube = s.vi = s.base = 0;
  s.fre = 1;
  s.h = 1e9;
  if (!s.en) {
    s.en = true;
    orden.push(s);
  }
  return s;
};
const gSoplos = new T.InstancedBufferGeometry();
gSoplos.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
gSoplos.setIndex([0, 1, 2, 0, 2, 3]);
const atr = (g, n, l, k) => {
    const a = new T.InstancedBufferAttribute(new Float32Array(l * k), k);
    a.setUsage(T.DynamicDrawUsage);
    g.setAttribute(n, a);
    return a;
  },
  subirAtr = (l, n) => {
    for (const a of l) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  },
  [sP_, sA_, sC_, sE_] = ['iP', 'iA', 'iC', 'iE'].map(k => atr(gSoplos, k, MAXNUBES, 4)),
  uVol = { ruido: { value: ruido3 }, fino: { value: 1 } }; // fino: 0 en calidad baja, que se ahorra lecturas y pasos
const mallaSoplos = new T.Mesh(
  gSoplos,
  new T.ShaderMaterial({
    uniforms: { ...U, ...uVol, tl: { value: texLuzF }, tf: { value: texFormaF } },
    vertexShader:
      ld +
      atm +
      glLuzAire +
      glLuces +
      `attribute vec4 iP,iA,iC,iE;varying vec2 u_;flat varying vec4 vA;varying vec4 vC;flat varying vec3 lu;varying vec3 vS,vM,ex,ins;varying float vh;
void main(){vec3 c=iP.xyz,d=normalize(c),x=cross(d,Up);float s=iP.w,lx=length(x);x=lx>.02?x/lx:normalize(cross(d,cz+Up*.3));vec3 y=cross(x,d);if(iE.z>.5)c+=y*s;
vec2 q=position.xy;u_=vec2(q.x*iA.w,q.y)*.5+.5;float cg=cos(iA.z),sg=sin(iA.z);vec3 X=x*cg+y*sg,Y=y*cg-x*sg,p=c+(X*q.x+Y*q.y)*s;vh=iE.y+dot(p-iP.xyz,Up);
lu=vec3(dot(sun,X)*iA.w,dot(sun,Y),-dot(sun,d));vA=vec4(iA.xy,iE.x,s);vC=iC;vC.a*=clamp((length(c)-s*.3)/(s*.55),0.,1.);
luzAire(c*.001,vS,vM);vM+=luzF(c,-d)*1.2;ins=velo(p*.001,4,ex);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#include <logdepthbuf_vertex>
}`.replace('void main', 'uniform vec3 cz;void main'),
    fragmentShader:
      lf +
      atm +
      glBrasa +
      `precision highp sampler3D;precision highp sampler2DArray;uniform sampler2DArray tl,tf;uniform sampler3D ruido;uniform float fino;varying vec2 u_;flat varying vec4 vA;varying vec4 vC;flat varying vec3 lu;varying vec3 vS,vM,ex,ins;varying float vh;
vec3 ce(vec2 u,float i){return vec3((vec2(mod(i,8.),floor(i/8.))+clamp(u,.008,.992))/vec2(8.,6.),vA.y);}
void main(){if(vC.a<.004)discard;
#include <logdepthbuf_fragment>
float i=floor(vA.x),j=min(i+1.,47.),k=vA.x-i;vec2 gx=dFdx(u_)/vec2(8.,6.),gy=dFdy(u_)/vec2(8.,6.);
vec4 r=texture(ruido,vec3(u_*2.6,vA.x*.021+vA.w*.37));vec2 u=u_+(r.ga-.5)*.016,mv=(textureGrad(tf,ce(u,i),gx,gy).zw-.502)*.2;
vec2 a=u-mv*k,b=u+mv*(1.-k);vec4 l=textureGrad(tl,ce(a,i),gx,gy),f=textureGrad(tf,ce(a,i),gx,gy);if(fino>.5){l=mix(l,textureGrad(tl,ce(b,j),gx,gy),k);f=mix(f,textureGrad(tf,ce(b,j),gx,gy),k);}
float al=f.x*smoothstep(-.1,.45,f.x-.34*(r.g*.6+r.b*.4)*(1.-f.x))*vC.a*clamp(vh/(vA.w*.16)+.12,0.,1.);if(al<.003&&f.y<.01)discard;
vec3 w=lu*lu;float so=(lu.x>0.?l.y:l.x)*w.x+l.z*(lu.y>0.?1.:.35)*w.y+(lu.z>0.?l.w:.1+.9*pow(1.-f.x,1.5))*w.z;
so=so*so*1.25;vec3 c=vC.rgb*(vS*so+vM*(.35+.55*l.z+.25*l.w))*.318*.42*mix(.72,1.12,r.g);
float e=f.y*vA.z*mix(.86,1.1,r.b);gl_FragColor=vec4((c*al+brasa(e)*min(1.,vC.a*1.2))*ex+ins*al,al);}`,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
mallaSoplos.frustumCulled = false;
scene.add(mallaSoplos);
const moverSoplos = d => {
  const u = up(C),
    aire = Math.min(1, BD[act_].air * 2);
  vientoF.copy(tang(u, V(0.7, 0.1, -0.7))).multiplyScalar(aire * (5 + 18 * WX.g));
  // Solo quedan en la lista los vivos; de lejos a cerca para que se tapen bien
  let n = 0;
  for (const s of orden) {
    s.t += d;
    if (s.t >= s.dur) {
      s.en = false;
      continue;
    }
    orden[n++] = s;
    if (s.t < 0) continue;
    const f = 1 - Math.exp(-s.fre * d);
    s.v.x += (vientoF.x * s.vi + u.x * s.sube * aire - s.v.x) * f;
    s.v.y += (vientoF.y * s.vi + u.y * s.sube * aire - s.v.y) * f;
    s.v.z += (vientoF.z * s.vi + u.z * s.sube * aire - s.v.z) * f;
    s.p.addScaledVector(s.v, d);
    s.g += s.gv * d;
    s.d = s.p.distanceToSquared(C);
  }
  orden.length = n;
  for (let i = 1; i < n; i++) {
    const s = orden[i];
    let j = i - 1;
    for (; j >= 0 && orden[j].d < s.d; j--) orden[j + 1] = orden[j];
    orden[j + 1] = s;
  }
  const P_ = sP_.array,
    A = sA_.array,
    K = sC_.array,
    E = sE_.array;
  let m = 0;
  for (const s of orden) {
    if (s.t < 0) continue;
    const k = s.t / s.dur,
      o = m++ * 4;
    P_[o] = s.p.x - C.x;
    P_[o + 1] = s.p.y - C.y;
    P_[o + 2] = s.p.z - C.z;
    P_[o + 3] = s.r0 + (s.r1 - s.r0) * (1 - (1 - k) ** 2);
    A[o] = Math.min(FOTOS - 1.001, s.f0 + (s.f1 - s.f0) * k ** s.rit);
    A[o + 1] = s.capa;
    A[o + 2] = s.g;
    A[o + 3] = s.esp;
    K[o] = s.c.r;
    K[o + 1] = s.c.g;
    K[o + 2] = s.c.b;
    K[o + 3] = s.a * Math.min(1, k / s.nace) * (1 - ss(s.muere, 1, k));
    E[o] = s.cal;
    E[o + 1] = s.h;
    E[o + 2] = s.base;
  }
  gSoplos.instanceCount = m;
  mallaSoplos.visible = m > 0;
  if (m) subirAtr([sP_, sA_, sC_, sE_], m);
};
// ---- Trazos: rayas de luz con la cabeza redonda ----
// Cada familia es una sola malla. pon() añade un trazo en este fotograma: cabeza, estela hacia atrás (vector), grosor y color.
// tipo: sin nada, la estela se va apagando · 'METEORO', cabeza blanca y cola de gas · 'PAREJO', igual de punta a punta
const trazos = (max, tipo) => {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', gSoplos.attributes.position);
  g.setIndex(gSoplos.index);
  const a = atr(g, 'iP', max, 4),
    b = atr(g, 'iD', max, 3),
    c = atr(g, 'iC', max, 3),
    m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        defines: tipo ? { [tipo]: 1 } : {},
        vertexShader:
          ld +
          `attribute vec4 iP;attribute vec3 iD,iC;varying vec2 q_;flat varying vec4 vC;
void main(){vec3 p=iP.xyz;float t=length(p),w=max(iP.w,t*.0011);vec3 d=p/t,e=iD-d*dot(iD,d);float l=length(e);e=l>1e-4?e/l:normalize(cross(d,vec3(.3,.8,.5)));
vec3 s=cross(d,e);float x=position.x>0.?l+w*2.2:-w*2.2;q_=vec2(x/w,position.y*2.2);vC=vec4(iC*min(1.,iP.w/w*1.6),l/w);p+=(x>0.?iD+e*w*2.2:-e*w*2.2)+s*position.y*w*2.2;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#include <logdepthbuf_vertex>
}`,
        fragmentShader:
          lf +
          `varying vec2 q_;flat varying vec4 vC;void main(){
#include <logdepthbuf_fragment>
float L=max(vC.w,1e-3),u=clamp(q_.x/L,0.,1.)*smoothstep(.3,3.,L),x=q_.x<0.?q_.x:max(q_.x-L,0.);
#ifdef METEORO
float w=mix(.9,.5,smoothstep(0.,.3,u)),y=q_.y/w,h=exp(-dot(q_,q_)*1.3),c=exp(-y*y*1.1-x*x)*pow(1.-u,1.3);
vec3 k=vC.rgb*mix(vec3(1.),vec3(1.,.55,.35),u)*(c*mix(2.6,.8,smoothstep(0.,.45,u)))+vec3(1.,.74,.48)*min(1.,dot(vC.rgb,vec3(.4)))*(h*4.5+c*2.6*exp(-u*9.))+vec3(.12,.9,.5)*exp(-q_.y*q_.y*.8)*(1.-abs(q_.y)*.45)*exp(-u*5.)*.22*step(0.,q_.x);
// El gas ardiente tapa un poco lo que hay detrás: si solo sumara luz, sobre el cielo azul se vería rosa
float al=min(.8,dot(vC.rgb,vec3(.5))*c);
#else
#ifdef PAREJO
u=0.;
#endif
float c=exp(-(q_.y*q_.y+x*x)*1.4)*(1.-.85*u);vec3 k=vC.rgb*c+dot(vC.rgb,vec3(.33))*c*c*.9;float al=min(.6,dot(vC.rgb,vec3(.3))*c);
#endif
gl_FragColor=vec4(k,al);}`,
        premultipliedAlpha: true,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
  m.frustumCulled = false;
  m.renderOrder = 6.6;
  scene.add(m);
  let n = 0;
  return {
    m,
    pon(x, y, z, dx, dy, dz, w, r, v, z_) {
      if (n >= max) return;
      let o = n * 4;
      const P_ = a.array,
        D = b.array,
        K = c.array;
      P_[o] = x;
      P_[o + 1] = y;
      P_[o + 2] = z;
      P_[o + 3] = w;
      o = n++ * 3;
      D[o] = dx;
      D[o + 1] = dy;
      D[o + 2] = dz;
      K[o] = r;
      K[o + 1] = v;
      K[o + 2] = z_;
    },
    fin() {
      g.instanceCount = n;
      m.visible = n > 0;
      if (n) subirAtr([a, b, c], n);
      n = 0;
    },
  };
};
// ---- Chorro de un motor: gas luminoso con diamantes de choque, visto desde cualquier lado ----
// Sale hacia +Z desde el origen. r radio de la tobera · l largo · c color · k brillo
const matCola = (r, l, c, k) =>
  new T.ShaderMaterial({
    uniforms: { ...uVol, tm: U.tm, co: { value: new T.Color(c).multiplyScalar(k) }, rl: { value: new T.Vector2(r, l) } },
    vertexShader:
      ld +
      `varying vec3 q_;flat varying vec3 ca;flat varying float se;void main(){mat4 m=modelMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;
#endif
q_=position;ca=(inverse(m)*vec4(0.,0.,0.,1.)).xyz;se=fract(dot(m[3].xyz,vec3(.013,.017,.011))*.01);gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,
    fragmentShader:
      lf +
      `precision highp sampler3D;uniform sampler3D ruido;uniform vec3 co;uniform vec2 rl;uniform float tm,fino;varying vec3 q_;flat varying vec3 ca;flat varying float se;
void main(){
#include <logdepthbuf_fragment>
float r=rl.x,l=rl.y,g=r*2.;vec3 d=normalize(q_-ca);float a=max(dot(d.xy,d.xy),1e-6),b=dot(ca.xy,d.xy),c=dot(ca.xy,ca.xy)-g*g,h=b*b-a*c;if(h<0.)discard;h=sqrt(h);
float z0=-ca.z/d.z,z1=(l-ca.z)/d.z,t0=max(max((-b-h)/a,min(z0,z1)),0.),t1=min((-b+h)/a,max(z0,z1));if(t1<=t0)discard;
// Muestras en el centro de cada paso: el gas es suave y así no aparece una trama de puntos
float n=6.+8.*fino,dt=(t1-t0)/n;vec3 o=vec3(0),bl=vec3(dot(co,vec3(.4)));
for(float i=0.;i<n;i++){vec3 p=ca+d*(t0+(i+.5)*dt);float z=p.z/l,s=length(p.xy)/r,f=p.z/r;
vec4 q=texture(ruido,vec3(p.xy/r*.11+se,f*.05-tm*1.7));float w=(.72+.55*sqrt(max(z,0.)))*(1.+(q.g+q.a-1.05)*.9*smoothstep(0.,.5,z)),v=s/w,y=1.-clamp(z,0.,1.);
float nu=exp(-v*v*4.5)*y*y*y,en=exp(-v*v*2.3)*smoothstep(2.,1.2,s)*y*y*(.55+.9*q.b);
o+=co*en*.5+mix(co,bl,.75)*nu*1.1+vec3(1.,.38,.2)*en*.16*z*dot(co,vec3(.33));}
// Diamantes de choque: son finos, así que se suman con una fórmula (una campana por el eje), sin pasos. Vistos a lo largo se funden
{float si=r*.25/sqrt(a),tc=clamp(-b/a,t0,t1),f=(ca.z+d.z*tc)/r,x=6.2832*(f/1.9-.32),q=3.307*si*d.z/r;q=exp(-.5*min(q*q,40.));
float di=.1855+.3339*q*cos(x)+.2428*pow(q,4.)*cos(2.*x)+.1416*pow(q,9.)*cos(3.*x),m=max(dot(ca.xy,ca.xy)-b*b/a,0.);
di*=exp(-f*.3-8.*m/(r*r))*si*1.2533*(tanh((t1+b/a)/si*.85)-tanh((t0+b/a)/si*.85))*smoothstep(l,l*.5,f*r);o+=(bl*vec3(1.5,1.15,1.1)+co*.3)*max(di,0.)*1.6/dt;}
o*=dt/r*.55;if(d.z<0.){vec2 e=(ca+d*z0).xy/r;float s=dot(e,e);if(s<1.&&z0>0.)o+=(vec3(1.9,.55,.16)*smoothstep(.15,.95,s)*.6+bl*exp(-s*5.)*.9)*(1.-smoothstep(.85,1.,s));}
gl_FragColor=vec4(o,min(.6,dot(o,vec3(.16))));}`,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
  });
// La forma y el material se guardan para no crearlos en cada disparo
const hechas = {},
  cola = (r, l, c, k) => {
    const q = (hechas[[r, l, c, k]] ||= [
        cy(r * 2, r * 2, l, 16)
          .rotateX(Math.PI / 2)
          .translate(0, 0, l / 2),
        matCola(r, l, c, k),
      ]),
      m = new T.Mesh(...q);
    m.renderOrder = 6.6;
    return m;
  };
// Los motores de la nave del jugador. dibujo.js los estira según la potencia
for (const g of fl) {
  g.clear();
  g.add(cola(0.5, 6, '#4468ff', 2.4));
}
// El fogonazo del lanzador que se lleva en la mano
for (const o of [lanzador, lanzador1]) {
  const f = o.userData.fuego,
    c = cola(0.03, 0.42, '#ff8a4a', 4);
  f.geometry = c.geometry;
  f.material = c.material;
  f.renderOrder = c.renderOrder;
  f.position.set(0, 0.02, -0.55);
  f.rotation.y = Math.PI;
}
// ---- Reentrada: el aire que la nave comprime delante se vuelve plasma y la envuelve ----
heat.geometry = new T.SphereGeometry(1, 48, 40).rotateX(-Math.PI / 2);
{
  // Gota: roma por delante y con una cola larga que se cierra
  const a = heat.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const z = a.getZ(i),
      cola_ = z > 0 ? 1 - 0.55 * z * z : 1;
    a.setXYZ(i, a.getX(i) * 6.4 * cola_, a.getY(i) * 2.9 * cola_, z > 0 ? z * 30 : z * 9);
  }
  heat.geometry.computeVertexNormals();
}
heat.material = new T.ShaderMaterial({
  uniforms: { k: { value: 0 }, tm: U.tm, ruido: { value: ruido3 } },
  vertexShader:
    ld +
    `varying vec3 n_,w_,p_;void main(){p_=position;n_=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);w_=m.xyz;gl_Position=projectionMatrix*m;
#include <logdepthbuf_vertex>
}`,
  fragmentShader:
    lf +
    `precision highp sampler3D;uniform sampler3D ruido;uniform float k,tm;varying vec3 n_,w_,p_;void main(){
#include <logdepthbuf_fragment>
float f=1.-abs(dot(normalize(n_),normalize(w_))),z=p_.z;vec3 q=vec3(p_.xy*.11,z*.009-tm*2.1);float a=texture(ruido,q).g,b=texture(ruido,q*vec3(2.1,2.1,1.6)+.3).b;
float de=smoothstep(2.,-9.,z),ra=pow(smoothstep(.35,1.,a*.75+b*.45),1.5),co=exp(-max(z,0.)*.17)*smoothstep(24.,8.,z)*smoothstep(4.,15.,length(w_)),g=f*f*smoothstep(0.,.45,1.-f)*(.12+2.6*ra)+ra*.12+de*de*.3;
vec3 c=mix(vec3(1.,.22,.07),vec3(1.,.5,.38),de)*1.7+vec3(.55,.1,.5)*co*(1.-de)*.7+vec3(1.,.9,.85)*pow(f,4.)*de*3.;
gl_FragColor=vec4(c*g*mix(1.,.15+ra,smoothstep(-4.,6.,z))*co*k*k*1.5,0.);}`,
  premultipliedAlpha: true,
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
});
heat.renderOrder = 6.7;
heat.onBeforeRender = () => (heat.material.uniforms.k.value = heatV);
// ---- Nubes con volumen a menor resolución ----
// Se calculan en un lienzo pequeño antes de dibujar la escena y después se pegan en ella a la distancia que les toca.
const esVol = new T.Scene(),
  lienzoV = new T.WebGLMultipleRenderTargets(4, 4, 2, {
    type: T.HalfFloatType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: false,
  }),
  tamV = new T.Vector2(),
  colorV = new T.Color(),
  pegar = new T.Mesh(
    fsq,
    new T.ShaderMaterial({
      // n0 y n1: las nubes del cielo (mundo/nubes.js) · hn: si las hay
      uniforms: {
        ...U,
        a: { value: lienzoV.texture[0] },
        b: { value: lienzoV.texture[1] },
        n0: uNubes.n0,
        n1: uNubes.n1,
        hn: { value: 0 },
      },
      vertexShader:
        ld +
        `varying vec2 v_;void main(){v_=position.xy;gl_Position=vec4(position.xy,0.,1.);
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        atm +
        `uniform sampler2D a,b,n0,n1;uniform float hn;uniform vec3 cz;uniform mat4 ip;varying vec2 v_;vec4 s(sampler2D t){vec2 u=v_*.5+.5,x=.5/vec2(textureSize(t,0));return .25*(texture(t,u+x)+texture(t,u-x)+texture(t,u+vec2(x.x,-x.y))+texture(t,u+vec2(-x.x,x.y)));}
void main(){vec4 c=s(a);vec2 d=s(b).xy;if(d.y<.002&&c.r+c.g<.001)discard;vec4 w=ip*vec4(v_,1.,1.);vec3 r=normalize(w.xyz);float l=d.x/max(d.y,1e-4);
// Las nubes que quedan delante la velan poco a poco, sin cortes. Su distancia se guarda como en mundo/nubes.js
if(hn>.5){vec2 u=v_*.5+.5,g=texture(n1,u).rg;float m=dot(r,Up),z=g.r/max(g.g,1e-3);if(H>=20.){float q=shell((R+H)*m,(R+H)*length(r-Up*m),9.5).x;if(q>0.&&q<1e8)z+=q;}
float k=l*.001-z,e=.35+.06*z;c*=mix(1.,texture(n0,u).a,smoothstep(-e,e,k));}
gl_FragDepth=log2(1.+max(l*.97,.05)*dot(r,cz))*logDepthBufFC*.5;gl_FragColor=c;}`,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
    }),
  );
pegar.frustumCulled = pegar.visible = false;
scene.add(pegar);
const pintarVolumenes = () => {
  const hay = esVol.children.some(m => m.visible);
  pegar.visible = hay;
  if (!hay) return;
  prepararRuido(1e9);
  ren.getDrawingBufferSize(tamV);
  const k = [4.2, 2.6, 2, 1.5][grano()],
    w = Math.ceil(tamV.x / k),
    h = Math.ceil(tamV.y / k);
  if (lienzoV.width != w || lienzoV.height != h) lienzoV.setSize(w, h);
  const a = ren.getClearAlpha(),
    de = ren.getRenderTarget();
  ren.getClearColor(colorV);
  ren.setClearColor(0, 0);
  ren.setRenderTarget(lienzoV);
  ren.render(esVol, cam);
  ren.setRenderTarget(de);
  ren.setClearColor(colorV, a);
};
let mundoS = -1;
modulo({
  dibujar(dt) {
    prepararRuido(5);
    const d = play ? dt : 0;
    uVol.fino.value = grano() ? 1 : 0;
    // Al cambiar de mundo no queda nada del anterior
    if (mundoS != act_) {
      mundoS = act_;
      for (const s of orden) s.t = s.dur;
      for (const l of luces) l.t = l.dur;
    }
    moverLuces(d);
    moverSoplos(d);
    // El hongo va entre las nubes y su tapa, que lo cortaría en seco; con tormenta, delante de los nubarrones
    const o = C.length() - R < 9000 ? 6.2 : 3.5;
    pegar.material.uniforms.hn.value = tapaNubes.visible ? 1 : 0;
    pegar.renderOrder = nubarron.visible ? o : -4.5;
    mallaSoplos.renderOrder = o + 0.2;
  },
});
