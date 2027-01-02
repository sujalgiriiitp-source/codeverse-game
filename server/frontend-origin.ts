// Preview origins must belong to this project and Vercel team, never arbitrary *.vercel.app.
const codeversePreview=/^https:\/\/codeverse-game-[a-z0-9]+(?:-[a-z0-9]+)*-sujalgiriiitp-sources-projects\.vercel\.app$/;
export function frontendOriginAllowed(origin:string|undefined,configured:string[],privatePreview:boolean):boolean{
  return !!origin&&(configured.includes(origin)||(privatePreview&&codeversePreview.test(origin)));
}
