// the graphics card. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {T,cad,orient,V,std,poly,M,merge,bx,cyl,sign,label,goldM,dm,nickel,hole,basis,canvasTex,fan,conM,tag}=k;
// ---------- GPU: PNY GeForce RTX 4080 SUPER VERTO OC, triple fan (in slot 1, length along z, fans face the bottom of the case)
// built in card space: x from the bracket to the tail (330), y up from the slot edge (137), z from the backplate to the fan face (71)
const gpu=new T.Group();cad.add(gpu);
const gc=new T.Group();gpu.add(gc);orient(gc,V(0,0,-1),V(1,0,0));gc.position.set(-22,196,212);
const GL=330,GH=137,FX=[58,165,272],FY=68.5;
const shroudM=new T.MeshPhysicalMaterial({color:0x141518,metalness:.25,roughness:.5,clearcoat:.25,clearcoatRoughness:.4});
const glossM=new T.MeshPhysicalMaterial({color:0x0c0d0f,metalness:.3,roughness:.2,clearcoat:.8,clearcoatRoughness:.12});
const accM=std(0x9aa0a7,1,.3),gunM=std(0x3c4047,.9,.4),backM=new T.MeshPhysicalMaterial({color:0x17181c,metalness:.85,roughness:.42,clearcoat:.2});
// backplate with a flow-through grille at the tail and a window over the core
{const s=poly([[2,6],[8,0],[GL-10,0],[GL,10],[GL,GH-10],[GL-10,GH],[8,GH],[2,GH-6]]);
 for(let i=0;i<5;i++){const x=236+i*17;s.holes.push(new T.Path([[x,20],[x+10,20],[x+18,117],[x+8,117]].map(p=>new T.Vector2(p[0],p[1]))))}
 s.holes.push(new T.Path([[100,50],[136,50],[136,86],[100,86]].map(p=>new T.Vector2(p[0],p[1]))));
 M(new T.ExtrudeGeometry(s,{depth:1.4,bevelEnabled:true,bevelSize:.5,bevelThickness:.5,bevelSegments:1}).translate(0,0,.5),backM,gc);
 M(merge([bx(40,3,1,118,68,2.2,.785),bx(40,3,1,118,68,2.2,-.785)].concat([[104,54],[132,54],[104,82],[132,82],[20,20],[20,117],[210,20],[210,117]].map(p=>cyl(2.4,1.2,p[0],p[1],.5,'z',12)))),accM,gc);
 M(merge([bx(60,1.2,.5,60,22,-.1,.5),bx(60,1.2,.5,60,115,-.1,-.5),bx(46,1.2,.5,196,30,-.1,-.5),bx(46,1.2,.5,196,107,-.1,.5)]),gunM,gc);
 sign(label('PNY',256,96,'800 76px Inter,Arial,sans-serif','#c9ced4'),40,15,gc,V(60,68.5,-.25),V(-1,0,0),V(0,1,0),.8);
 sign(label('GEFORCE RTX',512,64,'800 46px Inter,Arial,sans-serif','#8e949b'),70,8.8,gc,V(190,68.5,-.25),V(-1,0,0),V(0,1,0),.8)}
