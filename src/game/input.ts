let aiming=false,sighted=false;
const aimListeners=new Set<()=>void>();
export function subscribeAim(fn:()=>void) {
  aimListeners.add(fn);
  return ()=>{ aimListeners.delete(fn); };
}
export const readAim=()=>aiming;
export const readSight=()=>sighted;
// The button reflects intent. The reticle follows the actual pose, even
// when a held aim is temporarily suspended by a climb or reload.
export function setSight(value:boolean) {
  if(sighted===value)return;
  sighted=value;
  for(const notify of aimListeners)notify();
}

export const input = {
  keys:new Set<string>(),stick:{x:0,z:0},yaw:0,pitch:0.25,zoom:6,
  jump:false,run:false,dragging:false,fire:false,crouch:false,slide:false,aimBlend:0,
  get aim(){return aiming;},
  set aim(value:boolean) {
    if(aiming===value)return;
    aiming=value;
    for(const notify of aimListeners)notify();
  },
  reset(){this.keys.clear();this.stick={x:0,z:0};this.jump=false;this.run=false;this.dragging=false;this.fire=false;this.crouch=false;this.slide=false;this.aim=false;setSight(false);this.aimBlend=0;},
};

// The canvas and the captured fire thumb use identical angular units.
export function lookBy(dx:number,dy:number,sensitivity:number,combat:boolean) {
  const gain=sensitivity*(combat?1-.38*input.aimBlend:1);
  input.yaw-=dx*.005*gain;
  input.pitch=Math.max(combat?-.5:-.13,Math.min(combat?.65:.9,input.pitch+dy*.004*gain));
}

// Pointer events report chord changes as moves, with no second pointerdown.
export function mouseActions(buttons:number,combat:boolean){
  return {fire:combat&&!!(buttons&1),aim:!!(buttons&2),dragging:!!(buttons&(combat?2:3))};
}

/** Keyboard and joystick share one bounded command, including on hybrid devices. */
export function movementInput(enabled:boolean) {
  const {keys,stick}=input;
  const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stick.x;
  const z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))+stick.z;
  const length=Math.max(1,Math.hypot(x,z));
  return {
    x:enabled?x/length:0,z:enabled?z/length:0,yaw:input.yaw,
    run:enabled&&(input.run||keys.has('ShiftLeft')||keys.has('ShiftRight')),
    jump:enabled&&input.jump,aim:enabled&&input.aim,
    crouch:enabled&&(input.crouch||keys.has('KeyC')),slide:enabled&&input.slide,
    boost:false,
  };
}
