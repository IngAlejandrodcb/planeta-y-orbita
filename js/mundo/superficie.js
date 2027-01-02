// SUPERFICIE: aspecto del terreno (shader) y malla con niveles de detalle (quadtree por mundo, generado en workers).
// El color no va en los vértices: cada píxel decide su material con lo que trae la malla (humedad, temperatura, altura,
// pendiente, ríos: ver AMBIENTE en relieve.js) y con ruido a varias escalas. Así hay detalle desde el suelo hasta la órbita.
//
// Capas de datos/texturas.js: 0 pasto · 1 roca · 2 arena · 3 nieve · 4 regolito · 5 hojas · 6 tierra · 7 canchal · 8 grietas · 9 aérea · 10 copas
// El ruido 3D se lee a seis escalas, cada una ocho veces mayor que la anterior (metros que mide una repetición) y girada
const ESCALAS = [48, 384, 3072, 24576, 196608, 1572864],
  GIROS = [
    [0.3, 0.52, 0.21, 0.77],
    [-0.44, 0.17, 0.61, 0.64],
  ].map(q =>
    new T.Matrix4()
      .makeRotationFromQuaternion(new T.Quaternion(...q).normalize())
      .elements.filter((_, i) => i % 4 < 3 && i < 12)
      .map(v => +v.toFixed(7)),
  ),
  // Dónde cae el centro de un trozo dentro de cada repetición. Se calcula aquí porque en el shader no hay precisión para ello.
  origenRuido = c =>
    ESCALAS.map((e, i) => {
      const g = GIROS[i % 2];
      return V(...[0, 1, 2].map(k => ((((g[k] * c.x + g[k + 3] * c.y + g[k + 6] * c.z) / e) % 1) + 1) % 1));
    }),
  // Ejes de las coordenadas de textura en cada pareja de caras del cubo
  EJES = [
    [V(0, 1, 0), V(0, 0, 1)],
    [V(1, 0, 0), V(0, 0, 1)],
    [V(1, 0, 0), V(0, 1, 0)],
  ];
// Sombra del sol, de 0 a 1. El mapa m tiene de dos a tres zonas, cada vez más grandes (ver nucleo/luz.js); c es el punto en la primera.
// Cerca, el borde es nítido junto al objeto y se difumina con la distancia a lo que tapa el sol, como en la realidad.
// scas[0]: número de zonas (0 = sin sombras), medio lado de la primera en metros, fondo en metros y muestras · scas[1 y 2]: paso de la primera zona a las otras
// La sombra solo se desvanece en el borde de la última zona
const glCascada = `
float leeSombra(sampler2D m,vec2 p,float col){return unpackRGBAToDepth(textureLod(m,vec2((col+clamp(p.x,.002,.998))/scas[0].x,p.y),0.));}
float cascada(sampler2D m,vec3 c){if(scas[0].x<.5)return 1.;float ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),a=scas[0].y,col=1.;vec3 q=c;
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
const glNum = v => v.toFixed(7),
  // Lectura del ruido y de las fotos
  glCapas = `precision highp sampler2DArray;precision highp sampler3D;
uniform sampler2DArray tc,tf;uniform sampler3D ruido;uniform vec3 ea,eb,off,rz[6],tinte,copa;uniform float arb;
${Object.entries(PALETA)
  .map(([k, c]) => `const vec3 c_${k}=vec3(${c.map(glNum)});`)
  .join('')}
