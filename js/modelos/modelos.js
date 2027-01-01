// MODELOS: nave, astronauta, baliza y luces, construidos por código.
const geo = ps => {
  const p = [],
    n = [],
    c = [];
  for (const [g0, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1] of ps) {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(
      new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz)),
    );
    if (sx * sy * sz < 0) {
      const a = g.attributes.position.array,
        b = g.attributes.normal.array;
      for (let i = 0; i < a.length; i += 9)
        for (let q = 0; q < 3; q++) {
          let t = a[i + q];
          a[i + q] = a[i + 3 + q];
          a[i + 3 + q] = t;
          t = b[i + q];
          b[i + q] = b[i + 3 + q];
          b[i + 3 + q] = t;
        }
    }
    p.push(...g.attributes.position.array);
    n.push(...g.attributes.normal.array);
    const k = new T.Color(hex);
    for (let i = 0; i < g.attributes.position.count; i++) c.push(k.r, k.g, k.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
};
const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }),
  leaf = new T.MeshStandardMaterial({ vertexColors: true }),
  cristal = new T.MeshStandardMaterial({ color: '#0a1016', roughness: 0.06, metalness: 0.9, envMapIntensity: 1.6 }),
  visor = new T.MeshStandardMaterial({ color: '#c8801c', roughness: 0.1, metalness: 1, envMapIntensity: 1.8 });
// Chapa: juntas entre paneles, remaches, desgaste y suciedad, calculados sobre la posición de cada punto del casco
const chapa = m => {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 po;varying vec3 no_;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\npo=position;no_=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 po;varying vec3 no_;
float az(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rv(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+1.),f.x),f.y);}
float pj,pd,pt;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 an=abs(no_);vec2 q=an.y>.6?po.xz:an.x>an.z?po.zy:po.xy;q*=vec2(.8,.62);q.x+=step(.5,fract(floor(q.y)*.5))*.5;vec2 ce=floor(q),fr=fract(q),ab=min(fr,1.-fr);
float an_=fwidth(q.x)+fwidth(q.y);pj=(1.-smoothstep(.008,.014+an_,min(ab.x,ab.y)))*smoothstep(.5,.1,an_);
vec2 re=abs(fract(q*7.)-.5);float rem=(1.-smoothstep(.12,.2,length(re)))*step(min(ab.x,ab.y),.09)*step(.03,min(ab.x,ab.y))*smoothstep(.06,.02,an_);
pd=az(ce+3.);pt=rv(q*2.3)*.5+rv(q*vec2(9.,2.))*.3+rv(q*21.)*.2;float ras=smoothstep(.7,.78,pt+.08*rv(q*60.));
diffuseColor.rgb*=(.9+.16*pd)*(1.-.42*pj)*(1.-.2*rem)*mix(1.,.8,smoothstep(.5,.85,pt)*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32),ras*.28);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.45*pd)+.3*(pt-.4)+.3*pj,.12,1.);',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.9,smoothstep(.7,.78,pt)*.6);',
      );
  };
  return m;
};
const cy = (a, b, h, s = 14) => new T.CylinderGeometry(a, b, h, s),
  sp = (r, a = 18, b = 12) => new T.SphereGeometry(r, a, b),
  bx = (x, y, z) => new T.BoxGeometry(x, y, z),
  cap = (r, h) => new T.CapsuleGeometry(r, h, 6, 12);
const hull = new T.LatheGeometry(
  [
    [0, -6.6],
    [0.25, -6.3],
    [0.62, -5],
    [1.02, -3],
    [1.25, -0.6],
    [1.28, 1.6],
    [1.1, 3.6],
    [0.8, 4.6],
    [0, 4.7],
  ].map(p => new T.Vector2(p[0], p[1])),
  48,
).rotateX(Math.PI / 2);
const sw = new T.Shape(
    [
      [0, -2.2],
      [4.6, 1.6],
      [4.6, 3],
      [0, 2.9],
    ].map(p => new T.Vector2(...p)),
  ),
  wing = new T.ExtrudeGeometry(sw, { depth: 0.16, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).rotateX(Math.PI / 2);
const fi = new T.Shape(
    [
      [0, 0],
      [1.5, 0],
      [1.9, 1.9],
      [1.2, 1.9],
    ].map(p => new T.Vector2(...p)),
  ),
  fin = new T.ExtrudeGeometry(fi, { depth: 0.12, bevelEnabled: false }).rotateY(-Math.PI / 2);
const W = '#dfe3e6',
  O = '#ff5a2a',
  K = '#23282f',
  side = s => [
    [wing, W, s * 0.9, -0.1, 0, 0, 0, 0, s],
    [bx(0.35, 0.3, 2.2), O, s * 5.4, -0.18, 2.2],
    [fin, O, s * 5.4, 0, 1.3],
    [cy(0.62, 0.5, 3.4), K, s * 1.75, 0.15, 3.1, Math.PI / 2],
    [cy(0.66, 0.66, 0.5), W, s * 1.75, 0.15, 1.6, Math.PI / 2],
    [cy(0.42, 0.6, 0.5), '#0b0d10', s * 1.75, 0.15, 4.95, -Math.PI / 2],
  ];
const ship = new T.Group(),
  sm = chapa(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }));
