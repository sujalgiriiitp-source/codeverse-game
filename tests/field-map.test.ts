import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOUNDS, CHALLENGES, GATE_COLLIDER, SPAWN, type V3} from '../src/game/world';
import {callouts, HOME, pan, projection, sampleMs, SIZE, zoomAt} from '../src/game/map/projection';
import {describe, reached, region, type Evidence} from '../src/game/map/places';
import {contacts, direction, sharedTarget, teamTarget} from '../src/game/map/navigation';
import {curriculum} from '../src/game/curriculum';
import {SITES} from '../src/game/universe/worlds';
import {NEXUS_PORTALS, NEXUS_SPAWN} from '../src/game/nexus';
import {ARENA_TERMINALS} from '../src/game/arena/map';
import {labOffset, labsIn} from '../src/game/learning/catalog';
import {adventureMission, PORTAL} from '../src/game/adventure/catalog';
import {CHAMPIONSHIP_TERMINALS} from '../src/game/championships/protocol';
import type {RoomSnapshot} from '../src/network/protocol';
import type {ArenaScore} from '../src/game/arena/protocol';
import type {Mastery} from '../src/game/learning/protocol';

const base = {combat: false, solved: []};
const city = region({...base, zone: 'dbms'});
const primary = city.places.find(p => p.id === 'primary')!;
const evidence: Evidence = {now: 1000, completed: new Set(), visited: new Set(), cards: new Map()};
const near = (a: number, b: number) => assert.ok(Math.abs(a-b)<1e-6, a+' vs '+b);

test('north is negative Z, east is positive X, and a metre has the same scale on both axes', () => {
  const p = projection(BOUNDS);
  assert.ok(p.y(-29) < p.y(17) && p.x(-13) < p.x(13));
  near(p.x(1)-p.x(0), p.y(1)-p.y(0));
  near(p.y(-5), SIZE/2);
  near(p.x(0), SIZE/2);
  near(p.y(BOUNDS.minZ), 26);
  near(p.y(BOUNDS.maxZ), SIZE-26);
});

test('zoom keeps the point under the finger fixed, clamps extreme pan, and restores home', () => {
  const focus = projection(BOUNDS).at(primary.position);
  const view = zoomAt(HOME, 2.25, focus);
  const after = projection(BOUNDS, view).at(primary.position);
  near(after.x, focus.x);
  near(after.y, focus.y);
  assert.deepEqual(pan(HOME, -100, 100), HOME);
  const max = pan(zoomAt(view, 100), 1e6, -1e6);
  assert.deepEqual(max, {zoom: 5, x: 800, y: -800});
  assert.deepEqual(zoomAt(max, .01), HOME);
  for (const bad of [NaN, Infinity, -1, 0]) assert.deepEqual(zoomAt(view,bad), view);
});

test('crowded callouts are legible without moving the underlying positions', () => {
  const points = city.places.map(p => projection(BOUNDS).at(p.position));
  const before = structuredClone(points);
  const player = projection(BOUNDS).at(SPAWN);
  const labels = callouts(points,14,player);
  assert.deepEqual(points, before);
  assert.equal(labels.length, city.places.length);
  for (const [i,p] of labels.entries()) {
    assert.ok(Math.hypot(p.x-player.x,p.y-player.y)>=28);
    assert.ok(Math.min(p.x,p.y,SIZE-p.x,SIZE-p.y)>=14);
    for (const q of labels.slice(0,i)) assert.ok(Math.hypot(q.x-p.x,q.y-p.y)>28);
  }
});

test('waypoint is relative to view, changes with movement and accounts for elevated targets', () => {
  const north = direction(SPAWN, primary.position, 0);
  assert.equal(north.distance, 12);
  near(north.edge.y, -1);
  near(direction(SPAWN, primary.position, Math.PI/2).edge.x, 1);
  near(direction(SPAWN, primary.position, Math.PI).edge.y, 1);
  assert.equal(direction([0,0,7], primary.position, 0).distance, 2);
  assert.equal(direction(SPAWN, SPAWN, 0).distance, 0);
  assert.equal(direction([0,0,0],[0,3,4],0).distance,5);
  assert.equal(direction([0,0,0],[0,-3,4],0).floor,'Down');
  for(let i=-12;i<12;i++) {
    const {edge} = direction(SPAWN,primary.position,i*.5);
    near(Math.max(Math.abs(edge.x),Math.abs(edge.y)),1);
  }
});

