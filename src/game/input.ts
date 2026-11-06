export const input = {
  keys:new Set<string>(),stick:{x:0,z:0},yaw:0,pitch:0.25,zoom:6,
  jump:false,run:false,dragging:false,fire:false,crouch:false,slide:false,aim:false,
  reset(){this.keys.clear();this.stick={x:0,z:0};this.jump=false;this.run=false;this.dragging=false;this.fire=false;this.crouch=false;this.slide=false;this.aim=false;},
};
