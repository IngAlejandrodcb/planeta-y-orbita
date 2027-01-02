// LLUVIA: tormentas de los mundos con mar y aire: nubarrones, lluvia o nieve, salpicaduras, gotas en el cristal, rayos y truenos.
// Son pasajeras (1 o 2 minutos) y ocupan una zona redonda: se puede salir de ellas volando, o subir por encima de las nubes.
//   lluviaF(): fuerza de la lluvia donde está la cámara, de 0 a 1 · también en los shaders: U.llu (lluvia) y U.tor (cielo cubierto)
//   forzarLluvia(fuerza, rayo): para pruebas. rayo: 1 con truenos, 2 congela un rayo delante de la cámara
const TORM = {
  espera: [280, 600], // segundos de buen tiempo entre una y otra
  dura: [60, 120],
  llega: 24, // segundos que tarda en formarse
  base: 2600, // altura de los nubarrones, en metros
  radio: 70000, // de la zona con tormenta
  on: false,
  t: 300,
  f: 0, // cuánto se ha formado, 0 a 1
  m: 0.6, // fuerza de esta tormenta: más de 0.7 trae rayos
  c: V(), // dirección del centro, desde el centro del mundo
  b: 0, // mundo en el que está
  llueve: 0,
  gris: 0,
  tapa: 0, // cuánto cubren el cielo los nubarrones: ahí debajo no se ven las nubes normales (mundo/nubes.js)
  destello: 0,
  rayoT: 4,
  truenos: [], // [segundos que faltan, distancia en metros]
};
const lluviaF = () => TORM.llueve,
  tormEntre = ([a, b]) => a + Math.random() * (b - a),
  tormHay = b => !!BD[b].sea && BD[b].air > 0.2;
const forzarLluvia = (f, rayo) => {
  Object.assign(TORM, { on: f > 0, t: f > 0 ? 90 : tormEntre(TORM.espera), f: f > 0 ? 1 : 0, m: f, b: act_ });
  TORM.c.copy(C).normalize();
  MAR.media = 7 + 6 * f;
  mojB = act_;
  U.moj.value.x = tormNieve(act_) ? 0 : Math.min(1, f * 1.8);
  if (marP) marP.espIni = true;
  if (rayo == 1) TORM.rayoT = 0.3;
  if (rayo == 2) caerRayo(0.05, 2300).fijo = true;
};
const tiempoTorm = dt => {
  for (const q of TORM.truenos) q[0] -= dt;
  while (TORM.truenos[0]?.[0] <= 0) tormTrueno(TORM.truenos.shift()[1]);
  const h = C.length() - R,
    aqui = tormHay(act_) && h < 2e4;
  if (TORM.f > 0 && TORM.b != act_) Object.assign(TORM, { on: false, f: 0 });
  // Solo pasa el tiempo para la próxima si se está en un mundo donde llueve
  if (aqui || TORM.on) TORM.t -= dt;
  if (TORM.t <= 0) {
    TORM.on = !TORM.on && aqui;
    TORM.t = tormEntre(TORM.on ? TORM.dura : TORM.espera);
    if (TORM.on) {
      TORM.m = Math.random() < 0.5 ? 0.35 + Math.random() * 0.3 : 0.8 + Math.random() * 0.2;
      TORM.c.copy(C).normalize();
      TORM.b = act_;
      TORM.rayoT = TORM.llega * 0.8 + Math.random() * 6;
    }
  }
  TORM.f = Math.max(0, Math.min(1, TORM.f + (TORM.on ? dt : -dt) / TORM.llega));
  const u = C.clone().normalize(),
    lejos = (u.distanceTo(TORM.c) * R) / TORM.radio,
    k = TORM.f * (1 - ss(0.55, 1, lejos)) * (TORM.b == act_ ? 1 : 0);
  TORM.gris = TORM.m * ss(0.05, 0.75, k) * (1 - ss(TORM.base - 200, TORM.base + 500, h));
  TORM.tapa = ss(0.2, 0.65, k) * (1 - ss(TORM.base - 300, TORM.base + 100, h));
  TORM.llueve = TORM.m * ss(0.35, 1, k) * (1 - ss(TORM.base - 500, TORM.base + 100, h));
  // Viento suave, a rachas
  if (TORM.gris > 0.01) {
    const t = performance.now() / 1000;
    WX.g = Math.max(WX.g, TORM.gris * 0.13 * (0.7 + 0.3 * Math.sin(t * 0.7) * Math.sin(t * 0.31)));
  }
  // Hay días de calma y días de brisa
  MAR.viento = 6.6 + 2.4 * Math.sin(performance.now() / 190000 + act_ * 2) + 6 * TORM.gris;
  if (TORM.on && TORM.m > 0.7 && TORM.f > 0.6 && TORM.gris > 0.2 && !tormNieve(act_) && (TORM.rayoT -= dt) < 0) {
    TORM.rayoT = 3 + Math.random() * 9;
    caerRayo();
  }
};
const tormNieve = b => BD[b].suelo == 'nieve';

