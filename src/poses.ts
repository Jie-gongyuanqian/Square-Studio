import { AnimationMixer, Box3, Euler, Group, Quaternion, SkinnedMesh, Vector3, type AnimationClip, type Bone, type Object3D } from 'three'

export const modelHeight=1.68
export const adjustments={
  body:['身体转向',-90,90,'°'],head:['转头看镜头',-45,45,'°'],
  lift:['抬手幅度',0,100,'%'],lean:['重心倾斜',-100,100,'%']
} as const
export type Adjustment=keyof typeof adjustments

// Directions in the T-pose frame, +Z forward. Arm X is positive outwards
// on either side. Each triple runs from shoulder to elbow, wrist and fingers.
type XYZ=[number,number,number]
type Arm=[XYZ,XYZ,XYZ]
const rest:Arm=[[.3,-1,-.1],[.12,-1,.25],[-.08,-1,.24]]
const sweep:Arm=[[.4,-.8,.5],[.2,-.4,1],[-.1,-.3,1]]
const hair:Arm=[[.49,-.56,.88],[-.23,.95,-.46],[-.22,1,-.43]]
const shade:Arm=[[.84,.61,.76],[-.72,.91,.18],[-1,.12,-.04]]
const folded:Arm=[[.33,-.88,.74],[-1,.19,.17],[-1,.37,-.45]]
const under:Arm=[[.38,-1,.62],[-1,-.12,.24],[-1,.17,-.35]]
// Leg angles are hip flexion, knee bend and lateral opening, in degrees.
function pose(name:string,yaw:number,gaze:number,tilt:number,left:XYZ,right:XYZ,
  rightArm=rest,leftArm=rest,lift=0,chin=0){
  return {name,yaw,gaze,tilt,left,right,rightArm,leftArm,lift,chin}
}
export const modelPoses={
  natural:pose('自然微侧站',18,-12,2,[9,12,3],[0,2,-2]),
  longlegs:pose('显腿长迈步',28,-19,-3,[19,4,-2],[-9,10,3],sweep,rest,24),
  lookback:pose('回头杀侧颜',45,-43,3,[5,9,6],[-1,3,-2],sweep,rest,18),
  hair:pose('单手撩发 / 托腮',-22,16,-3,[1,3,1],[10,13,5],hair,rest,90,4),
  arms:pose('抱臂酷飒',-14,12,1,[3,6,5],[0,1,5],folded,under,85,-6),
  backglance:pose('背影回眸',126,-84,4,[3,5,1],[13,14,3],sweep,rest,23,-2),
  lean:pose('微倚靠姿',-17,14,-10,[1,3,6],[12,11,10],sweep,rest,32,3),
  shade:pose('轻抬手挡光',24,-16,3,[11,12,5],[0,2,0],shade,rest,96,-7)
}
export type ModelPose=keyof typeof modelPoses
export type Posture={id:ModelPose}&Record<Adjustment,number>
export function posture(id:ModelPose='natural'):Posture{
  return {id,body:0,head:0,lift:modelPoses[id].lift,lean:0}
}
export function validPosture(p:Posture){
  return !!p&&typeof p.id==='string'&&Object.hasOwn(modelPoses,p.id)&&Object.keys(p).length===5&&
    (Object.keys(adjustments) as Adjustment[]).every(k=>{
      const [,min,max]=adjustments[k]
      return Number.isFinite(p[k])&&p[k]>=min&&p[k]<=max
    })
}
export const bodyYaw=(p:Posture)=>modelPoses[p.id].yaw+p.body
export const gaze=(p:Posture)=>Math.max(-90,Math.min(90,modelPoses[p.id].gaze+p.head))

