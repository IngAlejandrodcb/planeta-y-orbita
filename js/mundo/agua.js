// AGUA: el mar. Dos partes:
//   1) Las olas: un oleaje real (espectro JONSWAP según el viento y la gravedad) se calcula en la tarjeta gráfica con una
//      transformada de Fourier y se guarda en tres trozos que se repiten, de olas largas, medias y cortas (MAR, moverMar).
//   2) glAgua: color, reflejos, espuma y orilla. Lo usa el shader del terreno (superficie.js) en los puntos con altura negativa.
// El oleaje solo se calcula si hay mar a la vista. Otros archivos pueden leer U.llu (lluvia, 0 a 1) y cambiar MAR.viento.
const MAR = {
  lados: [512, 57.3, 6.13], // lado en metros de cada trozo: olas largas, medias y cortas
  giros: [0, 0.61, 4.1], // giro de cada trozo, para que no se note la repetición
  pica: 1.2, // cuánto se afilan las crestas
  ciclo: 240, // segundos en los que se repite el movimiento, sin saltos
  viento: 7, // m/s; con tormenta sube (juego/lluvia.js)
  rumbo: 0.7, // hacia dónde va, en radianes
  media: 7, // viento que tienen ahora las olas: sigue a viento poco a poco
};
// Lo que el shader necesita saber del oleaje. Va en U, así que lo recibe cualquier material que use ...U
Object.assign(U, {
  mar0: { value: null }, // inclinación de las olas (rg, de -0.8 a 0.8), su cuadrado (b, hasta 0.1) y altura (a, de -2 a 2 m)
  mar1: { value: null },
  mar2: { value: null },
  marE: { value: null }, // espuma de las olas que rompen: largas (r) y medias (g)
  marT: { value: null }, // dibujos fijos: espuma (r), luz en el fondo (g), manchas (b) y grano (a)
  marC: { value: null }, // el cielo que se refleja, visto hacia arriba
  mE1: { value: V(1, 0, 0) }, // ejes del plano del mar bajo la cámara
  mE2: { value: V(0, 0, 1) },
  // Giro, tamaño y posición de cada dibujo: 3 de olas, dibujos fijos (64 m), rachas (4700 m) y olas largas repetidas con otro giro
  mG: { value: [...Array(6)].map(() => new T.Vector4(1, 0, 0, 0)) },
  mP: { value: new T.Vector4(0.002, 0, 7, 0) }, // ángulo de un píxel, detalle (0 a 3), viento y segundos
  mV: { value: new T.Vector4(0.01, 0.01, 0.01, 0.01) }, // variación de la inclinación: olas largas, medias, cortas y rizado
  soplo: { value: new T.Vector4(0, 0, 0, 0) }, // punto del mar bajo la nave y fuerza con la que lo empuja
  llu: { value: 0 }, // lluvia en la cámara, 0 a 1
  tor: { value: 0 }, // cielo cubierto por la tormenta, 0 a 1
});
const LADOS_MAR = [...MAR.lados, 64, 4700, 683],
  GIROS_MAR = [...MAR.giros, 0.3, 0.9, 0.66];

