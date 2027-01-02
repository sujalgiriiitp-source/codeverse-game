import {create} from 'zustand';
export const useArenaView=create<{lobby:boolean;terminal:string|null}>()(()=>({lobby:false,terminal:null}));
