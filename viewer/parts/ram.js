// the memory sticks. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {T,basis,poly,V,merge,bx,canvasTex,cad,M,B,std,sign,tag}=k;
// RAM: G.SKILL Flare X5 in A2 + B2 — low-profile matte black spreaders, printed on both faces
const ramM=new T.MeshPhysicalMaterial({color:0x121315,metalness:.7,roughness:.46,clearcoat:.15,clearcoatRoughness:.5});
const ramSide=()=>basis(new T.ExtrudeGeometry(poly([[-66.5,0],[66.5,0],[66.5,26],[60,33],[22,33],[16,29.5],[-16,29.5],[-22,33],[-60,33],[-66.5,26]]),{depth:1.7,bevelEnabled:false}),V(0,1,0),V(1,0,0),V(0,0,-1));
const ramGeo=merge([ramSide().translate(-28.5,266,3.3),ramSide().translate(-28.5,266,-1.6),bx(3,118,3.2,0,266,0)]);
const ramTex=canvasTex(1024,256,(g,w,h)=>{g.strokeStyle='rgba(150,156,164,.55)';g.lineWidth=5;[[40,250,150,6],[80,250,190,6],[985,250,875,6],[945,250,835,6]].forEach(l=>{g.beginPath();g.moveTo(l[0],l[1]);g.lineTo(l[2],l[3]);g.stroke()});
  g.fillStyle='#e6e9ec';g.textBaseline='middle';g.textAlign='center';g.font='800 92px Inter,Arial,sans-serif';g.fillText('FLARE X5',w/2+110,h/2+14);g.font='700 40px Inter,Arial,sans-serif';g.fillStyle='#aab0b7';g.fillText('G.SKILL',300,h/2+18)});
[27.5,8.5].forEach(z=>{const g=new T.Group();cad.add(g);M(ramGeo,ramM,g).position.z=z;B(31,133,1.2,std(0x0d1512,.2,.6),-13,266,z,g);
  sign(ramTex,128,30,g,V(-12,266,z+3.45),V(0,-1,0),V(1,0,0),.85);sign(ramTex,128,30,g,V(-12,266,z-3.45),V(0,1,0),V(1,0,0),.85);tag(g,'ram')});
return {};
}