// ---- Rayos ----
// Cada tramo del rayo es una tira que mira siempre a la cámara
const TRAMOS_RAYO = 900,
  rayoA = new Float32Array(TRAMOS_RAYO * 12),
  rayoB = new Float32Array(TRAMOS_RAYO * 12),
  rayoD = new Float32Array(TRAMOS_RAYO * 12),
  rayoI = new Uint16Array(TRAMOS_RAYO * 6),
  rayoG = new T.BufferGeometry(),
  RAYO = { t: 9, n: 0, p: V(), d: 0, fijo: false, golpes: [] };
for (let i = 0; i < TRAMOS_RAYO; i++) {
  rayoI.set(
    [0, 1, 2, 2, 1, 3].map(v => v + i * 4),
    i * 6,
  );
  for (let j = 0; j < 4; j++) rayoD[(i * 4 + j) * 3] = j % 2 ? 1 : -1;
}
rayoG.setIndex(new T.BufferAttribute(rayoI, 1));
rayoG.setAttribute('position', new T.BufferAttribute(rayoA, 3));
rayoG.setAttribute('otro', new T.BufferAttribute(rayoB, 3));
rayoG.setAttribute('dat', new T.BufferAttribute(rayoD, 3)); // lado, grosor y momento en que aparece (0 a 1)
const rayoM = new T.Mesh(
  rayoG,
  new T.ShaderMaterial({
    uniforms: { br: { value: 0 }, cre: { value: 1 }, px: U.mP },
    vertexShader:
      ld +
      `attribute vec3 otro,dat;uniform vec4 px;varying vec2 v_;varying float m_;void main(){vec4 a=modelViewMatrix*vec4(position,1.),b=modelViewMatrix*vec4(otro,1.);vec3 e=normalize(b.xyz-a.xyz),l=normalize(cross(e,a.xyz));float g=max(dat.y*1.6,length(a.xyz)*px.x*1.7*min(dat.y+.25,1.));
a.xyz+=l*g*dat.x;v_=vec2(dat.x,min(dat.y,1.));m_=dat.z;gl_Position=projectionMatrix*a;
#include <logdepthbuf_vertex>
}`,
    fragmentShader:
      lf +
      `uniform float br,cre;varying vec2 v_;varying float m_;void main(){
#include <logdepthbuf_fragment>
if(m_>cre)discard;float a=1.-abs(v_.x);gl_FragColor=vec4((vec3(.62,.7,1.)*a*a+vec3(1.)*smoothstep(.45,.9,a)*2.)*br*v_.y*v_.y,1.);}`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  }),
);
rayoM.frustumCulled = rayoM.visible = false;
rayoM.renderOrder = 6;
scene.add(rayoM);
// az: cuánto se aparta del centro de la pantalla · dist: metros. Sin ellos, al azar
const caerRayo = (az, dist) => {
  const u = C.clone().normalize(),
    d = dist || 1100 + Math.random() ** 1.5 * 8000,
    f = tang(u, V(0, 0, -1).applyQuaternion(cam.quaternion)),
    g = az ?? (Math.random() - 0.5) * (Math.random() < 0.6 ? 1.3 : 6.28);
  f.applyAxisAngle(u, g);
  const q = C.clone().addScaledVector(f, d).normalize(),
    a1 = tang(q, V(0.3, 0.8, 0.5)),
    a2 = V().crossVectors(q, a1),
    suelo = gr0(q),
    alto = Math.max(600, TORM.base - suelo);
  RAYO.t = 0;
  RAYO.fijo = false;
  RAYO.d = d;
  RAYO.n = 0;
  // Uno de cada tres se queda dentro de la nube: solo se ve su luz
  RAYO.dentro = !dist && Math.random() < 0.35;
  RAYO.golpes = [0.05, ...(Math.random() < 0.6 ? [0.3 + Math.random() * 0.1] : [])];
  RAYO.p.copy(q).multiplyScalar(R + suelo);
  const punto = (x, y, z) => V().addScaledVector(a1, x).addScaledVector(a2, y).addScaledVector(q, z);
  // Parte un tramo en dos, una y otra vez, apartando el punto medio
  const quiebra = (a, b, n, ancho, t0, t1) => {
    if (!n) {
      if (RAYO.n >= TRAMOS_RAYO) return;
      const i = RAYO.n++,
        o = i * 12;
      for (let j = 0; j < 4; j++) {
        const [x, y] = j < 2 ? [a, b] : [b, a];
        x.toArray(rayoA, o + j * 3);
        y.toArray(rayoB, o + j * 3);
        // En el otro extremo la tira se recorre al revés: se cambia el lado
        rayoD[o + j * 3] = (j % 2 ? 1 : -1) * (j < 2 ? 1 : -1);
        rayoD[o + j * 3 + 1] = ancho;
        rayoD[o + j * 3 + 2] = j < 2 ? t0 : t1;
      }
      return;
    }
    const l = a.distanceTo(b) * 0.17,
      r = () => (Math.random() + Math.random() - 1) * l,
      m = a
        .clone()
        .add(b)
        .multiplyScalar(0.5)
        .add(punto(r(), r(), r() * 0.4)),
      tm_ = (t0 + t1) / 2;
    quiebra(a, m, n - 1, ancho, t0, tm_);
    quiebra(m, b, n - 1, ancho, tm_, t1);
    // Ramas: salen hacia abajo y hacia fuera, más cortas y finas
    if (n > 2 && ancho > 0.2 && Math.random() < 0.62) {
      const e = b.clone().sub(a),
        L = e.length() * (0.5 + Math.random() * 0.7),
        w = Math.random() * 6.28,
        fin = m
          .clone()
          .addScaledVector(e.normalize(), L * 0.75)
          .add(punto(Math.cos(w) * L * 0.6, Math.sin(w) * L * 0.6, 0));
      quiebra(m, fin, Math.max(2, n - 2), ancho * 0.45, tm_, Math.min(1, tm_ + 0.3));
    }
  };
  if (!RAYO.dentro) {
    const w = Math.random() * 6.28;
    quiebra(punto(Math.cos(w) * 500, Math.sin(w) * 500, alto), punto(0, 0, 0), 7, 1, 0, 1);
    rayoG.setDrawRange(0, RAYO.n * 6);
    for (const k of ['position', 'otro', 'dat']) rayoG.attributes[k].needsUpdate = true;
  }
  TORM.truenos.push([d / 340, d]);
  TORM.truenos.sort((a, b) => a[0] - b[0]);
  return RAYO;
};

