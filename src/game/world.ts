export type MissionId = 'primary' | 'index' | 'join' | 'normalization';
export type ItemKind = 'shield' | 'health' | 'boost' | 'hint' | 'blaster' | 'plasma' | 'ammo' | 'logicBoost' | 'revive';
export type V3 = [number, number, number];
export interface Collider { id: string; x: number; z: number; w: number; d: number; h: number; minY?:number;walkSurface?:boolean }
export interface Building extends Collider { color: string; accent: string }
export interface Loot { id: string; kind: ItemKind; position: V3 }
export interface Challenge {
  id: MissionId; title: string; short: string; position: V3; color: string;
  objective: string; context: string; columns: string[]; rows: string[][];
  question: string; options: string[]; answer: number; hint: string; explanation: string;
}
export const SPAWN: V3 = [0, 0, 17];
export const BOUNDS = {minX:-27, maxX:27, minZ:-33, maxZ:23};
export const CHALLENGES: Challenge[] = [
  {id:'primary', title:'Primary Key Gate', short:'PRIMARY KEY', position:[0,0,5.5], color:'#d7ff7f',
    objective:'Unlock the Primary Key Gate', context:'The city scanner needs one column that identifies every citizen. Names and districts can repeat; the gate cannot accept an ambiguous identity.',
    columns:['citizen_id','name','district'], rows:[['101','Asha','North'],['102','Kabir','North'],['103','Asha','South']],
    question:'Which column can be the primary key for these records?', options:['name','district','citizen_id','name + district (always unique)'],answer:2,
    hint:'A primary key must be unique for every row and cannot be NULL. Two people can share a name.',
    explanation:'citizen_id is unique and non-null. A primary key gives each row a reliable identity; repeating names or districts cannot do that. The gate now trusts your ID.'},
  {id:'index', title:'Index Garden', short:'INDEX', position:[-16,0,-8],color:'#71e6d5',
    objective:'Restore the Index Garden', context:'A delivery drone must find citizen 103 in a million-record archive. Choose a search strategy before the drone scans every record.',
    columns:['Index entry','Record location'], rows:[['101','Block A · Row 1'],['102','Block D · Row 7'],['103','Block B · Row 2']],
    question:'Which plan best serves repeated WHERE citizen_id = 103 lookups?', options:['Scan every record every time','Use a B-tree index on citizen_id','Index only the name column','Duplicate the entire table for each query'], answer:1,
    hint:'Think of the index at the back of a book: it maps a search key to a location. It also costs storage and makes writes do extra work.',
    explanation:'A B-tree index on citizen_id lets the database locate matching keys without scanning the whole table. Indexes speed many reads, but use storage and add write overhead.'},
  {id:'join', title:'JOIN Tower',short:'INNER JOIN',position:[16,0,-17], color:'#bdabff',
    objective:'Reconnect the JOIN Tower',context:'The tower has two separate signals. Students: (1, Asha), (2, Kabir). Marks: (1, 92), (3, 85). Reconnect students to their marks using student_id.',
    columns:['Students.id','Students.name','Marks.student_id','Marks.score'], rows:[['1','Asha','1','92'],['2','Kabir','3','85']],
    question:'What does an INNER JOIN on Students.id = Marks.student_id return?',options:['Asha · 92 only','Asha · 92 and Kabir · 85','Every student, including Kabir · NULL','All four possible combinations'],answer:0,
    hint:'An INNER JOIN keeps only pairs whose join keys match in both tables. Student 2 has no mark; mark 3 has no student.',
    explanation:'Only student_id 1 exists in both tables, so the result is Asha · 92. INNER JOIN combines matching rows; a LEFT JOIN would also keep Kabir with a NULL score.'},
];
export const NORMALIZATION:Challenge={id:'normalization',title:'Normalization Vault',short:'NORMALIZATION',position:[-3,0,-20],color:'#ffbd88',
  objective:'Stabilize the Normalization Vault',context:'An orders table repeats customer_email on every order. One customer changes their email, but only one row is updated. The archive now has conflicting contact details.',
  columns:['order_id','customer_id','customer_email'],rows:[['501','7','old@example.test'],['502','7','new@example.test']],
  question:'Which redesign removes this update anomaly?',options:['Store Customers(customer_id, email) once and reference customer_id from Orders','Delete all customer IDs','Copy the email into more order rows','Use the email as every order ID'],answer:0,
  hint:'The email depends on the customer, not the order. Keep each fact with the entity it describes.',explanation:'Put customer_email in Customers, keyed by customer_id, and reference that key from Orders. Updating the customer once avoids conflicting copies. Your temporary protection is online.'};
