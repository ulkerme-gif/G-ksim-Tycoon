/** Sahne, ışık, gün döngüsü ve grafik kalitesi. */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { reflectionSky } from './surfaces.js';

export const QUALITY = {
  low: { name: 'Pil dostu', dpr: 1, shadow: 0, fps: 30 },
  mid: { name: 'Dengeli', dpr: 1.5, shadow: 2048, fps: 60 },
  high: { name: 'Yüksek', dpr: 2, shadow: 4096, fps: 60 },
};
const KEYS = [
  // saat, gök, ufuk, güneş rengi, güneş şiddeti, ortam
  [0, '#1b2a44', '#33466a', '#8fa9e0', 0.55, 1.05],
  [5, '#2a3b5c', '#5d6688', '#a9b6e0', 0.55, 1.1],
  [6.4, '#8fb0c9', '#f3c9a4', '#ffc58c', 1.7, 1.35],
  [9, '#a9d3e2', '#dcebe6', '#fff0d8', 2.6, 1.55],
  [15, '#a5d0e0', '#e0ece4', '#fff3df', 2.7, 1.55],
  [18.6, '#9fb4c9', '#f5c08f', '#ffb06e', 1.9, 1.35],
  [20.2, '#4a5a86', '#b98a94', '#e59a86', 0.8, 1.15],
  [22, '#1f2f4c', '#3b4c70', '#8fa9e0', 0.55, 1.05],
  [24, '#1b2a44', '#33466a', '#8fa9e0', 0.55, 1.05],
];
const a = new THREE.Color(), b = new THREE.Color();
const mix = (out, x, y, t) => out.copy(a.set(x)).lerp(b.set(y), t);

export class Stage {
  constructor(canvas, quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.Fog(0xffffff, 500, 1900);
    // A generated sky is used for PBR metal/glass reflections. One 256px PMREM, no external images.
    try {
      const tex=reflectionSky(),pmrem=new THREE.PMREMGenerator(this.renderer);
      this.envMap=pmrem.fromEquirectangular(tex);
      this.scene.environment=this.envMap.texture;
      this.scene.environmentIntensity=.48;
      tex.dispose();pmrem.dispose();
    } catch(e){ console.warn('Reflection map skipped:',e.message); }
    const uniforms={
      sky:{value:new THREE.Color('#7ba9cf')},horizon:{value:new THREE.Color('#d9e5e6')},night:{value:0},sun:{value:new THREE.Vector3(.2,.8,.5)}
    };
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(2800,32,16),new THREE.ShaderMaterial({
      uniforms,side:THREE.BackSide,depthWrite:false,fog:false,
      vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`varying vec3 v;uniform vec3 sky,horizon;uniform float night;uniform vec3 sun;
       float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
       float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
       void main(){vec3 d=normalize(v);float y=max(0.,d.y);vec3 col=mix(horizon,sky,pow(y,.48));float l=max(0.,dot(d,normalize(sun)));col+=vec3(.40,.27,.10)*pow(l,25.)*(1.-night);
       vec2 p=d.xz/max(.12,y)*2.5;float f=n(p)*.55+n(p*2.1)*.28+n(p*4.2)*.17;float cloud=smoothstep(.59,.78,f)*smoothstep(.02,.18,y)*(1.-night)*.52;
       col=mix(col,vec3(.90,.94,.96),cloud);gl_FragColor=vec4(col,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
       }
      `
    }));this.sky.frustumCulled=false;this.sky.renderOrder=-100;this.scene.add(this.sky);
    this.camera = new THREE.PerspectiveCamera(34, 1, 4, 3200);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#cfc4ab', 1);
    this.sun = new THREE.DirectionalLight('#ffffff', 2);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.14;
    this.sun.shadow.radius = 2;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    /** 0 gündüz … 1 gece; malzemeler ve ChatGPT efektleri okuyabilir. */
    this.night = { value: 0 };
    this.setQuality(quality);
    this.shadowT = 0;
  }
  setQuality(k) {
    const q = QUALITY[k] || QUALITY.mid;
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.dpr));
    this.renderer.shadowMap.enabled = q.shadow > 0;
    this.sun.castShadow = q.shadow > 0;
    if (q.shadow && this.sun.shadow.mapSize.x !== q.shadow) {
      this.sun.shadow.mapSize.setScalar(q.shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.scene.traverse((o) => o.material && [].concat(o.material).forEach((m) => (m.needsUpdate = true)));
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  light(time, weather, target, dist) {
    const h = (time % 1440) / 60;
    let i = 0;
    while (KEYS[i + 1][0] < h) i++;
    const p = KEYS[i], q = KEYS[i + 1], t = (h - p[0]) / (q[0] - p[0]);
    mix(this.scene.background, p[2], q[2], t);
    this.scene.fog.color.copy(this.scene.background);
    mix(this.hemi.color, p[1], q[1], t).lerp(b.set('#ffffff'), 0.6);
    mix(this.sun.color, p[3], q[3], t);
    const dull = weather === 'storm' ? 0.35 : weather === 'fog' ? 0.6 : 1;
    this.sun.intensity = lerp(p[4], q[4], t) * dull * 1.28;
    this.hemi.intensity = lerp(p[5], q[5], t) * .92 * (weather === 'storm' ? 0.8 : 1);
    const fogT = weather === 'fog' ? 0.32 : weather === 'storm' ? 0.55 : 1;
    this.fogK = lerp(this.fogK ?? 1, fogT, 0.03);
    this.scene.fog.near = 420 * this.fogK + dist * (weather === 'fog' ? 0.2 : 0.6);
    this.scene.fog.far = (weather === 'fog' ? 900 : 1900) * this.fogK + dist;
    if (weather === 'storm') this.scene.background.lerp(b.set('#5d6b74'), 0.6);
    this.night.value = clamp(1 - Math.min(h - 5.6, 20.4 - h) / 1.4, 0, 1);
    const az = lerp(-1.1, 1.1, clamp((h - 6) / 13, 0, 1));
    const el = 0.75 + 0.35 * Math.sin(clamp((h - 6) / 13, 0, 1) * Math.PI);
    const S = clamp(dist * 0.95, 60, 420);
    this.sun.position.set(target.x + Math.sin(az) * 380, el * 420, target.z + 210);
    this.sun.target.position.copy(target);
    const U=this.sky.material.uniforms;
    this.sky.position.copy(this.camera.position);
    mix(U.sky.value,p[1],q[1],t);U.horizon.value.copy(this.scene.background);
    U.night.value=this.night.value;U.sun.value.copy(this.sun.position).sub(target).normalize();
    this.scene.environmentIntensity=.50-.31*this.night.value;

    const c = this.sun.shadow.camera;
    if (Math.abs(c.right - S) > S * 0.08) {
      c.left = c.bottom = -S;
      c.right = c.top = S;
      c.near = 20;
      c.far = 1100;
      c.updateProjectionMatrix();
    }
  }
  /** @param {number} t @param {boolean} [moving] */
  render(t, moving) {
    if (this.quality.shadow && (moving || t - this.shadowT > 60)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowT = t;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
