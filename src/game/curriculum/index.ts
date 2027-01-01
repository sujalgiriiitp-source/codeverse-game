import dbms from './packs/dbms.json' with {type:'json'};
import {landmarks} from './landmarks';
import {compileCurriculum} from './schema';

// Explicit data manifest works in Vite, Node and the bundled server.
export const curriculum=compileCurriculum([dbms],landmarks);
