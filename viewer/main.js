import fans from './parts/fans.js';
import motherboard from './parts/motherboard.js';
import ram from './parts/ram.js';
import ssd from './parts/ssd.js';
import cooler from './parts/cooler.js';
import gpu from './parts/gpu.js';
import cables from './parts/cables.js';
import psuHdd from './parts/psu-hdd.js';
// ---------- this build: names, part list, case file, music and Showcase shots all come from build.json, next to this page
let BUILD=null;try{const r=await fetch('build.json');if(r.ok)BUILD=await r.json()}catch(e){console.error(e)}
const MUSIC=(BUILD&&BUILD.music)||{},CASE=Object.assign({glb:'case.glb',b64:'case.b64.txt'},BUILD&&BUILD.case);   // music is optional: with no song file the Showcase runs silent on the frame clock and the sound controls hide
const SHARE=document.body.dataset.mode==='share';
if(!MUSIC.mp3&&!MUSIC.b64)document.body.classList.add('nomusic');
// three.js r187 as ES modules. Loaded with import() so a failed download can say so on screen
let T=null,OrbitControls,GLTFLoader,UnrealBloomPass,ShaderPass,GTAOPass,MeshoptDecoder;
try{[T,{OrbitControls},{GLTFLoader},{UnrealBloomPass},{ShaderPass},{GTAOPass},{MeshoptDecoder}]=await Promise.all([import('three'),
  import('three/addons/controls/OrbitControls.js'),import('three/addons/loaders/GLTFLoader.js'),import('three/addons/postprocessing/UnrealBloomPass.js'),
  import('three/addons/postprocessing/ShaderPass.js'),import('three/addons/postprocessing/GTAOPass.js'),import('three/addons/libs/meshopt_decoder.module.js')])}catch(e){T=null;console.error(e)}
{
const PARTS=BUILD?BUILD.parts.map(p=>Object.assign({c:p.color},p)):[];
const $=s=>document.querySelector(s);
const cv=$('#c'),stage=$('#stage'),tip=$('#tip'),load=$('#load');
$('#parts').innerHTML=PARTS.map(p=>`<button class="part" data-p="${p.id}" aria-pressed="false" style="--c:${p.c}"><i class="dot"></i><div><b>${p.name}</b><span>${p.spec}</span></div></button>`).join('');
if(BUILD){document.title=BUILD.title;$('h1').textContent=BUILD.title;$('.sub').textContent=BUILD.subtitle;if(BUILD.note!=null)$('.note').textContent=BUILD.note;
  if(SHARE){const sh=BUILD.share||{};document.title=sh.title||'Check out my PC';$('.sub').textContent=(sh.prefix||'')+BUILD.subtitle}}
if(!BUILD){load.textContent='build.json did not load. Serve this folder over http (see README.md) and reload.';}
else if(!T){load.textContent='The 3D engine did not load. Reload to try again.';}
else{
const V=(x,y,z)=>new T.Vector3(x,y,z);
// ACES (same curve as before) plus a 1/255 dither in display space, so the dark studio gradient doesn't band. three runs this once, in its output step
T.ShaderChunk.tonemapping_pars_fragment=T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
 `vec3 CustomToneMapping( vec3 color ) { vec3 c = ACESFilmicToneMapping( color );
  vec3 s = mix( c * 12.92, 1.055 * pow( c, vec3( 1. / 2.4 ) ) - .055, step( .0031308, c ) );
  s = clamp( s + ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) / 255., 0., 1. );
  return mix( s / 12.92, pow( ( s + .055 ) / 1.055, vec3( 2.4 ) ), step( .04045, s ) ); }`);
const mkR=hdr=>new T.WebGLRenderer(Object.assign({canvas:cv,antialias:true,powerPreference:'high-performance'},hdr?{outputBufferType:T.HalfFloatType}:{}));
let R,HDR=true;try{R=mkR(true)}catch(e){HDR=false;R=mkR(false)}
R.setPixelRatio(Math.min(devicePixelRatio,2));
R.outputColorSpace=T.SRGBColorSpace;R.toneMapping=T.CustomToneMapping;R.toneMappingExposure=1;
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.shadowMap.autoUpdate=false;R.setClearColor(0x000000,0);
const S=new T.Scene(),DEG=Math.PI/180;
// studio environment: a dark room with softboxes, so black metal and glass pick up long highlights
function studioEnv(){
  const e=new T.Scene(),bm=(c,k)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide});
  e.add(new T.Mesh(new T.BoxGeometry(60,60,60),new T.MeshBasicMaterial({color:new T.Color(.03,.032,.038),side:T.BackSide})));
  const fl=new T.Mesh(new T.PlaneGeometry(60,60),bm(0xffffff,.09));fl.rotation.x=-Math.PI/2;fl.position.y=-7;e.add(fl);
  const box=(az,el,w,h,c,k)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),bm(c,k)),A=az*DEG,E=el*DEG;m.position.set(Math.sin(A)*Math.cos(E)*14,Math.sin(E)*14,Math.cos(A)*Math.cos(E)*14);m.lookAt(0,0,0);e.add(m)};
  box(200,66,11,8,0xffffff,2.6);     // overhead softbox, set back so a straight top view still reads black
  box(42,34,7,11,0xfff1e0,6);        // key, front right
  box(-62,14,9,9,0xcfe0ff,1.6);      // fill, front left
  box(214,22,2,14,0xbfe0ff,5);    // rim strip, back left
  box(136,10,1,18,0xffffff,5);    // rim strip, back right (streaks across the side glass)
  box(-150,34,5,6,0xdde8ff,1.5);       // back kicker
  box(-8,16,16,9,0xffffff,.7);       // broad front fill, a soft sheen on the flat front faces
  return e;
}
const pm=new T.PMREMGenerator(R);S.environment=pm.fromScene(studioEnv(),.025).texture;
const cam=new T.PerspectiveCamera(32,1,10,60000);
const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.dampingFactor=.08;ctl.minDistance=200;ctl.maxDistance=9000;ctl.autoRotateSpeed=1.4;
// post: the renderer's own HDR chain (r18x): scene (4x MSAA, half float) -> bloom -> vignette + fade -> ACES + dither + sRGB
let fin=null,ao=null,bloomFx=[];
if(HDR)try{
  const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},fade:{value:1},vig:{value:.42}},
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform sampler2D tDiffuse;uniform float fade,vig;varying vec2 vUv;
   void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec2 q=vUv-.5;c*=1.-vig*smoothstep(.12,.62,dot(q,q));gl_FragColor=vec4(c*fade,1.);}`});
  bloomFx=[new UnrealBloomPass(new T.Vector2(4,4),.5,.55,1.1),grade];fin=grade.uniforms;
  // ambient occlusion (GTAO): soft contact shading where parts meet (RAM in its slots, cables, fins, the case on the floor).
  // It runs at CSS-pixel resolution (half res on a 2x phone), skips see-through things that write no depth (the glass, the floor shadows, light halos), and switches itself off on a slow device
  try{ao=new GTAOPass(S,cam,4,4,undefined,{radius:250,thickness:250,distanceExponent:2,distanceFallOff:1,scale:1.6,samples:16},{radius:6,lumaPhi:10,depthPhi:2,normalPhi:3});
    ao.blendIntensity=1;ao.normalMaterial.side=T.DoubleSide;   // some meshes are only seen from inside (the curved monitor face)
    // glowing things (fan rings, LEDs, screens) are their own light, so occlusion fades out on bright pixels and the RGB stays as bright as before
    const bm=ao.blendMaterial;bm.uniforms.tScene={value:null};
    bm.fragmentShader=`uniform float intensity;uniform sampler2D tDiffuse,tScene;varying vec2 vUv;
    void main(){vec4 a=texture2D(tDiffuse,vUv);float l=dot(texture2D(tScene,vUv).rgb,vec3(.2126,.7152,.0722));
     gl_FragColor=vec4(mix(vec3(1.),a.rgb,intensity*(1.-smoothstep(.25,1.2,l))),a.a);}`;bm.needsUpdate=true;
    const rn=ao.render.bind(ao);ao.render=(r,w,rb,d)=>{bm.uniforms.tScene.value=rb.texture;rn(r,w,rb,d)};const sz=ao.setSize.bind(ao);ao.setSize=(w,h)=>{const k=Math.max(1,R.getPixelRatio());sz(Math.max(1,w/k|0),Math.max(1,h/k|0))};
    const hide=[],ov=ao._overrideVisibility.bind(ao),rv=ao._restoreVisibility.bind(ao);
    ao._overrideVisibility=()=>{ov();S.traverse(o=>{if(o.visible&&(o.isMesh||o.isSprite)&&o.material&&(o.material.transparent&&!o.material.depthWrite||o===dome)){o.visible=false;hide.push(o)}})};
    ao._restoreVisibility=()=>{rv();hide.forEach(o=>o.visible=true);hide.length=0};
  }catch(e){ao=null;console.warn('ambient occlusion off',e)}
  R.setEffects(ao?[ao,...bloomFx]:bloomFx);
}catch(e){fin=null;ao=null;bloomFx=[];console.warn('post effects off',e)}
// a slow device drops the ambient occlusion pass after its first few seconds of frames, so a phone keeps a smooth spin
// ?ao=on keeps it, ?ao=off turns it off
const AOQ=new URLSearchParams(location.search).get('ao');if(AOQ==='off'&&ao){R.setEffects(bloomFx);ao=null}
const aoWatch={n:0,t:0,done:!ao||AOQ==='on'};
function aoCheck(dt){if(aoWatch.done||document.hidden||load.isConnected)return;   // count only once the case is in
  if(++aoWatch.n<=30)return;aoWatch.t+=dt;   // the first frames compile shaders, so they don't count
  if(aoWatch.n>=120){aoWatch.done=true;if(aoWatch.t/(aoWatch.n-30)>1/40){R.setEffects(bloomFx);ao=null;console.info('ambient occlusion off: slow device')}}}
// lights: warm key with soft shadows, cool fill, two rims for the edges
const PI=Math.PI;
S.add(new T.HemisphereLight(0xdfe8ff,0x15171b,.18*PI));
const key=new T.DirectionalLight(0xfff1e2,1.0*PI);key.position.set(700,2000,1000);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0004;key.shadow.normalBias=1.5;key.shadow.radius=6;
Object.assign(key.shadow.camera,{left:-700,right:700,top:700,bottom:-700,near:200,far:5000});S.add(key);S.add(key.target);
const rim=new T.DirectionalLight(0x9fd0ff,.5*PI);rim.position.set(-1400,2300,-1300);S.add(rim);
const rim2=new T.DirectionalLight(0xffe2c4,.4*PI);rim2.position.set(1300,2100,-1500);S.add(rim2);
const fill=new T.DirectionalLight(0xbcd0ff,.35*PI);fill.position.set(-1300,500,1200);S.add(fill);

// ---------- helpers
const reg={};PARTS.forEach(p=>reg[p.id]=[]);
function tag(o,part){o.traverse(m=>{if(m.isMesh){m.userData.part=part;reg[part].push(m);m.castShadow=true;m.receiveShadow=true}});return o}
const std=(c,m,r,o)=>new T.MeshStandardMaterial(Object.assign({color:c,metalness:m,roughness:r},o||{}));
function B(w,h,d,mat,x,y,z,par){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);par.add(m);return m}
function orient(m,X,Y){const Z=X.clone().cross(Y);m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,Z));return m}
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function label(text,w,h,font,col,bg){return canvasTex(w,h,(g)=>{if(bg){g.fillStyle=bg;g.fillRect(0,0,w,h)}g.fillStyle=col;g.font=font;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2)})}
function sign(tex,w,h,par,pos,X,Y,bright){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,color:new T.Color(bright||1,bright||1,bright||1)}));m.position.copy(pos);orient(m,X,Y);par.add(m);return m}
const glowMats=[],PTK=333;   // point lights: candela per old unit at 1/d falloff (matches the r147 look at the parts' distance)

function glow(h,s,l,k,m){const em=!!m;m=m||new T.MeshBasicMaterial({color:new T.Color().setHSL(h,s,l).multiplyScalar(k)});m.userData.glow={h,s,l,k,em};glowMats.push(m);return m}   // pass a lit material to drive its emissive instead
const blackAlu=new T.MeshPhysicalMaterial({color:0x25272c,metalness:.9,roughness:.36,clearcoat:.35,clearcoatRoughness:.3,envMapIntensity:1.15});
const blackPlas=std(0x0c0d0f,.1,.55);
const satin=std(0xc9ccd1,1,.33);
const ZN=V(0,0,-1),YU=V(0,1,0);

// ---------- world groups: pc (whole computer), cad (case + parts, flipped for reversed mode)
const pc=new T.Group();S.add(pc);
// placement comes from build.json "case": reversed: true turns the case upside down (as the O11D EVO mounts in reversed mode) and lifts it by
// height mm so it stands on its feet; underLift lifts the 'under' group (feet + I/O, kept at the bottom); offsetX centres it; turn faces it to the viewer
const CP=Object.assign({reversed:false,height:0,underLift:0,offsetX:0,turn:180},CASE.placement);
const cad=new T.Group();pc.add(cad);if(CP.reversed){cad.rotation.z=Math.PI;cad.position.y=CP.height}
pc.rotation.y=CP.turn*DEG;pc.position.x=CP.offsetX;
const under=new T.Group();if(CP.reversed)under.scale.x=-1;under.position.y=CP.underLift;pc.add(under);
// ---------- studio: gradient backdrop, glossy floor with a blurred mirror reflection, soft shadows
const HZ=new T.Color(.016,.018,.023),ZEN=new T.Color(.0025,.003,.004),POOL=new T.Color(.05,.055,.068);
const dome=new T.Mesh(new T.SphereGeometry(30000,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{hz:{value:HZ},zn:{value:ZEN}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 hz,zn;varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(mix(hz,zn,smoothstep(0.,.5,y)),1.);}'}));
dome.renderOrder=-2;dome.frustumCulled=false;S.add(dome);
const studio=new T.Group();S.add(studio);
const rRT=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType}),vcam=new T.PerspectiveCamera(),texM=new T.Matrix4();
const floor=new T.Mesh(new T.CircleGeometry(26000,64),new T.ShaderMaterial({uniforms:{tR:{value:rRT.texture},texM:{value:texM},hz:{value:HZ},pool:{value:POOL},k:{value:.5}},
  vertexShader:'uniform mat4 texM;varying vec4 vR;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=texM*w;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform sampler2D tR;uniform vec3 hz,pool;uniform float k;varying vec4 vR;varying vec3 vW;
  void main(){float r=length(vW.xz);vec3 base=mix(pool,hz,smoothstep(120.,2400.,r));
   vec2 uv=vR.xy/vR.w;vec4 rf=vec4(0.);float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283;
   for(int i=0;i<14;i++){float fi=float(i)+.5,rr=sqrt(fi/14.)*.011;a+=2.39996;rf+=texture2D(tR,uv+vec2(cos(a),sin(a)*1.7)*rr);}rf/=14.;
   vec3 v=normalize(cameraPosition-vW);float fr=mix(.45,1.,pow(1.-clamp(v.y,0.,1.),3.))*(1.-smoothstep(500.,2000.,r));
   gl_FragColor=vec4(base*(1.-.6*rf.a*fr)+rf.rgb*k*fr,1.);}`}));