// agua(): d rayo · t distancia en metros · up vertical · li luz del sol · am luz del cielo · mu altura del sol · sd sombra (0 a 1) · a color del fondo · pr profundidad en metros
// Del terreno puede usar vo (posición en el mundo), cal (calidad), cielo(rayo, vertical) y todo lo de nucleo/atmosfera.js. Devuelve la luz, sin bruma.
const glAgua = `uniform highp sampler2D mar0,mar1,mar2,marE,marT,marC;uniform vec3 mE1,mE2;uniform vec4 mG[6],mP,mV,soplo;uniform float llu,tor;
vec2 mUv(vec4 g,vec2 v){return vec2(dot(v,g.xy),dot(v,vec2(-g.y,g.x)));}
// Una capa de olas: inclinación (xy) y lo que se pierde al verla de lejos (z), que pasa a ser aspereza
vec3 mOla(highp sampler2D s,vec4 g,vec2 x,vec2 ga,vec2 gb){vec3 f=textureGrad(s,mUv(g,x)+g.zw,mUv(g,ga),mUv(g,gb)).rgb;f=vec3(f.xy*1.6-.8,f.z*.1);return vec3((g.xy*f.x+vec2(-g.y,g.x)*f.y)/length(g.xy),max(f.z-dot(f.xy,f.xy),0.));}
vec4 mTex(float k,vec2 x,vec2 ga,vec2 gb){return textureGrad(marT,(mUv(mG[3],x)+mG[3].zw)*k,mUv(mG[3],ga)*k,mUv(mG[3],gb)*k);}
// Manchas grandes (683 m) mezcladas con las pequeñas (64 m), para que no se vea repetirse el dibujo
vec2 mManchas(vec2 x,vec2 ga,vec2 gb){return vec2(textureLod(marT,mUv(mG[5],x)+mG[5].zw,log2(length(ga)*.5+.01)).b,mTex(1.,x,ga,gb).b);}
vec3 mCielo(vec3 r,vec3 up,float as){float c=max(dot(r,up),.015);r=normalize(r+up*(c-dot(r,up)));return textureLod(marC,vec2(dot(r,mE1),dot(r,mE2))/(1.+c)*.5+.5,log2(1.+as*90.)).rgb;}
float mLam(float c,float v){float k=c/sqrt(max((1.-c*c)*2.*v,1e-7)),e=exp(-k*k);return max(0.,(e-k*1.7725*2.*e/(2.319*k+sqrt(4.+1.52*k*k)))/(2.*k*1.7725));}
// Anillos de las gotas de lluvia
vec2 mGotas(vec2 x,float s){vec2 q=x*s,c=floor(q);float n=h3(vec3(mod(c,s),3.+s)),n2=h3(vec3(mod(c,s),9.+s)),n3=h3(vec3(mod(c,s),17.+s)),f=fract(mP.w*1.5+n);vec2 v=q-c-.5-(vec2(n2,n3)-.5)*.5;float l=length(v)+1e-4,o=(l-f*.45)*26.;return v/l*sin(o*1.3)*exp(-o*o*.25)*(1.-f)*step(n3,llu*.9);}
vec3 agua(vec3 d,float t,vec3 up,vec3 li,vec3 am,float mu,float sd,vec3 a,float pr){
vec3 p=d*t,P=Up*(R+H)+p*.001;float q=mP.y,cv=max(-dot(d,up),.0015),px=t*mP.x,py=px/cv;
vec2 x=vec2(dot(p,mE1),dot(p,mE2)),vd=vec2(dot(d,mE1),dot(d,mE2));float sv=length(vd);vd=sv>1e-4?vd/sv:vec2(1.,0.);
vec2 ga=vd*min(py,px*(q>2.5?40.:16.)),gb=vec2(-vd.y,vd.x)*px;
// Viento: cambia de una región a otra y, de cerca, llega en rachas
float reg=q>.5?vn(P/95.+30.,0.)*.55+vn(P/23.+60.,0.)*.45:vn(P/40.+30.,0.),ra=q>.5?textureLod(marT,mUv(mG[4],x)+mG[4].zw,log2(py*.11+.01)).b:reg;
float cer=1.-smoothstep(2e4,9e4,t),am1=mix(1.,.62+.76*ra,cer)*(.72+.56*reg),am0=.85+.3*reg;
float k0=smoothstep(.1,4.,pr),k1=smoothstep(.02,1.3,pr)*.95+.05,k2=smoothstep(0.,.3,pr)*.75+.25;
// Olas, de largas a cortas
vec2 s=vec2(0);float v=0.,w_=0.;
if(px<(q>.5?60.:20.)&&pr>.1){float w=q>1.5?mix(smoothstep(.42,.58,ra)*1.5708,.785,smoothstep(.5,2.5,px)):0.;w_=w;
if(q>1.5&&t<420.){vec4 g=mG[0];float h=textureGrad(mar0,mUv(g,x)+g.zw,mUv(g,ga),mUv(g,gb)).a*4.-2.;h*=cos(w)*k0;x-=vd*h*min(sv/cv,6.)*(1.-smoothstep(150.,420.,t));}
if(w<1.55){vec3 o=mOla(mar0,mG[0],x,ga,gb);float e=cos(w)*am0*k0;s+=o.xy*e;v+=o.z*e*e;}
if(w>.02){vec3 o=mOla(mar0,mG[5],x,ga,gb);float e=sin(w)*am0*k0;s+=o.xy*e;v+=o.z*e*e;}}
else v+=mV.x*am0*am0*k0*k0;
if(px<(q>.5?9.:3.)){vec3 o=mOla(mar1,mG[1],x,ga,gb);float e=am1*k1;s+=o.xy*e;v+=o.z*e*e;}else v+=mV.y*am1*am1*k1*k1;
if(px<1.&&q>.5){vec3 o=mOla(mar2,mG[2],x,ga,gb);float e=am1*k2;s+=o.xy*e;v+=o.z*e*e;
if(t<45.){vec4 g=mG[2];g*=4.;vec3 c_=mOla(mar2,g,x,ga,gb);float f=(1.-smoothstep(15.,45.,t))*.55*e;s+=c_.xy*f;v+=c_.z*f*f;}}else v+=mV.z*am1*am1*k2*k2;
v+=mV.w*am1*am1;
// Olas que llegan a la orilla: ff va de 0 en el frente a 1 justo delante del siguiente
float ff=0.,fre=0.,de=.5,ll=1.-smoothstep(5.,26.,py);if(pr<2.6){vec2 mm=mManchas(x,ga,gb);de=dot(mm,vec2(.6,.4));float ph=(21.*sqrt(pr+.03)+mP.w*.57596+mm.x*8.+mm.y*1.6)/6.2832,i=floor(ph);ff=ph-i;fre=smoothstep(.28,.5,de*.6+h3(vec3(mod(i,97.),5.,7.))*.4)*smoothstep(1.3,.5,pr)*smoothstep(0.,.05,pr);
vec2 ex=dFdx(x),ey=dFdy(x);float px_=dFdx(pr),py_=dFdy(pr);vec2 gd=vec2(px_*ey.y-py_*ex.y,ex.x*py_-ey.x*px_)*sign(ex.x*ey.y-ex.y*ey.x);float l=length(gd);if(l>1e-9)s+=gd/l*fre*ll*(smoothstep(.86,.97,ff)*.42-exp(-ff*4.)*.1);}
if(llu>.01){v+=llu*.012;if(t<45.){float f=(1.-smoothstep(12.,45.,t))*.55;vec2 m=mUv(mG[3],x)+mG[3].zw;vec2 o=mGotas(m,256.)+mGotas(m+.37,160.);s+=vec2(o.x*mG[3].x-o.y*mG[3].y,o.x*mG[3].y+o.y*mG[3].x)*64.*f;}}
// Chorro de los motores al volar bajo
float esp=0.;if(soplo.w>.01&&q>.5){vec2 o=x-vec2(dot(soplo.xyz,mE1),dot(soplo.xyz,mE2));float l=length(o),f=soplo.w*smoothstep(26.,3.,l);if(f>.004){float an=atan(o.y,o.x)*.15915;
float n=textureLod(marT,vec2(an*2.,l*.02-mP.w*.6)+ra,log2(py*20.+1.)).b*.3+textureLod(marT,vec2(an*9.,l*.05-mP.w*1.3),log2(py*40.+1.)).r*.3+mTex(6.,x,ga,gb).r*.4;s=s*(1.-.55*f)+o/max(l,.2)*(n-.5+.35*sin(l*2.1-mP.w*19.+n*4.))*.5*f;v+=.03*f;esp=smoothstep(.42,.85,n+f*.3-.1)*smoothstep(1.,7.,l)*f*.9;}}
v=max(v,2e-4);float sg=sqrt(v*.5),sl=length(s);if(sl>1.3)s*=1.3/sl;
// Normal visible: de lado solo se ven las caras de las olas que miran hacia la cámara
vec3 tv=mE1*vd.x+mE2*vd.y,nm=normalize(up-(mE1*s.x+mE2*s.y)),n=normalize(nm-tv*(v*.5/(max(dot(-d,nm),0.)+.8*sg)));
float nv=clamp(dot(-d,n),0.,1.),fr=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*sg*sqrt(sg));vec3 r=reflect(d,n);
vec3 rf=mix(mCielo(r,up,sg),am*.7,smoothstep(5e4,2.5e5,t));rf*=mix(.45,1.,smoothstep(-.35,.05,dot(r,up)));
// Brillo del sol: se ensancha con la aspereza
vec3 sol=vec3(0);float cub=1.-smoothstep(.08,.5,tor);if(mu>-.02&&sd*cub>0.){vec3 h=normalize(sun-d);float vs=v*.5+2e-4,zh=max(dot(h,nm),.02),zl=max(dot(sun,nm),.01),zv=max(dot(-d,nm),.012),zz=zh*zh,e=max(1./zz-1.,0.)/vs;
sol=li*sd*cub*min((.02+.98*pow(1.-clamp(dot(-d,h),0.,1.),5.))*exp(-.5*e)/(6.2832*vs)/((1.+mLam(zl,vs)+mLam(zv,vs))*zv*zz*zz*4.),9.);}
// Dentro del agua: la luz se apaga con la profundidad, primero el rojo
float mw=max(wat.r,max(wat.g,wat.b));vec3 K=.035*mw/max(wat,vec3(mw*.06)),E=li*max(mu,0.)*.93*mix(.25,1.,sd),hon=wat*.62*mix(vec3(1),vec3(.75,1.35,1.02),smoothstep(.4,.75,reg)*.8);
float cr=sqrt(1.-(1.-cv*cv)*.56),cs=sqrt(1.-(1.-mu*mu)*.56);
vec3 w=hon*(E+am);
if(pr<60.){vec3 b=a;vec2 xf=x+vd*min(pr*sqrt(max(1.-cr*cr,0.))/cr,9.)+s*min(pr,3.)*.7;float vf=1.-smoothstep(1.,7.,py);
if(q>.5){vec2 m=mManchas(xf,ga,gb);float m3=m.x*.55+m.y*.45;b=mix(b,vec3(dot(b,vec3(.4,.4,.2)))*vec3(1.05,1.,.88),smoothstep(.3,3.,pr)*.7)*(.7+.6*m3);
b=mix(b,b*vec3(.4,.46,.34),smoothstep(.5,.78,m3+(ra-.5)*.5)*smoothstep(1.,4.,pr)*.7);
if(vf>0.){b*=mix(1.,.72+.56*mTex(8.,xf,ga,gb).a,vf);if(pr>.03&&mu>0.){float c=min(mTex(14.,xf+mP.w*vec2(.11,.07),ga,gb).g,mTex(11.,xf-mP.w*vec2(.09,.12),ga,gb).g);E*=mix(1.,.8+2.6*c,vf*smoothstep(.03,.5,pr)*exp(-pr*.12)*sd);}}}
vec3 T2=exp(-K*pr*(1./cr+1./cs)),T3=exp(-K*pr*(1./cr+1.2));float tu=exp(-pr*.9)*.25;w=w*(1.-T2)*(1.+1.6*exp(-pr*.09))+mix(b,vec3(.34,.36,.28),tu)*(E*T2+am*T3);}
w/=3.14;
// Luz que atraviesa las crestas
float cre=pow(max(dot(d,sun),0.),3.)*max(-dot(s,-vd),0.)*(1.-smoothstep(200.,1500.,t));w+=(wat/mw*.5+vec3(.02,.3,.22))*li*sd*cre*.16*k0;
// Espuma: crestas que rompen y su rastro
float wf=0.;vec3 fo=vec3(0);if(pr>.5&&(q>.5||mP.z>8.)){float lej=smoothstep(.15,1.6,py*.25);float cob=max(mP.z-5.,0.)*.0014*am1,e=textureGrad(marE,mUv(mG[0],x)+mG[0].zw,mUv(mG[0],ga),mUv(mG[0],gb)).r*am0;if(w_>.3)e=mix(e,textureGrad(marE,mUv(mG[5],x)+mG[5].zw,mUv(mG[5],ga),mUv(mG[5],gb)).r*am0,smoothstep(.3,1.27,w_));if(q>2.5)e+=textureGrad(marE,mUv(mG[1],x)+mG[1].zw,mUv(mG[1],ga),mUv(mG[1],gb)).g*am1*am1*.8;e*=k0*(1.+.14*max(mP.z-7.,0.))*smoothstep(.5-.045*(mP.z-5.),.75-.045*(mP.z-5.),ra*.6+reg*.4);
if(px<60.&&e>.003){vec4 m=mTex(5.,x,ga,gb);float fi=q>.5?mix(m.r,mTex(21.,x,ga,gb).r,.35):m.r;float em=e/(1.+e*.55);wf=mix(smoothstep(1.-em,1.5-em,fi),mix(e*.5,cob,smoothstep(1.,10.,px)),lej);w+=hon*(E+am)*min(e,1.)*1.6;}else if(px>=60.)wf=cob;}
// Orilla: olas que avanzan hacia la arena y se deshacen, y la lámina de agua que sube y baja
if(pr<2.6){w*=1.-.28*fre*smoothstep(.8,1.,ff)*ll;vec4 m=mTex(6.,x+vd*.3,ga,gb);float te=mTex(17.,x,ga,gb).r,e=fre*(exp(-ff*16.)*1.1+exp(-ff*3.5)*.62)+smoothstep(1.,0.,pr)*.15*(.4+de);
wf=max(wf,mix(e*.4,min(smoothstep(1.-e,1.45-e,m.r*.62+te*.38)*.95,1.),ll));
float z=.016*(.5+.5*sin(mP.w*.57596+de*16.))*(.5+de),ba=smoothstep(z,z+.005,pr),bo=exp(-abs(pr-z)*330.)*ll*(.25+.75*te);
if(ba<1.){vec3 c=a*(.38+.24*m.a)*(E+am)/3.14,r2=reflect(d,normalize(up-(mE1*s.x+mE2*s.y)*.12));w=mix(c,w,ba);rf=mix(mCielo(r2,up,.03),rf,ba);fr=mix(.02+.98*pow(1.-cv,5.),fr,ba);sol*=mix(.35,1.,ba);wf*=ba;}wf=max(wf,bo*.9);}
wf=clamp(max(wf,esp),0.,1.);
// A lo lejos el reflejo del sol se contiene: si no, quema en blanco todo el horizonte
sol/=1.+max(sol.r,max(sol.g,sol.b))*.14*smoothstep(300.,9000.,t);
vec3 c=mix(w,rf,fr)+sol*(1.-wf);return mix(c,(E*1.02+am)*.78/3.14,wf*.93);}
`;

