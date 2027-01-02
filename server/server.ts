import {Classroom,checkLaunch} from './classroom';
import {DROP_HEIGHT} from '../src/game/lobby/drop';
import {previewGate,privateHeaders} from './preview-access';
import {frontendOriginAllowed} from './frontend-origin';
import {servePreview} from './preview-files';
import {readRanks} from './learning/ranks';
import {PracticeBridge} from './practice/bridge';
import {BRIDGE, EXTENSION_ORIGIN} from '../src/game/practice/protocol';
import {ChampionshipEngine} from './championships/engine';
import {ChampionshipRoom} from './championships/room';
import {AdventureRoom} from './adventure/room';
import {performance} from 'node:perf_hooks';
import {LearningEngine} from './learning/engine';
import {ArenaSimulation,type ArenaTestTiming} from './arena/simulation';
import {ArenaMatchmaker} from './arena/matchmaking';
import {createServer,type IncomingMessage,type ServerResponse} from 'node:http';
import {randomBytes,randomUUID} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {openDatabase,DomainError,requireCondition,uuid} from './db';
import {PHASE9_SCHEMA,PHASE10_SCHEMA,isGuardedStagingSchema} from './phase9-schema';
import {authenticate,digest,Limiter,login,profile,previewKeyMatches,refreshSession,register,type Identity} from './auth';
import {Social,blocked,friends,inviteCode,roomFromRow} from './social';
import {RoomSimulation} from './simulation';
import {NexusRoom} from './nexus-room';
import {StudyInvites} from './study-invites';
import {VoiceRelay} from './voice';
import {NEXUS_NAME} from '../src/game/nexus';
import {runRestricted} from './challenges';
import {QUICK_COMMANDS,PROTOCOL_VERSION,type ChatEntry,type RoomInfo} from '../src/network/protocol';
import {SITES,WORLDS} from '../src/game/universe/worlds';
import type {MissionId} from '../src/game/world';
import type {TopicId} from '../src/game/universe/worlds';
interface Peer {ws:WebSocket;identity:Identity;expires:number;room:string|null;alive:boolean;chain:Promise<unknown>}
export interface ServerConfig {databaseUrl?:string;dataDir?:string;origins:string[];production?:boolean;privatePreview?:boolean;previewAccessHash?:string;previewDist?:string;now?:()=>number;reconnectGraceMs?:number;tick?:boolean;databaseSchema?:string;seedAccountSchema?:string;arenaTiming?:ArenaTestTiming;championshipOrganizers?:string[];extensionOrigins?:string[]}
export async function createGameServer(config:ServerConfig){
 if(config.production&&!config.databaseUrl)throw Error('Production requires DATABASE_URL for PostgreSQL.');
 const privatePreview=!!config.privatePreview||!!config.previewAccessHash;
 if(config.production&&config.databaseSchema!==PHASE10_SCHEMA)throw Error('Phase 10 production builds require the isolated Phase 10 database schema.');
 if(isGuardedStagingSchema(config.databaseSchema)&&!privatePreview)throw Error((config.databaseSchema===PHASE9_SCHEMA?'Phase 9':'Phase 10')+' staging requires private preview protection.');
 const allowedFrontend=(origin:string|undefined)=>frontendOriginAllowed(origin,config.origins,privatePreview);
 const authorizePreview=privatePreview?previewGate(config.previewAccessHash??'',previewKeyMatches):null;
 requireCondition(config.origins.length>0&&!config.origins.includes('*'),'Configure explicit allowed frontend origins.');
 const extensionOrigins=config.extensionOrigins??[];
 requireCondition(extensionOrigins.every(origin=>EXTENSION_ORIGIN.test(origin)), 'Configure exact Chrome extension origins.');
 const db=await openDatabase(config.databaseUrl,config.dataDir,{schema:config.databaseSchema,seedAccountSchema:config.seedAccountSchema}),peers=new Map<string,Peer>(),rooms=new Map<string,RoomSimulation>(),limiter=new Limiter();
 const practice=new PracticeBridge(db,extensionOrigins);
 function checkPracticeRoom(id:string){
   const mode=rooms.get(peers.get(id)?.room??'')?.info.mode;
   requireCondition(mode!=='arena'&&mode!=='championship', 'External practice is available outside competitions.', 409);
 }
 let closing=false;const disconnectedUsers=new Map<string,number>(),revokedSessions=new Map<string,number>();
 const tickets=new Map<string,{identity:Identity;expires:number;accessExpires:number}>(),social=new Social(db,id=>peers.has(id)),now=config.now??Date.now;
 // Rooms are bounded process instances. A process restart closes ephemeral encounters, not account progress.
 await db.transaction(async tx=>{await tx.query("UPDATE arena_matches SET status='cancelled',ended_at=now(),result=jsonb_build_object('reason','Server restarted; no placement awarded') WHERE status IN ('waiting','active')");await tx.query("UPDATE adventure_runs SET status='suspended' WHERE status='active'");await tx.query('DELETE FROM room_members');await tx.query('UPDATE party_members SET ready=false');await tx.query("UPDATE game_rooms SET status='closed' WHERE status<>'closed'");});
 const send=(peer:Peer,type:string,payload:unknown)=>{if(peer.ws.readyState===WebSocket.OPEN&&peer.ws.bufferedAmount<512000)peer.ws.send(JSON.stringify({type,payload}));};
 const sendTo=(id:string,type:string,payload:unknown)=>{const peer=peers.get(id);if(peer)send(peer,type,payload);};
 const activeRoom=(id:string)=>{const peer=peers.get(id),room=rooms.get(peer?.room??'');return peer?.ws.readyState===WebSocket.OPEN&&room?.players.get(id)?.disconnectedAt===null?room:undefined;};
 const voice=new VoiceRelay(id=>activeRoom(id)?.info,(a,b)=>blocked(db,a,b),sendTo);
 const studyInvites=new StudyInvites(db,id=>rooms.get(id)?.info,now);
 const roomBroadcast=(id:string,type:string,payload:unknown)=>{for(const peer of peers.values())if(peer.room===id)send(peer,type,payload);};
 const noticeSocial=()=>{for(const peer of peers.values())send(peer,'socialChanged',{});};
 async function identity(req:IncomingMessage){const bearer=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1]??'';const who=await authenticate(db,bearer);requireCondition(!revokedSessions.has(who.sessionId),'Session expired. Sign in again.',401);return who;}
 async function body(req:IncomingMessage){let size=0,data='';for await(const chunk of req){size+=chunk.length;requireCondition(size<=16384,'Request body too large.',413);data+=chunk;}try{const value=JSON.parse(data||'{}');requireCondition(value&&typeof value==='object'&&!Array.isArray(value),'Invalid JSON object.');return value as Record<string,unknown>;}catch(e){if(e instanceof DomainError)throw e;throw new DomainError(400,'Invalid JSON.');}}
 async function roomLeave(id:string,disconnect=false){voice.leave(id);const peer=peers.get(id),membership=peer?.room??String((await db.query('SELECT room_id FROM room_members WHERE user_id=$1',[id])).rows[0]?.room_id??'');const room=rooms.get(membership);if(!room)return;
  if(room instanceof ArenaSimulation)room.depart(id,disconnect);
  else room.cancelRevives(id);
  const p=room.players.get(id);if(p){await room.persist(id);if(disconnect){p.disconnectedAt=now();p.inputs=[];p.received=p.ack;}else room.players.delete(id);}if(!disconnect){await db.query('DELETE FROM room_members WHERE user_id=$1',[id]);if(peer){peer.room=null;voice.leave(id);send(peer,'leftRoom',{});}room.reassignMissingRoles();room.emit('notice',`${p?.profile.username??'Player'} left the room.`);await electOwner(room,id);}
 }
 async function electOwner(room:RoomSimulation,left:string){
  if(!room.players.size){room.info.status='closed';await db.query("UPDATE game_rooms SET status='closed' WHERE id=$1",[room.info.id]);rooms.delete(room.info.id);return;}
  if(room.info.owner!==left&&room.players.has(room.info.owner))return;
  const next=[...room.players.values()].find(p=>p.disconnectedAt===null)??[...room.players.values()][0];
  room.info.owner=next.profile.id;await db.query('UPDATE game_rooms SET owner=$1 WHERE id=$2',[next.profile.id,room.info.id]);room.emit('notice',`${next.profile.username} is now room owner.`);
 }
 const staging=new Set<string>();
 async function joinRoom(id:string,roomId:string,code?:string){requireCondition(uuid(roomId)&&!staging.has(roomId),'Invalid room ID.');const peer=peers.get(id);requireCondition(peer,'Connect to the realtime server first.',409);const runtime=rooms.get(roomId);requireCondition(runtime,'Room is no longer running.',404);if(runtime instanceof ChampionshipRoom)requireCondition(runtime.allowed.has(id),'Only the registered tournament roster may enter.',403);if(runtime instanceof ArenaSimulation)requireCondition(runtime.assignments.has(id),'Use arena matchmaking with a complete party.',403);if(runtime instanceof AdventureRoom&&runtime.adventure?.status==='active')requireCondition(runtime.adventure.roster.some(p=>p.id===id),'The adventure roster is already assigned. Join a waiting mission.',409);
  if(peer.room===roomId){const p=runtime.player(id);p.disconnectedAt=null;send(peer,'roomJoined',runtime.info);return;}
  requireCondition(!peer.room,'Leave your current room first.',409);
  await db.transaction(async tx=>{const row=(await tx.query('SELECT * FROM game_rooms WHERE id=$1 FOR UPDATE',[roomId])).rows[0];requireCondition(row&&row.status!=='closed','Room unavailable.',404);
   const existing=(await tx.query('SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2',[roomId,id])).rows.length;
   if(!existing){requireCondition(row.status!=='active'&&row.status!=='complete','This mission has already started.',409);
    const members=(await tx.query('SELECT user_id FROM room_members WHERE room_id=$1',[roomId])).rows;requireCondition(members.length<Number(row.capacity),'Room is full.',409);
    for(const m of members)requireCondition(!await blocked(tx,id,String(m.user_id)),'Room privacy prevents this join.',403);
    if(row.owner!==id){if(row.privacy==='private')requireCondition(code===row.invite_code,'Correct room invite code required.',403);if(row.privacy==='friends')requireCondition(await friends(tx,id,String(row.owner)),'Accepted friendship with the owner required.',403);if(row.privacy==='squad'){const my=(await tx.query('SELECT party_id FROM party_members WHERE user_id=$1',[id])).rows[0];requireCondition(my&&my.party_id===row.party_id,'Join the owner’s squad first.',403);}}
    await tx.query('INSERT INTO room_members(room_id,user_id) VALUES($1,$2)',[roomId,id]);
   }
  });await runtime.add(await profile(db,id));peer.room=roomId;send(peer,'roomJoined',{...runtime.info,inviteCode:runtime.info.inviteCode});if(runtime instanceof ArenaSimulation)send(peer,'arenaCatalog',runtime.catalog());send(peer,'bootstrap',await bootstrap(id));send(peer,'chatHistory',await chatHistory(id,roomId));roomBroadcast(roomId,'notice','A real player joined your instance.');
 }
 async function createRoom(me:string,value:Record<string,unknown>,activity?:RoomInfo['activity'],stage=false){requireCondition(rooms.size<100,'Server room limit reached. Try later.',503);requireCondition(typeof value.name==='string'&&value.name.trim().length>=3&&value.name.length<=40,'Room name must be 3–40 characters.');
  const world=String(value.world),mode=String(value.mode),privacy=String(value.privacy),capacity=Number(value.capacity),topic=String(value.topic??'general');requireCondition(Object.hasOwn(WORLDS,world)&&['learning','combat','coop','practice','adventure'].includes(mode)&&['public','private','friends','squad'].includes(privacy)&&[1,2,3,4].includes(capacity),'Invalid room settings.');requireCondition(topic==='general'||(world==='dbms'?['sql','primary','join','index','normalization'].includes(topic):SITES.some(s=>s.world===world&&s.id===topic)),'Unknown subject community.');requireCondition(mode!=='coop'||world==='dbms'&&capacity>=2,'Database Restoration needs DBMS City and at least two slots.');
  requireCondition((await db.query("SELECT count(*) AS n FROM game_rooms WHERE owner=$1 AND status<>'closed'",[me])).rows[0].n as number<2,'Close or leave an existing room before creating another.',409);
  const party=await social.party(me);if(privacy==='squad')requireCondition(party&&party.leader===me,'The squad leader creates squad rooms.',403);
  const id=randomUUID(),code=inviteCode();const row=(await db.query(`INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code,party_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,[id,me,value.name.trim(),world,topic,mode,privacy,capacity,code,party?.id??null])).rows[0];
  const info:RoomInfo={...roomFromRow(row,0,true),activity},publish=(type:string,payload:unknown)=>roomBroadcast(id,type,payload);
  const runtime=activity==='nexus'?new NexusRoom(info,db,social,publish):mode==='adventure'?new AdventureRoom(info,db,social,publish):new RoomSimulation(info,db,social,publish);
  runtime.teachBack.now=now;
  runtime.teachBack.send=(user,view)=>{
   const peer=peers.get(user);
   if(peer?.room===id)send(peer,'rescue',view);
  };
  if(stage)staging.add(id);
  rooms.set(id,runtime);return info;
 }
 const classroom = new Classroom(db,now);
 async function launchDrop(me:string,revision:unknown){
  const {party,plan,place,slots}=checkLaunch(await social.party(me),me,revision);
  const connected=(id:string)=>peers.get(id)?.ws.readyState===WebSocket.OPEN&&!peers.get(id)?.room;
  requireCondition(party.members.every(m=>connected(m.id)),'Everyone must be connected and outside a room.',409);
  const room=await createRoom(me,{name:place.name.slice(0,40),world:plan.world,mode:plan.mode,
   capacity:party.members.length,privacy:'squad'},undefined,true);
  const runtime=rooms.get(room.id)!;
  try{
   for(const [i,m] of party.members.entries()){
    const player=await runtime.add(await profile(db,m.id));
    const [x,y,z]=slots[i];
    player.body.position=[x,y+DROP_HEIGHT,z];
    player.body.grounded=false;
    player.body.dropFloor=y;
    player.combat.player.position=[...player.body.position];
   }
   await classroom.reserve(me,party,room,connected);
  }catch(error){
   rooms.delete(room.id);
   await db.query('DELETE FROM game_rooms WHERE id=$1',[room.id]);
   throw error;
  }finally{staging.delete(room.id);}
  room.count=party.members.length;
  for(const m of party.members){
   const peer=peers.get(m.id),player=runtime.player(m.id);
   if(!peer){player.disconnectedAt=now();continue;}
   peer.room=room.id;
   send(peer,'roomJoined',{...room,arrival:{landmark:plan.landmark,position:player.body.position}});
   void bootstrap(m.id).then(data=>{if(peer.room===room.id)send(peer,'bootstrap',data);}).catch(()=>{});
  }
  noticeSocial();
  return room;
 }
 let nexusQueue:Promise<unknown>=Promise.resolve();
 function enterNexus(me:string){
  const result=nexusQueue.then(async()=>{
   const peer=peers.get(me);
   requireCondition(peer?.ws.readyState===WebSocket.OPEN,'Connect to the realtime server first.',409);
   const current=activeRoom(me);
   if(current?.info.activity==='nexus')return {id:current.info.id};
   requireCondition(!peer.room,'Leave your current room before entering the Nexus.',409);
   for(const room of rooms.values()){
    if(room.info.activity!=='nexus'||room.players.size>=room.info.capacity)continue;
    if((await Promise.all([...room.players.keys()].map(id=>blocked(db,me,id)))).some(Boolean))continue;
    await joinRoom(me,room.info.id);return {id:room.info.id};
   }
   const room=await createRoom(me,{name:NEXUS_NAME,world:'dbms',mode:'practice',privacy:'public',capacity:4},'nexus');
   await joinRoom(me,room.id);return {id:room.id};
  });
  nexusQueue=result.catch(()=>{});return result;
 }
 const arena=new ArenaMatchmaker(db,social,rooms,{online:id=>peers.has(id),room:id=>peers.get(id)?.room??null,join:joinRoom,leave:id=>roomLeave(id),broadcast:roomBroadcast},config.arenaTiming);
 const learning=new LearningEngine(db,social,id=>rooms.get(peers.get(id)?.room??''),roomBroadcast,now);await learning.initialize();
 const championships=new ChampionshipEngine(db,social,rooms,{online:id=>peers.has(id),room:id=>peers.get(id)?.room??null,join:joinRoom,broadcast:roomBroadcast,refresh:async ids=>{for(const id of ids){const peer=peers.get(id);if(peer)send(peer,'bootstrap',await bootstrap(id));}}},new Set(config.championshipOrganizers??[]),now);await championships.initialize();
 async function chatHistory(id:string,roomId:string|null){const party=await social.party(id);if(!roomId&&!party)return [];const rows=(await db.query(`SELECT m.id,m.user_id,u.username,m.room_id,m.text,m.created_at FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE (m.room_id=$1 OR m.party_id=$2) AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.owner=$3 AND b.target=m.user_id) OR (b.target=$3 AND b.owner=m.user_id)) ORDER BY m.created_at DESC LIMIT 50`,[roomId,party?.id??null,id])).rows;return rows.reverse().map(m=>({id:m.id,userId:m.user_id,username:m.username,channel:m.room_id?'room':'party',text:m.text,at:new Date(String(m.created_at)).getTime()}));}
 async function bootstrap(me:string){return {profile:await profile(db,me),learning:(await db.query('SELECT topic,state,completed FROM learning_progress WHERE user_id=$1',[me])).rows,achievements:(await db.query('SELECT badge FROM achievements WHERE user_id=$1',[me])).rows,history:(await db.query('SELECT reward_key,xp,detail,created_at FROM mission_results WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',[me])).rows};}
 const server=createServer(async(req,res)=>{
  const origin=req.headers.origin;
  const reply=(status:number,value:unknown)=>{res.statusCode=status;res.end(JSON.stringify(value));};
  res.setHeader('Content-Type','application/json');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
   res.setHeader('Vary','Origin');
  try{
   const url=new URL(req.url??'/','http://server'),path=url.pathname;
   const extensionRoute=path.startsWith(BRIDGE+'/extension/');
   const allowedOrigin=origin&&(extensionRoute?extensionOrigins.includes(origin):allowedFrontend(origin));
   if(allowedOrigin&&origin){
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Credentials','true');
   }
   requireCondition(extensionRoute?allowedOrigin:!origin||allowedOrigin,'Origin not allowed.',403);if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, X-CodeVerse-Preview-Key');res.setHeader('Access-Control-Allow-Methods','GET, POST, PATCH, DELETE, OPTIONS');res.writeHead(204);res.end();return;}
   const ip=req.socket.remoteAddress??'unknown';limiter.take('http:'+ip,240);if(path==='/health'&&req.method==='GET'){reply(200,{ok:true,service:'codeverse-realtime',protocol:PROTOCOL_VERSION,privatePreview,database:config.databaseUrl?'postgresql':'pglite-development',players:peers.size,rooms:rooms.size});return;}
   if(authorizePreview){
    for(const [key,value] of Object.entries(privateHeaders))res.setHeader(key,value);
    const method=req.method??'GET',header=req.headers['x-codeverse-preview-key'];
    const decision=await authorizePreview({url,method,cookies:req.headers.cookie,
      header:typeof header==='string'?header:undefined,secure:!!config.production,now:now()});
    requireCondition(decision.allowed,'Private preview access key required.',401);
    if(await servePreview(config.previewDist??'dist',path,method,res,decision.cookie))return;
   }
   if(path==='/api/register'||path==='/api/login'){requireCondition(req.method==='POST','Use POST.',405);limiter.take('auth:'+ip,8);const data=await body(req),result=path==='/api/register'?await register(db,data.username,data.password):await login(db,data.username,data.password);setRefresh(res,result.refresh,!!config.production);reply(200,{access:result.access,profile:result.profile});return;}
   if(path==='/api/refresh'){requireCondition(req.method==='POST'&&origin&&allowedFrontend(origin),'Valid frontend origin required.',403);limiter.take('refresh:'+ip,12);const cookie=req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith('cv_refresh='))?.slice(11)??'',result=await refreshSession(db,cookie);setRefresh(res,result.refresh,!!config.production);reply(200,{access:result.access,profile:result.profile});return;}
   if(extensionRoute){
    requireCondition(req.method==='POST', 'Use POST for extension requests.', 405);
    const data=await body(req);
    if(path===BRIDGE+'/extension/exchange'){
      limiter.take('bridge-exchange:'+ip,8);
      reply(200,await practice.exchange(data.code,data.verifier,origin!));return;
    }
    const session=await practice.extensionIdentity(req.headers.authorization,origin!);
    limiter.take('bridge-extension:'+session.userId,40);
    if(path===BRIDGE+'/extension/disconnect'){reply(200,await practice.disconnect(session.userId,session.hash));return;}
    checkPracticeRoom(session.userId);
    if(path===BRIDGE+'/extension/sync'){reply(200,await practice.summary(session.userId));return;}
    if(path===BRIDGE+'/extension/record'){reply(200,await practice.record(session.userId,data,'extension',{hash:session.hash,origin:origin!}));return;}
    throw new DomainError(404,'Unknown extension action.');
   }
   const who=await identity(req),me=who.userId;limiter.take('api:'+me,150);const data=['POST','PATCH'].includes(req.method??'')?await body(req):{};let result:unknown={ok:true};
   if(path.startsWith(BRIDGE+'/web/')){
    limiter.take('bridge-web:'+me,40);
    if(path===BRIDGE+'/web/disconnect'&&req.method==='POST')result=await practice.disconnect(me);
    else if(path===BRIDGE+'/web/delete'&&req.method==='POST')result=await practice.remove(me,data.id);
    else{
      checkPracticeRoom(me);
      if(path===BRIDGE+'/web/summary'&&req.method==='GET')result=await practice.summary(me);
      else if(path===BRIDGE+'/web/record'&&req.method==='POST')result=await practice.record(me,data,'web');
      else if(path===BRIDGE+'/web/topic'&&req.method==='PATCH')result=await practice.edit(me,data.id,data.topic);
      else if(path===BRIDGE+'/web/pair'&&req.method==='POST'){
        requireCondition(origin&&allowedFrontend(origin), 'Pair from the configured CodeVerse website.', 403);
        limiter.take('bridge-pair:'+me,5);
        result=await practice.issue(who,data.challenge,data.extensionOrigin);
      }else throw new DomainError(404,'Unknown practice action.');
    }
   }
   else if(path==='/api/championships'||path.startsWith('/api/championships/')){if(req.method==='POST')limiter.take('champ-actions:'+me,12,1000);result=await championships.run(me,path,data,req.method??'GET');}
   else if(path==='/api/learning'||path.startsWith('/api/learning/')){if(req.method==='POST')limiter.take('lab-actions:'+me,15,1000);result=await learning.run(me,path,data,req.method??'GET');if(path==='/api/learning/submit'&&(result as {status?:string}).status==='Accepted'){const roomId=peers.get(me)?.room;for(const peer of peers.values())if(roomId&&peer.room===roomId)send(peer,'bootstrap',await bootstrap(peer.identity.userId));}}
   else if(path==='/api/adventure'||path.startsWith('/api/adventure/')){
    if(path==='/api/adventure'&&req.method==='GET')result={progress:(await db.query('SELECT mission,count(*) AS clears,sum(xp) AS xp FROM adventure_clears WHERE user_id=$1 GROUP BY mission',[me])).rows,checkpoints:(await db.query("SELECT id,mission,status,updated_at FROM adventure_runs WHERE owner=$1 OR state->'roster' @> $2::jsonb ORDER BY updated_at DESC LIMIT 8",[me,JSON.stringify([{id:me}])])).rows};
    else {requireCondition(req.method==='POST','Use POST.',405);limiter.take('adventure-actions:'+me,12,1000);const room=rooms.get(peers.get(me)?.room??'');requireCondition(room instanceof AdventureRoom,'Join an Adventure room first.',403);if(path==='/api/adventure/start')result=await room.startAdventure(me,data);else if(path==='/api/adventure/action')result=await room.command(me,data);else if(path==='/api/adventure/travel')result=await room.travel(me,data.world);else throw new DomainError(404,'Unknown adventure action.');if(path==='/api/adventure/travel'||path==='/api/adventure/action'&&data.action==='core')for(const peer of peers.values())if(peer.room===room.info.id)send(peer,'bootstrap',await bootstrap(peer.identity.userId));}
   }
   else if(path==='/api/arena'||path.startsWith('/api/arena/'))result=await arena.run(me,path,data,req.method??'GET');
   else if(path==='/api/progress/ranks'&&req.method==='GET')result=await readRanks(db,me,now());
   else if(path==='/api/me'&&req.method==='GET')result=await bootstrap(me);
   else if(path==='/api/profile'&&req.method==='PATCH'){requireCondition(['explorer','jade','violet'].includes(String(data.avatar)),'Choose a supported avatar.');await db.query('UPDATE player_profiles SET avatar=$1,allow_requests=$2,show_online=$3 WHERE user_id=$4',[data.avatar,data.allowRequests!==false,data.showOnline!==false,me]);result=await profile(db,me);const room=rooms.get(peers.get(me)?.room??'');if(room?.players.has(me))room.player(me).profile=result as Awaited<ReturnType<typeof profile>>;noticeSocial();}
   else if(path==='/api/logout'&&req.method==='POST'){revokedSessions.set(who.sessionId,now()+3600000);for(const [key,ticket] of tickets)if(ticket.identity.sessionId===who.sessionId)tickets.delete(key);await db.query('DELETE FROM sessions WHERE id=$1',[who.sessionId]);setRefresh(res,'',!!config.production);const peer=peers.get(me);if(peer?.identity.sessionId===who.sessionId)peer.ws.close(4001,'Signed out.');}
   else if(path==='/api/ws-ticket'&&req.method==='POST'){limiter.take('tickets:'+me,20);const raw=randomBytes(24).toString('base64url'),session=(await db.query('SELECT access_expires FROM sessions WHERE id=$1',[who.sessionId])).rows[0];tickets.set(digest(raw),{identity:who,expires:now()+15000,accessExpires:new Date(String(session.access_expires)).getTime()});result={ticket:raw,protocol:PROTOCOL_VERSION};}
   else if(path==='/api/players'&&req.method==='GET')result=await social.search(me,url.searchParams.get('q')??'');
   else if(path==='/api/friends'&&req.method==='GET')result=await social.friendState(me);
   else if(path==='/api/friends/request'&&req.method==='POST'){await social.requestFriend(me,String(data.target));noticeSocial();}
   else if(path==='/api/friends/answer'&&req.method==='POST'){requireCondition(typeof data.accept==='boolean','Choose accept or reject.');await social.answerFriend(me,String(data.id),data.accept);noticeSocial();}
   else if(path==='/api/friends/remove'&&req.method==='POST'){await social.removeFriend(me,String(data.target));noticeSocial();}
   else if(path==='/api/block'&&req.method==='POST'){await social.block(me,String(data.target),data.blocked!==false);await voice.privacyChanged(me);noticeSocial();}
   else if(path==='/api/social/nexus'&&req.method==='POST'){limiter.take('nexus-entry:'+me,8);result=await enterNexus(me);}
   else if(path==='/api/social/study'&&req.method==='POST'){
    limiter.take('study-create:'+me,8);
    const peer=peers.get(me);
    requireCondition(peer?.ws.readyState===WebSocket.OPEN&&!peer.room,'Connect and leave your current room before creating a study room.',409);
    const room=await createRoom(me,{...data,mode:'practice'},'study');
    await joinRoom(me,room.id);result={id:room.id};noticeSocial();
   }
   else if(path==='/api/social/study/invites'&&req.method==='GET')result=await studyInvites.list(me);
   else if(path==='/api/social/study/invite'&&req.method==='POST'){
    limiter.take('study-invite:'+me,5,60_000);
    const invite=await studyInvites.create(me,data.target,activeRoom(me)?.info);
    sendTo(invite.to,'socialChanged',{});result={expiresAt:invite.expiresAt};
   }
   else if(path==='/api/social/study/accept'&&req.method==='POST'){
    limiter.take('study-accept:'+me,12);
    await studyInvites.accept(me,data.id,room=>joinRoom(me,room.id,room.inviteCode));
   }
   else if(path==='/api/mastery-pass' && req.method==='GET')result=await classroom.pass(me);
   else if(path==='/api/mastery-pass' && req.method==='POST'){
    requireCondition(typeof data.badge==='string','Choose a banner.');
    result=await classroom.pass(me,data.badge);
    for(const member of (await social.party(me))?.members??[])sendTo(member.id,'socialChanged',{});
    sendTo(me,'bootstrap',await bootstrap(me));
   }
   else if(path==='/api/party/code' && req.method==='POST'){
    limiter.take('squad-code:'+me,10);result=await classroom.issue(me);noticeSocial();
   }
   else if(path==='/api/party/enter' && req.method==='POST'){
    limiter.take('squad-entry:'+me,10);await classroom.enter(me,data.code);noticeSocial();
   }
   else if(path==='/api/party/plan' && req.method==='POST'){
    result=await classroom.plan(me,data);noticeSocial();
   }
   else if(path==='/api/party/drop' && req.method==='POST')result=await launchDrop(me,data.revision);
   else if(path==='/api/party'&&req.method==='GET')result={party:await social.party(me),invitations:await social.invitations(me),publicParties:await social.publicParties(me)};
   else if(path==='/api/party/create'&&req.method==='POST'){result=await social.createParty(me,Number(data.capacity),String(data.privacy),String(data.world??'dbms'),String(data.topic??'general'));noticeSocial();}
   else if(path==='/api/party/invite'&&req.method==='POST'){await social.invite(me,String(data.target));noticeSocial();}
   else if(path==='/api/party/accept'&&req.method==='POST'){result=await social.acceptInvite(me,String(data.id));noticeSocial();}
   else if(path==='/api/party/join'&&req.method==='POST'){result=await social.joinPublicParty(me,String(data.id));noticeSocial();}
   else if(path==='/api/party/leave'&&req.method==='POST'){await social.leaveParty(me);noticeSocial();}
   else if(path==='/api/party/ready'&&req.method==='POST'){requireCondition(typeof data.ready==='boolean','Invalid ready state.');await classroom.ready(me,data.ready,data.revision);noticeSocial();}
   else if(path==='/api/rooms'&&req.method==='GET'){const rows=(await db.query("SELECT r.*,(SELECT count(*) FROM room_members m WHERE m.room_id=r.id) AS count FROM game_rooms r WHERE r.status<>'closed' ORDER BY created_at DESC LIMIT 100")).rows,party=await social.party(me);result=[] as RoomInfo[];
    for(const row of rows){const runtime=rooms.get(String(row.id));if(runtime?.info.activity==='nexus')continue;const own=row.owner===me,allowed=own||row.privacy==='public'||row.privacy==='friends'&&await friends(db,me,String(row.owner))||row.privacy==='squad'&&party?.id===row.party_id;if(allowed&&!await blocked(db,me,String(row.owner)))(result as RoomInfo[]).push({...roomFromRow(row,Number(row.count),own),activity:runtime?.info.activity});}}
   else if(path==='/api/rooms/create'&&req.method==='POST'){result=await createRoom(me,data);noticeSocial();}
   else if(path==='/api/rooms/join'&&req.method==='POST'){await joinRoom(me,String(data.id),typeof data.code==='string'?data.code:undefined);}
   else if(path==='/api/rooms/code'&&req.method==='POST'){requireCondition(typeof data.code==='string'&&data.code.length<=12,'Invalid invite code.');const row=(await db.query('SELECT id FROM game_rooms WHERE invite_code=$1 AND status<>\'closed\'',[data.code.toUpperCase()])).rows[0];requireCondition(row,'Room code not found.',404);await joinRoom(me,String(row.id),data.code.toUpperCase());}
   else if(path==='/api/party/matchmake'&&req.method==='POST'){const party=await social.party(me);requireCondition(!party?.plan,'Launch the selected squad drop or clear it in the classroom.',409);requireCondition(party&&party.leader===me&&party.members.every(p=>p.ready&&peers.has(p.id)),'All squad members must be online and ready; only the leader starts.',403);requireCondition(party.members.every(p=>!peers.get(p.id)?.room),'All teammates must leave their current rooms first.',409);const room=await createRoom(me,{...data,capacity:party.capacity,privacy:'squad'});for(const p of party.members)await joinRoom(p.id,room.id);result=room;}
   else if(path==='/api/rooms/leave'&&req.method==='POST'){await roomLeave(me);}
   else if(path==='/api/reports'&&req.method==='POST'){
    limiter.take('reports:'+me,5);requireCondition(uuid(data.target)&&typeof data.reason==='string'&&data.reason.length>=3&&data.reason.length<=500,'Choose a player and give a 3–500 character reason.');
    const peer=peers.get(me),room=rooms.get(peer?.room??''),party=await social.party(me);
    requireCondition(room?.players.has(data.target)||party?.members.some(p=>p.id===data.target)||await friends(db,me,data.target),'Report a room teammate, party member or accepted friend.',403);
    if(data.messageId!==undefined){requireCondition(uuid(data.messageId),'Invalid message.');const message=(await db.query('SELECT user_id,room_id,party_id FROM chat_messages WHERE id=$1',[data.messageId])).rows[0];requireCondition(message&&message.user_id===data.target&&(room&&message.room_id===room.info.id||party&&message.party_id===party.id),'Report a message from your current channel.',403);}
    await db.query('INSERT INTO reports(id,reporter,target,reason,message_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),me,data.target,data.reason,data.messageId??null]);
   }
   else throw new DomainError(404,'Endpoint not found.');reply(200,result);
  }catch(e){if(!(e instanceof DomainError))console.error('CodeVerse request failed:',(e as {code?:string}).code??'INTERNAL');reply(e instanceof DomainError?e.status:500,{error:e instanceof DomainError?e.message:'Server request failed.'});}
 });
 const wss=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false,handleProtocols:protocols=>protocols.has('codeverse')?'codeverse':false});
 server.on('upgrade',async(req,socket,head)=>{const origin=req.headers.origin,protocols=String(req.headers['sec-websocket-protocol']??'').split(',').map(s=>s.trim()),raw=protocols.find(s=>s!=='codeverse')??'',ticket=tickets.get(digest(raw));tickets.delete(digest(raw));
  if(req.url!=='/socket'||!origin||!allowedFrontend(origin)||!ticket||ticket.expires<now()||ticket.accessExpires<now()){socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');return;}
  try{const active=(await db.query('SELECT 1 FROM sessions WHERE id=$1 AND user_id=$2 AND access_expires>now() AND refresh_expires>now()',[ticket.identity.sessionId,ticket.identity.userId])).rows.length;
  if(!active||closing||revokedSessions.has(ticket.identity.sessionId)){socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');return;}
  if(socket.destroyed)return;
  wss.handleUpgrade(req,socket,head,ws=>{const old=peers.get(ticket.identity.userId);if(old){const previous=rooms.get(old.room??'');if(previous&&!(previous instanceof ArenaSimulation))previous.cancelRevives(ticket.identity.userId);voice.leave(ticket.identity.userId);old.ws.close(4002,'A new connection replaced this session.');}const peer:Peer={ws,identity:ticket.identity,expires:ticket.accessExpires,room:old?.room??null,alive:true,chain:Promise.resolve()};peers.set(peer.identity.userId,peer);disconnectedUsers.delete(peer.identity.userId);
   ws.on('error',()=>{});ws.on('pong',()=>peer.alive=true);send(peer,'welcome',{protocol:PROTOCOL_VERSION,userId:peer.identity.userId});
   peer.chain=peer.chain.then(async()=>{const prior=(await db.query('SELECT room_id FROM room_members WHERE user_id=$1',[peer.identity.userId])).rows[0];if(prior&&rooms.has(String(prior.room_id))){peer.room=String(prior.room_id);await rooms.get(peer.room)!.add(await profile(db,peer.identity.userId));send(peer,'roomJoined',rooms.get(peer.room)!.info);const resumed=rooms.get(peer.room);if(resumed instanceof ArenaSimulation)send(peer,'arenaCatalog',resumed.catalog());}send(peer,'bootstrap',await bootstrap(peer.identity.userId));send(peer,'chatHistory',await chatHistory(peer.identity.userId,peer.room));noticeSocial();}).catch(()=>peer.ws.close(1011,'Session initialization failed.'));
   ws.on('message',rawMessage=>{peer.chain=peer.chain.then(async()=>{requireCondition(peers.get(peer.identity.userId)===peer&&now()<peer.expires&&!revokedSessions.has(peer.identity.sessionId),'Session expired.',401);limiter.take('socket:'+peer.identity.userId,120,1000);let message:Record<string,unknown>;try{message=JSON.parse(rawMessage.toString());}catch{throw new DomainError(400,'Invalid message JSON.');}requireCondition(message&&typeof message.type==='string','Invalid message.');const type=message.type,payload=message.payload&&typeof message.payload==='object'?message.payload as Record<string,unknown>:{},id=peer.identity.userId;
    if(type==='ping'){send(peer,'pong',{at:payload.at,time:now()});return;}
    if(type==='voiceJoin'||type==='voiceSignal'||type==='voiceLeave'){
     if(type==='voiceLeave'){voice.leave(id);return;}
     try{limiter.take('voice:'+id,50,1000);if(type==='voiceJoin'){limiter.take('voice-join:'+id,6);await voice.join(id,payload.request);}else await voice.signal(id,payload);}
     catch(e){send(peer,'voiceError',{message:e instanceof DomainError?e.message:'Voice request failed.',join:type==='voiceJoin',request:uuid(payload.request)?payload.request:undefined});}
     return;
    }
    if(type==='chat'){limiter.take('chat:'+id,8,10000);const channel=payload.channel==='party'?'party':'room',text=String(payload.text??'').trim();requireCondition(text.length>0&&text.length<=240&&!/[\u0000-\u001f<>]/.test(text)&&!/(.)\1{11,}|https?:\/\/|@everyone|@here/i.test(text),'Use a short plain-text message without links, tags or spam.');const party=channel==='party'?await social.party(id):null,roomId=channel==='room'?peer.room:null;requireCondition(channel==='party'?party:roomId,'Join the chat channel first.',403);const p=await profile(db,id),entry:ChatEntry={id:randomUUID(),userId:id,username:p.username,channel,text,at:now()};await db.query('INSERT INTO chat_messages(id,user_id,room_id,party_id,text) VALUES($1,$2,$3,$4,$5)',[entry.id,id,roomId,party?.id??null,text]);for(const target of peers.values()){const member=channel==='room'?target.room===roomId:party!.members.some(m=>m.id===target.identity.userId);if(member&&!await blocked(db,id,target.identity.userId))send(target,'chat',entry);}return;}
    const room=rooms.get(peer.room??'');requireCondition(room,'Join a room first.',403);
    if(type==='inputs'){limiter.take('input-messages:'+id,30,1000);room.input(id,payload.batch);return;}
    if(type==='ready'){requireCondition(typeof payload.ready==='boolean','Invalid ready state.');room.player(id).ready=payload.ready;await db.query('UPDATE room_members SET ready=$1 WHERE user_id=$2',[payload.ready,id]);return;}
    if(room instanceof ArenaSimulation&&!['inputs','ready','quick','teamPing'].includes(type)){limiter.take('arena:'+id,type==='fire'?30:20,1000);if(type==='arenaAnswer')limiter.take('arena-answer:'+id,15);await room.action(id,type,payload);if(type==='arenaAnswer'){await learning.recordArena(id,room.info.id,String(payload.objective));send(peer,'bootstrap',await bootstrap(id));}return;}
    if(type==='startMission'){room.startMission(id);await db.query("UPDATE game_rooms SET status='active' WHERE id=$1",[room.info.id]);return;}
    if(type==='quick'||type==='teamPing'){limiter.take('quick:'+id,4,5000);requireCondition(QUICK_COMMANDS.includes(payload.text as typeof QUICK_COMMANDS[number]),'Choose a quick command.');const ping={id:randomUUID(),userId:id,position:room.player(id).body.position,text:payload.text,until:now()+5000};for(const target of peers.values())if(target.room===room.info.id&&(!(room instanceof ArenaSimulation)||room.assignments.get(target.identity.userId)===room.assignments.get(id))&&!await blocked(db,id,target.identity.userId))send(target,'teamPing',ping);return;}
    if(room instanceof NexusRoom)requireCondition(type==='emote','Learning and combat actions require leaving the Nexus.',403);
    if(['learnDBMS','puzzle','code'].includes(type))requireCondition(!(room instanceof ChampionshipRoom),'Practice solutions are locked during a Coding Arena tournament.',403);
    if(type==='learnDBMS'){limiter.take('learn:'+id,60);const result=await room.learnDBMS(id,String(payload.topic) as MissionId,payload.answer);send(peer,'learnDBMS',result);send(peer,'bootstrap',await bootstrap(id));if(result.correct)noticeSocial();return;}
    if(type==='puzzle'){limiter.take('learn:'+id,120);const result=await room.learnPuzzle(id,String(payload.topic) as TopicId,String(payload.command));send(peer,'puzzle',result);send(peer,'bootstrap',await bootstrap(id));if(result.puzzle.done)noticeSocial();return;}
    if(type==='code'){limiter.take('code:'+id,12);const result=runRestricted(payload.language,payload.source);send(peer,'codeResult',result);if(payload.submit===true){requireCondition(result.correct,'The output does not match this challenge.');if(payload.final===true){requireCondition(payload.language==='sql','Final database validation requires Restricted SQL with the matching joined records.');room.validateFinal(id,result.correct);}else {requireCondition(room.info.mode==='practice','Individual submissions use Practice rooms.');await social.reward(id,`practice:${payload.language}`,200,{output:result.output,explanation:result.explanation});}send(peer,'bootstrap',await bootstrap(id));}return;}
    if(type==='rescueAnswer'||type==='rescueTopics')limiter.take('rescue:'+id,8,5000);
    limiter.take('actions:'+id,type==='fire'?30:90,1000);await room.action(id,type,payload);if(type==='pickup'){send(peer,'bootstrap',await bootstrap(id));noticeSocial();}
   }).catch(e=>{send(peer,'error',{message:e instanceof DomainError?e.message:'Action could not be completed.',status:e instanceof DomainError?e.status:500});});});
   ws.on('close',()=>{if(closing||peers.get(peer.identity.userId)!==peer)return;void roomLeave(peer.identity.userId,true).catch(()=>{}).finally(()=>{if(peers.get(peer.identity.userId)!==peer)return;peers.delete(peer.identity.userId);disconnectedUsers.set(peer.identity.userId,now());noticeSocial();});});
  });}catch{if(!socket.destroyed)socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');}
 });
 let maintenance=false,lastTick=performance.now(),simulationDebt=0,snapshotDebt=0;const interval=setInterval(()=>{const current=performance.now(),elapsed=Math.min(.15,Math.max(0,(current-lastTick)/1000));lastTick=current;simulationDebt+=elapsed;snapshotDebt+=elapsed;while(simulationDebt>=.05){for(const room of rooms.values())if(!staging.has(room.info.id))room.tick();simulationDebt-=.05;}if(snapshotDebt>=.1){snapshotDebt%=.1;for(const peer of peers.values()){const room=rooms.get(peer.room??'');if(room?.players.has(peer.identity.userId))send(peer,'snapshot',room.snapshot(peer.identity.userId));}}
  if(!maintenance){maintenance=true;void(async()=>{for(const room of rooms.values()){const prior=room.mission.status;await room.checkCompletion();if(prior!=='complete'&&room.mission.status==='complete'){for(const peer of peers.values())if(peer.room===room.info.id)send(peer,'bootstrap',await bootstrap(peer.identity.userId));noticeSocial();}for(const [id,p] of room.players){if(p.disconnectedAt!==null&&now()-p.disconnectedAt>(config.reconnectGraceMs??30000)){if(room instanceof ArenaSimulation)room.depart(id,false);await room.persist(id);room.players.delete(id);await db.query('DELETE FROM room_members WHERE user_id=$1',[id]);await electOwner(room,id);room.reassignMissingRoles();room.emit('notice',room instanceof AdventureRoom?`${p.profile.username} disconnected. Adventure checkpoint saved; reform the squad before retrying.`:`${p.profile.username} disconnected; unfinished roles were reassigned.`);}else if(room.dirty.has(id)&&Math.floor(room.time*20)%100===0)await room.persist(id);}}
   await championships.tick();
   for(const [id,at] of disconnectedUsers)if(!peers.has(id)&&now()-at>(config.reconnectGraceMs??30000)){await social.leaveParty(id);disconnectedUsers.delete(id);noticeSocial();}
   for(const [key,t] of tickets)if(t.expires<now())tickets.delete(key);
   for(const [id,expires] of revokedSessions)if(expires<now())revokedSessions.delete(id);
  })().catch(()=>{}).finally(()=>maintenance=false);}
 },50);interval.unref();
 const heartbeat=setInterval(()=>{for(const peer of peers.values()){if(!peer.alive||now()>peer.expires){peer.ws.terminate();continue;}peer.alive=false;peer.ws.ping();}},30000);heartbeat.unref();
 return {server,db,social,rooms,peers,championships,async close(){closing=true;clearInterval(interval);clearInterval(heartbeat);for(const room of rooms.values())for(const id of room.players.keys())await room.persist(id);for(const peer of peers.values())peer.ws.terminate();await new Promise<void>(resolve=>wss.close(()=>resolve()));if(server.listening)await new Promise<void>(resolve=>server.close(()=>resolve()));await db.close();}};
}
function setRefresh(res:ServerResponse,value:string,secure:boolean){res.setHeader('Set-Cookie',`cv_refresh=${value}; HttpOnly; Path=/api; Max-Age=${value?604800:0}; SameSite=${secure?'None':'Lax'}${secure?'; Secure':''}`);}
