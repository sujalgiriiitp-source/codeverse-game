import {randomUUID} from 'node:crypto';
import {inviteKey, launchBlock, resolveDrop, type Destination, type Plan} from '../src/game/lobby/drop';
import {banners, type Progress} from '../src/game/lobby/pass';
import type {PartyInfo, RoomInfo} from '../src/network/protocol';
import {requireCondition, type Database, type SQL} from './db';
import {blocked, inviteCode} from './social';

async function lockedParty(tx: SQL, id: string) {
  const row = (await tx.query(
    'SELECT p.* FROM parties p JOIN party_members m ON m.party_id=p.id WHERE m.user_id=$1 FOR UPDATE OF p',[id])).rows[0];
  requireCondition(row,'Join a squad first.',409);
  return row;
}

export class Classroom {
  constructor(private db: Database, private now: () => number) {}

  issue(me: string) {
    return this.db.transaction(async tx => {
      const party = await lockedParty(tx,me);
      requireCondition(party.leader===me,'Only the host can issue a code.',403);
      requireCondition(party.privacy==='private' && Number(party.capacity)>1,'Use a private squad with at least two seats.',409);
      const code = inviteCode(), expires = this.now()+600_000;
      await tx.query('UPDATE parties SET classroom_code=$1,code_expires=$2 WHERE id=$3',[code,expires,party.id]);
      return {code,expires};
    });
  }

  enter(me: string, raw: unknown) {
    const code = typeof raw==='string' && inviteKey(raw);
    requireCondition(code,'Enter the eight-character squad code.');
    return this.db.transaction(async tx => {
      const p = (await tx.query('SELECT * FROM parties WHERE classroom_code=$1 FOR UPDATE',[code])).rows[0];
      requireCondition(p && p.privacy==='private' && Number(p.code_expires)>this.now(),'Invalid or expired squad code.',404);
      await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[me]);
      requireCondition(!(await tx.query('SELECT 1 FROM party_members WHERE user_id=$1',[me])).rows.length,'Leave your current squad first.',409);
      const members = (await tx.query('SELECT user_id FROM party_members WHERE party_id=$1',[p.id])).rows;
      requireCondition(members.length<Number(p.capacity),'Squad is full.',409);
      for (const m of members) requireCondition(!await blocked(tx,me,String(m.user_id)),'Squad privacy prevents this join.',403);
      await tx.query('INSERT INTO party_members(party_id,user_id) VALUES($1,$2)',[p.id,me]);
    });
  }

  plan(me: string, value: Record<string,unknown>) {
    const {world,mode,landmark} = value as Partial<Destination>;
    const plan = value.clear===true ? null : {world,mode,landmark,revision:randomUUID()};
    requireCondition(!plan || (typeof world==='string' && typeof landmark==='string' && resolveDrop(plan as Plan)),
      'Choose a valid drop landmark and mode.');
    return this.db.transaction(async tx => {
      const p = await lockedParty(tx,me);
      requireCondition(p.leader===me,'Only the host can set the squad goal.',403);
      requireCondition(Number(p.capacity)>1,'Choose a squad with at least two seats.',409);
      await tx.query("UPDATE parties SET drop_plan=$1,world=$2,topic='general' WHERE id=$3",
        [plan && JSON.stringify(plan),plan?.world ?? p.world,p.id]);
      await tx.query('UPDATE party_members SET ready=false WHERE party_id=$1',[p.id]);
      return plan;
    });
  }

  ready(me: string, ready: boolean, revision: unknown) {
    return this.db.transaction(async tx => {
      const p = await lockedParty(tx,me);
      if (ready) requireCondition((p.drop_plan as Plan|null)?.revision===revision,'The squad goal changed. Check it before readying up.',409);
      await tx.query('UPDATE party_members SET ready=$1 WHERE party_id=$2 AND user_id=$3',[ready,p.id,me]);
    });
  }

  // Stage the runtime first. Publish it to sockets only after every membership commits.
  reserve(me: string, party: PartyInfo, room: RoomInfo, connected: (id:string)=>boolean) {
    return this.db.transaction(async tx => {
      const p = await lockedParty(tx,me);
      requireCondition(p.id===party.id && p.leader===me && party.plan && (p.drop_plan as Plan|null)?.revision===party.plan.revision,
        'The squad goal changed. Try again.',409);
      const rows = (await tx.query('SELECT user_id,ready FROM party_members WHERE party_id=$1 FOR UPDATE',[p.id])).rows;
      requireCondition(rows.length===party.members.length && party.members.every(m=>rows.some(r=>r.user_id===m.id && r.ready)),
        'The squad changed. Check readiness again.',409);
      const ids = party.members.map(m=>m.id);
      for (const [i,id] of ids.entries()) {
        for (const other of ids.slice(0,i)) requireCondition(!await blocked(tx,id,other),'Squad privacy prevents this drop.',403);
        const joined = await tx.query('INSERT INTO room_members(room_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING user_id',[room.id,id]);
        requireCondition(joined.rows.length,'Everyone must leave their current room first.',409);
      }
      await tx.query('UPDATE party_members SET ready=false WHERE party_id=$1',[party.id]);
      requireCondition(ids.every(connected),'A teammate disconnected or joined another room.',409);
    });
  }

  pass(me: string, claim?: unknown): Promise<Progress> {
    return this.db.transaction(async tx => {
      // Unique (user,topic) rows include completed labs. Never count the same lab
      // twice via lab_mastery or derive study credit from kill/loot XP.
      const count = Number((await tx.query('SELECT count(*) AS n FROM learning_progress WHERE user_id=$1 AND completed',[me])).rows[0].n);
      if (claim!==undefined) {
        const reward = banners.find(b=>b.badge===claim);
        requireCondition(reward,'Unknown banner.');
        requireCondition(count>=reward.at,'Complete more lessons to earn this banner.',403);
        const saved = await tx.query('INSERT INTO achievements(user_id,badge) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING badge',[me,claim]);
        requireCondition(saved.rows.length,'Banner already claimed.',409);
      }
      const rows = (await tx.query('SELECT badge FROM achievements WHERE user_id=$1',[me])).rows;
      return {count, claimed:banners.filter(b=>rows.some(row=>row.badge===b.badge)).map(b=>b.badge)};
    });
  }
}

export function checkLaunch(party: PartyInfo|null, me: string, revision: unknown) {
  requireCondition(party,'Join a squad first.',409);
  const reason = launchBlock(party,me);
  requireCondition(!reason,reason,403);
  requireCondition(party.plan && party.plan.revision===revision,'The squad goal changed. Check the drop map.',409);
  const landing = resolveDrop(party.plan);
  requireCondition(landing,'This destination is no longer available.',409);
  return {...landing,plan:party.plan,party};
}
