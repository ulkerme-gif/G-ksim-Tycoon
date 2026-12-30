import '../tools/three-hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {starter} from './helpers.mjs';
import {normalize,serialize} from '../src/save/store.js';
import {Sim} from '../src/sim/sim.js';
import {tickProgress} from '../src/sim/progress.js';
import {offerChecks} from '../src/sim/contracts.js';
import {AIRLINES} from '../src/data/airlines.js';
import {expressOption} from '../src/sim/commands.js';
const THREE=await import('three');
const {AirfieldView}=await import('../src/view/airfield.js');
const {Instance}=await import('../src/view/assets.js');
const {PLACEHOLDERS}=await import('../src/view/placeholders.js');

test('açılış anlaşması 75 oyun dakikası içinde ilk varışı planlar',()=>{
 const sim=starter(5), o=sim.S.offers.find(o=>offerChecks(sim,o).every(c=>c.ok));
 assert.ok(o);
 assert.ok(sim.dispatch({type:'acceptOffer',id:o.id}).ok);
 const f=sim.S.flights[0];
 assert.ok(f && f.arr-sim.S.time<=75 && f.arr>sim.S.time);
});
test('yatırım planı tamamlanır, aynı hibe tekrarlanmaz ve avantaj kayıtta kalır',()=>{
 const sim=starter(5);
 assert.ok(sim.dispatch({type:'startProject',id:'foundations'}).ok);
 assert.equal(sim.dispatch({type:'startProject',id:'local-network'}).ok,false);
 sim.S.totals.flights=3;sim.S.totals.pax=220;sim.S.sat=90;
 tickProgress(sim);
 assert.deepEqual(sim.S.career,{active:null,done:['foundations']});
 assert.equal(sim.mod('landingMul'),1.03);
 const cash=sim.S.money;
 assert.equal(sim.dispatch({type:'startProject',id:'foundations'}).ok,false);
 assert.equal(sim.S.money,cash);
 const loaded=new Sim(normalize(serialize(sim.S)));
 assert.equal(loaded.mod('landingMul'),1.03);
 assert.equal(loaded.dispatch({type:'startProject',id:'world-hub'}).ok,false);
 const old=JSON.parse(serialize(sim.S));delete old.career;
 assert.deepEqual(normalize(old).career,{active:null,done:[]});
});
test('ek ekip gerçek süreyi azaltır; yalnızca bir kez ücret alınır',()=>{
 const sim=starter(5);
 const f={id:999,code:'TEST',size:'S',st:'service',t:10,dep:sim.S.time+25};
 sim.rt.flights.set(f.id,f);
 const q=expressOption(sim,f),money=sim.S.money;
 assert.ok(q.available && q.saved>0);
 assert.ok(sim.dispatch({type:'expressService',id:f.id}).ok);
 assert.equal(f.t,4.5);
 assert.equal(sim.S.money,money-q.cost);
 assert.equal(sim.dispatch({type:'expressService',id:f.id}).ok,false);
 assert.equal(sim.S.money,money-q.cost);
});
for(const size of ['S','M','L']){
 test(`${size} pushback çekicisi uçağın çocuğu değildir ve uçmaz`,()=>{
   const assets={instance:slot=>new Instance(slot,PLACEHOLDERS[slot]())};
   const scene=new THREE.Scene(), air=new AirfieldView(scene,assets,{night:{value:0}});
   const fl={id:1,al:AIRLINES[0].id,size,st:'push',gate:1,ac:{x:0,y:0,z:-40,h:0,p:0,gear:1}};
   const sim={S:{flights:[fl]},grid:{byId:new Map()},gateX:()=>0};
   air.update(sim,.1,.1);
   const v=air.craft.get(fl.id), tug=v.tug.it.root;
   assert.equal(v.cars,null);
   assert.equal(tug.parent,air.root);
   assert.equal(tug.position.y,.05);
   fl.st='taxiout';air.update(sim,.1,.1);
   fl.st='takeoff';fl.ac.y=20;air.update(sim,.25,.25);
   assert.equal(tug.position.y,.05);assert.ok(v.it.root.position.y>1);
   air.update(sim,5,5);
   assert.equal(v.tug,null);assert.equal(tug.parent,null);
   sim.S.flights=[];air.update(sim,.1,.1);assert.equal(air.craft.size,0);
 });
}
