// What things are made of. One tall picture (tools/textures.py) becomes a stack of squares on the graphics chip; a shape's corners say which
// square they wear. The same picture gives the light something to catch: bright spots stand out a little.
import * as THREE from 'three';
import { AIR, dress } from './look.js';
import { LAYERS } from './shapes.js';

const GAIN = 0.42; // tools/textures.py: the mean brightness of every square
export const STUFF = { uMatter: { value: null } };
export async function readyMatter(base, size = 512) {
  if (STUFF.uMatter.value) return; const img = new Image(); img.src = `${base}matter.webp`; await img.decode(); const from = img.naturalWidth, n = LAYERS.length, data = new Uint8Array(size * size * 4 * n), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < n; i++) { g.drawImage(img, 0, i * from, from, from, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); }
  const t = new THREE.DataArrayTexture(data, size, size, n); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; STUFF.uMatter.value = t;
}
export const WEAR = `uniform mediump sampler2DArray uMatter;vec3 worn(vec2 at,float layer){return texture(uMatter,vec3(at,layer)).rgb*${(1 / GAIN).toFixed(3)};}
vec3 lifted(vec3 n,float h,float k){vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),a=cross(py,n),b=cross(n,px);float d=dot(px,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*n-k*g);}`;

/** wind for everything that grows: the higher a corner, the more it sways */
const WIND = (k) => `#include <begin_vertex>
#ifdef USE_INSTANCING
vec2 spot=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);float bendy=min(position.y*position.y,60.)*${k.toFixed(4)},blow=.65+.55*sin(uTime*.37+spot.x*.045-spot.y*.03);transformed.x+=(sin(uTime*1.25+spot.x*.5+spot.y*.3+position.x*.8)+.55)*bendy*blow;transformed.z+=cos(uTime*1.05+spot.y*.5+position.z*.8)*bendy*blow*.6;
#endif`;
/** wind: how much it sways; open: both sides of a leaf take the light from above; lit: glows by itself where the corner's matter is 'light' */
export function matter({ wind = 0, open = false, near = true, dim = false, double = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: double || open ? THREE.DoubleSide : THREE.FrontSide });
  return dress(m, `matter ${wind} ${open} ${near} ${dim}`, (s) => {
    s.uniforms.uMatter = STUFF.uMatter; s.uniforms.uTime = AIR.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSkin;varying vec3 vSkin;uniform float uTime;').replace('#include <begin_vertex>', `${wind ? WIND(wind) : '#include <begin_vertex>'}\nvSkin=aSkin;`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${WEAR}\nvarying vec3 vSkin;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat has=step(-.5,vSkin.z);vec3 tex=mix(vec3(1.),worn(vSkin.xy,floor(max(0.,vSkin.z)+.5)),has);diffuseColor.rgb*=tex;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${open ? 'normal=normalize(vNormal);' : ''}normal=lifted(normal,tex.g,.016*has);`);
  }, { near, dim });
}
/** what gives light by itself: lamps, the sheikh's strings of bulbs. The colour is the light */
export function glowing() { return dress(new THREE.MeshBasicMaterial({ vertexColors: true }), 'glowing', null, { near: true }); }
