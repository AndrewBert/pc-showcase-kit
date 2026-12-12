// the 10 case fans plus the fan builder the cooler and GPU reuse. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {TAU,T,hole,cyl,bx,merge,glow,std,M,blackPlas,blackAlu,cad,canvasTex,tag}=k;
// ---------- fans
// blades are swept, twisted surfaces: n blades from the hub (r0) to the tip (r1), chord w0..w1
function rotorGeo(nb,r0,r1,w0,w1,sweep,zmax){
  const NR=8,NC=6,pos=[],idx=[];
  for(let b=0;b<nb;b++){const base=pos.length/3,a0=b*TAU/nb;
    for(let i=0;i<=NR;i++){const u=i/NR,r=r0+(r1-r0)*u,w=(w0+(w1-w0)*Math.sin(u*Math.PI*.5))*(i===NR?.74:1),mid=a0-sweep*Math.pow(u,1.4),ph=.85-.45*u;
      for(let j=0;j<=NC;j++){const c=j/NC-.5,a=mid+c*w/r-(i===NR?.05:0);pos.push(r*Math.cos(a),r*Math.sin(a),Math.max(-zmax,Math.min(zmax,c*w*ph))+(1-4*c*c)*1.5*(1-u*.5))}}
    for(let i=0;i<NR;i++)for(let j=0;j<NC;j++){const p=base+i*(NC+1)+j,q=p+NC+1;idx.push(p,q,p+1,p+1,q,q+1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
function sqShape(s,r){const sh=new T.Shape();sh.moveTo(-s+r,-s);sh.lineTo(s-r,-s);sh.quadraticCurveTo(s,-s,s,-s+r);sh.lineTo(s,s-r);sh.quadraticCurveTo(s,s,s-r,s);sh.lineTo(-s+r,s);sh.quadraticCurveTo(-s,s,-s,s-r);sh.lineTo(-s,-s+r);sh.quadraticCurveTo(-s,-s,-s+r,-s);return sh}
function frameGeo(s,bore,depth,rc){const sh=sqShape(s-1,rc);hole(sh,0,0,bore);[[1,1],[1,-1],[-1,1],[-1,-1]].forEach(c=>hole(sh,c[0]*52.5,c[1]*52.5,2.3));
  const g=new T.ExtrudeGeometry(sh,{depth:depth-2,bevelEnabled:true,bevelThickness:1,bevelSize:1,bevelSegments:2,curveSegments:40});g.translate(0,0,-(depth-2)/2);return g}
const backGeo=z=>[cyl(19.5,5,0,0,z,'z',36)].concat([0,1,2,3].map(i=>{const a=i*Math.PI/2+.6;return bx(42,4.5,3,Math.cos(a)*38,Math.sin(a)*38,z-.5,a+.32)}));   // motor mount + four swept struts
const FG={
  uniBlade:rotorGeo(9,19,55.5,17,35,.62,6.5),tlBlade:rotorGeo(9,18,56,16,33,.55,7),gpuBlade:rotorGeo(11,15,45.5,11,23,.7,5),
  hub:new T.CylinderGeometry(19.5,19.5,13,40).rotateX(Math.PI/2),gpuHub:new T.CylinderGeometry(15.5,15.5,11,36).rotateX(Math.PI/2),
  cap:new T.CircleGeometry(12.5,40),capRing:new T.RingGeometry(12.5,19.5,40),gpuCap:new T.CircleGeometry(15.5,36),
  uniCore:merge([frameGeo(59,57,22,6)].concat(backGeo(-8.5),[bx(18,2,7,0,60.2,0),bx(5,1.6,4,-22,-60,0),bx(5,1.6,4,22,-60,0)])),
  uniAlu:merge([bx(112,1,17,0,59.7,0),bx(112,1,17,0,-59.7,0),bx(1,112,17,59.7,0,0),bx(1,112,17,-59.7,0,0)]),
  uniPins:merge([0,1,2,3,4,5,6].map(i=>bx(1.3,.5,4.4,(i-3)*2.3,61.3,0))),
  // lighting: a ring round the blades on both faces + a strip along every side edge, front and back
  uniGlow:merge([new T.TorusGeometry(57.7,1.45,8,96).translate(0,0,11.1),new T.TorusGeometry(57.7,1.45,8,96).translate(0,0,-11.1)].concat(
    [9.5,-9.5].flatMap(z=>[bx(112,1.1,1.7,0,59.8,z),bx(112,1.1,1.7,0,-59.8,z),bx(1.1,112,1.7,59.8,0,z),bx(1.1,112,1.7,-59.8,0,z)]))),
  tlFrame:merge([frameGeo(60,57,25,5)].concat(backGeo(-10))),
  tlPads:merge([[1,1],[1,-1],[-1,1],[-1,-1]].flatMap(c=>[12.6,-12.6].map(z=>bx(13,13,.8,c[0]*52.5,c[1]*52.5,z))))
};
const uniBladeM=new T.MeshPhysicalMaterial({color:0x202329,metalness:0,roughness:.3,transparent:true,opacity:.86,clearcoat:.7,clearcoatRoughness:.2,side:T.DoubleSide,emissive:0x000000});
const tlBladeM=new T.MeshPhysicalMaterial({color:0x8f96a0,metalness:0,roughness:.45,transparent:true,opacity:.55,clearcoat:.3,side:T.DoubleSide,emissive:0x000000});
const gpuBladeM=new T.MeshPhysicalMaterial({color:0x121316,metalness:.1,roughness:.34,clearcoat:.6,clearcoatRoughness:.25,side:T.DoubleSide});
glow(.47,1,.5,.05,uniBladeM);glow(.6,1,.55,.1,tlBladeM);          // blades are lit from the hub
const hubM=std(0x0e0f11,.2,.45),goldM=std(0xd6a94a,1,.3),padM=std(0x3a3d42,0,.9);
const spinners=[];
function rotor(blade,bladeM,hubG,par){const rot=new T.Group();par.add(rot);spinners.push(rot);M(blade,bladeM,rot);M(hubG,hubM,rot);return rot}
const UNI=10,uniIM=[[FG.uniCore,blackPlas],[FG.uniAlu,blackAlu],[FG.uniPins,goldM]].map(([g,m])=>{const im=new T.InstancedMesh(g,m,UNI);im.frustumCulled=false;cad.add(im);return im});let uniN=0;
function fan(kind){
  const g=new T.Group();
  if(kind==='uni'){
    M(FG.uniGlow,glow(.86,1,.5,1.8),g);
    const rot=rotor(FG.uniBlade,uniBladeM,FG.hub,g);
    M(FG.cap,glow(.47,1,.5,2.2),rot).position.z=6.7;M(FG.capRing,hubM,rot).position.z=6.6;
  }else if(kind==='tl'){
    M(FG.tlFrame,std(0x101113,.05,.6),g);M(FG.tlPads,padM,g);
    const rot=rotor(FG.tlBlade,tlBladeM,FG.hub,g);
    M(FG.cap,glow(.6,1,.55,2.2),rot).position.z=6.7;M(FG.capRing,hubM,rot).position.z=6.6;
  }else{
    const rot=rotor(FG.gpuBlade,gpuBladeM,FG.gpuHub,g);
    M(FG.gpuCap,new T.MeshStandardMaterial({map:hubTex,metalness:.3,roughness:.4}),rot).position.z=5.6;
  }
  return g;
}
const hubTex=canvasTex(128,128,(g)=>{g.fillStyle='#17181b';g.fillRect(0,0,128,128);g.strokeStyle='#5d636b';g.lineWidth=3;g.beginPath();g.arc(64,64,50,0,7);g.stroke();g.fillStyle='#c9ced4';g.font='800 34px Inter,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('PNY',64,66)});
function putFan(kind,part,x,y,z,axis){const f=fan(kind);f.position.set(x,y,z);if(axis==='y')f.rotation.x=-Math.PI/2;if(axis==='x')f.rotation.y=Math.PI/2;if(axis==='z')f.rotation.y=Math.PI;cad.add(f);tag(f,part);   // z fans: struts on the exhaust (rear) side
  if(kind==='uni'){f.updateMatrix();uniIM.forEach(im=>im.setMatrixAt(uniN,f.matrix));uniN++}return f}
[-118,4,126].forEach(z=>{putFan('uni','fans',48.5,30.5,z,'y');putFan('uni','fans',48.5,427.5,z,'y')}); // bottom + top brackets
[96,217,338].forEach(y=>putFan('uni','fans',-80.5,y,-133.5,'x'));                                  // side bracket
putFan('uni','fans',70,330,199.5,'z');                                                                // rear exhaust
uniIM.forEach(im=>{im.instanceMatrix.needsUpdate=true;tag(im,'fans')});
return {goldM,spinners,fan,putFan};
}
