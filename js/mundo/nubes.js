// NUBES: nubes con volumen y la sombra que dejan en el suelo (nubeS, en nucleo/atmosfera.js).
// Al empezar, la tarjeta gráfica calcula un ruido en 3D y, para cada mundo, un mapa del tiempo con borrascas, frentes y zonas despejadas.
// En cada fotograma se recorre la capa a menor resolución, se mezcla con los fotogramas anteriores y se coloca en la escena con su distancia real.
// r: forma de las nubes (masas redondeadas) · g: bultos finos · b: bultos más finos · a: ruido suave para hebras
const LR = 96,
  ruidoN = new T.WebGL3DRenderTarget(LR, LR, LR, { depthBuffer: false });
Object.assign(ruidoN.texture, {
  format: T.RGBAFormat,
  type: T.UnsignedByteType,
  magFilter: T.LinearFilter,
  minFilter: T.LinearMipmapLinearFilter,
  wrapS: T.RepeatWrapping,
  wrapT: T.RepeatWrapping,
  wrapR: T.RepeatWrapping,
});
{
  const p = lienzoN(
    glRuido +
      `uniform float z;void main(){vec3 p=vec3(xy*.5+.5,z);float f=0.,a=.5;for(int i=0;i<5;i++){int k=3<<i;f+=a*pe(p*float(k),k);a*=.55;}
float w=wo(p*4.,4)*.6+wo(p*8.,8)*.27+wo(p*16.,16)*.13,g=wo(p*5.,5)*.58+wo(p*10.,10)*.28+wo(p*20.,20)*.14,b=wo(p*11.,11)*.6+wo(p*22.,22)*.4;
gl_FragColor=vec4(clamp(smoothstep(.1,.92,w*.72+f*.62+.16)*1.43-.17,0.,1.),g,b,f+.5);}`,
    { z: { value: 0 } },
  );
  for (let i = 0; i < LR; i++) {
    p.u.z.value = (i + 0.5) / LR;
    ren.setRenderTarget(ruidoN, i);
    pintarN(p.s, camN);
  }
  ren.setRenderTarget(null);
  const gl = ren.getContext();
  ren.state.bindTexture(gl.TEXTURE_3D, ren.properties.get(ruidoN.texture).__webglTexture);
  gl.generateMipmap(gl.TEXTURE_3D);
  Object.assign(U, { rui: { value: ruidoN.texture }, tcl: { value: null }, vie: { value: V() } });
}
const glNubes = `precision highp sampler3D;uniform samplerCube tcl;uniform sampler3D rui;uniform vec3 vie;uniform vec4 hue;
// Nubes en un punto. rui: ruido · tcl: mapa del tiempo · vie: viento. p: km desde el centro del mundo · q: el mismo punto en el espacio del ruido, movido por el viento · pie: tamaño de un píxel allí, en km
// Lo vertical cuenta menos: así cada nube crece hacia arriba desde una base plana
vec3 nubeQ(vec3 p){float r=length(p);return GIR*(p*(1.-.28*(r-R-nub.x)/r))+vie;}
// Tiempo que hace: cuánto nublado (0 a 1), tipo (0 capa baja, 1 torre) y nubes altas
vec3 nubeT(vec3 p,vec3 q,float pie){vec3 c=textureLod(tcl,p,log2(max(pie*489./R,1.))).rgb;float f=smoothstep(.12,.7,pie);c.r=max(c.r,.2*nub.z*(1.-smoothstep(.4,2.,pie)));
// hue: claro que abre la bomba atómica, centro y radio en km
if(hue.w>0.)c.r*=smoothstep(hue.w*.7,hue.w*1.25,distance(p,hue.xyz));
if(c.r<.01)return c;
// Claros y grupos de nubes. De lejos se mezclan dos tamaños para que no se vea que el ruido se repite
vec2 m=textureLod(rui,q/48.,log2(max(pie*2.,1.))).ra;if(f>0.)m=mix(m,m*.45+textureLod(rui,q.zxy/160.,log2(max(pie*.6,1.))).ra*.55,f);c.r=clamp(c.r+((m.x-.5)*.62+(m.y-.5)*.9)*mix(3.2,2.4,f)*c.r*(1.-c.r),0.,1.);
// De lejos las nubes sueltas ya no se distinguen: se agrupan en masas de varios tamaños y en calles a lo largo del viento
if(pie>.03&&c.r>.02){const vec3 E=vec3(.878,0.,.479);float n=textureLod(rui,(q-E*dot(q,E)*.62).yzx/21.,log2(max(pie*4.6,1.))).r;c.r=clamp(c.r+(n-.5)*smoothstep(.03,.25,pie)*.85*smoothstep(0.,.2,c.r)*(1.-c.r),0.,1.);}return c;}
// Densidad. h: altura dentro de la capa, de 0 a 1 · roe: lo que el detalle fino le quita a los bordes. De lejos ya no se ven nubes sueltas: queda una capa más o menos espesa
float lejN(float pie){return smoothstep(.25,1.3,pie);}
float nubeB(vec3 q,float h,vec3 w,float pie,float roe){float te=mix(.3,1.,w.y),k=h/te,f=lejN(pie),d=0.;if(k>=1.||h<=0.)return 0.;
if(f<1.){float n=textureLod(rui,q/6.,log2(max(pie*16.,1.))).r;d=clamp((n-1.+w.x*1.25-.45*k*k-roe)*4.5,0.,1.);}if(f>0.)d=mix(d,-log(1.-.965*w.x*w.x*(3.-2.*w.x))*.034/(te*(nub.y-nub.x)),f);return d*smoothstep(0.,.045,h-roe*.11)*(1.-smoothstep(.75,1.,k));}
`;
// Mapa del tiempo de un mundo, en un cubo. r: cuánto nublado · g: tipo de nube · b: nubes altas
const LT = 768,
  tiempoN = new T.WebGLCubeRenderTarget(LT, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
  }),
  pTiempo = lienzoN(
    glRuido +
      glCara +
      `uniform float se,can;const float PI=3.14159;
float fb(vec3 p,int n,float g){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*pe(p+float(i)*17.3+se,0);p=p*2.03;a*=g;}return s;}
vec3 gira(vec3 v,vec3 k,float a){float c=cos(a);return v*c+cross(k,v)*sin(a)+k*dot(k,v)*(1.-c);}
void main(){vec3 u=rayoCara(xy),q=u;
// Borrascas: giran las nubes a su alrededor y dejan un brazo en espiral
float br=0.,ojo=0.;for(int i=0;i<16;i++){vec3 h=az(ivec3(i,int(se*7.),3),0),k=az(ivec3(i,int(se*7.),9),0);float sg=(i&1)==1?1.:-1.,la=sg*(i<11?.62+.42*h.x:.2+.16*h.x),lo=6.2832*(h.y+float(i)*.382);
vec3 c=vec3(cos(la)*cos(lo),sin(la),cos(la)*sin(lo));float r=i<11?.13+.15*h.z:.05+.03*h.z,x=length(u-c)/r;if(x>2.6)continue;
vec3 e=normalize(cross(c,vec3(0,1,0))),e2=cross(c,e);q=gira(q,c,-sg*(2.6+1.6*k.x)*exp(-x*x*1.5));
float w=pe(u*22.+se,0)*.9+pe(u*55.+se,0)*.5,an=atan(dot(u,e2),dot(u,e))*sg+2.7*log(x+.09)+6.3*k.y+w,b=pow(.5+.5*cos(an),i<11?2.2:1.1),f=b*smoothstep(0.,i<11?.35:.16,x)*smoothstep(i<11?1.75:1.5,.5,x+w*.3);
br=max(br,f*(.75+.35*k.z));ojo=max(ojo,smoothstep(.9,.25,x)*.5);}
// El aire estira y dobla las nubes: cada escala deforma a la siguiente
vec3 v=vec3(fb(q*2.3+3.,3,.5),fb(q*2.3+40.,3,.5),fb(q*2.3+80.,3,.5)),s=q*vec3(1.,1.6,1.)+v*.38;s+=.085*vec3(fb(s*9.+5.,3,.5),fb(s*9.+50.,3,.5),fb(s*9.+90.,3,.5));
float gr=fb(s*2.1,4,.55),me=fb(s*8.,5,.62),fi=fb(s*38.+v*3.,3,.7),hi=1.-abs(fb(s*vec3(15.,26.,15.),4,.62))*3.2,la=u.y+v.x*.14,al=abs(la);
// Franjas: ecuador con torres, trópicos despejados, latitudes medias revueltas
float fr=.17*exp(-pow((la+.06)/.1,2.))-.20*exp(-pow((al-.40)/.15,2.))+.13*exp(-pow((al-.8)/.2,2.));
// Frentes: arcos largos y finos, rotos en hilos
float fre=pow(max(1.-abs(fb(s*1.7+11.,3,.45))*6.,0.),2.)*smoothstep(.35,.6,al);
float te=me*1.15+fi*.75+(hi-.5)*.16,c=.15+fr+gr*.95+te;c=max(c,fre*.6+te*.9);c=mix(c,br*.95+te*.95-.1,clamp(br*1.2+ojo,0.,1.)*.8);
c=smoothstep(.02,.98,c+can);float to=clamp(.34+me*1.1+gr*.5+.55*exp(-pow((la+.06)/.12,2.))+br*.35-.35*smoothstep(.25,.0,abs(al-.5)),0.,1.);
float ci=smoothstep(.0,.55,fb(s*2.9+60.,5,.55)+.3*br+.12*fre+fi*.3)*.85;gl_FragColor=vec4(c,to,ci,1.);}`,
    { cara: { value: 0 }, se: { value: 0 }, can: { value: 0 } },
  );
