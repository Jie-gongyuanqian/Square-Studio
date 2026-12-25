import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { type Modifier } from './state'

// A fixed studio reflection gives black hardware a readable silhouette even with every flash muted.
function metal(strength:number){
  const tex=document.createElement('canvas');tex.width=tex.height=128
  const c=tex.getContext('2d')!,g=c.createLinearGradient(0,0,100,130)
  for(const [k,n] of [[0,145],[.22,68],[.33,85],[.39,42],[.51,34],[.66,21],[.8,67],[1,19]]){
    const a=n*strength;g.addColorStop(k,'rgb('+[a,a,a*1.035]+')')
  }
  c.fillStyle=g;c.fillRect(0,0,128,128)
  const strip=c.createRadialGradient(28,27,0,28,27,34)
  strip.addColorStop(0,'rgba(255,255,255,'+.5*strength+')');strip.addColorStop(1,'rgba(255,255,255,0)')
  c.fillStyle=strip;c.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace
  return new T.MeshMatcapMaterial({matcap:map,toneMapped:false})
}
const black=metal(.63),graphite=metal(.94),silver=metal(1.78),fabric=metal(.48)
const lineMat=(color:number,opacity:number)=>new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false})
const orange=new T.MeshBasicMaterial({color:0xe5782e,toneMapped:false})
const mesh=(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{
  const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
}
function box(p:T.Object3D,w:number,h:number,d:number,m:T.Material,x=0,y=0,z=0,r=.002){
  return mesh(p,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
}
function tube(p:T.Object3D,r:number,h:number,m:T.Material,x=0,y=0,z=0,horiz=false,r2=r){
  const o=mesh(p,new T.CylinderGeometry(r,r2,h,32),m,x,y,z)
  if(horiz)o.rotation.x=Math.PI/2
  return o
}
const unitY=new T.Vector3(0,1,0)
function contact(p:T.Object3D,radius:number,z:number,strength:number){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:strength}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform float strength;
      void main(){gl_FragColor=vec4(0.,0.,0.,strength*pow(max(1.-2.*length(coord),0.),2.));}`
  })
  const o=mesh(p,new T.PlaneGeometry(radius*2,radius*2),material,0,.0015,z)
  o.rotation.x=-Math.PI/2;o.userData.ignore=true
}
function rod(p:T.Object3D,v:T.Vector3,w:T.Vector3,r:number,m:T.Material){
  const o=tube(p,r,v.distanceTo(w),m)
  o.position.lerpVectors(v,w,.5);o.quaternion.setFromUnitVectors(unitY,w.clone().sub(v).normalize())
}
export function lines(p:T.Object3D,pts:number[],color:number,opacity:number){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  const o=new T.LineSegments(geo,lineMat(color,opacity));p.add(o);return o
}
function tripod(camera:boolean){
  const group=new T.Group()
  const shaft=new T.Group();group.add(shaft)
  contact(group,camera?.32:.29,0,.42)
  tube(shaft,.009,1,graphite,0,.5)
  tube(shaft,.012,.48,black,0,.24)
  for(const y of [.12,.48,.78,.97]){
    tube(shaft,.016,.028,black,0,y)
    tube(shaft,.015,.006,silver,0,y+.014)
    box(shaft,.024,.013,.014,graphite,.015,y)
  }
  const legs=new T.Group();group.add(legs)
  const boom=tube(group,.009,1,graphite);boom.rotation.z=Math.PI/2
  for(let i=0;i<3;i++){
    const leg=new T.Group();legs.add(leg);leg.rotation.y=(i+.1)*Math.PI*2/3
    const feet=new T.Vector3(0,.009,camera?.212:.174),top=new T.Vector3(0,camera?.42:.206,.008)
    const mid=top.clone().lerp(feet,.59)
    rod(leg,top,feet,camera?.011:.007,graphite)
    rod(leg,top,mid,camera?.015:.009,black)
    rod(leg,new T.Vector3(0,camera?.22:.074,0),mid,.004,graphite)
    rod(leg,mid,mid.clone().lerp(feet,.1),camera?.016:.009,silver)
    tube(leg,camera?.014:.009,.016,black,0,.008,feet.z)
    contact(leg,.056,feet.z,.87)
  }
  return {group,place(pos:T.Vector3,scale:number){
    group.scale.setScalar(scale);group.position.set(pos.x,0,pos.z)
    const overhead=Math.hypot(pos.x,pos.z)<.39*scale&&pos.y>.58*scale
    const shift=overhead?.54:0
    group.position.x+=shift*scale
    boom.visible=overhead;boom.position.set(-shift/2,pos.y/scale,0);boom.scale.y=shift
    const h=Math.max(.03,pos.y/scale-(overhead?0:camera?.056:.025))
    shaft.scale.y=h;legs.scale.y=Math.min(1,h/(camera?.45:.24))
  }}
}
function cameraBody(g:T.Group){
  box(g,.164,.103,.081,black,0,0,-.036,.014)
  box(g,.048,.109,.102,graphite,-.064,-.004,-.017,.012)
  box(g,.066,.042,.072,graphite,.006,.052,-.04,.009)
  box(g,.042,.026,.02,black,.006,.054,-.081,.005)
  box(g,.03,.017,.006,silver,.006,.054,-.091)
  box(g,.101,.068,.007,graphite,.014,-.006,-.08)
  box(g,.092,.059,.007,fabric,.014,-.006,-.083)
  tube(g,.017,.012,silver,-.056,.058,-.04)
  tube(g,.013,.013,graphite,.056,.055,-.042)
  box(g,.023,.006,.024,silver,.006,.075,-.04)
  for(let i=0;i<4;i++)tube(g,.004,.005,silver,-.057,-.03+i*.016,-.081,true)
  tube(g,.047,.13,black,0,0,.065,true)
  for(const [z,m] of [[.009,silver],[.043,graphite],[.088,orange],[.129,graphite]] as const)
    tube(g,.049,.004,m,0,0,z,true)
  for(let i=0;i<8;i++)tube(g,.049,.003,graphite,0,0,.05+i*.004,true)
  tube(g,.053,.031,black,0,0,.113,true,.048)
  tube(g,.041,.001,metal(.76),0,0,.132,true)
  tube(g,.023,.043,graphite,0,-.065,-.036)
}
function lightBody(g:T.Group){
  tube(g,.048,.178,graphite,0,0,-.082,true)
  tube(g,.043,.024,black,0,0,-.178,true,.036)
  tube(g,.046,.011,black,0,0,-.158,true)
  for(let i=0;i<5;i++)tube(g,.049,.004,black,0,0,-.137+i*.009,true)
  tube(g,.049,.006,orange,0,0,-.024,true)
  box(g,.028,.021,.058,black,0,-.046,-.042)
  box(g,.006,.012,.043,silver,.048,.008,-.062)
  box(g,.006,.012,.043,silver,-.048,.008,-.062)
  box(g,.036,.034,.019,black,0,.042,-.149)
}
function modifierShape(mod:Modifier,glow:T.MeshBasicMaterial){
  const g=new T.Group()
  if(mod==='softbox'){
    const body=new T.CylinderGeometry(1,.33,.118,4,1,true,Math.PI/4)
    body.rotateX(Math.PI/2);body.scale(.192,.237,1);body.translate(0,0,.05)
    const hull=mesh(g,body,fabric)
    hull.material.side=T.DoubleSide
    box(g,.279,.345,.009,black,0,0,.108,.004)
    box(g,.274,.34,.042,glow,0,0,.132,.003)
    // Recessed diffusion lip and stitched seams.
    for(const i of [-1,1])for(const j of [-1,1])
      rod(g,new T.Vector3(i*.045,j*.055,-.009),new T.Vector3(i*.138,j*.17,.106),.0017,graphite)
    for(const j of [-1,1]){
      box(g,.003,.345,.005,black,.138*j,0,.153)
      box(g,.279,.003,.005,black,0,.172*j,.153)
    }
  }else{
    const grid=mod==='grid'
    tube(g,grid?.071:.086,.067,graphite,0,0,.028,true,.048)
    tube(g,grid?.073:.087,.012,black,0,0,.06,true)
    tube(g,grid?.065:.08,.005,glow,0,0,.066,true)
    if(grid){
      const pts:number[]=[]
      for(let i=-8;i<=8;i++)for(let j=-9;j<=9;j++){
        const x=i*.009,y=(j+(i%2)*.5)*.01039
        if(Math.hypot(x,y)>.063)continue
        for(let k=0;k<3;k++){
          const a=k*Math.PI/3,b=(k+1)*Math.PI/3
          pts.push(x+.006*Math.cos(a),y+.006*Math.sin(a),.069,x+.006*Math.cos(b),y+.006*Math.sin(b),.069)
        }
      }
      lines(g,pts,0x482109,.76)
    }else tube(g,.032,.014,silver,0,0,.072,true)
  }
  return g
}
function beam(){
  const geo=new T.PlaneGeometry(2,1,1,1)
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color()},strength:{value:0},widths:{value:new T.Vector2()}},
    vertexShader:`
      varying vec2 vUv;
      uniform vec2 widths;
      void main(){
        vUv=uv;
        vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec4 end=modelViewMatrix*vec4(0.,0.,1.,1.);
        vec2 axis=normalize((end.xy/end.w-origin.xy/origin.w)+vec2(.000001));
        vec4 p=mix(origin,end,uv.y);
        p.xy+=vec2(-axis.y,axis.x)*position.x*mix(widths.x,widths.y,uv.y);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform vec3 tint;
      uniform float strength;
      void main(){
        float t=vUv.y;
        float x=abs(vUv.x*2.-1.);
        float edge=1.-smoothstep(.48-.44*t,1.,x);
        float alpha=pow(1.-t,1.7)*edge*smoothstep(0.,.045,t);
        gl_FragColor=vec4(tint,strength*alpha);
      }`})
  const o=new T.Mesh(geo,mat);o.frustumCulled=false;o.renderOrder=4
  return o
}
export function rig(id:number){
  const isCamera=id===4,stand=tripod(isCamera),head=new T.Group(),root=new T.Group()
  root.userData.pick=id;root.add(head,stand.group)
  const glow=new T.MeshBasicMaterial({toneMapped:false})
  const filters=isCamera?[]:(['bare','softbox','grid'] as const).map(m=>modifierShape(m,glow))
  if(isCamera)cameraBody(head)
  else {lightBody(head);head.add(...filters)}
  const cone=beam();root.add(cone);cone.userData.ignore=true
  const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=128
  const ctx=haloCanvas.getContext('2d')!,gr=ctx.createRadialGradient(64,64,0,64,64,64)
  gr.addColorStop(0,'#fff');gr.addColorStop(.3,'#ffffff42');gr.addColorStop(1,'#ffffff00')
  ctx.fillStyle=gr;ctx.fillRect(0,0,128,128)
  const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(haloCanvas),transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false}))
  sprite.userData.ignore=true;root.add(sprite)
  const frustum=lines(root,new Array(8*6).fill(0),0xebe6db,.245)
  frustum.frustumCulled=false;frustum.userData.ignore=true
  function place(position:T.Vector3,target:T.Vector3,scale:number,mod:number,color:T.Color,amount:number,angle:number,helpers:boolean,fov:number,aspect:number,offset2D=new T.Vector2()) {
    head.position.copy(position);head.lookAt(target);head.scale.setScalar(scale)
    stand.place(position,scale)
    filters.forEach((f,i)=>f.visible=i===mod)
    glow.color.copy(color).multiplyScalar(amount>0?.8+.45*amount:.065)
    const dir=target.clone().sub(position),length=dir.length(),offset=(isCamera?.13:mod===1?.154:.069)*scale
    const start=position.clone().addScaledVector(dir.normalize(),offset)
    cone.visible=helpers&&!isCamera&&amount>0
    sprite.visible=!isCamera&&amount>0
    if(!isCamera){
      cone.position.copy(start);cone.lookAt(target);cone.scale.z=Math.max(.001,length-offset)
      cone.material.uniforms.tint.value.copy(color).convertLinearToSRGB()
      cone.material.uniforms.strength.value=amount*(mod===2?.57:.335)
      cone.material.uniforms.widths.value.set(scale*(mod===1?.19:.069),length*angle*.66)
      sprite.position.copy(start);sprite.scale.setScalar(scale*(mod===1?.76:.48))
      sprite.material.color.copy(color);sprite.material.opacity=amount*.49
    }
    frustum.visible=isCamera&&helpers
    if(frustum.visible){
      const half=Math.tan(fov/2)*length
      const corners=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([x,y])=>new T.Vector3((x+2*offset2D.x)*aspect*half,(y+2*offset2D.y)*half,0).applyQuaternion(head.quaternion).add(target))
      const arr=frustum.geometry.attributes.position
      for(let i=0;i<4;i++){
        const p=corners[i],q=corners[(i+1)%4]
        const end=i===3?start.clone().lerp(p,.46):p
        arr.setXYZ(i*4,start.x,start.y,start.z);arr.setXYZ(i*4+1,end.x,end.y,end.z)
        arr.setXYZ(i*4+2,p.x,p.y,p.z);arr.setXYZ(i*4+3,q.x,q.y,q.z)
      }
      arr.needsUpdate=true
    }
  }
  return {head,root,place}
}
