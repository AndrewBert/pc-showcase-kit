// the M.2 SSD. Sizes in mm, in the case's CAD coordinates (see examples/<build>/README.md for where each part mounts).
// Called once by main.js with the kit (k): three.js as k.T, the shared builders and materials, and the parts built before this one.
// Whatever this returns is added to the kit for the parts after it.
export default function(k){
const {T,cad,M,merge,bx,std,sign,label,V,tag}=k;
// SSD: 990 PRO with heatsink in M.2_1
const ssd=new T.Group();cad.add(ssd);
M(merge([bx(8,24,80,-23.5,226,100)].concat([0,1,2,3,4,5,6,7,8,9,10,11].map(i=>bx(2.2,24,3.2,-18.6,226,64+i*6.5)))),std(0x131417,.85,.36),ssd);
sign(label('SAMSUNG 990 PRO',512,64,'700 40px Inter,Arial,sans-serif','#c9ced4'),46,5.6,ssd,V(-17.4,226,100),V(0,0,-1),V(0,1,0),.8);tag(ssd,'ssd');

return {};
}
