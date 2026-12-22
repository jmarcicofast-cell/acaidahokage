import test from 'node:test';
import assert from 'node:assert/strict';
import {alarmBuffer,createOrderAlarm,pendingOrders,canAlert,ALARM_INTERVAL_MS} from '../web/order-alarm.js';
class Audio {
  static instances=[];
  constructor(){this.state='suspended';this.sampleRate=8000;this.destination={};this.sources=[];Audio.instances.push(this)}
  createBuffer(_,frames){const data=new Float32Array(frames);return {getChannelData:()=>data}}
  createBufferSource(){const node={loop:false,started:false,stopped:false,connect(){},disconnect(){this.disconnected=true},start(){this.started=true},stop(){this.stopped=true}};this.sources.push(node);return node}
  async resume(){this.state='running';this.onstatechange?.()}
  async close(){this.state='closed';this.onstatechange?.()}
}
test('solely authorization and real pending decisions, in oldest first order',()=>{
  assert(canAlert('proprietário'));assert(canAlert('gerente'));assert(canAlert('atendimento'));assert(!canAlert('cliente'));assert(!canAlert('entregador'));assert(!canAlert('estoque'));
  const o=[{id:3,status:0,created:300},{id:1,status:0,created:100},{id:5,status:0,decision:{status:'accepted'}},{id:6,status:0,decision:{status:'rejected'}},{id:7,status:1}];
  assert.deepEqual(pendingOrders(o).map(x=>x.id),[1,3]);assert.equal(o[0].id,3);
});
test('alarm buffer repeats safely and has silent gaps without clipping',()=>{
  const ctx=new Audio(),b=alarmBuffer(ctx).getChannelData(0);
  assert.equal(b.length,ctx.sampleRate*ALARM_INTERVAL_MS/1000);
  assert(b.some(x=>Math.abs(x)>.3));assert(b.every(x=>Math.abs(x)<=.5));
  assert(b.slice(-2000).every(x=>x===0));
});
test('alarm waits for gesture, loops continuously, stops only after final decision',async()=>{
  const statuses=[],a=createOrderAlarm({AudioContextClass:Audio,onStatus:s=>statuses.push(s)});
  a.update(2);assert.equal(a.status(),'blocked');
  await a.enable();const ctx=Audio.instances.at(-1);assert.equal(a.status(),'ready');
  const loop=ctx.sources[0];assert(loop.loop&&loop.started);
  a.update(2);a.update(1);assert.equal(ctx.sources.length,1);assert(!loop.stopped);
  // Opening or closing the review dialog does not call update(0).
  a.update(0);assert(loop.stopped);assert(loop.disconnected);
  a.update(1);assert.equal(ctx.sources.length,2);assert(ctx.sources[1].loop);
  a.dispose();assert(ctx.sources[1].stopped);assert.equal(ctx.state,'closed');
});
test('test sound once; incoming order cancels test and starts loop without duplicate playback',async()=>{
  const a=createOrderAlarm({AudioContextClass:Audio});
  await a.enable(true);const ctx=Audio.instances.at(-1),preview=ctx.sources[0];
  assert(preview.started&&!preview.loop);
  a.update(1);assert(preview.stopped);assert(ctx.sources[1].loop);
  await a.enable(true);assert.equal(ctx.sources.length,2);
  a.update(0);assert(ctx.sources[1].stopped);a.dispose();
});
test('temporarily suspended context can be resumed and does not duplicate a running loop',async()=>{
  const a=createOrderAlarm({AudioContextClass:Audio});
  await a.enable();a.update(1);const ctx=Audio.instances.at(-1);
  ctx.state='suspended';ctx.onstatechange();assert.equal(a.status(),'blocked');
  await a.enable();assert.equal(a.status(),'ready');assert.equal(ctx.sources.length,1);
  a.update(0);assert(ctx.sources[0].stopped);a.dispose();
});
test('unsupported and failed autoplay remain visible, pending state is retained for retry',async()=>{
  const a=createOrderAlarm();a.update(1);assert.equal(a.status(),'unsupported');assert.equal(await a.enable(),false);
  class Blocked extends Audio{async resume(){if(!this.allow)throw Error('blocked');super.resume()}}
  const b=createOrderAlarm({AudioContextClass:Blocked});b.update(1);assert.equal(await b.enable(),false);assert.equal(b.status(),'error');
  const ctx=Audio.instances.at(-1);ctx.allow=true;assert.equal(await b.enable(),true);assert(ctx.sources[0].loop);b.dispose();
});
