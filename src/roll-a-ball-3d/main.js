import * as THREE from 'three';

/* ============================ constants (world units) ============================ */
const TAU=Math.PI*2;
const FIELD0=2,FIELD1=22,ST0=24,ST1=46,FW=49,FH=15,START_U=3.5;
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const easeOut=x=>1-Math.pow(1-x,3);
const easeBack=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ============================ audio ============================ */
let AC=null,muted=false;
function audioInit(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume()}
function tone(f,d,type,vol,f2,delay){
  if(!AC||muted)return;
  const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+(delay||0);
  o.type=type||'sine';o.frequency.setValueAtTime(f,t);
  if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(vol||.08,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.03);
}
let lastEat=0,lastBlock=0;
const sfx={
  pop(){tone(260,.18,'sine',.12,720)},
  stair(n){tone(280+n*32,.13,'triangle',.11);tone(560+n*64,.09,'sine',.04,null,.03)},
  eat(t){if(t-lastEat>.07){lastEat=t;tone(420+Math.random()*260,.06,'sine',.035)}},
  block(t){if(t-lastBlock>.6){lastBlock=t;tone(200,.22,'square',.05,110)}},
  win(){[523,659,784,1047].forEach((f,i)=>tone(f,.28,'triangle',.11,null,i*.11))},
  grow(){[700,900,1200].forEach((f,i)=>tone(f,.15,'sine',.07,null,i*.07))}
};

/* ============================ three.js basics ============================ */
const wrap=$('wrap'),cv=$('c');
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;
const scene=new THREE.Scene();
scene.fog=new THREE.Fog('#ffffff',90,520);
const camera=new THREE.PerspectiveCamera(50,16/9,.5,2500);
function resize(){
  const s=Math.min(innerWidth/960,innerHeight/540);
  const w=Math.round(960*s),h=Math.round(540*s);
  wrap.style.width=w+'px';wrap.style.height=h+'px';wrap.style.fontSize=(16*s)+'px';
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);resize();

const hemi=new THREE.HemisphereLight('#ffffff','#888888',1.0);scene.add(hemi);
const sunL=new THREE.DirectionalLight('#ffffff',1.6);
sunL.castShadow=true;sunL.shadow.mapSize.set(1024,1024);
Object.assign(sunL.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:120});
sunL.shadow.bias=-.0006;sunL.shadow.normalBias=.04;
scene.add(sunL,sunL.target);

// sky dome
const skyMat=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new THREE.Color('#88ccff')},hor:{value:new THREE.Color('#ffffff')}},
  vertexShader:'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 top;uniform vec3 hor;varying vec3 vp;void main(){float t=clamp(vp.y*1.6,0.0,1.0);t=pow(t,.7);gl_FragColor=vec4(mix(hor,top,t),1.0);}'
});
const dome=new THREE.Mesh(new THREE.SphereGeometry(1800,24,12),skyMat);dome.renderOrder=-10;scene.add(dome);
// sun / moon sprite
function glowTex(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.95)');g.addColorStop(.5,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)}
const sunSpr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),fog:false,depthWrite:false,transparent:true}));scene.add(sunSpr);

/* ============================ geometry / material helpers ============================ */
const GE={
  sph:new THREE.SphereGeometry(1,14,10),hemi:new THREE.SphereGeometry(1,14,6,0,TAU,0,Math.PI/2),
  cyl:new THREE.CylinderGeometry(1,1,1,12),cone:new THREE.ConeGeometry(1,1,10),cone4:new THREE.ConeGeometry(1,1,4),
  box:new THREE.BoxGeometry(1,1,1),tor:new THREE.TorusGeometry(1,.3,8,16),torHalf:new THREE.TorusGeometry(.35,.13,8,12,Math.PI),
  oct:new THREE.OctahedronGeometry(1),dod:new THREE.DodecahedronGeometry(1)
};
const matCache=new Map();
function mat(c,o){const k=c+(o?JSON.stringify(o):'');let m=matCache.get(k);if(!m){m=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8,metalness:0,flatShading:true},o||{}));matCache.set(k,m)}return m}
function add(g,geo,col,sx,sy,sz,x,y,z){const m=new THREE.Mesh(GE[geo],mat(col));m.scale.set(sx,sy,sz);m.position.set(x||0,y||0,z||0);g.add(m);return m}
const pick=(arr,v)=>arr[Math.floor(v*arr.length)%arr.length];
const G=()=>new THREE.Group();

