// IMAGEN FINAL: la escena se dibuja con luz real (sin límite de brillo) y aquí se añade el resplandor y se pasa a la pantalla.
const pasada = (fs, un) => {
    const m = new T.Mesh(
      fsq,
      new T.ShaderMaterial({
        uniforms: un,
        vertexShader: 'varying vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'varying vec2 uv_;' + fs,
        depthTest: false,
        depthWrite: false,
      }),
    );
    m.frustumCulled = false;
    const s = new T.Scene();
    s.add(m);
    return { s, u: un };
  },
  camP = new T.Camera(),
  NIV = 5;
const bajar = pasada(
    `uniform sampler2D a;uniform vec2 px;uniform float ini;vec3 t(float x,float y){return min(texture2D(a,uv_+px*vec2(x,y)).rgb,vec3(40.));}
void main(){vec3 c=t(0.,0.)*.25+(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.125+(t(-2.,0.)+t(2.,0.)+t(0.,2.)+t(0.,-2.))*.0625;
if(ini>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.6,l);}gl_FragColor=vec4(c,1.);}`,
    { a: { value: null }, px: { value: new T.Vector2() }, ini: { value: 0 } },
  ),
  subir = pasada(
    `uniform sampler2D a,b;uniform vec2 px;vec3 t(float x,float y){return texture2D(a,uv_+px*vec2(x,y)).rgb;}
void main(){gl_FragColor=vec4(texture2D(b,uv_).rgb+.85*(t(0.,0.)*.25+(t(-1.,0.)+t(1.,0.)+t(0.,1.)+t(0.,-1.))*.125+(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.0625),1.);}`,
    { a: { value: null }, b: { value: null }, px: { value: new T.Vector2() } },
  ),
  final = pasada(
    `uniform sampler2D a,b;uniform float br,gr,tt,ab;float az(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(a,uv_).rgb;if(br>0.)c+=texture2D(b,uv_).rgb*br;vec2 q=uv_-.5;if(ab>0.){vec2 o=q*ab*(.4+2.*dot(q,q));c.r=texture2D(a,uv_-o*2.).r+(br>0.?texture2D(b,uv_-o*2.).r*br:0.);c.b=texture2D(a,uv_+o*2.).b+(br>0.?texture2D(b,uv_+o*2.).b*br:0.);}c*=1.-.45*dot(q,q);c=max(c,0.);
c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06);
c+=(az(gl_FragCoord.xy+tt)-.5)*gr;gl_FragColor=vec4(c,1.);}`,
    { a: { value: null }, b: { value: null }, br: { value: 0 }, gr: { value: 0.014 }, tt: { value: 0 }, ab: { value: 0 } },
  );
let lienzo = null,
  cadena = [],
  firmaImg = '';
const prepararImagen = () => {
  const q = calidad(),
    v = ren.getDrawingBufferSize(new T.Vector2()),
    f = [v.x, v.y, q.msaa, q.brillo].join();
  if (f == firmaImg) return;
  firmaImg = f;
  lienzo?.dispose();
  cadena.forEach(c => c.forEach(t => t.dispose()));
  const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
  lienzo = new T.WebGLRenderTarget(v.x, v.y, { ...o, samples: q.msaa });
  cadena = [];
  if (q.brillo)
    for (let i = 0, x = v.x, y = v.y; i < NIV; i++) {
      x = Math.max(2, x >> 1);
      y = Math.max(2, y >> 1);
      cadena.push([0, 1].map(() => new T.WebGLRenderTarget(x, y, { ...o, depthBuffer: false })));
    }
};
const pasar = (p, destino) => {
  ren.setRenderTarget(destino);
  ren.render(p.s, camP);
};
const pintarImagen = t => {
  prepararImagen();
  ren.setRenderTarget(lienzo);
  ren.render(scene, cam);
  // Las pasadas no necesitan sombras ni volver a borrar
  const auto = ren.shadowMap.autoUpdate;
  ren.shadowMap.autoUpdate = false;
  let src = lienzo;
  cadena.forEach(([d], i) => {
    bajar.u.a.value = src.texture;
    bajar.u.px.value.set(1 / src.width, 1 / src.height);
    bajar.u.ini.value = i ? 0 : 1;
    pasar(bajar, d);
    src = d;
  });
  for (let i = cadena.length - 2; i >= 0; i--) {
    subir.u.a.value = src.texture;
    subir.u.b.value = cadena[i][0].texture;
    subir.u.px.value.set(1 / src.width, 1 / src.height);
    pasar(subir, cadena[i][1]);
    src = cadena[i][1];
  }
  final.u.a.value = lienzo.texture;
  final.u.b.value = src.texture;
  final.u.br.value = cadena.length ? 0.09 : 0;
  final.u.tt.value = calm ? 0 : ((t * 60) % 97) | 0;
  pasar(final, null);
  ren.shadowMap.autoUpdate = auto;
};
