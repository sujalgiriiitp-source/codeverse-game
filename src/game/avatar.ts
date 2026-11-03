import {Box3,Vector3,type Object3D} from 'three';

export function avatarPlacement(object:Object3D,height=2.15){
  // A cloned skeleton starts with stale world matrices. Update every bone before
  // measuring skinned bounds, otherwise a Z-up model is sized from its depth.
  object.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(object);
  const scale=height/bounds.getSize(new Vector3()).y;
  return {scale,offset:-bounds.min.y*scale};
}
export function actionPose({time,shotAt,hurtAt,pickupAt,knockedAt=-100,revivedAt,status,victory,victoryTime=time}:{time:number;shotAt:number;hurtAt:number;pickupAt:number;knockedAt?:number;revivedAt:number;status:string;victory:boolean;victoryTime?:number}){
  const pickup=Math.max(0,1-(time-pickupAt)/.6),recoil=Math.max(0,1-(time-shotAt)/.16),hurt=Math.max(0,1-(time-hurtAt)/.25);
  const recovering=Math.max(0,1-(time-revivedAt)/1),down=status!=='alive'?Math.min(1,Math.max(0,(time-knockedAt)/.45)):recovering;
  const wave=victory?Math.sin(victoryTime*4)*.18:0;
  return {lean:pickup*.3+hurt*.12,roll:-down*1.25,height:down*.38,rightArm:victory?-1.8+wave:.3+recoil*.2,leftArm:victory?1.8+wave:-.35,flash:hurt};
}