/* ---------- eatable / decoration builders: each makes ~1-3 unit tall thing growing out of the floor ---------- */
const DEC={
candy:[
 v=>{const g=G();add(g,'cyl','#ffffff',.13,1.5,.13,0,.75,0);[.25,.7,1.15].forEach(y=>add(g,'cyl','#ff3f6c',.15,.22,.15,0,y,0));const t=new THREE.Mesh(GE.torHalf,mat('#ffffff'));t.position.set(.35,1.5,0);g.add(t);return g},
 v=>{const g=G();add(g,'hemi',pick(['#ff5a8a','#6ad06a','#ffb020','#5aa8ff'],v),.85,.85,.85,0,0,0);return g},
 v=>{const g=G();add(g,'cyl','#ffffff',.08,1.7,.08,0,.85,0);const h=add(g,'cyl',pick(['#ff7ac0','#7ad0ff','#ffd45e'],v),.7,.14,.7,0,2.1,0);h.rotation.x=Math.PI/2;const r=add(g,'cyl','#ffffff',.4,.16,.4,0,2.1,.05);r.rotation.x=Math.PI/2;return g},
 v=>{const g=G();add(g,'cyl','#b5651d',.55,.55,.55,0,.28,0).scale.set(.45,.55,.45);add(g,'sph','#ff8ccb',.55,.4,.55,0,.75,0);add(g,'sph','#ffb3d9',.38,.3,.38,0,1.05,0);add(g,'sph','#e0143c',.14,.14,.14,0,1.3,0);return g}
],
forest:[
 v=>{const g=G();add(g,'cyl','#f6ecd9',.2,.7,.2,0,.35,0);add(g,'hemi','#e0453b',.75,.55,.75,0,.7,0);[[.3,.95,.2],[-.3,.9,.1],[0,1.05,-.3]].forEach(p=>add(g,'sph','#fff',.1,.1,.1,p[0],p[1],p[2]));return g},
 v=>{const g=G();[[-.5,.5,0],[.5,.5,0],[0,.8,0]].forEach(p=>add(g,'sph','#2f8f3f',.55,.5,.55,p[0],p[1],p[2]));if(v>.5)add(g,'sph','#e0453b',.1,.1,.1,.4,.7,.5);return g},
 v=>{const g=G();add(g,'cyl','#6b4a2b',.15,.5,.15,0,.25,0);for(let i=0;i<3;i++)add(g,'cone','#2f8f45',.7-i*.17,.8,.7-i*.17,0,.9+i*.55,0);return g},
 v=>{const g=G();add(g,'cyl','#3f8f2e',.05,1.1,.05,0,.55,0);const c=pick(['#ff7aa8','#ffd23f','#b58cff'],v);for(let i=0;i<5;i++){const a=i*TAU/5;add(g,'sph',c,.2,.2,.2,Math.cos(a)*.28,1.15,Math.sin(a)*.28)}add(g,'sph','#fff3b0',.17,.17,.17,0,1.15,0);return g}
],
sun:[
 v=>sunflowerObj(2.2+v*.5,.8),
 v=>sunflowerObj(2.7+v*.6,.95),
 v=>{const g=G();add(g,'cyl','#3f8f2e',.08,1.3,.08,0,.65,0);add(g,'sph','#5aa83a',.35,.35,.35,0,1.4,0);add(g,'sph','#ffd21f',.2,.2,.2,0,1.55,.1);return g},
 v=>{const g=G();add(g,'cyl','#e8c34a',.7,.8,.7,0,.4,0);add(g,'cyl','#c99a2a',.72,.12,.72,0,.4,0);add(g,'cyl','#c99a2a',.72,.12,.72,0,.7,0);return g}
],
veg:[
 v=>{const g=G();add(g,'cone','#ff8a1f',.3,1.1,.3,0,.3,0).rotation.x=Math.PI;[-.12,0,.12].forEach((d,i)=>{const l=add(g,'cone','#3fa04a',.07,.7,.07,d,1.15+i%2*.1,0);l.rotation.z=d*2});return g},
 v=>{const g=G();add(g,'sph','#e8443a',.65,.62,.65,0,.62,0);add(g,'cone','#3fa04a',.3,.18,.3,0,1.25,0);return g},
 v=>{const g=G();add(g,'cyl','#9bd36a',.18,.8,.18,0,.4,0);[[-.4,1,0],[.4,1,0],[0,1.2,.2],[0,1.05,-.25]].forEach(p=>add(g,'sph','#2f9e44',.4,.4,.4,p[0],p[1],p[2]));return g},
 v=>{const g=G();add(g,'sph','#8e44ad',.42,.75,.42,0,.78,0);add(g,'cone','#3fa04a',.3,.3,.3,0,1.6,0);return g},
 v=>{const g=G();add(g,'sph','#a8e063',.72,.65,.72,0,.62,0);add(g,'tor','#7bc144',.5,.5,.5,0,.7,0).rotation.x=Math.PI/2;return g}
],
xmas:[
 v=>{const g=G();add(g,'cyl','#6b4a2b',.15,.4,.15,0,.2,0);for(let i=0;i<3;i++){add(g,'cone','#1f8a4a',.8-i*.2,.9,.8-i*.2,0,.8+i*.5,0);add(g,'cone','#ffffff',.55-i*.15,.4,.55-i*.15,0,1.05+i*.5,0)}add(g,'oct','#ffd23f',.2,.2,.2,0,2.2,0);return g},
 v=>{const g=G();const c=pick(['#d4262f','#1f8a4a','#2f6fdd','#ffd23f'],v);add(g,'box',c,1,.9,1,0,.45,0);add(g,'box','#ffffff',.2,.92,1.02,0,.45,0);add(g,'box','#ffffff',1.02,.92,.2,0,.45,0);add(g,'sph','#ffffff',.18,.12,.18,0,.95,0);return g},
 v=>{const g=G();add(g,'sph','#ffffff',.6,.6,.6,0,.6,0);add(g,'sph','#ffffff',.42,.42,.42,0,1.45,0);add(g,'sph','#ffffff',.3,.3,.3,0,2.0,0);add(g,'cone','#ff8a1f',.07,.3,.07,.3,2.0,0).rotation.z=-Math.PI/2;add(g,'sph','#222',.05,.05,.05,.12,2.1,.2);add(g,'sph','#222',.05,.05,.05,.12,2.1,-.2);add(g,'cyl','#d4262f',.32,.12,.32,0,2.3,0);return g},
 v=>DEC.candy[0](v)
],
ocean:[
 v=>{const g=G();add(g,'cyl','#a0703a',.14,2.2,.14,0,1.1,0);for(let i=0;i<5;i++){const a=i*TAU/5,l=add(g,'cone','#2f9e44',.18,1.3,.18,Math.cos(a)*.5,2.3,Math.sin(a)*.5);l.rotation.z=Math.cos(a)*1.3;l.rotation.x=-Math.sin(a)*1.3}return g},
 v=>{const g=G();for(let i=0;i<5;i++){const a=i*TAU/5;const s=add(g,'cone','#ff8a3f',.2,.8,.2,Math.cos(a)*.4,.3,Math.sin(a)*.4);s.rotation.z=-Math.cos(a)*1.4;s.rotation.x=Math.sin(a)*1.4}add(g,'sph','#ff8a3f',.3,.2,.3,0,.2,0);return g},
 v=>{const g=G();add(g,'hemi',pick(['#ffb3c7','#fff0d9','#ffd1a1'],v),.7,.55,.7,0,0,0).rotation.x=0;add(g,'tor','#ffffff',.5,.5,.5,0,.1,0).rotation.x=Math.PI/2;return g},
 v=>{const g=G();[[0,.7,0,.7],[-.3,.5,.2,.5],[.35,.55,-.2,.5]].forEach(p=>add(g,'cyl',pick(['#ff6f91','#ffa94d','#ff5a8a'],v),.17,p[3]*1.6,.17,p[0],p[1],p[2]));return g}
],
desert:[
 v=>{const g=G();add(g,'cyl','#3f9b4a',.3,1.8,.3,0,.9,0);add(g,'cyl','#3f9b4a',.2,.9,.2,.5,1.2,0);add(g,'cyl','#3f9b4a',.2,.7,.2,-.45,1.4,0);if(v>.5)add(g,'sph','#ff6fa8',.14,.14,.14,0,1.85,0);return g},
 v=>{const g=G();add(g,'dod','#c9a05a',.7,.5,.6,0,.4,0);return g},
 v=>{const g=G();add(g,'cone4','#e2b66a',.9,1.2,.9,0,.6,0);return g},
 v=>{const g=G();add(g,'cyl','#6aa84f',.35,.5,.35,0,.25,0);add(g,'sph','#6aa84f',.4,.35,.4,0,.6,0);add(g,'sph','#ffd23f',.12,.12,.12,0,.95,0);return g}
],
hallow:[
 v=>{const g=G();add(g,'sph','#ff7a1a',.8,.65,.8,0,.65,0);add(g,'cyl','#3a6b2a',.1,.35,.1,0,1.4,0);add(g,'cone','#2a1200',.12,.16,.04,-.25,.75,.68);add(g,'cone','#2a1200',.12,.16,.04,.25,.75,.68);return g},
 v=>{const g=G();add(g,'cone','#ffffff',.5,1.2,.5,0,.6,0);add(g,'sph','#ffffff',.42,.42,.42,0,1.35,0);add(g,'sph','#222',.07,.09,.07,-.14,1.4,.36);add(g,'sph','#222',.07,.09,.07,.14,1.4,.36);add(g,'sph','#222',.09,.12,.07,0,1.2,.38);return g},
 v=>{const g=G();add(g,'box','#9aa0a6',.8,1.1,.3,0,.55,0);add(g,'cyl','#9aa0a6',.4,.3,.4,0,1.1,0).rotation.x=Math.PI/2;return g},
 v=>{const g=G();add(g,'cone','#ffffff',.4,.4,.4,0,.9,0);add(g,'cyl','#ff9f1c',.4,.4,.4,0,.4,0).scale.set(.4,.4,.4);add(g,'cone','#ff9f1c',.4,.4,.4,0,.5,0);add(g,'cone','#ffffff',.25,.3,.25,0,.95,0);return g}
]};
function sunflowerObj(h,r){
  const g=G();add(g,'cyl','#3f8f2e',.07,h,.07,0,h/2,0);
  add(g,'sph','#4aa23a',.35,.08,.15,-.3,h*.45,0).rotation.z=.5;add(g,'sph','#4aa23a',.35,.08,.15,.3,h*.65,0).rotation.z=-.5;
  const hd=G();hd.position.set(0,h,0);hd.rotation.x=Math.PI/2-.35;
  for(let i=0;i<14;i++){const a=i*TAU/14;const p=add(hd,'sph',i%2?'#ffc800':'#ffdb2e',.34*r,.14*r,.1*r,Math.cos(a)*r*1.05,0,Math.sin(a)*r*1.05);p.rotation.y=-a;}
  add(hd,'cyl','#6b3f12',r*.72,.22*r,r*.72,0,0,0);add(hd,'cyl','#8a5a22',r*.4,.26*r,r*.4,0,.02,0);
  g.add(hd);return g;
}

