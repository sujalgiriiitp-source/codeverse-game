import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GraphicsControl} from '../src/components/GraphicsControl';
import {DeviceBenchmark, MAX_BUCKET_MS} from '../src/game/deviceBenchmark';
import {createPerformanceCheck} from '../src/game/graphicsSettings';

test('a minute at exactly the 30 FPS floor has 60 full seconds and no slow frames', () => {
  const run = new DeviceBenchmark();
  run.frame(5, 'ultra'); // Resume from a menu.
  for (let i = 0; i < 1799; i++) run.frame(1 / 30, 'low');
  assert.equal(run.finish('City'), null);
  run.frame(1 / 30, 'low');
  run.frame(4, 'high');
  const report = run.finish('City')!;
  assert.equal(report.frames, 1800);
  assert.ok(Math.abs(report.fps - 30) < 1e-8);
  assert.equal(report.worstSecond, 30);
  assert.equal(report.medianMs, 33);
  assert.equal(report.overBudget, 0);
  assert.deepEqual(report.tiers, ['low']);
});

test('the histogram distinguishes recurring stutter from a fast mean across automatic tiers', () => {
  const run = new DeviceBenchmark();
  run.frame(.1, 'ultra');
  for (let i = 0; i < 300; i++) {
    for (let j = 0; j < 9; j++) run.frame(.01, 'high');
    run.frame(.11, 'medium');
  }
  const report = run.finish('DSA Forest')!;
  assert.equal(report.scene, 'DSA Forest');
  assert.equal(Math.round(report.fps), 50);
  assert.equal(report.overBudget, 300);
  assert.equal(report.p95Ms, 110);
  assert.equal(report.medianMs, 10);
  assert.deepEqual(report.tiers, ['high', 'medium']);
});

test('long foreground freezes leave empty seconds and the last interval is never shortened', () => {
  const run = new DeviceBenchmark();
  run.frame(.5, 'medium');
  for (let i = 0; i < 4; i++) run.frame(16, 'medium');
  const report = run.finish('City')!;
  assert.equal(report.longestMs, 16000);
  assert.equal(report.p95Ms, MAX_BUCKET_MS);
  assert.equal(report.worstSecond, 0);
  assert.equal(report.seconds, 64);
  assert.equal(report.fps, 4 / 64);
});

test('ignore invalid intervals and exclude transitions through lessons and hidden tabs', () => {
  const check = createPerformanceCheck();
  check.start();
  check.frame(3, 'low', 'City');
  for (let i = 0; i < 50; i++) check.frame(.02, 'low', 'City');
  check.pause();
  for (const dt of [-1, NaN, Infinity, 0, 480]) check.frame(dt, 'high', 'City');
  assert.equal(check.useResult.getState().remaining, 59);
  for (let i = 0; i < 2950; i++) check.frame(.02, 'low', 'City');
  const {remaining, report} = check.useResult.getState();
  assert.equal(remaining, null);
  assert.equal(report?.frames, 3000);
  assert.equal(report?.worstSecond, 50);
  assert.deepEqual(report?.tiers, ['low']);
});

test('idle has no writes and a 120 FPS capture publishes once per active second', () => {
  const check = createPerformanceCheck();
  let writes = 0;
  check.useResult.subscribe(() => writes++);
  check.frame(1, 'high', 'City');
  check.cancel();
  assert.equal(writes, 0);
  check.start();
  for (let i = 0; i < 8000; i++) check.frame(1 / 120, 'high', 'City');
  assert.equal(writes, 61);
  assert.equal(check.useResult.getState().report?.frames, 7200);
});

test('cancelling or switching scenes cannot combine partial runs or erase the previous result', () => {
  const check = createPerformanceCheck();
  check.start();
  for (let i = 0; i < 1201; i++) check.frame(.05, 'low', 'Nexus');
  const result = check.useResult.getState().report;
  assert.equal(result?.scene, 'Nexus');
  for (const interrupted of [true, false]) {
    check.start();
    for (let i = 0; i < 401; i++) check.frame(.05, 'medium', 'Arena');
    assert.equal(check.useResult.getState().remaining, 40);
    check.cancel(interrupted);
    check.frame(61, 'high', 'City');
    assert.deepEqual(check.useResult.getState(), {remaining: null, report: result, interrupted});
  }
});

test('settings offer an accessible start action only inside a session', () => {
  const lobby = renderToStaticMarkup(createElement(GraphicsControl));
  assert.doesNotMatch(lobby, /Start 60 s check/);
  const html = renderToStaticMarkup(createElement(GraphicsControl, {playing: true}));
  const description = html.match(/<small id="([^"]+)">Measure one minute/);
  assert.ok(description);
  assert.ok(html.includes('aria-describedby="' + description[1] + '"'));
  assert.match(html, /Start 60 s check/);
});
