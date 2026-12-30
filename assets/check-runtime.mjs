/** Reproducible headless asset integration smoke test (Node 22.15+).
 * Does not instantiate WebGLRenderer: browser/iPad visual and frame-rate tests remain separate.
 */
import '../tools/three-hook.mjs';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const T=await import('three');
const {AssetRegistry}=await import('../src/view/assets.js');
const {SLOTS}=await import('../src/view/slots.js');
const {Kit,KIT_MAT}=await import('../src/view/kit.js');
const {C}=await import('../src/view/palette.js');
const {Bus}=await import('../src/core/bus.js');
const {createEffects}=await import('../src/skin/effects.js');
const {createEnvironment}=await import('../src/skin/environment.js');
const world=await import('../src/data/world.js');

globalThis.document={baseURI:new URL('../index.html',import.meta.url).href};
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(new URL(url,document.baseURI),'utf8'))});
const reg=await new AssetRegistry().load();
assert.equal(reg.report.length,Object.keys(SLOTS).length);
assert.ok(reg.report.every(x=>x.ok));
for(const slot of Object.keys(SLOTS)){
  const inst=reg.instance(slot);assert.ok(!reg.get(slot).placeholder);
  inst.set({on:true,work:true,level:3,gear:1,spin:4,broken:false});inst.update(.25);
  inst.set({gear:0,broken:true,work:false});inst.update(.3);
  inst.root.traverse(m=>{if(m.isMesh){
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(m.geometry.attributes.normal?.array.every(Number.isFinite)??true);
  }});
}
assert.ok(reg.parts('passenger').some(p=>p.tint==='skin'));
assert.ok(reg.parts('passenger').some(p=>p.tint==='tint'));
assert.ok(reg.parts('luggage').some(p=>p.tint==='tint'));
for(const sz of ['S','M','L']){
  const it=reg.instance('aircraft.'+sz);
  it.setLivery('#376698','#dfccad');assert.ok(it.livery.livery.length>0);
  it.set({gear:0});assert.ok(it.gear.length>0&&it.gear.every(n=>!n.visible));
}
assert.equal(Object.keys(reg.audio).length,8);
for(const [name,item] of Object.entries(reg.audio)){
  const b=await readFile(new URL(item.url,import.meta.url));assert.equal(b.toString('ascii',0,4),'RIFF',name);
}
const scene=new T.Scene(),bus=new Bus(),env=createEnvironment({THREE:T,scene,Kit,KIT_MAT,colors:C,world}),fx=createEffects({THREE:T,scene,bus});
const info={time:540,night:0,weather:'storm',speed:1,target:new T.Vector3()};
env.update(.1,info);bus.emit('built',{x:2,z:3});bus.emit('touchdown',{x:12,z:-150,size:'M'});fx.update(.1,info);fx.update(1.5,{...info,weather:'clear'});env.dispose();
console.log('PASS: 30/30 model, instance state, aircraft livery/gear, passenger/luggage parts, 8 WAV, environment and event FX.');
