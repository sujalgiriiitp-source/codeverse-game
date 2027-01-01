import assert from 'node:assert/strict';
import {test, type TestContext} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GraphicsControl} from '../src/components/GraphicsControl';
import {AdaptiveQuality, renderDpr, type FrameReport, type GraphicsQuality} from '../src/game/adaptiveQuality';
import {createGraphicsSettings} from '../src/game/graphicsSettings';

function run(monitor: AdaptiveQuality, initial: GraphicsQuality, seconds: number, fps: number) {
  const reports: FrameReport[] = [];
  const changes: GraphicsQuality[] = [];
  let quality = initial;
  for (let i = 0; i < seconds * fps; i++) {
    const report = monitor.sample(1 / fps, quality);
    if (!report) continue;
    reports.push(report);
    if (report.nextQuality !== quality) {
      quality = report.nextQuality;
      changes.push(quality);
    }
  }
  return {quality, reports, changes};
}

test('Auto measures recent frames after warm-up and responds to a late slowdown', () => {
  const monitor = new AdaptiveQuality();
  assert.equal(run(monitor, 'high', 4, 60).reports.length, 0);
  const normal = run(monitor, 'high', 60, 60);
  assert.deepEqual(normal.changes, []);
  assert.ok(normal.reports.length >= 59 && normal.reports.length <= 60);
  const slow = run(monitor, 'high', 24, 20);
  assert.deepEqual(slow.changes, ['medium', 'low']);
  const last = slow.reports.at(-1)!;
  assert.equal(last.frames, 60);
  assert.equal(Math.round(last.averageFps), 20);
  assert.equal(last.p95Ms, 50);
});

test('p95 catches recurrent stutters even when average FPS is healthy', () => {
  const monitor = new AdaptiveQuality();
  let report: FrameReport | null = null;
  for (let frame = 0; frame < 1000; frame++) {
    // One in ten frames costs 50 ms, other frames cost 10 ms.
    report = monitor.sample(frame % 10 === 0 ? .05 : .01, 'high');
    if (report?.nextQuality === 'medium') break;
  }
  assert.equal(report?.nextQuality, 'medium');
  assert.ok(report.averageFps > 60);
  assert.equal(report.p95Ms, 50);
});

test('one hitch and ordinary frame variation do not cause quality oscillation', () => {
  const monitor = new AdaptiveQuality();
  run(monitor, 'high', 12, 60);
  monitor.sample(.35, 'high');
  assert.deepEqual(run(monitor, 'high', 10, 60).changes, []);
  for (const fps of [30, 40, 50, 32, 45]) {
    assert.deepEqual(run(monitor, 'medium', 18, fps).changes, []);
  }
});

test('a brief slowdown spanning bucket boundaries never lowers quality', () => {
  for (const offset of [0, .25, .5, .75]) {
    const monitor = new AdaptiveQuality();
    run(monitor, 'high', 12 + offset, 60);
    assert.deepEqual(run(monitor, 'high', 1, 20).changes, []);
    assert.deepEqual(run(monitor, 'high', 8, 60).changes, []);
  }
});

test('very slow active frames keep their measured p95', () => {
  const {reports} = run(new AdaptiveQuality(), 'high', 6, 2);
  assert.equal(reports.at(-1)?.p95Ms, 500);
});

test('a sustained recovery upgrades one tier at a time after the cooldown', () => {
  const monitor = new AdaptiveQuality();
  assert.deepEqual(run(monitor, 'high', 9, 20).changes, ['medium']);
  assert.deepEqual(run(monitor, 'medium', 20, 60).changes, []);
  assert.deepEqual(run(monitor, 'medium', 15, 60).changes, ['high']);
  const mobile = new AdaptiveQuality();
  assert.deepEqual(run(mobile, 'low', 9, 60).changes, []);
  assert.deepEqual(run(mobile, 'low', 32, 60).changes, ['medium', 'high']);
});

