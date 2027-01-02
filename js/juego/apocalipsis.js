// ARMAS APOCALÍPTICAS: bomba atómica ×100, lluvia de meteoros y rayo orbital. Sus números están en config/combate.js.
// Todas caen del cielo sobre el punto del suelo al que se apunta. Los meteoros, si se apunta a un enemigo, lo persiguen.
// No se recargan: se puede lanzar otra mientras la anterior sigue en marcha.
const marcaF = document.createElement('div');
marcaF.className = 'mk en';
marcaF.hidden = true;
$('marcas').append(marcaF);
let mundoF = -1,
  bombas = [], // { p destino, t, k }
  hongos = [], // { p, u, a, b, t, k escala, c números de la bomba, n hueco, dio si ya golpeó al jugador, sono si ya se ha oído, fr }
  lluvia = [], // meteoros en el aire: { p destino, o origen, d dirección, r radio, g si es grande, t, h, dur; si va a por un enemigo: e enemigo, off de dónde viene respecto a él }
  tormenta = null, // la lluvia en marcha: { c centro, quedan, h, e enemigo señalado }
  golpesM = [], // fogonazos de los meteoros pequeños: { p, r, t }
  ruidoM = 0,
  haz = null, // { p, t, fin, tic, cr, ult }
  destello = 0;
// ---- Modelos ----
const oculto = m => {
  m.visible = false;
  m.traverse(o => (o.frustumCulled = false));
  scene.add(m);
  return m;
};
const mBombas = [...Array(5)].map(() => oculto(new T.Mesh(mallaMisil, matMisil)));
// ---- Meteoros ----
// Los pequeños son una cabeza de plasma y su rastro; los grandes, además, roca al rojo, llama y estela de humo
const matMeteoro = new T.MeshStandardMaterial({
    color: '#1a1210',
    emissive: '#ff5a1c',
    emissiveIntensity: 3,
    roughness: 1,
    flatShading: true,
  }),
  MAXM = 2000,
  MAXG = 240,
  GRANDES = 60,
  enjambreM = (g, m, n) => {
    const q = new T.InstancedMesh(g, m, n);
    q.frustumCulled = false;
    q.count = 0;
    scene.add(q);
    return q;
  },
  llamaM = cola(1.5, 15, '#ff7a30', 2.2),
  mMeteoros = [
    enjambreM(new T.IcosahedronGeometry(1, 1), matMeteoro, GRANDES),
    enjambreM(llamaM.geometry, llamaM.material, GRANDES),
  ],
  rayasM = trazos(MAXM + 80, 'METEORO'),
  rayasG = trazos(MAXG);