floor.rotation.x=-Math.PI/2;studio.add(floor);
const shFloor=new T.Mesh(new T.PlaneGeometry(3000,3000),new T.ShadowMaterial({opacity:.34,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
shFloor.rotation.x=-Math.PI/2;shFloor.position.y=.3;shFloor.receiveShadow=true;studio.add(shFloor);
const blob=new T.Mesh(new T.PlaneGeometry(620,860),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.85,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
  map:canvasTex(256,256,(g)=>{g.shadowColor='#000';g.shadowBlur=34;g.fillStyle='#000';g.fillRect(70,58,116,140);g.fillRect(70,58,116,140)})}));
blob.rotation.x=-Math.PI/2;blob.position.set(-9,.6,0);studio.add(blob);
function renderRefl(){
  const cp=cam.position;if(cp.y<2)return;
  const rot=new T.Matrix4().extractRotation(cam.matrixWorld),look=V(0,0,-1).applyMatrix4(rot).add(cp);
  vcam.position.set(cp.x,-cp.y,cp.z);vcam.up.set(0,1,0).applyMatrix4(rot);vcam.up.y*=-1;vcam.lookAt(look.x,-look.y,look.z);
  vcam.updateMatrixWorld();vcam.projectionMatrix.copy(cam.projectionMatrix);vcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  texM.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
  studio.visible=false;dome.visible=false;R.setRenderTarget(rRT);R.render(S,vcam);R.setRenderTarget(null);studio.visible=true;dome.visible=true;
}

// ---------- shared builders for the hand-modelled parts
const TAU=Math.PI*2;
function merge(list){let n=0;const gs=list.map(g=>{const q=g.index?g.toNonIndexed():g;n+=q.attributes.position.count;return q});
  const p=new Float32Array(n*3),nm=new Float32Array(n*3),uv=new Float32Array(n*2);let o=0;
  gs.forEach(g=>{p.set(g.attributes.position.array,o*3);nm.set(g.attributes.normal.array,o*3);if(g.attributes.uv)uv.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count});
  const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(p,3));r.setAttribute('normal',new T.BufferAttribute(nm,3));r.setAttribute('uv',new T.BufferAttribute(uv,2));return r}