export const COMBAT_CHALLENGES=[...CHALLENGES,NORMALIZATION];
export const BUILDINGS: Building[] = [
  {id:'archive-west',x:-13,z:13,w:9,d:8,h:8,color:'#233039',accent:'#70d7cf'},
  {id:'archive-east',x:13,z:13,w:9,d:8,h:11,color:'#29313d',accent:'#c7ef83'},
  {id:'garden-lab',x:-22,z:-17,w:7,d:9,h:9,color:'#23383b',accent:'#71e6d5'},
  {id:'vault',x:-8,z:-22,w:8,d:9,h:13,color:'#2b3542',accent:'#c8dbef'},
  {id:'join-tower',x:17,z:-24,w:9,d:9,h:22,color:'#292c46',accent:'#b4a1ff'},
  {id:'data-center',x:23,z:-4,w:6,d:9,h:12,color:'#2b3340',accent:'#d7ff7f'},
  {id:'cafe',x:10,z:-4,w:6,d:5,h:5,color:'#2c3b3a',accent:'#71e6d5'},
];
export const DEPOT_WALLS: Collider[] = [
  {id:'depot-left',x:-17.5,z:13,w:.4,d:8,h:8},
  {id:'depot-right',x:-8.5,z:13,w:.4,d:8,h:8},
  {id:'depot-back',x:-13,z:9,w:9,d:.4,h:8},
  {id:'depot-front-left',x:-16,z:17,w:3,d:.4,h:8},
  {id:'depot-front-right',x:-10,z:17,w:3,d:.4,h:8},
];
export const CITY_COVER: Collider[] = [
  {id:'landing-rail',x:-5.95,z:13,w:2.6,d:.5,h:.88},
  {id:'landing-crate',x:5.95,z:13,w:2.6,d:1.8,h:1.48},
];
export const STATIC_COLLIDERS: Collider[] = [
  ...CITY_COVER,
  ...BUILDINGS.filter(b=>b.id!=='archive-west'),...DEPOT_WALLS,
  {id:'fence-left',x:-16.5,z:3,w:21,d:0.6,h:5},
  {id:'fence-right',x:16.5,z:3,w:21,d:0.6,h:5},
  {id:'gate-pillar-left',x:-5.8,z:3,w:1.3,d:1.4,h:6},
  {id:'gate-pillar-right',x:5.8,z:3,w:1.3,d:1.4,h:6},
];
export const GATE_COLLIDER: Collider = {id:'primary-door',x:0,z:3,w:10.4,d:0.7,h:5.5};
export const LOOT: Loot[] = [
  {id:'hint-01',kind:'hint',position:[-2.8,0,13]},
  {id:'shield-01',kind:'shield',position:[3.2,0,12]},
  {id:'boost-01',kind:'boost',position:[-13,0,13]},
  {id:'health-01',kind:'health',position:[6,0,8]},
  {id:'hint-02',kind:'hint',position:[-11,0,-5]},
  {id:'boost-02',kind:'boost',position:[5,0,-13]},
  {id:'shield-02',kind:'shield',position:[19,0,-12]},
];
export const COMBAT_LOOT:Loot[]=[...LOOT,
  {id:'blaster-01',kind:'blaster',position:[-.8,0,16.5]},
  {id:'plasma-01',kind:'plasma',position:[-12.7,0,14.5]},
  {id:'ammo-01',kind:'ammo',position:[-14,0,12]},
  {id:'revive-01',kind:'revive',position:[1.8,0,16]},
  {id:'health-02',kind:'health',position:[-14.5,0,15]},
  {id:'shield-03',kind:'shield',position:[-12,0,10.5]},
  {id:'logic-01',kind:'logicBoost',position:[4,0,-7]},
  {id:'ammo-02',kind:'ammo',position:[13,0,-15]},
  {id:'health-03',kind:'health',position:[19,0,-16]},
  {id:'revive-02',kind:'revive',position:[-15,0,-5]},
  {id:'ammo-03',kind:'ammo',position:[-11,0,-8]},
  {id:'boost-03',kind:'boost',position:[-17,0,-10]},
  {id:'logic-02',kind:'logicBoost',position:[-3,0,-19]},
];
export function lootForMode(mode:'learning'|'combat'){return mode==='combat'?COMBAT_LOOT:LOOT;}
export function challengesForMode(mode:'learning'|'combat'){return mode==='combat'?COMBAT_CHALLENGES:CHALLENGES;}
export const ITEM_INFO: Record<ItemKind,{name:string;description:string;color:string}> = {
  shield:{name:'Shield battery',description:'Charge your shield to 50. Incoming damage drains shield first.',color:'#8cbaff'},
  health:{name:'Med kit',description:'Restore 30 health. Saved if your health is already full.',color:'#ffb59d'},
  boost:{name:'Speed boost',description:'Move 45% faster for 15 seconds.',color:'#d7ff7f'},
  hint:{name:'Hint card',description:'Reveal a guided explanation in an active challenge.',color:'#bdabff'},
  blaster:{name:'Energy Blaster',description:'Reliable energy bolts. No ammunition required. Equip from the weapon rack.',color:'#71e6d5'},
  plasma:{name:'Plasma Rifle',description:'Rapid-fire energy rifle. Twelve shots per magazine; press R to reload.',color:'#ffbd88'},
  ammo:{name:'Energy ammunition',description:'Load a pack into your reserve: +24 plasma rounds and +10 ability energy.',color:'#f4e58c'},
  logicBoost:{name:'Logic Boost',description:'Deal 50% more damage for 15 seconds and gain 25 ability energy.',color:'#dba9ff'},
  revive:{name:'Revive Token',description:'Use while knocked for a 2.5-second self-revive. Checkpoint recovery is always available.',color:'#ff9fae'},
};
export function distanceXZ(a:V3,b:V3) { return Math.hypot(a[0]-b[0],a[2]-b[2]); }
export function availableColliders(solved:MissionId[]) {return solved.includes('primary')?STATIC_COLLIDERS:[...STATIC_COLLIDERS,GATE_COLLIDER];}
export function missionById(id:MissionId){return COMBAT_CHALLENGES.find(c=>c.id===id)!;}
