import type {WorldId} from './worlds';
/** A walkable ramp descends into the forest's central puzzle chamber. */
export function terrainHeight(world:WorldId,x:number,z:number){
 if(world!=='dsa'||Math.abs(x)>3||z>=-10||z<=-26)return 0;
 if(z>-16)return (z+10)*.5;
 if(z>=-22)return -3;
 return -(z+26)*.75;
}
export function towerLiftHeight(time:number){return 1.5+Math.sin(time*.6)*1.4+.24;}