// ---- Cálculo del oleaje ----
// Espectro de las olas: cuánta energía hay en cada longitud de onda. kp: la dominante · al: fuerza, según el viento
const glOndas = `uniform vec4 on;uniform vec3 la,gi,lo,hi;uniform float n,an;const float PI=3.14159265;
float az(uvec3 q){uint h=q.x*374761393u+q.y*668265263u+q.z*1440662683u;h=(h^(h>>13))*1274126177u;h^=h>>16;h=(h^(h>>13))*1274126177u;h^=h>>16;return (float(h&0xffffffu)+.5)/16777216.;}
vec2 gau(ivec2 i,int c){uvec2 u=uvec2(i);float r=sqrt(-2.*log(az(uvec3(u,c*2+1)))),b=6.28318*az(uvec3(u,c*2+2));return r*vec2(cos(b),sin(b));}
float pot(vec2 k,int c){float q=length(k),L=la[c];if(q<max(lo[c],1e-5)||q>=hi[c])return 0.;float kp=on.x,u=sqrt(q/kp)-1.,s=on.y*.5/(q*q*q)*exp(-1.25*kp*kp/(q*q))*pow(3.3,exp(-u*u/(q>kp?.0162:.0098)));
float e=q<kp?10.:max(1.3,10.*pow(q/kp,-.55)),f=pow(max(.5+.5*cos(atan(k.y,k.x)+gi[c]-an),1e-4),e)*sqrt(e+.25)/3.545;
float sw=.045*.045*exp(-pow((q-.06)/.014,2.))/(.014*1.77)*pow(max(.5+.5*cos(atan(k.y,k.x)+gi[c]-an-1.1),1e-4),60.)*2.2;
float dk=2.*PI/L;return .5*(s*f+sw*4.)/q*dk*dk;}
`;
const marIni =
    glOndas +
    `void main(){ivec2 g=ivec2(gl_FragCoord.xy);int N=int(n),c=g.x/N;ivec2 i=ivec2(g.x%N,g.y),m=(ivec2(N)-i)%N;if(i.x==N/2||i.y==N/2){gl_FragColor=vec4(0);return;}
vec2 k=6.2831853/la[c]*vec2(i.x<N/2?i.x:i.x-N,i.y<N/2?i.y:i.y-N);float e=1./(.002*la[c]);gl_FragColor=e*vec4(gau(i,c)*sqrt(pot(k,c)*.5),gau(m,c)*vec2(1,-1)*sqrt(pot(-k,c)*.5));}`,
  // Cada ola gira a su ritmo: las largas corren más (ω² = g·k). Se guardan altura y desplazamiento juntos, en dos números complejos
  marGira = `uniform sampler2D a;uniform vec3 la;uniform float n,tt,g,w0;void main(){ivec2 p=ivec2(gl_FragCoord.xy);int N=int(n),c=p.x/N;ivec2 i=ivec2(p.x%N,p.y);vec2 k=6.2831853/la[c]*vec2(i.x<N/2?i.x:i.x-N,i.y<N/2?i.y:i.y-N);float q=length(k);
vec4 h=texelFetch(a,p,0);float w=floor(sqrt(g*q*(1.+q*q/137000.))/w0+.5)*w0*tt;vec2 e=vec2(cos(w),-sin(w)),H=vec2(h.x*e.x-h.y*e.y,h.x*e.y+h.y*e.x)+vec2(h.z*e.x+h.w*e.y,-h.z*e.y+h.w*e.x);vec2 u=q>0.?k/q:vec2(0);gl_FragColor=vec4(H*(1.-u.x),vec2(-H.y,H.x)*u.y);}`,
  // Transformada de Fourier inversa, de cuatro en cuatro. eje: 0 filas, 1 columnas · ps: tamaño ya resuelto · ct: trozo que se extrae al final (-1 = todos)
  marFft = `uniform sampler2D a;uniform float n,ps,eje,ct;void main(){ivec2 g=ivec2(gl_FragCoord.xy);int N=int(n),P=int(ps),c=ct<0.?g.x/N:int(ct);ivec2 b=ivec2(g.x%N,g.y);int i=eje<.5?b.x:b.y,j=(i/(P*4))*P+i%P;float an=6.2831853*float(i%(P*4))/float(P*4);vec2 w=vec2(cos(an),sin(an)),u=vec2(1,0);vec4 s=vec4(0);
for(int m=0;m<4;m++){int q=j+m*(N/4);vec4 v=texelFetch(a,eje<.5?ivec2(c*N+q,b.y):ivec2(c*N+b.x,q),0);s+=vec4(v.x*u.x-v.y*u.y,v.x*u.y+v.y*u.x,v.z*u.x-v.w*u.y,v.z*u.y+v.w*u.x);u=vec2(u.x*w.x-u.y*w.y,u.x*w.y+u.y*w.x);}gl_FragColor=s;}`,
  // Junta el agua hacia las crestas y mide su inclinación. J: cuánto se aprieta (menos de 0 = la ola se dobla)
  glPliegue = `uniform float pic,n;const float EE=.002;
void pliegue(sampler2D a,vec2 uv,out vec2 s,out float h,out float J){vec2 x=uv;for(int i=0;i<2;i++)x=uv-pic*EE*texture2D(a,x).gb;float t=1./n;vec3 dx=(texture2D(a,x+vec2(t,0)).rgb-texture2D(a,x-vec2(t,0)).rgb)*EE*.5*n,dy=(texture2D(a,x+vec2(0,t)).rgb-texture2D(a,x-vec2(0,t)).rgb)*EE*.5*n;
float xx=1.+pic*dx.g,zz=1.+pic*dy.b,xz=pic*dx.b,zx=pic*dy.g;J=xx*zz-xz*zx;h=texture2D(a,x).r;s=vec2(dx.r*zz-dy.r*xz,dy.r*xx-dx.r*zx)/max(J,.3);}
`,
  marForma =
    glPliegue +
    `uniform sampler2D a;uniform float L;void main(){vec2 s;float h,J;pliegue(a,uv_,s,h,J);s=clamp(s,-.8,.8);gl_FragColor=vec4((s+.8)/1.6,dot(s,s)*10.,h*EE*L*.25+.5);}`,
  // La espuma nace donde la ola se dobla y se va deshaciendo
  marEspuma =
    glPliegue +
    `uniform sampler2D a,b,c;uniform vec2 um,an;uniform float dt,ini;void main(){vec2 s;float h,J,K;pliegue(a,uv_,s,h,J);pliegue(b,uv_,s,h,K);vec2 f=clamp((um-vec2(J,K))/an,0.,1.),q=vec2(1.5/n,0);
vec2 v=ini>.5?vec2(0):texture2D(c,uv_).rg*.8+(texture2D(c,uv_+q).rg+texture2D(c,uv_-q).rg+texture2D(c,uv_+q.yx).rg+texture2D(c,uv_-q.yx).rg)*.05;gl_FragColor=vec4(max(v*exp(-dt*vec2(.32,.6)),f),0.,1.);}`,
  // Dibujos fijos que se repiten sin costura
  marDibujo = `float az(vec2 p,float n){p=mod(p,n);return fract(sin(dot(p,vec2(127.1,311.7))+n)*43758.5453);}
float ru(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(az(i,n),az(i+vec2(1,0),n),f.x),mix(az(i+vec2(0,1),n),az(i+vec2(1,1),n),f.x),f.y);}
float fb(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ru(p+float(i)*.137,n);n*=2.;a*=.5;}return s/.97;}
vec2 ce(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i,d=vec2(9);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(az(i+g,n),az(i+g+.5,n+.01)),r=g+o-f;float l=dot(r,r);if(l<d.x){d.y=d.x;d.x=l;}else if(l<d.y)d.y=l;}return sqrt(d);}
void main(){vec2 p=uv_,w=vec2(fb(p+.3,6.),fb(p+.7,6.))-.5,q=p+w*.13;vec2 a=ce(q,9.),b=ce(q+.21,21.),c=ce(p+w*.05+.43,47.);
float e=(1.-smoothstep(0.,.34,a.y-a.x))*.5+(1.-smoothstep(0.,.4,b.y-b.x))*.36+(1.-smoothstep(0.,.5,c.y-c.x))*.3+(fb(p+.11,8.)-.5)*1.1+.06;
vec2 u=p*6.28318-250.,k=u;float s=1.;for(int i=0;i<5;i++){float t=3.1*(1.-3.5/float(i+1));k=u+vec2(cos(t-k.x)+sin(t+k.y),sin(t-k.y)+cos(t+k.x));s+=1./length(vec2(u.x/(sin(k.x+t)/.005),u.y/(cos(k.y+t)/.005)));}s=1.17-pow(s/5.,1.4);
gl_FragColor=vec4(smoothstep(-.02,1.02,e),clamp(pow(abs(s),8.)*.9,0.,1.),smoothstep(.2,.8,fb(p,5.)),fb(p*1.,90.));}`,
  // El cielo que se refleja: color del aire, nubes (por la sombra que dejan) y el gris de la tormenta
  marCielo = `uniform vec3 mE1,mE2;uniform float tor;void main(){vec2 q=uv_*2.-1.;float m=dot(q,q);if(m>1.){q/=sqrt(m);m=1.;}vec3 d=normalize(mE1*q.x*2.+mE2*q.y*2.+Up*(1.-m)),e;float c=max(dot(d,Up),.012);d=normalize(d+Up*(c-dot(d,Up)));
float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up)),mu=dot(Up,sun);vec2 k=shell(b,s,90.);vec3 o=ar*af>0.&&k.y>0.?scat(d,b,max(k.x,0.),k.y,9,e):vec3(0);
if(mu>-.05&&H<3.){float l=min(3./c,60.),f=min((1.-nubeS(d*l-sun*min(3./max(mu,.08),20.)))*1.16,1.)*exp(-l*.03);o=mix(o,(lightT(3.,mu)*20.*smoothstep(-.05,.06,mu)*.22+vec3(.35,.5,.8)*.3*smoothstep(-.2,.3,mu)),f*.75);}
o=mix(o*(1.-.84*tor),ds.rgb/.42,clamp(sk*(1.-.3*c),0.,1.))+vec3(.02,.1,.06)*.6*au+NOCHE*min(ar,1.);gl_FragColor=vec4(o,1.);}`;

