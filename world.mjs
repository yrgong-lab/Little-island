import {ISLANDS,PLANTS,PLOTS,WILD,plantById,growth,clampPosition,moveVector,characterById,DEFAULT_CHARACTER} from './model.mjs';
const PI=Math.PI,TAU=PI*2;
const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1)),mix=(a,b,t)=>a+(b-a)*t;
const rgba=s=>{let n=parseInt(s.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
const C=(hex,k=1)=>rgba(hex).map(c=>Math.min(1,c*k));
const shade=(c,k)=>c.map(v=>Math.min(1,v*k));
const lookAt=(eye,target)=>{let z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]};
const ortho=(w,h,n,f)=>[1/w,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1];
const persp=(fov,aspect,n,f)=>{let q=1/Math.tan(fov/2);return[q/aspect,0,0,0,0,q,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]};
const matMul=(a,b)=>{let c=Array(16).fill(0);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)c[col*4+row]+=a[k*4+row]*b[col*4+k];return c;};
const transform=(m,p)=>[0,1,2,3].map(r=>m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r]);
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const model=(x,y,z,a=0)=>[Math.cos(a),0,-Math.sin(a),0,0,1,0,0,Math.sin(a),0,Math.cos(a),0,x,y,z,1];
const rot=(p,r)=>{let [x,y,z]=p,[a,b,c]=r;[y,z]=[y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];[x,z]=[x*Math.cos(b)+z*Math.sin(b),-x*Math.sin(b)+z*Math.cos(b)];[x,y]=[x*Math.cos(c)-y*Math.sin(c),x*Math.sin(c)+y*Math.cos(c)];return [x,y,z]};
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
let softwareBuild=false;
class Mesh{
 constructor(){this.data=[];this.items=[];this.layer=2;this.kind=0}
 vert(p,n,c,kind=0){this.data.push(...p,...n,...c,kind)}
 tri(a,b,c,col,ns=null,kind=this.kind){let n=norm(cross(sub(b,a),sub(c,a)));if(softwareBuild){if(kind!==1)this.items.push({type:'tri',points:[a,b,c],normal:ns?norm(ns.reduce((v,n)=>add(v,n),[0,0,0])):n,col,kind,layer:this.layer});return;}this.vert(a,ns?.[0]||n,col,kind);this.vert(b,ns?.[1]||n,col,kind);this.vert(c,ns?.[2]||n,col,kind)}
 quad(a,b,c,d,col,ns=null,kind=this.kind){if(softwareBuild){if(kind!==1)this.items.push({type:'tri',points:[a,b,c,d],normal:ns?norm(ns.reduce((v,n)=>add(v,n),[0,0,0])):norm(cross(sub(b,a),sub(c,a))),col,kind,layer:this.layer});return;}this.tri(a,b,c,col,ns&&[ns[0],ns[1],ns[2]],kind);this.tri(a,c,d,col,ns&&[ns[0],ns[2],ns[3]],kind)}
 poly(points,col,normal=[0,1,0],kind=this.kind){
  if(softwareBuild){this.items.push({type:'tri',points,normal,col,kind,layer:this.layer});return;}
  for(let i=1;i<points.length-1;i++)this.tri(points[0],points[i],points[i+1],col,[normal,normal,normal],kind);
 }
 cast(points,col){
  if(softwareBuild){this.items.push({type:'shadow',points,col,normal:[0,1,0],kind:14,layer:1.65});return;}
  // The GPU fallback places the decorative shape under subsequent paths/plots.
  const layer=this.layer;this.layer=1;this.poly(points.map(p=>[p[0],ground+.006,p[2]]),col,[0,1,0],2);this.layer=layer;
 }
 sphere(x,y,z,sx,sy,sz,col,rotation=[0,0,0],segments=14,rows=10){
  if(softwareBuild){this.items.push({type:'sphere',center:[x,y,z],axes:[[sx,0,0],[0,sy,0],[0,0,sz]].map(p=>rot(p,rotation)),col,kind:this.kind,layer:this.layer});return;}const origin=[x,y,z],p=(a,b)=>[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];
  const v=q=>add(origin,rot([q[0]*sx,q[1]*sy,q[2]*sz],rotation)),n=q=>norm(rot([q[0]/sx,q[1]/sy,q[2]/sz],rotation));
  for(let j=0;j<rows;j++)for(let i=0;i<segments;i++){const a=TAU*i/segments,b=TAU*(i+1)/segments,t=PI*j/rows,u=PI*(j+1)/rows;let q=[p(a,t),p(b,t),p(b,u),p(a,u)];this.quad(...q.map(v),col,q.map(n))}
 }
 cyl(x,y,z,r0,r1,h,col,segments=24,rotation=[0,0,0],kind=this.kind){
  if(softwareBuild)segments=Math.min(segments,10);const origin=[x,y,z],point=(r,a,yy)=>add(origin,rot([r*Math.cos(a),yy,r*Math.sin(a)],rotation)),nn=(a)=>norm(rot([Math.cos(a),(r0-r1)/Math.max(h,.001),Math.sin(a)],rotation));
  for(let i=0;i<segments;i++){let a=TAU*i/segments,b=TAU*(i+1)/segments,lo=point(r0,a,-h/2),lo2=point(r0,b,-h/2),hi=point(r1,a,h/2),hi2=point(r1,b,h/2);this.quad(lo,lo2,hi2,hi,col,[nn(a),nn(b),nn(b),nn(a)],kind);let up=rot([0,1,0],rotation),down=mul(up,-1);this.tri(point(0,a,h/2),hi,hi2,col,[up,up,up],kind);this.tri(point(0,a,-h/2),lo2,lo,col,[down,down,down],kind)}
 }
 box(x,y,z,sx,sy,sz,col,rotation=[0,0,0]){
  const coords=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([a,b,c])=>add([x,y,z],rot([a*sx/2,b*sy/2,c*sz/2],rotation)));
  for(const [ids,n] of [[[0,1,2,3],[0,0,-1]],[[5,4,7,6],[0,0,1]],[[4,0,3,7],[-1,0,0]],[[1,5,6,2],[1,0,0]],[[3,2,6,7],[0,1,0]],[[4,5,1,0],[0,-1,0]]])this.quad(...ids.map(i=>coords[i]),col,Array(4).fill(rot(n,rotation)));
 }
 disc(x,y,z,r,col,segments=36,kind=this.kind,rz=r){if(softwareBuild){this.items.push({type:'disc',center:[x,y,z],axes:[[r,0,0],[0,0,rz]],col,kind,layer:Math.min(1,this.layer)});return;}for(let i=0;i<segments;i++){let a=TAU*i/segments,b=TAU*(i+1)/segments;this.tri([x,y,z],[x+r*Math.cos(a),y,z+rz*Math.sin(a)],[x+r*Math.cos(b),y,z+rz*Math.sin(b)],col,[[0,1,0],[0,1,0],[0,1,0]],kind)}}
}
const grassPal={home:['#548851','#7eac60','#b5d27b'],meadow:['#63954f','#9ebe6b','#d1db83'],beach:['#438d6a','#79b78a','#b7d899'],forest:['#407856','#689e71','#add093']};
const surfacePal={home:'#a3c96e',meadow:'#afcd76',beach:'#b6d592',forest:'#8bb47d'};
const sunDir=norm([-.85,1,-.65]);
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function leafShape(m,center,direction,normal,len,w,col,twist=0){
 const n=norm(normal),u0=norm(sub(direction,mul(n,dot(direction,n)))),v0=norm(cross(n,u0));
 const u=norm(add(mul(u0,Math.cos(twist)),mul(v0,Math.sin(twist)))),v=norm(cross(n,u));
 const pt=(along,side,lift=0)=>add(add(add(center,mul(u,along*len)),mul(v,side*w)),mul(n,lift*len));
 const base=pt(-.52,0,-.012),tip=pt(.58,0,.015),ridge=pt(.02,0,.105);
 const left=[base,pt(-.28,-.36),pt(.06,-.52),pt(.36,-.32),tip,ridge],right=[base,ridge,tip,pt(.36,.32),pt(.06,.52),pt(-.28,.36)];
 if(softwareBuild){m.items.push({type:'leaf',points:[base,left[1],left[2],left[3],tip,right[3],right[4],right[5]],normal:n,col,kind:13,layer:m.layer});return;}
 m.poly(left,shade(col,.94),norm(add(n,mul(v,-.20))),13);
 m.poly(right,shade(col,1.025),norm(add(n,mul(v,.20))),13);
}
function castShade(m,x,z,height,rx,rz,color='#547e4e',seed=0){
 const pts=[],aoff=height*.45,boff=height*.32;
 for(let i=0;i<26;i++){
  let a=i*TAU/26,r=1+.065*Math.sin(a*5+seed)+.045*Math.cos(a*7+.7);
  let px=x+aoff+Math.cos(a)*rx*r,pz=z+boff+Math.sin(a)*rz*r,dist=Math.hypot(px,pz),cap=7.13*outline(Math.atan2(pz,px));
  if(dist>cap){px*=cap/dist;pz*=cap/dist;}pts.push([px,ground+.058,pz]);
 }
 m.cast(pts,C(color));
}
function taperedLeaf(m,x,y,z,s,a,color,up=.50){
 const direction=norm([Math.cos(a),up,Math.sin(a)]),normal=norm([-.28*Math.cos(a),1,-.28*Math.sin(a)]);
 leafShape(m,[x,y,z],direction,normal,s,.52*s,C(color),0);
}
const outline=a=>1+.055*Math.sin(a*3+.6)+.031*Math.cos(a*5-.1)+.018*Math.sin(a*7+.3);
function terrain(m,island){
 m.layer=0;const grass=C(surfacePal[island.id]||island.grass),sand=C('#ead0a0'),brown=C('#927450');const segments=softwareBuild?72:96;
 const rings=[{r:7.16,y:-1.02,c:shade(brown,.82)},{r:7.78,y:-.63,c:shade(brown,1.04)},{r:8.10,y:-.32,c:shade(sand,.94)},{r:8.02,y:-.03,c:sand},{r:7.74,y:.16,c:shade(grass,.80)},{r:7.37,y:.35,c:shade(grass,.97)},{r:6.65,y:.40,c:grass},{r:4.4,y:.40,c:grass},{r:2.2,y:.40,c:grass},{r:0,y:.40,c:grass}];
 const point=(ring,a)=>[Math.cos(a)*ring.r*outline(a),ring.y,Math.sin(a)*ring.r*outline(a)];
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
  let a=TAU*i/segments,b=TAU*(i+1)/segments,r=rings[j],s=rings[j+1];let mid=(a+b)/2;const col=r.c.map((x,k)=>(x+s.c[k])*.5);
  let radial=(a,y)=>norm([Math.cos(a),y,Math.sin(a)]),ns=j<4?[radial(a,j/2),radial(b,j/2),radial(b,(j+1)/2),radial(a,(j+1)/2)]:Array(4).fill([0,1,0]);
  m.quad(point(r,a),point(r,b),point(s,b),point(s,a),shade(col,j>=5?1:1+.004*Math.cos(mid*5+j)),ns,j>=4?4:j>=1?7:11);
 }
 const water=C(island.water);m.quad([-220,-.69,-220],[220,-.69,-220],[220,-.69,220],[-220,-.69,220],water,Array(4).fill([0,1,0]),1);m.layer=2;
}
const ground=.41;
function shadow(m,x,z,r,rz=r){m.disc(x+.12,ground+.008,z+.10,r,C('#627d48'),24,2,rz)}
function rock(m,x,z,s=1,col='#9ba9a0'){let prev=m.kind;m.kind=11;shadow(m,x,z,.37*s,.28*s);m.sphere(x,ground+.16*s,z,.39*s,.25*s,.31*s,C(col),[.1,.7,.15],11,8);if(s>.75)m.sphere(x+.22*s,ground+.10*s,z+.12*s,.22*s,.15*s,.20*s,C('#c0c5af'),[0,0,0],10,7);m.kind=prev}
function crown(m,x,y,z,rx,ry,rz,palette,seed,detail=29){
 const ran=random(seed*83+76),prev=m.kind;m.kind=6;
 m.sphere(x,y,z,rx*.99,ry*.98,rz*.99,C(palette[1],.91),[0,0,0],14,9);
 const phi=2.399963229728653;
 for(let i=0;i<detail;i++){
  // Fibonacci-shell broad leaves spaced across one organic canopy lobe.
  const v=1-2*(i+.5)/detail,a=i*phi+ran()*.35,rr=Math.sqrt(1-v*v),q=[Math.cos(a)*rr,v,Math.sin(a)*rr];
  const n=norm([q[0]/rx,q[1]/ry,q[2]/rz]),center=[x+q[0]*rx*1.015,y+q[1]*ry*1.015,z+q[2]*rz*1.015];
  const sun=Math.max(0,dot(n,sunDir)),c=blend(C(palette[1]),C(palette[2]),.09+.58*sun+(ran()-.5)*.20);
  let direction=[0,-1,0];if(Math.abs(n[1])>.90)direction=[Math.cos(a),0,Math.sin(a)];
  const len=rx*(.60+ran()*.20),w=len*(.79+ran()*.15);
  leafShape(m,center,direction,n,len,w,c,(ran()-.5)*.85);
 }
 m.kind=prev;
}
function tree(m,x,z,s=1,type='home',seed=0){
 let p=grassPal[type]||grassPal.home,ran=random(seed+29),h=s*(1.40+ran()*.25),prev=m.kind;
 // The rear garden tree is a warm golden-green accent, not a different species or mechanic.
 if(type==='home'&&seed===3)p=['#94a445','#c5be5b','#edda84'];
 shadow(m,x,z,1.02*s,.68*s);
 castShade(m,x,z,h+1.0*s,1.09*s,.70*s,shade(C(surfacePal[type]||'#98be64'),.73).map(v=>Math.round(v*255)).reduce((a,v)=>a+v.toString(16).padStart(2,'0'),'#'),seed);
 m.kind=5;m.cyl(x,ground+h*.46,z,.205*s,.12*s,h*.98,C('#8f684c'),14);
 for(let i=0;i<3;i++){let a=i*TAU/3+.5;m.sphere(x+Math.cos(a)*.16*s,ground+.065*s,z+Math.sin(a)*.16*s,.27*s,.085*s,.105*s,C('#9b7650'),[0,-a,0],10,6);}
 for(let k of [-1,1])m.cyl(x+k*.18*s,ground+h*.73,z,.085*s,.048*s,.69*s,C('#98724e'),10,[0,0,k*-.56]);
 if(type==='beach'){
  for(let j=0;j<5;j++)m.cyl(x,ground+h*(.15+j*.16),z,.165*s,.158*s,.035*s,C('#b69766'),12);
  m.kind=6;for(let i=0;i<8;i++){const a=i*TAU/8;let len=(1.26+ran()*.25)*s;leafShape(m,[x+Math.cos(a)*.58*s,ground+h+.08*s,z+Math.sin(a)*.58*s],norm([Math.cos(a),-.30,Math.sin(a)]),norm([.18*Math.cos(a),1,.18*Math.sin(a)]),len,.40*s,C(p[i%3]),.06);}
  m.kind=5;for(let i=0;i<3;i++){const a=i*TAU/3;m.sphere(x+Math.cos(a)*.16*s,ground+h-.16*s,z+Math.sin(a)*.16*s,.17*s,.185*s,.16*s,C('#b48455'),[0,0,.15],11,7)}m.kind=prev;return;
 }
 if(type==='forest'&&seed%2===0){m.kind=6;for(let j=0;j<3;j++){let rad=(.91-j*.20)*s,level=ground+h*.47+j*.49*s;m.cyl(x,level+.21*s,z,rad,.075*s,1.14*s,C(p[j]),15);for(let i=0;i<13;i++){let a=i*TAU/13;leafShape(m,[x+Math.cos(a)*rad*.77,level+.02*s,z+Math.sin(a)*rad*.77],[Math.cos(a),-.51,Math.sin(a)],norm([Math.cos(a),.78,Math.sin(a)]),rad*.68,rad*.40,C(p[j]),0);}}m.kind=prev;return;}
 const top=ground+h,spread=seed%2===0?1.10:.94,lift=seed%3===0?.09:-.035;
 crown(m,x-.36*s*spread,top+.28*s,z+.06*s,.70*s*spread,.66*s,.66*s,p,seed*7+2,24);
 crown(m,x+.43*s*spread,top+.22*s,z+.06*s,.69*s*spread,.61*s,.63*s,p,seed*7+3,24);
 crown(m,x+.03*s,top+(.56+lift)*s,z-.30*s,.69*s,.66*s,.63*s,p,seed*7+4,23);
 crown(m,x-.10*s,top+(.85+lift)*s,z-.035*s,.69*s,.54*s,.61*s,p,seed*7+5,25);
 if(seed%4===0&&type==='home'){
  for(let i=0;i<6;i++){let a=.40+i*TAU/6,fx=x+Math.cos(a)*.79*s,fz=z+Math.sin(a)*.64*s,fy=top+.16*s+(i%2)*.25*s;
   m.kind=10;m.sphere(fx,fy,fz,.155*s,.156*s,.15*s,C(i%2?'#f0b75a':'#eaa556'),[0,0,0],13,9);
   m.kind=5;m.cyl(fx,fy+.163*s,fz,.014*s,.012*s,.07*s,C('#816044'),7);
   m.kind=6;leafShape(m,[fx+.06*s,fy+.17*s,fz],[1,.15,0],[0,1,0],.17*s,.10*s,C('#568b4c'));
  }
 }
 m.kind=prev;
}
function bush(m,x,z,s,type,variant=0){
 let p=grassPal[type]||grassPal.home,prev=m.kind;
 if(variant===1)p=['#9ba64f','#c9c46a','#e4d98b'];
 shadow(m,x,z,.62*s,.39*s);
 crown(m,x-.18*s,ground+.23*s,z,.37*s,.29*s,.34*s,p,Math.floor((x+10)*123+z*51),13);
 crown(m,x+.19*s,ground+.26*s,z-.06*s,.39*s,.31*s,.33*s,p,Math.floor((x+10)*123+z*51)+9,14);
 m.kind=prev;
}
function tuft(m,x,z,s,seed){
 const r=random(seed+144),prev=m.kind;m.kind=6;
 for(let i=0;i<5;i++){let a=r()*TAU,h=(.18+r()*.15)*s,d=.06*s+r()*.11*s,center=[x+Math.cos(a)*d,ground+h*.60,z+Math.sin(a)*d],n=norm([-Math.cos(a)*.62,.46,-Math.sin(a)*.62]);
  leafShape(m,center,norm([Math.cos(a)*.45,1,Math.sin(a)*.45]),n,h*1.42,.085*s,C(i%3===0?'#afc86d':i%3===1?'#75a457':'#91b765'),0);
 }m.kind=prev;
}
function meadowClump(m,x,z,s,seed,accent=false){
 const r=random(seed+209),prev=m.kind;m.kind=6;
 for(let i=0;i<7;i++){
  const a=i*TAU/7+r()*.3,d=(.15+r()*.12)*s,h=(.20+r()*.21)*s;
  leafShape(m,[x+Math.cos(a)*d,ground+h,z+Math.sin(a)*d],norm([Math.cos(a)*.52,1,Math.sin(a)*.52]),norm([-Math.cos(a)*.55,.75,-Math.sin(a)*.55]),(.48+r()*.13)*s,(.15+r()*.035)*s,C(i%2===0?'#abc978':'#7ca457'),0);
 }
 if(accent){for(let j=0;j<3;j++)flower(m,x+(r()-.5)*s*.34,ground,z+(r()-.5)*s*.34,.51*s,j%2?'#f8da85':'#fff4d4','#648f51',6);}
 m.kind=prev;
}
function groundCover(m,x,z,s,seed,accent='#fff1ce'){
 let r=random(seed*17+79),prev=m.kind;m.kind=6;
 for(let j=0;j<13;j++){let a=r()*TAU,d=Math.sqrt(r())*.39*s,xx=x+Math.cos(a)*d,zz=z+Math.sin(a)*d;
 leafShape(m,[xx,ground+.055+(j%3)*.022,zz],norm([Math.cos(a),.16,Math.sin(a)]),norm([0,1,0]),(.18+r()*.14)*s,(.13+r()*.08)*s,C(j%3===0?'#aacd72':j%3===1?'#83b557':'#6d9d54'),0);}
 for(let j=0;j<4;j++){let a=r()*TAU,d=r()*.30*s;flower(m,x+Math.cos(a)*d,ground,z+Math.sin(a)*d,.34+s*.20,accent,'#729b54',6);}
 m.kind=prev;
}
function mushroom(m,x,z,s){m.cyl(x,ground+.13*s,z,.06*s,.05*s,.26*s,C('#f7e4c7'),10);m.sphere(x,ground+.27*s,z,.19*s,.10*s,.19*s,C('#d89473'),[0,0,0],10,7);m.sphere(x-.05*s,ground+.35*s,z+.04*s,.044*s,.013*s,.04*s,C('#ffe8ce'),[0,0,0],7,5)}
function flower(m,x,y,z,s,color,leaf='#729753',petals=6){
 const prev=m.kind;m.kind=6;
 m.cyl(x,y+.23*s,z,.026*s,.020*s,.46*s,C(leaf),8);
 for(let j=0;j<2;j++){let a=j*PI+.6;leafShape(m,[x+Math.cos(a)*.11*s,y+(.17+j*.095)*s,z+Math.sin(a)*.10*s],norm([Math.cos(a),.50,Math.sin(a)]),norm([-.2*Math.cos(a),1,-.2*Math.sin(a)]),.36*s,.19*s,C(leaf));}
 m.kind=10;
 for(let i=0;i<petals;i++){let a=i*TAU/petals;m.sphere(x+.14*s*Math.cos(a),y+.465*s+Math.sin(a)*.016*s,z+.14*s*Math.sin(a),.14*s,.047*s,.086*s,C(color),[0,-a,-.08],9,6);}
 m.sphere(x,y+.50*s,z,.10*s,.055*s,.10*s,C('#dca84f'),[0,0,0],10,7);m.kind=prev;
}
function plantMesh(m,id,x,z,g=100,s=1){
 const p=plantById(id),leaf=C(p.leaf),y=ground+.04;let f=g<30?.38:g<60?.62:g<100?.85:1; s*=f;
 if(g<30){m.kind=7;m.sphere(x,y+.06,z,.12,.055,.085,C('#d9b57f'),[0,0,.4],11,7);m.kind=0;return;}
 shadow(m,x,z,.34*s,.24*s);
 if(id==='daisy'||id==='dandelion'){flower(m,x,y,z,1.32*s,p.color,p.leaf,id==='daisy'?8:10);if(g>=60){flower(m,x+.24*s,y,z-.18*s,.91*s,p.color,p.leaf,6);flower(m,x-.23*s,y,z+.13*s,.72*s,p.color,p.leaf,6);}return;}
 if(id==='clover'){for(let j=0;j<3;j++){let q=j*TAU/3;let xx=x+Math.cos(q)*.15*s,zz=z+Math.sin(q)*.15*s;m.cyl(xx,y+.18*s,zz,.018*s,.014*s,.36*s,leaf,8);for(let i=0;i<3;i++){let a=i*TAU/3;leafShape(m,[xx+Math.cos(a)*.13*s,y+.37*s,zz+Math.sin(a)*.13*s],[Math.cos(a),.13,Math.sin(a)],[0,1,0],.29*s,.22*s,C('#83b65e'))}}return;}
 if(id==='cactus'){m.sphere(x,y+.41*s,z,.22*s,.48*s,.22*s,leaf,[0,0,0],14,10);m.sphere(x+.25*s,y+.34*s,z,.12*s,.28*s,.13*s,leaf,[0,0,-.35],12,9);m.sphere(x-.23*s,y+.27*s,z,.12*s,.22*s,.12*s,leaf,[0,0,.4],12,9);if(g>=60)flower(m,x,y+.8*s,z,.5*s,p.color,p.leaf,5);return;}
 if(id==='palm'){tree(m,x,z,.64*s,'beach',8);return;}
 if(id==='aloe'||id==='fern'){const n=id==='aloe'?8:6;for(let i=0;i<n;i++){let a=i*TAU/n;m.sphere(x+Math.cos(a)*.24*s,y+.32*s,z+Math.sin(a)*.24*s,.1*s,.38*s,.075*s,shade(leaf,.83+i%3*.11),[Math.sin(a)*.72,0,-Math.cos(a)*.72],12,8);if(id==='fern')for(let j=1;j<=3;j++){let d=.12*j*s;m.sphere(x+Math.cos(a)*d,y+.21*s+.14*j*s,z+Math.sin(a)*d,.17*s,.04*s,.09*s,shade(leaf,1.1),[0,-a,0],10,6)}}return;}
 if(id==='lily'){for(let i=0;i<3;i++){let dx=(i-1)*.18*s;m.cyl(x+dx,y+.4*s,z,.025*s,.02*s,.8*s,leaf,9);m.sphere(x+dx+.08*s,y+.72*s,z,.12*s,.105*s,.11*s,C(p.color));m.sphere(x+dx-.08*s,y+.52*s,z,.1*s,.08*s,.09*s,C(p.color));}for(let i of [-1,1])m.sphere(x+i*.23*s,y+.31*s,z,.14*s,.34*s,.08*s,leaf,[0,0,-i*.7]);return;}
 if(id==='lavender'){for(let i=0;i<4;i++){let a=i*TAU/4,xx=x+Math.cos(a)*.12*s,zz=z+Math.sin(a)*.12*s;m.cyl(xx,y+.34*s,zz,.018*s,.014*s,.68*s,leaf,8);for(let j=0;j<4;j++)m.sphere(xx,y+(.55+j*.1)*s,zz,.075*s,.10*s,.075*s,shade(C(p.color),.85+j*.08),[0,0,0],10,7)}}
}
function path(m,pts,width=.6){let prev=m.kind;m.kind=7;m.layer=1;let col=C('#e4c79b'),samples=[];
 for(let j=0;j<pts.length-1;j++){let a=pts[Math.max(0,j-1)],b=pts[j],c=pts[j+1],d=pts[Math.min(pts.length-1,j+2)];for(let k=0;k<5;k++){let t=k/5;samples.push(b.map((v,i)=>.5*((2*v)+(-a[i]+c[i])*t+(2*a[i]-5*v+4*c[i]-d[i])*t*t+(-a[i]+3*v-3*c[i]+d[i])*t*t*t)));}}
 samples.push(pts.at(-1));
 for(let j=0;j<samples.length-1;j++){const [x,z]=samples[j],[xx,zz]=samples[j+1],dx=xx-x,dz=zz-z,q=Math.hypot(dx,dz)||1,nx=-dz/q*width/2,nz=dx/q*width/2;m.quad([x+nx,ground+.015,z+nz],[xx+nx,ground+.015,zz+nz],[xx-nx,ground+.015,zz-nz],[x-nx,ground+.015,z-nz],col,Array(4).fill([0,1,0]));m.disc(x,ground+.016,z,width/2,col,15)}m.disc(samples.at(-1)[0],ground+.016,samples.at(-1)[1],width/2,col,18);m.layer=2;m.kind=prev;}
