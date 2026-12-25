import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { solid } from './subjects'
import { dims, type Studio } from './state'

export function makeProps(){
  const groups=[new T.Group(),new T.Group(),new T.Group()]
  groups.forEach((g,i)=>g.userData.pick=6+i)
  const [back,front,steps]=groups
  const matte=(color:number)=>new T.MeshStandardMaterial({color,roughness:.82})
  const chalk=matte(0xbeb4a6),sand=matte(0x887768),dark=matte(0x252329)
  const arch=new T.Shape()
  arch.moveTo(-.52,0);arch.lineTo(-.52,1.03)
  arch.absarc(0,1.03,.52,Math.PI,0,true)
  arch.lineTo(.52,0);arch.lineTo(.32,0);arch.lineTo(.32,1.03)
  arch.absarc(0,1.03,.32,0,Math.PI,false)
  arch.lineTo(-.32,0);arch.closePath()
  back.add(solid(new T.ExtrudeGeometry(arch,{depth:.16,curveSegments:48,bevelSegments:3,bevelThickness:.008,bevelSize:.008}),chalk))
  const column=solid(new T.CylinderGeometry(.135,.14,.72,64),sand)
  column.position.set(.39,.36,.26);back.add(column)
  back.rotation.y=-.16
  function block(g:T.Group,w:number,h:number,d:number,x:number,z:number,m:T.Material){
    const o=solid(new RoundedBoxGeometry(w,h,d,3,.009),m)
    o.position.set(x,h/2,z);g.add(o)
  }
  for(let i=0;i<3;i++)block(front,.06,1.8,.12,i*.104,0,dark)
  front.rotation.y=-.38
  block(steps,.34,.43,.39,0,0,chalk)
  block(steps,.42,.25,.43,-.15,.4,sand)
  steps.rotation.y=-.25
  return groups
}
// Offsets are in subject heights, independent of the view and the diagram scale.
export function propOrigin(s:Studio,i:number){
  const product=s.subjectSize==='small'
  const [x,z]=[[.43,-.86],[product?.54:.33,product?1.01:.66],[product?.76:.48,-.05]][i]
  return new T.Vector3(x,0,z).multiplyScalar(dims[s.subjectSize].height).add(new T.Vector3(0,0,s.subjectZ))
}