/* ---------- ball textures ---------- */
function tex(fn){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');fn(x,512,256);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const PAINT={
candy:(c,w,h)=>{c.fillStyle='#ff5ca8';c.fillRect(0,0,w,h);c.fillStyle='#fff';for(let i=-4;i<12;i++){c.beginPath();c.moveTo(i*64,0);c.lineTo(i*64+32,0);c.lineTo(i*64+32+h*.6,h);c.lineTo(i*64+h*.6,h);c.closePath();c.fill()}},
forest:(c,w,h)=>{c.fillStyle='#5fb84a';c.fillRect(0,0,w,h);const r=rng(4);for(let i=0;i<46;i++){c.save();c.translate(r()*w,r()*h);c.rotate(r()*3);c.fillStyle=r()>.3?'#3c8a35':'#8bd45a';c.beginPath();c.ellipse(0,0,26,9,0,0,TAU);c.fill();c.restore()}c.fillStyle='#8b5a2b';for(let i=0;i<30;i++){c.beginPath();c.arc(r()*w,r()*h,4,0,TAU);c.fill()}},
sun:(c,w,h)=>{c.fillStyle='#ffcf33';c.fillRect(0,0,w,h);c.fillStyle='#7a4a12';for(let n=1;n<=190;n++){const a=n*2.39996,rr=Math.sqrt(n/190);c.beginPath();c.arc(((a/TAU)%1)*w,rr*h,5,0,TAU);c.fill()}},
veg:(c,w,h)=>{c.fillStyle='#e8443a';c.fillRect(0,0,w,h);c.fillStyle='#c73228';for(let i=0;i<8;i++)c.fillRect(i*64,0,5,h);c.fillStyle='#ffd966';const r=rng(8);for(let i=0;i<40;i++){c.beginPath();c.ellipse(r()*w,h*.2+r()*h*.6,3,5,0,0,TAU);c.fill()}c.fillStyle='#3fa04a';c.fillRect(0,0,w,h*.14);c.fillRect(0,h*.88,w,h*.12)},
xmas:(c,w,h)=>{c.fillStyle='#d4262f';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=20;c.beginPath();for(let x=0;x<=w;x+=32){const y=h*.5+(x/32%2?-34:34);x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();c.fillStyle='#ffd23f';for(let i=0;i<16;i++){c.beginPath();c.arc(i*32+16,h*.18,6,0,TAU);c.arc(i*32+16,h*.82,6,0,TAU);c.fill()}c.fillStyle='#1f8a4a';c.fillRect(0,0,w,10);c.fillRect(0,h-10,w,10)},
ocean:(c,w,h)=>{const cols=['#ff4d4d','#ffffff','#3da5ff','#ffffff','#ffd23f','#ffffff','#3dd17a','#ffffff'];cols.forEach((col,i)=>{c.fillStyle=col;c.fillRect(i*64,0,64,h)});c.fillStyle='#fff';c.fillRect(0,0,w,h*.1);c.fillRect(0,h*.9,w,h*.1)},
desert:(c,w,h)=>{c.fillStyle='#e9c682';c.fillRect(0,0,w,h);c.strokeStyle='#c99a54';c.lineWidth=5;for(let y=20;y<h;y+=36){c.beginPath();for(let x=0;x<=w;x+=16)c.lineTo(x,y+Math.sin(x/32+y)*8);c.stroke()}c.fillStyle='#8a5a2b';const r=rng(2);for(let i=0;i<40;i++){c.beginPath();c.arc(r()*w,r()*h,4+r()*4,0,TAU);c.fill()}},
hallow:(c,w,h)=>{c.fillStyle='#ff7a1a';c.fillRect(0,0,w,h);c.fillStyle='#d65a00';for(let i=0;i<8;i++)c.fillRect(i*64,0,6,h);c.fillStyle='#2a1200';const fx=w*.5;[[-34],[34]].forEach(p=>{c.beginPath();c.moveTo(fx+p[0]-18,h*.5);c.lineTo(fx+p[0]+18,h*.5);c.lineTo(fx+p[0],h*.3);c.closePath();c.fill()});c.beginPath();c.moveTo(fx-50,h*.62);for(let i=0;i<=10;i++)c.lineTo(fx-50+i*10,h*.62+(i%2?-12:14));c.lineTo(fx+50,h*.75);c.lineTo(fx-50,h*.75);c.closePath();c.fill()}
};

/* ============================ themes ============================ */
const TH=[
{id:'candy',name:'Candyland',emoji:'🍭',top:'#ff9bd6',hor:'#ffe6f6',sun:'#fff3b0',sunS:70,hemiS:'#ffe6f6',hemiG:'#ff9bd0',lightC:'#fff2e6',lightI:1.5,
 pTop:'#ff8fc9',side:'#8b5a3c',dug:'#d69062',rim:'#ffffff',stair:'#f4c98f',stairTop:'#ff8fc9',ground:'#ffa5d6',cloud:'#fff6fb',
 bits:['#ff8ccb','#ffe066','#7ad0ff','#a8f0c6','#ffffff'],amb:{col:'#ffdf5e',vy:-2,vx:.3,size:.28},
 props:[
  {n:650,s:[.9,1.7],parts:[{g:'cyl',c:'#ffffff',sx:.35,sy:7,sz:.35,dy:3.5},{g:'sph',c:['#ff6fb5','#7ad0ff','#ffd45e','#a07cff','#7affc0'],sx:2.8,sy:2.8,sz:2.8,dy:8}]},
  {n:520,s:[.8,1.7],parts:[{g:'hemi',c:['#ff5a8a','#6ad06a','#ffb020','#5aa8ff','#b07cff'],sx:3.2,sy:3.2,sz:3.2,dy:0}]},
  {n:160,s:[.8,1.5],parts:[{g:'cyl',c:['#ffffff','#ff7a9c'],sx:3.2,sy:.5,sz:3.2,dy:.25}]}
 ]},
{id:'forest',name:'Forest',emoji:'🌲',top:'#6fb7ee',hor:'#dff3d2',sun:'#fff1a0',sunS:60,hemiS:'#e6f7d0',hemiG:'#3f7a3f',lightC:'#fff6dd',lightI:1.5,
 pTop:'#5fb84a',side:'#6b4a2b',dug:'#8a6a3f',rim:'#4aa23a',stair:'#9b6b3c',stairTop:'#6fbf4a',ground:'#2d6e38',cloud:'#ffffff',
 bits:['#6fbf4a','#3e8f4d','#8bd45a','#a0703a','#ffe9a8'],amb:{col:'#9bd35a',vy:-1.5,vx:.8,size:.3},
 props:[
  {n:1200,s:[.9,1.8],parts:[{g:'cyl',c:'#6b4a2b',sx:.6,sy:3,sz:.6,dy:1.5},{g:'cone',c:['#2f8f45','#3da04a','#27783a','#348f4c'],sx:3.1,sy:10,sz:3.1,dy:8}]},
  {n:520,s:[.9,1.6],parts:[{g:'cyl',c:'#6b4a2b',sx:.7,sy:4,sz:.7,dy:2},{g:'sph',c:['#3da04a','#4cb556','#2f8f45'],sx:3.4,sy:3.2,sz:3.4,dy:6.2}]},
  {n:260,s:[.7,1.4],parts:[{g:'dod',c:['#7a7f84','#8d9297'],sx:1.8,sy:1.2,sz:1.6,dy:.6}]}
 ]},
{id:'sun',name:'Sunflower Field',emoji:'🌻',top:'#7fd0ff',hor:'#fff4c4',sun:'#fff0a0',sunS:90,hemiS:'#fff4c4',hemiG:'#a3a23a',lightC:'#fff0c2',lightI:1.6,
 pTop:'#8cc03f',side:'#7a4f26',dug:'#b48a45',rim:'#6fa332',stair:'#c98a3e',stairTop:'#ffd23f',ground:'#a9b83b',cloud:'#ffffff',
 bits:['#ffd21f','#ffc800','#6b3f12','#4aa23a','#fff3b0'],amb:{col:'#ffe770',vy:1,vx:.6,size:.3},
 props:[
  {n:2300,s:[.8,1.5],parts:[{g:'cyl',c:'#3f8f2e',sx:.3,sy:8,sz:.3,dy:4},{g:'cyl',c:['#ffd21f','#ffc800','#ffdd44'],sx:2.9,sy:.4,sz:2.9,dy:8.2},{g:'cyl',c:'#6b3f12',sx:1.5,sy:.6,sz:1.5,dy:8.4}]},
  {n:120,s:[.9,1.4],parts:[{g:'cyl',c:'#d9b24a',sx:3,sy:3,sz:3,dy:1.5}]}
 ]},
{id:'veg',name:'Veggie Garden',emoji:'🥕',top:'#8fd5ff',hor:'#fdf3d1',sun:'#fff3b0',sunS:70,hemiS:'#fdf3d1',hemiG:'#6aa04a',lightC:'#fff6e0',lightI:1.5,
 pTop:'#5fa83a',side:'#6a4328',dug:'#a77548',rim:'#3f862f',stair:'#c98a4e',stairTop:'#ffb35c',ground:'#6b4a2c',cloud:'#ffffff',
 bits:['#ff8a1f','#e0453b','#2f9e44','#9b59d0','#b6e36a'],amb:{col:'#ffffff',vy:-.8,vx:.5,size:.22},groundRows:true,
 props:[
  {n:700,s:[.9,1.6],parts:[{g:'sph',c:['#a8e063','#8fd05a'],sx:3,sy:2.6,sz:3,dy:1.3}]},
  {n:600,s:[.9,1.6],parts:[{g:'sph',c:['#e8443a','#ff5a4a'],sx:2.8,sy:2.6,sz:2.8,dy:1.3}]},
  {n:450,s:[.9,1.6],parts:[{g:'cyl',c:'#9bd36a',sx:.5,sy:2.4,sz:.5,dy:1.2},{g:'sph',c:['#2f9e44','#3fb054'],sx:2.8,sy:2.4,sz:2.8,dy:3.4}]},
  {n:450,s:[.9,1.5],parts:[{g:'sph',c:['#8e44ad','#7d3c98'],sx:1.8,sy:3.4,sz:1.8,dy:1.7},{g:'cone',c:'#3fa04a',sx:1.4,sy:1,sz:1.4,dy:3.6}]},
  {n:350,s:[.9,1.4],parts:[{g:'sph',c:'#ff9a2e',sx:3,sy:2.3,sz:3,dy:1.2}]}
 ]},
{id:'xmas',name:'Christmas Land',emoji:'🎄',top:'#5b7fc7',hor:'#e8f0ff',sun:'#fffbe0',sunS:50,hemiS:'#e8f0ff',hemiG:'#9bb0d0',lightC:'#eef3ff',lightI:1.5,
 pTop:'#f4fbff',side:'#7b5a3a',dug:'#cfe0ee',rim:'#ffffff',stair:'#d4262f',stairTop:'#ffffff',ground:'#f1f8ff',cloud:'#f2f6ff',
 bits:['#ffffff','#d4262f','#1f8a4a','#ffd23f','#cfe6ff'],amb:{col:'#ffffff',vy:-4,vx:.6,size:.34},
 props:[
  {n:1000,s:[.9,1.8],parts:[{g:'cyl',c:'#6b4a2b',sx:.6,sy:3,sz:.6,dy:1.5},{g:'cone',c:['#1f8a4a','#2a9d5a','#1b7a41'],sx:3.2,sy:9,sz:3.2,dy:7},{g:'cone',c:'#ffffff',sx:2.3,sy:4,sz:2.3,dy:9.5}]},
  {n:520,s:[.8,1.5],parts:[{g:'box',c:['#d4262f','#1f8a4a','#ffd23f','#2f6fdd'],sx:2.6,sy:2.6,sz:2.6,dy:1.3},{g:'box',c:'#ffffff',sx:.5,sy:2.7,sz:2.7,dy:1.3}]},
  {n:200,s:[.8,1.4],parts:[{g:'sph',c:'#ffffff',sx:2.2,sy:2.2,sz:2.2,dy:1.1},{g:'sph',c:'#ffffff',sx:1.6,sy:1.6,sz:1.6,dy:3.1},{g:'sph',c:'#ffffff',sx:1.1,sy:1.1,sz:1.1,dy:4.5}]}
 ]},
{id:'ocean',name:'Ocean Reef',emoji:'🏝️',top:'#3aa0e6',hor:'#d7f4ff',sun:'#fff7c4',sunS:80,hemiS:'#d7f4ff',hemiG:'#1b7fd1',lightC:'#fff6dd',lightI:1.6,
 pTop:'#f2d98d',side:'#b08a4a',dug:'#d9bb6f',rim:'#fff3c0',stair:'#c99a54',stairTop:'#fff0c0',ground:'#1b86d8',cloud:'#ffffff',
 bits:['#fff0c0','#7ad0ff','#ffffff','#ff8a8a','#ffd23f'],amb:{col:'#d9f4ff',vy:3,vx:.2,size:.3},water:true,
 props:[
  {n:150,s:[.9,1.8],parts:[{g:'cyl',c:'#f2d98d',sx:6,sy:1,sz:6,dy:.5},{g:'cyl',c:'#a0703a',sx:.4,sy:7,sz:.4,dy:4.5},{g:'sph',c:'#2f9e44',sx:3.2,sy:1,sz:3.2,dy:8.2}]},
  {n:110,s:[.9,1.5],parts:[{g:'box',c:'#a0703a',sx:3.4,sy:1.1,sz:1.4,dy:.55},{g:'box',c:'#ffffff',sx:.15,sy:4.4,sz:2.6,dy:3.3}]},
  {n:360,s:[.8,1.6],parts:[{g:'sph',c:['#ff7aa0','#ff9a4d','#ffd1a1','#ff6f91'],sx:2.2,sy:1.3,sz:2.2,dy:.2}]}
 ]},
{id:'desert',name:'Desert',emoji:'🏜️',top:'#63b6f0',hor:'#fdebc8',sun:'#fff3c0',sunS:95,hemiS:'#fdebc8',hemiG:'#c9a05a',lightC:'#fff0cc',lightI:1.7,
 pTop:'#ecc47a',side:'#b9824a',dug:'#cfa05a',rim:'#f5d896',stair:'#d9a860',stairTop:'#f5d896',ground:'#e7c07a',cloud:'#fff8ec',
 bits:['#f5d896','#e2b66a','#c9a05a','#6aa84f','#ffe9b0'],amb:{col:'#f3d79b',vy:0,vx:3,size:.22},
 props:[
  {n:140,s:[.9,1.7],parts:[{g:'sph',c:['#e7c07a','#dcb468','#f0cd8a'],sx:15,sy:3,sz:11,dy:0}]},
  {n:420,s:[.8,1.5],parts:[{g:'cyl',c:'#3f9b4a',sx:.8,sy:6,sz:.8,dy:3},{g:'cyl',c:'#3f9b4a',sx:.5,sy:3,sz:.5,dy:4.4,x:1.2},{g:'cyl',c:'#3f9b4a',sx:.5,sy:2.4,sz:.5,dy:3.8,x:-1.2}]},
  {n:36,s:[.8,2],parts:[{g:'cone4',c:['#e2b66a','#d9a860'],sx:10,sy:9,sz:10,dy:4.5}]}
 ]},
{id:'hallow',name:'Pumpkin Night',emoji:'🎃',top:'#2a1654',hor:'#ff9a4d',sun:'#fff2c9',sunS:80,hemiS:'#8a6bc9',hemiG:'#2a1a40',lightC:'#d9c9ff',lightI:1.15,
 pTop:'#4a3566',side:'#2b1f3a',dug:'#2e2144',rim:'#ff7a1a',stair:'#5b4573',stairTop:'#ff7a1a',ground:'#33224f',cloud:'#7c6a96',
 bits:['#ff7a1a','#ffd23f','#b58cff','#ffffff','#7c3aed'],amb:{col:'#ff9a3d',vy:2.5,vx:.3,size:.3},moon:true,
 props:[
  {n:850,s:[.8,1.8],parts:[{g:'sph',c:['#ff7a1a','#ff8c2a','#e86a10'],sx:3,sy:2.4,sz:3,dy:1.2},{g:'cyl',c:'#3a6b2a',sx:.4,sy:1,sz:.4,dy:2.8}]},
  {n:260,s:[.9,1.6],parts:[{g:'cyl',c:'#1d1524',sx:.7,sy:8,sz:.7,dy:4},{g:'cyl',c:'#1d1524',sx:.35,sy:4,sz:.35,dy:7,x:1.1},{g:'cyl',c:'#1d1524',sx:.3,sy:3,sz:.3,dy:6.4,x:-1}]},
  {n:300,s:[.8,1.4],parts:[{g:'box',c:['#9aa0a6','#868c92'],sx:1.8,sy:3,sz:.7,dy:1.5}]}
 ]}
];
TH.forEach(t=>{t.dec=DEC[t.id];t.ballTex=null});
const ballTexFor=th=>th.ballTex||(th.ballTex=tex(PAINT[th.id]));

/* ============================ floors ============================ */
const floors=[];
const worldGroup=new THREE.Group();scene.add(worldGroup);

function scatter(group,th,cx,cy,seed){
  const r=rng(seed);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(900,900),
    new THREE.MeshStandardMaterial({color:th.ground,roughness:th.water?.25:.95,metalness:th.water?.3:0,flatShading:true}));
  ground.rotation.x=-Math.PI/2;ground.position.set(cx,cy-.05,0);ground.receiveShadow=false;group.add(ground);
  if(th.groundRows){
    const c=document.createElement('canvas');c.width=64;c.height=8;const x=c.getContext('2d');x.fillStyle='#6b4a2c';x.fillRect(0,0,64,8);x.fillStyle='#4f351e';x.fillRect(0,0,64,3);
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,90);ground.material.map=t;ground.material.color.set('#ffffff');
  }
  const tmpM=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),sc=new THREE.Vector3(),col=new THREE.Color(),up=new THREE.Vector3(0,1,0);
  th.props.forEach(pr=>{
    const insts=[];for(let i=0;i<pr.n;i++)insts.push({x:cx+(r()-.5)*820,z:(r()-.5)*820,s:pr.s[0]+r()*(pr.s[1]-pr.s[0]),ry:r()*TAU,k:r()});
    pr.parts.forEach(part=>{
      const m=new THREE.InstancedMesh(GE[part.g],new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.85,flatShading:true}),pr.n);
      insts.forEach((it,i)=>{
        q.setFromAxisAngle(up,it.ry);
        const ox=(part.x||0)*it.s,c=Math.cos(it.ry),s=Math.sin(it.ry);
        p.set(it.x+ox*c,cy+part.dy*it.s,it.z-ox*s);sc.set(part.sx*it.s,part.sy*it.s,part.sz*it.s);
        tmpM.compose(p,q,sc);m.setMatrixAt(i,tmpM);
        const base=Array.isArray(part.c)?part.c[Math.floor(it.k*part.c.length*7.31)%part.c.length]:part.c;
        col.set(base);col.offsetHSL(0,0,(((it.k*97)%1)-.5)*.08);m.setColorAt(i,col);
      });
      m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.frustumCulled=false;group.add(m);
    });
  });
}

