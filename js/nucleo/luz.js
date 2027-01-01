// LUZ: sombras reales cerca del jugador y reflejo del cielo sobre la nave, el traje y las plantas.
const SOMB = 75, // mitad del lado de la zona con sombras, en metros
  ladoX = V(0, 1, 0).cross(sun).normalize(),
  ladoY = V().crossVectors(sun, ladoX);
dl.castShadow = true;
Object.assign(dl.shadow.camera, { left: -SOMB, right: SOMB, top: SOMB, bottom: -SOMB, near: 1, far: 900 });
dl.shadow.bias = -0.0006;
dl.shadow.normalBias = 0.06;
ren.shadowMap.type = T.PCFSoftShadowMap;
const proyecta = o =>
  o.traverse(m => {
    if (m.isMesh && m.material.blending != T.AdditiveBlending) m.castShadow = m.receiveShadow = true;
  });
[ship, man, ...veg.slice(0, 7)].forEach(proyecta);
const sinSombra = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
sinSombra.needsUpdate = true;
U.smap.value = sinSombra;
U.smat.value = dl.shadow.matrix;
const moverSombras = () => {
  const q = calidad().sombras,
    j = mode == 'pie' ? P.p : S.p,
    on = !!q && j.length() - R < 60000 && BD[act_].R < 1e9;
  if (ren.shadowMap.enabled != !!q) {
    ren.shadowMap.enabled = !!q;
    scene.traverse(m => m.material && (m.material.needsUpdate = true));
  }
  if (q && dl.shadow.mapSize.x != q) {
    dl.shadow.mapSize.set(q, q);
    dl.shadow.map?.dispose();
    dl.shadow.map = null;
  }
  dl.castShadow = on;
  U.cal.value = q ? 1 : 0;
  // El centro se mueve a saltos de un píxel de sombra para que los bordes no tiemblen
  const c = j.clone().addScaledVector(V(0, 0, -1).applyQuaternion(cq), mode == 'pie' ? 48 : 20),
    paso = (2 * SOMB) / (q || 1);
  for (const e of [ladoX, ladoY]) {
    const d = c.dot(e);
    c.addScaledVector(e, Math.round(d / paso) * paso - d);
  }
  dl.target.position.subVectors(c, C);
  dl.position.copy(dl.target.position).addScaledVector(sun, 600);
  dl.target.updateMatrixWorld();
  U.son.value = on && dl.shadow.map ? 1 : 0;
  U.smap.value = dl.shadow.map?.texture || sinSombra;
};
// El cielo de verdad, visto en todas direcciones, ilumina los objetos
const pm = new T.PMREMGenerator(ren),
  cieloE = new T.Scene(),
  sueloE = { value: V(0.1, 0.1, 0.08) };
cieloE.add(
  new T.Mesh(
    new T.SphereGeometry(10, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...U, sueloE },
      vertexShader: 'varying vec3 d_;void main(){d_=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        '#include <common>\n' +
        atm +
        `uniform vec3 sueloE;varying vec3 d_;void main(){vec3 d=normalize(d_);float c=dot(d,Up),b=(R+H)*c,s=(R+H)*length(d-Up*c);vec3 o=vec3(.006,.008,.014),e;
if(ar*af>0.){vec3 h=normalize(d-Up*min(c-.02,0.));float c2=dot(h,Up);b=(R+H)*c2;s=(R+H)*length(h-Up*c2);vec2 k=shell(b,s,90.);if(k.y>0.)o+=tone(scat(h,b,max(k.x,0.),k.y,10,e));}
float mu=dot(Up,sun);vec3 g=sueloE*(tone(lightT(max(H,0.),mu)*20./3.14)*max(mu,0.)+o);gl_FragColor=vec4(min(mix(g,o,smoothstep(-.06,.03,c)),vec3(6.)),1.);}`,
    }),
  ),
);
let envRT = null,
  envF = null;
const reflejoCielo = t => {
  const h = Math.max(1, C.length() - R),
    u = up(C);
  if (
    envF &&
    envF.b == act_ &&
    t - envF.t < (Math.abs(Math.log(h / envF.h)) > 0.5 || u.dot(envF.u) < 0.9995 ? 1.5 : 1e9) &&
    Math.abs(envF.au - U.au.value) < 0.3
  )
    return;
  envF = { b: act_, t, h, u, au: U.au.value };
  const c = new T.Color(BD[act_].polvo);
  sueloE.value.set(c.r, c.g, c.b);
  const n = pm.fromScene(cieloE, 0, 0.1, 100);
  envRT?.dispose();
  envRT = n;
  scene.environment = n.texture;
};
