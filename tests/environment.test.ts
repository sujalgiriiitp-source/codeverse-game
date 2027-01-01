import {test} from 'node:test';
import assert from 'node:assert/strict';
import {daylight,effects,makeTile,noise,profiles} from '../src/game/environment';
import {AdaptiveQuality,renderDpr,type GraphicsQuality} from '../src/game/adaptiveQuality';

test('the low rendering path avoids probes, shadow maps, particle buffers and offscreen passes',()=>{
  const low=effects('low',false,true,true);
  assert.equal(low.tile,128);
  for(const key of ['sky','shadows','mirror','dust','shafts','transmission','post','blur'] as const)assert.ok(!low[key]);
  const medium=effects('medium',false,true,true);
  assert.ok(medium.sky&&medium.dust&&!medium.post&&!medium.blur&&!medium.shadows&&!medium.mirror);
});
test('no unsupported target allocations, opt-in Ultra blur, motion and transmission gates',()=>{
  for(const tier of Object.keys(profiles) as GraphicsQuality[]){
    const disabled=effects(tier,false,true,false);
    assert.ok(!disabled.post&&!disabled.mirror&&!disabled.blur);
    const still=effects(tier,true,true,true);
    assert.ok(!still.blur&&!still.dust);
    assert.equal(effects(tier,false,true,true).blur,tier==='ultra');
    assert.equal(effects(tier,false,false,true).blur,false);
    assert.equal(!!still.mirror,tier==='ultra'||tier==='high');
    assert.equal(still.transmission,!!still.mirror);
  }
  assert.ok(profiles.high.shadows<profiles.ultra.shadows);
  assert.ok(profiles.high.mirror<profiles.ultra.mirror);
});
test('procedural noise tiles across both seams and handles negative coordinates',()=>{
  for(const x of [-1.3,-.001,0,.31,.999,1])for(const y of [0,.4,.999])for(const k of [4,13,31]){
    const a=noise(x,y,k);
    assert.ok(a>=0&&a<=1);
    assert.ok(Math.abs(noise(x+1,y,k)-a)<1e-12);
    assert.ok(Math.abs(noise(x,y-1,k)-a)<1e-12);
  }
});
test('asphalt packs occlusion, roughness, film and normalized tangent normals',()=>{
  const dry=makeTile(64,'asphalt',false),wet=makeTile(64,'asphalt',true);
  assert.deepEqual(wet,makeTile(64,'asphalt',true));
  let water=0;
  for(let i=0;i<wet.orm.length;i+=4){
    assert.equal(dry.orm[i+2],0);
    if(wet.orm[i+2]>20){water++;assert.ok(wet.orm[i+1]<dry.orm[i+1]);}
    const n=wet.normal;
    assert.ok(Math.abs(Math.hypot(n[i]-128,n[i+1]-128,n[i+2]-128)-127)<2);
    assert.equal(n[i+3],255);
  }
  assert.ok(water>0&&water<64*64);
  assert.ok(makeTile(64,'paving',false).orm[0]<dry.orm[0]);
});
test('day lighting is periodic with bounded light and an evening transition',()=>{
  for(let i=0;i<720;i++){
    assert.ok(daylight(i)>=0&&daylight(i)<=1);
    assert.ok(Math.abs(daylight(i)-daylight(i+720))<1e-12);
    assert.ok(Math.abs(daylight(i)-daylight(i+1))<.005);
  }
  assert.ok(daylight(0)>daylight(180));
});
test('automatic Ultra requires sustained high refresh and descends under load',()=>{
  const perf=new AdaptiveQuality();
  let tier:GraphicsQuality='high';
  const changes:GraphicsQuality[]=[];
  for(const rate of [120,30]){
    for(let i=0;i<16*rate;i++){
      const report=perf.sample(1/rate,tier);
      if(report&&report.nextQuality!==tier){tier=report.nextQuality;changes.push(tier);}
    }
  }
  assert.deepEqual(changes,['ultra','high']);
  assert.equal(renderDpr('ultra',4),1.75);
});
test('manual detail still measures FPS and does not request an automatic tier change',()=>{
  const perf=new AdaptiveQuality();
  let reports=0;
  for(let i=0;i<500;i++){
    const report=perf.sample(.05,'ultra',false);
    if(report){
      reports++;
      assert.equal(report.nextQuality,'ultra');
      assert.equal(report.p95Ms,50);
      assert.equal(Math.round(report.averageFps),20);
    }
  }
  assert.ok(reports>15);
});