function makeFloorVisuals(f){
  const th=f.th,g=f.grp;g.position.set(f.ox,f.y,0);
  // platform
  const top=new THREE.Mesh(GE.box,mat(th.pTop));top.scale.set(50,.5,10);top.position.set(22,-.25,0);top.receiveShadow=true;g.add(top);
  const mid=new THREE.Mesh(GE.box,mat(th.side));mid.scale.set(50,1.1,10);mid.position.set(22,-1.05,0);g.add(mid);
  const cone=new THREE.Mesh(GE.cone,mat(th.side));cone.scale.set(25,14,5);cone.position.set(22,-8.6,0);cone.rotation.x=Math.PI;g.add(cone);
  const cone2=new THREE.Mesh(GE.cone,mat(th.side));cone2.scale.set(12,10,3);cone2.position.set(22,-12,0);cone2.rotation.x=Math.PI;cone2.rotation.y=.6;g.add(cone2);
  // rim bumps along the edges
  const rim=new THREE.InstancedMesh(GE.sph,mat(th.rim),72);const m4=new THREE.Matrix4(),pp=new THREE.Vector3(),qq=new THREE.Quaternion(),ss=new THREE.Vector3(.55,.38,.55);
  for(let i=0;i<36;i++){[5,-5].forEach((z,j)=>{pp.set(-2.6+i*1.4,0,z);m4.compose(pp,qq,ss);rim.setMatrixAt(i*2+j,m4)})}
  g.add(rim);
  // dug patch (where the ball has rolled the floor away)
  f.dug=new THREE.Mesh(GE.box,mat(th.dug));f.dug.position.set(FIELD0,.02,0);f.dug.scale.set(.01,.08,9.7);f.dug.receiveShadow=true;g.add(f.dug);
  // things growing out of the floor
  const r=rng(f.idx*7919+13);let u=5.2;
  while(u<FIELD1-.5){
    const type=Math.floor(r()*th.dec.length),v=r(),s=.9+r()*.45;
    const obj=th.dec[type](v);obj.position.set(u,0,(r()-.5)*.5);obj.rotation.y=r()*TAU;obj.scale.setScalar(s);g.add(obj);
    f.items.push({u,obj,s,eaten:false,g:1,i:f.items.length});u+=1.1+r()*.7;
  }
  // decoration at the back edge (not eatable)
  for(let i=0;i<16;i++){
    const type=Math.floor(r()*th.dec.length),obj=th.dec[type](r());const s=1.4+r()*1.2;
    obj.position.set(-2+i*3.1+r()*1.5,0,-3.2-r()*1.4);obj.rotation.y=r()*TAU;obj.scale.setScalar(s);g.add(obj);
  }
  // stairs: ghost (the empty space) + solid
  // no sign of the stairs - only railings that show where they will go
  {
    const L=Math.hypot(ST1-ST0,FH),ang=Math.atan2(FH,ST1-ST0);
    [-3.15,3.15].forEach(z=>{
      [1.15,.55].forEach((hy,j)=>{const r=new THREE.Mesh(GE.box,mat(j?th.stair:th.stairTop));r.scale.set(L,j?.09:.14,.14);r.position.set((ST0+ST1)/2,FH/2+hy,z);r.rotation.z=ang;g.add(r)});
      const np=11;for(let i=0;i<=np;i++){const x=ST0+(ST1-ST0)*i/np,top=FH*i/np+1.2;const p=new THREE.Mesh(GE.cyl,mat(th.stair));p.scale.set(.1,top,.1);p.position.set(x,top/2,z);g.add(p);
        const k=new THREE.Mesh(GE.sph,mat(th.stairTop));k.scale.setScalar(.17);k.position.set(x,top+.03,z);g.add(k)}
    });
  }
  for(let i=1;i<=f.N;i++){
    const x=ST0+(i-.5)*f.w,hh=i*f.h;
    const so=new THREE.Group();so.position.set(x,0,0);so.visible=false;
    const body=new THREE.Mesh(GE.box,mat(th.stair));body.scale.set(f.w,hh,6);body.position.y=hh/2;body.castShadow=true;body.receiveShadow=true;so.add(body);
    const cap=new THREE.Mesh(GE.box,mat(th.stairTop));cap.scale.set(f.w+.03,.12,6.05);cap.position.y=hh-.06;cap.castShadow=true;cap.receiveShadow=true;so.add(cap);
    g.add(so);f.solid[i]=so;
  }
  // goal star
  f.star=new THREE.Mesh(GE.oct,new THREE.MeshStandardMaterial({color:'#ffd21f',emissive:'#ffb000',emissiveIntensity:.8,flatShading:true}));
  f.star.scale.set(.9,1.3,.5);f.star.position.set(ST1+1.5,FH+2.6,0);g.add(f.star);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:'#ffe066',transparent:true,opacity:.6,depthWrite:false}));halo.scale.set(5,5,1);halo.position.copy(f.star.position);g.add(halo);f.halo=halo;
  // clouds around this floor
  const cl=new THREE.InstancedMesh(GE.sph,new THREE.MeshBasicMaterial({color:th.cloud,transparent:true,opacity:.9}),90);
  let ci=0;const cm=new THREE.Matrix4();
  for(let k=0;k<16;k++){
    const cx=-30+r()*130,cy=-40+r()*70,cz=-80+r()*60,sc=2+r()*2.6;
    const puffs=3+Math.floor(r()*2);
    for(let j=0;j<puffs&&ci<90;j++){pp.set(cx+j*sc*.9,cy+Math.sin(j*2)*sc*.2,cz);ss.set(sc*(1+.3*Math.sin(j)),sc*.6,sc*.8);qq.identity();cm.compose(pp,qq,ss);cl.setMatrixAt(ci++,cm)}
  }
  for(;ci<90;ci++){pp.set(0,-9999,0);ss.set(1,1,1);cm.compose(pp,qq,ss);cl.setMatrixAt(ci,cm)}
  cl.frustumCulled=false;g.add(cl);
  g.traverse(o=>{if(o.isMesh&&o.material&&!o.castShadow&&o.parent&&o.parent.parent===g&&o!==top&&o!==mid)o.castShadow=false});
}
function getFloor(k){
  if(floors[k])return floors[k];
  const th=TH[k%TH.length],N=30;
  const f={idx:k,th,N,ox:k*FW,y:k*FH,w:(ST1-ST0)/N,h:FH/N,B:0,born:[],items:[],solid:[],regrowT:-9,startU:START_U,eatenU:START_U,grp:new THREE.Group(),patch:null,patchK:0};
  f.rate=Math.ceil(1.3*N)/(FIELD1-START_U);
  makeFloorVisuals(f);worldGroup.add(f.grp);floors[k]=f;return f;
}
function ensurePatch(f){
  if(f.patch)return;
  f.patch=new THREE.Group();scatter(f.patch,f.th,f.ox+22,f.y-120,f.idx*31+5);f.patch.visible=false;worldGroup.add(f.patch);
}
const surfaceH=(f,u)=>u<=ST0?0:f.h*Math.min(f.B,Math.ceil((u-ST0)/f.w));