test('a break in active play discards pre-pause timings and invalid deltas', () => {
  for (const reset of [true, false]) {
    const monitor = new AdaptiveQuality();
    assert.deepEqual(run(monitor, 'high', 7, 20).changes, []);
    if (reset) monitor.reset();
    else assert.equal(monitor.sample(3, 'high'), null);
    for (const dt of [NaN, Infinity, -1, 0]) assert.equal(monitor.sample(dt, 'high'), null);
    assert.deepEqual(run(monitor, 'high', 4, 20).reports, []);
    assert.deepEqual(run(monitor, 'high', 12, 60).changes, []);
  }
});

test('quality changes always reduce pixel cost in order and cap high-DPI devices', () => {
  for (const dpr of [NaN, Infinity, -1, .8, 1, 1.25, 1.5, 2, 3, 4]) {
    const low = renderDpr('low', dpr);
    const medium = renderDpr('medium', dpr);
    const high = renderDpr('high', dpr);
    assert.ok(low >= .75 && low <= 1);
    assert.ok(low < medium && medium < high && high <= 1.5);
  }
});

function browser(t: TestContext, initial: string | null, coarse = false) {
  const saved = new Map<string, string>();
  if (initial !== null) saved.set('codeverse-graphics-v1', initial);
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
  };
  for (const [key, value] of Object.entries({
    localStorage: storage,
    matchMedia: (query: string) => ({matches: coarse && query === '(pointer: coarse)'}),
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {configurable: true, value});
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  return {saved, storage};
}

test('invalid preferences fall back to device defaults without storing automatic decisions', t => {
  const {saved} = browser(t, 'unexpected', true);
  const {getState} = createGraphicsSettings();
  assert.equal(getState().preference, 'auto');
  assert.equal(getState().quality, 'low');
  getState().choose('impossible');
  assert.equal(getState().preference, 'auto');
  getState().adapt('medium');
  assert.equal(getState().quality, 'medium');
  assert.equal(saved.get('codeverse-graphics-v1'), 'unexpected');
});

test('manual overrides persist, reject late Auto reports and can return to Auto', t => {
  browser(t, null);
  const {getState} = createGraphicsSettings();
  for (const fixed of ['low', 'medium', 'high', 'ultra']) {
    getState().choose(fixed);
    getState().adapt(fixed === 'high' ? 'medium' : 'high');
    assert.equal(getState().quality, fixed);
    assert.equal(createGraphicsSettings().getState().preference, fixed);
  }
  getState().choose('auto');
  getState().adapt('medium');
  assert.equal(getState().quality, 'medium');
  const reloaded = createGraphicsSettings().getState();
  assert.equal(reloaded.preference, 'auto');
  assert.equal(reloaded.quality, 'high');
});

test('blocked reads and failed writes still allow live changes and later retries', t => {
  const {storage} = browser(t, null);
  const write = storage.setItem;
  storage.getItem = () => { throw new Error('storage denied'); };
  storage.setItem = () => { throw new Error('quota exceeded'); };
  const {getState} = createGraphicsSettings();
  assert.equal(getState().preference, 'auto');
  getState().choose('low');
  assert.equal(getState().quality, 'low');
  assert.equal(getState().saveFailed, true);
  storage.setItem = write;
  getState().choose('medium');
  assert.equal(getState().saveFailed, false);
});

test('the quality control has an associated label, instructions and live tier status', () => {
  const html = renderToStaticMarkup(createElement(GraphicsControl));
  const id = html.match(/<select id="([^"]+)"/)?.[1];
  assert.ok(id);
  assert.ok(html.includes('<label for="' + id + '"><strong>Graphics quality</strong>'));
  assert.ok(html.includes('aria-describedby="' + id + '-description"'));
  assert.ok(html.includes('<small id="' + id + '-description">'));
  assert.match(html, /role="status">Current detail/);
  assert.match(html, /value="auto" selected=""/);
});
