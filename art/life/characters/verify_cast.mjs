/** Asset acceptance at the real GLTFLoader/SkeletonUtils/AnimationMixer boundary. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { AnimationMixer, Box3, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ids=['player','rita','davide','chiara','bruno','giulia'];
const extended=['nino','leo','ada','elena','headphones','businesswoman'];
const results=[];
const runtimeSource=fs.readFileSync(path.join(root,'src/domains/life-episode/ui/scene/characters/character-model.tsx'),'utf8');
const runtimeSpeed=Number(runtimeSource.match(/AUTHORED_WALK_SPEED = ([\d.]+)/)[1]);
for (const id of [...ids,...extended]) {
 const bytes=fs.readFileSync(path.join(root,'public/life/characters',id+'.glb'));
 const asset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const a=clone(asset.scene),b=clone(asset.scene);a.updateMatrixWorld(true);b.updateMatrixWorld(true);
 const authoredSpeed=a.getObjectByName('LifeRig')?.userData.walk_speed;
 assert.equal(authoredSpeed,runtimeSpeed,`${id}: asset and runtime gait speed differ`);
 assert.ok(asset.parser.json.extensionsRequired.includes('KHR_mesh_quantization'));
 const meshes=[];a.traverse(o=>{if(o instanceof SkinnedMesh)meshes.push(o);});
 assert.equal(meshes.length,id==='player'?2:1); // one skinned object per material primitive in Three
 let tris=0;
 for(const m of meshes){tris+=m.geometry.index.count/3; assert.ok(m.morphTargetInfluences.every(v=>v===0));}
 assert.ok(tris<=3500);assert.ok(bytes.length<=250000);
 assert.deepEqual(asset.animations.map(c=>c.name).sort(),['idle','listen','talk','walk','wave','wrist_check']);
 const ma=meshes[0],mb=b.getObjectByName(ma.name);
 assert.equal(ma.geometry,mb.geometry);assert.equal(ma.material,mb.material);assert.notEqual(ma.skeleton,mb.skeleton);
 assert.ok(a.getObjectByName('wrist_socket'));
 const height=new Box3().setFromObject(a,true).getSize(new Vector3()).y;
 if(id==='player')assert.ok(Math.abs(height-1.15)<.001,`player height ${height}`);
 // Every clip must carry actual skeletal motion, beyond merely having a name.
 for (const clip of asset.animations) {
  const isolated=clone(asset.scene),mm=new AnimationMixer(isolated);
  const before=[];isolated.traverse(o=>{if(o.isBone)before.push(...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray());});
  mm.clipAction(clip).play();mm.setTime(clip.duration*.37);
  const after=[];isolated.traverse(o=>{if(o.isBone)after.push(...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray());});
  assert.ok(after.some((v,i)=>Math.abs(v-before[i])>.001),`${id}/${clip.name} has no motion`);
  mm.stopAllAction();mm.uncacheRoot(isolated);
 }
 const mixer=new AnimationMixer(a);
 const walk=asset.animations.find(c=>c.name==='walk');
 const act=mixer.clipAction(walk).play();
 // Both feet stay planted after navigation translation at current and original brief speeds.
 const errors=[];
 for(const speed of [authoredSpeed,3.7])for(const side of ['L','R']){
  act.timeScale=speed/authoredSpeed;
  const samples=[];
  for(const phase of [.05,.15,.25,.35,.45]){
   const seconds=walk.duration*(phase+(side==='R'?.5:0))/act.timeScale;
   mixer.setTime(seconds);a.updateMatrixWorld(true);
   const foot=a.getObjectByName('foot_'+side).getWorldPosition(new Vector3());
   samples.push({forward:foot.z+speed*seconds,height:foot.y});
  }
  errors.push({slip:Math.max(...samples.map(p=>p.forward))-Math.min(...samples.map(p=>p.forward)),ground:Math.max(...samples.map(p=>p.height))-Math.min(...samples.map(p=>p.height))});
 }
 const slip=Math.max(...errors.map(e=>e.slip));
 const ground=Math.max(...errors.map(e=>e.ground));
 assert.ok(slip<.012,`${id} stance slip ${slip}`);assert.ok(ground<.01,`${id} stance height variance ${ground}`);
 act.stop();
 const socket=a.getObjectByName('wrist_socket');const before=socket.getWorldPosition(new Vector3());
 const wrist=asset.animations.find(c=>c.name==='wrist_check');mixer.clipAction(wrist).play();mixer.setTime(wrist.duration-.001);a.updateMatrixWorld(true);
 assert.ok(socket.getWorldPosition(new Vector3()).distanceTo(before)>.1);
 results.push({id,bytes:bytes.length,triangles:tris,mainPassCalls:meshes.length,height,authoredSpeed,walkDuration:walk.duration,stanceSlip:slip,stanceHeightVariance:ground});
}
assert.ok(results.filter(c=>ids.includes(c.id)).reduce((n,c)=>n+c.bytes,0)<=1500000);
const report=path.join(root,'design-explorations/life-episode/art-2/characters/renders/asset-verification.json');fs.writeFileSync(report,JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results,null,2));
