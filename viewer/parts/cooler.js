// the CPU air cooler. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {T,cad,std,M,merge,bx,cyl,V,label,B,sign,tag,putFan}=k;
// ---------- CPU cooler: Thermalright Phantom Spirit 120 SE ARGB (towers along z, airflow front to rear)
const cool=new T.Group();cad.add(cool);
const nickel=std(0xd6d9dc,1,.17),finAl=std(0xc2c6cb,1,.36);
M(merge([bx(9,40,40,-21.5,266,94),bx(3,112,12,-13.5,266,94),cyl(3.4,7,-11,317,94,'x',16),cyl(3.4,7,-11,215,94,'x',16)]),nickel,cool);   // cold plate, mounting bar, spring screws
M(bx(8,46,44,-13,266,94),std(0x9a9ea4,1,.4),cool);                                                                             // pipe clamp block
// seven U-shaped heatpipes: through the base, then up into both towers, tips poking through the top plates
const pipes=[],tips=[];
for(let i=0;i<7;i++){const yb=266+(i-3)*6.1,yt=266+(i-3)*16,zA=69+(i%2?8:-8),zB=144-(i%2?8:-8),ym=(yb+yt)/2;
  const c=new T.CatmullRomCurve3([[131,yt,zA],[70,yt,zA],[14,yt,zA],[-4,ym,zA+2],[-14,yb,zA+13],[-15.5,yb,94],[-14,yb,zB-13],[-4,ym,zB-2],[14,yt,zB],[70,yt,zB],[131,yt,zB]].map(p=>V(...p)),false,'catmullrom',.25);
  pipes.push(new T.TubeGeometry(c,72,3,10,false));tips.push(new T.SphereGeometry(3,12,8).translate(131,yt,zA),new T.SphereGeometry(3,12,8).translate(131,yt,zB))}
M(merge(pipes.concat(tips)),nickel,cool);
const finIM=new T.InstancedMesh(new T.BoxGeometry(.45,120,50),finAl,140),dm=new T.Object3D();
for(let t=0;t<2;t++)for(let i=0;i<70;i++){dm.position.set(-5+i*1.88,266,t?144:69);dm.updateMatrix();finIM.setMatrixAt(t*70+i,dm.matrix)}
finIM.frustumCulled=false;cool.add(finIM);
M(merge([69,144].flatMap(z=>[bx(131,.6,50,59.7,205.8,z),bx(131,.6,50,59.7,326.2,z)])),finAl,cool);                                   // folded fin edges close the top and bottom of each stack
const capM=new T.MeshPhysicalMaterial({color:0x17181b,metalness:.85,roughness:.36,clearcoat:.3,clearcoatRoughness:.35}),trTex=label('Thermalright',512,96,'600 62px Inter,Arial,sans-serif','#d0d4d8');
[69,144].forEach(z=>{B(2,121,51,capM,127.5,266,z,cool);sign(trTex,84,12,cool,V(128.7,266,z+18),V(0,1,0),V(0,0,1),.9)});
tag(cool,'cool');
[31.5,106.5].forEach(z=>putFan('tl','cool',65,266,z,'z'));

return {nickel,dm};
}
