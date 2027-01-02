import {afterEach, test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {input, movementInput, touch} from '../src/game/input';
import {createControlSettings} from '../src/game/controlSettings';
import {LiveMeter, useLiveMeter} from '../src/game/liveMeter';
import {Instruments, ControlSettings} from '../src/components/controls/Instruments';

const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
afterEach(() => {
  input.reset();
  input.yaw = 0;
  input.pitch = .25;
  if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

test('one contact owns one role and a second thumb cannot steal or cancel it', () => {
  assert.equal(touch.begin(1, 'stick', 10, 10, 0), false);
  assert.ok(touch.begin(1, 'stick', 10, 10, 30));
  assert.equal(touch.begin(1, 'jump', 0, 0), false);
  assert.equal(touch.begin(2, 'stick', 0, 0, 25), false);
  touch.move(1, 40, 10, 1, false);
  touch.move(2, -100, -100, 1, false);
  touch.end(2, true);
  assert.deepEqual(input.stick, {x: 1, z: 0});
  assert.equal(input.jump, false);
  assert.equal(touch.end(1), 'stick');
  assert.equal(touch.end(1), undefined);
  assert.ok(touch.begin(1, 'jump', 0, 0));
});

test('radial dead zone, proportional movement and bounded diagonal input', () => {
  touch.begin(8, 'stick', 100, 200, 40);
  touch.move(8, 102, 202, 1, false);
  assert.deepEqual(input.stick, {x: 0, z: 0});
  touch.move(8, 100, 178, 1, false);
  assert.ok(Math.abs(input.stick.z + .5) < 1e-9);
  touch.move(8, 140, 160, 1, false);
  assert.ok(Math.abs(input.stick.x - Math.SQRT1_2) < 1e-9);
  assert.equal(input.run, false);
  input.keys.add('KeyW');
  const command = movementInput(true);
  assert.ok(Math.abs(Math.hypot(command.x, command.z) - 1) < 1e-9);
  assert.equal(movementInput(false).x, 0);
});

test('move, look and fire remain independent, without double rotation or a handoff jump', () => {
  touch.begin(3, 'stick', 0, 0, 40);
  touch.begin(7, 'look', 20, 50);
  touch.begin(11, 'fire', 350, 550);
  touch.move(3, 0, -40, 1, true);
  touch.move(7, 40, 60, 2, true);
  touch.move(11, 220, 360, 1, true);
  assert.equal(input.yaw, -.2);
  assert.equal(input.pitch, .33);
  assert.equal(movementInput(true).z, -1);
  assert.equal(input.fire, true);
  touch.end(7, true);
  touch.move(11, 230, 360, 1, true);
  assert.equal(input.yaw, -.25);
  assert.equal(input.pitch, .33);
  touch.end(11, true);
  assert.equal(input.fire, false);
  assert.equal(movementInput(true).z, -1);
  touch.end(3, true);
  assert.equal(movementInput(true).z, 0);
});

test('sprint hysteresis and hold button each survive releasing the other source', () => {
  touch.begin(1, 'stick', 0, 0, 40);
  touch.move(1, 0, -67, 1, false);
  touch.begin(2, 'run', 0, 0);
  touch.end(2);
  touch.move(1, 0, -55, 1, false);
  assert.ok(input.run);
  touch.move(1, 0, -50, 1, false);
  assert.equal(input.run, false);
  touch.begin(2, 'run', 0, 0);
  touch.end(1, true);
  assert.ok(input.run);
  touch.end(2, true);
  assert.equal(input.run, false);
});

test('a quick jump or slide reaches the next simulation tick unless cancelled', () => {
  for (const control of ['jump','slide'] as const) {
    touch.begin(4, control, 1, 1);
    touch.end(4);
    assert.ok(movementInput(true)[control]);
    input.reset();
    touch.begin(4, control, 1, 1);
    touch.end(4, true);
    assert.equal(movementInput(true)[control], false);
  }
});

test('a modal or focus reset drops captures, toggles and all stale actions', () => {
  input.keys.add('ShiftLeft');
  input.aim = true;
  touch.toggleCrouch();
  touch.begin(0, 'stick', 50, 50, 30);
  touch.move(0, 30, -10, 1, true);
  touch.begin(1, 'fire', 20, 20);
  touch.begin(2, 'look', 200, 200);
  touch.begin(3, 'interact', 100, 90);
  input.reset();
  touch.move(0, -80, -100, 1, true);
  touch.move(2, -120, 140, 1, true);
  assert.equal(touch.end(3), undefined);
  assert.equal(input.fire || input.aim || input.crouch || movementInput(true).run, false);
  assert.equal(input.yaw, 0);
  assert.deepEqual(input.stick, {x: 0, z: 0});
  assert.ok(touch.begin(9, 'look', 25, 25));
});

test('steady joystick drag is independent of React subscriptions', () => {
  let notifications = 0;
  const off = touch.subscribe(() => notifications++);
  touch.begin(2, 'stick', 50, 50, 40);
  for (let x=0; x<100; x++) touch.move(2, x, 30, 1, true);
  assert.equal(notifications, 1);
  off();
  input.reset();
  assert.equal(notifications, 1);
});

function memoryStorage(raw: string | null) {
  const data = {raw};
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    getItem: () => data.raw,
    setItem: (_key: string, value: string) => {data.raw = value;},
  }});
  return data;
}

