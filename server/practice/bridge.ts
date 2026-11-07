import {randomBytes, randomUUID} from 'node:crypto';
import {digest, type Identity} from '../auth';
import {DomainError, requireCondition, uuid, type Database, type SQL} from '../db';
import {
  EXTENSION_ORIGIN, PAIR_CHALLENGE, isPracticeTopic, problemFromUrl,
  type PracticeRecord, type PracticeSummary, type PracticeTopic,
} from '../../src/game/practice/protocol';

const opaque = /^[A-Za-z0-9_-]{43}$/;
const masteryTopics: Record<string, PracticeTopic> = {
  'binary-search': 'binary', 'graph-bfs': 'graphs', 'sql-select': 'sql', 'sql-join': 'sql',
};
const newToken = () => randomBytes(32).toString('base64url');
function asRecord(row: Record<string, unknown>): PracticeRecord {
  return {
    id: String(row.id), platform: row.platform as PracticeRecord['platform'], key: String(row.problem_key),
    url: String(row.url), topic: row.topic as PracticeRecord['topic'],
    difficulty: row.difficulty as PracticeRecord['difficulty'], outcome: row.outcome as PracticeRecord['outcome'],
    source: row.source as PracticeRecord['source'], verification: 'user-reported',
    recordedAt: new Date(String(row.recorded_at)).toISOString(),
  };
}

export class PracticeBridge {
  constructor(private db: Database, private origins: readonly string[]) {}

