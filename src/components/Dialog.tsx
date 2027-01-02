import {useEffect,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';
import {input} from '../game/input';
export function Dialog({children,title,onClose,wide=false,dismissible=true,eyebrow='CODEVERSE / FIELD SYSTEMS'}:{children:ReactNode;title:string;onClose:()=>void;wide?:boolean;dismissible?:boolean;eyebrow?:string}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    input.reset();const previous=document.activeElement as HTMLElement|null,root=ref.current;root?.focus();
    function trap(e:KeyboardEvent){if(e.key!=='Tab'||!root)return;const nodes=Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),select:not(:disabled),[tabindex="0"]'));const first=nodes[0],last=nodes[nodes.length-1];if(!first)return;if(e.shiftKey&&(document.activeElement===first||document.activeElement===root)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===root)){e.preventDefault();first.focus();}}
    root?.addEventListener('keydown',trap);return()=>{root?.removeEventListener('keydown',trap);previous?.focus();input.reset();};
  },[]);
  return <div className="modal-backdrop"><div ref={ref} tabIndex={-1} className={`dialog ${wide?'dialog-wide':''}`} role="dialog" aria-modal="true" aria-label={title}><div className="dialog-header"><span className="eyebrow">{eyebrow}</span>{dismissible&&<button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20}/></button>}</div>{children}</div></div>;
}
