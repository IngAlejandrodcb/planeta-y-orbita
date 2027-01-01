// TEXTURAS: convierte las fotos de datos/texturas.js en capas para los shaders. Hasta que cargan, el suelo se ve liso.
const capasTex = (lado, capas, valor) => {
  const t = new T.DataArrayTexture(new Uint8Array(lado * lado * capas * 4).fill(valor), lado, lado, capas);
  t.format = T.RGBAFormat;
  t.type = T.UnsignedByteType;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, ren.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
};
const texColor = capasTex(TEXTURAS.lado, TEXTURAS.capas, 186),
  texForma = capasTex(TEXTURAS.lado, TEXTURAS.capas, 128),
  alCargar = []; // funciones que reciben los píxeles de color cuando están listos
const leerFoto = (src, t, fin) => {
  const i = new Image();
  i.onload = () => {
    const c = document.createElement('canvas');
    c.width = TEXTURAS.lado;
    c.height = TEXTURAS.lado * TEXTURAS.capas;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0);
    t.image.data.set(x.getImageData(0, 0, c.width, c.height).data);
    t.needsUpdate = true;
    fin?.(c);
  };
  i.src = src;
};
leerFoto(TEXTURAS.color, texColor, c => alCargar.forEach(f => f(c)));
leerFoto(TEXTURAS.forma, texForma);
