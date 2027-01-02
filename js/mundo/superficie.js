// SUPERFICIE: malla del terreno con niveles de detalle (quadtree por mundo, generado en workers).
// Capas de datos/texturas.js que usa cada suelo: llano, pendiente, orilla y cumbre (-1 = ninguna)
const CAPAS = { pradera: [0, 1, 2, 3], arena: [2, 1, -1, -1], nieve: [3, 1, -1, -1], regolito: [4, 1, -1, -1] };
// Sombra del sol, de 0 a 1. El mapa m tiene de dos a tres zonas, cada vez más grandes (ver nucleo/luz.js); c es el punto en la primera.
// Cerca, el borde es nítido junto al objeto y se difumina con la distancia a lo que tapa el sol, como en la realidad.
// scas[0]: número de zonas, medio lado de la primera en metros, fondo en metros y muestras · scas[1 y 2]: paso de la primera zona a las otras
// La sombra solo se desvanece en el borde de la última zona
const glCascada = `
float leeSombra(sampler2D m,vec2 p,float col){return unpackRGBAToDepth(texture2D(m,vec2((col+clamp(p.x,.002,.998))/scas[0].x,p.y)));}
float cascada(sampler2D m,vec3 c){float ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),a=scas[0].y,col=1.;vec3 q=c;
vec2 b=abs(q.xy-.5)*2.;float f=max(b.x,b.y)+ru*.1;
if(f<1.)f=0.;else{bool tres=scas[0].x>2.5;q=vec3(c.xy*scas[1].x+scas[1].yz,c.z+scas[1].w);a=scas[0].y/scas[1].x;col=0.;b=abs(q.xy-.5)*2.;f=max(b.x,b.y)+(tres?ru*.1:0.);
if(tres){if(f<1.)f=0.;else{q=vec3(c.xy*scas[2].x+scas[2].yz,c.z+scas[2].w);a=scas[0].y/scas[2].x;col=2.;b=abs(q.xy-.5)*2.;f=max(b.x,b.y);}}}
if(f>=1.||q.z>=1.)return 1.;
float tx=1./float(textureSize(m,0).y),r=1.4*tx,n=0.,z=0.,t;q.z-=(2.5*a*tx+.012)/scas[0].z;
if(col<1.5){float rb=max(.4/(2.*a),3.*tx);
for(int i=0;i<7;i++){float k=(float(i)+ru)/7.,g=float(i)*2.39996+ru*6.2832;t=leeSombra(m,q.xy+vec2(cos(g),sin(g))*k*rb,col);if(t<q.z){z+=t;n+=1.;}}
if(n<.5)return 1.;r=clamp((q.z-z/n)*scas[0].z*.0095/(2.*a),r,rb);}
float s=0.;for(int i=0;i<16;i++){if(float(i)>=scas[0].w)break;float g=float(i)*2.39996+ru*6.2832;s+=step(q.z,leeSombra(m,q.xy+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/scas[0].w)*r,col));}
return mix(s/scas[0].w,1.,smoothstep(.8,1.,f));}
`;
// Sombras de objetos sobre el suelo. p: punto respecto a la cámara en metros · n: normal
const glSombra =
  `
#include <packing>
uniform sampler2D smap;uniform mat4 smat;uniform float son;uniform vec4 scas[4];` +
  glCascada +
  `float sombra(vec3 p,vec3 n){return cascada(smap,(smat*vec4(p+n*.03,1.)).xyz);}`;