let mundoN = -1, // mundo del mapa actual
  caraN = 6; // siguiente cara por calcular
const caraTiempo = () => {
  pTiempo.u.cara.value = caraN;
  ren.setRenderTarget(tiempoN, caraN++);
  pintarN(pTiempo.s, camN);
  ren.setRenderTarget(null);
};
const prepararTiempo = todo => {
  if (mundoN != act_) {
    const b = BD[act_];
    mundoN = act_;
    caraN = 0;
    pTiempo.u.se.value = (b.seed % 97) * 1.37;
    pTiempo.u.can.value = (b.cl - 1) * 0.42;
  }
  U.nub.value.set(1.5, 5.2, BD[act_].cl, 0);
  if (!(BD[act_].cl > 0)) return;
  while (caraN < 6) {
    caraTiempo();
    if (!todo) break;
  }
  U.tcl.value = tiempoN.texture;
  U.nub.value.w = caraN > 5 ? 1 : 0;
};
// Nubes altas: una capa fina de hebras a 9,5 km. Da su luz, ya multiplicada por la opacidad, y la opacidad
const glAltas = `${glNubes}const float AL=9.5;
// Las distancias se guardan con poca precisión: desde muy arriba se miden a partir de las nubes altas
float desde(float b,float s){if(H<20.)return 0.;float x=shell(b,s,AL).x;return x>0.&&x<1e8?x:0.;}
float fase(float m,float g){float k=1.+g*g-2.*g*m;return .0796*(1.-g*g)/(k*sqrt(k));}
vec4 altas(vec3 d,float t,float ms,float pie){vec3 p=cp+d*t,u=normalize(p),q=nubeQ(p),c=nubeT(p,q,pie);if(c.b<.01)return vec4(0);
vec3 e=normalize(cross(u,vec3(.3,.8,.5))),e1=GIR*e,e2=GIR*cross(u,e),v=textureLod(rui,q/60.,log2(max(pie*2.,1.))).rga-.5,r=q-e1*dot(q,e1)*.88+(v.x*e1+v.y*e2)*5.;
float a=textureLod(rui,r/24.,log2(max(pie*4.2,1.))).a*.6+textureLod(rui,r/7.5,log2(max(pie*14.,1.))).a*.27+textureLod(rui,r/2.4,log2(max(pie*42.,1.))).a*.13;
float x=smoothstep(.46,.8,a+(c.b-.5)*.36)*c.b,mu=dot(u,sun);x=1.-exp(-x*.75/max(abs(dot(d,u)),.2));
return vec4((20.*adapta()*lightT(AL,mu)*(fase(ms,.72)*.55+fase(ms,-.15)*.2+.09)+luzCielo(mu)*.5)*x,x);}
`,
  // Tramo del rayo que cruza la capa (t0 a t1) y distancia a las nubes altas (ta); negativos si no las toca
  glCapa = `float ba=nub.x,te=nub.y,t0=-1.,t1=-1.,ta=-1.;vec2 g0=shell(b,s,0.),x0=shell(b,s,ba),x1=shell(b,s,te),x2=shell(b,s,AL);bool suelo=g0.x>0.&&g0.x<1e8,bajo=x0.x>0.&&x0.x<1e8;
if(H<ba){if(!suelo){t0=x0.y;t1=x1.y;}}else if(H>te){if(x1.x>0.&&x1.x<1e8){t0=x1.x;t1=bajo?x0.x:x1.y;}}else{t0=0.;t1=bajo?x0.x:x1.y;}
ta=H>AL?x2.x:suelo?-1.:x2.y;if(ta>1e8)ta=-1.;
`,
  // Pone la bruma y une la capa baja (L luz, o opacidad, z distancia) con las altas
  glJunta = `vec2 q9=shell(b,s,90.);float a9=max(q9.x,0.);vec3 e9;if(o>0.){vec3 i=scat(d,b,a9,z,8,e9);L=L*e9+i*o;}
if(ta>0.){vec4 c=altas(d,ta,ms,ta*pa);if(c.a>.002){vec3 i=scat(d,b,a9,ta,6,e9);c.rgb=c.rgb*e9+i*c.a;bool enc=H>AL;L=enc?c.rgb+L*(1.-c.a):L+c.rgb*(1.-o);float po=enc?o*(1.-c.a):o,pa_=enc?c.a:c.a*(1.-o);z=(z*po+ta*pa_)/(po+pa_);o=po+pa_;}}
{float ve=cf*(1.-clamp(sk*1.3,0.,1.));o*=ve;L=tone(L)*ve;}
`,
  glLuzN = `// Luz que sale de la nube hacia la cámara. f: fases · tl: nube que cruza el sol hasta aquí · cu: cuánto cubre; una capa cerrada recibe menos luz con el sol bajo
vec3 luzNube(vec3 li,vec3 ci,float f1,float f2,float ms,float tl,float de,float h,float mu,float cu){float pol=1.-.55*exp(-tl*1.6-de*3.)*smoothstep(.6,-.4,ms),pl=mix(1.,clamp(mu*1.5+.12,0.,1.),smoothstep(.35,1.,cu));
return li*(f1*exp(-tl)+((f2*.5+.05)*exp(-tl*.28)+.065*exp(-tl*.07))*pl)*pol+ci*mix(vec3(3.,2.1,1.55),vec3(1),max(smoothstep(-.06,.2,mu),smoothstep(-.07,-.17,mu)))*(.22+.5*h)*mix(1.,.55,de)+li*max(mu,0.)*.011*(1.-h);}
float f1_(float m){return fase(m,.78)*.62+fase(m,-.25)*.38;}
`,
  glRayoN = 'uniform mat4 ip;uniform vec3 cz;uniform float cf,pa;' + atm + glAltas + glLuzN;