test('every zone uses real bindings with unique IDs and in-bounds map coordinates', () => {
  for (const zone of ['dbms','dsa','os','nexus','arena'] as const) {
    const map = region({...base,zone,arenaIds:ARENA_TERMINALS.map(t=>t.id)});
    assert.equal(new Set(map.places.map(p=>p.id)).size,map.places.length);
    for (const place of map.places) {
      const {x,y} = projection(map.bounds).at(place.position);
      assert.ok(x>=0 && y>=0 && x<=SIZE && y<=SIZE);
      assert.ok(place.name && place.subject && place.concept);
    }
    for (const entry of curriculum.ordered.filter(e=>e.pack.world===zone)) {
      assert.deepEqual(map.places.find(p=>p.entry===entry)?.position,entry.landmark.position);
    }
    for (const site of SITES.filter(s=>s.world===zone)) {
      assert.deepEqual(map.places.find(p=>p.id===site.id)?.position,site.position);
    }
  }
  for(const c of CHALLENGES) assert.deepEqual(city.places.find(p=>p.id===c.id)?.position,c.position);
  assert.equal(city.walls.includes(GATE_COLLIDER),true);
  assert.equal(region({...base,zone:'dbms',solved:['primary']}).walls.includes(GATE_COLLIDER),false);
});

test('NEX stations use their rendered placement and never change exercise anchors', () => {
  for (const zone of ['dbms','dsa','os'] as const) {
    const labs = labsIn(zone);
    const old = structuredClone(labs);
    const map = region({...base,zone});
    for(const lab of labs) {
      const offset = labOffset(zone,lab.id);
      assert.deepEqual(map.places.find(p=>p.lab===lab.id)?.position,lab.position.map((v,i)=>v+offset[i]));
    }
    assert.deepEqual(labs,old);
  }
});

test('Nexus shows its portals, community core and spawn instead of the underlying expedition', () => {
  const hub = region({...base,zone:'nexus'});
  assert.equal(hub.places.length,NEXUS_PORTALS.length+2);
  for(const portal of NEXUS_PORTALS) assert.deepEqual(hub.places.find(p=>p.id===portal.world)?.position,portal.position);
  assert.deepEqual(hub.places.find(p=>p.id==='spawn')?.position,NEXUS_SPAWN);
  assert.ok(!hub.places.some(p=>p.entry||p.lab));
});

test('the adventure floor and championship terminals only appear in the appropriate context', () => {
  const story='join-infiltration';
  const tower=region({...base,zone:'dbms',story});
  assert.deepEqual(tower.places.find(p=>p.id===story+'-terminal')?.position,adventureMission(story)!.terminal);
  assert.deepEqual(tower.places.find(p=>p.id==='portal')?.position,PORTAL);
  const match=region({...base,zone:'dbms',championship:true});
  assert.deepEqual(match.places.filter(p=>p.kind==='contest').map(p=>p.position),CHAMPIONSHIP_TERMINALS);
  assert.ok(!match.places.some(p=>p.lab||p.kind==='story'));
});

test('a visit requires horizontal range, matching floor and unobstructed sight', () => {
  assert.ok(reached(primary.position,primary,city.walls));
  assert.ok(!reached([0,3,5.5],primary,city.walls));
  assert.ok(!reached(SPAWN,primary,city.walls));
  assert.ok(!reached([0,0,7],primary,[{id:'gate',x:0,z:6,w:1,d:.2,h:2}]));
  const visited=describe(primary,{...evidence,visited:new Set(['primary'])});
  assert.match(visited.text,/Visited/);
  assert.equal(visited.done,false);
  assert.equal(visited.due,false);
  assert.ok(describe(primary,{...evidence,completed:new Set(['primary'])}).done);
});