const float TS[6]=float[6](${ESCALAS.map(e => e.toFixed(1))});
const mat3 GA=mat3(${GIROS[0].map(glNum)}),GB=mat3(${GIROS[1].map(glNum)});
// KN: hasta dónde se ven las fotos del suelo cercano · PE: peso mínimo para leer un lado de la roca
#if DETALLE>1
#define KN 1.
#define PE .12
#elif DETALLE>0
#define KN .6
#define PE .2
#else
#define KN .45
#define PE .3
#endif
vec3 vo,T_,B_,pa,pb;float fp,kn,alt,hon=1.;vec2 vt,dX,dY,dA;
// Ruido a la escala i. Lo que no cabe en un píxel ya llega promediado.
vec4 rui(int i){float l=log2(fp*64./TS[i]);if(l>4.6)return vec4(.5);return textureLod(ruido,rz[i]+(i%2==0?pa:pb)/TS[i],max(l,0.));}
// Ruido grande: en calidad baja solo se lee desde lejos
vec4 lejano(int i,float t){
#if DETALLE>0
return rui(i);
#else
return t>2e3?mix(vec4(.5),rui(i),smoothstep(2e3,8e3,t)):vec4(.5);
#endif
}
vec3 sube(vec4 q,int i){vec3 g=q.rgb-.5;return i%2==0?g*GA:g*GB;}
// Cada tamaño de relieve fino aparece cuando la malla ya no llega a dibujarlo
float cerca(int i,float t){return smoothstep(.6*TS[i],3.5*TS[i],t);}
vec2 salto(float i){return fract(sin(vec2(i*12.9898,i*78.233))*437.5453);}
struct Mat{vec3 c,o;float h;};
const Mat LISO=Mat(vec3(1),vec3(0),.5);
vec3 tono(vec3 p,vec2 a,vec2 b){vec3 c=textureGrad(tc,p,a,b).rgb;c*=c/.45;return p.z==1.?mix(vec3(dot(c,vec3(.3,.5,.2))),c,.55):c;}
float claro(vec4 g){return g.a*g.a/.45;}
#if DETALLE>0
#define TONO(si,p,a,b,g) (si?tono(p,a,b):vec3(claro(g)))
#else
#define TONO(si,p,a,b,g) vec3(claro(g))
#endif
// Foto L sobre el suelo, e repeticiones por metro. k (0 a 1) elige entre copias desplazadas para que no se note la repetición.
// color: con falso basta una lectura y solo se saca lo clara u oscura que es la foto.
// pv: dirección de la mirada sobre el suelo por la profundidad del relieve; lo alto tapa a lo bajo al mirar de lado.
Mat capa(float L,float e,float k,vec2 pv,bool color){vec2 u=vt*e,a=dX*e,b=dY*e;Mat m=Mat(vec3(0),vec3(0),0.);
#if DETALLE>1
float q=k*9.,i=floor(q),f=smoothstep(.36,.64,q-i);
for(int j=0;j<2;j++){float w=j==0?1.-f:f;if(w<.02)continue;vec3 p=vec3(u+salto(i+float(j)),L);
if(pv!=vec2(0)){float l=max(0.,log2(fp*e*float(textureSize(tf,0).x)));p.xy+=pv*e*(textureLod(tf,p,l).b-.6);
#if DETALLE>2
p.xy+=pv*e*.5*(textureLod(tf,p,l).b-.6);
#endif
}
vec4 g=textureGrad(tf,p,a,b);m.c+=w*TONO(color,p,a,b,g);m.h+=w*g.b;m.o+=w*(T_*(g.r-.502)+B_*(g.g-.502));}
#else
vec3 p=vec3(u,L);vec4 g=textureGrad(tf,p,a,b);m.c=TONO(color,p,a,b,g);m.h=g.b;m.o=T_*(g.r-.502)+B_*(g.g-.502);
#endif
return m;}
// Solo relieve, para las escalas grandes
vec4 forma(float L,float e,out vec3 o){vec4 g=textureGrad(tf,vec3(vt*e,L),dX*e,dY*e);o=T_*(g.r-.502)+B_*(g.g-.502);return g;}
// Pared de roca: la foto se proyecta de lado, con las capas en horizontal, y desde arriba en lo llano
Mat pared(float e,vec3 n,vec3 up,vec2 wv){vec3 w=vec3(abs(dot(n,T_)),abs(dot(n,B_)),max(dot(n,up),0.)*.75);w*=w;w*=w;w/=w.x+w.y+w.z;Mat m=Mat(vec3(0),vec3(0),0.);float s=0.;
#define LADO_(W,UV,DX,DY,E1,E2) if(W>PE){vec3 p=vec3((UV+wv)*e,1.);vec2 a=(DX)*e,b=(DY)*e;vec4 g=textureGrad(tf,p,a,b);s+=W;m.h+=W*g.b;m.o+=W*(E1*(g.r-.502)+E2*(g.g-.502));m.c+=W*TONO(e>.1,p,a,b,g);}
LADO_(w.x,vec2(vt.y,-alt),vec2(dX.y,-dA.x),vec2(dY.y,-dA.y),B_,-up)
LADO_(w.y,vec2(vt.x,-alt),vec2(dX.x,-dA.x),vec2(dY.x,-dA.y),T_,-up)
LADO_(w.z,vt,dX,dY,T_,B_)
m.h/=s;m.o/=s;m.c/=s;return m;}
// Roca vista de cerca: la misma foto ocho veces más pequeña da grano a la grande
void grano(float t,vec3 n,vec3 up,inout vec3 c,inout vec3 o,inout float h){
#if DETALLE>1
if(t<14.){Mat r=pared(1.25,n,up,vec2(.37));float q=1.-smoothstep(5.,14.,t);c*=mix(1.,dot(r.c,vec3(.33)),q*.6);o+=r.o*q*.8;h=mix(h,h*.6+r.h*.4,q);}
#endif
}
// Franjas horizontales de la roca según la altura
float estrato(float m,float d){float l=log2((abs(dA.x)+abs(dA.y))*64./m+1e-6);return textureLod(ruido,vec3(alt/m,.37+d,.5),clamp(l,0.,6.)).a;}
`,
  // Mezcla de los dos suelos con más peso: gana el que sobresale (piedras entre la hierba, hierba entre las grietas)
  glMezcla = `
void mezcla(Mat a,Mat b,vec3 ca,vec3 cb,float m,inout vec3 c,inout vec3 o,inout float h){float f=smoothstep(.34,.66,m+(b.h-a.h)*.5*smoothstep(.16,.28,m));c=mix(ca*a.c,cb*b.c,f);o=mix(a.o,b.o,f);h=mix(a.h,b.h,f);}
`;
// Un trozo de shader por tipo de suelo. Entra: t distancia, d mirada, up vertical, n0 normal de la malla, vc y va lo que trae la malla.
// Sale: a color, n normal, ao sombra de los huecos, ru aspereza, agu agua de río.
const GLSUELO = {
  pradera: `
