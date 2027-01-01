import {championshipColliders} from '../game/championships/map';
import {adventureColliders,adventureSurface,type AdventureGeometry} from '../game/adventure/geometry';
import {traversalPosition} from '../game/traversal';
import {stepBody,type Body,type MoveInput} from '../game/physics';
import {walkableHeight} from '../game/universe/surfaces';
import {worldColliders,type WorldId} from '../game/universe/worlds';
import type {InputCommand,NetworkPlayer,RoomSnapshot} from './protocol';
import {arenaWalls} from '../game/arena/map';
import {NEXUS_WALLS,nexusRoom} from '../game/nexus';
import {angleDelta, WALK_SPEED, type MovementMode} from '../game/locomotion';

interface PredictionContext {
  world: WorldId;
  time?: number;
  liftUnlocked?: boolean;
  arena?: boolean;
  adventure?: AdventureGeometry;
  championship?: {routeOpen:boolean};
  nexus?: boolean;
  mode?: MovementMode;
  speedUntil?: number;
}

/** Both live prediction and replay advance from the same authoritative tick. */
export function createPrediction(context: PredictionContext) {
  const {world, time=0, liftUnlocked=false, arena, adventure, championship, nexus,
    mode='free', speedUntil=0} = context;
  const walls = nexus ? NEXUS_WALLS : arena ? arenaWalls()
    : championship ? championshipColliders(championship.routeOpen)
    : adventure ? adventureColliders(world,adventure)
    : worldColliders(world,['primary','array','linked'],true);
  return {
    mode,
    step(body: Body, command: MoveInput, tick: number) {
      const at = time + tick / 60;
      const input = {...command, boost:speedUntil > at};
      return stepBody(body,input,1/60,walls,(x,z)=>arena||nexus ? 0
        : adventure ? adventureSurface(world,x,z,body.position[1],adventure)
        : walkableHeight(world,x,z,at,body.position[1],liftUnlocked),mode);
    },
  };
}

// A snapshot is immutable. Reuse its colliders across render frames and replay.
const predictions = new WeakMap<RoomSnapshot,ReturnType<typeof createPrediction>>();
export function predictionFor(snapshot: RoomSnapshot) {
  const cached = predictions.get(snapshot);
  if (cached) return cached;
  const {self,arena,room,time,adventure,championship} = snapshot;
  const enabled = self.combat.status==='alive' && (!arena || arena.phase==='active' || arena.phase==='final');
  const prediction = createPrediction({
    world:room.world, time, liftUnlocked:self.liftUnlocked, arena:!!arena, nexus:nexusRoom(room),
    adventure:room.mode==='adventure' ? {mission:adventure?.mission,routeOpen:adventure?.routeOpen??false} : undefined,
    championship:championship?.mode==='coding' ? {routeOpen:championship.routeOpen} : undefined,
    mode:!enabled ? 'disabled' : self.combat.owned.length ? 'armed' : 'free',
    speedUntil:self.combat.speedUntil,
  });
  predictions.set(snapshot, prediction);
  return prediction;
}

export function reconcile(server: Body, pending: InputCommand[], prediction: ReturnType<typeof createPrediction>) {
  let body = structuredClone(server);
  for (let i=0; i<pending.length; i++) body = prediction.step(body,pending[i].input,i+1);
  return body;
}

export function interpolatePlayer(a:NetworkPlayer,b:NetworkPlayer,t:number):NetworkPlayer {
  const f=Math.max(0,Math.min(1,t)),delta=b.body.position.map((v,i)=>v-a.body.position[i]);
  if(Math.hypot(...delta)>8)return b;
  const body:Body={...b.body,
    position:a.body.position.map((v,i)=>v+delta[i]*f) as Body['position'],
    heading:a.body.heading+angleDelta(a.body.heading,b.body.heading)*f};
  if(b.body.pitch!==undefined) body.pitch=(a.body.pitch??b.body.pitch)*(1-f)+b.body.pitch*f;
  const from=a.body.traversal,to=b.body.traversal;
  if (from || to) {
    const action=to??from!;
    // Cancelled climbs have no safe chord back through the obstacle.
    if (from && !to && Math.hypot(...from.end.map((v,i)=>v-b.body.position[i]))>.45) return b;
    if (from && to && (from.obstacle!==to.obstacle || to.progress<from.progress)) return b;
    if (f===0) return a;
    if (f===1) return b;
    const progress=(from?.progress??0)*(1-f)+(to?.progress??1)*f;
    body.traversal={...action,progress};
    body.position=traversalPosition(body.traversal);
    body.heading=to?b.body.heading:a.body.heading;
    body.grounded=body.moving=body.running=body.crouched=body.aiming=false;
    body.velocityX=body.velocityZ=body.velocityY=0;
    return {...b,body};
  }
  if(a.body.velocityX!==undefined || b.body.velocityX!==undefined){
    body.velocityX=(a.body.velocityX??0)*(1-f)+(b.body.velocityX??0)*f;
    body.velocityZ=(a.body.velocityZ??0)*(1-f)+(b.body.velocityZ??0)*f;
    const speed=Math.hypot(body.velocityX,body.velocityZ);
    body.moving=speed>.001;
    body.running=(a.body.running||b.body.running)&&speed>WALK_SPEED+.01&&!body.crouched;
  }
  return {...b,body};
}
