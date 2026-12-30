import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import bytes from '../../assets/characters/Girl.glb'

const $=id=>document.getElementById(id)
const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
const view=$('view')
view.prepend(renderer.domElement)
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.025,60)
const control=new OrbitControls(camera,renderer.domElement)
control.enableDamping=true
control.minDistance=.5
control.maxDistance=8
control.maxPolarAngle=Math.PI*.64
function reset(face=false){
 control.target.set(0,face?1.67:.94,0)
 const d=face ? .98 : Math.max(4.33,2.1/camera.aspect)
 camera.position.set(d*.22,face?1.67:1.26,d)
 control.update()
}
new ResizeObserver(()=>{
 camera.aspect=view.clientWidth/view.clientHeight
 renderer.setSize(view.clientWidth,view.clientHeight)
 camera.updateProjectionMatrix()
 reset()
}).observe(view)
const hemi=new T.HemisphereLight(0xe4eeff,0xd5a68c,1.67)
const sun=new T.DirectionalLight(0xffe6ce,2.1)
sun.position.set(1.5,2,2)
const rim=new T.DirectionalLight(0x9fdfff,3.8)
rim.position.set(-1.6,2,-2.3)
scene.add(hemi,sun,rim)
for(let i=0;i<3;i++){
 const r=.73+i*.065
 const line=new T.Mesh(new T.RingGeometry(r,r+(i===0?.009:.002),128),new T.MeshBasicMaterial({color:0xb1e5ed,transparent:true,opacity:i===0?.42:.23,side:T.DoubleSide}))
 line.rotation.x=-Math.PI*.5
 scene.add(line)
}
const names={Idle:'Покой',Walk:'Ходьба',Jog:'Лёгкий бег',Run:'Бег',Jump:'Прыжок',Fall:'Падение',Land:'Приземление',Aim:'Прицеливание',Reload:'Перезарядка'}
async function start(){
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'')
 scene.add(gltf.scene)
 const mixer=new T.AnimationMixer(gltf.scene)
 const controls=$('clips')
 let action,paused=false
 function play(state){
  paused=!state
  $('play').textContent=paused?'Играть':'Пауза'
 }
 for(const [i,clip] of gltf.animations.entries()){
  const b=document.createElement('button')
  b.innerHTML='<small>0'+(i+1)+'</small><span>'+names[clip.name]+'</span><time>'+clip.duration.toFixed(2)+' s</time>'
  b.onclick=()=>{
   mixer.stopAllAction()
   action=mixer.clipAction(clip).reset().play()
   mixer.update(0)
   for(const option of controls.children)option.setAttribute('aria-pressed',String(option===b))
   $('current').textContent=clip.name
   play(true)
  }
  controls.appendChild(b)
 }
 controls.firstChild.click()
 $('play').onclick=()=>play(paused)
 $('full').onclick=()=>reset()
 $('face').onclick=()=>{controls.firstChild.click();reset(true)}
 $('seek').oninput=e=>{
  play(false)
  action.time=e.target.value*.999999*action.getClip().duration
  mixer.update(0)
 }
 let last=performance.now()
 renderer.setAnimationLoop(now=>{
  const dt=Math.max(0,Math.min(.08,(now-last)/1000))
  last=now
  if(!paused)mixer.update(dt)
  $('seek').value=action.time/action.getClip().duration
  control.update()
  renderer.render(scene,camera)
 })
}
start().catch(e=>{$('current').textContent='Ошибка загрузки';console.error(e)})
