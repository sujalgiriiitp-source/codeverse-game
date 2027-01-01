import {randomUUID} from 'node:crypto';
import {requireCondition} from '../db';
import type {RoomSimulation,RuntimePlayer} from '../simulation';
import {scheduleReview} from '../../src/game/learning/review';
import {RESCUE_SECONDS,type RescueRole,type RescueView} from '../../src/game/learning/rescue';
import {rescuePairs,type Pair} from './rescue-catalog';

const HOUR=3_600_000;
type History={user_id:string;concept:string;created_at:string|Date};
type Session={
  id:string;teacher:RuntimePlayer;learner:RuntimePlayer;start:number;expires:number;
  deaths:number;pair?:Pair;bonus:number;phase:'opening'|RescueRole|'ready'|'saving';
  taught?:boolean;applied?:boolean;
};

export function allowance(history:History[],ids:string[],now:number) {
  const recent=history.filter(h=>now-new Date(h.created_at).getTime()<HOUR);
  if(recent.some(h=>now-new Date(h.created_at).getTime()<120_000))return 0;
  return [20,10,5][Math.max(...ids.map(id=>recent.filter(h=>h.user_id===id).length))]??0;
}

export function choosePair(history:History[],preferences:string[],world:string) {
  const blocked=new Set(history.map(h=>h.concept));
  const available=[...rescuePairs.values()].filter(p=>!blocked.has(p.entry.node.id));
  for(const id of preferences) {
    const pair=rescuePairs.get(id);
    if(pair&&!blocked.has(id))return pair;
  }
  return available.find(p=>p.entry.pack.world===world)??available[0];
}

export class TeachBack {
  private sessions=new Set<Session>();
  private preferences=new Map<string,string[]>();
  send?:(user:string,payload:RescueView|null)=>void;
  now=Date.now;
  constructor(private room:RoomSimulation){}

  prefer(id:string,ids:unknown) {
    requireCondition(Array.isArray(ids)&&ids.length<=10&&ids.every(x=>typeof x==='string'&&rescuePairs.has(x)),
      'Use up to ten registered rescue topics.');
    this.preferences.set(id,[...new Set<string>(ids)]);
  }

  private active(s:Session) {
    const {teacher:a,learner:b}=s,p=b.combat.player;
    if(!this.sessions.has(s)||this.room.time>=s.expires||a.disconnectedAt!==null||b.disconnectedAt!==null||
      a.combat.player.status!=='alive'||p.deaths!==s.deaths||
      this.room.players.get(a.profile.id)!==a||this.room.players.get(b.profile.id)!==b)return false;
    return p.status==='knocked'?p.reviving&&this.room.revives.get(b.profile.id)===a.profile.id:
      p.status==='alive'&&p.revivedAt>=s.start;
  }

  private close(s:Session) {
    if(!this.sessions.delete(s))return;
    for(const member of [s.teacher,s.learner])this.send?.(member.profile.id,null);
  }
  cancel(id:string) {
    for(const s of this.sessions)if(s.teacher.profile.id===id||s.learner.profile.id===id)this.close(s);
  }
  leave(id:string) {this.cancel(id);this.preferences.delete(id);}

  // This side channel never owns the revive timer. Database delays or errors
  // cannot stall a room tick, change the ordinary 60 HP or hold a player down.
  async begin(teacher:RuntimePlayer,learner:RuntimePlayer) {
    if(!this.send||!['coop','combat','adventure'].includes(this.room.info.mode))return;
    for(const s of this.sessions)if([s.teacher,s.learner].some(p=>p===teacher||p===learner))return;
    const start=this.room.time,now=this.now(),ids=[teacher.profile.id,learner.profile.id];
    const s:Session={id:randomUUID(),teacher,learner,start,expires:start+RESCUE_SECONDS,
      deaths:learner.combat.player.deaths,bonus:0,phase:'opening'};
    this.sessions.add(s);
    try {
      await this.room.db.transaction(async tx=>{
        // Lock both accounts in one order so switching rooms or reversing roles
        // cannot double-reserve the same concept or simultaneous health bonus.
        await tx.query('SELECT id FROM users WHERE id IN ($1,$2) ORDER BY id FOR UPDATE',ids);
        const history=(await tx.query<History>(
          "SELECT user_id,concept,created_at FROM lab_events WHERE user_id IN ($1,$2) AND kind='rescue-offer' AND created_at>$3",
          [...ids,new Date(now-24*HOUR).toISOString()])).rows;
        s.bonus=allowance(history,ids,now);
        if(!s.bonus||!this.active(s))return;
        const due=(await tx.query('SELECT concept FROM lab_mastery WHERE user_id=$1 AND due<=$2 ORDER BY due,concept',
          [ids[1],new Date(now).toISOString()])).rows.map(r=>String(r.concept));
        s.pair=choosePair(history,[...due,...this.preferences.get(ids[1])??[]],this.room.info.world);
        if(!s.pair||!this.active(s))return;
        for(const id of ids)await tx.query(
          "INSERT INTO lab_events(id,user_id,concept,fingerprint,kind,assisted,created_at) VALUES($1,$2,$3,$4,'rescue-offer',true,$5)",
          [randomUUID(),id,s.pair.entry.node.id,s.id,new Date(now).toISOString()]);
      });
      if(!s.pair||!this.active(s)){this.close(s);return;}
      s.phase='teach';
      this.publish(s,'teach');
    }catch{this.failure(s);}
  }