/* ============================ actors ============================ */
const radiusFor=m=>Math.min(2.6,.25+.3*Math.sqrt(Math.max(0,m)));
const ballMat=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.45,metalness:0});
const ballMesh=new THREE.Mesh(new THREE.SphereGeometry(1,36,24),ballMat);ballMesh.castShadow=true;scene.add(ballMesh);
// the kid
const kid=new THREE.Group();scene.add(kid);
const skin='#ffcfa0';
const legL=new THREE.Group(),legR=new THREE.Group(),armL=new THREE.Group(),armR=new THREE.Group();
legL.position.set(0,1.05,-.22);legR.position.set(0,1.05,.22);
[legL,legR].forEach(l=>{const m=add(l,'cyl','#2d3a63',.17,1.0,.17,0,-.5,0);m.castShadow=true;const s=add(l,'sph','#ffffff',.26,.18,.3,.08,-1.0,0);s.castShadow=true;kid.add(l)});
const body=add(kid,'box','#ff5d73',.7,1.1,1.0,0,1.65,0);body.castShadow=true;body.scale.set(.75,1.15,1.0);
armL.position.set(.1,2.05,-.55);armR.position.set(.1,2.05,.55);
[armL,armR].forEach(a=>{const m=add(a,'cyl',skin,.14,.95,.14,0,-.45,0);m.castShadow=true;kid.add(a)});
const head=add(kid,'sph',skin,.58,.58,.58,0,2.75,0);head.castShadow=true;
const cap=add(kid,'hemi','#2f80ff',.64,.55,.64,0,2.85,0);cap.castShadow=true;
add(kid,'box','#2f80ff',.55,.07,.5,.55,2.86,0);
add(kid,'sph','#222',.07,.09,.07,.5,2.8,-.2);add(kid,'sph','#222',.07,.09,.07,.5,2.8,.2);
add(kid,'sph','#ff8c8c',.08,.06,.1,.5,2.6,-.33).scale.set(.06,.06,.1);add(kid,'sph','#ff8c8c',.08,.06,.1,.5,2.6,.33).scale.set(.06,.06,.1);