mMeteoros[1].renderOrder = 6.6;
// ---- Rayo orbital: columna de plasma que se ve igual desde cualquier lado ----
const mHaz = oculto(
  new T.Mesh(
    fsq.clone(),
    new T.ShaderMaterial({
      uniforms: { ...U, ...uVelo, ...uVol, p: { value: V() }, u: { value: V() }, r: { value: 1 }, f: { value: 0 } },
      vertexShader:
        ld +
        `uniform vec3 p,u;uniform float r;varying vec3 v_,w_;varying vec4 k_;void main(){float y=position.y*.5+.5,h=y*y*14000.-6.;vec3 c=p+u*h,d=normalize(c),s=normalize(cross(u,d));float w=max(r,length(c)*.002);v_=vec3(position.x*5.,h,r/w);w_=c+s*position.x*w*5.;k_=gl_Position=projectionMatrix*viewMatrix*vec4(w_,1.);
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        atm +
        glVelo +
        `precision highp sampler3D;uniform sampler3D ruido;uniform float f,r;varying vec3 v_,w_;varying vec4 k_;void main(){
#include <logdepthbuf_fragment>
float x=v_.x,n=texture(ruido,vec3(x*.12,v_.y*.0011/max(r*.08,.2)+tm*2.3,tm*.11)).g,q=x*x,a=1.-smoothstep(5000.,13500.,v_.y);
vec3 c=vec3(1.,.93,.86)*exp(-q*16.)*(13.+7.*n)+vec3(1.,.47,.13)*exp(-q*3.2)*(1.2+3.6*n)+vec3(.8,.24,.12)*exp(-abs(x)*1.7)*.5*max(0.,1.-abs(x)*.2);
c*=a*f*min(1.,v_.z*2.5)*trasNubes(k_.xy/k_.w*.5+.5,normalize(w_),length(w_)*.001);gl_FragColor=vec4(c,min(.85,dot(c,vec3(.2))));}`,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  ),
);
mHaz.geometry.setAttribute('position', gSoplos.attributes.position);
mHaz.geometry.setIndex(gSoplos.index);
mHaz.renderOrder = 6.7;
// ---- Hongo nuclear ----
// Nube calculada rayo a rayo (ver fuego.js). Su forma son tres piezas que cambian con el tiempo: sombrero en anillo que gira sobre
// sí mismo, tallo que aspira polvo y oleada a ras de suelo. El ruido les da los bultos y se mueve con el gas. Medidas en km.
const DURA = 100,
  CAMPOS_H = ['ro', 'M', 'so', 'f1', 'f2', 'f3', 'f4', 'pol', 'tie'],
  mHongos = [0, 1, 2].map(() => {
    const m = new T.Mesh(
      bx(1, 1, 1),
      new T.ShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: {
          ...U,
          ...uVol,
          ...Object.fromEntries(
            CAMPOS_H.map(k => [k, { value: k[0] == 'f' ? new T.Vector4() : k == 'M' ? new T.Matrix3() : k == 'tie' ? 0 : V() }]),
          ),
          pasos: { value: 48 },
          luzN: { value: 4 },
          pixN: { value: 0.1 }, // puntos del ruido que caben en un píxel, por km
        },
        vertexShader:
          '#include <common>\nvarying vec3 w_;void main(){vec4 w=modelMatrix*vec4(position,1.);w_=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        // f1: alto, radio y grosor del anillo, radio del tallo · f2: radio y alto de la oleada, calor, cuánto se ha deshecho
        // f3: fase del giro, viento, radio y opacidad de la nube de condensación · f4: subida del tallo, semilla, fogonazo, collar del tallo
        fragmentShader:
          '#include <common>\n' +
          atm +
          glBrasa +
          glLuzAire +
          `precision highp sampler3D;layout(location=0) out vec4 c0;layout(location=1) out vec4 c1;
uniform sampler3D ruido;uniform float fino;uniform vec3 ro,so,pol;uniform mat3 M;uniform vec4 f1,f2,f3,f4;uniform float tie,pasos,luzN,pixN;varying vec3 w_;
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float mez(vec4 n){return n.r*.56+n.g*.29+n.b*.15;}
// El gas del anillo sube por dentro y baja por fuera: el ruido gira con él en dos fases que se relevan
vec3 rueda(vec3 p,float r,float g){vec2 q=vec2(r-f1.y,p.y);float s=sin(g),c=cos(g);vec2 k=vec2(c*q.x-s*q.y,s*q.x+c*q.y)-q;float m=max(r+k.x*smoothstep(0.,f1.y*.8+.05,r),0.)/max(r,1e-3);return vec3(p.x*m,p.y+k.y,p.z*m);}
// Ruido con el detalle que se distingue a esa distancia (lg). k: repeticiones por unidad. Dentro de un bucle con saltos no se puede dejar a la tarjeta gráfica
float lg=0.;vec4 rn(vec3 x,float k){return textureLod(ruido,x,max(lg+log2(k),0.));}
// Devuelve cuánto se está dentro de la nube (negativo: distancia a ella). N bulto en ese punto · q pieza: 0 sombrero, 1 tallo, 2 oleada
float nube(vec3 p,bool fino,out float N,out float q){p.x-=f3.y*pow(max(p.y,0.)*.33,1.4);float r=length(p.xz),b=f1.z;
vec2 e=vec2(r-f1.y,(p.y-f1.x)*mix(1.,1.18,smoothstep(.1,.5,f1.y)));float s=length(e)-b,k=length(vec3(p.x,(p.y-f1.x-.3*b)*1.55,p.z))-(f1.y+.4*b);s=sm(s,k,.4*b);
float h=clamp(p.y/f1.x,0.,1.),w=f1.w*(.8+2.6*exp(-h*9.)+.5*exp(-h*3.)+1.5*smoothstep(.5,1.,h)*smoothstep(.5,1.,h)+f4.w*exp(-pow((h-.6+.05*r/f1.z)*13.,2.))),c=max(r-w,p.y-f1.x);float g=(r-f2.x)/(.22*f2.x+.06),a=f2.y*(.16+.84*exp(-g*g))*(1.-smoothstep(f2.x,f2.x*1.3,r));if(p.y<f2.y*2.2)a*=.35+1.5*rn(vec3(p.xz/(f2.x*2.6),f4.y),.4/f2.x).a;float o=(p.y-a)*.8;
N=.6;q=s<c&&s<o?0.:c<o?1.:2.;float am=q<.5?.44*b:q<1.5?.8*w:.85*a+.02,d=min(s,min(c,o));if(d>am)return am*.55-d;
vec3 v=vec3(f4.y,0.,f4.y*1.7);
if(q<.5){vec3 u=(p-vec3(0.,f1.x,0.))/b;float R_=f3.x,i=fract(R_),j=fract(R_+.5);vec3 z=vec3(p.x,p.y-f1.x,p.z);
vec4 n1=rn(rueda(z,r,(i-.5)*1.5)/b*.34+v+floor(R_)*.37,.34/b),n2=rn(rueda(z,r,(j-.5)*1.5)/b*.34+v+floor(R_+.5)*.61+.5,.34/b);float m=abs(i-.5)*2.;N=mix(mez(n1),mez(n2),m);N=(N-.6)*(1.+.35*(1.-abs(m*2.-1.)))+.6;}
else if(q<1.5){vec3 u=vec3(p.x,(p.y-f4.x)*.42,p.z)/f1.w*.15;N=mez(rn(u+v,.15/f1.w));}
else N=mez(rn(vec3(p.x/f2.x*.9,p.y*1.4-f2.x*.3,p.z/f2.x*.9)*1.15+v,1.3));
if(fino){float k_=q<.5?1.35/b:q<1.5?.5/f1.w:3.4;N+=(mez(rn((p-vec3(0.,q<.5?f1.x:q<1.5?f4.x:0.,0.))*k_+v.zxy,k_))-.6)*.42;}
return am*(N-.62)*2.1+am*.06-d-f2.w*(.7*am+.1*b);}
void main(){vec3 dw=normalize(w_),d=dw*M;float al=0.,dz=0.,pz=0.;vec3 col=vec3(0);
vec3 sol,cie;luzAire((w_)*.0005,sol,cie);
// Nube de condensación: la cáscara blanca que sigue a la onda expansiva
float wa[2];float wt[2];wa[0]=wa[1]=0.;wt[0]=wt[1]=0.;if(f3.w>0.){float b=dot(ro,d),c=dot(ro,ro)-f3.z*f3.z,h=b*b-c;if(h>0.){h=sqrt(h);for(int i=0;i<2;i++){float t=i<1?-b-h:-b+h;if(t<0.)continue;vec3 n=(ro+d*t)/f3.z;if(n.y<0.)continue;
vec4 z=textureLod(ruido,vec3(n.x*.9,n.y*2.6,n.z*.9)*.8+f4.y,0.),y=textureLod(ruido,n*2.2+f4.y,0.);float q=smoothstep(.3,.62,z.a*.7+y.g*.25+.06);wt[i]=t;wa[i]=min(f3.w*q*(.3/(.16+abs(dot(n,d))))*smoothstep(0.,.1,n.y)*(1.-.6*n.y),.93);}}}
vec3 cw=(sol*(.34+.5*pow(max(dot(d,so),0.),4.))+cie*1.1)*.318*.42;
if(wa[0]>0.){al=wa[0];col=cw*al;dz=wt[0]*al;pz=al;}
// Tramo del rayo que cruza la nube: cilindro del sombrero y losa de la oleada
float t0=1e9,t1=-1e9;vec3 i_=1./d;float sg=-ro.y*i_.y,tope=d.y<0.?sg:1e9;
for(int i=0;i<2;i++){float rr=i<1?f1.y+f1.z*1.5+f3.y*1.6:f2.x*1.35,hh=i<1?f1.x+f1.z*1.5:f2.y*1.7,a=dot(d.xz,d.xz),b=dot(ro.xz,d.xz),c=dot(ro.xz,ro.xz)-rr*rr,h=b*b-a*c;if(h<0.)continue;h=sqrt(h);float y0=(-.06-ro.y)*i_.y,y1=(hh-ro.y)*i_.y,A=max(max((-b-h)/a,min(y0,y1)),0.),B=min(min((-b+h)/a,max(y0,y1)),tope);if(B>A){t0=min(t0,A);t1=max(t1,B);}}
float az=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),t=t0,N,q;t+=az*.03*(1.+t*.1);
if(t1>t0){vec3 ca=vec3(f3.y*pow(f1.x*.33,1.4),f1.x,0.);
for(float n=0.;n<pasos;n++){if(t>t1||al>.985)break;lg=log2(t*pixN+1e-4);vec3 p=ro+d*t;bool ce=t<7.&&fino>.5;float f=nube(p,ce,N,q);if(f<0.){t+=max(-f*.8,.014+t*.0025);continue;}
float b=q<.5?f1.z:q<1.5?f1.w*1.3:f2.y,ds=(q<.5?.085*b:.13*b)*(.8+.06*t)+f*.12,de=clamp(f/(b*(q<1.5?.13:.5)),0.,1.)*(1.-.75*f2.w),x=1.-exp(-de*ds*(q<.5?26.:q<1.5?24.:13.));
// Sombra propia hacia el sol
float ta=0.,l=b*.16,N2,q2;for(float j=0.;j<luzN;j++){float g=nube(p+so*l*(.8+.4*az),false,N2,q2);ta+=clamp(g/(b*.2),0.,1.)*l;l*=2.1;}ta/=b;
float s=.82*exp(-ta*4.6)+.18*exp(-ta*.8),hu=smoothstep(.38,.8,N),ar_=clamp(.5+.5*(p.y-f1.x)/(f1.z*1.3),0.,1.),cap=q<.5?1.:0.;
vec3 alb=mix(pol,mix(vec3(.19,.13,.095),vec3(.37,.335,.305),clamp(tie*.85+.35*(ar_-.5),0.,1.)),max(cap,q<1.5?.45*smoothstep(.2,.9,p.y/f1.x):0.));
float pr=length(p-ca);vec3 lu=alb*(sol*s*(.55+.55*hu)+cie*(.35+.75*(q<.5?ar_:.5))*(.4+.7*hu));
lu+=alb*vec3(1.,.46,.17)*f2.z*f2.z*(q<.5?0.:26.)*(.4+.6*hu)*f1.z*f1.z/(pr*pr+.25*f1.z*f1.z);lu*=.318*.42;
float ho=q<.5?1.:q<1.5?smoothstep(.45,1.,p.y/f1.x)*.85:0.,e=(f2.z*(.62+1.1*clamp(f/(.4*f1.z),0.,1.))-(N-.34)*mix(1.15,.25,smoothstep(.8,1.6,f2.z)))*ho;
lu+=brasa(clamp(e,0.,1.5))*(1.+f4.z);
float w=(1.-al)*x;col+=lu*w;al+=w;dz+=t*w;pz+=w;t+=ds;}}
if(wa[1]>0.){float w=(1.-al)*wa[1];col+=cw*w;al+=w;dz+=wt[1]*w;pz+=w;}
if(al<.003){c0=c1=vec4(0);return;}
col/=1.+max(col.r,max(col.g,col.b))/(al*16.);
float tt=dz/max(pz,1e-4);vec3 ex,in_=velo(dw*tt,5,ex);c0=vec4(col*ex+in_*al,al);c1=vec4(tt*1000.*al,al,0.,al);}`,
        side: T.BackSide,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    m.frustumCulled = m.visible = false;
    esVol.add(m);
    return m;
  });
// ---- Disparo ----
const alPiso = p => {
  const u = up(p);
  return u.multiplyScalar(R + gr0(u));
};
const puntoF = c => {
  const a = apuntar(),
    max = (a.clase == 'nave' && c?.alcance) || COMBATE.alcanceFinal[a.clase];
  return alPiso(a.o.addScaledVector(a.d, alSuelo(a.o, a.d, a.t0, max)));
};
const limpiarF = () => {
  haz = null;
  bombas = [];
  hongos = [];
  lluvia = [];
  golpesM = [];
  tormenta = null;
  destello = 0;
};
const atomica = (k, c) => {
  if (bombas.length >= mBombas.length) return;
  bombas.push({ p: puntoF(c), t: 0, k: c });
  barrido('sine', 420, 880, 1.3, 0.08);
  toast(nombreArma(k) + ' en camino: aléjate' + (c.onda > 2000 ? ' más de ' + km(c.onda) : ''), 3);
};
// El enemigo que se señala para los meteoros, o nada si se apunta al suelo
const senalado = () => {
  const a = apuntar();
  return fijar(a, COMBATE.finales.meteoros.ayuda, alcanceMisil(a));
};
const LANZAR = {
  // Si ya está lloviendo, la tormenta se muda a donde apuntas y vuelve a empezar
  meteoros(k) {
    const nueva = !tormenta;
    const e = senalado();
    tormenta = { c: e ? alPiso(e.p) : puntoF(), quedan: k.cantidad, h: 0, e, guiada: !!e, i: 0 };
    if (!nueva) return;
    barrido('sawtooth', 50, 160, 2.5, 0.07);
    toast(e ? 'Lluvia de meteoros sobre el enemigo' : 'Lluvia de meteoros ×1000: mira al cielo', 3);
  },
  orbital() {
    if (haz) return;
    haz = { p: puntoF(), t: 0, fin: 0, tic: 0, cr: 0, ult: null };
    barrido('sawtooth', 1400, 70, 1, 0.07);
    toast('Rayo orbital: mantén pulsado y muévelo con la mira', 3);
  },
};
// Devuelve lo que falta para poder lanzar otra
const dispararFinal = k => {
  const c = COMBATE.finales[k],
    j = jugador().p;
  if (!(k == 'meteoros' && senalado()) && j.length() - R - gr0(up(j)) > (c.alcance || COMBATE.alcanceFinal.nave)) {
    toast(`Baja a menos de ${km(c.alcance || COMBATE.alcanceFinal.nave)} del suelo para usar esta arma`);
    return 1;
  }
  disparoPie(1);
  mundoF = act_;
  LANZAR[k] ? LANZAR[k](c) : atomica(k, c);
  return c.cadencia;
};
const detonar = (p, k) => {
  const u = up(p),
    a = tang(u, V(0.7, 0.1, -0.7)), // hacia donde sopla el viento (fuego.js)
    d = jugador().p.distanceTo(p),
    e = k.radio / 90,
    n = [0, 1, 2].find(i => !hongos.some(h => h.n == i)) ?? hongos.shift().n,
    agua = gh(u) < 0,
    polvo = new T.Color(agua ? '#e8eef2' : BD[act_].polvo).multiplyScalar(agua ? 0.8 : 0.42);
  hongos.push({
    p,
    u,
    a,
    b: V().crossVectors(u, a),
    t: 0,
    k: e,
    c: k,
    n,
    dio: false,
    sono: false,
    fr: 0,
    sem: Math.random() * 9,
    pol: polvo.toArray(),
    col: polvo,
  });
  destello = Math.max(destello, Math.min(1, (3000 * e) / (d + 1)));
  danar(p.clone().addScaledVector(u, 2), k.radio, k.dano, true);
  // Un fogonazo que alumbra todo el paisaje, baja un instante y se apaga mientras la bola sube
  const l = luzDe(p.clone().addScaledVector(u, k.radio), k.radio, 30, 1, '#ffd9b0', u.clone().multiplyScalar(85));
  l.pulso = calm ? t => 3 * Math.exp(-t / 6) : t => 55 * Math.exp(-t * 3) + 9 * Math.exp(-t / 2.4) + 3 * Math.exp(-t / 8);
};
// ---- Simulación ----
// Enemigo al que mandar el siguiente meteoro: el señalado y, cuando ya le caen bastantes, los que tenga cerca
const presaMeteoro = k => {
  const q = tormenta,
    l = objetivos().filter(o => o.vivo() && !cohetes.includes(o));
  if (!l.includes(q.e)) {
    const c = q.pos || q.c;
    q.e = l.filter(o => o.p.distanceTo(c) < k.salta).sort((a, b) => a.p.distanceTo(c) - b.p.distanceTo(c))[0] || null;
  }
  if (!q.e) return null;
  q.pos = q.e.p.clone();
  const falta = o => lluvia.filter(m => m.e == o).length * k.dano < o.hp;
  return [q.e, ...l.filter(o => o != q.e && o.p.distanceTo(q.pos) < k.salta)].find(falta) || null;
};
const sitioM = V(),
  CHOQUES = [0, 40, 80, 160]; // explosiones pequeñas por segundo según la calidad
const moverMeteoros = dt => {
  const k = COMBATE.finales.meteoros;
  ruidoM -= dt;
  if (tormenta) {
    if (tormenta.guiada) {
      const e = tormenta.e;
      if (e?.vivo()) tormenta.c = alPiso(e.p.clone().addScaledVector(e.v || V(), k.caida * 0.8));
    }
    const u = up(tormenta.c),
      a = tang(u, V(0.3, 0.8, 0.5)),
      b = V().crossVectors(u, a);
    for (tormenta.h += dt * k.tasa; tormenta.h >= 1 && tormenta.quedan > 0; tormenta.h--) {
      // El primero cae justo donde se apunta y es grande
      if (tormenta.guiada && ++tormenta.i % k.guiados == 0 && lluvia.length < MAXM) {
        const e = presaMeteoro(k);
        if (e) {
          const off = up(e.p)
            .multiplyScalar(1300)
            .addScaledVector(a, 700)
            .addScaledVector(b, (Math.random() - 0.5) * 900);
          tormenta.quedan--;
          lluvia.push({
            p: e.p.clone(),
            o: e.p.clone().add(off),
            d: off.clone().negate().normalize(),
            r: k.radio * (0.9 + Math.random() * 0.6),
            g: false,
            t: 0,
            h: 0,
            dur: k.caidaGuiado,
            e,
            off,
          });
          continue;
        }
      }
      const primero = !tormenta.guiada && tormenta.quedan == k.cantidad,
        g = primero || tormenta.quedan % k.grandes == 0,
        ang = Math.random() * 6.28,
        s = primero ? 0 : k.zona * Math.sqrt(Math.random()),
        p = alPiso(
          tormenta.c
            .clone()
            .addScaledVector(a, Math.cos(ang) * s)
            .addScaledVector(b, Math.sin(ang) * s),
        ),
        o = p.clone().addScaledVector(u, 2400).addScaledVector(a, 1300);
      tormenta.quedan--;
      if (lluvia.length >= MAXM) continue;
      const r = g ? k.radioG[0] + Math.random() * (k.radioG[1] - k.radioG[0]) : k.radio * (0.5 + Math.random());
      lluvia.push({ p, o, d: p.clone().sub(o).normalize(), r, g, t: 0, h: 0, dur: k.caida });
    }
    if (tormenta.quedan <= 0) tormenta = null;
  }
  const caen = [];
  lluvia = lluvia.filter(m => {
    // Los guiados se mueven con su enemigo: no fallan
    if (m.e) {
      if (m.e.vivo()) m.p.copy(m.e.p);
      else m.p.addScaledVector(m.e.v || V(), dt);
      m.o.copy(m.p).add(m.off);
    }
    if ((m.t += dt) >= m.dur) caen.push(m);
    else if (m.g && (m.h -= dt) <= 0) {
      m.h = 0.05;
      seguir((m.e_ ||= estela('#ffa050', 3, m.r * 0.3, 0.25, 6.5, 0.3)), sitioM.lerpVectors(m.o, m.p, m.t / m.dur), 0.05);
    }
    return m.t < m.dur;
  });
  if (!caen.length) return;
  const l = objetivos(),
    j = jugador();
  for (const m of caen) {
    if (m.e) {
      estallido(m.p, m.r, m.e.v);
      if (m.e.vivo()) {
        tocado = 1;
        m.e.herir(k.dano);
      }
      continue;
    }
    const p = alPiso(m.p);
    if (m.g) {
      explotar(p, m.r, k.dano * 2, true, false, null, 1);
      continue;
    }
    // Los pequeños hacen daño y levantan polvo, sin cráter
    for (const o of l) if (o.p.distanceTo(p) - o.r < m.r * 1.5) o.herir(k.dano);
    const d = j.p.distanceTo(p) - j.r;
    if (d < m.r) herirJugador(0.25 * (1 - Math.max(0, d) / m.r));
    golpesM.push({ p, r: m.r, t: 0 });
    if (golpesM.length > MAXG) golpesM.shift();
    if (ruidoM <= 0) {
      ruidoM = 0.13;
      ruidoExplosion(d, m.r, p);
    }
    if (Math.random() < CHOQUES[grano()] / k.tasa) {
      const s = soplo(F_SUELO, p, m.r * 1.1, m.r * 1.5, 1.5 + Math.random() * 0.8);
      s.base = 1;
      s.h = 0;
      s.cal = 0.9;
      s.muere = 0.3;
      s.c.set(BD[act_].polvo).multiplyScalar(0.3);
    }
    // El polvo y las chispas, solo en unos 80 golpes por segundo
    if (Math.random() > 80 / k.tasa) continue;
    esquirlas(p, calm ? 1 : 4, 16, 0.5, '#ffb35c');
    if (Math.random() < 0.35) humo(p, m.r, 1.2, BD[act_].polvo);
  }
};
const moverFinales = dt => {
  if (mundoF != act_ || gus) return limpiarF();
  for (const b of [...bombas]) {
    if ((b.t += dt) < b.k.caida) continue;
    bombas.splice(bombas.indexOf(b), 1);
    detonar(alPiso(b.p), b.k);
  }
  for (const h of [...hongos]) {
    const k = h.c,
      radio = (h.t += dt) * k.velOnda;
    if (radio < k.onda + 60) {
      // El frente de la onda arrastra lo que va alcanzando
      for (const c of cuerpos) {
        const d = c.p.distanceTo(h.p);
        if (c.onda == h || d > radio || d > k.onda) continue;
        c.onda = h;
        const f = (90 * (1 - d / k.onda) ** 2 * Math.sqrt(h.k)) / (1 + c.r * 0.4);
        golpear(
          c,
          c.p.clone().addScaledVector(up(c.p), -c.r),
          c.p
            .clone()
            .sub(h.p)
            .normalize()
            .addScaledVector(up(c.p), 0.4)
            .multiplyScalar(f / c.im),
        );
      }
      for (const o of objetivos()) if (o.p.distanceTo(h.p) < Math.min(radio, k.onda)) o.herir(k.dano);
      const d = jugador().p.distanceTo(h.p);
      if (!h.dio && d < k.onda && d < radio) {
        h.dio = true;
        herirJugador(1.1 * (1 - d / k.onda));
        shake = 1;
        // Las grandes empujan la nave
        if (h.k > 10 && mode == 'nave' && !S.land)
          S.v.addScaledVector(S.p.clone().sub(h.p).normalize().addScaledVector(up(S.p), 0.4), 260 * (1 - d / k.onda));
      }
    }
    const lejos = jugador().p.distanceTo(h.p),
      cerca = Math.min(1, (1500 * h.k) / (lejos + 1));
    // Primero tiembla el suelo; el estruendo llega después, con la onda
    if (h.t < 3) shake = Math.max(shake, 0.18 * (1 - h.t / 3) * cerca);
    if (!h.sono && radio > lejos) {
      h.sono = true;
      if (cerca > 0.1) {
        shake = Math.max(shake, cerca);
        ruidoExplosion(lejos * 0.2, k.radio, h.p, true);
        barrido('sine', 62, 18, 7, 0.38 * cerca);
        barrido('triangle', 120, 24, 2.2, 0.16 * cerca);
      }
    }
    if (h.sono && radio > lejos && h.t - lejos / k.velOnda < 4)
      shake = Math.max(shake, 0.45 * cerca * (1 - (h.t - lejos / k.velOnda) / 4));
    // El frente levanta una cortina de polvo
    if (radio < k.onda * 1.15 && BD[act_].air > 0.05 && (h.fr -= dt) <= 0) {
      h.fr = 0.2;
      for (let i = 0; i < [0, 2, 4, 6][grano()]; i++) {
        const g = Math.random() * 6.283,
          dir = h.a.clone().multiplyScalar(Math.cos(g)).addScaledVector(h.b, Math.sin(g)),
          q = alPiso(h.p.clone().addScaledVector(dir, radio)),
          s = soplo(F_HUMO, q, 60, 190 + Math.random() * 90, 7 + Math.random() * 3, dir.multiplyScalar(k.velOnda * 0.35));
        s.p.addScaledVector(h.u, 25);
        s.h = 25;
        s.fre = 1.1;
        s.a = 0.5 * (1 - radio / k.onda / 1.5);
        s.muere = 0.15;
        s.g = Math.random() * 6.28;
        s.c.copy(h.col);
      }
    }
    if (h.t > DURA) hongos.splice(hongos.indexOf(h), 1);
  }
  moverMeteoros(dt);
  if (haz) {
    const k = COMBATE.finales.orbital,
      meta = puntoF().sub(haz.p),
      paso = (mode == 'pie' ? 80 : 450) * dt;
    if (meta.length() > paso) meta.setLength(paso);
    haz.p.copy(alPiso(haz.p.add(meta)));
    haz.t += dt;
    // Dura lo que se mantenga pulsado; un toque corto da poco más de un segundo
    if (!sostiene('orbital') && !key[ACCION.orbital] && haz.t > 1.4) haz.fin += dt;
    if (haz.fin > 0.4 || !puedeDisparar()) haz = null;
    else if (haz.t > 0.7) {
      const u = up(haz.p),
        eje = p => {
          const v = p.clone().sub(haz.p);
          return v.addScaledVector(u, -v.dot(u)).length();
        };
      shake = Math.max(shake, 0.4 * Math.min(1, 200 / (jugador().p.distanceTo(haz.p) + 1)));
      if ((haz.tic -= dt) <= 0) {
        haz.tic = 0.12;
        for (const o of objetivos()) if (eje(o.p) < k.radio * 1.3 + o.r) o.herir(k.dano);
        const j = jugador();
        if (eje(j.p) < k.radio * 0.8 + j.r) herirJugador(0.12);
        esquirlas(haz.p, 9, 22, 0.5, '#ffb35c');
        // Roca fundida que salta y una columna de humo negro
        const s = soplo(F_SUELO, haz.p, k.radio * (1.1 + Math.random() * 0.5), k.radio * 2, 0.9);
        s.base = s.cal = 1;
        s.h = 0;
        s.f0 = 3;
        s.c.setScalar(0.05);
        const h = soplo(
          F_HUMO,
          haz.p,
          k.radio * 0.9,
          k.radio * (3.4 + Math.random()),
          grano() ? 5.5 : 2.5,
          u.clone().multiplyScalar(26),
        );
        h.sube = 9;
        h.vi = 1;
        h.fre = 0.5;
        h.a = 0.75;
        h.muere = 0.2;
        h.nace = 0.1;
        h.g = Math.random() * 6.28;
        h.c.setScalar(0.05);
        luzDe(haz.p.clone().addScaledVector(u, k.radio * 1.5), k.radio, 0.3, 4, '#ff9a5a');
      }
      if ((haz.cr -= dt) <= 0 && !(haz.ult && haz.ult.distanceTo(haz.p) < k.radio * 0.7)) {
        haz.cr = 0.35;
        haz.ult = haz.p.clone();
        estallido(haz.p, k.radio * 0.6);
        crater(haz.p, k.radio);
        if (gh(u) > 0) huella(haz.p, k.radio * 2);
      }
    }
  }
};
// ---- Dibujo ----
const tender = (a, b, t, tau) => a + (b - a) * (1 - Math.exp(-Math.max(0, t) / tau)), // se acerca de a a b
  ade = V(0, 0, -1),
  pM = V(),
  baseH = new T.Matrix4(),
  ejeH = V(),
  solH = V(),
  dibujarHongo = i => {
    const m = mHongos[i],
      h = hongos.find(q => q.n == i),
      d = h ? h.p.distanceTo(C) : 0;
    m.visible = !!h && d < 3e5;
    if (!m.visible) return;
    const t = h.t,
      q = m.material.uniforms,
      e = (h.k / 4.64) * 1.3,
      aire = Math.min(1, BD[act_].air * 1.5),
      g = 1 - Math.exp(-t / 0.28),
      // El anillo crece y sube cada vez más despacio
      b = (0.1 + 0.3 * g + 0.2 * (1 - Math.exp(-Math.max(0, t - 1) / 17))) * e,
      a = tender(0.02, 0.86, t - 1.6, 23) * e,
      y = (0.12 + 0.24 * g) * e + tender(0, 2.55, t - 0.8, 24) * e * (0.25 + 0.75 * aire),
      rb = tender(0.3, 2.35, t - 0.4, 15) * e,
      hb = tender(0.03, 0.27, t - 0.3, 9) * e,
      // Sin aire que la sujete, la nube se abre y se pierde enseguida
      vida = Math.max(ss(DURA * 0.66, DURA, t), (1 - aire) * ss(4, 24, t)),
      calor = Math.max(1.55 * Math.exp(-((t / 11) ** 1.3)), 0.82 * Math.exp(-t / 17)),
      rw = (h.c.velOnda * t) / 1000,
      cond = aire * ss(0.9, 1.9, t) * (1 - ss(3.2, 6.6, t)),
      viento = (0.008 * t * aire * (1 + 2 * WX.g)) ** 1.1,
      R_ = Math.max(a + b * 1.5 + viento * 1.7, rb * 1.36, cond > 0 ? rw : 0),
      H_ = Math.max(y + b * 1.6, cond > 0 ? rw : 0);
    ejeH.crossVectors(h.a, h.u);
    baseH.makeBasis(h.a, h.u, ejeH);
    q.M.value.setFromMatrix4(baseH);
    m.quaternion.setFromRotationMatrix(baseH);
    m.position.subVectors(h.p, C).addScaledVector(h.u, H_ * 500);
    m.scale.set(R_ * 2000, H_ * 1000 + 160, R_ * 2000);
    const r = solH.subVectors(C, h.p).multiplyScalar(0.001);
    q.ro.value.set(r.dot(h.a), r.dot(h.u), r.dot(ejeH));
    q.so.value.set(sun.dot(h.a), sun.dot(h.u), sun.dot(ejeH));
    q.f1.value.set(y, a, b, (0.07 + tender(0, 0.13, t, 7)) * e);
    q.f2.value.set(rb, hb, calor, vida);
    if (vida > 0.97) m.visible = false;
    q.f3.value.set(1.4 * Math.log(1 + t * 0.55), viento, rw, cond);
    q.f4.value.set(
      tender(0, 3.4, t, 26) * e,
      h.sem,
      7 * Math.exp(-t * 2.4),
      2.1 * aire * ss(8, 16, t) * (1 - 0.7 * ss(40, 70, t)),
    );
    q.pol.value.fromArray(h.pol);
    q.tie.value = ss(5, 45, t);
    const n = Math.min(3, hongos.length);
    q.pasos.value = [20, 38, 56, 84][grano()] / (1 + 0.25 * (n - 1));
    q.luzN.value = [1, 3, 4, 5][grano()];
    q.pixN.value = (128 * Math.tan((cam.fov * Math.PI) / 360)) / ren.domElement.height;
  };
modulo({
  simular: moverFinales,
  dibujar(dt, t) {
    const k = COMBATE.finales;
    mBombas.forEach((m, i) => {
      const b = bombas[i];
      m.visible = !!b;
      if (!b) return;
      const u = up(b.p),
        e = b.k.radio / 90;
      m.position
        .copy(b.p)
        .addScaledVector(u, 1400 * Math.sqrt(e) * (1 - b.t / b.k.caida))
        .sub(C);
      m.scale.setScalar(6 * e);
      m.quaternion.setFromUnitVectors(ade, pM.copy(u).negate());
      // Cae envuelta en plasma
      const { x, y, z } = m.position;
      rayasM.pon(x, y, z, u.x * 420, u.y * 420, u.z * 420, 5 * e, 5, 2.6, 1.1);
    });
    let nG = 0;
    for (const m of lluvia) {
      pM.lerpVectors(m.o, m.p, m.t / m.dur).sub(C);
      // Se encienden al entrar en el aire denso, cada uno a su altura
      const az = (m.r * 7.13) % 1,
        f = m.e ? 1 : Math.min(1, Math.max(0, m.t - az * 0.75) * 2.6),
        l = -(m.g ? 9 * m.r : 150 + m.r * 9 * (0.6 + az)) * f,
        b = (0.9 + 1.7 * ((az * 9) % 1)) * f;
      if (f <= 0) continue;
      rayasM.pon(pM.x, pM.y, pM.z, m.d.x * l, m.d.y * l, m.d.z * l, m.r * (m.g ? 0.42 : 0.2), b, b * 0.45, b * 0.12);
      if (!m.g || nG >= GRANDES) continue;
      mE.compose(pM, qE.setFromUnitVectors(ade, m.d), vE.setScalar(m.r * 0.4));
      for (const q of mMeteoros) q.setMatrixAt(nG, mE);
      nG++;
    }
    rayasM.fin();
    for (const q of mMeteoros) {
      q.count = nG;
      q.visible = nG > 0;
      if (nG) q.instanceMatrix.needsUpdate = true;
    }
    let nF = 0;
    for (const g of golpesM) {
      if ((g.t += play ? dt : 0) >= 0.45) continue;
      golpesM[nF++] = g;
      const f = (1 - g.t / 0.45) ** 3 * 9;
      pM.subVectors(g.p, C);
      rayasG.pon(pM.x, pM.y, pM.z, 0, 0, 0, g.r * (0.35 + g.t * 1.2), f, f * 0.55, f * 0.22);
    }
    golpesM.length = nF;
    rayasG.fin();
    mHaz.visible = !!haz;
    if (haz) {
      // Primero un hilo de luz que marca el sitio y después toda la potencia
      const q = mHaz.material.uniforms,
        f = ss(0.5, 0.9, haz.t) * (1 - haz.fin / 0.4);
      q.p.value.subVectors(haz.p, C);
      q.u.value.copy(up(haz.p));
      q.r.value = 0.5 + k.orbital.radio * 0.75 * f * (1 + (calm ? 0 : 0.06 * Math.sin(t * 45)));
      q.f.value = 0.25 + 0.75 * f;
    }
    for (const i of [0, 1, 2]) dibujarHongo(i);
    pintarVolumenes();
    // La onda de la última bomba barre las nubes, que se cierran cuando el hongo se deshace
    const u = hongos[hongos.length - 1];
    if (u)
      U.hue.value.set(
        u.p.x / 1000,
        u.p.y / 1000,
        u.p.z / 1000,
        1.5 * u.k ** 0.5 * (1 - Math.exp(-u.t / 5)) * (1 - ss(DURA * 0.6, DURA, u.t)),
      );
    else U.hue.value.w = 0;
    if (play) destello = Math.max(0, destello - dt * 0.7);
    $('destello').style.opacity = calm ? destello * 0.25 : destello;
    const b = bombas[0];
    if (b && ready) mark(marcaF, b.p, 'Impacto en ' + Math.ceil(b.k.caida - b.t) + ' s');
    else marcaF.hidden = true;
  },
  // Teclas directas, sin elegir el arma antes
  accion(c) {
    const k = ['meteoros', 'orbital'].find(f => ACCION[f] == c);
    if (!k) return;
    if (puedeDisparar()) dispararFinal(k);
    else toast(cru || gus ? 'No se puede disparar durante el viaje' : 'Despega para usar las armas de la nave');
  },
  reiniciar: limpiarF,
});
