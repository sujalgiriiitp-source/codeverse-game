import {create} from 'zustand';
import {curriculum} from '../../game/curriculum';
import {openNotebook} from '../../game/curriculum/cards';

export const book=openNotebook(curriculum,()=>localStorage);
export const useCards=create(()=>book.current);
