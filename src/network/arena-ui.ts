import {create} from 'zustand';
export const useArenaView=create<{lobby:boolean;terminal:string|null;map:boolean}>()(()=>({lobby:false,terminal:null,map:false}));
