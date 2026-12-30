import '../tools/three-hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { SLOTS } = await import('../src/view/slots.js');
const { PLACEHOLDERS } = await import('../src/view/placeholders.js');
const { Instance } = await import('../src/view/assets.js');
const { measure, judge, readGlb } = await import('../tools/check-assets.mjs');

test('her yuvanın sözleşmeye uyan bir yer tutucusu var', () => {
  assert.deepEqual(Object.keys(SLOTS).filter((s) => !PLACEHOLDERS[s]), []);
  for (const s of Object.keys(SLOTS)) {
    const r = judge(s, measure(PLACEHOLDERS[s]()));
    assert.deepEqual(r.err, [], `${s}: ${r.err}`);
  }
});
test('düğüm adları canlandırılır: iniş takımı, pervane, çalışma ışığı', () => {
  const i = new Instance('aircraft.S', PLACEHOLDERS['aircraft.S']());
  i.setLivery('#ff0000', '#00ff00');
  i.set({ gear: 0, spin: 10 });
  const gear = i.root.getObjectByName('gear_all'), prop = i.root.getObjectByName('spin_z_prop0'), r0 = prop.rotation.z;
  i.update(0.1);
  assert.equal(gear.visible, false);
  assert.ok(prop.rotation.z !== r0);
  assert.equal(i.root.getObjectByName('liv').material.color.getHexString(), 'ff0000');
});
test('manifest geçerli JSON ve bilinen yuvalar içerir', async () => {
  const m = JSON.parse(await readFile(new URL('../assets/manifest.json', import.meta.url), 'utf8'));
  for (const s of Object.keys(m.slots)) assert.ok(SLOTS[s], s);
});
test('GLB denetimi ölçü ve üçgen okur, sıkıştırılmış dosyayı reddeder', async () => {
  const glb = (json) => {
    let j = JSON.stringify(json);
    j += ' '.repeat((4 - (Buffer.byteLength(j) % 4)) % 4);
    const b = Buffer.alloc(20 + Buffer.byteLength(j));
    b.writeUInt32LE(0x46546c67, 0);
    b.writeUInt32LE(2, 4);
    b.writeUInt32LE(b.length, 8);
    b.writeUInt32LE(Buffer.byteLength(j), 12);
    b.write('JSON', 16);
    b.write(j, 20);
    return b;
  };
  const d = await mkdtemp(join(tmpdir(), 'ufuk-'));
  const J = { asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, scale: [2, 1, 1] }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], accessors: [{ min: [-1, 0, -1], max: [1, 1, 1], count: 8 }, { count: 36 }] };
  await writeFile(join(d, 'a.glb'), glb(J));
  const m = await readGlb(pathToFileURL(join(d, 'a.glb')));
  assert.deepEqual(m.size, [4, 1, 2]);
  assert.equal(m.tris, 12);
  assert.ok(judge('facility.kiosk', m).err.length > 0);
  await writeFile(join(d, 'b.glb'), glb({ ...J, extensionsRequired: ['KHR_draco_mesh_compression'] }));
  await assert.rejects(readGlb(pathToFileURL(join(d, 'b.glb'))), /sıkıştırma/);
});
