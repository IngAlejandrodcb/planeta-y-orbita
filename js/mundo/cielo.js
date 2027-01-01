// CIELO: atmósfera, estrellas, sol, nubes y auroras.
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
      fragmentShader: lf + atm + 'varying vec2 xy;uniform mat4 ip;uniform vec3 cp,cz;' + fs,
      ...o,
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return m;
};
const ray =
  'vec4 w_=ip*vec4(xy,1.,1.);vec3 d=normalize(w_.xyz);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up)),ms=dot(d,sun);';
full(
  `uniform float cie;void main(){${ray}gl_FragDepth=1.;vec3 col=vec3(0);vec2 g=shell(b,s,0.),k=shell(b,s,90.);bool hit=g.x>0.&&g.x<1e8;
if(!hit){vec3 q=d*170.,c=floor(q);float r=h3(c+400.+cie),day=smoothstep(-.15,.05,dot(Up,sun))*exp(-H/20.)*min(1.,ar*3.);col+=step(.988,r)*smoothstep(.34,0.,length(q-c-.5))*(.4+2.*fract(r*991.))*mix(vec3(.7,.8,1),vec3(1,.85,.7),fract(r*77.))*(1.-day);
col+=vec3(1,.95,.88)*solc*(smoothstep(.99994,.99997,ms)*200.+.5*pow(max(ms,0.),1500.));}else col=vec3(.01,.02,.03);
if(k.y>0.&&ar*af>0.){vec3 e;vec3 i=scat(d,b,max(k.x,0.),hit?g.x:k.y,18,e);col=col*e+i;}gl_FragColor=vec4(mix(tone(col),ds.rgb,clamp(sk*(1.-.3*max(dot(d,Up),0.)),0.,1.)),1.);}`,
  { depthTest: false, depthWrite: false },
).renderOrder = -10;
const clouds = full(
  `uniform float cl,cf;float t_;float cn(vec3 p){float s=0.,a=.5,w=620.;p+=9000.+80.*vn(p/300.+40.,0.);for(int i=0;i<8;i++){if(w<t_*.004)break;s+=a*vn(p/w+float(i)*7.,0.);a*=.55;w*=.47;}return smoothstep(.55,.8,s)*cl;}
void main(){${ray}vec2 k=shell(b,s,9.);float t=H>9.?k.x:k.y;if(t<=0.||t>1e8)discard;t_=t;vec3 p=cp+d*t,u=p/(R+9.);float c=cn(p);if(c<.003)discard;
float mu=dot(u,sun);vec3 li=lightT(9.,mu)*20.*smoothstep(-.08,.1,mu);vec3 col=(li*max(mu+.15,0.)*(1.-.45*cn(p+sun*14.))+vec3(.5,.7,1.)*max(mu,0.)+.01)/3.6,e;vec2 q=shell(b,s,90.);vec3 i=scat(d,b,max(q.x,0.),t,8,e);
gl_FragDepth=log2(1.+t*1000.*dot(d,cz))*logDepthBufFC*.5;gl_FragColor=vec4(tone(col*e+i),cf*c*.94*smoothstep(0.,2.5,abs(H-9.)));}`,
  { transparent: true, depthWrite: false },
);
clouds.renderOrder = 5;
const aurora = full(
  `void main(){${ray}vec3 col=vec3(0);float t0=0.,j=h3(vec3(gl_FragCoord.xy,1.));
for(int i=0;i<18;i++){float a=(float(i)+j)/18.,h=95.+a*150.;vec2 k=shell(b,s,h);float t=H>h?k.x:k.y;if(t<=0.||t>1e8)continue;if(H<h){vec2 g=shell(b,s,0.);if(g.x>0.&&g.x<1e8)continue;}
vec3 u=(cp+d*t)/(R+h);float nt=smoothstep(.03,-.1,dot(u,sun));if(nt<=0.)continue;vec3 p=u*R,q=vec3(p.x/520.,p.y/95.,p.z/520.);q.y+=2.6*(vn(p/330.+vec3(50.,tm*.01,0.),0.)-.5)+.55*(vn(p/70.+vec3(20.,0.,tm*.03),0.)-.5);
float n=vn(q+vec3(90.,tm*.008,30.),0.),r=pow(1.-min(abs(n-.5)*2.2,1.),7.),st=.35+.65*vn(vec3(p.x/9.,p.y/60.,p.z/9.)+vec3(200.+tm*.25),0.);r*=st*smoothstep(.22,.55,vn(p/420.+300.,0.))*smoothstep(-.8,-.3,dot(u,sun));
vec3 c=mix(vec3(.08,1.,.42),vec3(.5,.16,.95),smoothstep(.25,.95,a))*mix(1.,.28,a)*smoothstep(0.,.06,a);col+=c*r*nt;t0=t;}
if(t0<=0.)discard;col*=(H<90.?smoothstep(.0,.16,dot(d,Up)):1.)*mix(.42,.13,smoothstep(100.,900.,H))*(1.-smoothstep(2e4,5e4,H));gl_FragDepth=log2(1.+t0*1000.*max(dot(d,cz),.001))*logDepthBufFC*.5;gl_FragColor=vec4((1.-exp(-col*1.6))*(1.-sk),1.);}`,
  { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
);
aurora.renderOrder = 4;
aurora.visible = false;