/* particles */
const PN=400,pPos=new Float32Array(PN*3),pCol=new Float32Array(PN*3),pVel=new Float32Array(PN*3),pLife=new Float32Array(PN);
for(let i=0;i<PN;i++)pPos[i*3+1]=-99999;
const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));pGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));
const pts=new THREE.Points(pGeo,new THREE.PointsMaterial({size:.55,vertexColors:true,sizeAttenuation:true,transparent:true,opacity:.95,depthWrite:false}));pts.frustumCulled=false;scene.add(pts);
let pHead=0;const tc=new THREE.Color();
function puff(x,y,z,n,cols,spd){for(let i=0;i<n;i++){const j=pHead++%PN;const a=Math.random()*TAU,b=Math.random()*Math.PI,s=(.3+Math.random())*(spd||6);
  pPos[j*3]=x;pPos[j*3+1]=y;pPos[j*3+2]=z;pVel[j*3]=Math.cos(a)*Math.sin(b)*s;pVel[j*3+1]=Math.cos(b)*s*.8+3;pVel[j*3+2]=Math.sin(a)*Math.sin(b)*s;pLife[j]=.6+Math.random()*.5;
  tc.set(cols[Math.floor(Math.random()*cols.length)]);pCol[j*3]=tc.r;pCol[j*3+1]=tc.g;pCol[j*3+2]=tc.b}}
function stepParticles(dt){for(let i=0;i<PN;i++){if(pLife[i]>0){pLife[i]-=dt;pVel[i*3+1]-=16*dt;pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;if(pLife[i]<=0)pPos[i*3+1]=-99999}}pGeo.attributes.position.needsUpdate=true;pGeo.attributes.color.needsUpdate=true}

/* ambient floaty stuff (snow, petals, bubbles, ...) */
const AN=420,aPos=new Float32Array(AN*3);const ar=rng(77);
for(let i=0;i<AN;i++){aPos[i*3]=(ar()-.5)*70;aPos[i*3+1]=(ar()-.5)*50;aPos[i*3+2]=(ar()-.5)*50}
const aGeo=new THREE.BufferGeometry();aGeo.setAttribute('position',new THREE.BufferAttribute(aPos,3));
const aMat=new THREE.PointsMaterial({size:.3,color:'#ffffff',transparent:true,opacity:.85,depthWrite:false,sizeAttenuation:true});
const ambient=new THREE.Points(aGeo,aMat);ambient.frustumCulled=false;scene.add(ambient);
let amb={vy:-2,vx:.3};

/* ============================ state ============================ */
let F=getFloor(0),state='title',T=0,blockedT=0,tmp={text:'',t:0},hintShown='';
const P={u:2.2,face:1,side:1,y:0,by:0,run:0,mass:0,rD:radiusFor(0),ang:0,spawnT:0,moving:false,yaw:0};
const keys={l:false,r:false,down:false},touch={l:false,r:false,look:false};
const axis=()=>((keys.r||touch.r)?1:0)-((keys.l||touch.l)?1:0);