M(bx(292,118,2,150,63,4),std(0x0b100d,.2,.6),gc);                                                                              // PCB
M(bx(89,7,1.2,74,1.5,4),goldM,gc);                                                                                             // slot fingers
// fin stack (fins across the card, as on the real cooler) + six nickel heatpipes with their U-bends at the tail
const gFin=new T.InstancedMesh(new T.BoxGeometry(.5,125,40),std(0x6f747b,1,.5,{envMapIntensity:.5}),130);
for(let i=0;i<130;i++){dm.position.set(11+i*2.4,68.5,26);dm.updateMatrix();gFin.setMatrixAt(i,dm.matrix)}gFin.frustumCulled=false;gc.add(gFin);
M(merge([0,1,2,3,4,5].map(i=>cyl(3,300,165,24+i*17.8,11,'x',10)).concat([0,1,2].map(i=>new T.TorusGeometry(8.9,3,8,16,Math.PI).rotateZ(-Math.PI/2).translate(315,32.9+i*35.6,11)))),nickel,gc);
M(merge([bx(318,4,3,165,6,47.5),bx(318,4,3,165,131,47.5)].concat([4,111.5,218.5,326].map(x=>bx(5,127,3,x,68.5,47.5)))),std(0x101114,.4,.5),gc);                                                                         // mid frame under the fans
// shroud: angular face plate with three fan openings, notched edges, side rails and a raked tail
{const s=poly([[4,16],[16,3],[103,3],[108,8],[115,8],[120,3],[210,3],[215,8],[222,8],[227,3],[302,3],[326,26],[326,111],[302,134],[227,134],[222,129],[215,129],[210,134],[120,134],[115,129],[108,129],[103,134],[16,134],[4,121]]);
 FX.forEach(x=>hole(s,x,FY,48.5));
 M(new T.ExtrudeGeometry(s,{depth:4,bevelEnabled:true,bevelSize:1.2,bevelThickness:1.2,bevelSegments:2,curveSegments:56}).translate(0,0,63.6),shroudM,gc);
 // rails that carry the face down to the frame, top (glass side) and bottom
 M(merge([bx(306,5,18,165,134.5,56),bx(306,5,18,165,2.5,56),bx(5,96,18,2.5,68.5,56)]),shroudM,gc);
 const tail=new T.ExtrudeGeometry(poly([[300,46],[330,46],[330,58],[318,69],[300,69]]),{depth:85,bevelEnabled:false});basis(tail,V(1,0,0),V(0,0,1),V(0,-1,0),0,111,0);M(tail,shroudM,gc);
 // raised gloss panels between the fans and the silver accent lines of the VERTO shroud
 const hour=x=>new T.ExtrudeGeometry(poly([[x-12,8],[x+12,8],[x+5.5,38],[x+3.5,68.5],[x+5.5,99],[x+12,129],[x-12,129],[x-5.5,99],[x-3.5,68.5],[x-5.5,38]]),{depth:1.6,bevelEnabled:false}).translate(0,0,68.6);
 M(merge([hour(111.5),hour(218.5),new T.ExtrudeGeometry(poly([[6,22],[16,10],[16,127],[6,115]]),{depth:1.6,bevelEnabled:false}).translate(0,0,68.6),
   new T.ExtrudeGeometry(poly([[311,18],[324,30],[324,107],[311,119]]),{depth:1.6,bevelEnabled:false}).translate(0,0,68.6)]),glossM,gc);
 const line=(x0,y0,x1,y1,w,z)=>bx(Math.hypot(x1-x0,y1-y0),w||1.5,.9,(x0+x1)/2,(y0+y1)/2,z||70.4,Math.atan2(y1-y0,x1-x0));
 const acc=[];[111.5,218.5].forEach(x=>[[-1,1],[1,1],[-1,-1],[1,-1]].forEach(([a,b])=>{acc.push(line(x+a*11,FY+b*59,x+a*4.8,FY+b*30.5),line(x+a*4.8,FY+b*30.5,x+a*3,FY+b*3,1.1))}));
 acc.push(line(7,22,15.3,11.5),line(7,115,15.3,125.5),line(312,20,323,30.5),line(312,117,323,106.5),line(323,34,323,103,1.2));
 [[20,100],[123,207],[230,300]].forEach(([p,q])=>acc.push(line(p,5.2,q,5.2,1,69.1),line(p,131.8,q,131.8,1,69.1)));
 M(merge(acc),accM,gc);
 M(merge(FX.map(x=>new T.TorusGeometry(48.6,1.5,10,72).translate(x,FY,68.6))),glossM,gc)}
// lettering on the edge that faces the glass (upside down in the reversed case, as in person)
sign(label('GEFORCE RTX',512,64,'800 50px Inter,Arial,sans-serif','#e8ebee'),104,13,gc,V(196,137.25,56),V(1,0,0),V(0,0,-1));
const pny=sign(label('PNY',256,96,'800 76px Inter,Arial,sans-serif','#ffffff'),30,11.2,gc,V(44,137.25,56),V(1,0,0),V(0,0,-1),1.1);
// bracket with 3 × DisplayPort + HDMI, vent slots
const brTex=canvasTex(256,512,(g,w,h)=>{g.fillStyle='#b4b9bf';g.fillRect(0,0,w,h);g.fillStyle='#0c0d0f';const rr=(x,y,a,b,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+a,y,x+a,y+b,r);g.arcTo(x+a,y+b,x,y+b,r);g.arcTo(x,y+b,x,y,r);g.arcTo(x,y,x+a,y,r);g.fill()};
  [70,160,250].forEach(y=>{rr(28,y,26,70,5);g.fillStyle='#b4b9bf';g.beginPath();g.moveTo(28,y);g.lineTo(38,y);g.lineTo(28,y+10);g.fill();g.fillStyle='#0c0d0f'});rr(30,345,22,62,7);
  for(let c=0;c<3;c++)for(let r=0;r<17;r++)rr(96+c*50,52+r*24,34,12,6)});
M(bx(2,120,60,1,62,30),std(0xb4b9bf,1,.3),gc);
{const m=M(new T.PlaneGeometry(60,120),new T.MeshStandardMaterial({map:brTex,metalness:.9,roughness:.32}),gc);m.position.set(-.08,62,30);orient(m,V(0,0,1),V(0,1,0))}
FX.forEach(x=>{const f=fan('gpu');f.position.set(x,FY,60.5);gc.add(f)});
M(merge([bx(24,8,14,172,134.5,20),bx(21,9,11.5,172,143,20)]),conM,gc);                                                         // 16-pin 12V-2x6 socket with the cable plug seated in it   // 16-pin 12V-2x6
tag(gpu,'gpu');
return {};
}