test('card prerequisites and exact review boundary come from the pack and local notebook', () => {
  assert.match(describe(primary,evidence).text,/First study/);
  const point=city.places.find(p=>p.id==='sql-select')!;
  const {node,pack}=point.entry!;
  assert.match(describe(point,evidence).text,/Card available/);
  const item=node.items[0];
  const card={id:node.id,landmark:node.landmark,at:1000,version:pack.version,item:item.id,choice:item.answer};
  const cards=new Map([[node.id,card]]);
  assert.match(describe(primary,{...evidence,cards}).text,/Card available/);
  assert.equal(describe(point,{...evidence,cards,now:86400999}).due,false);
  assert.equal(describe(point,{...evidence,cards,now:86401000}).due,true);
  assert.equal(describe(point,{...evidence,cards,now:86401000}).done,false);
});

test('lab status uses the exact account evidence, never infers mastery from campaign completion', () => {
  const station=city.places.find(p=>p.lab==='sql-join')!;
  assert.doesNotMatch(describe(station,{...evidence,completed:new Set(['join'])}).text,/Mastered|Completed/);
  const mastery=[{concept:'sql-join',state:'Mastered',due:new Date(3000).toISOString()} as Mastery];
  assert.match(describe(station,{...evidence,mastery}).text,/Mastered/);
  assert.ok(describe(station,{...evidence,mastery,now:3000}).due);
});

test('Arena filters by active terminals and team identity without inventing remote positions', () => {
  const arena=region({...base,zone:'arena',arenaIds:['join']});
  assert.deepEqual(arena.places.map(p=>p.id),['join']);
  assert.match(describe(arena.places[0],{...evidence,team:'A',claims:{join:'B'}}).text,/opponents/);
  const players=['self','friend','enemy','left','dead','unknown'].map((id,i)=>({
    id,username:id,connected:id!=='left',status:id==='dead'?'dead' as const:'alive' as const,body:{position:[i,0,0] as V3},
  }));
  const leaderboard=['self','friend','enemy','absent'].map(id=>({id,team:id==='enemy'?'B':'A'} as ArenaScore));
  assert.deepEqual(contacts(players,'self',{leaderboard,spectating:null}).map(p=>[p.name,p.role]),[['friend','ally'],['enemy','opponent']]);
  assert.equal(contacts(players,'self',{leaderboard,spectating:'friend'}).length,1);
  assert.equal(contacts(players,undefined).length,0);
  assert.deepEqual(contacts(players,'self',undefined,new Set(['friend'])).map(p=>p.role),['ally','visitor','visitor']);
});

test('team objectives follow assignment, shared tasks and the final validation terminal', () => {
  const tasks=['primary','join','index','validate'].map((id,i)=>({id,assignedTo:i%2?'a':'b',title:id,complete:false}));
  assert.equal(teamTarget(tasks,'a'),'join');
  tasks[1].complete=true;
  assert.equal(teamTarget(tasks,'a'),'primary');
  tasks[0].complete=true;
  assert.equal(teamTarget(tasks,'a'),'index');
  tasks[2].complete=true;
  assert.equal(teamTarget(tasks,'a'),'primary');
  tasks[3].complete=true;
  assert.equal(teamTarget(tasks,'a'),undefined);
});

test('storm takes priority over reachable unclaimed Arena objectives', () => {
  const map=region({...base,zone:'arena',arenaIds:['join']});
  const arena={phase:'active',claims:{},storm:{x:0,z:-5,radius:30,nextRadius:15}};
  const snapshot={arena} as RoomSnapshot;
  assert.deepEqual(sharedTarget(snapshot,'a',map.places,SPAWN),[0,0,-5]);
  assert.deepEqual(sharedTarget(snapshot,'a',map.places,[0,0,0]),map.places[0].position);
  arena.claims={join:'A'};
  assert.equal(sharedTarget(snapshot,'a',map.places,[0,0,0]),null);
});

test('HUD sampling is tiered and capped below the frame loop', () => {
  assert.ok(sampleMs.low>sampleMs.medium && sampleMs.medium>sampleMs.high && sampleMs.high>sampleMs.ultra);
  assert.ok(sampleMs.low>=125 && sampleMs.ultra>=60);
});