// ---- Nubarrones ----
const tormU = {
  toC: { value: new T.Vector4(0, 0, 0, 1) }, // centro (km, desde la cámara) y radio
  toR: { value: new T.Vector4() }, // luz del rayo: dónde (km) y cuánta
  toF: { value: new T.Vector2() }, // cuánto cubren y altura en km
  toT: { value: 0 }, // TORM.tapa
  toL: { value: V() }, // gris de la nube vista desde abajo
};
const nubarron = full(
  `uniform highp sampler2D marT;uniform vec3 mE1,mE2;uniform vec4 mG[6];uniform vec4 toC,toR;uniform vec2 toF;uniform vec3 toL;uniform float tor,toT;
${glVelo}vec2 tUv(vec4 g,vec2 v){return vec2(dot(v,g.xy),dot(v,vec2(-g.y,g.x)))+g.zw;}
// Relieve de la nube: bultos grandes y blandos, con algo de hilacha encima
float tN(vec2 x,vec3 w,float t){float l=log2(1.+t*.55),g=vn(w*.13+40.,0.)*.34+vn(w*.42+20.,0.)*.38+vn(w*1.15+vec3(3.,tm*.004,9.),0.)*.28;vec2 v=vec2(g,1.-g)*.19;// Por encima, el dibujo fino se pierde antes para que no se vean filas
float ce=H>toF.y?1.-smoothstep(2.,16.,t):1.;return g*.66+mix(.5,textureLod(marT,tUv(mG[4],x)+v+tm*.0025,l+1.).b,ce)*.22+mix(.5,textureLod(marT,tUv(mG[4],x)*3.+v*2.+tm*.004,l+2.2).b,ce)*.12;}
void main(){${ray}float Z=toF.y,t=1e9,al=0.,ve=0.,tc=0.;vec3 col=vec3(0),e;vec2 k=shell(b,s,Z),w=shell(b,s,90.);
// Vista desde fuera: cortina de lluvia bajo la tormenta, como un cilindro a lo lejos
if(H<Z&&tor<.4){vec3 ch=toC.xyz-Up*dot(toC.xyz,Up),dh=d-Up*dot(d,Up);float A=max(dot(dh,dh),1e-4),B=dot(dh,ch),rc=toC.w*.58,D=B*B-A*(dot(ch,ch)-rc*rc);if(D>0.){tc=(B-sqrt(D))/A;if(tc>0.){float a=altAt(b,H*(2.*R+H),tc);vec3 q=d*tc-toC.xyz;vec2 g=vec2(dot(q,mE1),dot(q,mE2))/rc;
ve=toF.x*(1.-smoothstep(Z*.94,Z*1.02,a))*(.25+.7*smoothstep(.25,.75,textureLod(marT,g*1.1+a*.02,3.5).b)*smoothstep(-.1,.6,a))*smoothstep(0.,.5,sqrt(D/A)/rc)*(1.-tor*2.5);}}}
k.x=H>Z?k.x:k.y;if(k.x>0.&&k.x<1e7){t=k.x;vec3 q=d*t;float r=length(q-toC.xyz)/toC.w,co=max(toF.x*(1.-smoothstep(.55,1.,r)),H<Z?max(tor,toT):0.);if(co>.004){
vec3 u=(cp+q)/(R+Z),p=u*R;vec2 x=vec2(dot(q,mE1),dot(q,mE2))*1000.;float n=tN(x,p,t),mu=dot(u,sun),c=dot(d,Up);al=smoothstep(0.,.5,co*1.8-(1.-n)*.95);
if(H<Z){float fo=exp(-t*t/170.)*tor+1.-tor;col=toL*mix(1.,(.5+1.05*smoothstep(.28,.72,n))*mix(1.,.82,c),fo);
// Cortinas de lluvia en el horizonte
float az=textureLod(marT,vec2(dot(d,mE1),dot(d,mE2))*.8+c*vec2(.35,.2),2.).b;col=mix(col,toL*(.66+.6*az),smoothstep(.15,.01,c)*.85*tor);
vec3 z=q-toR.xyz;col+=vec3(.55,.62,1.)*toR.w*exp(-dot(z,z)/5.)*(.3+1.2*n);
if(tor<.9){vec3 i=scat(d,b,0.,t,6,e);col=mix(tone(col/.42*e+i),col,tor);}
// La misma niebla que el suelo: en el horizonte los dos acaban en el mismo gris
col=dst(col,t*250.,1.);
}else{vec3 li=lightT(Z,mu)*20.*smoothstep(-.08,.1,mu);vec2 su=vec2(dot(sun,mE1),dot(sun,mE2));float so=clamp(.5+(n-tN(x+su*300.,p+sun*.3,t))*4.5,0.,1.);
col=(li*max(mu+.12,0.)*(.3+.7*so)+vec3(.4,.55,.8)*max(mu,0.)+.01)/3.6;vec3 i=scat(d,b,max(w.x,0.),t,8,e);col=tone(col*e+i);}al*=smoothstep(0.,.12,abs(H-Z));}}
if(ve>.004){vec3 i=scat(d,b,0.,tc,6,e),v=tone(toL*.85/.42*e+i);float o=ve*(tc<t?1.:1.-al);col=mix(col*al,v,o);al=al+o-al*o;col/=max(al,.001);t=min(t,tc);}
if(al<.004)discard;al*=trasNubes(xy*.5+.5,d,t);
gl_FragDepth=log2(1.+t*1000.*max(dot(d,cz),.001))*logDepthBufFC*.5;gl_FragColor=vec4(col,al);}`,
  { uniforms: { ...U, ...tormU, ...uVelo }, transparent: true, depthWrite: false },
);
nubarron.renderOrder = 5.5;
nubarron.visible = false;

