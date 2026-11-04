import {requireCondition} from './db';
/** Intentionally restricted grammars. No eval, child process, raw SQL, JS or Python execution. */
export function runRestricted(language:unknown,source:unknown){
 requireCondition(typeof source==='string'&&source.length>0&&source.length<=2000,'Source must be 1–2000 characters.');
 if(language==='sql'){
  requireCondition(!/[;\-#]/.test(source),'One read-only SELECT in the documented grammar is supported.');
  const m=source.trim().match(/^SELECT\s+(s\.name\s*,\s*m\.score|\*)\s+FROM\s+students\s+s\s+INNER\s+JOIN\s+marks\s+m\s+ON\s+s\.id\s*=\s*m\.student_id(?:\s+WHERE\s+m\.score\s*>=\s*(\d{1,3}))?\s*$/i);
  requireCondition(m,'Use SELECT s.name, m.score FROM students s INNER JOIN marks m ON s.id = m.student_id, optionally WHERE m.score >= N.');
  const students=[{id:1,name:'Asha'},{id:2,name:'Kabir'}],marks=[{student_id:1,score:92},{student_id:3,score:85}],minimum=m[2]?Number(m[2]):0;
  const rows=students.flatMap(s=>marks.filter(x=>x.student_id===s.id&&x.score>=minimum).map(x=>({name:s.name,score:x.score})));
  return {output:JSON.stringify(rows),correct:rows.length===1&&rows[0].name==='Asha'&&rows[0].score===92,explanation:'INNER JOIN keeps matching student IDs. Only ID 1 exists in both tables.'};
 }
 requireCondition(language==='steps','Choose Restricted SQL or Algorithm Steps.');
 const m=source.trim().match(/^SORT\s+ASC\s+((?:-?\d{1,4}\s*){1,32})$/i);requireCondition(m,'Algorithm Steps grammar: SORT ASC 4 1 3 2 (at most 32 bounded integers).');
 const values=m[1].trim().split(/\s+/).map(Number),sorted=[...values].sort((a,b)=>a-b);
 return {output:JSON.stringify(sorted),correct:JSON.stringify(values)==='[4,1,3,2]',explanation:'Ascending order places each value before larger values. This restricted command processes the supplied finite sequence.'};
}
