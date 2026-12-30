/**
 * Varlık denetimi: node tools/check-assets.mjs
 * manifest.json'daki her modeli SLOTS sözleşmesine göre inceler (ölçü, üçgen, malzeme adı, dosya boyutu).
 */
import './three-hook.mjs';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const THREE = await import('three');
const { SLOTS } = await import('../src/view/slots.js');
const { Kit, KIT_MAT } = await import('../src/view/kit.js');
const { C } = await import('../src/view/palette.js');
const base = new URL('../assets/', import.meta.url);
const MAX_KB = 900;

export function measure(object) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object), size = box.getSize(new THREE.Vector3());
  let tris = 0;
  const mats = new Set(), nodes = [];
  object.traverse((o) => {
    if (o.name) nodes.push(o.name);
    if (!o.isMesh) return;
    tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    for (const m of [].concat(o.material)) mats.add(m.name);
  });
  return { size: size.toArray(), minY: box.min.y, center: box.getCenter(new THREE.Vector3()).toArray(), tris, mats, nodes };
}
/** GLB'yi çözüp yalnızca geometri özetini çıkarır; doku yüklemez. */
export async function readGlb(url) {
  const b = await readFile(url);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('GLB dosyası değil');
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  const bad = (g.extensionsRequired || []).filter((e) => /draco|meshopt|basisu/i.test(e));
  if (bad.length) throw new Error(`desteklenmeyen sıkıştırma: ${bad.join(', ')}`);
  const root = new THREE.Group();
  const make = (i) => {
    const n = g.nodes[i], o = new THREE.Group();
    o.name = n.name || '';
    if (n.matrix) o.applyMatrix4(new THREE.Matrix4().fromArray(n.matrix));
    else {
      if (n.translation) o.position.fromArray(n.translation);
      if (n.rotation) o.quaternion.fromArray(n.rotation);
      if (n.scale) o.scale.fromArray(n.scale);
    }
    for (const p of n.mesh !== undefined ? g.meshes[n.mesh].primitives : []) {
      const a = g.accessors[p.attributes.POSITION], geo = new THREE.BufferGeometry(), [x0, y0, z0] = a.min, [x1, y1, z1] = a.max;
      geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y0, z0, x0, y1, z0, x0, y0, z1, x1, y1, z0, x1, y0, z1, x0, y1, z1, x1, y1, z1], 3));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ name: g.materials?.[p.material]?.name || '' }));
      m.userData.tris = (p.indices !== undefined ? g.accessors[p.indices].count : a.count) / 3;
      o.add(m);
    }
    for (const c of n.children || []) o.add(make(c));
    return o;
  };
  for (const i of g.scenes[g.scene || 0].nodes) root.add(make(i));
  const r = measure(root);
  r.tris = 0;
  root.traverse((o) => (r.tris += o.userData.tris || 0));
  r.clips = (g.animations || []).map((a) => a.name);
  return r;
}
export function judge(slot, m, e = {}) {
  const S = SLOTS[slot], k = e.scale ?? 1, err = [], warn = [];
  // 90° dönük bildirilen modelde x ve z yer değiştirir
  const [sx, sy, sz] = Math.abs((e.yaw || 0) % 180) === 90 ? [m.size[2], m.size[1], m.size[0]] : m.size;
  [[sx, 0, 'x'], [sy, 1, 'y'], [sz, 2, 'z']].forEach(([v, i, n]) => v * k > S.size[i] * 1.04 + 0.05 && err.push(`${n} ölçüsü ${(v * k).toFixed(2)} m > ${S.size[i].toFixed(2)} m`));
  if (sx * k < S.size[0] * 0.4 && sz * k < S.size[2] * 0.4) warn.push('model yuvaya göre çok küçük; birim metre mi?');
  if (Math.abs(m.minY * k + (e.offset?.[1] || 0)) > 0.3) warn.push(`taban y=${(m.minY * k).toFixed(2)}; zemine oturmalı (y=0)`);
  if (m.tris > S.tris * 1.5) err.push(`${m.tris} üçgen > bütçe ${S.tris}`);
  else if (m.tris > S.tris) warn.push(`${m.tris} üçgen, bütçe ${S.tris}`);
  for (const n of S.materials || []) if (!m.mats.has(n)) err.push(`"${n}" adlı malzeme yok`);
  if (S.instanced && !m.nodes.some((n) => n.startsWith('tint_'))) warn.push('tint_ ile başlayan mesh yok; hepsi aynı renkte olur');
  return { err, warn };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const man = JSON.parse(await readFile(new URL('manifest.json', base), 'utf8'));
  let bad = 0;
  const list = Object.entries(man.slots || {});
  for (const [slot, e] of list) {
    let r = { err: [], warn: [] }, info = '';
    try {
      if (!SLOTS[slot]) throw new Error('sözleşmede böyle bir yuva yok');
      const url = new URL(e.url, base), kb = (await stat(url)).size / 1024;
      let m;
      if (e.type === 'module') {
        const x = await (await import(url.href)).default({ THREE, Kit, KIT_MAT, colors: C });
        m = measure(x.isObject3D ? x : x.object);
      } else m = await readGlb(url);
      r = judge(slot, m, e);
      if (kb > MAX_KB) r.warn.push(`${kb.toFixed(0)} KB > ${MAX_KB} KB`);
      info = `${m.tris} üçgen, ${m.size.map((v) => (v * (e.scale ?? 1)).toFixed(1)).join('×')} m, ${kb.toFixed(0)} KB`;
    } catch (x) {
      r.err.push(x.message);
    }
    bad += r.err.length;
    console.log(`${r.err.length ? 'HATA ' : r.warn.length ? 'uyarı' : 'tamam'}  ${slot}  ${info}`);
    for (const t of r.err) console.log('        ✗ ' + t);
    for (const t of r.warn) console.log('        ! ' + t);
  }
  const miss = Object.keys(SLOTS).filter((s) => !man.slots?.[s]);
  console.log(`\n${list.length}/${Object.keys(SLOTS).length} yuva dolu.${miss.length ? ` Yer tutucuyla çalışan: ${miss.join(', ')}` : ''}`);
  process.exit(bad ? 1 : 0);
}
