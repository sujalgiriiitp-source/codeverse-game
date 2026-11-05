import {EvaluationError} from './sql';
/** Safe Flow is a bounded DSL, not JavaScript or Python. */
export function runFlow(source:string,input:number[]):number|number[]{
 if(typeof source!=='string'||source.length>2000||input.length>64)throw new EvaluationError('Flow input exceeds its budget.');
 const steps=source.trim().toUpperCase().split('|').map(s=>s.trim());if(steps.shift()!=='INPUT'||steps.length<1||steps.length>12)throw new EvaluationError('Start with INPUT and use 1–12 pipe operations.');
 let values=[...input],result:number|undefined;
 for(const [i,s] of steps.entries()){const m=/^(FILTER_EVEN|FILTER_GT|MAP_ADD|MAP_MUL|SORT_ASC|REVERSE|UNIQUE|TAKE|SUM|COUNT|MIN|MAX)(?: (-?\d+))?$/.exec(s);if(!m||result!==undefined)throw new EvaluationError('Unknown operation or an operation after the scalar result.');const op=m[1],n=m[2]===undefined?undefined:Number(m[2]);
  const needs=['FILTER_GT','MAP_ADD','MAP_MUL','TAKE'].includes(op);if(needs!==(n!==undefined)||n!==undefined&&(!Number.isInteger(n)||Math.abs(n)>1000)||op==='TAKE'&&n!<0)throw new EvaluationError('Use a bounded integer only for FILTER_GT, MAP_ADD, MAP_MUL and TAKE.');
  if(op==='FILTER_EVEN')values=values.filter(v=>v%2===0);if(op==='FILTER_GT')values=values.filter(v=>v>n!);if(op==='MAP_ADD')values=values.map(v=>v+n!);if(op==='MAP_MUL')values=values.map(v=>v*n!);if(op==='SORT_ASC')values.sort((a,b)=>a-b);if(op==='REVERSE')values.reverse();if(op==='UNIQUE')values=[...new Set(values)];if(op==='TAKE')values=values.slice(0,n);
  if(['SUM','COUNT','MIN','MAX'].includes(op)){if(i!==steps.length-1)throw new EvaluationError('A scalar reduction must be last.');if((op==='MIN'||op==='MAX')&&!values.length)throw new EvaluationError('Cannot reduce an empty sequence with MIN/MAX.','Runtime Error');result=op==='SUM'?values.reduce((a,b)=>a+b,0):op==='COUNT'?values.length:op==='MIN'?Math.min(...values):Math.max(...values);}
  if(values.some(v=>!Number.isFinite(v)||Math.abs(v)>1e9)||result!==undefined&&(!Number.isFinite(result)||Math.abs(result)>1e9))throw new EvaluationError('Numeric range budget exceeded.','Runtime Error');
 }
 return result??values;
}
