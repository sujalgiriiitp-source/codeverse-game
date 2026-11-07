export const BRIDGE = '/api/bridge/v1';
export const PLATFORMS = {leetcode: 'LeetCode', codechef: 'CodeChef'} as const;
export type Platform = keyof typeof PLATFORMS;
export const TOPICS = {
  arrays: {label: 'Arrays', world: 'dsa', mission: 'array-rescue', name: 'Array Valley Rescue'},
  linked: {label: 'Linked lists', world: 'dsa', mission: 'linked', name: 'Linked List Bridge'},
  stacks: {label: 'Stacks', world: 'dsa', mission: 'stack', name: 'Stack Tower'},
  queues: {label: 'Queues', world: 'dsa', mission: 'queue', name: 'Queue Station'},
  binary: {label: 'Binary search', world: 'dsa', mission: 'binary-expedition', name: 'Binary Search Expedition'},
  sorting: {label: 'Sorting', world: 'dsa', mission: 'sorting-defense', name: 'Sorting Arena Defense'},
  trees: {label: 'Trees', world: 'dsa', mission: 'tree', name: 'Tree Temple'},
  graphs: {label: 'Graphs and BFS', world: 'dsa', mission: 'graph-escape', name: 'Graph Maze Escape'},
  sql: {label: 'SQL', world: 'dbms', mission: 'join-infiltration', name: 'JOIN Tower Infiltration'},
} as const;
export type PracticeTopic = keyof typeof TOPICS;
export type Difficulty = 'easy'|'medium'|'hard';
export interface Problem {platform: Platform; key: string; url: string}
export interface PracticeInput {
  url: string;
  topic?: PracticeTopic | null;
  difficulty?: Difficulty | null;
  outcome: 'practiced'|'review';
  consent: true;
}
export interface PracticeRecord extends Problem {
  id: string;
  topic: PracticeTopic | null;
  difficulty: Difficulty | null;
  outcome: PracticeInput['outcome'];
  verification: 'user-reported';
  source: 'extension'|'web';
  recordedAt: string;
}
export interface PracticeSummary {
  username: string;
  records: PracticeRecord[];
  extensionCount: number;
  mastery: {topic: PracticeTopic; successes: number; due: string | null}[];
  recommendations: {topic: PracticeTopic; reason: string}[];
}
export const isPracticeTopic = (value: unknown): value is PracticeTopic =>
  typeof value === 'string' && Object.hasOwn(TOPICS, value);
export const PAIR_CHALLENGE = /^[a-f0-9]{64}$/;
export const EXTENSION_ORIGIN = /^chrome-extension:\/\/[a-p]{32}$/;

// Only exact ordinary practice routes are accepted. Never retain query strings,
// fragments, editor state, account information or submission pages.
export function problemFromUrl(value: unknown): Problem | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  let url: URL;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  if ([...url.searchParams.keys()].some(key => /contest|competition|assessment/i.test(key))) return null;
  if (url.hostname === 'leetcode.com' || url.hostname === 'www.leetcode.com') {
    const slug = /^\/problems\/([a-z0-9][a-z0-9-]{0,119})(?:\/description)?\/?$/.exec(url.pathname)?.[1];
    return slug ? {platform: 'leetcode', key: slug, url: 'https://leetcode.com/problems/' + slug + '/'} : null;
  }
  if (url.hostname === 'www.codechef.com' || url.hostname === 'codechef.com') {
    const code = /^\/problems\/([a-zA-Z0-9_]{1,50})\/?$/.exec(url.pathname)?.[1]?.toUpperCase();
    return code ? {platform: 'codechef', key: code, url: 'https://www.codechef.com/problems/' + code} : null;
  }
  return null;
}
const leetTopics: Record<string, PracticeTopic> = {
  'two-sum': 'arrays',
  'reverse-linked-list': 'linked',
  'valid-parentheses': 'stacks',
  'implement-queue-using-stacks': 'queues',
  'binary-search': 'binary',
  'search-insert-position': 'binary',
  'sort-an-array': 'sorting',
  'maximum-depth-of-binary-tree': 'trees',
  'shortest-path-in-binary-matrix': 'graphs',
  'combine-two-tables': 'sql',
};
export function suggestedTopic(problem: Problem): PracticeTopic | null {
  return problem.platform === 'leetcode' && Object.hasOwn(leetTopics, problem.key) ? leetTopics[problem.key] : null;
}
export function problemLabel(problem: Problem): string {
  return problem.platform === 'leetcode'
    ? problem.key.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
    : problem.key;
}
export function practiceLink(appOrigin: string, topic?: PracticeTopic): string {
  const url = new URL('/', appOrigin);
  url.searchParams.set('practice', topic ?? 'history');
  return url.href;
}

export type PracticeRoute =
  | {kind: 'pair'; challenge: string; extensionOrigin: string}
  | {kind: 'practice'; topic: PracticeTopic | null};

export function practiceRoute(search: string): PracticeRoute | null {
  const params = new URLSearchParams(search);
  if (params.get('bridge') === 'pair') {
    const challenge = params.get('challenge') ?? '';
    const extensionOrigin = params.get('extension') ?? '';
    return PAIR_CHALLENGE.test(challenge) && EXTENSION_ORIGIN.test(extensionOrigin)
      ? {kind:'pair',challenge,extensionOrigin} : null;
  }
  if (!params.has('practice')) return null;
  const topic = params.get('practice');
  return {kind:'practice',topic:isPracticeTopic(topic)?topic:null};
}
