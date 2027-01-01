import {useEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {Matrix4,PlaneGeometry,ShaderMaterial,type Texture} from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {useGraphics} from '../../game/graphicsSettings';
import {profiles} from '../../game/environment';

// The blue channel is the actual film coverage of the asphalt material.
// Only the road gets a mirrored view. No recursive probes or MSAA targets.
function roadMirror(size:number,mask:Texture,normal:Texture){
  const mesh=new Reflector(new PlaneGeometry(9,53),{
    textureWidth:size,textureHeight:size,multisample:0,clipBias:.002,
    shader:{
      name:'RainFilm',
      uniforms:{tDiffuse:{value:null},color:{value:null},textureMatrix:{value:null},
        coverage:{value:null},grain:{value:null}},
      vertexShader:`
        uniform mat4 textureMatrix;
        varying vec4 reflection;
        varying vec2 tile;
        varying vec3 eye;
        void main(){
          vec4 world=modelMatrix*vec4(position,1.);
          reflection=textureMatrix*vec4(position,1.);
          tile=uv*vec2(9.,53.)/6.;
          eye=cameraPosition-world.xyz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        uniform sampler2D tDiffuse,coverage,grain;
        varying vec4 reflection;
        varying vec2 tile;
        varying vec3 eye;
        void main(){
          float film=texture2D(coverage,tile).b;
          if(film<.04||reflection.w<=0.)discard;
          vec2 ripple=texture2D(grain,tile*1.93).xy-.5;
          vec2 uv=reflection.xy/reflection.w+ripple*.024;
          float fresnel=.08+.65*pow(1.-abs(normalize(eye).y),3.);
          vec3 reflected=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
          gl_FragColor=vec4(reflected,film*fresnel*(1.-smoothstep(17.,30.,length(eye))));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  const mat=mesh.material as ShaderMaterial;
  mat.uniforms.coverage.value=mask;
  mat.uniforms.grain.value=normal;
  mat.transparent=true;
  mat.depthWrite=false;
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(0,.019,-4);
  const reflect=mesh.onBeforeRender;
  let last=-Infinity;
  const previous=new Matrix4(),projection=new Matrix4();
  mesh.onBeforeRender=(renderer,scene,camera,geometry,material,group)=>{
    const now=performance.now();
    const still=previous.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix);
    if(now-last<(still?650:1000/(size>256?30:15)))return;
    previous.copy(camera.matrixWorld);
    projection.copy(camera.projectionMatrix);
    last=now;
    reflect.call(mesh,renderer,scene,camera,geometry,material,group);
  };
  return mesh;
}

export function Wet({mask,normal}:{mask:Texture;normal:Texture}){
  const size=useGraphics(s=>profiles[s.quality].mirror);
  const capable=useThree(s=>s.gl.extensions.has('EXT_color_buffer_float'));
  const mesh=useMemo(()=>size&&capable?roadMirror(size,mask,normal):null,[size,capable,mask,normal]);
  useEffect(()=>()=>{mesh?.geometry.dispose();mesh?.dispose();},[mesh]);
  return mesh?<primitive object={mesh}/>:null;
}
