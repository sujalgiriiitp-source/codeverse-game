import {rescuePairs} from '../server/learning/rescue-catalog';
import {curriculum} from '../src/game/curriculum';
const count=curriculum.ordered.reduce((sum,e)=>sum+e.node.items.length,0);
console.log('Validated',curriculum.packs.length,'packs,',curriculum.ordered.length,'concepts and',count,'questions.');
console.log('Validated',rescuePairs.size,'teach-back pairs.');
