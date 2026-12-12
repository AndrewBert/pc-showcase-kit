// the motherboard, its silkscreen, heatsinks, slots and the CPU. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {T,cad,canvasTex,B,std,bx,M,merge,poly,basis,V,sign,label,cyl,goldM,tag}=k;
// ---------- motherboard: MSI B650 GAMING PLUS WIFI (CAD standoffs: board plane x=-29, rear edge z=212, top edge y=351)
const mb=new T.Group();cad.add(mb);
// silkscreen: drawn in board coordinates (z from the rear edge, y from the top edge)
const pcbTex=canvasTex(1024,1280,(g,w,h)=>{
  const X=z=>(212-z)/244*w,Y=y=>(351-y)/305*h,k=w/244;
  g.fillStyle='#0b0c0e';g.fillRect(0,0,w,h);
  g.save();g.beginPath();g.rect(X(60),Y(140),X(-32)-X(60),Y(46)-Y(140));g.rect(X(212),Y(351),X(150)-X(212),Y(200)-Y(351));g.clip();   // MSI's diagonal pinstripe areas
  g.strokeStyle='rgba(150,158,168,.20)';g.lineWidth=2;for(let i=-h;i<w+h;i+=13){g.beginPath();g.moveTo(i,0);g.lineTo(i+h,h);g.stroke()}g.restore();
  g.strokeStyle='rgba(120,132,145,.13)';g.lineWidth=1.2;let s=7;const rnd=n=>{s=s*16807%2147483647;return s%n};
  for(let i=0;i<420;i++){let x=rnd(w),y=rnd(h);g.beginPath();g.moveTo(x,y);for(let j=0;j<3;j++){const d=rnd(4),l=12+rnd(60);x+=[l,0,l*.7,-l*.7][d];y+=[0,l,l*.7,l*.7][d];g.lineTo(x,y)}g.stroke()}
  g.fillStyle='rgba(170,176,184,.2)';for(let i=0;i<420;i++){const x=rnd(w),y=rnd(h);g.fillRect(x,y,2+rnd(5),2+rnd(3))}       // pads and passives
  g.fillStyle='rgba(215,170,80,.3)';for(let i=0;i<80;i++){g.beginPath();g.arc(rnd(w),rnd(h),1.4,0,7);g.fill()}            // vias
  const txt=(t,z,y,px,rot)=>{g.save();g.translate(X(z),Y(y));if(rot)g.rotate(rot);g.fillStyle='rgba(228,232,236,.85)';g.font=`600 ${px}px Inter,Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,0,0);g.restore()};
  txt('B650 GAMING PLUS WIFI',95,208,30);txt('PCI_E1',70,198,15);txt('PCI_E3',70,117,15);txt('M2_1',150,240,15);txt('M2_2',150,100,15);txt('DIMMA1  DIMMA2  DIMMB1  DIMMB2',22,190,13);
  txt('JFP1',5,58,14);txt('JAUD1',190,58,14);txt('CPU_FAN1',60,343,13);txt('ATX_PWR1',-18,236,13,Math.PI/2);txt('SATA',-14,132,13);txt('msi',180,60,44);
  g.strokeStyle='rgba(228,232,236,.5)';g.lineWidth=2;g.strokeRect(X(124),Y(296),60*k,60*k);                                  // socket outline
  [[204,345],[204,200],[204,52],[82,345],[60,200],[82,52],[-24,345],[-24,200],[-24,52]].forEach(p=>{g.fillStyle='#9aa0a7';g.beginPath();g.arc(X(p[0]),Y(p[1]),4.2*k,0,7);g.fill();g.fillStyle='#17181b';g.beginPath();g.arc(X(p[0]),Y(p[1]),1.9*k,0,7);g.fill()});
});
B(2,305,244,new T.MeshStandardMaterial({map:pcbTex,roughness:.5,metalness:.25}),-29,198.5,90,mb);
const hsDark=new T.MeshPhysicalMaterial({color:0x1f2125,metalness:.85,roughness:.38,clearcoat:.2}),hsGrey=std(0x565b62,.9,.34),slotM=std(0x1b1c1f,.2,.5),latchM=std(0x8a8f96,.1,.6),armor=std(0xa8adb3,1,.25),steelM=std(0xb9bec4,1,.24),conM=std(0x141517,.1,.65);
// heatsinks: grooved blocks. Rear VRM + top VRM wrap the socket, the I/O shroud slopes down toward it
const comb=(x0,x1,y0,y1,z0,z1,n,along)=>{const out=[bx(5,y1-y0,z1-z0,x0+2.5,(y0+y1)/2,(z0+z1)/2)];for(let i=0;i<n;i++){const t=(i+.5)/n;
  out.push(along==='z'?bx(x1-x0-5,(y1-y0)/n*.56,z1-z0,(x0+5+x1)/2,y0+(y1-y0)*t,(z0+z1)/2):bx(x1-x0-5,y1-y0,(z1-z0)/n*.56,(x0+5+x1)/2,(y0+y1)/2,z0+(z1-z0)*t))}return out};
M(merge(comb(-28,-9,203,300,156,180,6,'y').concat(comb(-28,-9,318,348,96,160,7,'z'),comb(-28,-21,76,100,56,140,5,'z'),[bx(9,54,60,-23.5,108,10),bx(3,54,16,-17.5,108,26),bx(3,54,5,-17.5,108,6)])),hsDark,mb);
M(merge([bx(2.2,54,2,-17,108,15),bx(2.2,97,1.6,-9.4,251.5,158),bx(2.2,1.6,64,-9.4,320,128)]),hsGrey,mb);                    // silver accent lines
const io=new T.ExtrudeGeometry(poly([[181,-28],[212,-28],[212,7],[197,7],[181,-9]]),{depth:86,bevelEnabled:false});basis(io,V(0,0,1),V(1,0,0),V(0,1,0),0,250,0);
M(io,new T.MeshPhysicalMaterial({color:0x121316,metalness:.3,roughness:.42,clearcoat:.4,clearcoatRoughness:.3}),mb);
sign(label('MSI',256,96,'800 76px Inter,Arial,sans-serif','#d7dbe0'),40,13,mb,V(7.2,293,204.5),V(0,1,0),V(0,0,1));
sign(label('B650 GAMING PLUS WIFI',512,64,'600 34px Inter,Arial,sans-serif','#aeb4bb'),52,6.5,mb,V(-18.9,108,-6),V(0,1,0),V(0,0,1));
// socket frame, chokes, capacitors, battery
M(merge([bx(3,60,5,-26.5,266,121.5),bx(3,60,5,-26.5,266,66.5),bx(3,5,50,-26.5,293.5,94),bx(3,5,50,-26.5,238.5,94),cyl(10,2.6,-26.7,160,24,'x',28)]
  .concat([0,1,2,3,4,5,6,7,8].map(i=>cyl(3.1,.8,-18.6,210+i*10.6,137,'x',14)))),steelM,mb);
M(merge([0,1,2,3,4,5,6,7].map(i=>bx(8,9,8.5,-24,209+i*11.6,147)).concat([0,1,2,3,4,5,6].map(i=>bx(8,8.5,9,-24,308,101+i*11.6)))),std(0x3b3e44,.5,.55),mb);
M(merge([0,1,2,3,4,5,6,7,8].map(i=>cyl(3.1,9,-23.5,210+i*10.6,137,'x',14))),conM,mb);
// slots: armoured PCIe x16 on top, x1 + x16 below, four DIMM slots with latches at the top end
M(merge([bx(11,6.4,89,-22.5,190,127.5)]),armor,mb);
M(merge([bx(10,6,26,-23,149,159),bx(10,6,89,-23,109,127.5),bx(10,6,26,-23,68,159)].concat([0,1,2,3].map(i=>bx(7,140,6.4,-24.5,266,37-i*9.5)),
  [bx(15,52,9,-21,276,-27.5),bx(12,9,22,-22,345,190),bx(12,9,11,-22,345,170),bx(8,15,15,-24,150,-24),bx(8,15,15,-24,168,-24),bx(8,22,7,-24,214,-27),bx(6,5,22,-25,50,2),bx(6,5,20,-25,50,190),bx(6,5,11,-25,343,60),bx(6,11,5,-25,120,-29)])),slotM,mb);
M(merge([bx(12,7,9,-22.5,190,79),bx(12,7,9,-23,109,79)].concat([0,1,2,3].map(i=>bx(9,9,7.4,-22.5,339.5,37-i*9.5)))),latchM,mb);
M(merge([0,1,2,3,4,5,6,7,8,9,10,11].flatMap(i=>[bx(.6,2.4,2.4,-13.4,252.8+i*4.2,-25.4),bx(.6,2.4,2.4,-13.4,252.8+i*4.2,-29.6)])),goldM,mb);   // 24-pin terminals
tag(mb,'mb');
tag(B(5,40,40,std(0xb9bec4,1,.22),-26,266,94,cad),'cpu');                   // CPU under the cooler
return {conM};
}