void pinta(float t,vec3 d,vec3 up,vec3 n0,inout vec3 a,inout vec3 n,inout float ao,inout float ru,inout float agu){
float s0=1.-dot(n0,up),rug=clamp(s0*3.2+smoothstep(700.,2600.,alt)*.35,0.,1.);
#if DETALLE>0
vec4 N0=t<1400.?rui(0):vec4(.5);
#else
vec4 N0=vec4(.5);
#endif
vec4 N1=rui(1),N2=rui(2),N3=lejano(3,t),N4=t>4e3?mix(vec4(.5),rui(4),smoothstep(4e3,2e4,t)):vec4(.5),N5=t>1e5?rui(5):vec4(.5);
vec3 g=sube(N0,0)*cerca(0,t)+sube(N1,1)*cerca(1,t)+sube(N2,2)*cerca(2,t)+sube(N3,3)*cerca(3,t)+sube(N4,4)*cerca(4,t)*.6;
n=normalize(n0-(g-up*dot(g,up))*(.09+1.15*rug));
float sl=1.-dot(n,up),su=va.w,x0=N0.a-.5,x1=N1.a-.5,x2=N2.a-.5,x3=N3.a-.5,x4=N4.a-.5,tem=vc.y*40.+x2*5.+x1*3.,rd=abs(va.z)+(1.-vs_.z)*2500.;
// Humedad: más en vaguadas y riberas, menos en lomos y pendientes
float hu=vc.x+x4*.55+(N5.a-.5)*.3+x3*.5+x2*.32+x1*.16-su*.10-rug*.16+.3*(1.-smoothstep(40.,700.,rd));
// Bosque: la misma cuenta que arbolado() en relieve.js, para que lo pintado coincida con los árboles de verdad. vc.z trae las masas
// de árboles; donde la malla ya no llega a dibujarlas, las sustituye el ruido
float fer=vc.z+clamp((vc.x+x4*.55+(N5.a-.5)*.3+.3*(1.-smoothstep(40.,700.,rd))-.58)*1.3,-.45,.2)+(x3*.85+x4*.6)*smoothstep(3e4,7e4,t)+x2*1.2*smoothstep(4e3,1.1e4,t)+x1*.6;
// Pesos: 0 pasto, 1 hojas, 2 tierra, 3 canchal, 4 playa, 5 nieve
float p[6];float cal_=smoothstep(-4.,4.,tem),bos=smoothstep(-.1,.28,fer)*smoothstep(-12.,-5.,tem)*(1.-smoothstep(.16,.34,sl))*smoothstep(7.,16.,alt)*(1.-smoothstep(1250.,1750.,alt+vc.z*250.));
float ancho=30.+150.*smoothstep(60.,5.,alt),are=smoothstep(7.5,4.5,alt+x1*4.+x0*2.)+(1.-smoothstep(ancho*1.15,ancho*2.1,rd+x0*50.))*.9;
p[0]=1.;p[1]=bos*cal_*(1.15+x0*1.2+x1*.8);p[2]=1.5*smoothstep(.34,.12,hu+x0*.35)+smoothstep(.05,.13,sl+x0*.06)*.8;p[3]=smoothstep(.10,.17,sl+x1*.08+x0*.05)*(1.2+smoothstep(900.,2000.,alt))+.8*smoothstep(.32,.5,x0+x1)*rug;
p[4]=are*3.;// Desde muy arriba la nieve no tiene un borde recortado: cubre cada vez más (nie_) y se mezcla al final
float al_=smoothstep(1e4,8e4,t),tn_=tem+dot(n,sun)*2.+x0*2.-su*1.5,nie_=al_*smoothstep(3.5,-5.,tn_+x3*16.+x2*6.)*(1.-smoothstep(.2,.38,sl));p[5]=4.*(1.-al_)*smoothstep(1.5,-2.5,tn_)*(1.-smoothstep(.2,.38,sl));
float rem=smoothstep(.2,.62,vs_.y+x0*.5+x1*.3);p[2]+=rem*6.;p[3]+=rem*(3.+x0*16.);bos*=1.-rem;p[1]*=1.-rem;p[5]*=1.-rem;
float kr=smoothstep(.17,.27,sl+x1*.10+x0*.07+(s0-.1)*.3)*(1.-min(1.,p[5]*.25)*step(sl,.3));
int A=0,B=1;for(int i=1;i<6;i++)if(p[i]>p[A])A=i;B=A==0?1:0;for(int i=0;i<6;i++)if(i!=A&&p[i]>p[B])B=i;
// Color de cada suelo, con manchas grandes
float seco=smoothstep(.26,.58,hu+x0*.18);vec3 C[6];
C[0]=mix(c_pastoS,c_pastoV,seco);C[0]=mix(C[0],vec3(.044,.066,.02),smoothstep(.66,.95,hu)*.7);C[0]*=1.+x1*.35+x0*.3;C[0]=mix(C[0],vec3(.14,.12,.08),(1.-cal_)*.7);
C[1]=c_hojas*(1.+x1*.4);C[2]=mix(c_tierra,c_paramo,smoothstep(.2,-.05,hu))*(1.+x1*.4+x2*.3)*mix(vec3(1),vec3(1.06,.96,.82),smoothstep(.1,.35,x3+x4));
C[3]=c_canchal*(1.+x1*.3);C[4]=c_playa*mix(.7,1.,smoothstep(.8,2.6,alt+x1*.8))*(1.+x1*.25);C[5]=c_nieve*(1.+x1*.04);
float m=p[B]/(p[A]+p[B]);vec3 o=vec3(0);float h=.5;
kn=1.-smoothstep(60.*KN,150.*KN,t);
if(kn>0.&&kr<.99){float LA=A==0?0.:A==1?5.:A==2?6.:A==3?7.:A==4?2.:3.,LB=B==0?0.:B==1?5.:B==2?6.:B==3?7.:B==4?2.:3.;
vec2 pv=vec2(0);
#if DETALLE>1
if(t<18.)pv=vec2(dot(d,T_),dot(d,B_))/max(-dot(d,up),.3)*.05*(1.-smoothstep(8.,18.,t))*(A==3?2.2:1.);
#endif
Mat ma=capa(LA,A==4||A==5?.15625:.390625,N0.a,pv,true),mb=LISO;
#if DETALLE>0
if(m>.16)mb=capa(LB,B==4||B==5?.15625:.390625,N0.a,vec2(0),false);
#endif
float fa=A==4?.35:A==5?.7:1.3,fb=B==4?.35:B==5?.7:1.3;ma.o*=fa;mb.o*=fb;if(A==4)ma.c=mix(vec3(1),ma.c,.8);
mezcla(ma,mb,C[A],C[B],m,a,o,h);a=mix(mix(C[A],C[B],smoothstep(.34,.66,m)),a,kn);n=normalize(n+o*kn);ao=mix(1.,.45+.75*h,kn);}
else a=mix(C[A],C[B],smoothstep(.34,.66,m));
#if DETALLE>0
// A media distancia, afloramientos de piedra en las laderas
if(t>40.&&t<2.5e4&&kr<.99&&p[5]<2.){float q=smoothstep(40.,160.,t)*(1.-smoothstep(1e4,2.5e4,t));vec3 o2;vec4 f=forma(9.,.01220703,o2);float lu=claro(f);
a*=mix(1.,mix(.72+.28*lu,lu,rug),q);a=mix(a,c_canchal*lu,q*smoothstep(.55,.8,f.b+rug*.35+x1*.2-.12)*rug);n=normalize(n+o2*q*(.25+1.1*rug));}
#endif
// Bosque: de cerca están los árboles de verdad; de lejos, las copas vistas desde arriba
float lej=smoothstep(arb*.75,arb*1.05,t)*step(.01,bos);
if(lej>0.){float den=bos*.8;vec3 cv_=mix(copa,c_nieve,min(1.,p[5]*.25)*.4);
#if DETALLE>0
if(fp<9.){vec3 o3;float e=.006103516;vec4 f=forma(10.,e,o3);vec2 sv=vec2(dot(sun,T_),dot(sun,B_))/max(dot(sun,up),.25);float th=1.-den*1.05,k=smoothstep(th,th+.05+fp*.03,f.b)*step(.06,f.b);
float so=textureGrad(tf,vec3((vt+sv*6.)*e,10.),dX*e,dY*e).b;so=smoothstep(max(f.b,th)+.12,max(f.b,th)+.3,so);
vec3 cc=cv_*claro(f)*(1.1+x1*.6+x0*.4)*mix(vec3(1.25,1.15,1.),vec3(1),seco),c0=a*(1.-.55*den);float q=1.-smoothstep(3.,9.,fp);
a=mix(a,mix(mix(a,cv_*1.05,den),mix(c0,cc,k)*(1.-.7*so),q),lej);n=normalize(mix(n,n+o3*1.1,lej*k*q));}else
#endif
a=mix(a,cv_*(1.05+x1*.5+x2*.5)*mix(vec3(1.25,1.15,1.),vec3(1),seco),den*lej);}
// Roca
if(kr>.01){float bd=smoothstep(.3,.7,estrato(300.,x2*.2)+x0*.2);vec3 cr=mix(c_rocaB,c_rocaA,bd)*(1.+x1*.5)*mix(vec3(1),vec3(1.1,.98,.84),smoothstep(-.1,.2,x3));float hr=.5;vec3 or_=vec3(0);
if(t<220.*KN){Mat r=pared(.15625,n0,up,vec2(0));float q=1.-smoothstep(110.*KN,220.*KN,t);cr*=mix(vec3(1),r.c,q);or_+=r.o*q*1.5;hr=mix(hr,r.h,q);grano(t,n0,up,cr,or_,hr);}
#if DETALLE>0
if(t>20.&&t<6e3){Mat r=pared(.01953125,n0,up,vec2(x1,x2)*26.);float q=smoothstep(20.,90.,t)*(1.-smoothstep(3e3,6e3,t));cr*=mix(vec3(1),r.c,q);or_+=r.o*q*1.7;hr=mix(hr,r.h,q*.6);}
#endif
float f=smoothstep(.35,.65,kr+(hr-h)*.35);a=mix(a,cr,f);n=normalize(n+or_*f);ao=mix(ao,.5+.7*hr,f);}
a=mix(a,c_nieve,nie_*(1.-.5*bos*lej));ru=mix(.95,.5,min(1.,p[5]*.25));
// Cauce: lecho de arena y grava y, si el clima es húmedo, agua
if(rd<ancho*1.3&&alt<1500.){float w=ancho*.8-rd-x0*22.*(1.-smoothstep(2.,8.,fp))-x1*30.;agu=smoothstep(-1.-fp,1.5+fp,w)*smoothstep(.3,.42,vc.x+x3*.3)*cal_;hon=clamp(w*.09,0.,6.);}
ao*=1.+.18*min(su,0.);
if(p[5]>.5){ao=mix(ao,1.,.5);}
}`,
  arena: `