function dock(m){let prev=m.kind;m.kind=5;for(let i=0;i<8;i++){m.box(0,.10,7.18+i*.32,1.67,.17,.29,C(i%2?'#cc9c68':'#d9b27c'));for(let x of [-.7,.7])m.sphere(x,.195,7.18+i*.32,.035,.019,.035,C('#946d4d'),[0,0,0],6,5)}
 for(let x of [-.84,.84]){for(let z of [7.18,8.30,9.42]){m.cyl(x,-.02,z,.095,.095,1.30,C('#ab8152'),12);m.sphere(x,.65,z,.12,.065,.12,C('#edc68b'))}
 for(let j=0;j<2;j++){let z=7.18+j*1.12;for(let k=0;k<6;k++){const zz=z+k*.187,yy=.55-.15*Math.sin(k/6*PI);m.sphere(x,yy,zz,.028,.025,.11,C('#f4e1b6'),[0,0,0],6,4)}}}
m.kind=prev;}
function fence(m,x,z,length,angle=0){let prev=m.kind;m.kind=5;let a=Math.cos(angle),b=Math.sin(angle),n=Math.ceil(length/.68);for(let i=0;i<=n;i++){let t=(i/n-.5)*length,xx=x+a*t,zz=z+b*t;m.box(xx,ground+.28,zz,.11,.56,.11,C('#d4b584'));m.sphere(xx,ground+.58,zz,.085,.065,.085,C('#f3dab0'),[0,0,0],9,6)}for(let h of [.18,.39])m.box(x,ground+h,z,length,.095,.095,C('#e3c697'),[0,-angle,0]);m.kind=prev;}
function homeCabin(m,x,z){
 let prev=m.kind;shadow(m,x,z,1.47,1.08);castShade(m,x,z,1.8,1.40,.91,'#74905b',27);
 m.kind=11;m.box(x,ground+.075,z,2.24,.15,2.02,C('#bca884'));
 const H=1.30, top=ground+H, wall='#f5e4bd',wood='#a98557',trim='#dac08c',door='#738b60',glaze='#7eafb8';
 // Each side is tessellated into trim, door/window and plaster cells at the same depth.
 function panel(normal,features){
  const xs=[-1.02,1.02,...features.flatMap(f=>[f[0],f[2]])].sort((a,b)=>a-b),ys=[0,H,...features.flatMap(f=>[f[1],f[3]])].sort((a,b)=>a-b);
  let point=(u,v)=>Math.abs(normal[2])? [x+u,ground+v,z+.9*normal[2]]:[x+1.02*normal[0],ground+v,z+u*.8824];
  for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){let a=xs[i],b=xs[i+1],c=ys[j],d=ys[j+1];if(b-a<.0001||d-c<.0001)continue;let u=(a+b)/2,v=(c+d)/2,f=features.findLast(f=>u>f[0]&&u<f[2]&&v>f[1]&&v<f[3]);m.kind=f?.[5]??9;
   m.quad(point(a,c),point(b,c),point(b,d),point(a,d),C(f?.[4]??wall),Array(4).fill(normal));
  }
 }
 const window=(a,b)=>[[a,b,a+.64,b+.62,wood,5],[a+.075,b+.075,a+.565,b+.545,glaze,0],[a+.30,b+.075,a+.345,b+.545,'#fff0d3',5],[a+.075,b+.285,a+.565,b+.325,'#fff0d3',5],[a+.09,b+.38,a+.23,b+.525,'#b1d2d3',0]];
 const front=[[.01,0,.68,1.02,wood,5],[.08,0,.61,.96,door,5],[.13,.07,.56,.90,'#90ac79',5],[.15,.11,.53,.47,'#86a46f',5],[.15,.52,.53,.86,'#a6bd8c',5],...window(-.85,.48)];
 panel([0,0,1],front);panel([0,0,-1],window(-.20,.45));panel([1,0,0],window(-.32,.46));panel([-1,0,0],window(-.32,.46));
 m.kind=9;for(let n of [-1,1])m.tri([x-1.02,top,z+n*.9],[x+1.02,top,z+n*.9],[x,ground+1.93,z+n*.9],C(wall),Array(3).fill([0,0,n]));
 // Continuous terracotta roof with actual tiled planar pieces, no floating seam boxes.
 m.kind=10;let tile=['#af6c4d','#bf7b58','#c58260','#cb8660','#bd7855'];
 for(let side of [-1,1]){
   const pos=(u,v)=>[x+side*u,ground+2.03-u*.61,z+v],normal=norm([side*.61,1,0]);
   for(let row=0;row<4;row++){let a=row*.30,b=(row+1)*.30,steps=7;for(let j=0;j<steps;j++){let c=-1.13+j*2.26/steps,d=-1.13+(j+1)*2.26/steps;
    let col=C(tile[(row*2+j*7+(side>0?1:0))%tile.length]);m.quad(pos(a,c),pos(b,c),pos(b,d),pos(a,d),col,Array(4).fill(normal));
    // A fine darker lip makes each row read as an overlapping clay shingle.
    m.quad(pos(b-.024,c),pos(b,c),pos(b,d),pos(b-.024,d),C('#a76b4f'),Array(4).fill(normal));
   }}
   for(let n of [-1,1])m.quad(pos(0,n*1.13),pos(1.20,n*1.13),[x+side*1.20,ground+1.19,z+n*1.13],[x,ground+1.91,z+n*1.13],C('#986048'),Array(4).fill([0,0,n]));
 }
 m.cyl(x,ground+2.04,z,.082,.082,2.32,C('#c88a63'),14,[PI/2,0,0]);
 m.kind=10;m.box(x+.65,ground+1.91,z-.47,.28,.83,.30,C('#b58b6a'));m.box(x+.65,ground+2.35,z-.47,.39,.12,.39,C('#89654e'));
 m.kind=5;m.box(x+.34,ground+.09,z+1.11,.80,.16,.45,C('#dbbc8c'));m.sphere(x+.53,ground+.47,z+.925,.036,.036,.026,C('#eac36b'),[0,0,0],9,7);
 m.kind=5;m.box(x-.53,ground+.42,z+1.035,.73,.17,.26,C('#9f7851'));m.box(x-.53,ground+.51,z+1.035,.68,.07,.23,C('#c49d6b'));
 m.kind=6;for(let i=0;i<5;i++)flower(m,x-.81+i*.14,ground+.50,z+1.06,.32+i%2*.04,i%2?'#eaa9a9':'#fff0ce');
 // A tiny trailing vine winds around the front corner, leaving the door and window clear.
 for(let i=0;i<7;i++){let yy=ground+.21+i*.145,xx=x-.99+Math.sin(i*.91)*.055;leafShape(m,[xx,yy,z+.925],[Math.sin(i*2)*.6,-1,0],[0,0,1],.19,.116,C(i%2?'#789f59':'#9ebc68'));}

 // tiny welcoming lantern hung beside the door
 m.kind=5;m.sphere(x+.87,ground+.89,z+.95,.075,.11,.052,C('#836b4e'),[0,0,0],10,7);m.kind=10;m.sphere(x+.87,ground+.88,z+.988,.053,.078,.028,C('#f5d68c'),[0,0,0],10,7);
 m.kind=prev;
}
function pond(m,x,z){m.disc(x,ground+.022,z,1.76,C('#f0d7a0'),70,0,1.10);m.disc(x,ground+.027,z,1.60,C('#83c4c4'),70,3,.95);m.disc(x-.10,ground+.031,z-.04,1.28,C('#5eafb9'),70,3,.72);
 for(let i=0;i<6;i++){let xx=x-.91+(i%3)*.76,zz=z-.44+Math.floor(i/3)*.65;m.disc(xx,ground+.034,zz,.19+i%3*.08,C(i%2?'#a4d3d1':'#97cbca'),15,0,.018);}
 for(let j=0;j<5;j++){let xx=x-.9+j*.40,zz=z+Math.sin(j*2)*.36;m.disc(xx,ground+.037,z+Math.sin(j*2)*.36,.20,C('#73ac61'),18,0,.15);if(j===2)flower(m,xx,ground+.017,zz,.43,'#eab6c3')}
 for(let j=0;j<4;j++){let a=.65+j*.65;rock(m,x+Math.cos(a)*1.62,z+Math.sin(a)*.98,.54,'#b2bfb0')}for(let j=0;j<4;j++)tuft(m,x-1.53+j*.12,z-.56,.56,j+2)
}
function buildIsland(islandId){
 const island=ISLANDS.find(i=>i.id===islandId),m=new Mesh(),type=islandId,ran=random(125+ISLANDS.indexOf(island)*813);terrain(m,island);
 const home=type==='home';
 // Broad, low-contrast meadow mottling is placed before path and cultivation surfaces.
 m.layer=.5;m.kind=4;let patches=random(439+ISLANDS.indexOf(island)*57);
 for(let j=0;j<58;j++){let a=patches()*TAU,r=1+patches()*6,x=Math.cos(a)*r,z=Math.sin(a)*r;if(PLOTS.some(([px,pz])=>Math.hypot(px-x,pz-z)<.85)||WILD.some(([px,pz])=>Math.hypot(px-x,pz-z)<.8))continue;m.disc(x,ground+.002,z,.18+patches()*.37,shade(C(surfacePal[type]||island.grass),.988+patches()*.029),15,4,.13+patches()*.29);}
 m.layer=2;m.kind=0;path(m,[[0,7.4],[0,5.85],[-.74,5],[-.80,3.9],[-.80,.2],[-.8,-1.6],[-.2,-3.5],[.4,-4.35]],.70);if(home){path(m,[[-.8,.35],[-2.7,.05],[-4.35,-.9]],.48);homeCabin(m,.5,-5.4);pond(m,-4.1,-2.75);fence(m,2.0,-5.1,2.0,PI/2);fence(m,-1.05,-5.4,1.8,PI/2);}
 dock(m);
 const trees=home?[[-5.2,-.6,1.05],[-4.4,-4.4,1.2],[3.8,-4.6,1.15],[5.5,-1.8,.85],[-5.0,3.7,.75],[5.4,3.8,.8]]:type==='meadow'?[[-5.5,-.8,.95],[-4.4,-4.4,1.05],[.5,-5.6,.8],[5,-3,.95],[5.5,3.5,.7]]:type==='beach'?[[-5,-2,1.4],[-3,-5,1.25],[2.6,-5.2,1.15],[5,1,1.25],[-4.7,4.5,.85]]:[[-5.4,-1,1.3],[-4.4,-4.4,1.4],[-1.7,-5.7,1.2],[1.8,-5.4,1.4],[5,-3.5,1.25],[5.4,2.7,1.2],[-4.8,4.3,.9]];
 trees.forEach(([x,z,s],i)=>tree(m,x,z,s,type,i+2));
 for(let i=0;i<34;i++){const a=ran()*TAU,r=5.3+ran()*1.5,x=Math.cos(a)*r,z=Math.sin(a)*r;if(z>5.5&&Math.abs(x)<1.1)continue;if(i%5===0)rock(m,x,z,.58+ran()*.42);else if(i%5===1)bush(m,x,z,.65+ran()*.46,type);else if(i%5===2){tuft(m,x,z,.9,i);tuft(m,x+.23,z-.12,.72,i+1)}else{flower(m,x,ground,z,.55+ran()*.35,i%2?'#fff0d0':'#ecaeb1');flower(m,x+.25,ground,z-.17,.44,'#fff5dc');if(i%3===0)flower(m,x-.16,ground,z+.22,.47,'#eac877')}}
 for(let j=0;j<44;j++){let a=ran()*TAU,r=2.5+ran()*3.7,x=Math.cos(a)*r,z=Math.sin(a)*r;
 if(Math.abs(x+.8)<.59||PLOTS.some(([px,pz])=>Math.hypot(x-px,z-pz)<.83)||WILD.some(([px,pz])=>Math.hypot(x-px,z-pz)<.86)||(home&&Math.hypot(x+4.1,z+2.75)<1.85))continue;
 tuft(m,x,z,.38+ran()*.35,j+30);}
 // Low ornamental foliage is kept around the shoreline and outside cultivation/collection hit targets.
 for(let i=0;i<30;i++){let a=i*TAU/30+.11,r=6.15+(i%3)*.27,x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(z>5.55&&Math.abs(x)<1.7)continue;
  if(PLOTS.some(([px,pz])=>Math.hypot(px-x,pz-z)<.94)||WILD.some(([px,pz])=>Math.hypot(px-x,pz-z)<.95))continue;
  meadowClump(m,x,z,.42+(i%4)*.11,170+i,i%5===0);
 }
 if(type==='forest')for(let j=0;j<5;j++)mushroom(m,-4.1+j*.22,2.0+Math.sin(j)*.22,.55+ran()*.4);
 if(!home){for(let j=0;j<9;j++){let a=ran()*TAU,r=2.1+ran()*2.9,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(x+.8)<.55||WILD.some(([wx,wz])=>Math.hypot(x-wx,z-wz)<1.1))continue;rock(m,x,z,.4);}
  PLANTS.filter(p=>p.island===type).forEach((p,i)=>{let[x,z]=WILD[i];m.disc(x,ground+.018,z,.62,C('#c8dfad'),30,0,.57);plantMesh(m,p.id,x,z,100,1.55);});
 }else{
  // a few ornamental grasses and tiny mushrooms, separate from collection
  for(let [x,z,sz,v] of [[-4.75,1.10,.92,0],[4.85,0,.96,0],[2.82,-3.42,.97,1],[-3.70,5.15,.85,1],[-2.25,-4.82,.82,0],[2.98,-5.30,.80,0],[4.67,4.65,.92,0],[-5.85,2.0,.88,0],[5.65,.2,.8,0],[-4.8,4.85,.85,1],[4.85,-.85,.76,0]]){bush(m,x,z,sz,type,v);for(let j=0;j<3;j++)flower(m,x+.36*Math.cos(j*2),ground,z+.34*Math.sin(j*2),.54+j*.04,j%2?'#f4ce72':'#fff2cb');}
  // Quiet flower groups around the water and doorway, positioned outside the walk lane.
  for(let i=0;i<7;i++){let a=.15+i*.22;meadowClump(m,-4.1+Math.cos(a)*1.72,-2.75+Math.sin(a)*1.13,.57,i+40,i%3===0);}
  for(let [x,z] of [[1.55,-4.18],[-1.52,-3.56],[3.64,-2.78],[-4.58,-.04],[4.55,1.20],[-4.48,3.95],[3.88,5.02],[-2.40,5.28]])meadowClump(m,x,z,.91,Math.floor((x+5)*61+z*19),true);
  for(let [i,arr] of [[0,[-5.4,.58,1.02]],[1,[5.30,1.08,1.08]],[2,[-3.88,5.80,.90]],[3,[4.62,5.0,.95]],[4,[-3.25,-4.90,.94]],[5,[2.40,-5.72,.86]],[6,[4.46,-3.80,1.0]],[7,[-5.76,-2.5,.86]],[8,[2.54,-.24,.78]]])groundCover(m,...arr,204+i,i%3===1?'#f2c96d':'#fff1d0');
  // Low garden border rails are purely decorative, and do not cross the center trail.
  fence(m,-4.32,2.56,2.2,PI/2);fence(m,4.61,2.58,2.2,PI/2);
  // A diminutive watering can beside the cottage; not an interactive item.
  m.kind=11;m.sphere(1.63,ground+.19,-4.06,.16,.19,.155,C('#8faeaa'),[0,0,0],12,8);
  m.cyl(1.47,ground+.24,-4.00,.035,.025,.31,C('#9ebdb9'),8,[0,0,.92]);
  m.sphere(1.33,ground+.32,-4.0,.063,.025,.045,C('#b3c9bb'),[0,0,.6],8,5);m.kind=0;
 }
 return m;
}
function soilOutline(x,z,rx,rz,y,seed){
 const pts=[];for(let i=0;i<32;i++){let a=i*TAU/32,c=Math.cos(a),d=Math.sin(a),r=1+.022*Math.sin(a*7+seed)+.014*Math.cos(a*5+seed);pts.push([x+Math.sign(c)*Math.pow(Math.abs(c),.72)*rx*r,y,z+Math.sign(d)*Math.pow(Math.abs(d),.72)*rz*r]);}return pts;
}
function buildGarden(state,now){
 const m=new Mesh();
 // Visual soil groupings connect adjacent beds but do not touch the center walkway.
 m.layer=.92;m.kind=7;
 for(let z of [1.6,3.5]){m.poly(soilOutline(-2.6,z,1.55,.70,ground+.013,4),C('#b98e5f'),[0,1,0],7);m.poly(soilOutline(1.9,z,2.35,.70,ground+.013,9),C('#b98e5f'),[0,1,0],7);}
 for(let i=0;i<PLOTS.length;i++){let [x,z]=PLOTS[i],p=state.plants.find(p=>p.slot===i),seed=i+1,r=random(i+129);
 m.layer=.94;m.kind=7;
 m.poly(soilOutline(x,z,.715,.61,ground+.019,seed),C('#c0a071'),[0,1,0],7);
 m.layer=.96;m.poly(soilOutline(x,z,.645,.545,ground+.027,seed),C('#a48258'),[0,1,0],7);
 m.layer=.98;m.poly(soilOutline(x,z,.60,.50,ground+.035,seed),C(p?'#876648':'#96744e'),[0,1,0],7);
 // Small irregular soil clods convey a tended, tactile ground surface.
 m.layer=1;for(let j=0;j<15;j++){let xx=x+(r()-.5)*1.08,zz=z+(r()-.5)*.89,rad=.019+r()*.026;m.disc(xx,ground+.040,zz,rad,C(j%3?'#b4946b':'#795b42'),8,7,rad*.72);}
 for(let j=0;j<3;j++){let xx=x-.39+j*.36;m.disc(xx,ground+.042,z+.26,.075,C('#b69367'),12,7,.028);}
 m.layer=2;m.kind=0;
 if(p){if(growth(p,now)>30)castShade(m,x,z,.37,.38,.27,'#735a40',seed);plantMesh(m,p.id,x,z,growth(p,now),1.28);}
 else m.disc(x,ground+.044,z,.061,C('#d6b67c'),14,0,.050);
 }return m;
}
function avatarMesh(id=DEFAULT_CHARACTER){
 const styles={
  a:{fur:'#655b59',light:'#ead7ae',ear:'#655b59',tail:'#655b59',cloth:'#8b9361'},
  b:{fur:'#f2d9ad',light:'#fae5bf',ear:'#c99669',tail:'#bd8858',cloth:'#8b9359'},
  c:{fur:'#a5a0b0',light:'#f0deca',ear:'#a19ba9',tail:'#a6a0b0',cloth:'#b86f4c'},
  d:{fur:'#ddb583',light:'#f0d8b1',ear:'#c79c64',tail:'#d9b17a',cloth:'#8a9157'},
  e:{fur:'#a5ad90',light:'#e6d6ae',ear:'#9eaa8a',tail:'#a5ad90',cloth:'#929743'},
  f:{fur:'#806653',light:'#f1d6ad',ear:'#8a6b55',tail:'#806653',cloth:'#c49a62'}
 };
 const q=styles[id]||styles[DEFAULT_CHARACTER],m=new Mesh(),fur=C(q.fur),light=C(q.light),cloth=C(q.cloth),dark=C('#41312f'),nose=C('#cc917b');
 m.disc(.035,.006,.04,.42,C('#779b59'),24,2,.31);
 const S=(x,y,z,sx,sy,sz,col,rotation=[0,0,0],kind=8)=>{m.kind=kind;m.sphere(x,y,z,sx,sy,sz,col,rotation,18,12)};
 const beadCurve=(ps,r,col,kind=8)=>{for(let i=0;i<ps.length-1;i++){const a=ps[i],b=ps[i+1],n=Math.max(1,Math.ceil(Math.hypot(...sub(b,a))/(r*.88)));for(let k=0;k<n;k++){const t=k/n,p=a.map((v,j)=>mix(v,b[j],t));S(...p,r,r,r,col,[0,0,0],kind);}}S(...ps.at(-1),r,r,r,col,[0,0,0],kind);};
 // Integrated, rounded tapered ears. The ring contour produces triangular, not cylindrical, silhouettes.
 function ear(side,col){
  const rings=[[1.105,.215,.168,.148],[1.205,.25,.149,.115],[1.32,.285,.093,.071],[1.425,.310,.038,.037],[1.465,.308,.011,.014]];
  const pts=rings.map(([y,c,rx,rz])=>Array.from({length:12},(_,i)=>{const a=i*TAU/12;return [side*c+rx*Math.cos(a),y,-.035+rz*Math.sin(a)]}));
  m.kind=8;
  for(let k=0;k<pts.length-1;k++)for(let i=0;i<12;i++){
   let j=(i+1)%12,a=i*TAU/12,b=j*TAU/12,n1=norm([Math.cos(a),.38,Math.sin(a)]),n2=norm([Math.cos(b),.38,Math.sin(b)]);
   m.quad(pts[k][i],pts[k+1][i],pts[k+1][j],pts[k][j],col,[n1,n1,n2,n2]);
  }
  S(side*.308,1.463,-.035,.015,.016,.017,col);
  // F has cream inner ear markings; the other designs use restrained coat-colored ears.
  if(id==='f'){let a=[side*.168,1.19,.074],b=[side*.320,1.405,.006],c=[side*.386,1.20,.066];m.poly([a,b,c],light,[side*.12,.02,1],8);}
 }
 // Short feet and arms; overalls and apron are individual forms on the same common body.
 for(let side of [-1,1]){
  S(side*.119,.115,.023,.108,.132,.134,light,[0,0,0]);
  S(side*.118,.223,.005,.119,.121,.116,id==='b'?cloth:id==='c'?C('#9c97a8'):fur);
  S(side*.235,.40,.00,.092,.193,.097,id==='c'?light:fur,[0,0,-side*.26]);
  S(side*.268,.286,.010,.082,.082,.087,id==='b'||id==='c'?fur:light,[0,0,-side*.24]);
 }
 S(0,.402,-.009,.238,.30,.191,fur);
 if(['e','d','f'].includes(id))S(0,.392,.146,.126,.18,.055,light);
 // Curved tail, not part of collisions. A cinnamon tail is the B design's accent.
 const tailCol=C(q.tail),tailPts=[[.14,.325,-.13],[.26,.275,-.21],[.39,.29,-.247],[.50,.36,-.20],[.54,.48,-.13],[.52,.57,-.095]];
 // One continuous tapered tube with smooth vertex normals avoids a stack-of-beads silhouette.
 const samples=[];
 for(let k=0;k<tailPts.length-1;k++){
  const a=tailPts[Math.max(0,k-1)],b=tailPts[k],c=tailPts[k+1],d=tailPts[Math.min(tailPts.length-1,k+2)];
  for(let j=0;j<6;j++){const t=j/6,tt=t*t,ttt=tt*t;samples.push(b.map((v,i)=>.5*((2*v)+(-a[i]+c[i])*t+(2*a[i]-5*v+4*c[i]-d[i])*tt+(-a[i]+3*v-3*c[i]+d[i])*ttt)));}
 }
 samples.push(tailPts.at(-1));
 const tube=samples.map((p,i)=>{const tangent=norm(sub(samples[Math.min(i+1,samples.length-1)],samples[Math.max(0,i-1)])),u=norm(cross(tangent,[0,0,1])),v=norm(cross(tangent,u)),f=i/(samples.length-1),r=mix(.088,.058,f);return Array.from({length:12},(_,j)=>{const angle=j*TAU/12,n=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)));return {p:add(p,mul(n,r)),n};});});
 m.kind=8;
 for(let i=0;i<tube.length-1;i++)for(let j=0;j<12;j++){let k=(j+1)%12,a=tube[i][j],b=tube[i][k],c=tube[i+1][k],d=tube[i+1][j];m.quad(a.p,b.p,c.p,d.p,id==='f'&&i>tube.length*.78?light:tailCol,[a.n,b.n,c.n,d.n]);}
 S(...tailPts.at(-1),.058,.058,.058,id==='f'?light:tailCol);
 if(id==='b'){
  // Rounded olive bib overalls, shorts, pocket, brass buttons and straps visible from the rear.
  S(0,.41,0,.247,.205,.199,cloth);
  S(0,.507,.137,.174,.165,.092,cloth);
  S(0,.394,.216,.106,.084,.023,C('#919a5c'));
  S(0,.433,.236,.10,.016,.010,C('#a1aa70'));
  for(let side of [-1,1]){
   S(side*.12,.59,.099,.039,.125,.076,cloth,[.33,0,side*.16]);
   S(side*.118,.56,-.119,.044,.155,.064,cloth,[-.34,0,-side*.16]);
   S(side*.117,.557,.192,.029,.029,.018,C('#c8ad72'),[0,0,0],10);
   S(side*.117,.232,.025,.124,.105,.128,cloth);
  }
  S(0,.48,-.177,.147,.135,.030,cloth);
 }else if(id==='c'){
  S(0,.426,.143,.19,.208,.096,cloth);
  S(0,.385,.224,.114,.082,.024,C('#c98762'));
  for(let side of [-1,1])S(side*.131,.58,.096,.026,.135,.066,cloth,[.28,0,side*.13]);
  S(0,.427,-.168,.178,.040,.029,cloth);
 }else if(id==='a'){
  S(0,.649,.015,.237,.075,.17,cloth);
  S(0,.598,.175,.075,.093,.054,C('#a0a66b'),[0,0,-.48]);
  S(.065,.585,.154,.076,.043,.045,cloth,[0,0,.48]);
 }else if(id==='d'||id==='f'){
  const strap=C(id==='d'?'#717e48':'#c19b61'),bag=C(id==='d'?'#919c60':'#c5a26e');
  S(-.025,.49,.172,.039,.236,.035,strap,[0,0,-.65]);
  S(.035,.49,-.167,.033,.228,.032,strap,[0,0,.65]);
  S(.17,.36,.183,.119,.105,.07,bag);
  S(.166,.421,.225,.111,.043,.029,shade(bag,1.13));
  S(.165,.400,.254,.022,.022,.013,C('#d8b67c'),[0,0,0],10);
  if(id==='f'){S(.17,.498,.225,.056,.095,.021,C('#76965a'),[0,0,.66],6);S(.218,.51,.225,.071,.034,.025,C('#95b66e'),[0,0,.50],6);}
 }
 // Oversize broad feline head. +z is the front; heading remains controlled by the existing movement system.
 ear(-1,C(id==='d'?'#826657':q.ear));ear(1,C(q.ear));
 S(0,.944,-.004,.405,.326,.308,fur);
 const front=(x,y)=>-.004+.308*Math.sqrt(Math.max(.03,1-(x/.405)**2-((y-.944)/.326)**2));
 const facePoint=(x,y,offset=.012)=>[x,y,front(x,y)+offset];
 if(id==='a'||id==='c')S(0,.850,.224,.243,.143,.092,light);
 if(id==='f'){
  // Inverted pointed cream blaze and rounded muzzle.
  const pp=[[-.245,.85],[-.19,.94],[-.105,.972],[0,1.12],[.105,.972],[.19,.94],[.245,.85],[.18,.775],[0,.754],[-.18,.775]].map(([x,y])=>facePoint(x,y,.013));
  m.poly(pp,light,[0,0,1],8);
  S(0,.845,.228,.233,.106,.079,light);
 }
 if(id==='d'){
  const patch=[[-.391,.975],[-.336,1.125],[-.20,1.224],[.015,1.253],[.075,1.12],[.018,.995],[-.10,.925],[-.242,.893],[-.365,.921]].map(([x,y])=>facePoint(x,y,.014));
  m.poly(patch,C('#816252'),[0,0,1],8);
  S(0,.842,.230,.235,.121,.087,light);
 }
 if(id==='e'){
  S(0,1.202,-.018,.342,.100,.262,C('#919749'));
  S(0,1.153,.179,.350,.037,.161,C('#7c843b'),[.09,0,0]);
  for(let i=0;i<5;i++){let x=-.20+i*.10;S(x,1.197,.285,.016,.009,.009,C('#e0c98c'),[0,0,.1]);}
 }
 if(id==='a'){
  S(.185,1.245,.156,.078,.115,.035,C('#93a468'),[0,0,.58],6);
  S(.267,1.263,.143,.111,.051,.031,C('#a9b878'),[0,0,.42],6);
 }
 // Eye variants: closed crescent for B, deadpan half-lid for A/D/F, curious for C/E.
 for(let side of [-1,1]){
  if(id==='b'){
   const ps=[];for(let i=0;i<=10;i++){let t=i/10,x=side*(.085+.19*t),y=.978-.042*Math.sin(t*PI);ps.push(facePoint(x,y,.016));}beadCurve(ps,.013,dark,0);
  }else{
   const x=side*.155,y=.971,z=front(x,y);
   const sleepy=['a','d','f'].includes(id);
   S(x,y,z+.004,sleepy?.095:.092,sleepy?.052:.069,.036,C('#f7ead5'),[0,side*.20,0],12);
   const px=x+(id==='c'?-0.029:id==='e'?.024:0),py=y+(id==='e'?.014:0);
   S(px,py,front(px,py)+.034,.048,sleepy?.046:.056,.017,dark,[0,side*.10,0],0);
   if(sleepy){const ps=[];for(let i=0;i<=8;i++){let xx=x-.095+i*.02375,yy=y+.047;ps.push([xx,yy,front(xx,yy)+.031]);}beadCurve(ps,.010,dark,0);}
  }
  for(let row=0;row<2;row++){
   const ps=[];for(let i=0;i<=5;i++){let x=side*(.254+i*.017),y=.871-row*.043+(i/5-.5)*(row===0?.017:-.016);ps.push(facePoint(x,y,.014));}beadCurve(ps,.0075,C('#6f5147'),0);
  }
 }
 // Small pink nose, understated mouth.
 S(0,.876,.306,.032,.022,.025,nose,[0,0,0],12);
 for(let side of [-1,1])beadCurve([[0,.852,.302],[side*.013,.831,.301],[side*.027,.820,.298]],.0075,dark,0);
 return m;
}
function shader(gl,type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
const vertex=`attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;attribute float aKind;uniform mat4 uVP;uniform mat4 uModel;varying vec3 vNormal;varying vec3 vColor;varying vec3 vWorld;varying float vKind;void main(){vec4 w=uModel*vec4(aPos,1.);gl_Position=uVP*w;vWorld=w.xyz;vNormal=normalize(mat3(uModel)*aNormal);vColor=aColor;vKind=aKind;}`;
const fragment=`precision mediump float;varying vec3 vNormal;varying vec3 vColor;varying vec3 vWorld;varying float vKind;uniform float uTime;uniform vec3 uEye;uniform vec3 uFog;float hsh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hsh(i),hsh(i+vec3(1,0,0)),f.x),mix(hsh(i+vec3(0,1,0)),hsh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hsh(i+vec3(0,0,1)),hsh(i+vec3(1,0,1)),f.x),mix(hsh(i+vec3(0,1,1)),hsh(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){vec3 col=vColor;float lighting=.62+.47*max(0.,dot(normalize(vNormal),normalize(vec3(-.85,1.,-.65))));if(vKind>.5&&vKind<1.5){float wave=sin(vWorld.x*1.2+vWorld.z*.9+uTime*.35)*sin(vWorld.z*1.9-vWorld.x*.8-uTime*.25);float marks=smoothstep(.93,.995,wave);float d=length(vWorld.xz);float ripple=abs(sin(d*6.2-uTime*.65));float foam=(1.-smoothstep(.05,.28,abs(d-8.35)))*smoothstep(.63,.97,ripple);col=mix(col,vec3(.93,.97,.88),marks*.14+foam*.52);col*=.97+.025*wave;lighting=1.;}else if(vKind>1.5&&vKind<2.5){lighting=1.;}else if(vKind>2.5&&vKind<3.5){float w=sin(vWorld.x*7.+uTime)*sin(vWorld.z*12.-uTime);col=mix(col,vec3(.8,.9,.87),smoothstep(.94,.99,w)*.22);lighting=1.;}else if(vKind>3.5){float grain=noise3(vWorld*54.);float mottled=noise3(vWorld*7.);float amount=.055;if(vKind<4.5){amount=.07;col*=.96+.08*mottled;}else if(vKind<5.5){grain=noise3(vWorld*vec3(32.,3.,32.));amount=.15;}else if(vKind<6.5){amount=.09;col*=.95+.10*mottled;}else if(vKind<7.5){amount=.22;}else if(vKind<8.5){grain=noise3(vWorld*75.);amount=.13;}else if(vKind<9.5){amount=.09;}else if(vKind<10.5){amount=.12;}else if(vKind<11.5){amount=.21;}else{amount=.035;}col*=1.+(grain-.5)*amount+(mottled-.5)*amount*.25;}col*=lighting;float fog=1.-exp(-.00014*dot(vWorld-uEye,vWorld-uEye));gl_FragColor=vec4(mix(col,uFog,min(fog,.92)),1.);}`;
export class World{
 constructor(canvas,{onUpdate,onPick,onError}={}){
  this.canvas=canvas;this.onUpdate=onUpdate;this.onPick=onPick;const gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});if(!gl){this.initSoftware(canvas);return;}this.gl=gl;const program=gl.createProgram();gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);this.program=program;
  this.attrs=['aPos','aNormal','aColor','aKind'].map(a=>gl.getAttribLocation(program,a));this.unifs=Object.fromEntries(['uVP','uModel','uEye','uTime','uFog'].map(a=>[a,gl.getUniformLocation(program,a)]));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  this.environment=null;this.garden=null;this.character=DEFAULT_CHARACTER;this.avatar=this.upload(avatarMesh(this.character));this.keys=new Set();this.mode='overview';this.island='home';this.yaw=.60;this.zoom=1;this.x=0;this.z=5.6;this.heading=PI;this.eye=[17,17,22];this.target=[0,.4,0];this.cameraReady=false;this.drag=null;this.hit=[];this.running=true;this.inputAt=performance.now();
  this.bind();this.last=performance.now();this.frame(this.last);
 }
 initSoftware(canvas){
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('No canvas renderer available');this.ctx=ctx;this.software=true;this.gl=null;
  this.keys=new Set();this.mode='overview';this.island='home';this.yaw=.60;this.zoom=1;this.x=0;this.z=5.6;this.heading=PI;this.eye=[17,17,22];this.target=[0,.4,0];this.cameraReady=false;this.drag=null;this.hit=[];this.running=true;this.inputAt=performance.now();
  this.environment=null;this.garden=null;softwareBuild=true;this.character=DEFAULT_CHARACTER;this.avatar=this.upload(avatarMesh(this.character));softwareBuild=false;this.bind();this.last=performance.now();this.frame(this.last);
 }
 makeMaterialPattern(ctx){
  if(this.materialPattern)return this.materialPattern;
  const tile=document.createElement('canvas');tile.width=128;tile.height=128;const g=tile.getContext('2d'),im=g.createImageData(128,128),r=random(853);
  for(let i=0;i<im.data.length;i+=4){const n=r(),a=7+Math.floor(r()*18);im.data[i]=im.data[i+1]=im.data[i+2]=n>.5?255:30;im.data[i+3]=a;}
  g.putImageData(im,0,0);this.materialPattern=ctx.createPattern(tile,'repeat');return this.materialPattern;
 }
 renderSoftware(t,aspect,moving){
  let c=this.canvas,ctx=this.ctx,w=c.width,h=c.height,island=ISLANDS.find(i=>i.id===this.island),water=rgba(island.water);
  const rgb=(col,k=1)=>'rgb('+col.map(v=>Math.max(0,Math.min(255,Math.round(v*k*255)))).join(',')+')';
  const gradient=ctx.createLinearGradient(0,0,0,h);
 gradient.addColorStop(0,this.mode==='walk'?'#d3eee6':rgb(water,1.18));gradient.addColorStop(.38,rgb(water,1.09));gradient.addColorStop(1,rgb(water,.89));ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 const sun=ctx.createRadialGradient(w*.20,h*.03,1,w*.20,h*.03,w*.70);sun.addColorStop(0,'rgba(255,249,211,.36)');sun.addColorStop(1,'rgba(255,249,211,0)');ctx.fillStyle=sun;ctx.fillRect(0,0,w,h);
 if(this.mode==='walk'){for(let i=0;i<4;i++){let x=(i*.33+.02)*w,y=h*(.085+(i%2)*.05),s=w*.052;ctx.fillStyle='rgba(255,255,246,.55)';ctx.beginPath();ctx.ellipse(x,y,s,.22*s,0,0,TAU);ctx.ellipse(x+s*.4,y-s*.12,s*.50,s*.42,0,0,TAU);ctx.ellipse(x-s*.2,y-s*.18,s*.46,s*.38,0,0,TAU);ctx.fill();}}
  // subtle stylized ocean ripples, outside the island.
  ctx.lineWidth=Math.max(1,w/1000);ctx.strokeStyle='rgba(255,255,245,.29)';for(let i=0;i<65;i++){let x=(i*167.17+t*.003)%(w+120)-60,y=(i*87.37)%(h+60)-30,len=13+(i*13%49);if(this.mode==='walk'&&y<h*.20)continue;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+len*.5,y-3,x+len,y);ctx.stroke();}
  const prer=(p)=>{let q=transform(this.vp,p);if(q[3]<=.035)return null;return [(q[0]/q[3]+1)*w/2,(1-q[1]/q[3])*h/2,q[2]/q[3],q[3]]};
  if(this.mode==='overview'){
 const trace=(r,y)=>{ctx.beginPath();for(let i=0;i<=96;i++){let a=TAU*i/96,q=prer([Math.cos(a)*r*outline(a),y,Math.sin(a)*r*outline(a)]);if(!q)continue;i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);}ctx.closePath();};
 trace(8.72,-.64);ctx.fillStyle='rgba(195,234,203,.35)';ctx.fill();trace(8.48,-.64);ctx.strokeStyle='rgba(255,249,226,.72)';ctx.lineWidth=Math.max(2,w/420);ctx.stroke();trace(8.98,-.64);ctx.strokeStyle='rgba(228,249,236,.36)';ctx.lineWidth=Math.max(1,w/800);ctx.stroke();
 }
 const items=[];
  const queue=(obj,mod=null)=>{if(!obj)return;let transformP=p=>mod?add(rot(p,[0,mod[3],0]),mod.slice(0,3)):p;let transformA=p=>mod?rot(p,[0,mod[3],0]):p;
   for(let item of obj.items){let out={...item};if(item.type==='tri'||item.type==='shadow'||item.type==='leaf'){
    const ps=item.points.map(transformP),pp=ps.map(prer);if(pp.some(p=>!p))continue;
    if(pp.every(p=>p[0]<-10)||pp.every(p=>p[0]>w+10)||pp.every(p=>p[1]<-10)||pp.every(p=>p[1]>h+10))continue;
    const normal=transformA(item.normal),mid=mul(ps.reduce((a,b)=>add(a,b),[0,0,0]),1/ps.length);if(item.layer===2&&dot(normal,sub(this.eye,mid))<-.02)continue;
    out.pp=pp;out.depth=pp.reduce((a,p)=>a+p[2],0)/pp.length;out.light=item.type==='leaf'?.86+.19*Math.max(0,dot(normal,sunDir)):.73+.36*Math.max(0,dot(normal,sunDir));
   }else{let center=transformP(item.center),p=prer(center);if(!p)continue;let axis=item.axes.map(a=>prer(add(center,transformA(a))));if(axis.some(a=>!a))continue;let ax=axis.map(a=>[a[0]-p[0],a[1]-p[1]]),aa=ax.reduce((s,a)=>s+a[0]*a[0],0),bb=ax.reduce((s,a)=>s+a[1]*a[1],0),ab=ax.reduce((s,a)=>s+a[0]*a[1],0),delta=Math.sqrt((aa-bb)**2+4*ab*ab);let rx=Math.sqrt(Math.max(.01,(aa+bb+delta)/2)),ry=Math.sqrt(Math.max(.01,(aa+bb-delta)/2));
    if(p[0]+rx<-20||p[0]-rx>w+20||p[1]+rx<-20||p[1]-rx>h+20)continue;
    out.cx=p[0];out.cy=p[1];out.rx=Math.min(rx,w*2);out.ry=Math.min(ry,h*2);out.angle=.5*Math.atan2(2*ab,aa-bb);out.depth=p[2];}
    items.push(out);
   }};
  queue(this.environment);if(this.island==='home')queue(this.garden);if(this.mode==='walk'||this.island==='home')queue(this.avatar,[this.x,ground+(moving?Math.abs(Math.sin(t/76))*.06:0),this.z,this.heading]);
  items.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
  const grain=this.makeMaterialPattern(ctx);
  for(let it of items){
   if(it.type==='shadow'){ctx.save();ctx.globalAlpha=.26;ctx.fillStyle='#31573c';ctx.beginPath();ctx.moveTo(it.pp[0][0],it.pp[0][1]);for(let j=1;j<it.pp.length;j++)ctx.lineTo(it.pp[j][0],it.pp[j][1]);ctx.closePath();ctx.fill();ctx.restore();}
   else if(it.type==='leaf'){
    const pp=it.pp,minX=Math.min(...pp.map(p=>p[0])),maxX=Math.max(...pp.map(p=>p[0])),minY=Math.min(...pp.map(p=>p[1])),maxY=Math.max(...pp.map(p=>p[1]));
    ctx.beginPath();ctx.moveTo((pp.at(-1)[0]+pp[0][0])/2,(pp.at(-1)[1]+pp[0][1])/2);
    for(let j=0;j<pp.length;j++){let a=pp[j],b=pp[(j+1)%pp.length];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}ctx.closePath();
    if(maxX-minX>7&&maxY-minY>7){let gr=ctx.createLinearGradient(minX,minY,maxX,maxY);gr.addColorStop(0,rgb(it.col,it.light*1.10));gr.addColorStop(.48,rgb(it.col,it.light));gr.addColorStop(1,rgb(it.col,it.light*.86));ctx.fillStyle=gr;}else ctx.fillStyle=rgb(it.col,it.light);ctx.fill();
    // A very small soft highlight hints at leaf curvature, without visible graphic outlines.
   }
   else if(it.type==='tri'){ctx.fillStyle=rgb(it.col,it.light);ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(it.pp[0][0],it.pp[0][1]);for(let j=1;j<it.pp.length;j++)ctx.lineTo(it.pp[j][0],it.pp[j][1]);ctx.closePath();ctx.fill();ctx.stroke();if(it.kind>=4&&it.kind!==13&&grain){ctx.save();ctx.globalAlpha=it.kind===5||it.kind===7||it.kind===11?.42:it.kind===12?.13:.29;ctx.fillStyle=grain;ctx.fill();ctx.restore();}}
   else if(it.type==='disc'){if(it.kind===2){ctx.save();ctx.translate(it.cx,it.cy);ctx.rotate(it.angle);ctx.scale(it.rx,it.ry);let grad=ctx.createRadialGradient(0,0,.10,0,0,1);grad.addColorStop(0,'rgba(49,83,40,.38)');grad.addColorStop(.56,'rgba(49,83,40,.20)');grad.addColorStop(1,'rgba(49,83,40,0)');ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(0,0,1,1,0,0,TAU);ctx.fill();ctx.restore();}
    else{ctx.fillStyle=rgb(it.col);ctx.beginPath();ctx.ellipse(it.cx,it.cy,it.rx,it.ry,it.angle,0,TAU);ctx.fill();if(it.kind>=4&&it.kind!==13&&grain){ctx.save();ctx.globalAlpha=it.kind===7?.46:.27;ctx.fillStyle=grain;ctx.fill();ctx.restore();}}}
   else{ctx.save();ctx.translate(it.cx,it.cy);ctx.rotate(it.angle);ctx.scale(it.rx,it.ry);let g=ctx.createRadialGradient(-.38,-.4,.03,.08,.1,1.25);g.addColorStop(0,rgb(it.col,1.17));g.addColorStop(.33,rgb(it.col,1.09));g.addColorStop(.65,rgb(it.col,.88));g.addColorStop(1,rgb(it.col,.65));ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,1,1,0,0,TAU);ctx.fill();ctx.restore();if(it.kind>=4&&it.rx>5&&grain){ctx.save();ctx.globalAlpha=it.kind===12?.14:it.kind===6?.37:.32;ctx.fillStyle=grain;ctx.beginPath();ctx.ellipse(it.cx,it.cy,it.rx,it.ry,it.angle,0,TAU);ctx.fill();ctx.restore();}}
  }
  const glaze=ctx.createRadialGradient(w*.16,h*.02,0,w*.16,h*.02,w*.96);
  glaze.addColorStop(0,'rgba(255,242,191,.11)');glaze.addColorStop(.68,'rgba(255,242,191,.035)');glaze.addColorStop(1,'rgba(255,242,191,0)');
  ctx.fillStyle=glaze;ctx.fillRect(0,0,w,h);
 }
 upload(mesh){if(this.software)return {items:mesh.items};const gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.data),gl.STATIC_DRAW);return {buffer:b,count:mesh.data.length/10}}
 free(obj){if(obj&&!this.software)this.gl.deleteBuffer(obj.buffer)}
 setIsland(id,state){this.island=id;this.free(this.environment);softwareBuild=!!this.software;this.environment=this.upload(buildIsland(id));softwareBuild=false;this.x=0;this.z=5.6;this.heading=PI;this.setGarden(state);this.cameraReady=false;}
 setGarden(state){this.free(this.garden);softwareBuild=!!this.software;this.garden=this.upload(buildGarden(state,Date.now()));softwareBuild=false;}
 setCharacter(id){
  if(!characterById(id)||id===this.character)return false;
  let next;softwareBuild=!!this.software;
  try{next=this.upload(avatarMesh(id));}finally{softwareBuild=false;}
  this.free(this.avatar);this.avatar=next;this.character=id;return true;
 }
 setMode(mode){this.mode=mode;this.clearMovement();this.cameraReady=false;if(mode==='walk'){this.x=0;this.z=5.6;this.heading=PI;this.yaw=0;}else this.yaw=.60;}
 clearMovement(){this.keys.clear();this.inputAt=performance.now();}
 applyMovement(seconds){if(this.mode!=='walk')return false;let [dx,dz]=moveVector(this.keys,this.yaw,seconds);if(!(dx||dz))return false;[this.x,this.z]=clampPosition(this.x+dx,this.z+dz);this.heading=Math.atan2(dx,dz);return true;}
 advanceMovement(now){let seconds=Math.min(.5,Math.max(0,(now-this.inputAt)/1000));this.inputAt=Math.max(this.inputAt,now);return this.applyMovement(seconds);}
 startMove(key){if(this.keys.has(key))return;this.advanceMovement(performance.now());this.keys.add(key);this.applyMovement(.085);}
 stopMove(key){if(this.keys.has(key)){this.advanceMovement(performance.now());this.keys.delete(key);}}
 rotate(delta){this.yaw+=delta;}
 changeZoom(delta){this.zoom=Math.max(.75,Math.min(1.5,this.zoom+delta));}
 bind(){const c=this.canvas;
  c.addEventListener('pointerdown',e=>{if(e.button!==0)return;this.drag={x:e.clientX,y:e.clientY,moved:false};c.setPointerCapture(e.pointerId);});
  c.addEventListener('pointermove',e=>{if(!this.drag)return;let dx=e.clientX-this.drag.x;if(Math.abs(dx)>2||Math.abs(e.clientY-this.drag.y)>2)this.drag.moved=true;if(this.drag.moved)this.rotate(-dx*.007);this.drag.x=e.clientX;this.drag.y=e.clientY});
  c.addEventListener('pointerup',e=>{if(this.drag&&!this.drag.moved)this.onPick?.(e.clientX,e.clientY);this.drag=null;});
  c.addEventListener('pointercancel',()=>this.drag=null);
  c.addEventListener('wheel',e=>{if(this.mode==='overview'){e.preventDefault();this.changeZoom(-Math.sign(e.deltaY)*.08)}},{passive:false});
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();this.running=false;});
 }
 draw(obj,mod=identity){if(!obj||!obj.count)return;let gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,obj.buffer);for(let i=0;i<4;i++){gl.enableVertexAttribArray(this.attrs[i]);gl.vertexAttribPointer(this.attrs[i],i===3?1:3,gl.FLOAT,false,40,i*12)}gl.uniformMatrix4fv(this.unifs.uModel,false,mod);gl.drawArrays(gl.TRIANGLES,0,obj.count);}
 resize(){const c=this.canvas,dpr=Math.min(window.devicePixelRatio||1,this.software?1.25:1.75),w=Math.max(1,Math.round(c.clientWidth*dpr)),h=Math.max(1,Math.round(c.clientHeight*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}if(this.gl)this.gl.viewport(0,0,w,h);}
 frame(t){if(!this.running)return;const dt=Math.min(.05,Math.max(0,(t-this.last)/1000));this.last=t;this.resize();let gl=this.gl,aspect=this.canvas.width/this.canvas.height;
  let moving=this.advanceMovement(t);
  let desiredEye,desiredTarget,projection;
  if(this.mode==='overview'){let h=9.0/this.zoom;if(aspect<1.2)h*=1.25/aspect;desiredEye=[Math.sin(this.yaw)*26,21.5,Math.cos(this.yaw)*26];desiredTarget=[0,.1,0];projection=ortho(h*aspect,h,.1,280);}
  else {const s=Math.sin(this.yaw),c=Math.cos(this.yaw);desiredEye=[this.x+s*4.8,4.3,this.z+c*4.8];desiredTarget=[this.x-s*1.8,1.15,this.z-c*1.8];projection=persp(55*PI/180,aspect,.07,280);}
  if(!this.cameraReady){this.eye=desiredEye;this.target=desiredTarget;this.cameraReady=true}else{let a=1-Math.exp(-dt*9);this.eye=this.eye.map((v,i)=>mix(v,desiredEye[i],a));this.target=this.target.map((v,i)=>mix(v,desiredTarget[i],a));}
  this.vp=matMul(projection,lookAt(this.eye,this.target));if(this.software){this.renderSoftware(t,aspect,moving);this.onUpdate?.(this,t);requestAnimationFrame(tt=>this.frame(tt));return;}let island=ISLANDS.find(i=>i.id===this.island),fog=rgba(island.water).map((v,i)=>mix(v,[.94,.97,.93][i],.53));gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(this.unifs.uVP,false,this.vp);gl.uniform3fv(this.unifs.uEye,this.eye);gl.uniform3fv(this.unifs.uFog,fog);gl.uniform1f(this.unifs.uTime,t/1000);
  this.draw(this.environment);if(this.island==='home')this.draw(this.garden);
  if(this.mode==='walk'||this.island==='home'){this.draw(this.avatar,model(this.x,ground+(moving?Math.abs(Math.sin(t/76))*.06:0),this.z,this.heading));}
  this.onUpdate?.(this,t);requestAnimationFrame(tt=>this.frame(tt));
 }
 project(x,y,z){if(!this.vp)return null;let p=transform(this.vp,[x,y,z]);if(p[3]<=0)return null;let xx=p[0]/p[3],yy=p[1]/p[3],zz=p[2]/p[3];if(Math.abs(xx)>1.05||Math.abs(yy)>1.05||Math.abs(zz)>1)return null;const r=this.canvas.getBoundingClientRect();return {x:r.left+(xx+1)*r.width/2,y:r.top+(1-yy)*r.height/2,z:zz};}
}