const bx=(w,h,d,x,y,z,rz)=>{const g=new T.BoxGeometry(w,h,d);if(rz)g.rotateZ(rz);g.translate(x,y,z);return g};
const cyl=(r,h,x,y,z,ax,seg)=>{const g=new T.CylinderGeometry(r,r,h,seg||20);if(ax==='x')g.rotateZ(Math.PI/2);if(ax==='z')g.rotateX(Math.PI/2);g.translate(x,y,z);return g};
const M=(geo,mat,par)=>{const m=new T.Mesh(geo,mat);par.add(m);return m};
const poly=pts=>{const s=new T.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));s.closePath();return s};
const hole=(s,x,y,r)=>{const h=new T.Path();h.absarc(x,y,r,0,TAU,true);s.holes.push(h)};
const basis=(g,X,Y,Z,x,y,z)=>{g.applyMatrix4(new T.Matrix4().makeBasis(X,Y,Z).setPosition(x||0,y||0,z||0));return g};

const k={TAU,T,hole,cyl,bx,merge,glow,std,M,blackPlas,blackAlu,cad,canvasTex,tag,B,poly,basis,V,sign,label,orient,ZN,YU};
Object.assign(k,fans(k));const {spinners}=k;   // the 10 case fans plus the fan builder the cooler and GPU reuse: parts/fans.js

Object.assign(k,motherboard(k));   // the motherboard, its silkscreen, heatsinks, slots and the CPU: parts/motherboard.js
Object.assign(k,ram(k));   // the memory sticks: parts/ram.js
Object.assign(k,ssd(k));   // the M.2 SSD: parts/ssd.js
Object.assign(k,cooler(k));   // the CPU air cooler: parts/cooler.js
Object.assign(k,gpu(k));   // the graphics card: parts/gpu.js
Object.assign(k,cables(k));   // the sleeved power cables: parts/cables.js
Object.assign(k,psuHdd(k));   // the rear chamber: power supply and hard drive: parts/psu-hdd.js
// interior glow lights
const GLOWK=1.3*PTK;const glows=[[48,60,0,.86],[-60,217,-133,.47],[48,400,0,.78]].map(([x,y,z,h])=>{const l=new T.PointLight(new T.Color().setHSL(h,1,.55),GLOWK,560,1);l.userData.h=h;l.position.set(x,y,z);cad.add(l);return l});

