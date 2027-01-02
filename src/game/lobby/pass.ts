import {SITES} from '../universe/worlds';

export const banners = [
  {badge:'First Light', at:1, tone:'sun'},
  {badge:'Circuit Scout', at:3, tone:'circuit'},
  {badge:'Data Diver', at:6, tone:'tide'},
  {badge:'Logic Pilot', at:10, tone:'violet'},
  {badge:'Systems Architect', at:15, tone:'ember'},
] as const;
export interface Progress { count: number; claimed: string[] }

export function track({count,claimed}: Progress) {
  const tiers = banners.map(b => ({...b, earned:count >= b.at, claimed:claimed.includes(b.badge)}));
  const next = tiers.find(t => !t.earned);
  return {tiers, next, tier:tiers.filter(t => t.earned).length,
    worn:[...tiers].reverse().find(t => t.claimed), remaining:next ? next.at-count : 0};
}

const lessons = new Set(['dbms:primary','dbms:index','dbms:join','dbms:normalization',...SITES.map(s => 'topic:'+s.id)]);
export function localCount(ledger: readonly string[], cards: number) {
  return new Set(ledger.filter(id => lessons.has(id))).size + cards;
}

// Each permanent cosmetic owns a separate key. Simultaneous writes are idempotent
// and a second tab claiming a different banner cannot overwrite the first.
const key = (badge: string) => 'codeverse-pass-v1:'+badge;
export function devicePass(store: Pick<Storage,'getItem'>, count: number): Progress {
  return {count,claimed:banners.filter(b => store.getItem(key(b.badge))==='1').map(b => b.badge)};
}
export function claimLocal(store: Pick<Storage,'getItem'|'setItem'>, count: number, badge: string) {
  const tier = track(devicePass(store,count)).tiers.find(t => t.badge===badge);
  if (!tier?.earned) throw Error('Complete more lessons to earn this banner.');
  if (tier.claimed) throw Error('Already claimed on this device.');
  store.setItem(key(badge),'1');
  return devicePass(store,count);
}