let marP = null, // pasadas y texturas del oleaje
  marN = 0,
  marAf = 0,
  marVez = 0,
  marT0 = -1,
  marMueve = { b: -1, u: V(0, 1, 0), x: 0, y: 0 };
// Una pasada en la tarjeta gráfica. Devuelve si de verdad se dibujó
const marPasa = (p, destino) => {
  const f = ren.info.render.frame;
  pasar(p, destino);
  return ren.info.render.frame != f;
};
const crearMar = (n, af) => {
  const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter },
    rep = { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter },
    mip = { ...rep, ...marMips },
    v = valor => ({ value: valor }),
    com = { n: v(n), la: v(V(...MAR.lados)) };
  if (marP) for (const t of marP.todos) t.dispose();
  const nuevo = (x, y, m) => {
    const t = new T.WebGLRenderTarget(x, y, { ...o, ...m });
    marP.todos.push(t);
    return t;
  };
  marP = { todos: [], fijas: marP?.fijas, ...marP?.fijas };
  marP.h0 = nuevo(3 * n, n);
  marP.ida = [nuevo(3 * n, n), nuevo(3 * n, n)];
  marP.campo = [0, 1, 2].map(() => nuevo(n, n, rep));
  marP.olas = [0, 1, 2].map(() => nuevo(n, n, { ...mip, type: T.UnsignedByteType, anisotropy: af }));
  marP.esp = [0, 1].map(() => nuevo(n, n, { ...mip, anisotropy: af }));
  if (!marP.fijas) {
    const fijas = {
      ini: pasada(marIni, { ...com, on: v(new T.Vector4()), gi: v(V(...MAR.giros)), lo: v(V()), hi: v(V()), an: v(0) }),
      gira: pasada(marGira, { ...com, a: v(null), tt: v(0), g: v(9.8), w0: v((2 * Math.PI) / MAR.ciclo) }),
      fft: pasada(marFft, { ...com, a: v(null), ps: v(1), eje: v(0), ct: v(-1) }),
      forma: pasada(marForma, { ...com, a: v(null), pic: v(1), L: v(1) }),
      espuma: pasada(marEspuma, {
        ...com,
        a: v(null),
        b: v(null),
        c: v(null),
        pic: v(1),
        um: v(new T.Vector2()),
        an: v(new T.Vector2(1, 1)),
        dt: v(0),
        ini: v(1),
      }),
    };
    marP = { ...marP, ...fijas, fijas };
  }
  for (const p of ['ini', 'gira', 'fft', 'forma', 'espuma']) marP[p].u.n.value = n;
  marP.firma = '';
  marP.espIni = true;
  marN = n;
  marAf = af;
};
// Espectro para el viento de ahora: reparte las ondas entre los trozos y calcula cuánto se inclina el agua en cada uno
const ajustarOndas = () => {
  const g = BD[act_].g,
    U0 = MAR.media,
    F = 1.2e5,
    kp = (22 * Math.cbrt((g * g) / (U0 * F))) ** 2 / g,
    al = 0.076 * ((U0 * U0) / (F * g)) ** 0.22,
    c = marN > 64 ? 4 : 2.2,
    [, l1, l2] = MAR.lados,
    cortes = [0, (2 * Math.PI * c) / l1, (2 * Math.PI * c) / l2, ((2 * Math.PI) / l2) * marN * 0.34],
    firma = [act_, U0.toFixed(1), marN].join();
  if (firma == marP.firma) return false;
  const u = marP.ini.u,
    m = [0, 0, 0];
  u.on.value.set(kp, al, 0, 0);
  u.lo.value.set(cortes[0], cortes[1], cortes[2]);
  u.hi.value.set(cortes[1], cortes[2], cortes[3]);
  u.an.value = MAR.rumbo;
  for (let i = 0; i < 3; i++) {
    const a = Math.max(cortes[i], kp * 0.3),
      f = Math.pow(cortes[i + 1] / a, 1 / 60);
    for (let j = 0, k = a; j < 60; j++, k *= f) {
      const w = Math.sqrt(k / kp) - 1;
      m[i] +=
        0.5 * al * Math.exp((-1.25 * kp * kp) / (k * k)) * 3.3 ** Math.exp((-w * w) / (k > kp ? 0.0162 : 0.0098)) * Math.log(f);
    }
  }
  U.mV.value.set(...m, Math.max(0.004, 0.003 + 0.00512 * U0 - m[0] - m[1] - m[2]));
  // Solo rompen las crestas más afiladas; con más viento, muchas más
  const z = Math.max(1.4, 3.85 - U0 * 0.165),
    s = m.map(q => MAR.pica * Math.sqrt(q)),
    e = marP.espuma.u;
  e.um.value.set(1 - s[0] * z, 1 - s[1] * (z + 0.35));
  e.an.value.set(s[0] * 0.9, s[1] * 0.9);
  marP.forma.u.pic.value = e.pic.value = MAR.pica;
  marP.gira.u.g.value = g;
  if (!marPasa(marP.ini, marP.h0)) return false;
  marP.firma = firma;
  return true;
};
const pasarOlas = (t, dt) => {
  const p = marP,
    f = p.fft.u;
  p.gira.u.a.value = p.h0.texture;
  p.gira.u.tt.value = t;
  marPasa(p.gira, p.ida[0]);
  let de = 0;
  f.ct.value = -1;
  for (let eje = 0; eje < 2; eje++)
    for (let ps = 1; ps < marN; ps *= 4) {
      f.a.value = p.ida[de].texture;
      f.ps.value = ps;
      f.eje.value = eje;
      if (eje && ps * 4 == marN) {
        for (let i = 0; i < 3; i++) {
          f.ct.value = i;
          marPasa(p.fft, p.campo[i]);
        }
      } else marPasa(p.fft, p.ida[(de = 1 - de)]);
    }
  const e = p.espuma.u;
  e.a.value = p.campo[0].texture;
  e.b.value = p.campo[1].texture;
  e.c.value = p.esp[1].texture;
  e.dt.value = dt;
  e.ini.value = p.espIni ? 1 : 0;
  if (marPasa(p.espuma, p.esp[0])) p.espIni = false;
  p.esp.reverse();
};
// Dibujos fijos (una sola vez) y cielo que se refleja (cada tres fotogramas). También los usa juego/lluvia.js
const marMips = { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false };
let marDib = null,
  marCie = null,
  cieVez = 0;
