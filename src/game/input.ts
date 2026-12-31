export const input = {
  keys:new Set<string>(),stick:{x:0,z:0},yaw:0,pitch:0.25,zoom:6,
  jump:false,run:false,dragging:false,fire:false,crouch:false,slide:false,aim:false,
  reset(){this.keys.clear();this.stick={x:0,z:0};this.jump=false;this.run=false;this.dragging=false;this.fire=false;this.crouch=false;this.slide=false;this.aim=false;},
};

// Pointer events report chord changes as moves, with no second pointerdown.
export function mouseActions(buttons:number,combat:boolean){
  return {fire:combat&&!!(buttons&1),aim:!!(buttons&2),dragging:!!(buttons&(combat?2:3))};
}
