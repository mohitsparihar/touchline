// The poster look: hard-edged light, halftone in the half-tones, coloured ink in the shadows, paper grain.
import * as THREE from 'three';
export const ink = {
  uInk: { value: new THREE.Color(0x222244) }, uTint: { value: new THREE.Color(0xffffff) },
  uDot: { value: 5 }, uNight: { value: 0 }, uHead: { value: new THREE.Vector3() }, uHeadDir: { value: new THREE.Vector2(0, 1) }, uLamp: { value: 0 },
};
// Copied from Dustline and kept separate, so neither game can break the other. extra adds a vertex step, used by the crowd.
// soft keeps more of the true colour, for the footballers.
export function inkMat(opts = {}, extra = null, soft = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...opts });
  if (extra || soft) m.customProgramCacheKey = () => (extra ? extra.key : 'soft');
  m.onBeforeCompile = (sh) => {
    if (extra) { Object.assign(sh.uniforms, extra.uniforms); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + extra.head).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + extra.body); }
    Object.assign(sh.uniforms, ink);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpp = instanceMatrix * wpp;
        #endif
        vWP = (modelMatrix * wpp).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform vec3 uInk, uTint, uHead; uniform vec2 uHeadDir; uniform float uDot, uNight, uLamp;`)
      .replace('#include <opaque_fragment>', `
        vec3 base = diffuseColor.rgb;
        float lit = dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(base, vec3(1.0)), 0.001);
        vec2 r = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uDot;
        vec2 c = fract(r) - 0.5;
        float dotv = length(c) * 1.35;
        float tone = smoothstep(-0.03, 0.03, lit - mix(${soft ? '-0.02, 0.2' : '0.16, 0.5'}, dotv));
        vec3 shade = ${soft ? 'mix(base * 0.6, uInk, 0.16)' : 'mix(base * uInk * 2.1, uInk, 0.34)'};
        outgoingLight = mix(shade, base * uTint, tone);
        if (uNight > 0.5) {
          vec2 d = vWP.xz - uHead.xz; float len = length(d); float a = dot(d / max(len, 0.01), uHeadDir);
          float beam = smoothstep(0.80, 0.97, a) * (1.0 - smoothstep(10.0, 46.0, len)) * smoothstep(1.2, 2.6, len) * uLamp;
          float b2 = smoothstep(-0.05, 0.05, beam - mix(0.12, 0.5, dotv));
          outgoingLight = mix(outgoingLight, base * vec3(1.32, 1.16, 0.82), b2);
        }
        float gr = fract(sin(dot(floor(gl_FragCoord.xy / 1.5), vec2(12.9898, 78.233))) * 43758.5453);
        outgoingLight *= 0.965 + 0.07 * gr;
        outgoingLight += totalEmissiveRadiance;
        #include <opaque_fragment>`);
  };
  return m;
}

// Small geometry builder: coloured faces merged into one buffer.
export class Geo {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col) { const k = new THREE.Color(col); this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b); return this; }
  quad(a, b, c, d, col) { return this.tri(a, b, c, col).tri(a, c, d, col); }
  add(geo, col, m) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); if (m) g.applyMatrix4(m);
    const k = new THREE.Color(col), a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) { this.p.push(a[i], a[i + 1], a[i + 2]); this.c.push(k.r, k.g, k.b); }
    return this;
  }
  box(w, h, d, x, y, z, col, ry = 0, rx = 0, rz = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), col, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); return g;
  }
}