test('device preferences default off, round-trip independently and persist no game or store state', () => {
  const data = memoryStorage(null);
  const settings = createControlSettings();
  assert.equal(settings.getState().performanceHud, false);
  settings.getState().update({leftHanded:true, opacity:70});
  settings.getState().update({performanceHud:true});
  assert.deepEqual(JSON.parse(data.raw!), {leftHanded:true, opacity:70, performanceHud:true});
  const saved = createControlSettings().getState();
  assert.equal(saved.leftHanded, true);
  assert.equal(saved.performanceHud, true);
  assert.equal(saved.opacity, 70);
});

test('corrupt, foreign or out-of-range values cannot enable the HUD or hide controls', () => {
  for (const raw of ['bad','null','false','{"leftHanded":1,"performanceHud":"true","opacity":"0"}']) {
    memoryStorage(raw);
    const {opacity, leftHanded, performanceHud} = createControlSettings().getState();
    assert.deepEqual([opacity,leftHanded,performanceHud],[90,false,false]);
  }
  const settings = createControlSettings();
  for (const [value, expected] of [[0,60],[102,100],[NaN,90]]) {
    settings.getState().update({opacity:value});
    assert.equal(settings.getState().opacity, expected);
  }
});

test('blocked storage keeps working settings and surfaces the save failure', () => {
  Object.defineProperty(globalThis, 'localStorage', {configurable:true,get(){throw new Error('denied');}});
  const settings = createControlSettings();
  settings.getState().update({performanceHud:true});
  assert.ok(settings.getState().performanceHud && settings.getState().saveFailed);
  memoryStorage(null);
  settings.getState().update({opacity:65});
  assert.equal(settings.getState().saveFailed, false);
});

test('frame meter counts elapsed time, including long frames, and reports last complete frame totals', () => {
  const meter = new LiveMeter();
  assert.equal(meter.frame(60, 5, 10, 'low', true), null);
  assert.equal(meter.frame(.01, 1, 3, 'low', true), null);
  const sample = meter.frame(.39, 82, 29130, 'low', true)!;
  assert.deepEqual(sample, {fps:5, frameMs:200, calls:82, triangles:29130, tier:'low', auto:true, history:[200]});
  const freeze = meter.frame(2, 12, 150, 'low', true)!;
  assert.equal(freeze.fps, .5);
  assert.deepEqual(freeze.history, [200,2000]);
  assert.deepEqual(sample.history, [200]);
});

test('frame meter publishes three times per second at 120 Hz with bounded history', () => {
  const meter = new LiveMeter();
  meter.frame(1, 1, 1, 'medium', false);
  const samples = [];
  for (let i=0; i<1200; i++) {
    const sample = meter.frame(1/120, 100, 9000, 'medium', false);
    if (sample) samples.push(sample);
  }
  assert.equal(samples.length, 30);
  assert.equal(samples.at(-1)!.history.length, 24);
  assert.ok(Math.abs(samples[0].fps - 120) < 1e-7);
});

test('tier changes, pauses and invalid intervals cannot pollute a new sample', () => {
  const meter = new LiveMeter();
  meter.frame(1, 2, 3, 'high', true);
  meter.frame(.3, 2, 3, 'high', true);
  assert.equal(meter.frame(.2, 2, 3, 'medium', true), null);
  assert.equal(meter.frame(.2, 2, 3, 'medium', true), null);
  assert.equal(meter.frame(.2, 2, 3, 'medium', false), null);
  meter.reset();
  for (const dt of [NaN, -1, Infinity, 0, 75]) assert.equal(meter.frame(dt, 2, 3, 'medium', false), null);
  assert.deepEqual(meter.frame(.5, 2, 3, 'medium', false)?.history, [500]);
});

test('accessible settings and initial instrument show no invented performance figures', () => {
  const markup = renderToStaticMarkup(createElement(ControlSettings));
  assert.match(markup, /aria-keyshortcuts="P"/);
  assert.match(markup, /aria-label="Left-handed controls"/);
  assert.match(markup, /aria-label="Touch opacity"/);
  assert.equal(useLiveMeter.getState().sample, null);
  assert.match(renderToStaticMarkup(createElement(Instruments)), /Sampling/);
});
