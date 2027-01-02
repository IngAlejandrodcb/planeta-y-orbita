// IMAGEN FINAL: la escena se dibuja con luz real (sin límite de brillo) y aquí pasa por una cámara:
// sombras de contacto, resplandor, rayos de sol, destellos de la lente, exposición automática, revelado de película y suavizado de bordes.
// Orden: escena (con las sombras de contacto entre lo opaco y lo transparente) → medir → resplandor → rayos → revelado → acabado.
const pasada = (fs, un, vs = '') => {
    const m = new T.Mesh(
      fsq,
      new T.ShaderMaterial({
        uniforms: un,
        vertexShader:
          'varying vec2 uv_;' +
          (vs.includes('void main') ? vs : vs + 'void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'),
        fragmentShader: 'varying vec2 uv_;' + fs,
        depthTest: false,
        depthWrite: false,
      }),
    );
    m.frustumCulled = false;
    const s = new T.Scene();
    s.add(m);
    return { s, u: un, m: m.material };
  },
  camP = new T.Camera(),
  NIV = 6;
// Distancia en metros a partir de la profundidad logarítmica guardada. z: textura de profundidad · tn: tangentes de media vista
const glProf = `uniform highp sampler2D z;uniform vec2 tn;
float lej(vec2 u){return exp2(textureLod(z,u,0.).r*${Math.log2(cam.far + 1).toFixed(6)})-1.;}
vec3 pos(vec2 u){return vec3((u*2.-1.)*tn,-1.)*lej(u);}
`;
const prof_ = { value: null },
  tn_ = { value: new T.Vector2() },
  solV = { value: V() }, // dirección del sol vista desde la cámara
  solP = { value: new T.Vector3() }, // lugar del sol en la imagen y si está delante
  tex = () => ({ value: null }),
  v2 = () => ({ value: new T.Vector2() });

