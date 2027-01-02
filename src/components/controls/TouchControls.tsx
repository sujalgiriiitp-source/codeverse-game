import {memo, useEffect, useRef, useSyncExternalStore, type CSSProperties, type PointerEvent} from 'react';
import {ArrowUp, Crosshair, Focus, KeyRound, MoveDown, MoveDownRight, RotateCcw, Shield, Zap, ChevronsUp} from 'lucide-react';
import {input, readAim, subscribeAim, touch} from '../../game/input';
import type {Control} from '../../game/touch';
import {useCameraPreferences} from '../../game/camera';
import {useControls} from '../../game/controlSettings';
import {useGame} from '../../game/store';

const readRun = () => input.run;
const readCrouch = () => input.crouch;
const readFire = () => touch.held('fire');

function activate(control: Control) {
  const game = useGame.getState();
  switch (control) {
    case 'aim': input.aim = !input.aim; break;
    case 'crouch': touch.toggleCrouch(); break;
    case 'interact': game.interact(); break;
    case 'reload': game.reload(); break;
    case 'emp': game.special(); break;
    case 'shield': game.defense(); break;
  }
}

// Browsers synthesize click only for the primary touch. Keep ordinary HUD
// buttons usable while the other hand still owns a stick or camera contact.
export function secondaryTap(e: PointerEvent<HTMLDivElement>) {
  if (e.pointerType !== 'touch' || e.isPrimary || !(e.target instanceof Element)) return;
  const button = e.target.closest('button');
  if (!button || button.closest('.touch-controls') || !e.currentTarget.contains(button)) return;
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  if (hit && button.contains(hit)) button.click();
}

export const TouchControls = memo(function TouchControls() {
  const combat = useGame(s => s.mode === 'combat');
  const aiming = useSyncExternalStore(subscribeAim, readAim, readAim);
  const crouching = useSyncExternalStore(touch.subscribe, readCrouch, readCrouch);
  const running = useSyncExternalStore(touch.subscribe, readRun, readRun);
  const firing = useSyncExternalStore(touch.subscribe, readFire, readFire);
  const opacity = useControls(s => s.opacity);
  const knob = useRef<HTMLDivElement>(null);
  const travel = useRef(0);

  useEffect(() => {
    const off = touch.subscribe(() => {
      if (!touch.held('stick') && knob.current) knob.current.style.transform = '';
    });
    const reset = () => touch.reset();
    const orientation = window.matchMedia('(orientation: portrait)');
    orientation.addEventListener('change', reset);
    window.addEventListener('pagehide', reset);
    return () => {
      orientation.removeEventListener('change', reset);
      window.removeEventListener('pagehide', reset);
      off();
      reset();
    };
  }, []);

  function move(e: PointerEvent) {
    touch.move(e.pointerId, e.clientX, e.clientY, useCameraPreferences.getState().sensitivity, combat);
    if (knob.current && touch.held('stick') && e.currentTarget.classList.contains('joystick')) {
      knob.current.style.transform = 'translate('+input.stick.x*travel.current+'px,'+input.stick.z*travel.current+'px)';
    }
  }

  function begin(e: PointerEvent, control: Control) {
    if (e.button !== 0 || touch.held(control)) return;
    const box = control === 'stick' ? e.currentTarget.getBoundingClientRect() : null;
    const radius = box ? box.width * .33 : 0;
    if (!touch.begin(e.pointerId, control, box ? box.left + box.width/2 : e.clientX,
      box ? box.top + box.height/2 : e.clientY, radius)) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); }
    catch { touch.end(e.pointerId, true); return; }
    e.preventDefault();
    if (box) { travel.current = radius; move(e); }
  }

  // A second or third finger need not generate a browser click. Dispatch
  // completed taps on pointerup, preserving native keyboard/AT activation.
  function finish(e: PointerEvent) {
    const control = touch.end(e.pointerId);
    if (!control || ['stick','fire','run','jump','slide'].includes(control)) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom) {
      activate(control);
    }
  }
  const cancel = (e: PointerEvent) => { touch.end(e.pointerId, true); };
  function button(control: Control) {
    return {
      onPointerDown: (e: PointerEvent) => begin(e, control),
      onPointerUp: finish, onPointerCancel: cancel, onLostPointerCapture: cancel,
      onClick: (e: React.MouseEvent) => {
        if (e.detail !== 0) return;
        if (control === 'jump' || control === 'slide') input[control] = true;
        else activate(control);
      },
    };
  }

  return <div className="touch-controls" style={{'--control-alpha': opacity/100} as CSSProperties}>
    <div className="joystick" role="application" aria-label="Movement joystick"
      aria-description="Drag past the rim to sprint" data-running={running}
      onPointerDown={e => begin(e, 'stick')} onPointerMove={move}
      onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel}>
      <div className="joystick-cross"/><div className="joystick-knob" ref={knob}/>
      <span><ChevronsUp size={14}/>{running ? 'SPRINT' : 'MOVE'}</span>
    </div>
    <div className={'touch-actions' + (combat ? ' combat-touch-actions' : '')}>
      {combat && <>
        <button aria-label="Use EMP ability" {...button('emp')}><Zap/>EMP</button>
        <button aria-label="Use shield ability" {...button('shield')}><Shield/>Shield</button>
        <button aria-label="Reload weapon" {...button('reload')}><RotateCcw/>Reload</button>
      </>}
      <button aria-label="Toggle crouch" aria-pressed={crouching} {...button('crouch')}><MoveDown/>Crouch</button>
      <button aria-label="Slide while sprinting" {...button('slide')}><MoveDownRight/>Slide</button>
      <button aria-label="Toggle aim camera" aria-pressed={aiming} {...button('aim')}><Focus/>Aim</button>
      <button aria-label="Hold to run" data-held={running} {...button('run')}><ChevronsUp/>Sprint</button>
      <button aria-label="Jump" aria-description="Face low cover to vault or climb" {...button('jump')}><ArrowUp/>Jump</button>
      {combat && <button className="attack-action" aria-label="Hold to attack" data-held={firing}
        aria-description="Drag while firing to track a target" {...button('fire')} onPointerMove={move}>
        <Crosshair/>Fire</button>}
      <button className="touch-interact" aria-label="Interact with nearest object" {...button('interact')}>
        <KeyRound/>Interact</button>
    </div>
  </div>;
});