const dibujosMar = () => {
  if (U.marT.value) return;
  marDib ||= {
    p: pasada(marDibujo, {}),
    t: new T.WebGLRenderTarget(512, 512, { ...marMips, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 2 }),
  };
  if (marPasa(marDib.p, marDib.t)) U.marT.value = marDib.t.texture;
  ren.setRenderTarget(null);
};
const reflejarCielo = ya => {
  marCie ||= { p: pasada(atm + marCielo, U), t: new T.WebGLRenderTarget(128, 128, { ...marMips, type: T.HalfFloatType }) };
  if (cieVez++ % 3 && !(ya && !U.marC.value)) return;
  marPasa(marCie.p, marCie.t);
  U.marC.value = marCie.t.texture;
  ren.setRenderTarget(null);
};
const hayMar = h => {
  if (!BD[act_].sea || h > 1.5e5) return false;
  let si = false;
  for (const n of shown) {
    if (n.b != act_ || !n.mesh) continue;
    if (n.mar == null) {
      const c = n.mesh.geometry.attributes.col.array;
      n.mar = false;
      for (let i = 3; i < c.length; i += 4)
        if (c[i] < 0) {
          n.mar = true;
          break;
        }
    }
    if (n.mar) si = true;
  }
  return si;
};
const moverMar = (dt, t) => {
  const h = C.length() - R,
    u = C.clone().normalize(),
    m = marMueve;
  // El plano del mar acompaña a la cámara sin girar, y se guarda cuánto se ha recorrido
  if (m.b != act_ || u.dot(m.u) < 0.995) {
    m.b = act_;
    m.x = m.y = 0;
    tang(u, U.mE1.value.set(0.3, 0.8, 0.5));
  } else {
    const d = m.u.subVectors(u, m.u);
    m.x += d.dot(U.mE1.value) * R;
    m.y += d.dot(U.mE2.value) * R;
    tang(u, U.mE1.value);
  }
  m.u.copy(u);
  U.mE2.value.crossVectors(u, U.mE1.value);
  for (let i = 0; i < 6; i++) {
    const c = Math.cos(GIROS_MAR[i]) / LADOS_MAR[i],
      s = Math.sin(GIROS_MAR[i]) / LADOS_MAR[i],
      a = m.x * c + m.y * s,
      b = m.y * c - m.x * s;
    U.mG.value[i].set(c, s, a - Math.floor(a), b - Math.floor(b));
  }
  const q = calidad().detalle,
    tt = calm ? 0 : t % MAR.ciclo;
  U.mP.value.set((2 * Math.tan((cam.fov * Math.PI) / 360)) / ren.domElement.height, q, MAR.media, tt);
  if (!hayMar(h)) return;
  MAR.media += (MAR.viento - MAR.media) * Math.min(1, dt / 12);
  const n = q ? 256 : 64,
    af = Math.min([1, 1, 2, 4][q], ren.capabilities.getMaxAnisotropy());
  if (n != marN || af != marAf) crearMar(n, af);
  marVez++;
  const nuevas = ajustarOndas();
  dibujosMar();
  reflejarCielo(true);
  // Muy arriba las olas ya no se distinguen; en calidad media y baja se mueven un fotograma sí y otro no
  if (!nuevas && (h > 4e4 || marT0 == tt || (q < 2 && marVez % 2))) return;
  // Al ver el mar por primera vez, deja pasar unos segundos para que ya haya espuma
  if (marP.espIni) for (let i = 12; i > 0; i--) pasarOlas((tt - i * 0.3 + MAR.ciclo) % MAR.ciclo, 0.3);
  const paso = marT0 < 0 ? 0 : (tt - marT0 + MAR.ciclo) % MAR.ciclo;
  marT0 = tt;
  pasarOlas(tt, Math.min(paso, 0.5));
  for (let i = 0; i < 3; i++) {
    marP.forma.u.a.value = marP.campo[i].texture;
    marP.forma.u.L.value = MAR.lados[i];
    marPasa(marP.forma, marP.olas[i]);
    U['mar' + i].value = marP.olas[i].texture;
  }
  U.marE.value = marP.esp[1].texture;
  ren.setRenderTarget(null);
};
modulo({ dibujar: moverMar });