ship.add(
  new T.Mesh(geo([[hull, W, 0, 0, 0, 0, 0, 0, 1, 0.82, 1], [bx(0.5, 0.12, 5), O, 0, 0.98, 1.9], ...side(1), ...side(-1)]), sm),
  new T.Mesh(sp(1, 40, 24).scale(0.72, 0.62, 1.9).rotateX(0.09).translate(0, 0.55, -2.5), cristal),
);
const gear = new T.Mesh(
  geo(
    [
      [0, -3.4],
      [1.9, 1.9],
      [-1.9, 1.9],
    ].flatMap(([x, z]) => [
      [cy(0.09, 0.09, 1.3), K, x, -1.25, z],
      [cy(0.42, 0.5, 0.14), K, x, -1.93, z],
    ]),
  ),
  mat,
);
ship.add(gear);
const fm = c =>
    new T.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.8,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  fl = [1.75, -1.75].map(x => {
    const g = new T.Group();
    g.position.set(x, 0.15, 5.1);
    for (const [r, l, c] of [
      [0.42, 4, '#2a6cff'],
      [0.24, 2.6, '#cfe6ff'],
    ])
      g.add(
        new T.Mesh(
          new T.ConeGeometry(r, l, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, l / 2),
          fm(new T.Color(c).multiplyScalar(4)),
        ),
      );
    ship.add(g);
    return g;
  });
const heat = new T.Mesh(
  new T.SphereGeometry(1, 20, 12, 0, 6.3, 0, 1.5).rotateX(-Math.PI / 2).scale(3.6, 2.4, 7.6),
  fm('#ff5a1a'),
);
ship.add(heat);
scene.add(ship);
// Tela del traje: trama fina y pliegues
const traje = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
traje.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 po;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\npo=position;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 po;')
    .replace(
      '#include <color_fragment>',
      '#include <color_fragment>\nfloat pl=sin(po.y*34.+sin(po.x*17.+po.z*13.)*1.6);diffuseColor.rgb*=.86+.12*pl*smoothstep(.02,.004,fwidth(po.y))+.05*sin(po.x*900.)*sin(po.y*900.)*smoothstep(.0015,.0005,fwidth(po.y));',
    );
};
const man = new T.Group();
man.add(
  new T.Mesh(
    geo([
      [cap(0.27, 0.42), W, 0, 1.13, 0],
      [sp(0.24), W, 0, 1.68, 0],
      [bx(0.42, 0.55, 0.22), K, 0, 1.2, 0.3],
      [cy(0.07, 0.09, 0.2), O, 0.12, 0.85, 0.32],
      [cy(0.07, 0.09, 0.2), O, -0.12, 0.85, 0.32],
      [bx(0.3, 0.12, 0.06), O, 0, 1.2, -0.26],
    ]),
    traje,
  ),
  new T.Mesh(sp(0.2, 28, 18).scale(1, 0.8, 1).translate(0, 1.69, -0.08), visor),
);
const limb = (x, y, r, h, c) => {
    const g = new T.Group();
    g.position.set(x, y, 0);
    g.add(
      new T.Mesh(
        geo([
          [cap(r, h), W, 0, -h / 2, 0],
          [sp(r * 1.25, 10, 8), c, 0, -h - r * 0.4, -0.03],
        ]),
        traje,
      ),
    );
    man.add(g);
    return g;
  },
  legs = [limb(0.14, 0.82, 0.115, 0.6, K), limb(-0.14, 0.82, 0.115, 0.6, K)],
  arms = [limb(0.36, 1.38, 0.085, 0.44, O), limb(-0.36, 1.38, 0.085, 0.44, O)];
const jet = new T.Mesh(new T.ConeGeometry(0.12, 0.8, 10, 1, true).rotateX(Math.PI).translate(0, 0.35, 0.32), fm('#7fc0ff'));
man.add(jet);
scene.add(man);
const beam = new T.Mesh(cy(1, 1, 1, 16).translate(0, 0.5, 0), fm('#ff7a3d'));
beam.material.side = T.DoubleSide;
beam.material.opacity = 0.45;
beam.frustumCulled = false;
scene.add(beam);
const dl = new T.DirectionalLight('#fff3e0', 3),
  hl = new T.HemisphereLight('#a9c8ff', '#4d4a35', 1);
scene.add(dl, dl.target, hl);