// ---------- the case itself, from Lian Li's CAD
// The CAD export carries no normals (which left the whole case unlit, pure black). Build them here, splitting at hard edges
// so flat panels stay flat and the rounded corners stay smooth.
function creaseNormals(g,deg){
  const pos=g.attributes.position,idx=g.index?g.index.array:null;if(!idx)return g.computeVertexNormals();
  const nv=pos.count,nc=idx.length,cosT=Math.cos(deg*DEG),P=new Float32Array(nv*3);
  for(let i=0;i<nv;i++){P[i*3]=pos.getX(i);P[i*3+1]=pos.getY(i);P[i*3+2]=pos.getZ(i)}
  const head=new Int32Array(nv).fill(-1),next=new Int32Array(nc),src=new Uint32Array(nc),ref=new Float32Array(nc*3),acc=new Float32Array(nc*3),out=new Uint32Array(nc);let n=0;
  for(let f=0;f<nc;f+=3){
    const a=idx[f]*3,b=idx[f+1]*3,c=idx[f+2]*3,e1x=P[b]-P[a],e1y=P[b+1]-P[a+1],e1z=P[b+2]-P[a+2],e2x=P[c]-P[a],e2y=P[c+1]-P[a+1],e2z=P[c+2]-P[a+2];
    const nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x,l=Math.hypot(nx,ny,nz)||1,ux=nx/l,uy=ny/l,uz=nz/l;
    for(let j=0;j<3;j++){const v=idx[f+j];let k=head[v];
      while(k!==-1&&ref[k*3]*ux+ref[k*3+1]*uy+ref[k*3+2]*uz<cosT)k=next[k];
      if(k===-1){k=n++;next[k]=head[v];head[v]=k;src[k]=v;ref[k*3]=ux;ref[k*3+1]=uy;ref[k*3+2]=uz}
      acc[k*3]+=nx;acc[k*3+1]+=ny;acc[k*3+2]+=nz;out[f+j]=k}
  }
  const np=new Float32Array(n*3),nn=new Float32Array(n*3);
  for(let k=0;k<n;k++){const v=src[k]*3,l=Math.hypot(acc[k*3],acc[k*3+1],acc[k*3+2])||1;np[k*3]=P[v];np[k*3+1]=P[v+1];np[k*3+2]=P[v+2];nn[k*3]=acc[k*3]/l;nn[k*3+1]=acc[k*3+1]/l;nn[k*3+2]=acc[k*3+2]/l}
  g.setAttribute('position',new T.BufferAttribute(np,3));g.setAttribute('normal',new T.BufferAttribute(nn,3));g.setIndex(new T.BufferAttribute(out,1));
}
// black powder-coated steel: still black, but glossy enough that edges and bends catch the softboxes
const caseSteel=()=>new T.MeshPhysicalMaterial({color:0x17181b,metalness:.45,roughness:.44,clearcoat:.3,clearcoatRoughness:.35});
const LEDK=1.9;
const MAT={
 steel:caseSteel(),panel:caseSteel(),alu:blackAlu,under:blackAlu,
 mesh:std(0x1b1c20,.7,.5),rubber:std(0x070708,0,.95),
 glass:new T.MeshPhysicalMaterial({color:0x0b0f12,metalness:0,roughness:.03,transparent:true,opacity:.13,depthWrite:false,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.5,side:T.DoubleSide}),
 led:new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(LEDK,LEDK,LEDK)})
};
let ledGeo=null,ledS=null;const glassMeshes=[],panelMeshes=[];
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
load.textContent='Loading the case model…';
// streams with a progress count. Tries the .glb first, then the base64 copy (Claude artifacts don't serve .glb files)
async function grab(url){const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);const total=+r.headers.get('content-length')||0,rd=r.body.getReader();let got=0;const parts=[];
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;load.textContent=`Loading the case model… ${(got/1048576).toFixed(1)}${total?' / '+(total/1048576).toFixed(1):''} MB`}
  return new Blob(parts).arrayBuffer()}
const unb64=txt=>{const bin=atob(txt.trim()),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};
const glbOk=b=>b.byteLength>12&&new Uint32Array(b,0,1)[0]===0x46546C67;   // 'glTF' magic: a host that answers .glb with an HTML page is skipped
async function fetchCase(){try{const b=await grab(CASE.glb);if(glbOk(b))return b}catch(e){}return unb64(new TextDecoder().decode(await grab(CASE.b64)))}
fetchCase().then(buf=>loader.parse(buf,'',gl=>{
  gl.scene.updateMatrixWorld(true);
  const list=[];gl.scene.traverse(o=>{if(o.isMesh)list.push(o)});
  list.forEach(o=>{
    const nm=(o.material&&o.material.name)||(o.parent&&o.parent.name)||'';const k=MAT[nm]?nm:'steel';
    if(k!=='led'&&!o.geometry.attributes.normal)creaseNormals(o.geometry,k==='glass'?20:40);
    const m=new T.Mesh(o.geometry,MAT[k]);m.applyMatrix4(o.matrixWorld);m.userData.part='case';m.userData.cad=1;
    m.castShadow=k!=='glass'&&k!=='led';m.receiveShadow=k!=='led';
    if(k==='glass'){glassMeshes.push(m);m.renderOrder=2;m.visible=st.glass}
    if(k==='panel'){panelMeshes.push(m);m.visible=st.panel}
    if(k==='led'){ledGeo=m.geometry;const p=ledGeo.attributes.position,n=p.count,v=new T.Vector3(),bb=new T.Box3();ledS=new Float32Array(n);
      for(let i=0;i<n;i++)bb.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m.matrix));const sz=bb.getSize(new T.Vector3()).max(new T.Vector3(1,1,1));
      // the rainbow runs diagonally across the strips, scaled to the strips' own size, so any case's LED layout gets one full sweep
      for(let i=0;i<n;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrix);ledS[i]=((v.x-bb.min.x)/sz.x+(v.z-bb.min.z)/sz.z)*.5+v.y/(4*sz.y)}
      ledGeo.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3),3))}
    (k==='under'?under:cad).add(m);reg.case.push(m);
  });
  load.remove();
},err=>{load.textContent='The case model did not load. Reload to try again.'})).catch(()=>{load.textContent='The case model did not load. Reload to try again.'});

// ---------- desk scene
const desk=new T.Group();S.add(desk);desk.visible=false;
const wood=canvasTex(1024,256,(g,w,h)=>{g.fillStyle='#3b2a20';g.fillRect(0,0,w,h);let s=11;for(let i=0;i<140;i++){s=s*16807%2147483647;const y=s%h;g.strokeStyle=`rgba(${20+s%40},${12+s%20},8,.35)`;g.lineWidth=1+s%3;g.beginPath();g.moveTo(0,y);for(let x=0;x<=w;x+=64)g.lineTo(x,y+Math.sin(x/90+i)*4);g.stroke()}});
B(2400,30,800,new T.MeshPhysicalMaterial({map:wood,roughness:.5,clearcoat:.2,clearcoatRoughness:.45}),0,-15,-100,desk).receiveShadow=true;
[[-1150,-480],[1150,-480],[-1150,280],[1150,280]].forEach(p=>B(50,710,50,std(0x111214,.7,.35),p[0],-385,p[1],desk));
B(900,3,380,std(0x15171a,0,.95),150,1.5,80,desk).receiveShadow=true;
const wall=canvasTex(1024,512,(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#1b0f3a');gr.addColorStop(.5,'#5a1f6e');gr.addColorStop(1,'#0e6f78');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='rgba(255,255,255,.08)';for(let i=0;i<9;i++){g.beginPath();g.arc(w*(i/8),h*.8,120+i*20,0,7);g.fill()}});
const scrM=new T.MeshBasicMaterial({map:wall,color:new T.Color(1.2,1.2,1.2)});   // screens only emit: no glare spots from the key light
// room: back wall + floor so the desk is not floating in a void, and the screens wash the wall and desk with light
B(12000,5200,20,std(0x1e2026,0,.9),0,1500,-600,desk).receiveShadow=true;
B(12000,20,7000,std(0x17181b,.1,.6),0,-750,2700,desk).receiveShadow=true;
const halo=(x,y,w,h,rgb,k)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:new T.Color(k,k,k),
  map:canvasTex(256,256,(g)=>{const r=g.createRadialGradient(128,128,0,128,128,128);r.addColorStop(0,`rgba(${rgb},.9)`);r.addColorStop(.45,`rgba(${rgb},.28)`);r.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=r;g.fillRect(0,0,256,256)})}));m.position.set(x,y,-588);desk.add(m)};
