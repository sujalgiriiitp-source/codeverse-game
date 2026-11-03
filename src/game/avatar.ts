import {Box3,Vector3,type Object3D} from 'three';

export function avatarPlacement(object:Object3D,height=2.15){
  // A cloned skeleton starts with stale world matrices. Update every bone before
  // measuring skinned bounds, otherwise a Z-up model is sized from its depth.
  object.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(object);
  const scale=height/bounds.getSize(new Vector3()).y;
  return {scale,offset:-bounds.min.y*scale};
}