const rad=Math.PI/180
const turn=(x:number,y:number,z:number)=>new Quaternion().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'))
function rotations(p:Posture){
  const data=modelPoses[p.id],tilt=data.tilt+p.lean*.09,look=gaze(p)
  const twist=look*.24
  const q:Record<string,Quaternion>={
    Hips:turn(0,bodyYaw(p),-tilt*.22),
    Spine:turn(0,twist*.25,tilt*.5),Spine1:turn(-2,twist*.35,tilt*.42),
    Spine2:turn(0,twist*.4,tilt*.3),Neck:turn(1,look*.36,-tilt*.28),
    Head:turn(data.chin,look*.4,-tilt*.22)
  }
  for(const side of ['Left','Right']){
    const left=side==='Left',sign=left?1:-1
    const [hip,knee,open]=left?data.left:data.right
    const roll=sign*open+tilt*.43
    q[side+'UpLeg']=turn(-hip,sign*4,roll)
    q[side+'Leg']=turn(knee,0,0)
    q[side+'Foot']=turn(hip-knee+(hip>12?-4:0),sign*3,-roll+tilt*.22)
    const arm=left?data.leftArm:data.rightArm
    const lift=p.lift/100
    const amount=arm===rest?lift*(left?.24:.68):Math.min(1.08,p.lift/Math.max(60,data.lift))
    const target=arm===rest?sweep:arm
    const [upper,lower,fingers]=target.map((v,i)=>{
      // Route the wrist in front of the chest when lifting it to the ear.
      // A straight interpolation of nearly opposite directions folds it inward.
      const dir=new Vector3(...rest[i]).lerp(new Vector3(...v),amount)
      if((arm===hair||arm===shade)&&i>0)dir.z+=Math.sin(Math.PI*Math.min(1,amount))*.9
      dir.x*=sign
      return dir.normalize()
    })
    q[side+'Shoulder']=turn(0,-sign*amount*6,sign*amount*4)
    const u=q[side+'Arm']=new Quaternion().setFromUnitVectors(new Vector3(sign,0,0),upper)
    // Convert the desired bend into the parent's moving coordinate system.
    const bend=new Quaternion().setFromUnitVectors(upper,lower).multiply(u)
    q[side+'ForeArm']=u.clone().invert().multiply(bend)
    q[side+'Hand']=bend.clone().invert().multiply(new Quaternion().setFromUnitVectors(lower,fingers)).multiply(bend)
  }
  return q
}

export function createPoseRig(scene:Object3D,clips:AnimationClip[]){
  const clip=clips.find(a=>a.name==='TPose')
  if(!clip)throw Error('缺少 TPose 基准动画')
  const mixer=new AnimationMixer(scene)
  mixer.clipAction(clip).play()
  mixer.update(0)
  const root=new Group()
  root.add(scene)
  root.updateMatrixWorld(true)
  const box=new Box3().setFromObject(root,true)
  root.scale.setScalar(modelHeight/(box.max.y-box.min.y))
  root.updateMatrixWorld(true)
  const v=new Vector3(),feet:{mesh:SkinnedMesh;indices:number[]}[]=[]
  scene.traverse(mesh=>{
    if(!(mesh instanceof SkinnedMesh))return
    // Cache only sole candidates. Sampling the undeformed geometry bounds
    // would leave the shoes floating when the hips move.
    const indices:number[]=[]
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      if(mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).y<.22)indices.push(i)
    }
    feet.push({mesh,indices})
    mesh.frustumCulled=false
  })
  if(!feet.some(f=>f.indices.length))throw Error('无法定位模特脚底')
  const joints=Object.keys(rotations(posture())).map(name=>{
    const bone=scene.getObjectByName('mixamorig'+name) as Bone
    if(!bone?.isBone)throw Error('缺少骨骼 '+name)
    const basis=bone.parent!.getWorldQuaternion(new Quaternion())
    const base=bone.quaternion.clone()
    return {name,bone,basis,base,from:base.clone(),to:base.clone()}
  })
  function target(p:Posture){
    const changes=rotations(p)
    for(const {name,bone,basis,base,from,to} of joints){
      from.copy(bone.quaternion)
      to.copy(basis).invert().multiply(changes[name]).multiply(basis).multiply(base).normalize()
    }
  }
  function sample(t:number){
    for(const {bone,from,to} of joints)bone.quaternion.slerpQuaternions(from,to,t)
    root.updateMatrixWorld(true)
    let min=Infinity
    for(const {mesh,indices} of feet){
      for(const i of indices)min=Math.min(min,mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).y)
      // The bind-pose bounds are stale after a bend. Recompute on the next pick.
      Object.assign(mesh,{boundingBox:null,boundingSphere:null})
    }
    root.position.y-=min
    root.updateMatrixWorld(true)
  }
  return {root,target,sample}
}
