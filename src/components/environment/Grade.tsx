import {useEffect,useMemo} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {DepthTexture,HalfFloatType,Matrix4,ShaderMaterial,Vector2,WebGLRenderTarget} from 'three';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';
import {useCameraPreferences} from '../../game/camera';
import {useGraphics} from '../../game/graphicsSettings';
import {effects} from '../../game/environment';
import {useGame} from '../../game/store';

// One linear-light HDR scene and one resolve. Depth reconstruction gives the
// previous pixel of a static world point. Never accumulate frame history.
const resolve=`
  varying vec2 coord;
  uniform sampler2D frame, depth;
  uniform vec2 pixel;
  uniform mat4 inverseVP,previousVP;
  uniform bool moving,thermal;
  uniform float timeOfDay,elapsed;
  vec3 glow(vec2 offset){
    vec3 col=texture2D(frame,coord+pixel*offset).rgb;
    return max(vec3(0.),col-vec3(1.16));
  }
  void main(){
    float z=texture2D(depth,coord).r;
    vec4 world=inverseVP*vec4(2.*vec3(coord,z)-1.,1.);
    world/=max(.00001,world.w);
    vec2 uv=coord;
    if(thermal){
      // Restrict refractive distortion to the upper exhaust band of the data center.
      float zone=1.-smoothstep(3.5,5.2,length(world.xz-vec2(23.,-4.)));
      float plume=smoothstep(5.6,8.0,world.y)*(1.-smoothstep(9.,12.,world.y));
      uv.x+=pixel.x*zone*plume*sin(world.y*22.-elapsed*3.+world.z)*1.28;
    }
    vec3 hdr=texture2D(frame,uv).rgb;
    if(moving&&z<.99999){
      vec4 then=previousVP*world;
      vec2 motion=(then.xy/max(then.w,.001)*.5+.5-uv)*.33;
      motion*=min(1.,6./max(.001,length(motion/pixel)));
      float total=1.;
      for(int i=1;i<=4;i++){
        vec2 at=uv+motion*(float(i)*.25);
        float weight=1.-smoothstep(.0008,.003,abs(texture2D(depth,at).r-z));
        hdr+=weight*texture2D(frame,at).rgb;
        total+=weight;
      }
      hdr/=total;
    }
    vec3 bloom=glow(vec2(2.,0.))+glow(vec2(-2.,0.))+glow(vec2(0.,2.))+glow(vec2(0.,-2.));
    bloom+=.45*(glow(vec2(4.,4.))+glow(vec2(-4.,4.))+glow(vec2(4.,-4.))+glow(vec2(-4.,-4.)));
    vec3 balance=mix(vec3(.91,.99,1.13),vec3(1.055,1.012,.956),timeOfDay);
    vec3 color=hdr*balance+.031*min(bloom,vec3(6.));
    float luma=dot(color,vec3(.2126,.7152,.0722));
    gl_FragColor=vec4(mix(vec3(luma),color,1.036),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function pipeline(){
  const target=new WebGLRenderTarget(1,1,{type:HalfFloatType,depthTexture:new DepthTexture(1,1)});
  const current=new Matrix4();
  const uniforms={
    frame:{value:target.texture},depth:{value:target.depthTexture},previousVP:{value:new Matrix4()},
    inverseVP:{value:new Matrix4()},pixel:{value:new Vector2()},timeOfDay:{value:1},
    moving:{value:false},thermal:{value:false},elapsed:{value:0}
  };
  const material=new ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:resolve});
  const quad=new FullScreenQuad(material);
  return {target,current,quad,uniforms,valid:false,dispose(){target.dispose();material.dispose();quad.dispose();}};
}

function Resolve({city,thermal,blur}:{city:boolean;thermal:boolean;blur:boolean}){
  const pass=useMemo(pipeline,[]);
  useEffect(()=>()=>pass.dispose(),[pass]);
  useFrame(({gl,scene,camera,clock},dt)=>{
    const {target,current,uniforms,quad}=pass;
    const width=gl.domElement.width,height=gl.domElement.height;
    if(!width||!height)return;
    if(target.width!==width||target.height!==height){
      target.setSize(width,height);
      pass.valid=false;
    }
    camera.updateMatrixWorld();
    current.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    uniforms.pixel.value.set(1/width,1/height);
    uniforms.elapsed.value=clock.elapsedTime;
    uniforms.thermal.value=city&&thermal;
    uniforms.timeOfDay.value=city?Math.max(0,Math.min(1,(scene.backgroundIntensity-.06)/.64)):.46;
    const game=useGame.getState();
    uniforms.moving.value=blur&&pass.valid&&dt<.12&&!current.equals(uniforms.previousVP.value)
      &&!game.paused&&!game.panel&&!game.activeChallenge&&!game.activePuzzle;
    uniforms.inverseVP.value.copy(current).invert();
    gl.setRenderTarget(target);
    try{gl.render(scene,camera);}finally{gl.setRenderTarget(null);}
    quad.render(gl);
    uniforms.previousVP.value.copy(current);
    pass.valid=true;
  },1);
  return null;
}

export function Grade({city}:{city:boolean}){
  const tier=useGraphics(s=>s.quality),blur=useGraphics(s=>s.blur);
  const still=useCameraPreferences(s=>s.reducedMotion);
  const capable=useThree(s=>s.gl.extensions.has('EXT_color_buffer_float'));
  const fx=effects(tier,still,blur,capable);
  return fx.post?<Resolve city={city} thermal={tier==='ultra'&&!still} blur={fx.blur}/>:null;
}