void pinta(float t,vec3 d,vec3 up,vec3 n0,inout vec3 a,inout vec3 n,inout float ao,inout float ru,inout float agu){
float s0=1.-dot(n0,up),roc=vc.z;
#if DETALLE>0
vec4 N0=t<1400.?rui(0):vec4(.5);
#else
vec4 N0=vec4(.5);
#endif
vec4 N1=rui(1),N2=rui(2),N3=lejano(3,t),N4=rui(4),N5=t>1e5?rui(5):vec4(.5);
float x0=N0.a-.5,x1=N1.a-.5,x2=N2.a-.5,x3=N3.a-.5,x4=N4.a-.5,rug=clamp(s0*3.,0.,1.)*roc;
vec3 g=sube(N0,0)*cerca(0,t)+sube(N1,1)*cerca(1,t)+sube(N2,2)*cerca(2,t)+sube(N3,3)*cerca(3,t)+sube(N4,4)*cerca(4,t)*.7;
n=normalize(n0-(g-up*dot(g,up))*(.05+.25*roc+.9*rug));float sl=1.-dot(n,up);
a=mix(c_duna,c_dunaR,clamp(smoothstep(.4,.85,vc.x+x4*.6+x3*.4)+(N5.a-.5)*.7,0.,1.))*(1.+x1*.16+x2*.3+x3*.25);
float cos_=smoothstep(.66,.86,vc.y+x2*.4+x1*.2)*smoothstep(-.05,-.3,va.w)*(1.-smoothstep(.01,.05,sl)),kr=smoothstep(.055,.15,sl+x0*.05+x1*.05)*smoothstep(.15,.5,roc),pie=roc*smoothstep(.03,.07,sl+x0*.05+x1*.06);
a=mix(a,c_costra*.8,cos_*.7);a=mix(a,mix(c_estratoA,c_estratoB,.4)*(1.+x0*.3),pie*.7);
vec3 o=vec3(0);float h=.5,are=(1.-cos_)*(1.-pie);
// Rizos del viento a tres escalas: centímetros cerca, dunas pequeñas lejos
kn=1.-smoothstep(40.*KN,120.*KN,t);
if(kn>0.&&kr<.99){Mat m=capa(pie>.5?7.:cos_>.5?8.:2.,pie>.5?.390625:cos_>.5?.1953125:.3125,N0.a,vec2(0),true);a*=mix(vec3(1),m.c,kn*(are>.5?.75:1.));o+=m.o*kn*(are>.5?.42:1.2);ao=mix(1.,.6+.6*m.h,kn);}
#if DETALLE>0
if(are>.01&&t>12.&&t<9e3){vec3 q;if(t<1200.){forma(2.,.01953125,q);o+=q*.3*are*smoothstep(12.,60.,t)*(1.-smoothstep(500.,1200.,t))*(.5+x1);}
if(t>250.){forma(2.,.0017089844,q);o+=q*.35*are*smoothstep(250.,1500.,t)*(1.-smoothstep(5e3,9e3,t));}}
#endif
n=normalize(n+o*(1.-kr));
if(kr>.01){float bd=estrato(420.,x2*.1),b2=estrato(70.,x1*.1);vec3 cr=mix(c_estratoB,c_estratoA,smoothstep(.34,.62,bd*.6+b2*.4));cr=mix(cr,c_costra*1.05,smoothstep(.62,.72,bd)*.7);cr*=1.+x1*.4;vec3 or_=vec3(0);float hr=.5;
if(t<220.*KN){Mat r=pared(.15625,n0,up,vec2(0));float q=1.-smoothstep(110.*KN,220.*KN,t);cr*=mix(vec3(1),r.c,q);or_+=r.o*q*1.5;hr=mix(hr,r.h,q);grano(t,n0,up,cr,or_,hr);}
#if DETALLE>0
if(t>20.&&t<9e3){Mat r=pared(.01953125,n0,up,vec2(x1,x2)*26.);float q=smoothstep(20.,90.,t)*(1.-smoothstep(4e3,9e3,t));cr*=mix(vec3(1),r.c,q);or_+=r.o*q*1.7;hr=mix(hr,r.h,q*.6);}
#endif
float f=smoothstep(.3,.7,kr+(hr-h)*.35);a=mix(a,cr,f);n=normalize(n+or_*f);ao=mix(ao,.5+.7*hr,f);}
}`,
  nieve: `