halo(150,430,3000,1900,'120,70,255',.5);halo(-640,420,1900,1300,'40,190,200',.28);halo(960,420,1900,1300,'40,190,200',.28);
const deskL=[[150,420,260,0xb9a0ff,.5*1250,1900]].map(([x,y,z,c,i,d])=>{const l=new T.PointLight(c,0,d,1);l.userData.i=i;l.position.set(x,y,z);S.add(l);return l});
const mon=new T.Group();desk.add(mon);
const Rr=1000,arc=713/Rr,cz=-330+Rr;
const backC=new T.Mesh(new T.CylinderGeometry(Rr+20,Rr+20,410,64,1,true,Math.PI-arc/2,arc),new T.MeshPhysicalMaterial({color:0xaeb2b8,roughness:.3,clearcoat:.6,side:T.DoubleSide}));
const faceM=scrM.clone();faceM.side=T.BackSide;
const face=new T.Mesh(new T.CylinderGeometry(Rr,Rr,394,64,1,true,Math.PI-arc/2+.008,arc-.016),faceM);
const bez=new T.Mesh(new T.CylinderGeometry(Rr+2,Rr+2,410,64,1,true,Math.PI-arc/2,arc),std(0x0b0c0e,.2,.5,{side:T.BackSide}));
[backC,face,bez].forEach(m=>{m.position.set(150,400,cz);mon.add(m)});
const ring=new T.Mesh(new T.TorusGeometry(70,5,10,64),glow(.55,1,.55,2));ring.position.set(150,400,-362);mon.add(ring);
B(60,320,40,std(0xaeb2b8,.3,.35),150,180,-390,mon);B(300,14,230,std(0xaeb2b8,.3,.35),150,7,-380,mon);
function lenovo(x,ry){const g=new T.Group();g.position.set(x,0,-300);g.rotation.y=ry;mon.add(g);
  B(614,365,16,std(0x111214,.3,.5),0,380,0,g);const s=new T.Mesh(new T.PlaneGeometry(598,336),scrM);s.position.set(0,384,9.2);g.add(s);
  B(70,300,30,std(0x1a1b1e,.6,.4),0,160,-50,g);B(240,12,200,std(0x1a1b1e,.6,.4),0,6,-40,g)}
lenovo(-560,.4);lenovo(860,-.4);
tag(mon,'mon');

// ---------- state + views
const st={desk:false,glass:true,panel:true,rgb:true,spin:false,sel:null};
const CC=V(0,236,0);
const VIEWS={iso:[760,520,980],front:[0,260,1350],left:[1350,260,0],right:[-1350,260,0],back:[0,260,-1350],top:[1,1450,1]};
let tw=null,show=null;
function fly(p,t,ms=900){tw={p0:cam.position.clone(),t0:ctl.target.clone(),p1:p,t1:t,s:performance.now(),ms}}
const caseC=()=>{pc.updateMatrixWorld(true);return cad.localToWorld(V(9,235,0))};
function view(v){document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));
  const c=caseC(),o=V(...VIEWS[v]).applyAxisAngle(YU,pc.rotation.y-Math.PI);fly(c.clone().add(o),c)}
function resize(){const w=stage.clientWidth,h=stage.clientHeight,pr=R.getPixelRatio();R.setSize(w,h,false);
  rRT.setSize(Math.max(2,Math.round(w*pr*.5)),Math.max(2,Math.round(h*pr*.5)));cam.aspect=w/h;const A=1.1;cam.fov=w/h<A?2*Math.atan(Math.tan(16*Math.PI/180)*A/(w/h))*180/Math.PI:32;cam.updateProjectionMatrix()}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();
{const c0=caseC();ctl.target.copy(c0);cam.position.copy(c0).add(V(...VIEWS.iso))}
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>view(b.dataset.v));
const BTN={glass:['#bGlass','Glass on','Glass off'],panel:['#bPanel','Back panel on','Back panel off'],rgb:['#bRgb','RGB on','RGB off'],spin:['#bSpin','Turntable','Turntable'],desk:['#bScene','Desk scene','Desk scene']};
const APPLY={
  glass:()=>glassMeshes.forEach(m=>m.visible=st.glass),
  panel:()=>panelMeshes.forEach(m=>m.visible=st.panel),
  rgb:()=>{},spin:()=>{ctl.autoRotate=st.spin},
  desk:quiet=>{
    desk.visible=st.desk;studio.visible=!st.desk;key.intensity=(st.desk?.8:1)*PI;deskL.forEach(l=>l.intensity=st.desk?l.userData.i:0);
    Object.assign(key.shadow.camera,st.desk?{left:-1800,right:1800,top:1400,bottom:-1400}:{left:-700,right:700,top:700,bottom:-700});key.shadow.camera.updateProjectionMatrix();
    if(st.desk){pc.position.set(-1000,0,-160);pc.rotation.y=Math.PI+.35;if(!quiet)fly(V(-250,1000,3250),V(-200,330,-200),1100)}
    else{pc.position.set(-9,0,0);pc.rotation.y=Math.PI;if(!quiet)view('iso')}
  }};
function set(k,v,quiet){st[k]=v;const d=BTN[k],b=$(d[0]);b.setAttribute('aria-pressed',v);b.textContent=v?d[1]:d[2];APPLY[k](quiet)}
Object.keys(BTN).forEach(k=>$(BTN[k][0]).onclick=()=>set(k,!st[k]));
$('#exp').oninput=e=>{R.toneMappingExposure=+e.target.value};