// ---- Marca que deja la nave al volar bajo sobre el mar: el chorro aplasta las olas (U.soplo) y queda una estela de espuma ----
const N_ESTELA = 56,
  ESTELA_DURA = 6.5, // segundos
  estelaMar = [], // del punto más nuevo al más viejo: { p, lado, t, f, s }
  estelaP = new Float32Array(N_ESTELA * 6),
  estelaD = new Float32Array(N_ESTELA * 8),
  estelaG = new T.BufferGeometry();
estelaG.setAttribute('position', new T.BufferAttribute(estelaP, 3));
estelaG.setAttribute('dat', new T.BufferAttribute(estelaD, 4)); // lado, edad, fuerza y metros recorridos
estelaG.setIndex([...Array(N_ESTELA - 1)].flatMap((_, i) => [0, 1, 2, 2, 1, 3].map(v => v + i * 2)));
const estelaM = new T.Mesh(
  estelaG,
  new T.ShaderMaterial({
    uniforms: U,
    vertexShader:
      ld +
      `attribute vec4 dat;varying vec4 d_;varying float t_;void main(){d_=dat;vec4 p=modelViewMatrix*vec4(position,1.);t_=length(p.xyz);gl_Position=projectionMatrix*p;
#include <logdepthbuf_vertex>
#ifdef USE_LOGDEPTHBUF_EXT
vFragDepth*=.996;
#endif
}`,
    fragmentShader:
      lf +
      atm +
      `uniform highp sampler2D marT;varying vec4 d_;varying float t_;void main(){
#include <logdepthbuf_fragment>
float w=2.5+d_.y*13.;vec2 q=vec2(d_.x*w,d_.w);float x=abs(d_.x+(texture2D(marT,q*.012).b-.5)*1.1+(texture2D(marT,q*.05+.4).b-.5)*.5)*1.15,e=d_.z*pow(1.-d_.y,1.4)*(.75*exp(-pow((x-.62)/.22,2.))+.8*smoothstep(.85,0.,x))*smoothstep(1.,.75,abs(d_.x)),f=texture2D(marT,q*.085).r*.55+texture2D(marT,q*.27+.3).r*.45,a=max(smoothstep(1.-e,1.55-e,f)*.85,min(e,1.)*.3*f);if(a<.01)discard;
float mu=dot(Up,sun);vec3 c=(lightT(0.,mu)*20.*smoothstep(-.05,.06,mu)*max(mu,0.)+vec3(.35,.5,.8)*1.5*smoothstep(-.2,.3,mu)*mix(vec3(1),solc,.5)+vec3(.012,.016,.028))*.78/3.14;gl_FragColor=vec4(dst(tone(c),t_,1.),a);}`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
estelaM.frustumCulled = estelaM.visible = false;
estelaM.renderOrder = 3;
scene.add(estelaM);
let brumaT = 0;
const marcarMar = dt => {
  const u = up(S.p),
    agl = S.p.length() - R,
    v = S.v.length(),
    f =
      mode == 'nave' && !S.land && BD[act_].sea && agl < 70 && hondo(u) > 0.3
        ? (1 - agl / 70) * (0.45 + 0.55 * Math.max(S.thr, key.Space ? 1 : 0)) * (1 - 0.5 * ss(80, 300, v))
        : 0,
    s = U.soplo.value,
    p = u.clone().multiplyScalar(R);
  s.set(p.x - C.x, p.y - C.y, p.z - C.z, s.w + (f - s.w) * Math.min(1, dt * 4));
  for (const e of estelaMar) e.t += dt;
  while (estelaMar.length && estelaMar[estelaMar.length - 1].t > ESTELA_DURA) estelaMar.pop();
  if (estelaMar.length && estelaMar[0].b != act_) estelaMar.length = 0;
  const g = f * 1.7 * ss(12, 60, v) * ss(60, 32, agl),
    ult = estelaMar[0];
  if ((g > 0.02 || ult?.f > 0) && (!ult || ult.p.distanceTo(p) > Math.max(1.5, (v * ESTELA_DURA) / (N_ESTELA - 4)))) {
    if (estelaMar.length >= N_ESTELA - 1) estelaMar.pop();
    const lado = V()
      .crossVectors(u, v > 1 ? S.v : U.mE1.value)
      .normalize();
    estelaMar.unshift({ b: act_, p: p.clone(), lado, t: 0, f: g, s: ult ? ult.s + ult.p.distanceTo(p) : 0 });
  }
  estelaM.visible = estelaMar.length > 1 && !!U.marT.value && calidad().detalle > 0;
  if (!estelaM.visible) return;
  let n = 0;
  const poner = e => {
    const w = 1.6 + (e.t / ESTELA_DURA) * 9;
    for (const l of [-1, 1]) {
      const i = n * 3,
        j = n * 4;
      for (const [k, a] of ['x', 'y', 'z'].entries()) estelaP[i + k] = e.p[a] + e.lado[a] * w * l - C[a];
      estelaD.set([l, Math.min(1, e.t / ESTELA_DURA), e.f, e.s], j);
      n++;
    }
  };
  // El primer tramo llega hasta debajo de la nave
  if (g > 0.02) poner({ ...estelaMar[0], p, t: 0, f: g, s: estelaMar[0].s + estelaMar[0].p.distanceTo(p) });
  for (const e of estelaMar) poner(e);
  estelaG.setDrawRange(0, (n / 2 - 1) * 6);
  estelaG.attributes.position.needsUpdate = estelaG.attributes.dat.needsUpdate = true;
  // Agua pulverizada tras los motores
  brumaT += dt * g * 16;
  if (brumaT > 1 && !calm && calidad().detalle) {
    brumaT = 0;
    const d = V(0, 0, 9).applyQuaternion(S.q);
    humo(
      p.clone().add(d.addScaledVector(u, 1 - d.dot(u))),
      1.1,
      0.8,
      U.lamp.value > 0.5 ? '#2c3742' : U.tor.value > 0.4 ? '#7d858c' : '#dbe9ef',
      u.clone().multiplyScalar(3).addScaledVector(S.v, 0.25),
    );
  }
};
modulo({ dibujar: marcarMar });