  private publish(s:Session,phase:RescueRole|'done',feedback?:string,bonus=s.bonus) {
    const pair=s.pair!;
    for(const role of ['teach','apply'] as const) {
      const owner=role==='teach'?s.teacher:s.learner,partner=role==='teach'?s.learner:s.teacher;
      const q=role===phase?pair[role]:undefined;
      this.send?.(owner.profile.id,{id:s.id,role,phase,expires:s.expires,concept:pair.entry.node.id,
        title:pair.entry.node.title,landmark:pair.entry.landmark.name,partner:partner.profile.username,
        prompt:q?.prompt,choices:q?.choices,rule:phase==='apply'?pair.teach.choices[pair.teach.answer]:undefined,
        feedback,bonus,reviewed:phase==='done'&&role==='apply'&&s.applied!==undefined});
    }
  }
  private failure(s:Session) {
    if(!this.sessions.delete(s))return;
    if(s.pair){s.applied=undefined;this.publish(s,'done','Learning service unavailable. Standard recovery applies.',0);}
  }
  answer(id:string,data:Record<string,unknown>) {
    const s=[...this.sessions].find(x=>x.id===data.id);
    requireCondition(s&&s.pair&&this.active(s),'This rescue has ended.',409);
    const stage=s.phase;
    requireCondition((stage==='teach'||stage==='apply')&&stage===data.stage&&
      (stage==='teach'?s.teacher:s.learner).profile.id===id,'Wait for your own rescue step.',403);
    const q=s.pair[stage],choice=data.choice;
    requireCondition(typeof choice==='number'&&Number.isInteger(choice)&&choice>=0&&choice<q.choices.length,
      'Select one listed explanation or answer.');
    if(stage==='teach'){
      s.taught=choice===q.answer;
      if(s.taught){s.phase='apply';this.publish(s,'apply');return;}
    }else s.applied=choice===q.answer;
    s.phase='ready';
    this.tick();
  }
  tick() {
    if(!this.sessions.size)return;
    for(const s of this.sessions) {
      if(!this.active(s)){this.close(s);continue;}
      if(s.phase==='ready'&&s.learner.combat.player.status==='alive') {
        s.phase='saving';
        void this.finish(s).catch(()=>this.failure(s));
      }
    }
  }

  private async finish(s:Session) {
    const pair=s.pair!,concept=pair.entry.node.id,now=this.now(),at=new Date(now).toISOString();
    const due=new Date(scheduleReview(now,0,pair.entry.intervals).due).toISOString();
    await this.room.db.transaction(async tx=>{
      for(const role of ['teach','apply'] as const){
        const correct=role==='teach'?s.taught:s.applied;
        if(correct===undefined)continue;
        const id=(role==='teach'?s.teacher:s.learner).profile.id;
        await tx.query('INSERT INTO lab_events(id,user_id,concept,fingerprint,kind,correct,assisted,created_at) VALUES($1,$2,$3,$4,$5,$6,true,$7)',
          [randomUUID(),id,concept,s.id,'rescue-'+role,correct,at]);
        // Guided curriculum evidence never advances independent variants, XP or rank.
        await tx.query(`INSERT INTO lab_mastery(user_id,concept,encounters,successes,mistakes,first_encounter,last_review,due,interval_days)
          VALUES($1,$2,1,$3,$4,$5,$5,$6,1) ON CONFLICT(user_id,concept) DO UPDATE SET
          encounters=lab_mastery.encounters+1,successes=lab_mastery.successes+excluded.successes,
          mistakes=lab_mastery.mistakes+excluded.mistakes,last_review=excluded.last_review,due=excluded.due,interval_days=1`,
          [id,concept,correct?1:0,correct?0:1,at,due]);
      }
      requireCondition(this.active(s),'Rescue cancelled.',409);
    });
    if(!this.active(s)){this.close(s);return;}
    const p=s.learner.combat.player,bonus=s.applied?Math.min(s.bonus,100-p.health):0;
    p.health+=bonus;
    const q=s.taught?pair.apply:pair.teach;
    this.sessions.delete(s);
    this.publish(s,'done',(s.applied?'Correct. ':'Review the rule. ')+q.choices[q.answer]+' — '+q.explanation,bonus);
  }
}
