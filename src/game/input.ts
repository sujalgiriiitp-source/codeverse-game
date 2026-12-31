export const input = {
  keys:new Set<string>(),stick:{x:0,z:0},yaw:0,pitch:0.25,zoom:6,
  jump:false,run:false,dragging:false,fire:false,crouch:false,slide:false,aim:false,
  reset(){this.keys.clear();this.stick={x:0,z:0};this.jump=false;this.run=false;this.dragging=false;this.fire=false;this.crouch=false;this.slide=false;this.aim=false;},
};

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
