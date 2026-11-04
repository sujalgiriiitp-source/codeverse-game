import type {WorldId} from './worlds';
/** A walkable ramp descends into the forest's central puzzle chamber. */
export function terrainHeight(world:WorldId,x:number,z:number){
 if(world!=='dsa'||Math.abs(x)>3||z>=-10||z<=-26)return 0;
 if(z>-16)return (z+10)*.5;
 if(z>=-22)return -3;
 return -(z+26)*.75;
}
export function towerLiftHeight(time:number){return 1.5+Math.sin(time*.6)*1.4+.24;}
/** Server and prediction share the same clock and earned moving-platform surface. */
export function walkableHeight(world:WorldId,x:number,z:number,time:number,bodyHeight:number,liftUnlocked:boolean){
 if(world==='dsa'&&liftUnlocked&&Math.abs(x+11)<1.3&&Math.abs(z)<1.3){const top=towerLiftHeight(time);if(bodyHeight>=top-.35)return top;}
 return terrainHeight(world,x,z);
}