// Recorrido de la capa. cal: pasos como máximo, pasos hacia el sol, detalle fino (0 o 1) y avance relativo
const pMarcha = lienzoN(
  glRayoN +
    `uniform float fr;uniform vec2 jit;uniform vec4 cal;layout(location=1) out highp vec4 prof;
void main(){vec4 w_=ip*vec4(xy+jit,1.,1.);vec3 d=normalize(w_.xyz);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up)),ms=dot(d,sun);
${glCapa}vec3 L=vec3(0);float T=1.,o=0.,z=t0>0.?t0:max(ta,1.);
if(t1>t0&&(t0<260.||H>20.)){if(H<20.)t1=min(t1,t0+220.);
// Las alturas se miden desde la entrada en la capa para no perder precisión desde muy lejos
vec3 po=cp+d*t0,li,ci;float a0=t0>0.?(H<ba?ba:te):H,bo=(R+a0)*dot(normalize(po),d),co=a0*(2.*R+a0),gz=te-ba,az=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+fr*.61803399);
float tr=max((t1-t0)/(t0*pa>.6?9.:18.),.11),g=max(cal.w,pow(max(t1/max(t0,.5),1.),1./cal.x)-1.),t=0.,f1=f1_(ms),f2=fase(ms,.35),zs=0.,zw=0.,dt=clamp(t0*g*2.,.11,tr);bool fino=false,luz=false;int va=0;t+=dt*az;t1-=t0;
for(int i=0;i<110;i++){if(float(i)>=cal.x||t>t1||T<.012)break;float tt=t0+t;dt=clamp(tt*g*2.,.11,tr)*(fino?.42:1.);
float al=altAt(bo,co,t),h=(al-ba)/gz,pie=max(tt*pa,.004);vec3 p=po+d*t,q=nubeQ(p),w=nubeT(p,q,pie);float de=w.x>.015?nubeB(q,h,w,pie,0.):0.;
if(de>0.&&!fino){fino=true;va=0;t-=dt*.58;continue;}
if(de>0.){va=0;if(pie<.3){vec3 x=GIR*p+vie;vec2 m=textureLod(rui,x/.96,log2(max(pie*100.,1.))).gb;float e=m.x*.6+m.y*.4;if(pie<.03){float y=textureLod(rui,x/.24,log2(max(pie*400.,1.))).g;e=mix(e,y,.26*(1.-smoothstep(.01,.03,pie)));}
// Arriba, bultos como coliflor; en la base, jirones
e=mix(e,1.-e,.75*(1.-smoothstep(.02,.16,h)));de=nubeB(q,h,w,pie,max(1.-e,.36)*.5*cal.z*(1.-smoothstep(.1,.3,pie)))*(.45+.9*e);}}
if(de>.0002){vec3 u=normalize(p);float mu=dot(u,sun);if(!luz){luz=true;li=20.*adapta()*lightT(al,mu)*mix(1.,clamp(mu*1.5+.12,0.,1.),smoothstep(.35,2.2,pie));ci=luzCielo(mu);}
// Sombra de la propia nube: unos pasos hacia el sol, cada vez más largos; menos donde ya casi no se ve
vec3 so=GIR*(sun-u*mu*.28);float dl=max(.06,pie),tl=de*.05,x=0.,ns=pie>.35?2.:T<.55?min(cal.y,3.):cal.y;for(int j=0;j<6;j++){if(float(j)>=ns)break;float y=x+dl*.5,hl=(al+mu*y+y*y*(1.-mu*mu)/(2.*R)-ba)/gz;if(hl>1.)break;tl+=nubeB(q+so*y,hl,w,max(pie,dl*.25),.2)*dl;x+=dl;dl*=2.05;}
float e=exp(-de*mix(24.,44.,h)*dt),k=T*(1.-e);L+=luzNube(li,ci,f1,f2,ms,tl*25.,de,h,mu,w.x)*k;zs+=tt*k;zw+=k;T*=e;}
if(de<=0.&&fino&&++va>3)fino=false;
t+=dt;}
o=1.-max((T-.012)/.988,0.);if(zw>0.)z=zs/zw;}
${glJunta}gl_FragColor=vec4(L,1.-o);prof=vec4((z-desde(b,s))*o,o,0.,1.);}`,
  {
    ...U,
    pa: { value: 0.002 },
    fr: { value: 0 },
    jit: { value: new T.Vector2() },
    cal: { value: new T.Vector4(64, 5, 1, 0.02) },
  },
);
// Mezcla con lo anterior, con más resolución: busca dónde estaba cada punto de nube en el fotograma pasado.
// La distancia se guarda multiplicada por la opacidad, para que los bordes no se mezclen con los huecos
const pMezcla = lienzoN(
  atm +
    glAltas +
    `uniform sampler2D a0,a1,h0,h1;uniform mat4 ip,vpA;uniform vec3 dlt;uniform vec2 tam,jit;uniform float k,esc;layout(location=1) out highp vec4 prof;
void main(){vec2 u=xy*.5+.5,r=u-jit*.5,g=r*tam,o=fract(g)-.5;vec4 bi=texture2D(a0,r),m1=bi,m2=bi*bi;vec2 zc=texture2D(a1,r).rg,zs=zc;
for(int j=0;j<9;j++){if(j==4)continue;vec2 e=r+vec2(j%3-1,j/3-1)/tam;vec4 x=textureLod(a0,e,0.);m1+=x;m2+=x*x;if(j%2==1)zs+=textureLod(a1,e,0.).rg;}
m1/=9.;vec4 sd=sqrt(max(m2/9.-m1*m1,0.))*1.6+.0005,w=ip*vec4(xy,1.,1.);vec3 d=normalize(w.xyz);float c0=(R+H)*dot(d,Up);vec4 q=vpA*vec4(d*((zs.g>.001?zs.r/zs.g:50.)+desde(c0,(R+H)*length(d-Up*dot(d,Up))))+dlt,1.);vec2 v=q.xy/q.w*.5+.5;
if(k>=1.||q.w<=0.||v!=clamp(v,0.,1.)){gl_FragColor=bi;prof=vec4(zc,0.,1.);return;}
// Cada píxel hace más caso a la muestra de este fotograma cuanto más cerca le cae
float f=exp(-dot(o,o)*esc*esc*.6),a=min(k*(.5+f),1.);vec4 c=mix(bi,texelFetch(a0,clamp(ivec2(floor(g)),ivec2(0),ivec2(tam)-1),0),f);gl_FragColor=mix(clamp(texture2D(h0,v),m1-sd,m1+sd),c,a);prof=vec4(mix(texture2D(h1,v).rg,zc,a),0.,1.);}`,
  {
    a0: { value: null },
    a1: { value: null },
    h0: { value: null },
    h1: { value: null },
    ip: U.ip,
    vpA: { value: new T.Matrix4() },
    dlt: { value: V() },
    tam: { value: new T.Vector2() },
    jit: pMarcha.u.jit,
    esc: { value: 2 },
    k: { value: 1 },
  },
);
// En la escena: una malla a pantalla completa con la distancia de la nube, para que montañas y naves la tapen o queden dentro
const glLejos = 'gl_FragDepth=log2(1.+z*1000.*max(dot(d,cz),.001))*logDepthBufFC*.5;',
  uNubes = { ...U, n0: { value: null }, n1: { value: null }, pa: { value: 0.001 } },
  // Cuánto dejan ver las nubes de algo que está a t km en la dirección d: se pierde poco a poco, sin cortes. hn: si hay nubes calculadas
  uVelo = { n0: uNubes.n0, n1: uNubes.n1, hn: { value: 0 } },
  glVelo = `uniform sampler2D n0,n1;uniform float hn;float trasNubes(vec2 u,vec3 d,float t){if(hn<.5)return 1.;vec2 g=texture(n1,u).rg;float m=dot(d,Up),z=g.r/max(g.g,1e-3);if(H>=20.){float q=shell((R+H)*m,(R+H)*length(d-Up*m),9.5).x;if(q>0.&&q<1e8)z+=q;}
float e=.35+.06*z;return mix(1.,texture(n0,u).a,smoothstep(-e,e,t-z));}
`,
  matNubes = fs =>
    new T.ShaderMaterial({
      uniforms: uNubes,
      vertexShader: 'varying vec2 xy;void main(){xy=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 xy;uniform float logDepthBufFC;' + fs,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
    }),
  glLee = `uniform sampler2D n0,n1;void main(){vec2 u=xy*.5+.5;vec4 c=texture2D(n0,u);if(c.a>MAX)discard;vec4 w=ip*vec4(xy,1.,1.);vec3 d=normalize(w.xyz);vec2 g=texture2D(n1,u).rg;float m=dot(d,Up),z=g.r/max(g.g,1e-3)+desde((R+H)*m,(R+H)*length(d-Up*m));
gl_FragColor=vec4(c.rgb,1.-c.a);${glLejos}}`,
  matVolumen = matNubes(glRayoN + glLee.replace('MAX', '.998')),
  // Calidad baja: una sola muestra de la capa, con relieve por la luz
  matPlanas = matNubes(
    glRayoN +
      `void main(){vec4 w_=ip*vec4(xy,1.,1.);vec3 d=normalize(w_.xyz);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up)),ms=dot(d,sun);
${glCapa}vec3 L=vec3(0);float o=0.,z=max(ta,1.),h=.2,am=mix(ba,te,h);vec2 x=shell(b,s,am);float t=H>am?x.x:suelo?-1.:x.y;
if(t>0.&&t<1e8&&(t<260.||H>20.)){vec3 p=cp+d*t,u=normalize(p),q=nubeQ(p),w=nubeT(p,q,t*pa);float pie=t*pa,mu=dot(u,sun),e=.5,de;if(pie<.6){vec2 m=textureLod(rui,(GIR*p+vie)/.96,log2(max(pie*100.,1.))).gb;e=mix(m.x*.6+m.y*.4,.5,smoothstep(.1,.6,pie));}de=nubeB(q,h,w,pie,((1.-e)*.34-.12)*(1.-smoothstep(.1,.6,pie)));
if(de>.0002){vec3 v=GIR*(sun-u*mu*.28);float tl=de*.06+nubeB(q+v*.6,h+.15,w,pie+.03,.2)*(H<am?1.3:.7);float f=lejN(pie);z=t;o=(1.-exp(-de*mix(1.4+2.6*de,29.4*(te-ba)*mix(.3,1.,w.y),f)))*smoothstep(0.,.6,abs(H-am));
// De lejos, el relieve sale de comparar con las nubes que hay hacia el sol
if(f>0.){vec3 y=p+(sun-u*mu)*max(pie*2.5,5.);tl+=f*clamp(nubeT(y,nubeQ(y),pie).x*1.1-w.x+.05,0.,1.)*.45;}
L=luzNube(20.*adapta()*lightT(am,mu),luzCielo(mu),f1_(ms),fase(ms,.35),ms,max(tl+(.5-e)*.25,0.)*(H<am?25.:3.5),de,H<am?.1:.8,mu,w.x)*o;}}
${glJunta.replace(',8,e9', ',5,e9').replace(',6,e9', ',3,e9')}if(o<.003)discard;gl_FragColor=vec4(L,o);${glLejos}}`,
  ),
  // Las nubes espesas tapan lo transparente que hay detrás (la luna, las explosiones)
  tapaN = matNubes(glRayoN + glLee.replace('MAX', '.25'));