  async issue(identity: Identity, challenge: unknown, origin: unknown) {
    requireCondition(typeof challenge === 'string' && PAIR_CHALLENGE.test(challenge), 'Invalid pairing challenge.');
    requireCondition(typeof origin === 'string' && EXTENSION_ORIGIN.test(origin) && this.origins.includes(origin),
      'This extension is not configured for this backend.', 403);
    const code = newToken();
    await this.db.transaction(async tx => {
      await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [identity.userId]);
      await tx.query('DELETE FROM bridge_pairings WHERE expires_at<=now() OR user_id=$1', [identity.userId]);
      await tx.query(
        "INSERT INTO bridge_pairings(code_hash,user_id,web_session_id,challenge,extension_origin,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '5 minutes')",
        [digest(code), identity.userId, identity.sessionId, challenge, origin],
      );
    });
    return {code, expiresInSeconds: 300};
  }

  async exchange(code: unknown, verifier: unknown, origin: string) {
    requireCondition(typeof code === 'string' && opaque.test(code) && typeof verifier === 'string' && opaque.test(verifier),
      'Enter a valid pairing code and restart pairing if needed.', 400);
    return this.db.transaction(async tx => {
      const match = (await tx.query(
        'SELECT user_id FROM bridge_pairings WHERE code_hash=$1 AND challenge=$2 AND extension_origin=$3 AND expires_at>now()',
        [digest(code), digest(verifier), origin],
      )).rows[0];
      requireCondition(match, 'Pairing expired or did not match this browser. Start pairing again.', 401);
      await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [match.user_id]);
      const used = (await tx.query(
        'DELETE FROM bridge_pairings WHERE code_hash=$1 AND challenge=$2 AND extension_origin=$3 AND expires_at>now() AND EXISTS (SELECT 1 FROM sessions WHERE id=web_session_id AND access_expires>now() AND refresh_expires>now()) RETURNING user_id',
        [digest(code), digest(verifier), origin],
      )).rows[0];
      requireCondition(used, 'Pairing expired or was already used.', 401);
      await tx.query('DELETE FROM bridge_sessions WHERE expires_at<=now() OR (user_id=$1 AND extension_origin=$2)', [used.user_id, origin]);
      const token = newToken();
      await tx.query(
        "INSERT INTO bridge_sessions(token_hash,user_id,extension_origin,expires_at) VALUES($1,$2,$3,now()+interval '12 hours')",
        [digest(token), used.user_id, origin],
      );
      const user = (await tx.query('SELECT username FROM users WHERE id=$1', [used.user_id])).rows[0];
      return {token, username: String(user.username), expiresInSeconds: 43200};
    });
  }

  async extensionIdentity(authorization: string | undefined, origin: string) {
    const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    requireCondition(token, 'Pair your CodeVerse account.', 401);
    const hash = digest(token);
    const row = (await this.db.query(
      'SELECT user_id FROM bridge_sessions WHERE token_hash=$1 AND extension_origin=$2 AND expires_at>now()', [hash, origin],
    )).rows[0];
    requireCondition(row, 'Extension session expired or was revoked. Pair again.', 401);
    return {userId: String(row.user_id), hash};
  }

  async disconnect(userId: string, hash?: string) {
    await this.db.transaction(async tx => {
      await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [userId]);
      if (hash) await tx.query('DELETE FROM bridge_sessions WHERE user_id=$1 AND token_hash=$2', [userId, hash]);
      else {
        await tx.query('DELETE FROM bridge_pairings WHERE user_id=$1', [userId]);
        await tx.query('DELETE FROM bridge_sessions WHERE user_id=$1', [userId]);
      }
    });
    return {ok: true};
  }

  async record(userId: string, data: Record<string, unknown>, source: PracticeRecord['source'], session?: {hash: string; origin: string}) {
    const problem = problemFromUrl(data.url);
    requireCondition(problem && data.consent === true, 'Choose a supported practice problem and explicitly confirm consent.');
    requireCondition(data.outcome === 'practiced' || data.outcome === 'review', 'Choose a practice outcome.');
    requireCondition(data.topic == null || isPracticeTopic(data.topic), 'Choose a supported topic.');
    requireCondition(data.difficulty == null || ['easy','medium','hard'].includes(String(data.difficulty)), 'Choose a supported difficulty.');
    requireCondition(data.verification === undefined && data.xp === undefined, 'External records are user-reported and award no XP.');
    return this.db.transaction(async tx => {
      await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [userId]);
      if (session) {
        const active = await tx.query('SELECT 1 FROM bridge_sessions WHERE token_hash=$1 AND user_id=$2 AND extension_origin=$3 AND expires_at>now()', [session.hash,userId,session.origin]);
        requireCondition(active.rows.length, 'Extension session expired or was revoked. Pair again.', 401);
      }
      const prior = (await tx.query(
        'SELECT * FROM external_practice WHERE user_id=$1 AND platform=$2 AND problem_key=$3',
        [userId, problem.platform, problem.key],
      )).rows[0];
      if (prior) return {record: asRecord(prior), duplicate: true};
      const {rows} = await tx.query('SELECT COUNT(*) AS count FROM external_practice WHERE user_id=$1', [userId]);
      requireCondition(Number(rows[0].count) < 500, 'Practice history is full. Delete a record before adding another.', 409);
      const added = (await tx.query(
        'INSERT INTO external_practice(id,user_id,platform,problem_key,url,topic,difficulty,outcome,source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
        [randomUUID(),userId,problem.platform,problem.key,problem.url,data.topic??null,data.difficulty??null,data.outcome,source],
      )).rows[0];
      return {record: asRecord(added), duplicate: false};
    });
  }

  async edit(userId: string, id: unknown, topic: unknown) {
    requireCondition(uuid(id) && (topic === null || isPracticeTopic(topic)), 'Choose a valid record and topic.');
    const row = (await this.db.query('UPDATE external_practice SET topic=$1 WHERE id=$2 AND user_id=$3 RETURNING *', [topic,id,userId])).rows[0];
    requireCondition(row, 'Practice record not found.', 404);
    return asRecord(row);
  }

  async remove(userId: string, id: unknown) {
    requireCondition(uuid(id), 'Choose a valid practice record.');
    await this.db.query('DELETE FROM external_practice WHERE id=$1 AND user_id=$2', [id,userId]);
    return {ok: true};
  }

  async summary(userId: string): Promise<PracticeSummary> {
    return this.db.transaction(async tx => this.readSummary(tx,userId));
  }

  private async readSummary(tx: SQL, userId: string): Promise<PracticeSummary> {
    const user = (await tx.query('SELECT username FROM users WHERE id=$1', [userId])).rows[0];
    if (!user) throw new DomainError(404, 'Account unavailable.');
    const records = (await tx.query('SELECT * FROM external_practice WHERE user_id=$1 ORDER BY recorded_at DESC,id LIMIT 500', [userId])).rows.map(asRecord);
    const extensionCount = Number((await tx.query('SELECT count(*) AS count FROM bridge_sessions WHERE user_id=$1 AND expires_at>now()', [userId])).rows[0].count);
    const mastery = (await tx.query('SELECT concept,successes,due FROM lab_mastery WHERE user_id=$1', [userId])).rows
      .filter(row => Object.hasOwn(masteryTopics, String(row.concept)))
      .map(row => ({topic: masteryTopics[String(row.concept)], successes:Number(row.successes), due:row.due ? new Date(String(row.due)).toISOString() : null}));
    const recommendations = new Map<PracticeTopic, string>();
    for (const row of mastery) {
      if (row.due && Date.parse(row.due) <= Date.now()) recommendations.set(row.topic, 'Your validated CodeVerse lab is due for review.');
    }
    const reviewCounts = new Map<PracticeTopic, number>();
    for (const row of records) {
      if (row.topic && row.outcome === 'review') reviewCounts.set(row.topic, (reviewCounts.get(row.topic) ?? 0) + 1);
    }
    for (const [topic,count] of reviewCounts) {
      if (count >= 2 && !recommendations.has(topic)) recommendations.set(topic, 'You marked multiple distinct problems in this topic for review.');
    }
    return {username: String(user.username), records, extensionCount, mastery,
      recommendations: [...recommendations].slice(0,6).map(([topic,reason]) => ({topic,reason}))};
  }
}
