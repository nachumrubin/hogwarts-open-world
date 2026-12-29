// Finds everything solid that a walker could pass through, and packs it for src/solids.js.
//
//   node tools/solids.mjs REGION WORK_FOLDER     (vite must be running; one region at a time)
//   node tools/solids.mjs pack WORK_FOLDER       (writes public/solids.json from all of them)
//
// It walks wherever the game lets it, a quarter of a metre at a time, and compares a body with the
// real triangles there. Run it again after anything is moved, added or taken away.
import { chromium } from 'playwright-core';import fs from 'fs';
const [,,region,work,secs='75']=process.argv,out=work+'/'+region+'.json';
// People, animals and whatever else moves are not walls. Neither is what bends as one walks through it.
const MOVES='Terrain|bracken|tussock|turf|bluebell|anemone|foxglove|litter|twigs|ConeGeometry8|rush|pads|lily|heather|toadstool|mushroom|Sky|Water|Grass|Footing|Cloud|weather|Sun/|Moon/|Person|/Body/|/Hips|Held|Ear muffs|flock|habitat|herd|Keeper/|Player|Wand/|Peeves|Nick|Baron|Friar|Grey Lady|Widow|Duchess|Aunt|At play|Prankster|Marvels|Leaves|Broom spray|Smoke|Flames|Express carriage|Railway No|Line [-0-9]|Luggage and cart|Whomping Willow|Willow|Mandrake|Swinging stairs|feather|fern|ivy|grass|sedge|reeds|flower|leaves|hedge|vines|moss~|cobweb|silk|mist|Thicket|Sward|Witchflora|Ancient trees|Wild ground|merpeople|squid|trout|owls|cloth|banner|letters|Snow|Brick plug|Goblin cart|Paper birds|Flying books|Toy players|Bubbles|Sweeping broom|Fiddle|Vault leaf|Thief’s Downfall';
const box=(x,z,r)=>[x-r,x+r,z-r,z+r];
const REGIONS={
 court:{box:[-425,-196,-262,-96],seeds:[[-300,-127]]},
 halls:{rooms:['Great Hall','Entrance Hall'],ms:7000}, stairs:{rooms:['Grand Staircase','Seventh Floor'],ms:5000},
 gryffindor:{rooms:['Gryffindor Common Room','Boys’ Staircase','Girls’ Staircase','Boys’ Dormitory']},
 library:{rooms:['Library'],ms:8000}, west:{rooms:['Charms','Defence','Herb Lore','Runes','Stargazing']}, east:{rooms:['Transfiguration','History','Foretelling']},
 under:{rooms:['Undercroft Stair','Undercroft','Geode Room','Orchard Cellar','Potions','Orrery Loft']}, tunnel:{rooms:['Tunnel','Shack'],ms:5000},
 shops1:{rooms:['The Three Broomsticks','Honeydukes','Zonko’s Joke Shop','Scrivenshaft’s Quills','Dervish & Banges']}, shops2:{rooms:['Gladrags Wizardwear','Hogsmeade Post Office','Madam Puddifoot’s','The Hog’s Head']},
 village1:{box:[-990,-850,-190,70],seeds:[[-857,-30],[-930,-34]],ms:16000}, village2:{box:[-861,-735,-190,70],seeds:[[-857,-30],[-770,-56]],ms:16000},
 alleyshops1:{rooms:['The Leaky Cauldron','Ollivanders','Flourish & Blotts','Madam Malkin’s','Eeylops Owl Emporium','Magical Menagerie']}, alleyshops2:{rooms:['Quality Quidditch Supplies','Slug & Jiggers Apothecary','Potage’s Cauldron Shop','Florean Fortescue’s','Gambol & Japes','Weasleys’ Wizard Wheezes','Borgin and Burkes']},
 burrowin:{rooms:['Weasleys'],ms:6000}, burrowout:{box:[-745,-660,6572,6645],seeds:[[-701.5,6635]],ms:14000},
 bank:{rooms:['Gringotts','Vaults'],ms:4000}, alley1:{box:[-735,-650,5345,5430],seeds:[[-705,5415]],ms:16000,open:1}, alley2:{box:[-735,-650,5270,5347],seeds:[[-705,5300]],ms:16000,open:1},
 london:{box:[-780,-640,4940,5080],seeds:[[-705,5067]],ms:12000}, hut:{box:box(150,60,60),seeds:[[148,74]],ms:12000}, pitch:{box:box(-580,40,115),seeds:[[-580,79]],ms:9000},
 woods:{box:box(300,20,90),seeds:[[285,12]],ms:14000},hollow:{box:box(880,109,85),seeds:[[880,109]],ms:16000},glades:{box:box(503,-243,105),seeds:[[503,-243]],ms:16000},bog:{box:box(600,458,95),seeds:[[600,458]],ms:16000},rise:{box:box(198,-45,60),seeds:[[198,-45]]},heights:{box:box(750,-642,90),seeds:[[750,-642]]},stream:{box:box(717,-540,60),seeds:[[717,-540]]},viaduct:{box:[-196,-60,-170,-80],seeds:[[-129,-125]]},
 willow:{box:box(-83,0,55),seeds:[[-70,44]]}, shore:{box:box(-320,-28,60),seeds:[[-320,-28]]},
};
if(region==='pack'){pack();process.exit()}
function pack(){
 // Runs of cells along x: [z, first x, how many, floor in half metres], one after another.
 const all=[];for(const r in REGIONS){const f=work+'/'+r+'.json';if(!fs.existsSync(f)){console.log('missing',r);continue}
  const rows=new Map();for(const [x,y,z] of JSON.parse(fs.readFileSync(f))){if(r==='stairs'&&Math.hypot(x+300,z+195.5)<9.7)continue;if(r==='burrowin'&&Math.hypot(x+299.65,z+230.9)<2.5)continue;{const k=Math.round(z*4)+','+Math.round(y*2);(rows.get(k)??rows.set(k,new Set).get(k)).add(Math.round(x*4))}}
  let n=0;for(const [k,set] of rows){const [z,y]=k.split(',').map(Number),xs=[...set].sort((a,b)=>a-b);for(let i=0;i<xs.length;){let j=i;while(xs[j+1]===xs[j]+1)j++;all.push(z,xs[i],j-i+1,y);i=j+1;n++}}console.log(r,n)}
 const floors=JSON.parse(fs.readFileSync(new URL('./solids/turf.json',import.meta.url)));fs.writeFileSync('public/solids.json',JSON.stringify({solid:all,floors}));console.log(all.length/4,'runs',fs.statSync('public/solids.json').size)}
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--js-flags=--max-old-space-size=6000']});const p=await (await b.newContext({viewport:{width:64,height:48}})).newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.text().startsWith('>')&&console.log(m.text()));
await p.goto('http://localhost:3000/?shot&full');await p.waitForFunction(()=>window.debug?.renderer.info.render.frame>0,null,{timeout:60000});
const R=REGIONS[region];
const res=await p.evaluate(async([g,secs,moves])=>{const d=debug,K=await import('/src/kit.js'),PC=await import('/src/player/PlayerController.js'),F=await import('/src/castle/Frame.js'),L=await import('/src/land.js');
 (await import('/src/solids.js')).forget();const wait=async(x,z,y,ms)=>{const P=d.p,r=d.renderer,f=r.render;r.render=()=>{};P.speed=0;Object.assign(P,{x,z,y,fly:false,hour:12,climate:'Clear'});let T=performance.now()+1e5;const s=performance.now();while(performance.now()-s<ms){d.draw(T+=33);await new Promise(q=>setTimeout(q,8))}r.render=f};
 let seeds=[],box=g.box,only=null;
 if(g.rooms){const rs=d.school.all.filter(r=>g.rooms.includes(r.name));for(const r of rs){d.school.open(r);let best=null;for(let x=r.lo.x+.5;x<r.hi.x;x+=.5)for(let z=r.lo.z+.5;z<r.hi.z;z+=.5)for(let y=r.lo.y;y<r.hi.y;y+=3){const f=F.deckUnder(x,z,y+2);if(f>r.lo.y-1&&!K.hit(x,f+1.72,z,.35)&&F.roomAt(x,f+1.72,z)===r){seeds.push([x,f+1.72,z])}}}
  const each=Math.max(1,Math.floor(seeds.length/200));seeds=seeds.filter((_,i)=>i%each===0);only=new Set(rs);for(const r of rs)await wait((r.lo.x+r.hi.x)/2,(r.lo.z+r.hi.z)/2,r.lo.y+2.5,g.ms??2500)}
 else{if(g.open)d.diagon.all();for(const [x,z,yy] of g.seeds){if(g.open){await wait(x,z,PC.floorAt(x,z,500)+1.72,900);d.diagon.wall.calls.length=0;d.diagon.wall.strike(1,1.46)}const y=PC.floorAt(x,z,yy??500)+1.72;seeds.push([x,y,z]);await wait(x,z,y,g.ms??9000)}}
 d.scene.updateMatrixWorld(true);(await import('/src/solids.js')).forget();
 // every triangle that might matter, by square metre
 const bins=new Map(),names=[],tri=[];const v=[0,1,2].map(()=>d.camera.position.clone());const M=d.camera.matrixWorld.clone(),I=M.clone();
 const roots=[...d.scene.children].filter(o=>{if(o.isLOD)return false;if(!g.rooms)return !o.userData.indoors;return [...only].some(r=>r.group===o)});
 const skip=new RegExp(moves,'i');let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
 if(g.rooms)for(const r of only){lo=[Math.min(lo[0],r.lo.x-2),0,Math.min(lo[2],r.lo.z-2)];hi=[Math.max(hi[0],r.hi.x+2),0,Math.max(hi[2],r.hi.z+2)]}else{lo=[box[0]-1,0,box[2]-1];hi=[box[1]+1,0,box[3]+1]}
 let T=0;for(const root of roots)root.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh)return;let n=o.name,q=o.parent;while(q&&q!==d.scene){n=(q.name||q.type)+'/'+n;q=q.parent}if(!o.name){const mm=Array.isArray(o.material)?o.material[0]:o.material;n+=o.type+(mm.name||'#'+(mm.color?.getHexString()??'')+(mm.vertexColors?'v':'')+(mm.onBeforeCompile.toString().length>40?'s':''))+' '+o.geometry.type.replace('BufferGeometry','')+(o.geometry.index?.count??o.geometry.attributes.position?.count)/3}if(o.parent?.isLOD&&o.parent.levels[0].object!==o)return;if(skip.test(n))return;const m=Array.isArray(o.material)?o.material[0]:o.material;if(m.transparent&&!/pane|glass/i.test(n+m.name))return;if(m.blending===2||m.alphaTest>0)return;const G=o.geometry,P=G.attributes.position;if(!P||P.isInterleavedBufferAttribute&&!P.data)return;const ix=G.index,cnt=ix?ix.count:P.count;const inst=o.isInstancedMesh?o.count:1;if(cnt/3*inst>3e6){console.log('> too many',n,cnt/3*inst);return}const id=names.push(n+(m.name&&!n.includes(m.name)?'~'+m.name:'')+(o.isInstancedMesh?'*':''))-1;G.boundingSphere||G.computeBoundingSphere();
  for(let k=0;k<inst;k++){if(o.isInstancedMesh){o.getMatrixAt(k,I);M.multiplyMatrices(o.matrixWorld,I)}else M.copy(o.matrixWorld);const c=G.boundingSphere.center.clone().applyMatrix4(M),r=G.boundingSphere.radius*M.getMaxScaleOnAxis();if(c.x+r<lo[0]||c.x-r>hi[0]||c.z+r<lo[2]||c.z-r>hi[2])continue;
   for(let i=0;i<cnt;i+=3){for(let j=0;j<3;j++)v[j].fromBufferAttribute(P,ix?ix.getX(i+j):i+j).applyMatrix4(M);const x0=Math.min(v[0].x,v[1].x,v[2].x)-.2,x1=Math.max(v[0].x,v[1].x,v[2].x)+.2,z0=Math.min(v[0].z,v[1].z,v[2].z)-.2,z1=Math.max(v[0].z,v[1].z,v[2].z)+.2;if(x1<lo[0]||x0>hi[0]||z1<lo[2]||z0>hi[2])continue;const y0=Math.min(v[0].y,v[1].y,v[2].y),y1=Math.max(v[0].y,v[1].y,v[2].y);const t=tri.length;tri.push(v[0].x,v[0].y,v[0].z,v[1].x,v[1].y,v[1].z,v[2].x,v[2].y,v[2].z,y0,y1,id);T++;for(let a=Math.floor(Math.max(x0,lo[0]));a<=Math.floor(Math.min(x1,hi[0]));a++)for(let c2=Math.floor(Math.max(z0,lo[2]));c2<=Math.floor(Math.min(z1,hi[2]));c2++){const k2=a*8192+c2;(bins.get(k2)??bins.set(k2,[]).get(k2)).push(t)}}}});
 console.log('>',T,'triangles',roots.filter(o=>o.name&&skip.test(o.name)).map(o=>o.name).join(', ').slice(0,900));
 const r2=.17*.17;const clipAt=(x,f,z)=>{const list=bins.get(Math.floor(x)*8192+Math.floor(z));if(!list)return -1;const a=f+.5,c=f+1.5;for(const t of list){if(tri[t+9]>c||tri[t+10]<a)continue;let poly=[[tri[t],tri[t+1],tri[t+2]],[tri[t+3],tri[t+4],tri[t+5]],[tri[t+6],tri[t+7],tri[t+8]]];for(const [Y,s] of [[a,1],[c,-1]]){const o=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],u=(p[1]-Y)*s,w=(q[1]-Y)*s;if(u>=0)o.push(p);if((u>=0)!==(w>=0)){const k=u/(u-w);o.push([p[0]+(q[0]-p[0])*k,0+Y,p[2]+(q[2]-p[2])*k])}}poly=o;if(!o.length)break}if(!poly.length)continue;
   let inside=poly.length>2,sg=0,near=false;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],ex=q[0]-p[0],ez=q[2]-p[2],L2=ex*ex+ez*ez,k=L2?Math.max(0,Math.min(1,((x-p[0])*ex+(z-p[2])*ez)/L2)):0,dx=p[0]+ex*k-x,dz=p[2]+ez*k-z;if(dx*dx+dz*dz<r2){near=true;break}const cr=ex*(z-p[2])-ez*(x-p[0]);if(cr){if(!sg)sg=Math.sign(cr);else if(Math.sign(cr)!==sg)inside=false}}if(near||(inside&&sg))return tri[t+11]}return -1};
 // What is left when the solid cells are closed: which free cells still hang together.
 const split=(seen,hit,S)=>{const bad=new Set(hit.map(h=>Math.round(h[0]/S)+','+Math.round(h[2]/S)+','+Math.round((h[1]+1.72)/1.5))),free=new Set([...seen].filter(k=>!bad.has(k))),left=new Set(free),parts=[];
  while(left.size){const f=left.values().next().value;left.delete(f);const s=[f],g=[];while(s.length){const k=s.pop();g.push(k);const [i,j,y]=k.split(',').map(Number);for(const [a,c] of [[1,0],[-1,0],[0,1],[0,-1]])for(const e of [0,1,-1]){const t=(i+a)+','+(j+c)+','+(y+e);if(left.delete(t))s.push(t)}}parts.push(g)}
  parts.sort((a,b)=>b.length-a.length);return {free:free.size,parts:parts.slice(0,14).map(g=>{const [i,j,y]=g[g.length>>1].split(',').map(Number);return [g.length,i*S,+(y*1.5-1.7).toFixed(0),j*S].join(' ')})}};
 const S=g.step??.25,seen=new Set(),q=seeds.map(([x,y,z])=>[Math.round(x/S),Math.round(z/S),y]),P={fly:false},hit=[];let n=0;const t0=performance.now();
 while(q.length&&performance.now()-t0<secs*1000){const [i,j,y]=q.pop();const k=i+','+j+','+Math.round(y/1.5);if(seen.has(k))continue;seen.add(k);const x=i*S,z=j*S;if(x<lo[0]+1||x>hi[0]-1||z<lo[2]+1||z>hi[2]-1)continue;const rm=F.roomAt(x,y,z);if(g.rooms?!only.has(rm):rm)continue;n++;const c=y<2.3?-1:clipAt(x,y-1.72,z);if(c>=0)hit.push([+x.toFixed(2),+(y-1.72).toFixed(2),+z.toFixed(2),names[c]]);
  for(const [a,c] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+a*S,nz=z+c*S;P.x=x;P.y=y;P.z=z;if(!PC.canStep(P,(x+nx)/2,(z+nz)/2)||!PC.canStep(P,nx,nz))continue;const f=PC.floorAt(nx,nz,y);if(f<-1)continue;q.push([i+a,j+c,Math.max(f,-.5)+1.72])}}
 return {n,left:q.length,hit,...split(seen,hit,S)}},[R,+secs,MOVES]);
console.log(region,'free',res.free,'pieces',res.parts.join(' | '),'\n','walked',res.n,'left',res.left,'clips',res.hit.length);fs.writeFileSync(out,JSON.stringify(res.hit));await b.close();
