import * as T from 'three'
import { usesKelvin,type Category,type Light } from './state'

export function lampColor(l:Light,category:Category){
  const color=new T.Color(l.gelHex)
  if(!usesKelvin(l,category))return color
  const warm=l.kelvin<=5600
  return color.lerp(new T.Color(warm?0xffa75b:0xc4deff),Math.abs(l.kelvin-5600)/(warm?2900:900))
}

export const beamLayer=1
export function makeBeam(){
  const group=new T.Group()
  group.userData.ignore=true
  // Open cone with its tip at the lamp and its local +Z axis pointing at the target.
  const shape=new T.ConeGeometry(1,1,48,1,true).rotateX(-Math.PI/2).translate(0,0,.5)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color()},strength:{value:0},cinematic:{value:false}},
    vertexShader:`
      varying float distanceAlong;
      varying float facing;
      void main(){
        distanceAlong=position.z;
        vec3 eye=normalize(-(modelViewMatrix*vec4(position,1.)).xyz);
        facing=dot(normalize(normalMatrix*normal),eye);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float distanceAlong;
      varying float facing;
      uniform vec3 tint;
      uniform float strength;
      uniform bool cinematic;
      void main(){
        float fade=1.-smoothstep(.08,1.,distanceAlong);
        if(cinematic)fade*=smoothstep(.0,.68,abs(facing));
        gl_FragColor=vec4(tint,strength*fade);
      }`
  })
  const cone=new T.Mesh(shape,material)
  const axis=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,1)]),
    new T.LineDashedMaterial({dashSize:.036,gapSize:.02,transparent:true,opacity:.74,depthWrite:false,toneMapped:false}))
  axis.computeLineDistances()
  group.add(cone,axis)
  group.traverse(child=>child.layers.set(beamLayer))
  function place(start:T.Vector3,target:T.Vector3,mod:number,color:T.Color,amount:number,enabled:boolean,cinematic=false){
    axis.visible=!cinematic
    const length=start.distanceTo(target)
    group.visible=enabled&&amount>0&&length>.001
    if(!group.visible)return
    const radius=length*[.62,.42,.19][mod]
    group.position.copy(start);group.lookAt(target);group.scale.set(radius,radius,length)
    material.uniforms.tint.value.copy(color).convertLinearToSRGB()
    material.uniforms.cinematic.value=cinematic
    material.uniforms.strength.value=(cinematic?.23:.105)*amount
    axis.material.color.copy(color)
  }
  return {group,place}
}