tapaN.colorWrite = false;
tapaN.depthWrite = true;
const clouds = new T.Mesh(fsq, matVolumen),
  tapaNubes = new T.Mesh(fsq, tapaN);
clouds.frustumCulled = tapaNubes.frustumCulled = false;
clouds.renderOrder = -5;
tapaNubes.renderOrder = -4;
scene.add(clouds, tapaNubes);
// Por calidad: píxeles como máximo, parte de la resolución, aumento al mezclar, pasos, pasos hacia el sol, detalle y avance
const CAL_N = [
  null,
  { px: 0.9e5, f: 0.5, au: 1.6, cal: [40, 3, 1, 0.03] },
  { px: 1.7e5, f: 0.6, au: 2, cal: [64, 5, 1, 0.021] },
  { px: 4.2e5, f: 0.75, au: 1.8, cal: [104, 6, 1, 0.014] },
];
let blancosN = null, // imagen del fotograma y dos de la mezcla, que se turnan
  firmaN = '',
  cuentaN = 0, // fotogramas mezclados desde el último corte
  cuadroN = 0;
const antesN = { c: V(), vp: new T.Matrix4(), b: -1 },
  halton = (i, b) => {
    let f = 1,
      r = 0;
    for (; i > 0; i = Math.floor(i / b)) r += (i % b) * (f /= b);
    return r;
  };
