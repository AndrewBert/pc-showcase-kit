// the sleeved power cables. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {std,T,V,cad,tag}=k;
// sleeved cables
const cableM=std(0x0d0e10,.05,.75);
function cable(pts,r,part){const c=new T.CatmullRomCurve3(pts.map(p=>V(...p)));const m=new T.Mesh(new T.TubeGeometry(c,48,r,12,false),cableM);cad.add(m);tag(m,part);return m}
cable([[124,176,40],[136,170,34],[138,120,18],[96,72,0],[20,60,-8],[-40,60,-14]],5,'gpu');
cable([[-12,276,-30],[-14,276,-44],[-30,276,-48],[-44,276,-42]],10,'mb');
cable([[-16,346,190],[-10,370,190],[-20,392,170],[-42,395,150]],4,'mb');

return {};
}
