// the rear chamber: power supply and hard drive. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {T,cad,B,std,canvasTex,orient,ZN,YU,sign,label,V,tag}=k;
// ---------- rear chamber: PSU and HDD
const psu=new T.Group();cad.add(psu);
B(86,150,140,std(0x0e0f11,.2,.6),-84,115,142,psu);
const grille=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#0b0b0c';g.fillRect(0,0,w,h);g.strokeStyle='#3a3d42';g.lineWidth=3;for(let r=20;r<120;r+=14){g.beginPath();g.arc(128,128,r,0,7);g.stroke()}});
const gp=new T.Mesh(new T.PlaneGeometry(130,130),new T.MeshStandardMaterial({map:grille,metalness:.6,roughness:.5}));gp.position.set(-40.8,115,142);orient(gp,ZN,YU);psu.add(gp);
sign(label('CORSAIR  RM850e',512,128,'700 52px Inter,Arial,sans-serif','#e8c547'),110,28,psu,V(-127.3,115,142),V(0,0,1),YU);
tag(psu,'psu');
const hdd=new T.Group();cad.add(hdd);B(26,101,147,std(0x9aa0a7,.9,.35),-106,306,177,hdd);
const wl=new T.Mesh(new T.PlaneGeometry(130,90),new T.MeshStandardMaterial({map:label('WD Blue',512,256,'700 90px Inter,Arial,sans-serif','#ffffff','#1f5fbf')}));wl.position.set(-92.8,306,177);orient(wl,ZN,YU);hdd.add(wl);tag(hdd,'hdd');

return {};
}