// ---- Sombras de contacto ----
// Cuánto cielo ve cada punto: se busca el horizonte en varias direcciones de la imagen. Además, una sombra corta hacia el sol para la hierba y los
// detalles que no llegan al mapa de sombras. Solo oscurece la luz del cielo: lo que está a pleno sol apenas cambia.
const ocluir = pasada(
    glProf +
      `uniform vec2 px;uniform vec3 solV;uniform float np,sl,ba,lu,son;uniform mat4 ms;uniform sampler2D smap;uniform vec4 scas[4];
#include <packing>
` +
      glCascada +
      `void main(){float w=lej(uv_);if(w>3e5){gl_FragColor=vec4(1.,1.,0.,1.);return;}
vec3 P=pos(uv_),a=pos(uv_+vec2(px.x,0.))-P,b=P-pos(uv_-vec2(px.x,0.)),c=pos(uv_+vec2(0.,px.y))-P,d=P-pos(uv_-vec2(0.,px.y));
vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)),V_=normalize(-P);
ivec2 g=ivec2(gl_FragCoord.xy);float r1=float((((g.x+g.y)&3)<<2)+(g.x&3))/16.,r2=.25*float((g.y-g.x)&3);
float rad=.9+.1*w,rp=min(.5*rad/(w*tn.y),.24),vis=0.;P*=.9995;
for(float s=0.;s<sl;s++){float f=(s+r1)*3.14159/sl;vec2 om=vec2(cos(f),sin(f));vec3 dr=vec3(om,0.),od=dr-dot(dr,V_)*V_,ax=normalize(cross(dr,V_)),pn=N-ax*dot(N,ax);
float ln=max(length(pn),1e-4),cn=clamp(dot(pn,V_)/ln,0.,1.),n=sign(dot(od,pn))*acos(cn);vec2 h=vec2(-1.);
for(float j=0.;j<np;j++){float q=(j+fract(r2+s*.618))/np;q=q*q*rp+px.y;vec2 o=om*q*vec2(tn.y/tn.x,1.);
vec3 A=pos(uv_+o)-P,B=pos(uv_-o)-P;float la=length(A),lb=length(B);
h=max(h,vec2(mix(-1.,dot(A,V_)/la,clamp(2.-2.*la/rad,0.,1.)),mix(-1.,dot(B,V_)/lb,clamp(2.-2.*lb/rad,0.,1.))));}
float h0=n+max(-acos(h.y)-n,-1.5708),h1=n+min(acos(h.x)-n,1.5708);
vis+=ln*.25*(2.*cn+2.*(h0+h1)*sin(n)-cos(2.*h0-n)-cos(2.*h1-n));}
vis=clamp(vis/sl,0.,1.);vis=mix(1.,vis,exp(-w*lu));
float nl=max(dot(N,solV),0.)*ba,co=1.;
if(nl>.01&&w<400.){vec3 q=(ms*vec4(P+N*.03,1.)).xyz;if(son>.5)nl*=.1+.9*cascada(smap,q);
float L=.1+.035*w,gr=.03+.02*w;for(float j=0.;j<6.;j++){vec3 Q=P+N*.004*w+solV*L*(j+r1*.9+.1)/6.;vec2 u=(Q.xy/-Q.z)/tn*.5+.5;float e=-Q.z-lej(u);if(e>.002*w&&e<gr){co=.45;break;}}}
co=mix(1.,co,smoothstep(400.,150.,w));
nl*=3.;gl_FragColor=vec4((vis*sqrt(vis)+nl*co)/(1.+nl),1.,texture2D(z,uv_).r,1.);}`,
    {
      z: prof_,
      tn: tn_,
      solV,
      px: v2(),
      np: { value: 4 },
      sl: { value: 2 },
      ba: { value: 1 },
      lu: { value: 0 },
      ms: { value: new T.Matrix4() },
      smap: U.smap,
      son: U.son,
      scas: U.scas,
    },
  ),
  // Promedio de 4x4 que respeta los bordes: quita el grano del paso anterior
  alisar = pasada(
    `uniform sampler2D a;uniform vec2 px;void main(){vec4 c=texture2D(a,uv_);float l=texture2D(a,uv_-vec2(px.x,0.)).b,r=texture2D(a,uv_+vec2(px.x,0.)).b,d=texture2D(a,uv_-vec2(0.,px.y)).b,u=texture2D(a,uv_+vec2(0.,px.y)).b;
vec2 g=vec2(abs(r-c.b)<abs(c.b-l)?r-c.b:c.b-l,abs(u-c.b)<abs(c.b-d)?u-c.b:c.b-d);float s=0.,t=0.;
for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 o=vec2(x,y);vec4 q=textureLod(a,uv_+o*px,0.);float w=exp(-abs(q.b-c.b-dot(o,g))*900.);s+=q.r*w;t+=w;}
gl_FragColor=vec4(s/t,1.,c.b,1.);}`,
    { a: tex(), px: v2() },
  );
