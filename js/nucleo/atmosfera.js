// ATMÓSFERA: funciones GLSL compartidas por el terreno, el cielo, las nubes y las auroras. Distancias en km, respecto a la cámara.
// BLANCO: equilibrio de blancos, para que el sol de mediodía se vea neutro a través del aire · NOCHE: brillo del cielo sin sol
// Luz: dispersión en los gases y en el polvo, la capa de ozono (que azula el crepúsculo), la sombra del planeta y la luz que rebota varias veces.
// Nubes: solo su sombra; el resto está en mundo/nubes.js. nub: base, techo, cuánto nublado y si hay nubes · mapaN: mapa de sombras · lugN: de su centro a la cámara, y su escala en km
const atm = /* glsl */ `
uniform vec4 ds;uniform float sk,au,tm;
uniform float H,R,ar,af;uniform vec3 Up,sun,bR,wat,solc,cp;
uniform sampler2D mapaN;uniform vec4 nub,lugN;
const vec3 OZ=vec3(.00065,.00188,.000085),BLANCO=vec3(.96,1.,1.09),NOCHE=vec3(.0115,.0175,.028);
const mat3 GIR=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
float altAt(float b,float c,float t){float q=c+2.*b*t+t*t;return q/(sqrt(max(q+R*R,0.))+R);}
vec2 shell(float b,float s,float a){float c=(H-a)*(2.*R+H+a),r=R+a;float d=H>100.?(r-s)*(r+s):b*b-c;if(d<0.)return vec2(1e9,-1e9);d=sqrt(d);float t1,t2;if(b<0.){t2=-b+d;t1=c/t2;}else{t1=-b-d;t2=c/t1;}return vec2(t1,t2);}
// Aire que cruza el sol hasta un punto a la altura a, con escala e. y: altura mínima del rayo cuando el sol está bajo el horizonte
float airea(float a,float mu,float e,float y){float x=(R+a)/e,c=sqrt(1.5708*x),m=c/((c-1.)*abs(mu)+1.)*exp(-a/e);if(mu<0.)m=2.*c*sqrt(sqrt(1.-mu*mu))*exp(min(-y/e,9.))-m;return m*e;}
float ozono(){return ar*clamp((bR.b-bR.r)*60.,0.,1.);}
float ozonoA(float h,float mu){return 15.*(1.-smoothstep(12.,38.,h))*inversesqrt(mu*mu+.0078);}
vec3 lightT(float a,float mu){mu=clamp(mu,-1.,1.);float y=(R+a)*sqrt(1.-mu*mu)-R,o=ozonoA(a,mu),v=1.;if(mu<0.){if(y<-3.)return vec3(0);o=2.*ozonoA(y,0.)-o;v=smoothstep(-3.,0.,y);}
return solc*BLANCO*v*exp(-ar*(bR*airea(a,mu,8.5,y)+.0044*airea(a,mu,1.2,y))-OZ*o*ozono());}
// El ojo se acostumbra cuando anochece: el cielo del crepúsculo se ve mucho más de lo que su luz real permitiría
float adapta(){return ar>0.?exp(clamp((.03-dot(Up,sun))*36.,0.,4.2)*exp(-H/60.)):1.;}
// Luz que ya ha rebotado antes en el aire y en el suelo
vec3 rebote(float a,float mu){float m=mu+.0011*min(a,30.);return solc*BLANCO*(.042+.035*(1.-exp(-bR*25.5*ar)))*(.5*(m+sqrt(m*m+.0256))*smoothstep(-.12,.1,m));}
// Luz media de todo el cielo, para iluminar lo que está a la sombra
vec3 luzCielo(float mu){return 26.*adapta()*mix(vec3(1.7,1.05,.62),vec3(1),smoothstep(-.06,.18,mu))*rebote(0.,mu)*(1.-exp(-ar*(bR*30.+.006)))+NOCHE*min(ar,1.)*(1.+7.5*exp(-H/80.)*smoothstep(0.,-.15,mu));}
// Cuánta luz da el cielo a lo que está a la sombra, según el sol. Con el sol bajo la vista se acostumbra y se ve más
float luzSombra(float mu){return smoothstep(-.2,.3,mu)*(1.+1.1*smoothstep(.25,.02,mu));}
// Luz de la luna llena, siempre enfrente del sol, sobre una cara n. Da relieve a la noche
vec3 luzLuna(vec3 n,vec3 up){float m=dot(up,sun);return vec3(.8,1.15,1.85)*min(ar*1.5,1.)*smoothstep(.02,-.14,m)*(.3+.7*exp(-H/150.))*(.3+.7*max(dot(n,normalize(up*.7-sun)),0.));}
vec3 scat(vec3 d,float b,float a,float e,int n,out vec3 ext){vec3 od=vec3(0),S=vec3(0),M=vec3(0),D=vec3(0);float pt=a,c=H*(2.*R+H),ve=af*ar*mix(1.,.64,smoothstep(30.,500.,H)),ho=ozono()*af,ab=altAt(b,c,e),q=clamp(H/15.,0.,1.);if(e>a)for(int i=0;i<n;i++){float x=float(i+1)/float(n),y=2.*x-1.,
nt=a+(e-a)*(H>60.?(ab<30.?1.-(1.-x)*(1.-x):.5+.5*y*sqrt(abs(y))):ab<H?mix(x*x,1.-(1.-x)*(1.-x),q):mix(x*x,x,q)),t=.5*(pt+nt),dt=nt-pt;pt=nt;float al=max(altAt(b,c,t),0.);
vec3 up=normalize(d*t+Up*(R+H));float dr=ve*exp(-al/8.5),dm=ve*exp(-al/1.2);vec3 x1=bR*dr*dt;float x2=.004*dm*dt;vec3 xt=x1+x2*1.1+OZ*ho*max(0.,1.-abs(al-25.)/15.)*dt,st=exp(-od-.5*xt);od+=xt;float mu=dot(up,sun);vec3 l=lightT(al,mu);S+=st*l*x1;M+=st*l*x2;D+=st*(x1+x2)*rebote(al,mu);}
ext=exp(-od);float m=dot(d,sun),g=.76,pr=.0597*(1.+m*m),pm=.1194*((1.-g*g)*(1.+m*m))/((2.+g*g)*pow(1.+g*g-2.*g*m,1.5));return 20.*adapta()*(S*pr+M*pm+D)+NOCHE*1.2*min(ar,1.)*exp(-H/120.)*(1.-ext);}
vec3 tone(vec3 c){return c*.42;}
vec3 dst(vec3 c,float t,float fa){float q=ds.w*t;return mix(c,ds.rgb*fa,1.-exp(-min(q*q,40.)));}
float h3(vec3 p){uvec3 q=uvec3(ivec3(p));uint n=q.x*374761393u+q.y*668265263u+q.z*1440662683u;n=(n^(n>>13))*1274126177u;n^=n>>16;return float(n&65535u)/65535.;}
float vn(vec3 p,float per){vec3 f=floor(p),u=p-f;u=u*u*(3.-2.*u);vec3 a=per>0.?mod(f,per):f,b=per>0.?mod(f+1.,per):f+1.;
return mix(mix(mix(h3(a),h3(vec3(b.x,a.yz)),u.x),mix(h3(vec3(a.x,b.y,a.z)),h3(vec3(b.xy,a.z)),u.x),u.y),mix(mix(h3(vec3(a.xy,b.z)),h3(vec3(b.x,a.y,b.z)),u.x),mix(h3(vec3(a.x,b.yz)),h3(b),u.x),u.y),u.z);}
const float LSN=3.37;
mat2x3 ejesS(){vec3 a=normalize(cross(sun,abs(sun.y)<.9?vec3(0,1,0):vec3(1,0,0)));return mat2x3(a,cross(sun,a));}
vec2 planoS(vec3 k){return k*ejesS();}
// Cuánto sol dejan pasar las nubes hasta un punto (0 a 1). k: posición en km respecto a la cámara; cp + k es respecto al centro del mundo
// Se lee de un mapa de sombras visto desde el sol, con más detalle cerca de la cámara
float nubeS(vec3 k){if(nub.w<.5)return 1.;vec3 p=cp+k;float r=length(p),mu=dot(p,sun)/r;if(abs(length(cp)-R-H)>5.+.001*R||mu<.02)return 1.;
vec2 q=planoS(k+lugN.xyz)/lugN.w;float l=length(q);return mix(1.,textureLod(mapaN,.5+.5*q*log(1.+l)/(max(l,1e-4)*LSN),0.).r,smoothstep(.02,.12,mu)*(1.-smoothstep(nub.x,mix(nub.x,nub.y,.5),r-R)));}
`;
