import {create} from 'zustand';
import type {RescueView} from '../game/learning/rescue';
import {realtime} from './client';

const key='codeverse-rescue-priority-v1';
export function optedIn() {
  try{return localStorage.getItem(key)==='yes';}catch{return false;}
}

async function shareTopics() {
  const room=realtime.room;
  if(!room||!['combat','coop','adventure'].includes(room.mode)||!optedIn())return;
  try {
    const {rescueTopics}=await import('../components/learning/notebook');
    const ids=await rescueTopics();
    if(optedIn()&&realtime.room?.id===room.id)realtime.send('rescueTopics',{ids});
  }catch{/* Optional local data must never block the ordinary revive. */}
}

export function setPriority(enabled:boolean) {
  try{localStorage.setItem(key,enabled?'yes':'no');}catch{return false;}
  if(enabled)void shareTopics();
  else if(realtime.room&&['combat','coop','adventure'].includes(realtime.room.mode))realtime.send('rescueTopics',{ids:[]});
  return true;
}

export const useRescue=create<{view:RescueView|null;open:boolean}>(()=>({view:null,open:false}));
realtime.on((type,payload)=>{
  if(type==='roomJoined'||type==='leftRoom'||(type==='status'&&payload!=='connected')){
    useRescue.setState({view:null,open:false});
    if(type==='roomJoined')void shareTopics();
  }
  if(type!=='rescue')return;
  const view=payload as RescueView|null;
  useRescue.setState({view,open:!!view&&(view.phase===view.role||view.phase==='done')});
  if(view?.reviewed&&optedIn()){
    void import('../components/learning/notebook').then(async book=>{
      if(optedIn())await book.recordTransfer(view.concept);
      await shareTopics();
    }).catch(()=>{/* Account evidence is independent of browser storage. */});
  }
});
