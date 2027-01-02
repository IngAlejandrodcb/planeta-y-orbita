// ATMÓSFERA: funciones GLSL compartidas por el terreno, el cielo, las nubes y las auroras.
const atm = /* glsl */ `
uniform vec4 ds;uniform float sk,au,tm;
uniform float H,R,ar,af;uniform vec3 Up,sun,bR,wat,solc,cp;
float altAt(float b,float c,float t){float q=c+2.*b*t+t*t;return q/(sqrt(max(q+R*R,0.))+R);}
vec2 shell(float b,float s,float a){float c=(H-a)*(2.*R+H+a),r=R+a;float d=H>100.?(r-s)*(r+s):b*b-c;if(d<0.)return vec2(1e9,-1e9);d=sqrt(d);float t1,t2;if(b<0.){t2=-b+d;t1=c/t2;}else{t1=-b-d;t2=c/t1;}return vec2(t1,t2);}
vec3 lightT(float a,float mu){float m=1./max(mu+.15*pow(max(93.885-degrees(acos(clamp(mu,-1.,1.))),.4),-1.253),.02);return solc*exp(-ar*(bR*8.5*exp(-a/8.5)+.0054*exp(-a/1.2))*min(m,60.));}
vec3 scat(vec3 d,float b,float a,float e,int n,out vec3 ext){vec3 od=vec3(0),S=vec3(0),M=vec3(0);float pt=a,c=H*(2.*R+H);if(e>a)for(int i=0;i<n;i++){float x=float(i+1)/float(n),nt=a+(e-a)*(H<60.?x*x:x),t=.5*(pt+nt),dt=nt-pt;pt=nt;float al=max(altAt(b,c,t),0.);
vec3 up=normalize(d*t+Up*(R+H));float dr=ar*af*exp(-al/8.5),dm=ar*af*exp(-al/1.2);vec3 x1=bR*dr*dt;float x2=.004*dm*dt;vec3 st=exp(-od-.5*(x1+x2));od+=x1+x2*1.1;float mu=dot(up,sun);vec3 l=lightT(al,mu)*smoothstep(-.12,.04,mu);S+=st*l*x1;M+=st*l*x2;}
ext=exp(-od);float m=dot(d,sun),g=.76,pr=.0597*(1.+m*m),pm=.1194*((1.-g*g)*(1.+m*m))/((2.+g*g)*pow(1.+g*g-2.*g*m,1.5));return 20.*(S*(pr+.012)+M*pm);}
vec3 tone(vec3 c){return c*.42;}
vec3 dst(vec3 c,float t,float fa){float q=ds.w*t;return mix(c,ds.rgb*fa,1.-exp(-min(q*q,40.)));}
float h3(vec3 p){uvec3 q=uvec3(ivec3(p));uint n=q.x*374761393u+q.y*668265263u+q.z*1440662683u;n=(n^(n>>13))*1274126177u;n^=n>>16;return float(n&65535u)/65535.;}
float vn(vec3 p,float per){vec3 f=floor(p),u=p-f;u=u*u*(3.-2.*u);vec3 a=per>0.?mod(f,per):f,b=per>0.?mod(f+1.,per):f+1.;
return mix(mix(mix(h3(a),h3(vec3(b.x,a.yz)),u.x),mix(h3(vec3(a.x,b.y,a.z)),h3(vec3(b.xy,a.z)),u.x),u.y),mix(mix(h3(vec3(a.xy,b.z)),h3(vec3(b.x,a.y,b.z)),u.x),mix(h3(vec3(a.x,b.yz)),h3(b),u.x),u.y),u.z);}
// Cuánto sol dejan pasar las nubes hasta un punto (0 a 1). k: posición en km respecto a la cámara; cp + k es respecto al centro del mundo
float nubeS(vec3 k){return 1.;}
`;