const marcharNubes = q => {
  const v = ren.getDrawingBufferSize(pMezcla.u.tam.value),
    e = Math.min(q.f, Math.sqrt(q.px / (v.x * v.y))),
    a = Math.min(q.au, 1 / e),
    x = Math.max(16, Math.round(v.x * e)),
    y = Math.max(16, Math.round(v.y * e)),
    f = x + ',' + y + ',' + a;
  if (f != firmaN) {
    firmaN = f;
    blancosN?.forEach(r => r.dispose());
    const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
    blancosN = [1, a, a].map(k => new T.WebGLMultipleRenderTargets(Math.round(x * k), Math.round(y * k), 2, o));
    cuentaN = 0;
  }
  const m = pMarcha.u,
    z = pMezcla.u,
    salto = antesN.c.distanceTo(C);
  if (antesN.b != act_ || salto > 2000 + (C.length() - R) * 0.3) cuentaN = 0;
  cuadroN = (cuadroN + 1) % 1024;
  m.fr.value = cuadroN;
  m.cal.value.set(...q.cal);
  m.pa.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / y;
  m.jit.value.set((halton((cuadroN % 16) + 1, 2) * 2 - 1) / x, (halton((cuadroN % 16) + 1, 3) * 2 - 1) / y);
  const [actual, h0, h1] = blancosN,
    sal = cuadroN & 1 ? h0 : h1,
    ant = cuadroN & 1 ? h1 : h0,
    n = ren.info.render.frame;
  ren.setRenderTarget(actual);
  ren.render(pMarcha.s, camN);
  [z.a0.value, z.a1.value] = actual.texture;
  [z.h0.value, z.h1.value] = ant.texture;
  z.tam.value.set(x, y);
  z.esc.value = a;
  z.vpA.value.copy(antesN.vp);
  z.dlt.value.subVectors(C, antesN.c).multiplyScalar(0.001);
  // Si no se ha pintado de verdad, lo guardado no vale
  if (ren.info.render.frame == n) cuentaN = -1;
  z.k.value = Math.max(0.07, 1 / Math.max(1, ++cuentaN));
  ren.setRenderTarget(sal);
  ren.render(pMezcla.s, camN);
  ren.setRenderTarget(null);
  [uNubes.n0.value, uNubes.n1.value] = sal.texture;
  antesN.c.copy(C);
  antesN.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  antesN.b = act_;
};
// Mapa de la sombra de las nubes visto desde el sol, con más detalle en el centro. Se rehace cada pocos fotogramas
const TS = [256, 384, 512, 1024], // lado, por calidad
  sombraN = new T.WebGLRenderTarget(TS[0], TS[0], { depthBuffer: false }),
  pSombra = lienzoN(
    atm +
      glNubes +
      `uniform float lado;void main(){float l=length(xy);if(l>=1.){gl_FragColor=vec4(1);return;}
float g=exp(l*LSN),pie=g*LSN*lugN.w/lado,o=0.,z=nub.y-nub.x;vec3 p=cp-lugN.xyz+ejesS()*(xy*((g-1.)/max(l,1e-4)*lugN.w));float c=dot(p,sun),f=dot(p,p)-c*c;
for(int i=0;i<3;i++){float h=.1+.17*float(i),y=R+nub.x+z*h,e=y*y-f;if(e<=0.)continue;vec3 x=p+sun*(sqrt(e)-c),q=nubeQ(x),w=nubeT(x,q,pie);if(w.x<.02)continue;
float d=.5;if(pie<.3){vec2 m=textureLod(rui,(GIR*x+vie)/.96,log2(max(pie*100.,1.))).gb;d=mix(m.x*.6+m.y*.4,.5,smoothstep(.1,.3,pie));}o+=nubeB(q,h,w,pie+.03,(1.-d)*.44)*mix(1.,z*4.,lejN(pie+.03));}
gl_FragColor=vec4(vec3(mix(exp(-o*2.3)*.86+.14,1.,smoothstep(.9,1.,l))),1.);}`,
    { ...U, lado: { value: TS[0] } },
  ),
  antesS = { c: V(), n: V(), b: -1 }, // cámara, centro y mundo del mapa
  leidoS = new Uint8Array(4);
