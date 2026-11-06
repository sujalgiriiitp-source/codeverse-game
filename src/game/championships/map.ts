import {worldColliders} from '../universe/worlds';
export const CHAMPIONSHIP_GATE={id:'championship-shortcut',x:0,z:11,w:8,d:.5,h:3};
export function championshipColliders(open:boolean){const walls=worldColliders('dbms',['primary','array','linked'],true);return open?walls:[...walls,CHAMPIONSHIP_GATE];}