const tms = BD.map(
  (_, i) =>
    new T.ShaderMaterial({
      uniforms: {
        ...U,
        ...own(i),
        off: { value: V() },
        tc: { value: texColor },
        tf: { value: texForma },
        capas: { value: new T.Vector4(...CAPAS[BD[i].suelo]) },
      },
      side: T.DoubleSide,
      vertexShader:
        ld +
        atm +
        `attribute vec4 col;attribute float som;uniform vec3 off;centroid varying float vs_;centroid varying vec4 vc;centroid varying vec3 vn_,ex,ins;varying vec3 vp,vo;
void main(){vec4 w=modelMatrix*vec4(position,1.);vp=w.xyz;vo=position+off;vn_=normal;vc=col;vs_=som;vec3 k=w.xyz*.001;float t=length(k);vec3 d=k/max(t,1e-6);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up));vec2 q=shell(b,s,90.);
ex=vec3(1);ins=q.y>0.&&ar*af>0.?scat(d,b,max(q.x,0.),min(t,q.y),10,ex):vec3(0);gl_Position=projectionMatrix*viewMatrix*w;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        atm +
        glSombra +
        `precision highp sampler2DArray;uniform sampler2DArray tc,tf;uniform float cal;uniform vec4 capas;uniform vec4 sh[2];uniform float lamp,fa;centroid varying float vs_;centroid varying vec4 vc;centroid varying vec3 vn_,ex,ins;varying vec3 vp,vo;
vec3 pX,pY,w3;
// Textura proyectada por los tres ejes. g: color (rgb) y altura (a); o: inclinación
void capa(float L,float e,float con,inout vec4 g,inout vec3 o){g=vec4(0);o=vec3(0);vec3 p=vo*e,a=pX*e,b=pY*e;
#define EJE(W,s,Q) if(W>.03){vec4 f=textureGrad(tf,vec3(p.s,L),a.s,b.s);vec2 m=(f.xy*2.-1.)*vec2(1.,-1.)*W;g.a+=f.b*W;o+=Q;if(con>.5){vec3 c=textureGrad(tc,vec3(p.s,L),a.s,b.s).rgb;g.rgb+=c*c*2.*W;}}
EJE(w3.x,yz,vec3(0.,m))
EJE(w3.y,xz,vec3(m.x,0.,m.y))
EJE(w3.z,xy,vec3(m,0.))
}
vec3 cielo(vec3 r,vec3 up){float c=max(dot(r,up),.02);vec3 q=normalize(r+up*(c-dot(r,up))),e;float b=(R+H)*dot(q,Up),s=(R+H)*length(q-Up*dot(q,Up));vec2 k=shell(b,s,90.);return ar*af>0.&&k.y>0.?scat(q,b,max(k.x,0.),k.y,5,e):vec3(0);}
` +
        glAgua +
        `void main(){
#include <logdepthbuf_fragment>
float t=length(vp);vec3 d=vp/t,up=normalize(vp*.001+Up*(R+H)),n=normalize(vn_);vec3 a=vc.rgb;float mu=dot(up,sun),ao=1.,ru=.9;
pX=dFdx(vo);pY=dFdy(vo);
vec3 li=lightT(max(vc.a*.001,0.),mu)*20.*smoothstep(-.05,.06,mu),am=vec3(.35,.5,.8)*1.5*smoothstep(-.2,.3,mu)*mix(.04,1.,min(ar*1.3,1.))*mix(vec3(1),solc,.5)+vec3(.012,.016,.028)+vec3(.02,.1,.06)*au;
float sd=vs_;if(son>.5)sd*=sombra(vp,n);else for(int i=0;i<2;i++){vec3 q=sh[i].xyz-vp;float al=dot(q,sun);if(al>-.5&&al<60.)sd*=1.-.8*smoothstep(sh[i].w,sh[i].w*.55,length(q-sun*al));}
sd*=nubeS(vp*.001);
if(vc.a>0.){
if(t<(cal>.5?80000.:110.)){float kl=cal*smoothstep(150.,900.,t)*(1.-smoothstep(3e4,8e4,t)),km=cal*(1.-smoothstep(900.,4000.,t)),kn=1.-smoothstep(25.,110.,t);w3=pow(abs(n),vec3(5.));w3/=w3.x+w3.y+w3.z;
float az=vn(vo/8.,128.)-.5,az2=vn(vo,1024.)-.5,sl=1.-dot(n,up),L=capas.x;
if(capas.z>=0.&&vc.a<11.+az*14.+az2*5.)L=capas.z;if(capas.w>=0.&&vc.b>.42+az*.4)L=capas.w;
float kr=smoothstep(.09,.2,sl+az*.07+az2*.05);
vec4 g=vec4(1,1,1,.5),h=g;vec3 o=vec3(0),q=o,gr=vec3(1);float al=.5;vec3 off_=vec3(0);
if(kr<.99||cal<.5){if(kn>0.){capa(L,.25,1.,g,o);gr=mix(gr,g.rgb,kn);al=mix(al,g.a,kn);off_+=o*kn*1.1;}if(km>0.)capa(L,.03125,0.,h,q);gr*=mix(1.,.45+1.1*h.a,km*.8);off_+=q*km*.9;}
if(kr>.01&&cal>.5){vec3 g2=vec3(1),f2=vec3(0);float a2=.5;if(kn>0.){capa(capas.y,.25,1.,g,o);g2=mix(g2,g.rgb,kn);a2=mix(a2,g.a,kn);f2+=o*kn*1.6;}if(km>0.)capa(capas.y,.03125,0.,h,q);g2*=mix(1.,.3+1.4*h.a,km);f2+=q*km*1.8;
float m=smoothstep(.3,.7,kr+(a2-al)*.5);gr=mix(gr,g2,m);al=mix(al,a2,m);off_=mix(off_,f2,m);}
if(kl>0.){capa(kr>.5?capas.y:L,.00390625,0.,h,q);gr*=mix(1.,.45+1.1*h.a,kl*.7);off_+=q*kl*.8;}
a*=gr*(1.+az*.35*km+az2*.25*kn);n=normalize(n+off_);ao=mix(1.,smoothstep(-.1,.75,al)*.55+.5,max(kn,km*.5));ru=.95-.25*al;}
float hum=1.-smoothstep(0.,2.5,vc.a);a*=mix(1.,.5,hum);ru=mix(ru,.35,hum);
vec3 hv=normalize(sun-d);float nl=max(dot(n,sun),0.),nh=max(dot(n,hv),0.),r2=ru*ru*ru*ru,dd=nh*nh*(r2-1.)+1.,sp_=min(r2/(3.14*dd*dd),8.)*(.03+.97*pow(1.-clamp(dot(hv,sun),0.,1.),5.))*.25;
if(ar<.05)nl=mix(nl,pow(nl,.7),.6);
vec3 reb=a*li*max(mu,0.)*.06*(1.-dot(n,up)*.5);
vec3 c=(a*(li*nl*sd+am*ao*(.65+.35*dot(n,up))+vec3(1.,.93,.8)*lamp*9.*exp(-t/45.))+reb*a*3.)/3.14+li*sp_*nl*sd+am*hum*.04;gl_FragColor=vec4(dst(tone(c*ex+ins),t,fa),1.);}
else gl_FragColor=vec4(dst(tone(agua(d,t,up,li,am,mu,sd,a,-vc.a)*ex+ins),t,fa),1.);}`,
    }),
);
const M = N + 3,
  ix = [];
for (let y = 0; y < M - 1; y++)
  for (let x = 0; x < M - 1; x++) {
    const a = y * M + x;
    ix.push(a, a + 1, a + M, a + 1, a + M + 1, a + M);
  }
const IDX = new T.BufferAttribute(new Uint16Array(ix), 1);
let ws = [],
  fly = 0,
  sucios = [], // trozos que hay que volver a generar porque un cráter los cambió
  jobs = new Map(),
  jid = 0;
const got = (n, r) => {
  const g = new T.BufferGeometry();
  g.setIndex(IDX);
  g.setAttribute('position', new T.BufferAttribute(r.pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(r.nor, 3));
  g.setAttribute('col', new T.BufferAttribute(r.col, 4));
  g.setAttribute('som', new T.BufferAttribute(r.som, 1));
  g.computeBoundingSphere();
  const tm = tms[n.b],
    m = new T.Mesh(g, tm);
  m.matrixAutoUpdate = true;
  m.visible = false;
  const o = V(...n.c.toArray().map(v => ((v % 1024) + 1024) % 1024));
  m.onBeforeRender = () => {
    tm.uniforms.off.value.copy(o);
    tm.uniformsNeedUpdate = true;
  };
  if (n.mesh) {
    scene.remove(n.mesh);
    n.mesh.geometry.dispose();
  }
  n.mesh = m;
  n.wait = false;
  scene.add(m);
};
try {
  const u = URL.createObjectURL(
    new Blob([
      'const BD=' +
        JSON.stringify(MUNDOS) +
        ',{setHoyos,setB,build}=(' +
        crearRelieve +
        ')(BD);onmessage=e=>{const[d,f,l,i,j,c,b,h]=e.data;setHoyos(b,h);setB(b);const r=build(f,l,i,j,c);postMessage([d,r],[r.pos.buffer,r.nor.buffer,r.col.buffer,r.som.buffer])}',
    ]),
  );
  for (let i = 0; i < Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) - 1)); i++) {
    const w = new Worker(u);
    w.n = 0;
    w.onmessage = e => {
      w.n--;
      const n = jobs.get(e.data[0]);
      jobs.delete(e.data[0]);
      if (n) got(n, e.data[1]);
    };
    w.onerror = () => {
      ws = [];
      for (const n of jobs.values()) n.wait = false;
      jobs.clear();
    };
    ws.push(w);
  }
} catch (e) {
  ws = [];
}
const node = (b, f, l, i, j) => {
  const s = 2 / 2 ** l,
    d = dirOf(f, -1 + (i + 0.5) * s, -1 + (j + 0.5) * s),
    h = Math.max(0, hei(...d, (R * 1.57) / 2 ** l / 8));
  return {
    b,
    f,
    l,
    i,
    j,
    c: V(...d).multiplyScalar(R + h),
    d: V(...d),
    size: (R * Math.PI) / 2 / 2 ** l,
    mesh: null,
    wait: false,
    kids: null,
    used: 0,
  };
};
const roots = BD.map((_, b) => {
    use(b);
    return [0, 1, 2, 3, 4, 5].map(f => node(b, f, 0, 0, 0));
  }),
  CO = V();
let C = CO;
use(0);
let want = [],
  shown = [],
  tick = 0;
const dots = BD.map(({ punto: c }) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3));
  const m = new T.Points(
    g,
    new T.PointsMaterial({ color: c, size: 4, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return m;
});
const drop = n => {
  if (n.kids) {
    n.kids.forEach(drop);
    n.kids = null;
  }
  if (n.mesh) {
    scene.remove(n.mesh);
    n.mesh.geometry.dispose();
    n.mesh = null;
  }
  n.dead = true;
};
const visit = (n, hz) => {
  const D = n.c.distanceTo(C),
    dist = Math.max(0, D - n.size * 0.72);
  n.used = tick;
  if (!n.mesh) {
    want.push([n, dist / n.size]);
    return;
  }
  const hid = dist > hz;
  if (!hid && n.l < 18 && dist < n.size * 1.5) {
    if (!n.kids) {
      const q = n.l + 1,
        a = n.i * 2,
        b = n.j * 2;
      n.kids = [
        node(n.b, n.f, q, a, b),
        node(n.b, n.f, q, a + 1, b),
        node(n.b, n.f, q, a, b + 1),
        node(n.b, n.f, q, a + 1, b + 1),
      ];
    }
    if (n.kids.every(k => k.mesh)) {
      n.kids.forEach(k => visit(k, hz));
      return;
    }
    n.kids.forEach(k => {
      k.used = tick;
      if (!k.mesh) want.push([k, dist / n.size]);
    });
  } else if (n.kids && n.kids.every(k => tick - k.used > 400)) {
    n.kids.forEach(drop);
    n.kids = null;
  }
  if (!hid) shown.push(n);
};
const terrain = () => {
  tick++;
  for (const n of shown) n.mesh && (n.mesh.visible = false);
  want = [];
  shown = [];
  const near = BD[act_].air * Math.exp(-(CO.length() - R) / 8500) > 0.02;
  for (let b = 0; b < BD.length; b++) {
    if (BD[b].sis != BD[act_].sis) {
      dots[b].visible = false;
      continue;
    }
    use(b);
    C = b == act_ ? CO : CO.clone().add(BP[act_]).sub(BP[b]);
    const D = C.length(),
      h = Math.max(2, D - R),
      hz = Math.sqrt(2 * R * h + h * h) + 290000,
      k = shown.length,
      u = tms[b].uniforms;
    u.H.value = Math.max(0.0005, h / 1000);
    u.Up.value.copy(C).divideScalar(D);
    u.af.value = 1 - ss(1.5e8, 4e8, h);
    u.fa.value = b == act_ ? 1 : 0;
    tms[b].transparent = b != act_ && near;
    tms[b].blending = b != act_ && near ? T.AdditiveBlending : T.NormalBlending;
    if (h < R * 400) roots[b].forEach(n => visit(n, hz));
    else
      roots[b].forEach(n => {
        if (!n.mesh) want.push([n, 1]);
      });
    for (let i = k; i < shown.length; i++) {
      const n = shown[i];
      n.mesh.visible = true;
      n.mesh.position.subVectors(n.c, C);
    }
    const p = dots[b];
    p.visible = b != act_ && h > R * 150;
    if (p.visible) (p.position.copy(C).multiplyScalar(-1e8 / D), (p.material.opacity = near ? 0.25 : 1));
  }
  C = CO;
  use(act_);
  want.sort((a, b) => a[0].l - b[0].l || a[1] - b[1]);
  let left = ws.length ? 99 : 2;
  // Solo los cráteres que tocan el trozo
  const cerca = n =>
    hoyos[n.b].filter(h => Math.hypot(n.d.x - h[0], n.d.y - h[1], n.d.z - h[2]) * BD[n.b].R < n.size * 0.75 + h[3] * 2);
  const listos = sucios.filter(n => !n.dead && !n.wait);
  sucios = sucios.filter(n => !n.dead && n.wait);
  for (const [n] of [...listos.map(n => [n]), ...want]) {
    if (n.wait) continue;
    const rep = listos.includes(n);
    if (!ws.length) {
      if (left-- <= 0) {
        if (rep) sucios.push(n);
        continue;
      }
      use(n.b);
      got(n, build(n.f, n.l, n.i, n.j, n.c.toArray()));
      use(act_);
      continue;
    }
    const w = ws.reduce((a, b) => (b.n < a.n ? b : a));
    if (w.n >= (rep ? 12 : 5)) {
      if (rep) sucios.push(n);
      continue;
    }
    w.n++;
    n.wait = true;
    jobs.set(++jid, n);
    w.postMessage([jid, n.f, n.l, n.i, n.j, n.c.toArray(), n.b, cerca(n)]);
  }
  for (const [k, n] of jobs) if (n.dead) jobs.delete(k);
};
