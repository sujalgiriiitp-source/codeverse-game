/** Bounded in-memory SELECT interpreter. No application SQL connection or dynamic code. */
export type Cell=string|number|null;
export type Tables=Record<string,Record<string,Cell>[]>;
export class EvaluationError extends Error {constructor(message:string,public kind:'Compile Error'|'Runtime Error'='Compile Error'){super(message);}}
function check(v:unknown,message:string):asserts v {if(!v)throw new EvaluationError(message);}
type Token={value:string;quoted:boolean};
function tokenize(source:string):Token[]{
 check(typeof source==='string'&&source.length<=4000,'SQL is limited to 4,000 characters.');
 const out:Token[]=[];let rest=source.trim();
 while(rest){const m=/^(?:\s+|('(?:[^']|'')*')|([A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?|>=|<=|<>|!=|[.,()*=<>;-]))/.exec(rest);check(m,'Unsupported SQL character or comment.');rest=rest.slice(m[0].length);if(m[1])out.push({value:m[1].slice(1,-1).replace(/''/g,"'"),quoted:true});else if(m[2])out.push({value:m[2].toLowerCase(),quoted:false});check(out.length<=256,'SQL token budget exceeded.');}
 if(out.at(-1)?.value===';')out.pop();check(!out.some(t=>!t.quoted&&t.value===';'),'Only one SELECT statement is allowed.');return out;
}
type Expr={column?:string;literal?:Cell;aggregate?:string;arg?:string;alias?:string};
type Bound={alias:string;row:Record<string,Cell>};type Joined=Bound[];
export function selectSQL(source:string,tables:Tables):{columns:string[];rows:Cell[][]}{
 const tokens=tokenize(source);let at=0,work=0;
 const tick=()=>{if(++work>20000)throw new EvaluationError('Query operation budget exceeded.','Runtime Error');};
 const peek=()=>tokens[at]?.value;
 const take=(value:string)=>{if(!tokens[at]?.quoted&&peek()===value){at++;return true;}return false;};
 const need=(value:string)=>check(take(value),'Expected '+value.toUpperCase()+'.');
 const identifier=()=>{const t=tokens[at++];check(t&&!t.quoted&&/^[a-z_][a-z0-9_]*$/.test(t.value),'Expected an identifier.');check(!['select','from','where','group','by','order','limit','join','inner','on','union','insert','delete','update','drop','create','as','and','or','having'].includes(t.value),'Expected a table or column name.');return t.value;};
 const column=()=>{let n=identifier();if(take('.'))n+='.'+identifier();return n;};
 const expression=():Expr=>{const name=peek();check(name,'Expected a column.');if(['count','sum','avg','min','max'].includes(name)){at++;need('(');const arg=take('*')?'*':column();need(')');check(arg!=='*'||name==='count','Only COUNT supports *.');return {aggregate:name,arg};}return {column:column()};};
 need('select');const distinct=take('distinct'),projections:Expr[]=[];
 do{const e=expression();if(take('as'))e.alias=identifier();projections.push(e);check(projections.length<=8,'Select at most eight columns.');}while(take(','));need('from');
 const bindings=new Map<string,string>();
 const table=()=>{const name=identifier();check(Object.hasOwn(tables,name),'Only the displayed sample tables are available.');const rows=tables[name];check(rows.length<=64,'Sample table row budget exceeded.');const alias=take('as')?identifier():peek()&&/^[a-z_][a-z0-9_]*$/.test(peek()!)&&!['inner','join','where','group','order','limit'].includes(peek()!)?identifier():name;check(!bindings.has(alias),'Table aliases must be unique.');bindings.set(alias,name);return {alias,rows};};
 const first=table();let rows:Joined[]=first.rows.map(row=>[{alias:first.alias,row}]);
 const resolve=(row:Joined,name:string):Cell=>{tick();const parts=name.split('.'),hits=row.filter(b=>parts.length===2?b.alias===parts[0]&&Object.hasOwn(b.row,parts[1]):Object.hasOwn(b.row,name));check(hits.length===1,hits.length?'Ambiguous column; use its table alias.':'Unknown column '+name+'.');return hits[0].row[parts.at(-1)!];};
 if(peek()==='inner'||peek()==='join'){take('inner');need('join');const second=table();need('on');const left=column();need('=');const right=column();rows=rows.flatMap(a=>second.rows.map(row=>[...a,{alias:second.alias,row}])).filter(row=>{tick();const a=resolve(row,left),b=resolve(row,right);return a!==null&&b!==null&&a===b;});}
 if(take('where')){const conditions:{column:string;op:string;value:Cell}[]=[];do{const name=column(),op=tokens[at++]?.value;check(op&&['=','!=','<>','<','>','<=','>='].includes(op),'Use a supported comparison.');const t=tokens[at++];check(t&&(t.quoted||/^\d+(\.\d+)?$/.test(t.value)),'Compare against a string or nonnegative numeric literal.');conditions.push({column:name,op,value:t.quoted?t.value:Number(t.value)});}while(take('and'));
  rows=rows.filter(row=>conditions.every(c=>{const v=resolve(row,c.column),n=c.value;if(v===null||n===null)return false;if(c.op==='=')return v===n;if(c.op==='!='||c.op==='<>')return v!==n;check(typeof v===typeof n,'Comparison types must match.');return c.op==='>'?v>n:c.op==='<'?v<n:c.op==='>='?v>=n:v<=n;}));}
 const group:string[]=[];if(take('group')){need('by');do{group.push(column());}while(take(','));}
 // Validate identifiers even when a WHERE clause produces no rows.
 const shape:Joined[]=[...bindings.entries()].map(([alias,name])=>({alias,row:tables[name][0]??{}})).length?[[...bindings.entries()].map(([alias,name])=>({alias,row:tables[name][0]??{}}))]:[];
 for(const e of projections)if(e.column)resolve(shape[0],e.column);else if(e.arg!=='*')resolve(shape[0],e.arg!);
 for(const g of group)resolve(shape[0],g);
 const aggregate=projections.some(e=>e.aggregate);if(group.length||aggregate)for(const e of projections)check(!!e.aggregate||group.includes(e.column!),'Non-aggregate selected columns must be in GROUP BY.');
 const groups=new Map<string,Joined[]>();if(group.length){for(const row of rows){const key=JSON.stringify(group.map(g=>resolve(row,g)));groups.set(key,[...(groups.get(key)??[]),row]);}}else if(aggregate)groups.set('all',rows);else rows.forEach((row,i)=>groups.set(String(i),[row]));
 let output:Cell[][]=[...groups.values()].map(members=>projections.map(e=>{tick();if(e.column)return resolve(members[0],e.column);const values=e.arg==='*'?members.map(()=>1):members.map(row=>resolve(row,e.arg!)).filter(v=>v!==null);if(e.aggregate==='count')return values.length;if(!values.length)return null;check(values.every(v=>typeof v==='number'),'This introductory aggregate requires numeric values.');const nums=values as number[];return e.aggregate==='sum'?nums.reduce((a,b)=>a+b,0):e.aggregate==='avg'?nums.reduce((a,b)=>a+b,0)/nums.length:e.aggregate==='min'?Math.min(...nums):Math.max(...nums);}));
 const columns=projections.map(e=>e.alias??e.column?.split('.').at(-1)??e.aggregate!);
 if(distinct)output=[...new Map(output.map(row=>[JSON.stringify(row),row])).values()];
 if(take('order')){need('by');const key=column(),indices=projections.flatMap((e,i)=>columns[i]===key||e.column===key?[i]:[]);check(indices.length===1,'ORDER BY must name one unambiguous selected column or alias.');const i=indices[0],desc=take('desc');if(!desc)take('asc');output.sort((a,b)=>{const x=a[i],y=b[i];return (x===y?0:x===null?-1:y===null?1:x<y?-1:1)*(desc?-1:1);});}
 if(take('limit')){const n=tokens[at++]?.value;check(n&&/^\d+$/.test(n)&&Number(n)<=100,'LIMIT must be 0–100.');output=output.slice(0,Number(n));}
 check(at===tokens.length,'Unsupported SQL syntax. Only SELECT, one INNER JOIN, WHERE/AND, GROUP BY, ORDER BY and LIMIT are supported.');check(output.length<=100&&JSON.stringify(output).length<=12000,'Result size budget exceeded.');return {columns,rows:output};
}
export const equivalentRows=(a:unknown,b:unknown)=>JSON.stringify((a as unknown[]).map(v=>JSON.stringify(v)).sort())===JSON.stringify((b as unknown[]).map(v=>JSON.stringify(v)).sort());