// environment blending
const env={top:new THREE.Color(TH[0].top),hor:new THREE.Color(TH[0].hor),hemiS:new THREE.Color(TH[0].hemiS),hemiG:new THREE.Color(TH[0].hemiG),lightC:new THREE.Color(TH[0].lightC),lightI:TH[0].lightI,sun:new THREE.Color(TH[0].sun),sunS:TH[0].sunS};
const envT=new THREE.Color();
function applyThemeInstant(th){env.top.set(th.top);env.hor.set(th.hor);env.hemiS.set(th.hemiS);env.hemiG.set(th.hemiG);env.lightC.set(th.lightC);env.lightI=th.lightI;env.sun.set(th.sun);env.sunS=th.sunS}
function stepEnv(dt,th){
  const k=Math.min(1,dt*1.6);
  env.top.lerp(envT.set(th.top),k);env.hor.lerp(envT.set(th.hor),k);env.hemiS.lerp(envT.set(th.hemiS),k);env.hemiG.lerp(envT.set(th.hemiG),k);
  env.lightC.lerp(envT.set(th.lightC),k);env.sun.lerp(envT.set(th.sun),k);env.lightI+=(th.lightI-env.lightI)*k;env.sunS+=(th.sunS-env.sunS)*k;
  skyMat.uniforms.top.value.copy(env.top);skyMat.uniforms.hor.value.copy(env.hor);scene.fog.color.copy(env.hor);
  hemi.color.copy(env.hemiS);hemi.groundColor.copy(env.hemiG);hemi.intensity=.9;sunL.color.copy(env.lightC);sunL.intensity=env.lightI;
  sunSpr.material.color.copy(env.sun);sunSpr.scale.setScalar(env.sunS*3);
  aMat.color.set(th.amb.col);aMat.size=th.amb.size;amb=th.amb;
}

function buildStair(){
  F.B++;P.mass-=1;F.born[F.B]=T;
  F.solid[F.B].visible=true;
  sfx.stair(F.B);
  puff(F.ox+ST0+(F.B-.5)*F.w,F.y+F.B*F.h+.3,0,14,F.th.bits,5);
}
function checkRegrow(){
  const rem=(FIELD1-F.eatenU)*F.rate,need=F.N-F.B;
  if(P.mass+rem<need-.001){
    // only grow back what is missing (plus a little), so the 2nd ball is just the leftovers + a bit more
    const deficit=need-(P.mass+rem)+1.5,len=Math.min(FIELD1-F.startU,rem/F.rate+deficit/F.rate);
    F.eatenU=FIELD1-len;
    F.regrowT=T;F.items.forEach(it=>{if(it.u>F.eatenU+.25){it.eaten=false;it.g=0;it.obj.visible=true}});
    sfx.grow();say('A little more floor grew back! Go back and roll your ball over it!',3.2);
  }
}
function say(text,secs){tmp.text=text;tmp.t=secs}

let patchCur=null;
function setPatchFor(f){
  ensurePatch(f);
  if(patchCur&&patchCur!==f){const old=patchCur;old.patchOut=T;setTimeout(()=>{if(patchCur!==old)old.patch.visible=false},1300)}
  f.patch.visible=true;f.patchIn=T;patchCur=f;
}
function switchFloor(nf,du){
  F=nf;P.u+=du;
  getFloor(nf.idx+1);setPatchFor(nf);
  showBanner(`Floor ${nf.idx+1}: ${nf.th.emoji} ${nf.th.name}!`);
}
function showBanner(t){const b=$('banner');b.textContent=t;b.classList.remove('show');void b.offsetWidth;b.classList.add('show')}

function stepPlay(dt){
  const md=axis(),SPEED=9.5;
  P.spawnT+=dt;
  if(md!==0)P.face=md;
  P.side+=(P.face-P.side)*Math.min(1,dt*9);
  const off=P.rD+.7,oldU=P.u;
  let nu=P.u+md*SPEED*dt;
  if(F.idx===0){const minU=1.5+(P.side<0?off:0);if(nu<minU)nu=minU}
  let bu=nu+P.side*off,guard=0;
  while(F.B<F.N&&bu>ST0+F.B*F.w&&guard++<4){
    if(P.mass>=1){buildStair();bu=nu+P.side*off}
    else{nu=ST0+F.B*F.w-P.side*off;bu=ST0+F.B*F.w;blockedT=2.4;sfx.block(T);checkRegrow();break}
  }
  P.u=nu;
  if(F.B===F.N&&nu>=ST1+.5){const dd=nu-oldU;switchFloor(getFloor(F.idx+1),-FW);sfx.win();puff(P.u+F.ox,F.y+2,0,60,['#ffe066','#ff7ac0','#7ad0ff','#a8f0c6','#ffffff'],10);if(P.mass>=1)say('Your leftover ball came with you!',3);nu=P.u}
  else if(F.idx>0&&nu<-2.8){switchFloor(getFloor(F.idx-1),FW);nu=P.u}
  const dx=nu-oldU-(Math.abs(nu-oldU)>20?(nu-oldU>0?-FW:FW):0);
  P.moving=Math.abs(md)>0&&Math.abs(dx)>.0005;
  P.run+=Math.abs(dx);P.ang-=dx/Math.max(.3,P.rD);
  bu=P.u+P.side*off;
  if(dx>0&&surfaceH(F,bu)===0&&F.eatenU<FIELD1){
    const a=Math.max(bu-dx,F.eatenU),b=Math.min(bu,FIELD1);
    if(b>a)P.mass=Math.min(70,P.mass+(b-a)*F.rate);
    if(bu>F.eatenU)F.eatenU=Math.min(bu,FIELD1);
  }
  for(const it of F.items){if(!it.eaten&&it.u<=F.eatenU+.25){it.eaten=true;puff(F.ox+it.u,F.y+1,0,6,F.th.bits,4);sfx.eat(T)}}
  if(P.mass>=1&&blockedT>0)blockedT=0;
  if(blockedT>0)blockedT-=dt;
  P.rD+=(radiusFor(P.mass)-P.rD)*Math.min(1,dt*7);
  P.y+=(F.y+surfaceH(F,P.u)-P.y)*Math.min(1,dt*14);
  P.by+=(F.y+surfaceH(F,P.u+P.side*(P.rD+.7))-P.by)*Math.min(1,dt*14);
}
function stepItems(dt){
  for(const it of F.items){
    if(it.eaten){if(it.g>0){it.g=Math.max(0,it.g-dt*4.5);it.obj.scale.setScalar(it.s*it.g);if(it.g<=0)it.obj.visible=false}}
    else if(it.g<1){it.g=Math.min(1,Math.max(0,(T-F.regrowT-it.i*.03)/.45));it.obj.visible=it.g>0;it.obj.scale.setScalar(Math.max(.001,it.s*easeBack(it.g)))}
  }
}

/* ============================ camera ============================ */
const cam={yaw:0,pitch:.22,tYaw:0,tPitch:.22,dist:27,idle:0,tx:5,ty:4,drag:false};
const DEF_PITCH=.22;
function stepCamera(dt){
  const lookDown=keys.down||touch.look;
  if(lookDown){cam.tPitch=1.3;cam.tYaw=0;cam.idle=0}
  else if(!cam.drag){cam.idle+=dt;if(cam.idle>2.2){cam.tPitch=DEF_PITCH;cam.tYaw=0}}
  const k=Math.min(1,dt*(lookDown?3.5:5));
  cam.pitch+=(cam.tPitch-cam.pitch)*k;cam.yaw+=(cam.tYaw-cam.yaw)*k;
  const px=F.ox+P.u,py=P.y;
  const tx=px+5*Math.cos(cam.pitch),ty=py+3.2;
  if(state==='title'){cam.tx=tx;cam.ty=ty}
  const f=Math.min(1,dt*4);cam.tx+=(tx-cam.tx)*f;cam.ty+=(ty-cam.ty)*f;
  const cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
  const d=cam.dist*(1+.0*sp);
  const w=clamp((cam.pitch-.3)/.9,0,1),tz=9*w,tyy=cam.ty-7*w;
  camera.position.set(cam.tx+Math.sin(cam.yaw)*cp*d,tyy+sp*d,tz+Math.cos(cam.yaw)*cp*d);
  camera.lookAt(cam.tx,tyy,tz);
}
// drag to look around
let dragLast=null;
cv.addEventListener('pointerdown',e=>{if(state==='title')return;cam.drag=true;cam.idle=0;dragLast={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!cam.drag||!dragLast)return;const dx=e.clientX-dragLast.x,dy=e.clientY-dragLast.y;dragLast={x:e.clientX,y:e.clientY};
  cam.tYaw=clamp(cam.tYaw+dx*.006,-1.3,1.3);cam.tPitch=clamp(cam.tPitch+dy*.006,-.15,1.45);cam.yaw=cam.tYaw;cam.pitch=cam.tPitch;cam.idle=0});
