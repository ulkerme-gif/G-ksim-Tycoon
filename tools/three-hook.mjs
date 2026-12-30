/** Node'da 'three' içe aktarımını vendor/ kopyasına yönlendirir (test ve denetim araçları için). */
import { registerHooks } from 'node:module';
const V = new URL('../vendor/three/', import.meta.url);
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'three') return { url: new URL('three.module.js', V).href, shortCircuit: true };
    if (spec.startsWith('three/addons/')) return { url: new URL('addons/' + spec.slice(13), V).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