// ---- Gotas y copos ----
const N_GOTAS = 12000,
  lluG = new T.InstancedBufferGeometry(),
  lluS = new Float32Array(N_GOTAS * 4),
  lluU = {
    d1: { value: V() }, // por dónde va la caja de gotas cercanas (14 m) y la de lejanas (46 m)
    d2: { value: V() },
    ve: { value: V(0, -9, 0) }, // velocidad de las gotas vista desde la cámara
    lz: { value: new T.Vector4() }, // luz y opacidad
    ni: { value: 0 }, // 1 = nieve
    mi: { value: 0.5 }, // distancia mínima: fuera de la cabina
    px: U.mP,
  };
for (let i = 0; i < N_GOTAS * 4; i++) lluS[i] = Math.random();
lluG.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
lluG.setIndex([0, 1, 2, 2, 1, 3]);
lluG.setAttribute('sem', new T.InstancedBufferAttribute(lluS, 4));
const lluM = new T.Mesh(
  lluG,
  new T.ShaderMaterial({
    uniforms: lluU,
    vertexShader:
      ld +
      `attribute vec4 sem;uniform vec3 d1,d2,ve;uniform float ni,mi;uniform vec4 px;varying vec2 v_;varying float a_;void main(){bool c=sem.w<.4;float B=c?14.:46.;vec3 p=mod(sem.xyz*B-(c?d1:d2),B)-B*.5;float v=length(ve);vec3 e=ve/max(v,.01);
float g=ni>.5?.012+.016*fract(sem.w*37.):.0016+.0014*fract(sem.w*37.),l=max(v*.019,ni>.5?g*2.:.1);l=min(l,c?2.:7.);vec3 m=p+e*l*.5;float t=length(m),w=max(g,t*px.x*.62);vec3 s=normalize(cross(e,m)+1e-5);
a_=min(1.,g/w*(ni>.5?1.3:2.6))*smoothstep(mi,mi*1.8,t)*smoothstep(B*.5,B*.36,t);p+=e*l*position.y+s*w*position.x;v_=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);if(a_<.004)gl_Position=vec4(2.,2.,2.,1.);
#include <logdepthbuf_vertex>
}`,
    fragmentShader:
      lf +
      `uniform vec4 lz;uniform float ni;varying vec2 v_;varying float a_;void main(){
#include <logdepthbuf_fragment>
float y=v_.y*2.-1.,f=ni>.5?smoothstep(1.,.3,length(vec2(v_.x,y))):(1.-v_.x*v_.x)*(1.-y*y*y*y);gl_FragColor=vec4(lz.rgb,lz.a*a_*f);}`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
lluM.frustumCulled = lluM.visible = false;
lluM.renderOrder = 9;
scene.add(lluM);

// Salpicaduras en el suelo cercano
const N_SALPICA = 110,
  salG = new T.InstancedBufferGeometry(),
  salP = new Float32Array(N_SALPICA * 4),
  salV = [...Array(N_SALPICA)].map(() => ({ p: V(), t: 9, r: 1 }));
salG.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
salG.setIndex([0, 1, 2, 2, 1, 3]);
salG.setAttribute('sal', new T.InstancedBufferAttribute(salP, 4));
const salM = new T.Mesh(
  salG,
  new T.ShaderMaterial({
    uniforms: { lz: lluU.lz, Up: U.Up, sA: { value: V(1, 0, 0) } },
    vertexShader:
      ld +
      `attribute vec4 sal;uniform vec3 Up,sA;varying vec3 v_;void main(){vec3 l=normalize(cross(Up,sal.xyz)+1e-5);v_=vec3(position.xy,fract(sal.w));float g=.05+.016*floor(sal.w);gl_Position=projectionMatrix*modelViewMatrix*vec4(sal.xyz+(l*position.x*.9+Up*position.y*1.15)*g,1.);
#include <logdepthbuf_vertex>
}`,
    fragmentShader:
      lf +
      `uniform vec4 lz;varying vec3 v_;void main(){
#include <logdepthbuf_fragment>
float e=v_.z,x=abs(v_.x),h=.35+.65*sin(min(e*1.5,1.)*3.14),y=v_.y/h,r=.12+.75*e*(.45+.55*y),a=smoothstep(.2,0.,abs(x-r))*smoothstep(1.,.3,y)*step(y,1.)+.7*smoothstep(.1,.0,abs(v_.y-.06))*step(x,.2+.8*e);gl_FragColor=vec4(lz.rgb*1.15,a*(1.-e)*.75*min(lz.a*2.,1.));}`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
salM.frustumCulled = salM.visible = false;
salM.renderOrder = 8;
scene.add(salM);

// Gotas en el visor o en el cristal de la cabina: cada una es una lente que muestra el paisaje del revés
const criU = {
  cf: { value: 0 }, // cuántas gotas hay
  cr: { value: 0 }, // 0 caen · 1 el aire las empuja hacia los bordes
  ct: { value: 0 },
  cs: { value: V() }, // color de lo que hay bajo el horizonte
  asp: { value: 1 },
  tf: { value: 1 },
};
const lluCristal = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.ShaderMaterial({
    uniforms: { ...U, ...criU },
    vertexShader:
      ld +
      `varying vec2 v_;uniform float asp,tf;void main(){v_=position.xy*vec2(asp,1.);vec3 p=vec3(v_*tf*1.02,-1.)*1.7;gl_Position=projectionMatrix*vec4(p,1.);
#include <logdepthbuf_vertex>
}`,
    fragmentShader:
      lf +
      atm +
      `uniform highp sampler2D marC;uniform vec3 mE1,mE2,cs;uniform float cf,cr,ct,asp,tf;uniform mat4 ip;varying vec2 v_;
vec3 az3(vec2 p,float k){return vec3(h3(vec3(p+300.,k)),h3(vec3(p+300.,k+1.)),h3(vec3(p+300.,k+2.)));}
// Busca la gota más cercana: devuelve su curvatura (xy) y cuánto tapa (z)
void junta(inout vec3 o,vec2 v,float a){float l=length(v);if(l<1.&&a>o.z)o=vec3(v,smoothstep(1.,.82,l)*a);}
void quietas(inout vec3 o,vec2 p,float e,float k,float den){vec2 q=p*e,c=floor(q);vec3 n=az3(c,k);float t=ct*(.05+.05*n.z)+n.x*9.;n=az3(c+floor(t)*7.,k+5.);float f=fract(t),r=(.1+.26*n.z*n.z)*smoothstep(0.,.05,f)*(1.-.5*f);vec2 v=(q-c-.5-(n.xy-.5)*.55)/r;v.y*=.88;v.x*=1.+.25*sin(v.y*2.+n.x*6.);
junta(o,v,step(az3(c+floor(t)*3.,k+9.).y,den)*smoothstep(1.,.7,f));}
// Gotas que resbalan dejando un rastro de gotitas
void caen(inout vec3 o,vec2 p,float e,float k,float den){vec2 q=vec2(p.x*e,p.y);float c=floor(q.x);vec3 n=az3(vec2(c,0.),k);float t=ct*(.05+.07*n.y)+n.x*7.,vu=floor(t);n=az3(vec2(c,vu),k+3.);if(n.z>den)return;
float f=fract(t),y=1.25-2.6*(f+.055*sin(f*31.+n.x*9.)),x=q.x-c-.5-(n.x-.5)*.5-.12*sin(p.y*7.+n.y*9.)-.04*sin(p.y*23.),r=.17+.11*n.y;vec2 v=vec2(x/r,(p.y-y)*e/r);v.y*=v.y>0.?.62:1.;junta(o,v,1.);
if(p.y>y){float b=p.y*e*1.9,j=floor(b);vec3 m=az3(vec2(c,j),k+6.);float s=(p.y-y),g=r*.5*(.3+.7*m.x)*smoothstep(1.3,.0,s);junta(o,vec2(x+(m.y-.5)*.12,(b-j-.5)/1.9)/max(g,.001),step(m.z,.75)*smoothstep(0.02,.1,s));}}
void main(){
#include <logdepthbuf_fragment>
vec3 o=vec3(0);vec2 p=v_;if(cr<.99){float d=cf*(1.-cr);quietas(o,p,8.,1.,d*.3);quietas(o,p+.31,19.,21.,d*.3);quietas(o,p+.13,41.,31.,d*.28);caen(o,p,5.,41.,d*.5);caen(o,p+.17,9.,61.,d*.4);}
if(cr>.01){float l=length(p)+1e-4;vec2 w=vec2(atan(p.y,p.x)*3.,-log(l)*1.3);float d=cf*cr*smoothstep(.12,.6,l);vec3 a=vec3(0);quietas(a,w*vec2(1.,.5)+vec2(0.,ct*.35),6.,81.,d*.7);caen(a,vec2(w.x,w.y*.8-.2),3.3,91.,d*.7);quietas(a,w*vec2(1.,.45)+vec2(.3,ct*.5),15.,101.,d*.7);if(a.z>o.z){vec2 e=p/l;o=vec3(-e*a.y+vec2(-e.y,e.x)*a.x,a.z);}}
if(o.z<.01)discard;float l2=dot(o.xy,o.xy);vec2 m=(p/vec2(asp,1.)-o.xy*vec2(1./asp,1.)*(.55+.5*l2));vec4 w=ip*vec4(m,1.,1.);vec3 r=normalize(w.xyz);float c=dot(r,Up),ca=max(c,.015);vec3 rs=normalize(r+Up*(ca-c));
vec3 ci=textureLod(marC,vec2(dot(rs,mE1),dot(rs,mE2))/(1.+ca)*.5+.5,3.).rgb*.42,col=mix(cs,ci,smoothstep(-.1,.06,c));col*=mix(1.25,.5,smoothstep(.5,1.,l2)*(.5+.5*o.y));col+=ci*.9*smoothstep(.16,0.,length(o.xy-vec2(-.35,.45)))*.5;gl_FragColor=vec4(col,o.z*mix(.5,.95,smoothstep(.1,.8,l2)));}`,
    transparent: true,
    depthWrite: false,
  }),
);
lluCristal.frustumCulled = lluCristal.visible = false;
lluCristal.renderOrder = 60;
scene.add(lluCristal);

let lluMojado = 0, // gotas que quedan en el cristal
  lluCam = V(),
  lluSuelo = { t: -9, b: -1, c: null }, // color del suelo, que se ve en las gotas
  lluVel = 0,
  mojB = -1, // mundo del que es el suelo mojado
  salR = 0,
  envTorm = 0;
const lluCaja = (v, d, dt, lado) => {
  v.addScaledVector(d, dt);
  v.set(((v.x % lado) + lado) % lado, ((v.y % lado) + lado) % lado, ((v.z % lado) + lado) % lado);
};
const pintarLluvia = (dt, t) => {
  const g = TORM.gris,
    f = TORM.llueve,
    u = U.Up.value,
    h = C.length() - R,
    q = calidad().detalle,
    dia = 1 - U.lamp.value,
    nieve = tormNieve(act_);
  if (first && lluMojado > 0.02) reflejarCielo(true);
  U.llu.value = nieve ? 0 : f;
  // El suelo se moja en unos segundos y tarda más de un minuto en secarse
  if (mojB != act_) ((mojB = act_), (U.moj.value.x = 0));
  const moja = nieve ? 0 : Math.min(1, f * 1.8);
  U.moj.value.x += Math.max(-dt / 80, Math.min(dt / 18, moja - U.moj.value.x));
  U.tor.value = g;
  // Luz del rayo: aparece de golpe y se apaga en una fracción de segundo
  let br = 0;
  if (RAYO.t < 1.2) {
    RAYO.t += RAYO.fijo ? 0 : dt;
    const e = RAYO.fijo ? 0.06 : RAYO.t;
    for (const s of RAYO.golpes) if (e > s) br += Math.exp(-(e - s) / 0.09);
    if (calm) br = 0;
  }
  rayoM.visible = !calm && !RAYO.dentro && RAYO.t < 0.8 && RAYO.n > 0;
  if (rayoM.visible) {
    rayoM.position.subVectors(RAYO.p, C);
    const a = Math.exp(-RAYO.d / 7000);
    rayoM.material.uniforms.br.value = a * (RAYO.t < 0.05 && !RAYO.fijo ? 2.5 : 1 + 26 * br);
    rayoM.material.uniforms.cre.value = RAYO.fijo ? 1 : Math.min(1, RAYO.t / 0.05);
  }
  TORM.destello = br * Math.min(1, 2600 / (RAYO.d + 900));
  const des = TORM.destello * (RAYO.dentro ? 0.6 : 1);
  U.moj.value.y = des * 1.2;
  const lejos = TORM.c.distanceTo(u) * R;
  nubarron.visible = TORM.f > 0 && TORM.b == act_ && lejos < TORM.radio + 1e5 + h * 3 && h < 2e6;
  // La tapa de las nubes cortaría en seco los nubarrones: va detrás de ellos
  tapaNubes.renderOrder = nubarron.visible ? 5.6 : -4;
  if (nubarron.visible) {
    dibujosMar();
    tormU.toC.value.set(
      ...TORM.c
        .clone()
        .multiplyScalar(R + TORM.base)
        .sub(C)
        .multiplyScalar(0.001)
        .toArray(),
      TORM.radio / 1000,
    );
    tormU.toF.value.set(ss(0, 0.8, TORM.f) * Math.min(1, 0.55 + TORM.m * 0.6), TORM.base / 1000);
    tormU.toT.value = TORM.tapa;
    const p = RAYO.p
      .clone()
      .setLength(R + TORM.base)
      .sub(C)
      .multiplyScalar(0.001);
    tormU.toR.value.set(p.x, p.y, p.z, br * 1.6 * (0.1 + 0.9 * dia + 0.5));
  }
  // Dentro de la nube no se ve nada
  const nube =
    TORM.f * (1 - ss(300, 700, Math.abs(h - TORM.base - 150))) * (1 - ss(0.5, 1, lejos / TORM.radio)) * (TORM.b == act_ ? 1 : 0);
  // El gris de la bruma, del cielo y de los nubarrones; el rayo lo ilumina
  const noc = ss(0.02, -0.14, u.dot(sun)), // de noche, luz de luna a través de la nube
    gri = (0.012 + 0.013 * noc + 0.2 * ss(-0.08, 0.5, u.dot(sun))) * (1.15 - 0.5 * g) * (1 + nube * 1.3),
    c = [gri * (0.93 - 0.16 * noc) + des * 0.3, gri + des * 0.34, gri * (1.06 + 0.26 * noc) + des * 0.5];
  tormU.toL.value.set(...c);
  if (g > 0.002 || nube > 0.01) {
    const w = Math.max(g ** 1.2 / 4200 + f / 8000, nube / 90);
    U.ds.value.set(...c, w);
    scene.fog.color.setRGB(...c, T.LinearSRGBColorSpace);
    scene.fog.density = w;
    U.sk.value = Math.max(U.sk.value, Math.max(Math.min(1, g * 1.25), nube));
    U.solc.value.multiplyScalar(1 - 0.84 * Math.min(1, g * 1.1)).add(V(0.5, 0.6, 1).multiplyScalar(des * 0.6));
    dl.intensity *= 1 - 0.9 * Math.min(1, g * 1.1);
    dl.intensity += des * 2.5;
    hl.intensity += g * 0.25 * dia + des * 1.6;
  }
  // El reflejo del cielo sobre los objetos se rehace al oscurecerse
  if (Math.abs(g - envTorm) > 0.17 || (g < 0.01 && envTorm > 0.01)) {
    envTorm = g;
    envF = null;
  }
  // Velocidad de la cámara respecto a las gotas
  const vc = C.clone()
    .sub(lluCam)
    .divideScalar(dt || 1);
  lluCam.copy(C);
  if (vc.length() > 3000 || !dt) vc.set(0, 0, 0);
  const cabina = mode == 'nave' && first;
  lluM.visible = f > 0.01 && !calm;
  const luz = (0.02 + 0.3 * ss(-0.08, 0.45, u.dot(sun))) * (nieve ? 1.25 : 1) + des * 0.5;
  lluU.lz.value.set(luz * 0.95, luz, luz * 1.06, (nieve ? 0.85 : 0.34) * Math.min(1, 0.35 + f));
  if (lluM.visible) {
    const ca = u
      .clone()
      .multiplyScalar(nieve ? -1.7 : -9.2)
      .addScaledVector(WX.d, nieve ? 2.5 : 3.5 * (0.5 + WX.g * 4))
      .sub(vc);
    lluU.ve.value.copy(ca);
    lluCaja(lluU.d1.value, ca.clone().negate(), dt, 14);
    lluCaja(lluU.d2.value, ca.negate(), dt, 46);
    lluU.ni.value = nieve ? 1 : 0;
    lluU.mi.value = mode == 'nave' ? (first ? 3 : 1.5) : 0.35;
    lluG.instanceCount = Math.round([900, 2600, 6500, N_GOTAS][q] * f);
  }
  // Salpicaduras: cada gota nueva busca el suelo bajo un punto al azar cerca de la cámara
  const bajo = f > 0.05 && !nieve && !calm && h - gr0(u) < 14;
  salM.visible = bajo;
  if (bajo) {
    salR += dt * f * [60, 130, 260, 420][q];
    const a = U.mE1.value,
      b = U.mE2.value;
    for (const s of salV) {
      s.t += dt / 0.24;
      if (s.t >= 1 && salR >= 1) {
        salR--;
        const d = 1.4 + Math.random() ** 0.7 * 12,
          w = Math.random() * 6.2832;
        s.p
          .copy(C)
          .addScaledVector(a, Math.cos(w) * d)
          .addScaledVector(b, Math.sin(w) * d)
          .normalize();
        s.p.multiplyScalar(R + gr0(s.p));
        s.t = Math.random() * 0.2;
        s.r = Math.floor(Math.random() * 4);
      }
    }
    salR = Math.min(salR, 4);
    let n = 0;
    for (const s of salV)
      if (s.t < 1) {
        salP[n * 4] = s.p.x - C.x;
        salP[n * 4 + 1] = s.p.y - C.y;
        salP[n * 4 + 2] = s.p.z - C.z;
        salP[n++ * 4 + 3] = s.r + Math.min(0.99, s.t);
      }
    salG.instanceCount = n;
    salG.attributes.sal.needsUpdate = true;
  }
  // El cristal se moja poco a poco y se seca al salir de la lluvia
  lluVel += (vc.length() - lluVel) * Math.min(1, dt * 4);
  lluMojado += ((first && !nieve ? Math.min(1, f * 1.3) : 0) - lluMojado) * Math.min(1, dt / (f > 0.05 && first ? 3 : 1.6));
  lluCristal.visible = first && lluMojado > 0.02;
  if (lluCristal.visible) {
    criU.cf.value = lluMojado;
    criU.cr.value = cabina ? ss(25, 110, lluVel) : 0;
    criU.ct.value = calm ? 0 : t % 3600;
    criU.asp.value = cam.aspect;
    criU.tf.value = Math.tan((cam.fov * Math.PI) / 360);
    if (!(t - lluSuelo.t < 1) || lluSuelo.b != act_) {
      const a = gh(u);
      lluSuelo = { t, b: act_, c: a < 0 ? [0.05, 0.11, 0.14] : colorSuelo(u.x, u.y, u.z, a, 0) };
    }
    const p = lluSuelo.c,
      l = (0.03 + 0.5 * ss(-0.08, 0.45, u.dot(sun))) * (1 - 0.7 * g) + des * 0.3;
    criU.cs.value.set(p[0] * l, p[1] * l, p[2] * l);
    // Desde arriba, el suelo se ve a través de la bruma
    criU.cs.value.lerp(
      V(U.ds.value.x, U.ds.value.y, U.ds.value.z),
      1 - Math.exp(-Math.min(9, (U.ds.value.w * (h - gr0(u) + 250) * 1.6) ** 2)),
    );
    lluCristal.material.depthTest = cabina;
  }
  sonarLluvia(f, nieve);
};

// ---- Sonido: lluvia continua y truenos ----
let lluN = null,
  lluTrueno = null;
const lluRuido = (s, suave) => {
  const b = ac.createBuffer(1, ac.sampleRate * s, ac.sampleRate),
    d = b.getChannelData(0);
  let q = 0;
  for (let i = 0; i < d.length; i++) {
    q = q * suave + (Math.random() * 2 - 1) * (1 - suave);
    d[i] = q * (1 + suave * 7);
  }
  return b;
};
const sonarLluvia = (f, nieve) => {
  if (!ac || (!lluN && f < 0.02)) return;
  if (!lluN) {
    const s = ac.createBufferSource(),
      a = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = lluRuido(3, 0);
    s.loop = true;
    a.type = 'bandpass';
    a.Q.value = 0.35;
    g.gain.value = 0;
    s.connect(a).connect(g).connect(ac.destination);
    s.start();
    lluN = { a, g };
  }
  const dentro = mode == 'nave' && first;
  lluN.a.frequency.setTargetAtTime(dentro ? 620 : 3200, ac.currentTime, 0.2);
  lluN.g.gain.setTargetAtTime(sound && play && !nieve ? f * (dentro ? 0.16 : 0.07) : 0, ac.currentTime, 0.4);
};
// Cerca es un chasquido seco; lejos, solo un retumbar grave y largo
const tormTrueno = d => {
  if (!ac || !sound || !play) return;
  const t = ac.currentTime,
    vol = Math.min(0.55, 900 / (d + 700)),
    dura = 3 + Math.min(5, d / 1500),
    s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  lluTrueno ||= lluRuido(4, 0.9);
  s.buffer = lluTrueno;
  s.loop = true;
  f.frequency.setValueAtTime(Math.max(160, 2600 * Math.exp(-d / 2200)), t);
  f.frequency.exponentialRampToValueAtTime(70, t + dura);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (d < 2500 ? 0.03 : 0.5));
  for (let x = 0.35; x < dura - 0.5; x += 0.25 + Math.random() * 0.4)
    g.gain.linearRampToValueAtTime(vol * (1 - x / dura) * (0.35 + Math.random() * 0.65), t + x);
  g.gain.linearRampToValueAtTime(0, t + dura);
  s.connect(f).connect(g).connect(ac.destination);
  s.start(t, Math.random() * 3);
  s.stop(t + dura);
};
modulo({
  simular: tiempoTorm,
  dibujar: pintarLluvia,
  reiniciar: () => Object.assign(TORM, { on: false, f: 0, t: tormEntre(TORM.espera), truenos: [] }),
});