// Se multiplica sobre lo ya dibujado justo antes del fuego, el humo y las nubes, que así no se ensucian
const contacto = new T.Mesh(
  fsq,
  new T.ShaderMaterial({
    uniforms: { a: tex(), z: prof_, px: v2() },
    vertexShader: 'varying vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D a;uniform highp sampler2D z;uniform vec2 px;varying vec2 uv_;
void main(){float d=texture2D(z,uv_).r;if(d>.99999)discard;vec2 q=uv_/px-.5,f=fract(q),b=(floor(q)+.5)*px;float s=0.,t=0.;
for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec4 c=textureLod(a,b+o*px,0.);vec2 m=mix(1.-f,f,o);float w=(m.x*m.y+.02)/(.0004+abs(c.b-d));s+=c.r*w;t+=w;}
gl_FragColor=vec4(vec3(s/t),1.);}`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.ZeroFactor,
    blendDst: T.SrcColorFactor,
  }),
);
contacto.frustumCulled = contacto.visible = false;
contacto.renderOrder = -5;
scene.add(contacto);

// ---- Exposición ----
// Promedio de la luz de la imagen, sin contar lo negro, que se sigue despacio como el ojo. El resultado es un solo píxel
const medir = pasada(
    `uniform sampler2D a,b;uniform float k;void main(){float s=0.,t=.06;for(int y=0;y<12;y++)for(int x=0;x<20;x++){vec2 u=(vec2(x,y)+.5)/vec2(20.,12.);
float l=dot(min(textureLod(a,u,0.).rgb,vec3(6.)),vec3(.2126,.7152,.0722));if(!(l>0.))l=0.;float w=smoothstep(.002,.04,l)*(1.-.6*dot(u-.5,u-.5)*4.)/240.;s+=w*log2(max(l,1e-4)/.17);t+=max(w,0.);}
float e=clamp(exp2(-.34*s/t),.74,1.9),v=texture2D(b,vec2(.5)).r;gl_FragColor=vec4(k>=1.||!(v>0.)?e:mix(v,e,k),0.,0.,1.);}`,
    { a: tex(), b: tex(), k: { value: 1 } },
  ),
  expo_ = tex();

// ---- Resplandor ----
// Solo brilla lo que es mucho más luminoso que una pared blanca al sol; el resto deja un velo mínimo, como en una lente de verdad
const bajar = pasada(
    `uniform sampler2D a;uniform vec2 px;uniform float ini;varying float ev;vec3 t(float x,float y){vec3 c=min(texture2D(a,uv_+px*vec2(x,y)).rgb,vec3(60.));return c;}
vec3 g(vec3 c){if(ini<.5)return c;c*=ev;float l=max(c.r,max(c.g,c.b));return c*(.05+.95*smoothstep(1.3,4.5,l))/(1.+.06*l);}
void main(){vec3 m=t(0.,0.),a1=t(-1.,-1.),a2=t(1.,-1.),a3=t(-1.,1.),a4=t(1.,1.),b1=t(-2.,0.),b2=t(2.,0.),b3=t(0.,2.),b4=t(0.,-2.),c1=t(-2.,-2.),c2=t(2.,-2.),c3=t(-2.,2.),c4=t(2.,2.);
vec3 s=g((a1+a2+a3+a4)*.25)*.5+(g((c1+b1+b4+m)*.25)+g((c2+b2+b4+m)*.25)+g((c3+b1+b3+m)*.25)+g((c4+b2+b3+m)*.25))*.125;if(!(s.r+s.g+s.b>=0.))s=vec3(0);gl_FragColor=vec4(s,1.);}`,
    { a: tex(), px: v2(), ini: { value: 0 }, ex: expo_ },
    'uniform sampler2D ex;varying float ev;void main(){uv_=position.xy*.5+.5;ev=texture2D(ex,vec2(.5)).r;gl_Position=vec4(position.xy,0.,1.);}',
  ),
  subir = pasada(
    `uniform sampler2D a,b;uniform vec2 px;uniform float k;vec3 t(float x,float y){return texture2D(a,uv_+px*vec2(x,y)).rgb;}
void main(){gl_FragColor=vec4(mix(texture2D(b,uv_).rgb,t(0.,0.)*.25+(t(-1.,0.)+t(1.,0.)+t(0.,1.)+t(0.,-1.))*.125+(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.0625,k),1.);}`,
    { a: tex(), b: tex(), px: v2(), k: { value: 0.7 } },
  );

// ---- Rayos de sol ----
// Desde cada punto se avanza hacia el sol sumando el cielo que se ve; árboles, montañas y naves dejan su hueco. Se repite con pasos finos
const rayar = pasada(
  glProf +
    `uniform sampler2D a;uniform vec3 solP;uniform float paso,ini,as;void main(){vec2 d=(solP.xy-uv_)*paso;float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0);float t=0.;
for(int i=0;i<10;i++){vec2 u=uv_+d*(float(i)+g);vec3 c;if(ini>.5){vec2 v=(u-solP.xy)*vec2(as,1.);c=min(textureLod(a,clamp(u,0.,1.),0.).rgb,vec3(3.))*smoothstep(2e4,3e5,lej(clamp(u,.001,.999)))*exp(-dot(v,v)*7.);}else c=textureLod(a,u,0.).rgb;
float w=1.-.05*float(i);s+=c*w;t+=w;}gl_FragColor=vec4(s/t,1.);}`,
  { z: prof_, tn: tn_, a: tex(), solP, paso: { value: 0.1 }, ini: { value: 1 }, as: { value: 1 } },
);

// ---- Revelado ----
// Curva de película AgX suavizada: los colores muy luminosos pierden saturación hasta el blanco, y el fuego pasa por el amarillo
const glPelicula = `vec3 pelicula(vec3 c){c=mat3(.936992,.016931,.016950,.031373,.951387,.031373,.031689,.031666,.951657)*max(c*PRE,vec3(1e-7));
c=clamp((log2(c)+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;c=max(15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232,0.);
c=pow(c*1.03,vec3(CON));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,SAT);
return clamp(mat3(1.068485,-.018402,-.018424,-.034099,1.052838,-.034102,-.034445,-.034420,1.052547)*c,0.,1.);}
`;
const revelar = pasada(
  glProf +
    glPelicula +
    `uniform sampler2D a,b,ry;uniform vec3 solP;uniform float br,ab,gr,tt,tc,as,kr,mv,zn;uniform vec4 ca[2];uniform mat4 rep;varying float ev;varying vec4 fv;
float az(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 luz(vec2 u){vec3 c=texture2D(a,u).rgb;if(br>0.)c=c*ev+texture2D(b,u).rgb*br;else c*=ev;return c;}
#ifdef LENTE
// Estrella del diafragma y reflejos entre los cristales del objetivo, sobre la línea que une el sol con el centro
vec3 lente(vec2 u){vec2 e=vec2(as,1.),p=(u-solP.xy)*e;float r=length(p)+1e-4,an=atan(p.y,p.x),s=0.;
s+=pow(abs(cos(an*4.+.35)),40.)*.1+pow(abs(cos(an*4.+.35)),500.)*.14;
float fi=sin(an*23.)*sin(an*37.+1.)*sin(an*61.+2.);s+=max(fi,0.)*.12;
vec3 o=fv.rgb*(s*.0035/(r*r+.012)*exp(-r*8.)+.0016/(r*r+.012)*exp(-r*3.));
vec2 l=(.5-solP.xy);for(int i=0;i<6;i++){float f=float(i),k=f<1.?.55:f<2.?.95:f<3.?1.28:f<4.?1.62:f<5.?1.9:2.35,t=f<1.?.022:f<2.?.05:f<3.?.018:f<4.?.085:f<5.?.035:.15;
vec2 q=(u-solP.xy-l*k)*e;float g=atan(q.y,q.x),h=length(q)*(1.+.035*cos(g*8.+.35))/t;
vec3 m=vec3(smoothstep(1.02,.97,h),smoothstep(1.,.95,h),smoothstep(.98,.93,h))*(.35+.65*h*h);o+=fv.rgb*m*(f<1.?vec3(.5,.8,1.):f<2.?vec3(.25,.6,.35):f<3.?vec3(1.,.6,.3):f<4.?vec3(.35,.3,.6):f<5.?vec3(.9,.5,.25):vec3(.2,.35,.5))*(.012/(1.+t*30.));}
return o;}
#endif
void main(){vec2 q=uv_-.5,p0=uv_;vec3 c;
#ifdef LENTE
// Aire caliente detrás de los motores: la imagen tiembla un poco
for(int i=0;i<2;i++)if(ca[i].w>0.){vec2 e=(uv_-ca[i].xy)*vec2(as,1.)/ca[i].z;float m=exp(-dot(e,e)*1.6)*ca[i].w*ca[i].z;if(m>1e-5)p0+=m*vec2(sin(e.y*8.+tc*17.+2.*sin(e.x*5.-tc*9.)),.6*sin(e.x*9.-tc*13.+2.*sin(e.y*6.+tc*11.)));}
#endif
#ifdef MOVER
if(mv>0.){float w=lej(p0);vec4 v=rep*vec4(pos(p0),1.);vec2 d=(p0-(v.xy/v.w*.5+.5))*mv*smoothstep(zn,zn*1.8,w);float l=length(d*vec2(as,1.));d*=min(1.,.018/max(l,1e-5));
c=texture2D(a,p0).rgb;float t=1.;if(l>.0009){float j=az(gl_FragCoord.xy+tt)-.5;for(int i=0;i<7;i++){vec2 u=p0+d*((float(i)+j)/6.-.5);float k=smoothstep(zn*.9,zn*1.2,lej(u));c+=min(textureLod(a,u,0.).rgb,vec3(20.))*k;t+=k;}}c=c/t*ev+texture2D(b,p0).rgb*br;}else
#endif
c=luz(p0);
if(ab>0.){vec2 o=q*ab*(.4+2.*dot(q,q));c.r=luz(p0-o*2.).r;c.b=luz(p0+o*2.).b;}
#ifdef RAYOS
if(kr>0.)c+=texture2D(ry,uv_).rgb*kr*(1.-exp(-lej(uv_)*.004));
#endif
#ifdef LENTE
if(fv.a>0.)c+=lente(uv_);
#endif
float v=dot(q*vec2(as,1.),q*vec2(as,1.));c*=1./((1.+.28*v)*(1.+.28*v));
c=pelicula(c*vec3(BLA));
#ifdef GRANO
c+=(az(gl_FragCoord.xy+tt*5.)-.5)*gr;gl_FragColor=vec4(c,1.);
#else
c+=(az(gl_FragCoord.xy)-.5)/300.;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));
#endif
}`,
  {
    z: prof_,
    tn: tn_,
    a: tex(),
    b: tex(),
    ry: tex(),
    ex: expo_,
    solP,
    br: { value: 0 },
    ab: { value: 0 },
    gr: { value: 0.014 },
    tt: { value: 0 },
    tc: { value: 0 },
    ca: { value: [new T.Vector4(), new T.Vector4()] },
    as: { value: 1 },
    kr: { value: 0 },
    mv: { value: 0 },
    zn: { value: 1 },
    rep: { value: new T.Matrix4() },
  },
  // El brillo de la lente se mide en la propia imagen: si algo tapa el sol, el destello se apaga con suavidad
  `uniform sampler2D ex,b;uniform vec3 solP;uniform float as,br;varying float ev;varying vec4 fv;void main(){uv_=position.xy*.5+.5;ev=1.;fv=vec4(0);
#ifdef EXPONE
ev=texture2D(ex,vec2(.5)).r;
#endif
#ifdef LENTE
if(solP.z>0.){vec3 s=vec3(0);for(int i=0;i<9;i++){float g=float(i)*2.4;s+=texture2D(b,solP.xy+vec2(cos(g)/as,sin(g))*.0022*sqrt(float(i))).rgb;}
vec2 m=min(solP.xy,1.-solP.xy);s=s/9.*solP.z*smoothstep(0.,.03,min(m.x,m.y));fv=vec4(s,smoothstep(.3,2.5,s.r+s.g));fv.rgb*=fv.a;}
#endif
gl_Position=vec4(position.xy,0.,1.);}`,
);
Object.assign(revelar.m.defines, { PRE: '2.65', CON: '1.56', SAT: '1.08', BLA: '.99,1.,1.03' });

// ---- Acabado ----
// Suaviza los bordes dentados (FXAA), da nitidez, separa un poco los colores hacia las esquinas y añade el grano de la película
const final = pasada(
  `uniform sampler2D a;uniform vec2 px;uniform float gr,tt,ab,ni;float az(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
#define L(x,y) texture2D(a,uv_+px*vec2(x,y)).a
void main(){vec4 m=texture2D(a,uv_),n=texture2D(a,uv_+vec2(0.,px.y)),s=texture2D(a,uv_-vec2(0.,px.y)),e=texture2D(a,uv_+vec2(px.x,0.)),w=texture2D(a,uv_-vec2(px.x,0.));
float hi=max(m.a,max(max(n.a,s.a),max(e.a,w.a))),lo=min(m.a,min(min(n.a,s.a),min(e.a,w.a))),r=hi-lo;vec3 c=m.rgb;
if(r>max(.035,hi*.11)){float ne=L(1.,1.),nw=L(-1.,1.),se=L(1.,-1.),sw=L(-1.,-1.);
float sb=clamp(abs((2.*(n.a+s.a+e.a+w.a)+ne+nw+se+sw)/12.-m.a)/r,0.,1.);sb=sb*sb*(3.-2.*sb);sb=sb*sb*.55;
float eh=abs(n.a+s.a-2.*m.a)*2.+abs(ne+se-2.*e.a)+abs(nw+sw-2.*w.a),ev=abs(e.a+w.a-2.*m.a)*2.+abs(ne+nw-2.*n.a)+abs(se+sw-2.*s.a);bool h=eh>=ev;
float l1=h?n.a:e.a,l2=h?s.a:w.a,g1=abs(l1-m.a),g2=abs(l2-m.a),sg=g1>=g2?1.:-1.,g=max(g1,g2)*.25,lm=.5*((g1>=g2?l1:l2)+m.a);
vec2 o=h?vec2(px.x,0.):vec2(0.,px.y),p=uv_+(h?vec2(0.,px.y):vec2(px.x,0.))*sg*.5,a1=p,a2=p;float d1=0.,d2=0.;bool f1=false,f2=false;
for(int i=0;i<7;i++){float q=i<2?1.:i<4?1.5:i<6?2.:4.;if(!f1){a1+=o*q;d1=textureLod(a,a1,0.).a-lm;f1=abs(d1)>=g;}if(!f2){a2-=o*q;d2=textureLod(a,a2,0.).a-lm;f2=abs(d2)>=g;}if(f1&&f2)break;}
float t1=h?a1.x-uv_.x:a1.y-uv_.y,t2=h?uv_.x-a2.x:uv_.y-a2.y;bool k=t1<t2;float eo=((k?d1:d2)<0.)!=(m.a-lm<0.)?.5-min(t1,t2)/(t1+t2):0.;
c=textureLod(a,uv_+(h?vec2(0.,px.y):vec2(px.x,0.))*sg*max(eo,sb),0.).rgb;}
vec3 mi=min(m.rgb,min(min(n.rgb,s.rgb),min(e.rgb,w.rgb))),ma=max(m.rgb,max(max(n.rgb,s.rgb),max(e.rgb,w.rgb)));
vec3 k=sqrt(clamp(min(mi,1.-ma)/max(ma,1e-3),0.,1.));c=clamp(c+(4.*m.rgb-n.rgb-s.rgb-e.rgb-w.rgb)*k*ni*smoothstep(.006,.03,r)*(1.-smoothstep(.1,.35,r)*.6),mi*.9,ma*1.05);
vec2 q=uv_-.5,v=q*(ab*(.4+2.*dot(q,q))*2.+dot(q,q)*px.y*1.6);c.r+=texture2D(a,uv_-v).r-m.r;c.b+=texture2D(a,uv_+v).b-m.b;
float l=dot(c,vec3(.3,.59,.11)),z=az(gl_FragCoord.xy+tt)+az(gl_FragCoord.xy+tt+71.)-1.;c+=z*gr*(.35+1.3*sqrt(max(l,0.))*(1.-l)*(1.-l));gl_FragColor=vec4(c,1.);}`,
  { a: tex(), px: v2(), gr: { value: 0.017 }, tt: { value: 0 }, ab: { value: 0 }, ni: { value: 0.16 } },
);
revelar.u.ab.value = 0;

// ---- Lienzos ----
let lienzo = null,
  cadena = [],
  medida = [],
  lienzos = {}, // oa y ob: contacto · ra y rb: rayos · ldr: imagen ya revelada
  firmaImg = '';
const tam = new T.Vector2(),
  soltarLienzos = () => {
    lienzo?.depthTexture?.dispose();
    lienzo?.dispose();
    for (const t of [...cadena.flat(), ...medida, ...Object.values(lienzos)]) t.dispose();
    cadena = [];
    medida = [];
    lienzos = {};
  };
const prepararImagen = () => {
  const q = calidad(),
    v = ren.getDrawingBufferSize(tam),
    f = [v.x, v.y, q.msaa, q.brillo, q.ao, q.rayos, q.detalle].join();
  if (f == firmaImg) return;
  firmaImg = f;
  soltarLienzos();
  const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter },
    sin = { ...o, depthBuffer: false },
    nuevo = (k, p = sin) => new T.WebGLRenderTarget(Math.max(2, Math.ceil(v.x / k)), Math.max(2, Math.ceil(v.y / k)), p),
    prof = q.ao || q.rayos;
  lienzo = new T.WebGLRenderTarget(v.x, v.y, { ...o, samples: q.msaa });
  if (prof) {
    lienzo.depthTexture = new T.DepthTexture(v.x, v.y, T.UnsignedIntType);
    lienzo.depthTexture.minFilter = lienzo.depthTexture.magFilter = T.NearestFilter;
  }
  prof_.value = lienzo.depthTexture;
  if (q.brillo) {
    for (let i = 0; i < NIV; i++) cadena.push([0, 1].map(() => nuevo(2 ** (i + 1))));
    medida = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { ...sin, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
    lienzos.ldr = new T.WebGLRenderTarget(v.x, v.y, { depthBuffer: false });
  }
  if (q.ao && q.msaa)
    for (const k of ['oa', 'ob']) lienzos[k] = nuevo(2, { ...sin, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  if (q.rayos) for (const k of ['ra', 'rb']) lienzos[k] = nuevo(4);
  // Solo se compila lo que usa cada calidad
  const d = revelar.m.defines;
  for (const [k, si] of Object.entries({
    EXPONE: q.brillo,
    LENTE: q.rayos && q.brillo,
    RAYOS: q.rayos,
    MOVER: prof && !calm,
    GRANO: !q.brillo,
  }))
    si ? (d[k] = 1) : delete d[k];
  revelar.m.needsUpdate = true;
  ocluir.u.np.value = q.detalle > 2 ? 6 : 4;
  ocluir.u.sl.value = q.detalle > 2 ? 3 : 2;
  medidaT = -1;
};
const pasar = (p, destino) => {
  ren.setRenderTarget(destino);
  ren.render(p.s, camP);
};
// Con la escena a medias: copia la profundidad de lo opaco, calcula las sombras de contacto y vuelve al lienzo
contacto.onBeforeRender = () => {
  const gl = ren.getContext(),
    p = ren.properties.get(lienzo),
    { oa, ob } = lienzos;
  ren.state.bindFramebuffer(gl.READ_FRAMEBUFFER, p.__webglMultisampledFramebuffer);
  ren.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, p.__webglFramebuffer);
  gl.blitFramebuffer(0, 0, lienzo.width, lienzo.height, 0, 0, lienzo.width, lienzo.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  ren.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  const u = ocluir.u;
  u.px.value.set(1 / oa.width, 1 / oa.height);
  // Cuánto pesa el sol frente al cielo y a qué distancia el aire tapa el detalle
  u.ba.value = Math.min(1, dl.intensity / 3);
  u.lu.value = (BD[act_].air * Math.exp(-U.H.value / 8.5)) / 9000 + U.ds.value.w;
  u.ms.value.multiplyMatrices(dl.shadow.matrix, cam.matrixWorld);
  pasar(ocluir, oa);
  alisar.u.a.value = oa.texture;
  alisar.u.px.value.copy(u.px.value);
  pasar(alisar, ob);
  const c = contacto.material.uniforms;
  c.a.value = ob.texture;
  c.px.value.copy(u.px.value);
  ren.setRenderTarget(lienzo);
};
let medidaT = -1,
  mundoI = -1;
const vAnt = new T.Matrix4(), // proyección y giro de la cámara en el fotograma anterior
  CAnt = V(),
  mGiro = new T.Matrix4(),
  solI = V();
const pintarImagen = t => {
  prepararImagen();
  const q = calidad(),
    dt = medidaT < 0 ? 0 : t - medidaT,
    h = Math.tan((cam.fov * Math.PI) / 360);
  tn_.value.set(h * cam.aspect, h);
  solV.value.copy(sun).applyQuaternion(solQ.copy(cam.quaternion).invert());
  solI.copy(solV.value);
  solP.value.set(
    0.5 - (0.5 * solI.x) / solI.z / tn_.value.x,
    0.5 - (0.5 * solI.y) / solI.z / tn_.value.y,
    solI.z < -0.05 && U.bh.value.w < 0.5 ? 1 : 0,
  );
  contacto.visible = !!lienzos.oa && !!ren.properties.get(lienzo).__webglMultisampledFramebuffer;
  ren.setRenderTarget(lienzo);
  ren.render(scene, cam);
  // Las pasadas no necesitan sombras ni volver a borrar
  const auto = ren.shadowMap.autoUpdate,
    u = revelar.u;
  ren.shadowMap.autoUpdate = false;
  // Exposición
  if (medida.length) {
    medir.u.a.value = lienzo.texture;
    medir.u.b.value = medida[0].texture;
    medir.u.k.value = medidaT < 0 ? 1 : 1 - Math.exp(-1.3 * Math.min(0.2, Math.max(0, dt)));
    pasar(medir, medida[1]);
    medida.reverse();
    expo_.value = medida[0].texture;
  }
  // Resplandor
  let src = lienzo;
  for (let i = 0; i < cadena.length; i++) {
    bajar.u.a.value = src.texture;
    bajar.u.px.value.set(1 / src.width, 1 / src.height);
    bajar.u.ini.value = i ? 0 : 1;
    pasar(bajar, (src = cadena[i][0]));
  }
  for (let i = cadena.length - 2; i >= 0; i--) {
    subir.u.a.value = src.texture;
    subir.u.b.value = cadena[i][0].texture;
    subir.u.px.value.set(1 / src.width, 1 / src.height);
    pasar(subir, (src = cadena[i][1]));
  }
  // Rayos de sol: solo con aire, y más cuanto más bajo está el sol
  const s = solP.value,
    fuera = Math.max(0, Math.abs(s.x - 0.5) - 0.5, Math.abs(s.y - 0.5) - 0.5),
    al = U.Up.value.dot(sun),
    den =
      Math.min(1, BD[act_].air * Math.exp(-U.H.value / 3)) *
      ss(-0.08, 0.02, al) *
      (0.35 + 0.65 * ss(0.5, 0.08, al)) *
      (1 - Math.min(1, U.sk.value));
  u.kr.value = s.z && lienzos.ra ? 0.34 * den * Math.max(0, 1 - fuera / 0.35) : 0;
  if (u.kr.value > 0.01) {
    const r = rayar.u;
    r.as.value = cam.aspect;
    r.a.value = lienzo.texture;
    r.ini.value = 1;
    r.paso.value = 0.09;
    pasar(rayar, lienzos.ra);
    r.a.value = lienzos.ra.texture;
    r.ini.value = 0;
    r.paso.value = 0.009;
    pasar(rayar, lienzos.rb);
    u.ry.value = lienzos.rb.texture;
  } else u.kr.value = 0;
  // Desenfoque por la velocidad de la cámara, como un obturador de 1/130 s. Lo que va con ella (nave, arma) queda nítido
  mGiro.extractRotation(cam.matrixWorld);
  u.mv.value = 0;
  if (dt > 0 && dt < 0.2 && mundoI == act_ && !calm) {
    const d = solI.subVectors(C, CAnt);
    u.rep.value
      .copy(vAnt)
      .multiply(mTras.makeTranslation(d.x, d.y, d.z))
      .multiply(mGiro);
    u.mv.value = 1 / 130 / dt;
    u.zn.value = mode == 'nave' ? (first ? 6 : 34) : first ? 1.6 : 7;
  }
  vAnt.copy(cam.projectionMatrix).multiply(mGiro.transpose());
  CAnt.copy(C);
  mundoI = act_;
  medidaT = t;
  // Dónde está en la imagen el aire caliente de cada motor
  u.tc.value = t % 1000;
  for (let i = 0; i < 2; i++) {
    const g = fl[i],
      v = solI
        .set(g.position.x, g.position.y, g.position.z + 2.2 * g.scale.z)
        .applyQuaternion(ship.quaternion)
        .add(ship.position);
    v.applyMatrix4(cam.matrixWorldInverse);
    const w = -v.z,
      r = 0.55 / (w * tn_.value.y);
    if (g.visible && ship.visible && !calm && w > 2)
      u.ca.value[i].set(
        0.5 + (0.5 * v.x) / w / tn_.value.x,
        0.5 + (0.5 * v.y) / w / tn_.value.y,
        r,
        0.035 * Math.min(1, g.scale.z),
      );
    else u.ca.value[i].w = 0;
  }
  // Revelado y acabado
  u.a.value = lienzo.texture;
  u.b.value = cadena.length ? src.texture : null;
  u.br.value = cadena.length ? 0.14 : 0;
  u.as.value = cam.aspect;
  u.tt.value = final.u.tt.value = calm ? 0 : ((t * 60) % 97) | 0;
  if (lienzos.ldr) {
    pasar(revelar, lienzos.ldr);
    final.u.a.value = lienzos.ldr.texture;
    final.u.px.value.set(1 / lienzo.width, 1 / lienzo.height);
    pasar(final, null);
  } else {
    u.ab.value = final.u.ab.value;
    pasar(revelar, null);
  }
  ren.shadowMap.autoUpdate = auto;
};
const solQ = new T.Quaternion(),
  mTras = new T.Matrix4();
