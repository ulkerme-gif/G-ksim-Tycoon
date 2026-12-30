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
// Exercise the actual production models and scenery, not merely placeholder models.
const {AirfieldView}=await import('../src/view/airfield.js');
const {TerminalView}=await import('../src/view/terminal.js');
const {starter}=await import('../tests/helpers.mjs');
const {AIRLINES}=await import('../src/data/airlines.js');
const sim=starter(5),stage={night:{value:0}},airport=new T.Scene();
const field=new AirfieldView(airport,reg,stage),terminal=new TerminalView(airport,reg,stage);
field.sync(sim.S);terminal.sync(sim.S);terminal.update(sim,.1,.1);
for(const size of ['S','M','L']){
  const fl={id:1000+size.charCodeAt(0),al:AIRLINES[0].id,size,st:'push',gate:1,ac:{x:0,y:0,z:-45,h:0,p:0,gear:1}};
  sim.S.flights=[fl];field.update(sim,.1,.1);
  const v=field.craft.get(fl.id), tug=v.tug.it.root;
  assert.equal(tug.parent,field.root);
  fl.st='takeoff';fl.ac.y=30;field.update(sim,.25,.25);
  assert.equal(tug.position.y,.05);
  field.update(sim,5,5);assert.equal(tug.parent,null);
  sim.S.flights=[];field.update(sim,.1,.1);
}
airport.traverse(o=>{if(o.isMesh){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});
console.log('PASS: 30/30 model, instance state, aircraft livery/gear, passenger/luggage parts, 8 WAV, environment, terminal, airfield, grounded tug (all aircraft classes) and event FX.');