void pinta(float t,vec3 d,vec3 up,vec3 n0,inout vec3 a,inout vec3 n,inout float ao,inout float ru,inout float agu){
float s0=1.-dot(n0,up);
#if DETALLE>0
vec4 N0=t<1400.?rui(0):vec4(.5);
#else
vec4 N0=vec4(.5);
#endif
vec4 N1=rui(1),N2=rui(2),N3=lejano(3,t),N4=rui(4),N5=t>1e5?rui(5):vec4(.5);
float x0=N0.a-.5,x1=N1.a-.5,x2=N2.a-.5,x3=N3.a-.5,x4=N4.a-.5,rug=clamp(s0*3.,0.,1.);
vec3 g=sube(N0,0)*cerca(0,t)+sube(N1,1)*cerca(1,t)+sube(N2,2)*cerca(2,t)+sube(N3,3)*cerca(3,t)+sube(N4,4)*cerca(4,t)*.7;
n=normalize(n0-(g-up*dot(g,up))*(.07+.95*rug));float sl=1.-dot(n,up);
a=mix(c_nieve,vec3(.6,.69,.79),smoothstep(.35,.9,vc.x+x4*.6+x3*.4))*(1.+x1*.05);
// Hielo azul donde el viento se lleva la nieve, y cerca del mar
float hie=smoothstep(.58,.78,vc.y+x3*.45+x2*.45+x1*.3+x0*.15+smoothstep(60.,5.,alt)*.5)*(1.-smoothstep(.18,.3,sl));
vec3 ch=mix(c_hielo,vec3(.42,.6,.7),smoothstep(-.2,.3,x1+x0));
// Grietas del glaciar: casi paralelas, se abren y se cierran
float ga=smoothstep(.55,.72,vc.z+x3*.3)*(1.-smoothstep(.12,.25,sl)),gr=0.;
if(ga>0.&&t<3e4){float q=abs(fract((vt.x*37.+vt.y*21.)/4096.+x2*2.4+x3*6.)-.5)*96.,w=4.5*smoothstep(.02,.24,x2+x1*.3-.03);gr=ga*step(.05,w)*(1.-smoothstep(w,w+.5+fp*1.5,q))*min(1.,w/(fp*.7+.01))*(1.-smoothstep(1.2e4,3e4,t));}
vec3 o=vec3(0);float h=.5;kn=1.-smoothstep(50.*KN,140.*KN,t);float kr=smoothstep(.2,.34,sl+x0*.07+x1*.06);
if(kn>0.&&kr<.99){Mat m=capa(hie>.5?8.:3.,hie>.5?.1220703:.15625,N0.a,vec2(0),true);a*=mix(vec3(1),m.c,kn*(hie>.5?0.:1.));ch*=mix(vec3(1),m.c,kn*.6);o+=m.o*kn*(hie>.5?.25:.55);ao=mix(1.,.72+.42*m.h,kn);}
#if DETALLE>0
if(t>10.&&t<1.2e4){vec3 q;if(t<1500.){forma(3.,.01953125,q);o+=q*.5*smoothstep(10.,60.,t)*(1.-smoothstep(600.,1500.,t));}if(t>200.){forma(3.,.0017089844,q);o+=q*.45*smoothstep(200.,1200.,t)*(1.-smoothstep(6e3,1.2e4,t));}}
#endif
n=normalize(n+o*(1.-kr)*(1.-hie*.7));a=mix(a,ch,hie);ru=mix(.62,.2,hie);
a=mix(a,vec3(.045,.13,.2),gr);ao*=1.-.6*gr;
if(kr>.01){float bd=smoothstep(.3,.7,estrato(300.,x2*.2));vec3 cr=mix(c_rocaB,c_rocaA,bd)*.9*(1.+x1*.5),or_=vec3(0);float hr=.5;
if(t<220.*KN){Mat r=pared(.15625,n0,up,vec2(0));float q=1.-smoothstep(110.*KN,220.*KN,t);cr*=mix(vec3(1),r.c,q);or_+=r.o*q*1.5;hr=mix(hr,r.h,q);grano(t,n0,up,cr,or_,hr);}
#if DETALLE>0
if(t>20.&&t<6e3){Mat r=pared(.01953125,n0,up,vec2(x1,x2)*26.);float q=smoothstep(20.,90.,t)*(1.-smoothstep(3e3,6e3,t));cr*=mix(vec3(1),r.c,q);or_+=r.o*q*1.7;hr=mix(hr,r.h,q*.6);}
#endif
float f=smoothstep(.35,.65,kr+(hr-.55)*.5);a=mix(a,cr,f);n=normalize(n+or_*f);ao=mix(ao,.5+.7*hr,f);ru=mix(ru,.9,f);}
}`,
  regolito: `
