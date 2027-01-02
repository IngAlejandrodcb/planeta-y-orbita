// AIRE: bruma de la distancia para los objetos (árboles, naves, rocas), la misma que ya tiene el terreno.
// conAire(material) la añade a cualquier material de Three.js y devuelve el mismo material. Se puede combinar con otro onBeforeCompile.
const conAire = m => {
  const antes = m.onBeforeCompile,
    clave = m.customProgramCacheKey;
  m.customProgramCacheKey = () => 'aire' + clave.call(m);
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    for (const k of [
      'H',
      'R',
      'ar',
      'af',
      'au',
      'tm',
      'ds',
      'sk',
      'Up',
      'sun',
      'bR',
      'wat',
      'solc',
      'cp',
      'tcl',
      'rui',
      'nub',
      'vie',
    ])
      s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + atm + 'varying vec3 aiE,aiI;').replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
{vec4 aw=vec4(transformed,1.);
#ifdef USE_INSTANCING
aw=instanceMatrix*aw;
#endif
vec3 ak=(modelMatrix*aw).xyz*.001;float at=length(ak);vec3 ad=ak/max(at,1e-6);float ab=(R+H)*dot(ad,Up),as_=(R+H)*length(ad-Up*dot(ad,Up));vec2 aq=shell(ab,as_,90.);
aiE=vec3(1);aiI=at>.03&&aq.y>0.&&ar*af>0.?tone(scat(ad,ab,max(aq.x,0.),min(at,aq.y),4,aiE)):vec3(0);}`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 aiE,aiI;')
      .replace('#include <opaque_fragment>', 'outgoingLight=outgoingLight*aiE+aiI;\n#include <opaque_fragment>');
  };
  return m;
};