U.mapaN.value = sombraN.texture;
let turnoS = 0,
  solNubes = 1, // parte del sol que llega a la cámara, para la luz de la nave, el traje y las plantas
  metaS = 1,
  bufferS = null,
  avisoS = null;
// El centro del mapa se lee de la tarjeta sin esperarla
const leerSombra = () => {
  const gl = ren.getContext();
  if (avisoS) {
    const e = gl.clientWaitSync(avisoS, 0, 0);
    if (e == gl.TIMEOUT_EXPIRED) return;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, bufferS);
    if (e != gl.WAIT_FAILED) {
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, leidoS);
      metaS = leidoS[0] / 255;
    }
    gl.deleteBuffer(bufferS);
    gl.deleteSync(avisoS);
  }
  bufferS = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, bufferS);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, 4, gl.STREAM_READ);
  gl.readPixels(sombraN.width / 2, sombraN.width / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  avisoS = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
};
const sombrearNubes = h => {
  const s = U.lugN.value,
    n = TS[calidad().nubes],
    toca = antesS.b != act_ || n != sombraN.width || antesS.c.distanceTo(C) > s.w * 100;
  turnoS = (turnoS + 1) % (calidad().nubes ? 4 : 8);
  if (toca || !turnoS) {
    if (n != sombraN.width) sombraN.setSize(n, n);
    pSombra.u.lado.value = n;
    antesS.b = act_;
    antesS.c.copy(C);
    // Centro: la cámara si está bajo las nubes; si no, el suelo que tiene debajo
    antesS.n.copy(C);
    if (h > 6000) antesS.n.setLength(R);
    s.w = Math.max(4, Math.min(h * 0.0007, R / 30000));
  }
  s.x = (C.x - antesS.n.x) / 1000;
  s.y = (C.y - antesS.n.y) / 1000;
  s.z = (C.z - antesS.n.z) / 1000;
  if (!toca && turnoS) return;
  const f = ren.info.render.frame;
  ren.setRenderTarget(sombraN);
  ren.render(pSombra.s, camN);
  if (ren.info.render.frame == f) antesS.b = -1;
  else if (h < 6000) leerSombra();
  ren.setRenderTarget(null);
};
modulo({
  dibujar(dt) {
    const h = C.length() - R,
      q = h < 7e5 ? CAL_N[calidad().nubes] : null; // desde más lejos no se nota el grosor
    prepararTiempo(!play);
    // El viento mueve el ruido; el mapa del tiempo no se mueve
    U.vie.value.x = (U.vie.value.x + dt * 0.011) % 480;
    U.vie.value.z = (U.vie.value.z + dt * 0.006) % 480;
    U.cf.value = (1 - ss(1.5e8, 4e8, h)) * (1 - TORM.tapa); // los nubarrones las sustituyen
    clouds.visible = U.nub.value.w > 0 && h < 4e8;
    tapaNubes.visible = clouds.visible && !!q;
    uVelo.hn.value = tapaNubes.visible && TORM.tapa < 0.99 ? 1 : 0;
    if (!clouds.visible) return;
    sombrearNubes(h);
    if (h < 6000) {
      const m = 1 - (1 - metaS) * ss(0.02, 0.12, U.Up.value.dot(sun)) * (1 - ss(1500, 3300, h));
      solNubes += (m - solNubes) * (dt > 0 ? 1 - Math.exp(-3 * dt) : 1);
      dl.intensity *= solNubes;
    }
    // Bajo los nubarrones no se ven: ni se calculan
    if (TORM.tapa > 0.99) {
      clouds.visible = tapaNubes.visible = false;
      cuentaN = 0;
      return;
    }
    clouds.material = q ? matVolumen : matPlanas;
    uNubes.pa.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / ren.domElement.height;
    if (q) marcharNubes(q);
  },
});
