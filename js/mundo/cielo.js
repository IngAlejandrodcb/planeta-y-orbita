// CIELO: atmósfera, estrellas, sol, planetas lejanos y auroras. Las nubes están en mundo/nubes.js.
const fsq = new T.BufferGeometry();
fsq.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const full = (fs, o) => {
  const m = new T.Mesh(
    fsq,
    new T.ShaderMaterial({
      uniforms: U,
      vertexShader:
        ld +
        `varying vec2 xy;void main(){xy=position.xy;gl_Position=vec4(position.xy,0.,1.);
#include <logdepthbuf_vertex>
}`,
      fragmentShader: lf + atm + 'varying vec2 xy;uniform mat4 ip;uniform vec3 cz;' + fs,
      ...o,
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return m;
};
const ray =
  'vec4 w_=ip*vec4(xy,1.,1.);vec3 d=normalize(w_.xyz);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up)),ms=dot(d,sun);';
// Imágenes que la tarjeta gráfica calcula una sola vez: ruidos, Vía Láctea y mapas del tiempo de las nubes
const pintarN = ren.render.bind(ren);
const lienzoN = (fs, un) => {
    const m = new T.Mesh(
      fsq,
      new T.ShaderMaterial({
        uniforms: un,
        vertexShader: 'varying vec2 xy;void main(){xy=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'varying vec2 xy;' + fs,
        depthTest: false,
        depthWrite: false,
      }),
    );
    m.frustumCulled = false;
    const s = new T.Scene();
    s.add(m);
    return { s, u: un };
  },
  camN = new T.Camera();
// Ruidos que se repiten cada "per" celdas
const glRuido = `
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 az(ivec3 p,int per){if(per>0)p=((p%per)+per)%per;return vec3(pcg(uvec3(p+4096))&0xffffu)/65535.;}
float gd(ivec3 i,vec3 f,int per){return dot(normalize(az(i,per)*2.-1.+1e-4),f);}
float pe(vec3 p,int per){vec3 fl=floor(p),f=p-fl,u=f*f*f*(f*(f*6.-15.)+10.);ivec3 i=ivec3(fl);ivec2 o=ivec2(0,1);
return mix(mix(mix(gd(i,f,per),gd(i+o.yxx,f-vec3(o.yxx),per),u.x),mix(gd(i+o.xyx,f-vec3(o.xyx),per),gd(i+o.yyx,f-vec3(o.yyx),per),u.x),u.y),mix(mix(gd(i+o.xxy,f-vec3(o.xxy),per),gd(i+o.yxy,f-vec3(o.yxy),per),u.x),mix(gd(i+o.xyy,f-vec3(o.xyy),per),gd(i+1,f-1.,per),u.x),u.y),u.z);}
float wo(vec3 p,int per){vec3 fl=floor(p),f=p-fl;ivec3 i=ivec3(fl);float m=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ivec3 o=ivec3(x,y,z);vec3 r=vec3(o)+az(i+o,per)-f;m=min(m,dot(r,r));}return 1.-min(sqrt(m),1.);}
`;
const glCara =
  'uniform int cara;vec3 rayoCara(vec2 t){return normalize(cara==0?vec3(1,-t.y,-t.x):cara==1?vec3(-1,-t.y,t.x):cara==2?vec3(t.x,1,t.y):cara==3?vec3(t.x,-1,-t.y):cara==4?vec3(t.x,-t.y,1):vec3(-t.x,-t.y,-1));}';
// Vía Láctea: disco con el centro más brillante y cálido, nubes de estrellas y vetas de polvo oscuro. Se guarda la raíz para no perder los tonos oscuros
const VIA = { n: V(0.3, 0.8, -0.5).normalize(), c: V(0.75, -0.02, 0.42) }; // perpendicular al disco y dirección del centro
VIA.c.addScaledVector(VIA.n, -VIA.c.dot(VIA.n)).normalize();
const viaN = new T.WebGLCubeRenderTarget(512, {
  depthBuffer: false,
  generateMipmaps: true,
  minFilter: T.LinearMipmapLinearFilter,
  magFilter: T.LinearFilter,
});
{
  const p = lienzoN(
    glRuido +
      glCara +
      `uniform vec3 n,c;float fb(vec3 p,int k,float g){float s=0.,a=.5;for(int i=0;i<k;i++){s+=a*pe(p+float(i)*13.1,0);p=p*2.07;a*=g;}return s;}
void main(){vec3 d=rayoCara(xy),w=vec3(fb(d*3.,4,.5),fb(d*3.+20.,4,.5),fb(d*3.+40.,4,.5));float l=dot(d,n)+w.x*.05,ce=dot(d,c),q=smoothstep(-1.,1.,ce);
float nu=.5+fb(d*7.+w,6,.6)*1.5,disco=exp(-abs(l)*mix(15.,8.,q))*mix(.45,1.,q*q),bul=exp(-(l*l*26.+(1.-ce)*7.));
// Polvo: una veta que parte el disco por la mitad y ramas que salen de ella
float ra=abs(l+.02+w.y*.10),ve=smoothstep(.085,.0,ra+fb(d*9.+w*2.,6,.62)*.16),hi=smoothstep(.08,.42,fb(d*5.+w*1.5+9.,7,.64)+.12*exp(-l*l*90.))*exp(-l*l*40.);
float pol=clamp(ve*mix(.5,.93,q)+hi*.75,0.,.95);vec3 o=(mix(vec3(.62,.74,1.),vec3(1.,.82,.58),clamp(bul*1.4+q*q*.45,0.,1.))*(disco*nu*.55+bul*(.6+.5*nu)))*mix(vec3(1),vec3(.13,.095,.075),pol);
// Grano: cúmulos de estrellas sin resolver, y alguna nebulosa rosada
float gr=pow(max(wo(d*90.,0),0.),7.)*.9+pow(max(wo(d*190.+7.,0),0.),8.)*.8;o*=.72+gr*1.1;o+=vec3(1.,.28,.36)*pow(max(pe(d*11.+33.,0)*1.7,0.),5.)*disco*1.1*(1.-pol);
o+=vec3(.5,.62,1.)*.012;gl_FragColor=vec4(sqrt(clamp(o,0.,1.)),1.);}`,
    { cara: { value: 0 }, n: { value: VIA.n }, c: { value: VIA.c } },
  );
  for (let i = 0; i < 6; i++) {
    p.u.cara.value = i;
    ren.setRenderTarget(viaN, i);
    pintarN(p.s, camN);
  }
  ren.setRenderTarget(null);
  p.s.children[0].material.dispose();
}
Object.assign(U, {
  via: { value: viaN.texture },
  gir: { value: new T.Matrix3() }, // orientación del cielo de estrellas de cada sistema
  otr: { value: [0, 1, 2].map(() => new T.Vector4(0, 1, 0, 2)) }, // los otros mundos: dirección y coseno de su radio aparente
  sol: { value: 0.0047 }, // radio aparente de la estrella, en radianes
  alto: { value: 720 }, // píxeles de alto de la imagen
  par: { value: calm ? 0 : 1 }, // parpadeo de las estrellas
  pasC: { value: 18 }, // pasos de cada rayo por el aire
});
// Fondo de estrellas para los rayos que curva el agujero negro; en los demás sistemas son puntos (más abajo)
const glEstrellas = `uniform float sol;uniform vec4 bh,otr[3];uniform vec3 bn;uniform mat3 gir;uniform samplerCube via;
vec3 lactea(vec3 d){vec3 c=textureCube(via,d*gir).rgb;return c*c*.6;}
vec3 estrellas(vec3 d){vec3 o=textureLod(via,d*gir,0.).rgb;o*=o*.8;for(int i=0;i<2;i++){float e=i<1?170.:330.;vec3 q=d*e,c=floor(q);float r=h3(c+400.+float(i)*50.);if(r>(i<1?.985:.97))o+=exp(-dot(q-c-.5,q-c-.5)*(i<1?70.:40.))*(.3+9.*pow(fract(r*991.),9.))*mix(vec3(.6,.75,1),vec3(1,.8,.6),fract(r*77.));}return o;}
// Agujero negro: sigue cada rayo de luz mientras la gravedad lo curva y suma el disco de gas que atraviesa. Unidad: radio del horizonte
vec3 agujero(vec3 d,float ve){vec3 p=-bh.xyz,v=d;float b=dot(p,d),q=dot(p,p)-b*b,r=length(p);if(r>18.&&(b>0.||q>324.)){if(b<0.)v=normalize(d-(p-d*b)*2./q);return estrellas(v)*ve;}
if(r>18.)p+=d*(-b-sqrt(324.-q));vec3 o=vec3(0),hv=cross(p,v);float h2=dot(hv,hv),tr=1.;bool cae=false;
for(int i=0;i<130;i++){r=length(p);if(r<1.){cae=true;break;}if(r>18.5&&dot(p,v)>0.)break;float s=clamp(r*.11,.02,1.4);vec3 a=-1.5*h2*p/(r*r*r*r*r);v+=a*s;vec3 n=p+v*s;float y0=dot(p,bn),y1=dot(n,bn);
if(y0*y1<0.){vec3 x=mix(p,n,y0/(y0-y1));float k=length(x);if(k>2.2&&k<12.5){vec3 g=cross(bn,x)/k;float an=atan(dot(x,cross(bn,vec3(1,0,0))),dot(x,vec3(1,0,0))),w=an+tm*3./pow(k,1.5);
float z=vn(vec3(cos(w)*3.+9.,sin(w)*3.+9.,k*3.4+5.),0.)*.6+vn(vec3(cos(w)*8.+20.,sin(w)*8.+20.,k*11.),0.)*.4,den=smoothstep(2.2,3.1,k)*smoothstep(12.5,6.,k)*(.35+1.25*z);
float be=sqrt(.5/k),do_=1./(1.+be*dot(g,normalize(v)))*sqrt(1.-1./k);vec3 ca=mix(vec3(1.,.32,.07),vec3(1.,.86,.66),clamp(pow(3./k,1.1)*do_*1.05,0.,1.));o+=tr*ca*den*pow(do_,3.)*(6.5-2.5*smoothstep(25.,6.,length(bh.xyz)))*pow(3./k,1.6);tr*=1.-min(den*.85,.93);}}
p=n;}if(!cae)o+=tr*estrellas(normalize(v))*ve;return o;}
`;
// El cielo se dibuja después de lo sólido y solo donde no hay nada delante
full(
  glEstrellas +
    `uniform int pasC;void main(){${ray}vec3 col=vec3(0);vec2 g=shell(b,s,0.),k=shell(b,s,90.);bool hit=g.x>0.&&g.x<1e8;
if(!hit){float day=smoothstep(-.16,.0,dot(Up,sun))*exp(-H/8.5)*min(1.,ar*3.),no=exp(-day*50.);if(bh.w>.5)col=agujero(d,no);else{float li=1.;for(int i=0;i<3;i++)li*=step(dot(d,otr[i].xyz),otr[i].w);
col=lactea(d)*no*li;
// Sol: el borde es más oscuro y rojizo que el centro, y el aire lo aplasta cerca del horizonte
vec3 q=d-sun;q+=Up*dot(q,Up)*.22*smoothstep(.12,0.,dot(sun,Up))*min(ar,1.)*exp(-H/8.5);float r=length(q)/sol,w=fwidth(r);if(ms>.9&&r<1.+w)col+=vec3(1,.97,.93)*solc*300.*li*smoothstep(1.+w,1.-w,r)*(1.-vec3(.42,.55,.7)*(1.-sqrt(max(1.-r*r,0.))));
col+=vec3(1,.95,.88)*solc*.5*pow(max(ms,0.),1500.)*li;}}else col=vec3(.01,.02,.03);
if(k.y>0.&&ar*af>0.){vec3 e;vec3 i=scat(d,b,max(k.x,0.),hit?g.x:k.y,pasC,e);col=col*e+i;if(!hit&&bh.w<.5)col+=NOCHE*min(ar,1.)*exp(-H/120.);}gl_FragColor=vec4(mix(tone(col),ds.rgb,clamp(sk*(1.-.3*max(dot(d,Up),0.)),0.,1.)),1.);}`,
  {
    vertexShader: 'varying vec2 xy;void main(){xy=position.xy;gl_Position=vec4(position.xy,.9999,1.);}',
    depthWrite: false,
  },
).renderOrder = 10;
// Estrellas: puntos de un par de píxeles con el brillo y el color de las reales: muy pocas brillantes y miles apenas visibles, más juntas en la Vía Láctea
const NE = 14000,
  puntosE = new T.BufferGeometry();
{
  const a = new Float32Array(NE * 3),
    c = new Float32Array(NE * 3);
  let n = 1;
  // Azar propio, para que el cielo sea siempre el mismo
  const az = () => (n = (n * 48271) % 2147483647) / 2147483647,
    lado = V().crossVectors(VIA.n, VIA.c),
    d = V();
  for (let i = 0; i < NE; i++) {
    const o = i * 3;
    if (i % 5 < 2) {
      const l = (az() + az() - 1) * Math.PI,
        b = (az() + az() + az() - 1.5) * 0.28;
      d.copy(VIA.c)
        .multiplyScalar(Math.cos(l) * Math.cos(b))
        .addScaledVector(lado, Math.sin(l) * Math.cos(b))
        .addScaledVector(VIA.n, Math.sin(b));
    } else {
      const y = az() * 2 - 1,
        l = az() * 6.2832,
        r = Math.sqrt(1 - y * y);
      d.set(r * Math.cos(l), y, r * Math.sin(l));
    }
    d.toArray(a, o);
    // Magnitud: cada unidad más débil hay unas tres veces más estrellas
    const m = Math.max(-1.4, 6.8 + 2.05 * Math.log10(az() + 1e-5)),
      f = 3 * 10 ** (-0.4 * (m - 2)) + 0.075,
      t = az();
    c[o] = f * (t < 0.3 ? 0.62 + t : 1);
    c[o + 1] = f * (t < 0.3 ? 0.78 + t * 0.5 : t < 0.7 ? 0.97 : 0.97 - (t - 0.7) * 0.9);
    c[o + 2] = f * (t < 0.55 ? 1 : 1 - (t - 0.55) * 1.25);
  }
  puntosE.setAttribute('position', new T.BufferAttribute(a, 3));
  puntosE.setAttribute('color', new T.BufferAttribute(c, 3));
}
const estrellasP = new T.Points(
  puntosE,
  new T.ShaderMaterial({
    uniforms: U,
    vertexShader:
      atm +
      `uniform mat3 gir;uniform float alto,par;uniform vec4 otr[3];attribute vec3 color;varying vec3 co;void main(){vec3 d=gir*position;float f=max(color.r,color.b),c=dot(d,Up),day=smoothstep(-.16,0.,dot(Up,sun))*exp(-H/8.5)*min(1.,ar*3.);
co=color*exp(-day*50.);if(H<60.)co*=lightT(H,c)/solc*(1.+par*.45*sin(tm*(7.+9.*fract(position.x*91.))+position.y*400.)*min(ar,1.)*smoothstep(.75,.05,c)*exp(-H/8.5));for(int i=0;i<3;i++)co*=step(dot(d,otr[i].xyz),otr[i].w);
gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);gl_Position.z=gl_Position.w;float p=max(alto/720.,.8);gl_PointSize=p*(2.3+1.5*smoothstep(.2,8.,f));if(max(co.r,co.b)<.004)gl_Position=vec4(0,0,2,1);}`,
    fragmentShader:
      'uniform float sk;varying vec3 co;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;gl_FragColor=vec4(co*exp(-r*3.2)*(1.-r)*(1.-sk),1.);}',
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
);
estrellasP.frustumCulled = false;
estrellasP.renderOrder = -8;
scene.add(estrellasP);
// Los mundos muy lejanos son puntos redondos, no cuadrados
{
  const n = 32,
    a = new Uint8Array(n * n * 4).fill(255);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n) - 15.5, ((i / n) | 0) - 15.5) / 15.5;
    a[i * 4 + 3] = 255 * Math.exp(-r * r * 5) * Math.max(0, 1 - r * r);
  }
  const t = new T.DataTexture(a, n, n);
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  dots.forEach(m => {
    m.material.map = t;
    m.material.size = 7;
  });
}
const aurora = full(
  `void main(){${ray}vec3 col=vec3(0);float t0=0.,j=h3(vec3(gl_FragCoord.xy,1.));
for(int i=0;i<18;i++){float a=(float(i)+j)/18.,h=95.+a*150.;vec2 k=shell(b,s,h);float t=H>h?k.x:k.y;if(t<=0.||t>1e8)continue;if(H<h){vec2 g=shell(b,s,0.);if(g.x>0.&&g.x<1e8)continue;}
vec3 u=(cp+d*t)/(R+h);float nt=smoothstep(.03,-.1,dot(u,sun));if(nt<=0.)continue;vec3 p=u*R,q=vec3(p.x/520.,p.y/95.,p.z/520.);q.y+=2.6*(vn(p/330.+vec3(50.,tm*.01,0.),0.)-.5)+.55*(vn(p/70.+vec3(20.,0.,tm*.03),0.)-.5);
float n=vn(q+vec3(90.,tm*.008,30.),0.),r=pow(1.-min(abs(n-.5)*2.2,1.),7.),st=.35+.65*vn(vec3(p.x/9.,p.y/60.,p.z/9.)+vec3(200.+tm*.25),0.);r*=st*smoothstep(.22,.55,vn(p/420.+300.,0.))*smoothstep(-.8,-.3,dot(u,sun));
vec3 c=mix(vec3(.08,1.,.42),vec3(.5,.16,.95),smoothstep(.25,.95,a))*mix(1.,.28,a)*smoothstep(0.,.06,a);col+=c*r*nt;t0=t;}
if(t0<=0.)discard;col*=(H<90.?smoothstep(.0,.16,dot(d,Up)):1.)*mix(.42,.13,smoothstep(100.,900.,H))*(1.-smoothstep(2e4,5e4,H));gl_FragDepth=log2(1.+t0*1000.*max(dot(d,cz),.001))*logDepthBufFC*.5;gl_FragColor=vec4(pow(1.-exp(-col*1.6),vec3(2.2))*1.15*(1.-sk),1.);}`,
  { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
);
aurora.renderOrder = 4;
aurora.visible = false;
// Datos del cielo que cambian en cada fotograma
let sisCielo = -1;
const haciaM = V(),
  colocarCielo = () => {
    const s = BD[act_].sis;
    if (s != sisCielo) {
      sisCielo = s;
      U.gir.value.setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(s * 1.3, s * 2.1, 0)));
      U.sol.value = SISTEMAS[s].sol || 0.0047;
    }
    U.alto.value = ren.domElement.height;
    U.pasC.value = calidad().nubes ? 18 : 12;
    // El aire del mundo se ve hasta la misma distancia que el de su superficie
    U.af.value = 1 - ss(1.5e8, 4e8, C.length() - R);
    estrellasP.visible = U.bh.value.w < 0.5;
    let i = 0;
    for (let b = 0; b < BD.length && i < 3; b++) {
      if (b == act_ || BD[b].sis != s) continue;
      const m = haciaM.subVectors(BP[b], BP[act_]).sub(C),
        d = m.length();
      m.divideScalar(d);
      U.otr.value[i++].set(m.x, m.y, m.z, d > BD[b].R ? Math.sqrt(1 - (BD[b].R / d) ** 2) : 2);
    }
    while (i < 3) U.otr.value[i++].w = 2;
  };
modulo({ dibujar: colocarCielo });