// ---------- showcase soundtrack: optional. The kit ships with NO song: put your own song.mp3 (or song.b64.txt) next to this page.
// With no song the Showcase still runs, silent, on the frame clock. The timing in build.json "music" (bar length, loop, offset,
// drops, kick and accent onsets in seconds) was measured from the example build's track: re-measure it for your song (SKILL.md, "Showcase music").
const BAR=MUSIC.bar||1.90887,BEAT=BAR/4,BARS=MUSIC.bars||20,NB=BARS*4,LOOP=MUSIC.loop||BARS*BAR,OFF=MUSIC.offset||0;
const SND=(()=>{
  const KT=MUSIC.kicks||[];
  const ST=MUSIC.accents||[];
  let buf=null,pend=null,none=false;
  const dec=b=>new Promise((ok,no)=>{const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;new C(2,4800,48000).decodeAudioData(b,ok,no)});
  const mp3=()=>fetch(MUSIC.mp3).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(dec);
  const b64=()=>fetch(MUSIC.b64).then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{const s=atob(t.trim()),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return dec(u.buffer)});
  return{KT,ST,get buf(){return buf},get none(){return none},
    load(){return pend||(pend=mp3().catch(b64).then(b=>{buf=b;none=false;$('#credit').textContent=MUSIC.credit||'';document.body.classList.remove('nomusic');return b}).catch(()=>{pend=null;none=true;document.body.classList.add('nomusic');const s=$('#playS');if(s)s.textContent='About 40 seconds';return null}))},     // song.mp3 first, then the base64 copy
    live(v){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}try{if(!window.__unl){const e=window.__unl=new Audio('data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');e.loop=true;e.volume=0.01;e.setAttribute('playsinline','')}window.__unl.play().catch(()=>{})}catch(e){}const ctx=new AC(),vol=ctx.createGain(),tap=ctx.createGain();vol.gain.value=v;tap.connect(vol);vol.connect(ctx.destination);
      return{ctx,vol,tap,t0:null,next:0,max:1/0}},
    // queue each pass of the excerpt on the audio clock a little ahead of time; the last beat fades so the loop seam is clean
    pump(a){if(a.t0==null||!buf)return;const now=a.ctx.currentTime;
      while(a.next<a.max&&a.t0+a.next*LOOP<now+1.5){const T=a.t0+a.next*LOOP,late=Math.max(0,now+.02-T),s=a.ctx.createBufferSource(),g=a.tap.gain;s.buffer=buf;s.connect(a.tap);
        if(late<LOOP-.1)s.start(T+late,late,LOOP-late);
        g.setValueAtTime(1,Math.max(T,now));g.setValueAtTime(1,T+LOOP-.7*BEAT);g.linearRampToValueAtTime(0,T+LOOP-.01);a.next++}},
    // seconds since the music started, read from the audio clock. raw = as the recorder hears it, otherwise as the speakers play it
    clock(a,raw){const c=a.ctx.currentTime,lat=a.ctx.outputLatency||a.ctx.baseLatency||0,o=a.ctx.getOutputTimestamp?a.ctx.getOutputTimestamp():0;
      const e=o&&o.performanceTime?o.contextTime+(performance.now()-o.performanceTime)/1000:NaN,ok=e>c-.6&&e<=c+.05;
      return(raw?(ok?Math.min(c+.02,e+lat):c):(ok?e:c-lat))-a.t0}};
})();
SND.load();
// ---------- showcase: a looping camera tour cut to that excerpt. Keys are [beat, target x,y,z, azimuth, elevation, distance]; every segment starts on a bar line
const SEQ=BUILD.showcase.shots.map(q=>({desk:!!q.desk,keys:q.keys.map(k=>k.slice())}));   // build.json: each shot's keys are [beat, target x,y,z, azimuth, elevation, distance]
SEQ.forEach(s=>s.keys.forEach(k=>k[0]=OFF+k[0]*BEAT));
const DROP=16,DROP2=48,FLASH=[[16,4],[24,.5],[32,.5],[40,.6],[48,2.5],[64,.5],[72,.5]];   // beat, strength: a light hit on the drops and on each cut
const CALL=BUILD.showcase.captions.map(c=>[c.beat,c.until,c.title,c.name,c.spec]);   // build.json: each caption pops on its beat, moved onto the nearest real hit
CALL.forEach(c=>{const t=OFF+c[0]*BEAT;let b=t,m=.13;SND.KT.concat(SND.ST).forEach(x=>{const e=Math.abs(x-t);if(e<m){m=e;b=x}});c[0]=b;c[1]=OFF+c[1]*BEAT});
const co=$('#co'),app=$('.app'),sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*x*(x*(x*6-15)+10)};
const sweep={ph:0,amp:0},snd={on:true,vol:.8};let rgbK=1,beatK=0,coI=-1,au=null,rec=null;
const envAt=(A,t,k)=>{let l=-9;for(const x of A){if(x>t)break;l=x}return Math.exp(-(t-l)*k)};
const setExp=m=>{R.toneMappingExposure=+$('#exp').value*m};
function showAt(ts){
  const t=ts%LOOP,b=Math.max(0,(t-OFF)/BEAT),o=[];let si=0;while(si<SEQ.length-1&&t>=SEQ[si+1].keys[0][0])si++;
  const K=SEQ[si].keys,n=K.length-1;
  if(show.seq!==si){show.seq=si;if(st.desk!==SEQ[si].desk)set('desk',SEQ[si].desk,true)}
  let i=0;while(i<n-1&&t>K[i+1][0])i++;
  const h=K[i+1][0]-K[i][0],u=Math.min(1,Math.max(0,(t-K[i][0])/h)),u2=u*u,u3=u2*u;
  for(let c=1;c<7;c++){              // monotone cubic: smooth speed through the keys, no overshoot
    const sl=j=>(K[j+1][c]-K[j][c])/(K[j+1][0]-K[j][0]),m=j=>{if(j===0)return sl(0);if(j===n)return sl(n-1);const a=sl(j-1),b=sl(j);return a*b<=0?0:2*a*b/(a+b)};
    o[c]=(2*u3-3*u2+1)*K[i][c]+(u3-2*u2+u)*h*m(i)+(-2*u3+3*u2)*K[i+1][c]+(u3-u2)*h*m(i+1)}
  const A=o[4]*DEG,E=o[5]*DEG;ctl.target.set(o[1],o[2],o[3]);
  cam.position.set(o[1]+Math.sin(A)*Math.cos(E)*o[6],o[2]+Math.sin(E)*o[6],o[3]+Math.cos(A)*Math.cos(E)*o[6]);cam.lookAt(ctl.target);
  const gk=sm(560,1000,o[6]);MAT.glass.opacity=.13*gk;MAT.glass.envMapIntensity=1.5*gk;   // the glass melts away as the camera pushes inside
  // light: black through the break before the drop, a dip before the second drop, a flash on both drops and on each cut, RGB kicks on the song's kick onsets, exposure pops on its accents
  let fl=0;if(!reduce)FLASH.forEach(f=>{if(b>=f[0])fl=Math.max(fl,f[1]*Math.exp(-(b-f[0])*BEAT*(f[0]===DROP||f[0]===DROP2?4.5:8)))});
  const kk=reduce?0:envAt(SND.KT,t,9),sn=reduce?0:envAt(SND.ST,t,12);
  if(fin)fin.fade.value=Math.min(sm(0,1,b),sm(0,1,NB-b),b<DROP?1-sm(DROP-1.4,DROP-.4,b):1,b<DROP2?1-.75*sm(DROP2-1.6,DROP2-.3,b):1);
  setExp(1+fl+.06*sn);beatK=.55*kk+.5*Math.min(1,fl);
  rgbK=SEQ[si].desk?1:sm(1,5,b);                            // the RGB powers on at the top of every loop
  const x=b-40,on=x>=0&&x<8;sweep.ph=on?(Math.floor(x)+sm(0,.35,x%1))/8:0;sweep.amp=on?Math.sin(Math.PI*x/8):0; // bars 11-12: the hue steps round the wheel, one step a beat
  const ci=CALL.findIndex(c=>t>=c[0]&&t<c[1]);
  if(ci!==coI){coI=ci;if(ci<0)co.classList.remove('on');else{const c=CALL[ci];co.children[0].textContent=c[2];co.children[1].textContent=c[3];co.children[2].textContent=c[4];co.classList.add('on')}}
}
// seconds into the tour. The audio clock drives it, so picture and sound cannot drift; with no audio it falls back to the frame clock
function showClock(now){
  if(show.fix!=null)return show.fix;
  if(au&&au.t0!=null)return Math.max(0,SND.clock(au,show.rec));
  if(show.born==null)show.born=now;if(au&&now-show.born<(show.rec?3000:1200))return null;
  if(show.w0==null)show.w0=now;return(now-show.w0)/1000;
}
const setSnd=v=>{snd.on=v;const b=$('#bSnd');b.setAttribute('aria-pressed',v);b.textContent=v?'Sound on':'Sound off';if(au)au.vol.gain.setTargetAtTime(v?snd.vol*snd.vol:0,au.ctx.currentTime,.02)};
$('#bSnd').onclick=()=>setSnd(!snd.on);$('#vol').oninput=e=>{snd.vol=+e.target.value;setSnd(snd.on)};
const exitEv=e=>{if(e.repeat)return;if(e.type==='keydown'&&e.key.toLowerCase()==='m'){setSnd(!snd.on);return}stopShow()};
function startShow(record){
  if(show)return;if(st.sel)select(st.sel);record=record===true;
  show={seq:-1,armed:0,rec:record,saved:{desk:st.desk,glass:st.glass,panel:st.panel,rgb:st.rgb,spin:st.spin,p:cam.position.clone(),t:ctl.target.clone()}};
  tw=null;['glass','panel','rgb'].forEach(k=>{if(!st[k])set(k,true)});if(st.spin)set('spin',false);
  ctl.enabled=false;tip.style.display='none';app.classList.add('show');
  const ex=$('#exit');ex.textContent=record?'● Recording one loop ('+Math.round(LOOP)+' s) · click or press a key to cancel':'Click or press any key to exit · M mutes';ex.classList.add('on');
  if(!record)setTimeout(()=>{if(show&&!show.rec)ex.classList.remove('on')},2600);
  setTimeout(()=>{if(show&&!show.armed){show.armed=1;['pointerdown','keydown','wheel'].forEach(ev=>addEventListener(ev,exitEv))}},300);
  try{au=SND.none?null:SND.live(snd.on?snd.vol*snd.vol:0)}catch(e){au=null}
  if(au){const a=au;if(record)a.max=1;a.timer=setInterval(()=>SND.pump(a),200);
    const note=m=>{if(au!==a)return;const ex=$('#exit');ex.textContent=m;ex.classList.add('on');setTimeout(()=>{if(show&&!show.rec)ex.classList.remove('on')},7000)};setTimeout(()=>{if(au===a&&a.t0==null)note('No music yet: audio is '+a.ctx.state+(SND.buf?'':', song still loading'))},5000);Promise.all([a.ctx.resume(),SND.load()]).then(()=>{if(au!==a||a.t0!=null)return;if(a.ctx.state!=='running'||!SND.buf)return note('No music: '+(SND.buf?'audio is '+a.ctx.state:'the song did not load'));
      const go=pre=>{if(au!==a||a.t0!=null)return;
        if(show.w0!=null){const el=(performance.now()-show.w0)/1000;a.t0=a.ctx.currentTime-el;a.next=Math.floor(el/LOOP)}else a.t0=a.ctx.currentTime+pre;
        SND.pump(a)};
      if(!record)return go(.12);
      try{recStart();rec.mr.addEventListener('start',()=>go(.2));setTimeout(()=>go(.2),2500)}catch(e){go(.12)}   // the recorder needs a moment before it captures, so the music waits for it
    }).catch(e=>note('No music: '+((e&&e.message)||'the song did not load')))}
}
function stopShow(){
  if(!show)return;const s=show.saved;show=null;['pointerdown','keydown','wheel'].forEach(ev=>removeEventListener(ev,exitEv));
  if(rec){try{rec.mr.stop()}catch(e){}rec=null}
  if(au){const a=au;au=null;clearInterval(a.timer);try{a.vol.gain.setTargetAtTime(0,a.ctx.currentTime,.012)}catch(e){}setTimeout(()=>a.ctx.close().catch(()=>{}),300)}
  app.classList.remove('show');co.classList.remove('on');$('#exit').classList.remove('on');coI=-1;if(fin)fin.fade.value=1;setExp(1);beatK=0;sweep.ph=sweep.amp=0;MAT.glass.opacity=.13;MAT.glass.envMapIntensity=1.5;
  ['desk','glass','panel','rgb','spin'].forEach(k=>{if(st[k]!==s[k])set(k,s[k],true)});
  cam.position.copy(s.p);ctl.target.copy(s.t);ctl.enabled=true;
}
// ---------- record: one loop to a video file. The WebGL frame and the callout are copied to a 2D canvas, which is captured with the master bus
function recStart(){
  const c=R.domElement,w=c.width&~1,h=c.height&~1,rc=document.createElement('canvas');rc.width=w;rc.height=h;
  const x=rc.getContext('2d',{alpha:false}),stream=rc.captureStream(60);
  if(au){const md=au.ctx.createMediaStreamDestination(),ks=au.ctx.createConstantSource();au.tap.connect(md);ks.offset.value=1e-4;ks.connect(md);ks.start();   // an inaudible constant keeps the audio track running from the first frame
    md.stream.getAudioTracks().forEach(t=>stream.addTrack(t))}
  const mime=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
  const mr=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8e6,audioBitsPerSecond:192e3}),chunks=[],r={mr,rc,x,w,h,save:false};
  mr.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  mr.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(!r.save)return;
    const blob=new Blob(chunks,{type:mime.split(';')[0]}),fn='pc-showcase.'+(mime.includes('mp4')?'mp4':'webm');
    const viaLink=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
    (window.claude&&window.claude.use?window.claude.use('downloads'):Promise.resolve(null)).then(dl=>{
      if(!dl)return viaLink();
      dl.save({filename:fn,data:blob}).catch(e=>{if(e&&e.code!=='declined')console.warn('save failed',e.code)})}).catch(viaLink)};
  rec=r;setTimeout(()=>{if(rec===r)mr.start(1000)},300);       // both tracks are already flowing when the recorder starts, so they stay aligned
}
function recFrame(ts){
  const {x,w,h}=rec,pr=R.getPixelRatio(),W=w/pr,H=h/pr,cl=(a,v,b)=>Math.min(b,Math.max(a,v));x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;
  if(ts==null||ts>=LOOP){x.fillStyle='#000';x.fillRect(0,0,w,h);return}
  x.drawImage(R.domElement,0,0,w,h,0,0,w,h);
  const t=ts%LOOP,c=CALL.find(c=>t>=c[0]&&t<c[1]+.2);if(!c)return;
  const a=Math.min(cl(0,(t-c[0])/.14,1),cl(0,(c[1]+.2-t)/.2,1)),L=cl(20,.05*W,80),ts2=cl(26,.036*W,52),ss=cl(14,.014*W,20);let y=H-cl(28,.09*H,96)-(1-a)*12;
  x.setTransform(pr,0,0,pr,0,0);x.globalAlpha=a;x.textBaseline='alphabetic';x.shadowColor='#000c';x.shadowBlur=18;x.shadowOffsetY=2;
  x.fillStyle='#c3cad2';x.font='400 '+ss+'px Inter,Arial,sans-serif';x.fillText(c[4],L,y-ss*.3);y-=ss*1.5+8;
  x.fillStyle='#e6eaee';x.font='700 '+ts2+'px "Inter Tight",Inter,Arial,sans-serif';x.fillText(c[3],L,y-ts2*.12,W-2*L);y-=ts2*1.05+10;
  x.fillStyle='#2ee6d6';x.fillRect(L,y-7,34,2);x.font='600 13px Inter,Arial,sans-serif';if('letterSpacing' in x)x.letterSpacing='2.9px';x.fillText(c[2].toUpperCase(),L+46,y-2);if('letterSpacing' in x)x.letterSpacing='0px';
  x.shadowColor='transparent';
}
$('#bShow').onclick=()=>startShow();
$('#bRec').onclick=()=>{if(window.MediaRecorder&&cv.captureStream)startShow(true);else{$('#bRec').textContent='Recording not supported here';$('#bRec').disabled=true}};
if(SHARE){const pl=$('#play');pl.onclick=()=>{pl.classList.add('gone');app.classList.add('played');startShow()};$('#again').onclick=()=>startShow();
  const w=setInterval(()=>{if(!document.getElementById('load')){clearInterval(w);pl.disabled=false;$('#playT').textContent='Play'}},150)}