// Cráteres pequeños en una cuadrícula de c metros: inclinación (xy) y brillo del borde (z)
vec3 hoyos_(float c,float k){vec2 q=vt/c,i=mod(floor(q),4096./c),f=fract(q);uvec2 w=uvec2(i);uint n=w.x*374761393u+w.y*668265263u+uint(k)*1274126177u;n=(n^(n>>13))*1274126177u;n^=n>>16;
float a=float(n&255u)/255.,b=float((n>>8)&255u)/255.,z=float((n>>16)&255u)/255.,r=.035+.24*z*z*z,m=r*1.7;if((n>>28)<(c<9.?10u:5u))return vec3(0);vec2 e=f-m-(1.-2.*m)*vec2(a,b);float l=length(e)/r;if(l>1.7)return vec3(0);
float y=float((n>>24)&255u)/255.;y=.3+.7*y*y;float s=l<1.?1.05*l:-.75*(1.7-l)*(1.7-l);s=mix(s,0.,smoothstep(.9,1.,l)*(1.-smoothstep(1.,1.1,l)));return vec3(-e/max(length(e),1e-4)*s*y,y*(smoothstep(.75,1.,l)*(1.-smoothstep(1.,1.7,l))-.5*(1.-smoothstep(.0,.9,l))));}
void pinta(float t,vec3 d,vec3 up,vec3 n0,inout vec3 a,inout vec3 n,inout float ao,inout float ru,inout float agu){
float s0=1.-dot(n0,up);
#if DETALLE>0
vec4 N0=t<1400.?rui(0):vec4(.5);
#else
vec4 N0=vec4(.5);
#endif
vec4 N1=rui(1),N2=rui(2),N3=lejano(3,t),N4=rui(4),N5=t>1e5?rui(5):vec4(.5);
float x0=N0.a-.5,x1=N1.a-.5,x2=N2.a-.5,x3=N3.a-.5,x4=N4.a-.5,rug=clamp(s0*2.5,0.,1.);
vec3 g=sube(N0,0)*cerca(0,t)+sube(N1,1)*cerca(1,t)+sube(N2,2)*cerca(2,t)+sube(N3,3)*cerca(3,t)+sube(N4,4)*cerca(4,t);
n=normalize(n0-(g-up*dot(g,up))*(.12+.6*rug));
a=mix(c_alta,c_mar,smoothstep(.05,.95,vc.x+(x4*.3+x3*.3)*step(.001,vc.x)))*(1.+x1*.16+x2*.22+x3*.25+x4*.16)*(.86+vc.z*.28);
float b=vc.y*(1.+x2*.5);a*=1.+va.w*.16;vec3 o=vec3(0);
#if DETALLE>0
for(int i=0;i<4;i++){float c=i==0?8.:i==1?32.:i==2?128.:512.,w=(i==0?1.:smoothstep(c*.5,c*2.5,t))*(1.-smoothstep(c*60.,c*160.,t));if(w>0.){vec3 q=hoyos_(c,float(i)+1.)*w;o+=(T_*q.x+B_*q.y)*(i==0?.36:.5);b+=q.z*.22;}}
#endif
kn=1.-smoothstep(40.*KN,120.*KN,t);
if(kn>0.){vec2 pv=vec2(0);
#if DETALLE>1
if(t<14.)pv=vec2(dot(d,T_),dot(d,B_))/max(-dot(d,up),.3)*.035*(1.-smoothstep(6.,14.,t));
#endif
Mat m=capa(4.,.2441406,N0.a,pv,true);a*=mix(vec3(1),m.c,kn);o+=m.o*kn*1.25;ao=mix(1.,.6+.6*m.h,kn);}
#if DETALLE>0
if(t>15.&&t<2e3){vec3 q;forma(4.,.029296875,q);o+=q*1.1*smoothstep(15.,70.,t)*(1.-smoothstep(900.,2e3,t));}
#endif
n=normalize(n+o);a*=1.+b*.85;
// Paredes: roca desnuda más clara
float kr=smoothstep(.16,.3,1.-dot(n0,up)+x0*.06);if(kr>.01&&t<4e3){Mat r=pared(t<90.?.15625:.01953125,n0,up,vec2(0));a=mix(a,c_alta*1.15*r.c,kr*.8);n=normalize(n+r.o*kr);}
a=mix(a,a*1.35,smoothstep(.1,.3,s0)*.5);
}`,
};
// Color de las copas vistas de lejos: el mismo que toman los árboles de ese mundo (hojaC en flora.js), sin el tinte, que se aplica después
const copaDe = ({ hoja, tinte: t = [1, 1, 1] }) => {
  const q = PALETA.bosque,
    c = hoja && new T.Color(hoja),
    l = q[0] * 0.3 + q[1] * 0.6 + q[2] * 0.1;
  return V(...(c ? [c.r, c.g, c.b].map((v, i) => (q[i] * 0.15 + l * v * 2.21) / t[i]) : q));
};
const tms = BD.map(
  (b, i) =>
    new T.ShaderMaterial({
      uniforms: {
        ...U,
        ...own(i),
        off: { value: V() },
        ea: { value: V() },
        eb: { value: V() },
        rz: { value: ESCALAS.map(() => V()) },
        tinte: { value: V(...(b.tinte || [1, 1, 1])) },
        copa: { value: copaDe(b) },
        arb: { value: 400 },
        tc: texColor,
        tf: texForma,
        ruido: { value: texRuido },
      },
      defines: { DETALLE: calidad().detalle },
      side: T.DoubleSide,
      vertexShader:
        ld +
        atm +
        `uniform float logDepthBufFC;attribute vec4 col,aux;attribute vec3 som;centroid varying vec3 vs_;centroid varying vec4 vc;varying vec4 va;centroid varying vec3 vn_,ex,ins;varying vec3 vp,vl;
