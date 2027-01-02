// AGUA: color, olas, espuma y reflejos del mar. Lo usa el shader del terreno (superficie.js) en los puntos con altura negativa.
// d rayo · t distancia en metros · up vertical · li luz del sol · am luz del cielo · mu altura del sol · sd sombra (0 a 1) · a color del fondo · pr profundidad en metros
// Del terreno puede usar vo (posición en el mundo), cal (calidad), cielo(rayo, vertical) y todo lo de nucleo/atmosfera.js. Devuelve la luz, sin bruma.
const glAgua = `vec3 agua(vec3 d,float t,vec3 up,vec3 li,vec3 am,float mu,float sd,vec3 a,float pr){float f=1.-smoothstep(300.,9000.,t),f2=1.-smoothstep(30.,250.,t);vec3 o=vec3(0);float e=.12,am_=1.;for(int i=0;i<4;i++){if(i>1&&f2<=0.)break;vec3 q=vo*e+float(i)*7.3+vec3(tm*.5,tm*.37,-tm*.43)*(.6+e);float p_=i<1?0.:0.;
vec2 h=vec2(.35,0.);float c0=vn(q,p_);o+=am_*(i>1?f2:f)*(vec3(vn(q+h.xyy,p_),vn(q+h.yxy,p_),vn(q+h.yyx,p_))-c0);e*=2.7;am_*=.62;}
vec3 n=normalize(up-(o-up*dot(o,up))*.55);float nv=clamp(dot(-d,n),.02,1.),fr=.02+.98*pow(1.-nv,5.);vec3 r=reflect(d,n);
vec3 w=mix(mix(vec3(.10,.30,.28),a*.5,.35),wat*.65,1.-exp(-pr/9.));
vec3 rf=t<40000.&&cal>.5?cielo(r,up):am*.6;float hh=max(dot(n,normalize(sun-d)),0.),gl=pow(hh,mix(260.,900.,f))*mix(4.,26.,f);
float es=smoothstep(1.6,0.,pr+(vn(vo*.35+tm*.15,0.)-.5)*2.2)*smoothstep(.35,.75,vn(vo*1.7-tm*.2,0.)+.25*f2)*f;
vec3 c=mix(w*(li*max(mu,0.)*sd+am)/3.14,rf,fr)+li*gl*fr*sd*smoothstep(0.,.05,mu);c=mix(c,(li*max(mu,0.)*sd+am)*.75/3.14,es*.8);return c;}
`;