const hi=new T.Color(0xff4d5e);
function clearSel(){if(!st.sel)return;reg[st.sel].forEach(m=>{if(m.userData.orig){m.material=m.userData.orig;delete m.userData.orig}})}
function select(id){
  const again=st.sel===id;clearSel();st.sel=again?null:id;
  document.querySelectorAll('.part').forEach(b=>b.setAttribute('aria-pressed',!again&&b.dataset.p===id));
  if(again)return;
  if(id==='mon'&&!st.desk)$('#bScene').click();
  if(!['case','mon','psu','hdd'].includes(id)&&st.glass)$('#bGlass').click();
  if(['psu','hdd'].includes(id)&&st.panel)$('#bPanel').click();
  const bb=new T.Box3();
  reg[id].forEach(m=>{if(id!=='case'&&m.material&&m.material.emissive&&!m.isInstancedMesh){m.userData.orig=m.material;m.material=m.material.clone();m.material.emissive=hi.clone();m.material.emissiveIntensity=.12}
    if(m.isInstancedMesh){m.geometry.computeBoundingBox();const b=new T.Box3(),q=new T.Matrix4();for(let i=0;i<m.count;i++){m.getMatrixAt(i,q);bb.union(b.copy(m.geometry.boundingBox).applyMatrix4(q.premultiply(m.matrixWorld)))}}else bb.expandByObject(m)});
  const c=bb.getCenter(new T.Vector3()),sz=bb.getSize(new T.Vector3()).length(),a=pc.rotation.y-Math.PI;
  const dir=['psu','hdd'].includes(id)?V(-.88,.3,.38).applyAxisAngle(YU,a):(['case','mon'].includes(id)?cam.position.clone().sub(ctl.target).normalize():V(.88,.3,.38).applyAxisAngle(YU,a));
  fly(c.clone().add(dir.multiplyScalar(Math.max(sz*1.7,380))),c);
}
document.querySelectorAll('.part').forEach(b=>b.onclick=()=>select(b.dataset.p));
// hover: CAD meshes are skipped for speed; the case's box answers when nothing inside is hit
const ray=new T.Raycaster(),mp=new T.Vector2(),names=Object.fromEntries(PARTS.map(p=>[p.id,p.name]));
const pick=[];let lastPick=0;
cv.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;const now=performance.now();if(now-lastPick<60)return;lastPick=now;
  const r=cv.getBoundingClientRect();mp.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mp,cam);
  if(!pick.length)S.traverse(o=>{if(o.isMesh&&o.userData.part&&!o.userData.cad)pick.push(o)});
  const hit=ray.intersectObjects(pick,false).find(h=>{let o=h.object;while(o){if(!o.visible)return false;o=o.parent}return true});
  let name=hit?names[hit.object.userData.part]:null;
  if(!name&&reg.case.length&&ray.ray.intersectsBox(new T.Box3().setFromObject(cad)))name=names.case;
  if(name){tip.style.display='block';tip.textContent=name;tip.style.left=(e.clientX-r.left)+'px';tip.style.top=(e.clientY-r.top)+'px'}else tip.style.display='none'});