void main(){vec4 w=modelMatrix*vec4(position,1.);vp=w.xyz;vl=position;vn_=normal;vc=col;va=aux;vs_=som;vec3 k=w.xyz*.001;float t=length(k);vec3 d=k/max(t,1e-6);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up));vec2 q=shell(b,s,90.);
ex=vec3(1);ins=q.y>0.&&ar*af>0.?scat(d,b,max(q.x,0.),min(t,q.y),t<2.5?4:t<25.?7:10,ex):vec3(0);gl_Position=projectionMatrix*viewMatrix*w;
#ifdef LEJOS
gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*logDepthBufFC-1.)*gl_Position.w;
#else
#include <logdepthbuf_vertex>
#endif
}`,
      fragmentShader:
        lf +
        atm +
        glSombra +
        glLuces +
        `uniform vec2 moj;uniform float cal;uniform vec4 sh[2];uniform float lamp,fa;centroid varying vec3 vs_;centroid varying vec4 vc;varying vec4 va;centroid varying vec3 vn_,ex,ins;varying vec3 vp,vl;` +
        glCapas +
        glMezcla +
        `vec3 cielo(vec3 r,vec3 up){float c=max(dot(r,up),.02);vec3 q=normalize(r+up*(c-dot(r,up))),e;float b=(R+H)*dot(q,Up),s=(R+H)*length(q-Up*dot(q,Up));vec2 k=shell(b,s,90.);return ar*af>0.&&k.y>0.?scat(q,b,max(k.x,0.),k.y,5,e):vec3(0);}
` +
        glAgua +
        GLSUELO[b.suelo] +
        `
