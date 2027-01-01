import {create} from 'zustand';
import type {Entry} from '../../game/curriculum/schema';

// Tracking is ephemeral. Only collected cards are saved.
export const useField=create<{target:Entry|null;request:number}>(()=>({target:null,request:0}));