cv.addEventListener('pointerleave',()=>tip.style.display='none');
// loop
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,col=new T.Color();
const ez=t=>t<.5?4*t*t*t:1-((-2*t+2)**3)/2;
let last=0;
function loop(now){requestAnimationFrame(loop);
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;aoCheck(dt);
  let ts=null;
  if(show){ts=showClock(now);if(au)SND.pump(au);
    if(ts==null||show.rec&&ts>=LOOP){if(fin)fin.fade.value=0;if(ts>=LOOP+.25){if(rec)rec.save=true;stopShow()}}   // a recording ends on black
    else{if(show.rec&&!rec)recStart();showAt(ts)}}
  else{
    if(tw){const k=Math.min(1,(now-tw.s)/tw.ms),e=ez(k);cam.position.lerpVectors(tw.p0,tw.p1,e);ctl.target.lerpVectors(tw.t0,tw.t1,e);if(k===1)tw=null}
    rgbK+=((st.rgb?1:0)-rgbK)*Math.min(1,dt*7);ctl.update(dt);   // dt: auto-spin keeps the same speed at 60, 120 or 30 fps
  }
  const anim=show||!reduce,t=anim?now/1000:0,g=(.03+.97*rgbK)*(1+beatK);
  if(anim)spinners.forEach((r,i)=>r.rotation.z+=(6.6+(i%4)*.6)*dt);
  if(ledGeo){const c=ledGeo.attributes.color;for(let i=0;i<ledS.length;i++){col.setHSL(((ledS[i]*1.6-t*.12+sweep.ph)%1+1)%1,1,.5);c.setXYZ(i,col.r,col.g,col.b)}c.needsUpdate=true}
  MAT.led.color.setScalar((.12+(LEDK-.12)*rgbK)*(1+.5*beatK));
  glowMats.forEach((m,i)=>{const d=m.userData.glow;(d.em?m.emissive:m.color).setHSL(((d.h+Math.sin(t*.6+i)*.04+sweep.ph+sweep.amp*i*.035)%1+1)%1,d.s,d.l).multiplyScalar(d.k*g)});
  glows.forEach((l,i)=>{l.color.setHSL((l.userData.h+sweep.ph+sweep.amp*i*.1)%1,1,.55);l.intensity=GLOWK*rgbK*(1+beatK)});
  dome.position.copy(cam.position);R.shadowMap.needsUpdate=true;
  if(!st.desk)renderRefl();
  R.render(S,cam);
  if(rec&&show)recFrame(ts)}
requestAnimationFrame(loop);
}
}