void main(){
#ifndef LEJOS
#include <logdepthbuf_fragment>
#endif
float t=length(vp);vec3 d=vp/t,up=normalize(vp*.001+Up*(R+H)),n0=normalize(vn_),n=n0,a=vec3(.1);float mu=dot(up,sun),ao=1.,ru=.9,agu=0.;
vo=vl+off;alt=vc.w;vt=va.xy;dX=dFdx(vt);dY=dFdy(vt);dA=vec2(dFdx(alt),dFdy(alt));vec3 gx=dFdx(vl),gy=dFdy(vl);float la=max(length(gx),1e-5),lb=max(length(gy),1e-5);fp=pow(max(la,lb),.6)*pow(min(la,lb),.4);
vec3 li=lightT(max(alt*.001,0.),mu)*20.*smoothstep(-.05,.06,mu),am=vec3(.35,.5,.8)*1.5*luzSombra(mu)*mix(.04,1.,min(ar*1.3,1.))*mix(vec3(1),solc,.5)+vec3(.026,.034,.056)+ds.rgb*tor*9.+vec3(.02,.1,.06)*au+vec3(.5,.62,1.)*moj.y;
float sd=vs_.x;if(son>.5)sd*=sombra(vp,n);else for(int i=0;i<2;i++){vec3 q=sh[i].xyz-vp;float al=dot(q,sun);if(al>-.5&&al<60.)sd*=1.-.8*smoothstep(sh[i].w,sh[i].w*.55,length(q-sun*al));}
sd*=nubeS(vp*.001);
vec3 c=vec3(0);
if(alt>0.){T_=normalize(ea-up*dot(ea,up));B_=normalize(eb-up*dot(eb,up));pa=GA*vl;pb=GB*vl;
pinta(t,d,up,n0,a,n,ao,ru,agu);
a=clamp(a,0.,.95)*mix(tinte,vec3(1),smoothstep(.55,.8,min(a.r,min(a.g,a.b)))*.6);
a*=1.-.6*smoothstep(.45,1.,vs_.y);
float hum=1.-smoothstep(.2,1.3,alt);a*=mix(1.,.5,hum);ru=mix(ru,.3,hum);
// Lluvia: el suelo se oscurece y brilla, y en lo llano se forman charcos. La nieve no
float w=moj.x*(1.-smoothstep(.4,.65,min(a.r,min(a.g,a.b)))),cha=0.;
if(w>.01){
#if DETALLE>0
// El agua llena primero los huecos de la foto del suelo (ao), y alrededor queda una orla de barro
if(t<220.){float q=rui(0).a+(rui(1).a-.5)*.45+(textureLod(ruido,(rz[0]+pa/TS[0])*3.,max(log2(fp*4.),0.)).a-.5)*.4-(ao-.8)*.14,k=smoothstep(.3,.9,w)*smoothstep(.045,.012,1.-dot(n0,up))*(1.-smoothstep(90.,220.,t));cha=k*smoothstep(.645,.665+fp*.1,q);a*=1.-.35*k*smoothstep(.56,.65,q);}
#endif
a*=(1.-.35*w)*(1.-.4*cha);ru=mix(mix(ru,.42,w*.7),.06,cha);n=normalize(mix(n,up,cha*.97));ao=mix(ao,1.,cha);}
float nv=max(dot(n,-d),.001),nl=max(dot(n,sun),0.),nu=dot(n,up);vec3 hv=normalize(sun-d);float nh=max(dot(n,hv),0.),r2=ru*ru*ru*ru,dd=nh*nh*(r2-1.)+1.,sp_=min(r2/(3.14*dd*dd),8.)*(.03+.97*pow(1.-clamp(dot(hv,sun),0.,1.),5.))*.25;
// El polvo sin aire devuelve la luz hacia quien la envía: apenas se oscurece de lado y brilla con el sol a la espalda
if(ar<.15){float ls=2.*nl/(nl+nv+.02),fa_=acos(clamp(dot(-d,sun),-1.,1.));nl=mix(nl,min(ls,1.6)*.5*(.74+.5*exp(-fa_*2.4)),.8)*smoothstep(0.,.03,nl);sp_=0.;}
// Luz del cielo por arriba y rebote del suelo soleado por abajo
vec3 cie=am*(ar<.15?1.:2.1)*ao*(.55+.45*nu)*mix(.75,1.,sd),reb=li*max(mu,0.)*.11*(1.15-nu)*ao*mix(vec3(.16,.14,.11),a,.5)*2.2;
c=(a*(li*nl*sd+luzF(vp,n)+luzLuna(n,up)*ao+cie+reb+vec3(1.,.93,.8)*lamp*9.*exp(-t/45.)))/3.14+li*sp_*nl*sd+am*hum*.04;
if(w>.01){vec3 re=reflect(d,n);c=mix(c,mix(cielo(re,up),ds.rgb,min(tor*1.2,1.)),(.02+.98*pow(1.-nv,5.))*w*mix(.1*smoothstep(.1,.5,dot(re,up)),1.,cha));}}
if(alt<=0.||agu>.01){if(alt<=0.)a=vec3(.3,.26,.18);vec3 w=agua(d,t,up,li,am,mu,sd,alt<=0.?a:a*.6,alt<=0.?-alt:10.+hon*4.)+luzF(vp,up)*.06;c=alt<=0.?w:mix(c,w,agu);}
gl_FragColor=vec4(dst(tone(c*ex+ins),t,fa),1.);}`,
    }),
);
// Los trozos que no tocan la cámara llevan la profundidad por vértice, igual que las plantas: como el shader no la escribe, la tarjeta gráfica
// descarta sin calcularlos los montes que quedan detrás de otros. Con triángulos tan pequeños respecto a la distancia, el error es inapreciable
const tmsL = tms.map(
  ({ uniforms, vertexShader, fragmentShader, defines, side }) =>
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines: { ...defines, LEJOS: 1 }, side }),
);
// El detalle del shader se elige al compilar: las calidades bajas no cargan con lo que no usan
let finura = 1.5; // un trozo se parte en cuatro cuando está a menos de estas veces su tamaño
const ajustarDetalle = () => {
  const q = calidad();
  finura = [1.3, 1.5, 1.5, 1.8][q.detalle];
  for (const m of [...tms, ...tmsL]) {
    m.uniforms.arb.value = q.flora * 18; // metros con árboles de verdad (ver flora.js)
    if (m.defines.DETALLE == q.detalle) continue;
    m.defines.DETALLE = q.detalle;
    m.needsUpdate = true;
  }
};
const M = N + 3,
  ix = [];
for (let y = 0; y < M - 1; y++)
  for (let x = 0; x < M - 1; x++) {
    const a = y * M + x;
    ix.push(a, a + 1, a + M, a + 1, a + M + 1, a + M);
  }
const IDX = new T.BufferAttribute(new Uint16Array(ix), 1);
let ws = [],
  sucios = [], // trozos que hay que volver a generar porque un cráter los cambió
  jobs = new Map(),
  jid = 0;
const got = (n, r) => {
  const g = new T.BufferGeometry();
  g.setIndex(IDX);
  g.setAttribute('position', new T.BufferAttribute(r.pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(r.nor, 3));
  g.setAttribute('col', new T.BufferAttribute(r.col, 4));
  g.setAttribute('aux', new T.BufferAttribute(r.aux, 4));
  g.setAttribute('som', new T.BufferAttribute(r.som, 3));
  g.computeBoundingSphere();
  const tm = tms[n.b],
    m = new T.Mesh(g, tm);
  m.matrixAutoUpdate = true;
  m.visible = false;
  const o = V(...n.c.toArray().map(v => ((v % 1024) + 1024) % 1024)),
    z = origenRuido(n.c),
    u = tm.uniforms;
  m.onBeforeRender = () => {
    u.off.value.copy(o);
    u.ea.value.copy(EJES[n.f >> 1][0]);
    u.eb.value.copy(EJES[n.f >> 1][1]);
    for (let i = 0; i < z.length; i++) u.rz.value[i].copy(z[i]);
    m.material.uniformsNeedUpdate = true;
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
        ')(BD);onmessage=e=>{const[d,f,l,i,j,c,b,h]=e.data;setHoyos(b,h);setB(b);const r=build(f,l,i,j,c);postMessage([d,r],[r.pos.buffer,r.nor.buffer,r.col.buffer,r.aux.buffer,r.som.buffer])}',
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
  if (!hid && n.l < 18 && dist < n.size * (n.l < 4 ? 3 : finura)) {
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
  ajustarDetalle();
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
    for (const m of [tms[b], tmsL[b]]) {
      m.transparent = b != act_ && near;
      m.blending = m.transparent ? T.AdditiveBlending : T.NormalBlending;
    }
    if (h < R * 400) roots[b].forEach(n => visit(n, hz));
    else
      roots[b].forEach(n => {
        // De un mundo tan lejano solo se ve un punto: sobra el detalle que quedó de cuando se pisó
        n.kids?.forEach(drop);
        n.kids = null;
        if (!n.mesh) want.push([n, 1]);
      });
    for (let i = k; i < shown.length; i++) {
      const n = shown[i];
      n.mesh.visible = true;
      n.mesh.position.subVectors(n.c, C);
      n.mesh.material = (n.c.distanceTo(C) > n.size * 1.8 ? tmsL : tms)[b];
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
    hoyos[n.b].filter(h => Math.hypot(n.d.x - h[0], n.d.y - h[1], n.d.z - h[2]) * BD[n.b].R < n.size * 0.75 + h[3] * 2.5);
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