const endDrag=e=>{cam.drag=false;dragLast=null;cam.idle=0};
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);

/* ============================ HUD ============================ */
function updateHud(){
  $('hudL').textContent=`Floor ${F.idx+1}  ${F.th.emoji} ${F.th.name}`;
  $('stairsTxt').textContent=`🪜 ${F.B}/${F.N}`;
  $('meterFill').style.width=clamp(P.mass/Math.max(1,F.N)*100,0,100)+'%';
  let msg='';
  if(state==='play'){
    if(tmp.t>0){msg=tmp.text;tmp.t-=1/60}
    else if(blockedT>0)msg='Your ball is too small! Go back down the stairs and roll another ball!';
    else if(F.idx===0&&F.B===0&&F.eatenU-F.startU<.6&&P.mass<1)msg='Run → to roll a ball out of the floor!';
    else if(F.idx<2&&F.B===0&&P.mass>=8&&P.u<ST0-3)msg='Now run → with your ball between the railings to make stairs!';
    else if(F.idx===0&&F.B>=2&&F.B<4&&T<9999&&!lookHinted){lookHinted=true;say('Psst! Hold ↓ (or drag the screen) to look down at the world below!',4.5)}
  }
  if(msg!==hintShown){hintShown=msg;const h=$('hint');if(msg){h.textContent=msg;h.classList.add('on')}else h.classList.remove('on')}
}
let lookHinted=false;

/* ============================ main loop ============================ */
let lastT=performance.now();
function frame(){
  const nowT=performance.now(),dt=Math.min(.05,(nowT-lastT)/1000);lastT=nowT;T+=dt;
  if(state==='play'){stepPlay(dt);stepItems(dt)}
  else{P.spawnT=Math.max(P.spawnT,1);P.y+=(F.y-P.y)*.2;P.by=P.y}
  // actors
  const off=P.rD+.7,bx=F.ox+P.u+P.side*off;
  const sp=clamp(P.spawnT/.7,0,1),rise=(1-easeOut(sp))*P.rD*2.4;
  ballMesh.scale.setScalar(P.rD);ballMesh.position.set(bx,P.by+P.rD-rise,0);ballMesh.rotation.z=P.ang;
  if(ballMat.map!==ballTexFor(F.th)){ballMat.map=ballTexFor(F.th);ballMat.needsUpdate=true}
  kid.position.set(F.ox+P.u,P.y,0);
  const ty=P.face>0?0:Math.PI;P.yaw+=(ty-P.yaw)*Math.min(1,dt*14);kid.rotation.y=P.yaw;
  const ph=P.run*1.7,sw=P.moving?Math.sin(ph)*.9:0;
  legL.rotation.z=sw;legR.rotation.z=-sw;
  armL.rotation.z=-1.35+(P.moving?Math.sin(ph)*.12:0);armR.rotation.z=-1.35-(P.moving?Math.sin(ph)*.12:0);
  kid.position.y+=P.moving?Math.abs(Math.cos(ph))*.12:Math.sin(T*3)*.015;
  // patches grow / shrink
  for(const f of floors){if(!f||!f.patch)continue;
    let k=1;
    if(patchCur===f)k=easeOut(clamp((T-(f.patchIn||0))/1.1,0,1));
    else k=1-clamp((T-(f.patchOut||0))/1.1,0,1);
    f.patch.scale.set(1,Math.max(.0001,k),1);
    // scale about the patch's own height so props sprout out of / sink into the ground
    f.patch.position.y=f.y-120-(f.y-120)*Math.max(.0001,k)+0;
  }
  // floors: dug patch, stairs pop, star spin, visibility
  for(const f of floors){if(!f)continue;
    f.grp.visible=Math.abs(f.idx-F.idx)<=1;
    if(!f.grp.visible)continue;
    const w=Math.max(.01,f.eatenU-FIELD0);f.dug.scale.x=w;f.dug.position.x=FIELD0+w/2;
    for(let i=1;i<=f.B;i++){const k=clamp((T-f.born[i])/.3,0,1);f.solid[i].scale.y=Math.max(.05,easeBack(k))}
    f.star.rotation.y=T*1.6;f.star.position.y=FH+2.6+Math.sin(T*3)*.35;f.halo.position.y=f.star.position.y;
  }
  stepParticles(dt);
  stepEnv(dt,F.th);
  stepCamera(dt);
  // ambient particles drift around the camera
  for(let i=0;i<AN;i++){let x=aPos[i*3]+amb.vx*dt,y=aPos[i*3+1]+amb.vy*dt*.5,z=aPos[i*3+2]+Math.sin(T+i)*.2*dt;
    if(y<-25)y=25;if(y>25)y=-25;if(x>35)x=-35;if(x<-35)x=35;aPos[i*3]=x;aPos[i*3+1]=y;aPos[i*3+2]=z}
  aGeo.attributes.position.needsUpdate=true;ambient.position.set(camera.position.x*0+cam.tx,cam.ty,0);
  dome.position.copy(camera.position);
  const sd=new THREE.Vector3(.25,.42,-1).normalize().multiplyScalar(1500);sunSpr.position.copy(camera.position).add(sd);
  sunL.position.set(F.ox+P.u+14,P.y+30,18);sunL.target.position.set(F.ox+P.u,P.y,0);
  updateHud();
  renderer.render(scene,camera);
  requestAnimationFrame(frame);
}

/* ============================ input ============================ */
function startGame(){
  audioInit();state='play';P.spawnT=0;$('title').classList.add('hide');sfx.pop();setPatchFor(F);getFloor(1);
}
$('startBtn').addEventListener('click',startGame);
addEventListener('keydown',e=>{
  const k=e.key;
  if(k==='ArrowLeft'||k==='a'||k==='A'){keys.l=true;e.preventDefault()}
  else if(k==='ArrowRight'||k==='d'||k==='D'){keys.r=true;e.preventDefault()}
  else if(k==='ArrowDown'||k==='s'||k==='S'){keys.down=true;e.preventDefault()}
  else if((k==='Enter'||k===' ')&&state==='title'){startGame();e.preventDefault()}
  else if(k==='m'||k==='M')toggleMute();
  if(state==='play')audioInit();
});
addEventListener('keyup',e=>{
  const k=e.key;
  if(k==='ArrowLeft'||k==='a'||k==='A')keys.l=false;
  else if(k==='ArrowRight'||k==='d'||k==='D')keys.r=false;
  else if(k==='ArrowDown'||k==='s'||k==='S')keys.down=false;
});
addEventListener('blur',()=>{keys.l=keys.r=keys.down=false;touch.l=touch.r=touch.look=false;['padL','padR','look'].forEach(i=>$(i).classList.remove('down'))});
function bindPad(id,side){
  const el=$(id);
  const on=e=>{e.preventDefault();touch[side]=true;el.classList.add('down');audioInit()};
  const off=e=>{e.preventDefault();touch[side]=false;el.classList.remove('down')};
  el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);el.addEventListener('pointerleave',off);el.addEventListener('pointercancel',off);
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
bindPad('padL','l');bindPad('padR','r');bindPad('look','look');
function toggleMute(){muted=!muted;$('mute').textContent=muted?'🔇':'🔊'}
$('mute').addEventListener('click',toggleMute);

// start
applyThemeInstant(F.th);getFloor(1);setPatchFor(F);
window.RB={get F(){return F},get P(){return P},get state(){return state},floors,cam,keys,startGame,switchFloor,getFloor,TH,setMass(m){P.mass=m}};
requestAnimationFrame(frame);
