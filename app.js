{
const $=i=>document.getElementById(i), T=window.THREE;
const fail=m=>{$('msg').textContent=m};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// ---------- terrain: 736 x 760 heights in decimetres, 24 projected metres apart ----------
const W=736,H=760,S=0.6416,CELL=24*S,SX=W*CELL,SZ=H*CELL,BASE=600;
const raw=atob(window.DEM||''),hs=new Float32Array(W*H);
for(let i=0;i<hs.length;i++)hs[i]=(raw.charCodeAt(2*i)|raw.charCodeAt(2*i+1)<<8)/10-BASE;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// world: +x east, +z south, y = metres above BASE (before relief scaling)
const hAt=(x,z)=>{const u=clamp((x+SX/2)/CELL-.5,0,W-1.001),v=clamp((z+SZ/2)/CELL-.5,0,H-1.001),i=u|0,j=v|0,a=u-i,b=v-j,k=j*W+i;
 return (hs[k]*(1-a)+hs[k+1]*a)*(1-b)+(hs[k+W]*(1-a)+hs[k+W+1]*a)*b};
// map data is measured from the sheet's north-west corner
const toW=([e,s])=>[e*S-SX/2,s*S-SZ/2];
const D={green:['Easiest','#1c8a43'],blue:['More difficult','#1b63c6'],black:['Most difficult','#15120f'],double:['Expert','#15120f'],pro:['Pro line','#e0231a'],park:['Terrain park','#d9660a'],tube:['Tubing','#d9660a'],none:['Not rated','#7a5a94'],lift:['Lift','#c8321f']};
const icon=(d,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 20 20" aria-hidden="true">${{green:'<circle cx="10" cy="10" r="8.5" fill="#1c8a43"/>',blue:'<rect x="2" y="2" width="16" height="16" fill="#1b63c6"/>',black:'<path d="M10 0 18 10 10 20 2 10Z" fill="#15120f"/>',double:'<path d="M5.2 2 10 10 5.2 18 .4 10ZM14.8 2 19.6 10 14.8 18 10 10Z" fill="#15120f"/>',park:'<rect x="1" y="5" width="18" height="10" rx="5" fill="#d9660a"/>',tube:'<circle cx="10" cy="10" r="6.5" fill="none" stroke="#d9660a" stroke-width="4"/>',pro:'<path d="M10 1.5 19.5 18H.5Z" fill="#e0231a"/>',none:'<path d="M2 15 8 6l4 6 6-8" fill="none" stroke="#7a5a94" stroke-width="3" stroke-dasharray="4 2"/>',lift:'<path d="M1 7 19 2M10 5v5" stroke="#c8321f" stroke-width="2" fill="none"/><rect x="4" y="9" width="12" height="9" rx="2" fill="#c8321f"/>'}[d]}</svg>`;

// ---------- shape the runs ----------
const STEP=14;
const resample=p=>{const o=[];for(let i=0;i<p.length-1;i++){const [a,b]=p[i],[c,d]=p[i+1],n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/STEP));for(let k=0;k<n;k++)o.push([a+(c-a)*k/n,b+(d-b)*k/n])}o.push(p[p.length-1]);return o};
const len3=p=>{let s=0;for(let i=1;i<p.length;i++)s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1],hAt(...p[i])-hAt(...p[i-1]));return s};
// Join mapped pieces that share end points, so a run cut into parts gets one profile.
const join=ws=>{ws=ws.map(w=>w.slice());for(let go=true;go;){go=false;
 outer:for(let i=0;i<ws.length;i++)for(let j=0;j<ws.length;j++){if(i===j)continue;const a=ws[i],e=a[a.length-1];let b=ws[j];
  const near=p=>Math.hypot(p[0]-e[0],p[1]-e[1])<3;
  if(near(b[b.length-1])&&!near(b[0]))b=b.slice().reverse();else if(!near(b[0]))continue;
  ws[i]=a.concat(b.slice(1));ws.splice(j,1);go=true;break outer}}return ws};
const items=[];
for(const r of window.RUNS){const parts=(r.zone?r.w.map(w=>w.map(toW)):join(r.w.map(w=>w.map(toW)))).map(p=>{p=resample(p);return r.zone?p: hAt(...p[0])<hAt(...p[p.length-1])?p.reverse():p});
 const main=parts.slice().sort((a,b)=>len3(b)-len3(a))[0];
 items.push({name:r.name,d:r.d,area:r.official?r.area:(r.d==='park'||r.d==='tube')?'Parks and tubing':'Not on the resort list',official:r.official,zone:r.zone,closed:r.closed,parts,main,color:D[r.d][1]})}
for(const r of window.BIKE){const parts=join(r.w.map(w=>w.map(toW))).map(p=>{p=resample(p);return hAt(...p[0])<hAt(...p[p.length-1])?p.reverse():p}),main=parts.slice().sort((a,b)=>len3(b)-len3(a))[0];
 items.push({name:r.name,d:r.d,bike:true,raw:!r.park,rated:!!r.zone,style:r.style,area:r.zone?"Bike park: "+r.zone:r.park?"Bike park: not on the rating chart":"Outside the bike park",parts,main,color:D[r.d][1]})}
for(const l of window.LIFTS){const main=l.p.map(toW);if(hAt(...main[0])>hAt(...main[main.length-1]))main.reverse();
 items.push({name:l.name,d:'lift',area:'Lifts',l,forBike:l.bike,parts:[main],main,color:D.lift[1]})}
for(const it of items){const ys=(it.bike||it.zone?it.parts.flat():it.main).map(p=>hAt(...p));it.flen=len3(it.main);it.len=it.bike?it.parts.reduce((n,p)=>n+len3(p),0):it.flen;it.drop=Math.max(...ys)-Math.min(...ys);it.top=Math.max(...ys)+BASE;it.bot=Math.min(...ys)+BASE}

const start=()=>{
let gl;try{gl=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch(e){return fail('This map needs WebGL, which this browser has turned off.')}
const view=$('view'),scene=new T.Scene(),cam=new T.PerspectiveCamera(42,1,5,60000),root=new T.Group();
gl.setPixelRatio(Math.min(devicePixelRatio||1,2));view.appendChild(gl.domElement);
scene.background=new T.Color('#cfe3ea');scene.fog=new T.Fog('#cfe3ea',16000,38000);scene.add(root);
scene.add(new T.HemisphereLight('#ffffff','#c9d2cf',.74));
const sun=new T.DirectionalLight('#fff6e4',.62);sun.position.set(-5600,5200,-1500);scene.add(sun);
let ex=1.2;root.scale.y=ex;

// ground
const pos=new Float32Array(W*H*3),uv=new Float32Array(W*H*2),idx=new Uint32Array((W-1)*(H-1)*6);let q=0;
for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*W+i;pos[3*k]=(i+.5)*CELL-SX/2;pos[3*k+1]=hs[k];pos[3*k+2]=(j+.5)*CELL-SZ/2;uv[2*k]=(i+.5)/W;uv[2*k+1]=1-(j+.5)/H;
 if(i<W-1&&j<H-1){idx.set([k,k+W,k+1,k+1,k+W,k+W+1],q);q+=6}}
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(new T.BufferAttribute(idx,1));geo.computeVertexNormals();
const maxT=Math.floor(Math.min(4096,gl.capabilities.maxTextureSize)*Math.min(1,W/H));
const tex=c=>{const t=new T.CanvasTexture(c);t.anisotropy=Math.min(8,gl.capabilities.getMaxAnisotropy());return t};
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const tc=cv(maxT,Math.round(maxT*H/W));tc.getContext('2d').drawImage(img,0,0,tc.width,tc.height);
// deepen the brown contour ink and blue streams so they hold up at a distance; the drawing itself is unchanged
{const x=tc.getContext("2d"),d=x.getImageData(0,0,tc.width,tc.height),p=d.data;for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2];if(r-b>12&&!(g-b<6&&r>225)){p[i]=r*.62;p[i+1]=g*.52;p[i+2]=b*.46}else if(b-r>60){p[i]=r*.5;p[i+1]=g*.75;p[i+2]=b*.95}}x.putImageData(d,0,0)}
const topoT=tex(tc);
// winter: forest cover read from the topo sheet's green tint, with run corridors cleared
const FW=2*W,FH=2*H,fc=cv(FW,FH),fx=fc.getContext('2d',{willReadFrequently:true});fx.drawImage(img,0,0,FW,FH);
const px=fx.getImageData(0,0,FW,FH),P=px.data;
for(let i=0;i<P.length;i+=4){const open=P[i]>240&&P[i+1]>240&&P[i+2]>240;P[i]=open?250:0;P[i+1]=P[i+2]=P[i];P[i+3]=255}
fx.putImageData(px,0,0);fx.strokeStyle=fx.fillStyle='#fff';fx.lineCap=fx.lineJoin='round';
const sc=FW/SX;const path=(c,p,k)=>{c.beginPath();p.forEach((a,i)=>c[i?'lineTo':'moveTo']((a[0]+SX/2)*k,(a[1]+SZ/2)*k));};
for(const it of items)if(!it.bike){fx.lineWidth=(it.d==='lift'?14:it.official?34:14)*sc;for(const p of it.parts){path(fx,p,sc);fx.stroke()}}
const B=window.BUILDINGS.map(b=>b.map(toW));for(const b of B){path(fx,b,sc);fx.lineWidth=20*sc;fx.closePath();fx.fill();fx.stroke()}
const FM=fx.getImageData(0,0,FW,FH).data,forest=(x,z)=>FM[4*((clamp((z+SZ/2)*sc|0,0,FH-1))*FW+clamp((x+SX/2)*sc|0,0,FW-1))]<128;
const wc=cv(FW,FH),wx=wc.getContext('2d'),wi=wx.createImageData(FW,FH);
for(let i=0;i<wi.data.length;i+=4){const f=1-FM[i]/255,n=(Math.sin(i*12.9898)*43758.5453%1)*10;wi.data[i]=250-f*(112+n);wi.data[i+1]=252-f*(88+n);wi.data[i+2]=255-f*(92+n);wi.data[i+3]=255}
wx.putImageData(wi,0,0);const winT=tex(wc);
const gm=new T.MeshLambertMaterial({map:topoT});root.add(new T.Mesh(geo,gm));
// cut sides of the block
{const v=[],ix=[];const ring=[];for(let i=0;i<W;i++)ring.push(i);for(let j=1;j<H;j++)ring.push(j*W+W-1);for(let i=W-2;i>=0;i--)ring.push((H-1)*W+i);for(let j=H-2;j>=0;j--)ring.push(j*W);
 ring.forEach((k,n)=>{v.push(pos[3*k],pos[3*k+1],pos[3*k+2],pos[3*k],-200,pos[3*k+2]);if(n){const a=2*n-2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);root.add(new T.Mesh(g,new T.MeshBasicMaterial({color:'#8d7158',side:T.DoubleSide})))}

// buildings
{const v=[];for(const b of B){const y0=Math.min(...b.map(p=>hAt(...p))),y1=Math.max(...b.map(p=>hAt(...p)))+7;
 b.forEach((p,i)=>{const n=b[(i+1)%b.length];v.push(p[0],y0,p[1],n[0],y0,n[1],n[0],y1,n[1],p[0],y0,p[1],n[0],y1,n[1],p[0],y1,p[1])});
 for(const t of T.ShapeUtils.triangulateShape(b.map(p=>new T.Vector2(...p)),[]))for(const i of t)v.push(b[i][0],y1,b[i][1])}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();root.add(new T.Mesh(g,new T.MeshLambertMaterial({color:'#c98f5e',side:T.DoubleSide})))}

// trees, winter view only
let trees;const plant=()=>{const n=innerWidth<820?20000:90000,g=new T.ConeGeometry(4.6,17,5,1,true);g.translate(0,8,0);
 trees=new T.InstancedMesh(g,new T.MeshLambertMaterial({color:'#fff'}),n);const m=new T.Matrix4(),c=new T.Color();let s=7,k=0;const rnd=()=>(s=s*16807%2147483647)/2147483647;
 for(let a=0;a<n*4&&k<n;a++){const x=(rnd()-.5)*SX,z=(rnd()-.5)*SZ;if(!forest(x,z))continue;const h=.7+rnd()*.7;m.makeScale(h,h/ex*1.15,h);m.setPosition(x,hAt(x,z)-1,z);trees.setMatrixAt(k,m);trees.setColorAt(k++,c.setHSL(.42,.2+rnd()*.12,.2+rnd()*.13))}
 trees.count=k;trees.frustumCulled=false;root.add(trees)};

// ---------- lines with a fixed on-screen width ----------
const res=new T.Vector2(1,1),lineMat=(color,width,bias,dash)=>new T.ShaderMaterial({side:T.DoubleSide,transparent:true,uniforms:{c:{value:new T.Color(color)},w:{value:width},res:{value:res},bias:{value:bias},dash:{value:dash||0},a:{value:1}},
 vertexShader:`attribute vec3 dir;attribute float side;attribute float along;uniform float w,bias;uniform vec2 res;varying float l;
 void main(){l=along;vec4 v=modelViewMatrix*vec4(position,1.);vec4 v2=modelViewMatrix*vec4(position+dir*4.,1.);vec4 a=projectionMatrix*v,b=projectionMatrix*v2;
 vec2 d=(b.xy/b.w-a.xy/a.w)*res;float n=length(d);d=n>1e-5?d/n:vec2(1.,0.);float ww=w*clamp(2600./max(1.,-v.z),.62,2.4);
 vec4 near=projectionMatrix*vec4(v.xyz*(1.-bias),1.);a.z=near.z/near.w*a.w;a.xy+=vec2(-d.y,d.x)*side*ww/res*a.w;gl_Position=a;}`,
 fragmentShader:`uniform vec3 c;uniform float dash,a;varying float l;void main(){if(dash>0.&&mod(l,dash)>dash*.55)discard;gl_FragColor=vec4(c,a);}`});
const ribbon=(parts,lift)=>{const v=[],d=[],s=[],al=[],ix=[];for(const p of parts){let L=0;const P3=p.map(a=>[a[0],a[2]??hAt(...a)+lift,a[1]]);
 P3.forEach((a,i)=>{const b=P3[Math.min(i+1,P3.length-1)],o=P3[Math.max(i-1,0)],t=[b[0]-o[0],b[1]-o[1],b[2]-o[2]],n=Math.hypot(...t)||1;if(i)L+=Math.hypot(a[0]-o[0],a[1]-o[1],a[2]-o[2]);
 for(const e of[-1,1]){v.push(...a);d.push(t[0]/n,t[1]/n,t[2]/n);s.push(e);al.push(L)}if(i){const k=v.length/3-4;ix.push(k,k+1,k+2,k+2,k+1,k+3)}})}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('dir',new T.Float32BufferAttribute(d,3));g.setAttribute('side',new T.Float32BufferAttribute(s,1));g.setAttribute('along',new T.Float32BufferAttribute(al,1));g.setIndex(ix);return g};
const mats={case:lineMat('#ffffff',5.2,.0045),lift:lineMat(D.lift[1],3.2,.006),core:lineMat('#ffffff',1.2,.0075,26),hi:lineMat('#ffd21f',10,.0035)};
for(const d of['green','blue','black','double','pro','park','tube'])mats[d]=lineMat(D[d][1],3.4,.006);
mats.none=lineMat(D.none[1],2.6,.006,34);for(const d of['green','blue','black','double','pro','none'])mats['x'+d]=lineMat(D[d][1],2.6,.006,34);
for(const d of['green','blue','black','double','pro','none'])mats['n'+d]=lineMat(D[d][1],3.6,.006);mats.track=lineMat('#ffffff',1.4,.0075);
const dyn=[],posts=[];let towers;
for(const it of items){it.g=new T.Group();root.add(it.g);const add=(g,m,o)=>{const e=new T.Mesh(g,m);e.renderOrder=o;e.frustumCulled=false;it.g.add(e);return e};
 if(it.d==='lift'){const carpet=it.l.type==='magic_carpet',up=carpet?1.5:it.l.type==='t-bar'?7:11;const line=[];
  // straight between towers, pulled up wherever the ground would touch the cable
  for(let i=0;i<it.main.length;i++){const a=it.main[i];line.push([a[0],a[1],hAt(...a)+up]);if(!carpet)posts.push([a[0],hAt(...a),a[1],up])}
  const fine=[];for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/25));for(let k=0;k<n;k++){const t=k/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;fine.push([x,z,Math.max(a[2]+(b[2]-a[2])*t,hAt(x,z)+Math.min(up,5))])}}fine.push(line[line.length-1]);
  it.line=fine;const g=ribbon([fine],0);add(g,mats.case,2);add(g,mats.lift,3);it.geo=g;if(!carpet)dyn.push(it)}
 else{const g=ribbon(it.parts,3);it.geo=g;add(g,mats.case,2);add(g,mats[it.bike?(it.raw?'x':'n')+it.d:it.zone?'x'+(it.d==='park'?'none':it.d):(it.official||it.d==='park'||it.d==='tube'||it.d==='none')?it.d:'x'+it.d],3);if(it.d==='double'&&!it.zone&&!it.raw)add(g,mats.core,4);else if(it.bike&&!it.raw)add(g,mats.track,4)}}
const hi=new T.Mesh(new T.BufferGeometry(),mats.hi);hi.renderOrder=1;hi.frustumCulled=false;hi.visible=false;root.add(hi);
{const g=new T.CylinderGeometry(.9,1.3,1,6);g.translate(0,.5,0);const m=new T.InstancedMesh(g,new T.MeshLambertMaterial({color:'#5b5149'}),posts.length),M=new T.Matrix4();posts.forEach((p,i)=>{M.makeScale(1,p[3],1);M.setPosition(p[0],p[1],p[2]);m.setMatrixAt(i,M)});m.frustumCulled=false;root.add(m);towers=m}
// chairs and cabins travel at six times real speed
let nCh=0;for(const it of dyn){const f=it.line;it.cum=[0];for(let i=1;i<f.length;i++)it.cum.push(it.cum[i-1]+Math.hypot(f[i][0]-f[i-1][0],f[i][1]-f[i-1][1]));it.L=it.cum[it.cum.length-1];it.n=Math.round(it.L/75)*2;it.at=nCh;nCh+=it.n}
const chairs=new T.InstancedMesh(new T.BoxGeometry(3.4,3,3.4),new T.MeshLambertMaterial({color:'#fff'}),nCh);chairs.frustumCulled=false;root.add(chairs);
{const c=new T.Color();for(const it of dyn)for(let k=0;k<it.n;k++)chairs.setColorAt(it.at+k,c.set(it.l.type==='gondola'?'#c8321f':'#33291f'))}
const phone=matchMedia("(max-width:820px),(max-height:500px) and (pointer:coarse)");
const Mx=new T.Matrix4(),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ride=t=>{for(const it of dyn){const f=it.line,a0=f[0],b0=f[f.length-1],ox=-(b0[1]-a0[1])/it.L*3.5,oz=(b0[0]-a0[0])/it.L*3.5,sp=it.L/((+it.l.min||6)*60)*6;
 for(let k=0;k<it.n;k++){let s=(k/it.n*2*it.L+t*sp)%(2*it.L),sg=1;if(s>it.L){s=2*it.L-s;sg=-1}let lo=0,hi2=f.length-1;while(hi2-lo>1){const m=lo+hi2>>1;it.cum[m]<=s?lo=m:hi2=m}
 const a=f[lo],b=f[lo+1],u=(s-it.cum[lo])/((it.cum[lo+1]-it.cum[lo])||1);const X=a[0]+(b[0]-a[0])*u+ox*sg,Y=a[2]+(b[2]-a[2])*u-2.6,Z=a[1]+(b[1]-a[1])*u+oz*sg;
 if(it.g.visible&&!(fly&&Math.hypot(X-cam.position.x,Y*ex-cam.position.y,Z-cam.position.z)<90))Mx.makeTranslation(X,Y,Z);else Mx.makeScale(0,0,0);chairs.setMatrixAt(it.at+k,Mx)}}chairs.instanceMatrix.needsUpdate=true};

// ---------- camera ----------
const ctl=new T.OrbitControls(cam,gl.domElement);ctl.enableDamping=!still;ctl.dampingFactor=.09;ctl.maxPolarAngle=1.5;ctl.minDistance=180;ctl.maxDistance=24000;ctl.screenSpacePanning=false;ctl.zoomSpeed=1.1;
let tween=null,fly=null,sel=null,dirty=true;ride(0);
const V=(x,y,z)=>new T.Vector3(x,y,z);
const go=(p,t,ms=1100)=>{fly=null;ctl.enabled=true;if(still)ms=0;tween={p0:cam.position.clone(),t0:ctl.target.clone(),p,t,s:performance.now(),ms}};
// bounds of the lift-served area, from the official runs
let mode='down';const inMode=it=>mode==='both'||(it.bike?mode==='bike':mode==='down'||!!it.forBike);
const span=ok=>{const b=[1e9,-1e9,1e9,-1e9];for(const it of items)if(ok(it))for(const p of it.main){b[0]=Math.min(b[0],p[0]);b[1]=Math.max(b[1],p[0]);b[2]=Math.min(b[2],p[1]);b[3]=Math.max(b[3],p[1])}return b},bDown=span(i=>i.official),bBike=span(i=>i.bike&&!i.raw);
// the resort faces the valley to the north-west, so the opening view looks south-east from above the village
const home=()=>{const tall=innerWidth<innerHeight*.8,b=mode==='bike'?bBike:bDown,x=(b[0]+b[1])/2,z=(b[2]+b[3])/2,az=mode==='bike'?-.35:-.62,k=Math.max(b[1]-b[0],b[3]-b[2])*(tall?mode==='bike'?1.6:2.15:1);return[V(x+Math.sin(az)*k,hAt(x,z)*ex+k*.72,z-Math.cos(az)*k),V(x,hAt(x,z)*ex,z)]};
{const[p,t]=home();cam.position.copy(p);ctl.target.copy(t)}
ctl.addEventListener('start',()=>{tween=null});ctl.addEventListener('change',()=>dirty=true);
const zoom=f=>{const t=ctl.target;go(cam.position.clone().sub(t).multiplyScalar(f).add(t),t.clone(),300)};
$('zi').onclick=()=>zoom(.65);$('zo').onclick=()=>zoom(1.5);$('rose').onclick=()=>go(...home());
view.addEventListener('keydown',e=>{const m={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];if(e.key==='+'||e.key==='=')zoom(.65);else if(e.key==='-')zoom(1.5);else if(m){e.preventDefault();tween=null;const s=new T.Spherical().setFromVector3(cam.position.clone().sub(ctl.target));s.theta+=m[0];s.phi=clamp(s.phi+m[1],.05,1.5);cam.position.setFromSpherical(s).add(ctl.target);dirty=true}});

// ---------- labels ----------
const box=$('labels'),labs=[];
const label=(text,cls,color,x,y,z,pri,it)=>{const e=document.createElement('div');e.textContent=text;e.className=cls;e.style.setProperty('--c',color);box.appendChild(e);const o={e,x,y,z,pri,it,cls,w:0};labs.push(o);if(it)it.lab=o};
const ll=(la,lo)=>toW([lo*20037508.342789/180+13693000,6470400-Math.log(Math.tan((90+la)*Math.PI/360))/Math.PI*20037508.342789]);
for(const[n,la,lo,near]of[['Whistler Peak 2,182 m',50.0592,-122.9572,500],['Blackcomb Peak 2,436 m',50.0814,-122.8708,200],['Whistler Village',50.1140,-122.9546,0],['Creekside',50.0940,-122.9893,0],['Roundhouse Lodge',50.0672,-122.9470,0],['Rendezvous Lodge',50.0997,-122.8990,0]]){let[x,z]=ll(la,lo);
 if(near){let b=-1,X=x,Z=z;for(let i=-near;i<=near;i+=15)for(let j=-near;j<=near;j+=15){const h=hAt(x+i,z+j);if(h>b){b=h;X=x+i;Z=z+j}}x=X;z=Z}label(n,near?'peak':'peak spot','',x,hAt(x,z)+30,z,near?9e9:8e9)}
for(const it of items)if(it.name&&!it.minor){if(it.d==='lift'){const f=it.line[Math.round(it.line.length*.5)];label(it.name,'lift',D.lift[1],f[0],f[2]+8,f[1],it.l.type==='magic_carpet'?200:5e4+it.len,it)}
 else{const p=it.main[Math.round(it.main.length*.45)];label(it.name,it.bike?'bike':'',it.color,p[0],hAt(...p)+8,p[1],it.len+(it.official?300:0),it)}}
let names=true;const measure=()=>{for(const l of labs){l.w=l.e.offsetWidth+6;l.h=l.e.offsetHeight+4}};
const hidden=(x,y,z)=>{const c=cam.position,dx=c.x-x,dy=c.y-y,dz=c.z-z,L=Math.hypot(dx,dy,dz);for(let s=45;s<L;s*=1.13){const u=s/L,Y=y+dy*u;if(Y>1850*ex)return false;if(hAt(x+dx*u,z+dz*u)*ex>Y+2)return true}return false};
const tmp=V(0,0,0);let W0=1,H0=1;
const place=()=>{const used=["side","tools","card","dock","rose","loc","where","share","pal"].map(i=>$(i)).filter(e=>e&&getComputedStyle(e).visibility!=="hidden").map(e=>e.getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left,r.top,r.width,r.height]),far=cam.position.distanceTo(ctl.target),cap=phone.matches?20:44;let n=0;
 const ord=labs.slice().sort((a,b)=>((b.it&&b.it===sel)-(a.it&&a.it===sel))||b.pri-a.pri);
 for(const l of ord){let ok=(names||l.it===sel||l.cls==='peak')&&(!l.it||l.it.g.visible)&&n<cap;const me=l.it&&l.it===sel;if(ok){tmp.set(l.x,l.y*ex,l.z);const d=tmp.distanceTo(cam.position);tmp.project(cam);ok=tmp.z<1&&Math.abs(tmp.x)<1&&Math.abs(tmp.y)<1&&(me||l.cls.startsWith('peak')||d<900+l.pri*(l.cls&&l.cls!=='bike'?1:5.5))}
  if(ok){const x=(tmp.x+1)/2*W0-l.w/2,y=(1-tmp.y)/2*H0-l.h-4;ok=(me||!hidden(l.x,l.y*ex,l.z))&&!used.some(u=>x<u[0]+u[2]&&x+l.w>u[0]&&y<u[1]+u[3]&&y+l.h>u[1]);
   if(ok){used.push([x,y,l.w,l.h]);l.e.style.transform=`translate(${x|0}px,${y|0}px)`;n++}}
  l.e.style.visibility=ok?'visible':'hidden'}};

// ---------- pointing at runs ----------
const ray=new T.Raycaster(),nd=new T.Vector2();
const segs=[];for(const it of items)for(const p of it.parts)for(const a of(it.line||p))segs.push([a[0],it.line?a[2]:hAt(...a)+3,a[1],it]);
const pick=(cx,cy,slop)=>{nd.set(cx/W0*2-1,1-cy/H0*2);ray.setFromCamera(nd,cam);const o=ray.ray.origin,d=ray.ray.direction;let hit=45000;
 for(let t=20;t<40000;t+=Math.max(8,t*.004)){const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;if(Math.abs(x)<SX/2&&Math.abs(z)<SZ/2&&y<hAt(x,z)*ex){hit=t;break}}
 let best=slop*slop,r=null;for(const s of segs){if(!s[3].g.visible)continue;tmp.set(s[0],s[1]*ex,s[2]);const D3=tmp.distanceTo(cam.position);if(D3>hit*1.03+40)continue;tmp.project(cam);if(tmp.z>1)continue;const a=(tmp.x+1)/2*W0-cx,b=(1-tmp.y)/2*H0-cy,q=a*a+b*b;if(q<best){best=q;r=s[3]}}return r};
const tip=$('tip');let down=null,mv=0;
const title=it=>it.name||'Unnamed connector';
view.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons||fly)return;const n=performance.now();if(n-mv<40)return;mv=n;const it=pick(e.clientX,e.clientY,14);view.style.cursor=it?'pointer':'';tip.style.display=it?'block':'none';if(it){tip.textContent=title(it)+(it.d==='lift'?'':' · '+D[it.d][0]+(it.bike?', bike':''));tip.style.left=Math.min(e.clientX+14,W0-tip.offsetWidth-8)+'px';tip.style.top=e.clientY+16+'px'}});
view.addEventListener('pointerleave',()=>tip.style.display='none');
view.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];tip.style.display="none";options(false);if(fly)stop()});
view.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const it=pick(e.clientX,e.clientY,e.pointerType==='mouse'?14:24);if(it)choose(it,it===sel?false:'keep');else choose(null)});

// ---------- choosing a run ----------
const km=m=>m<1000?Math.round(m/10)*10+' m':(m/1000).toFixed(1)+' km',big=n=>Math.round(n).toLocaleString('en-CA');
const kind={gondola:'Gondola',chair_lift:'Chairlift','t-bar':'T-bar',magic_carpet:'Carpet'};
const prof=it=>{let s=0;const p=it.main,pt=p.map((a,i)=>{if(i)s+=Math.hypot(a[0]-p[i-1][0],a[1]-p[i-1][1]);return[s,hAt(...a)]}),lo=Math.min(...pt.map(a=>a[1])),h=Math.max(30,it.drop),q=pt.map(a=>`${(a[0]/(s||1)*300).toFixed(1)} ${(70-(a[1]-lo)/h*62).toFixed(1)}`).join('L');
 return `<svg id="prof" viewBox="0 0 300 74" preserveAspectRatio="none" role="img" aria-label="Elevation profile from ${big(it.main===p&&pt[0][1]+BASE)} to ${big(pt[pt.length-1][1]+BASE)} metres"><path d="M0 74L${q}L300 74Z" fill="#d0eadd"/><path d="M${q}" fill="none" stroke="${it.color}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`};
const card=$('card'),verb=it=>it.d==='lift'?'Ride this lift':it.bike?'Ride this trail':'Fly down this run';
// Moves the view so the whole of a run, trail or lift sits in the part of the screen that the panel and card leave free.
const fit=(it,keep)=>{const src=it.d==='lift'?it.line:(it.bike||it.zone?it.parts.flat():it.main).map(p=>[p[0],p[1],hAt(...p)]),n=Math.ceil(src.length/90),P=src.filter((_,i)=>i%n===0||i===src.length-1).map(p=>V(p[0],p[2]*ex,p[1]));
 const c=new T.Box3().setFromPoints(P).getCenter(V(0,0,0)),k=card.getBoundingClientRect(),l=phone.matches?0:$('side').getBoundingClientRect().right,m=phone.matches?26:50;
 const F=[[l,W0,Math.max(phone.matches?64:40,k.top&&!phone.matches?0:$('gps').getBoundingClientRect().bottom+(k.top?0:24)),k.top||H0-(phone.matches?64:0)],[l,k.left,phone.matches?16:40,H0],k.right?[k.right,W0,64,H0]:[0,0,0,0]].map(([a,b,t,u])=>[a+m,b-m,t+22,u-22]).sort((a,b)=>Math.min(b[1]-b[0],(b[3]-b[2])*1.5)-Math.min(a[1]-a[0],(a[3]-a[2])*1.5))[0];
 const o=cam.position.clone().sub(ctl.target),ends=it.bike&&it.main?[it.main[0],it.main[it.main.length-1]].map(p=>V(p[0],hAt(...p),p[1])):it.zone?[P.reduce((m,p)=>p.y>m.y?p:m),P.reduce((m,p)=>p.y<m.y?p:m)]:[P[0],P[P.length-1]],a=ends[0].y>ends[1].y?ends[0]:ends[1],b=a===ends[0]?ends[1]:ends[0];
 const az=keep?Math.atan2(o.x,o.z):it.pair?Math.atan2(o.x,o.z):Math.atan2(b.x-a.x,b.z-a.z),base=keep?clamp(Math.asin(clamp(o.y/o.length(),-1,1)),.5,1.3):it.pair?.75:.62,q=V(0,0,0);
 F[1]=Math.max(F[1],F[0]+60);F[3]=Math.max(F[3],F[2]+60);let best=null;
 // look from higher up if a ridge would hide too much of it
 for(let ph=base;ph<1.4&&!(best&&best.seen>.9);ph+=.15){
  // with the angle fixed, every edge of the free area is a linear limit on the camera, so the closest fit is exact
  const sa=Math.sin(az),ca=Math.cos(az),sp=Math.sin(ph),cp=Math.cos(ph),f=V(-sa*cp,-sp,-ca*cp),r=V(ca,0,-sa),up=V(-sa*sp,cp,-ca*sp),m=cam.projectionMatrix.elements;
  const x0=(F[0]/W0*2-1+m[8])/m[0],x1=(F[1]/W0*2-1+m[8])/m[0],y0=(1-F[3]/H0*2+m[9])/m[5],y1=(1-F[2]/H0*2+m[9])/m[5];
  let ax=-1e9,bx=1e9,ay=-1e9,by=1e9,d=500;for(const p of P){q.copy(p).sub(c);const x=q.dot(r),y=q.dot(up),z=q.dot(f);ax=Math.max(ax,x-x1*z);bx=Math.min(bx,x-x0*z);ay=Math.max(ay,y-y1*z);by=Math.min(by,y-y0*z);d=Math.max(d,60-z)}
  d=Math.max(d,(ax-bx)/(x1-x0),(ay-by)/(y1-y0));
  const e=c.clone().addScaledVector(r,(ax+bx-(x0+x1)*d)/2).addScaledVector(up,(ay+by-(y0+y1)*d)/2).addScaledVector(f,-d),t=e.clone().addScaledVector(f,Math.max(200,(e.y-c.y)/sp));
  e.y=Math.max(e.y,hAt(e.x,e.z)*ex+40);let s=0;for(const p of P){let ok=1;for(let j=1;j<40&&ok;j++){const w=j/40;if(e.y+(p.y-e.y)*w+12<hAt(e.x+(p.x-e.x)*w,e.z+(p.z-e.z)*w)*ex)ok=0}s+=ok}
  if(!best||s/P.length>best.seen+.05)best={seen:s/P.length,e,t}}
 ctl.dispatchEvent({type:'start'});go(best.e,best.t)};
const choose=(it,move=true)=>{sheet(false);options(false);if(fly)stop();if(sel&&sel.lab)sel.lab.e.classList.remove('on');sel=it;dirty=true;
 document.querySelectorAll('.row[aria-current]').forEach(e=>e.removeAttribute('aria-current'));
 hi.visible=!!it;card.style.display=it?'block':'none';if(!it){measure();return}
 hi.geometry=it.geo;if(it.lab)it.lab.e.classList.add('on');measure();
 const r=$('r'+items.indexOf(it));if(r){r.setAttribute('aria-current','true');r.scrollIntoView({block:'nearest'})}
 const L=it.d==='lift',l=it.l||{},gr=Math.round(it.drop/Math.sqrt(Math.max(1,it.len**2-it.drop**2))*100);
 const cells=[[L?'Length':'Length',km(it.len)],[L?'Rise':it.zone||it.raw?'Low to high':'Drop',big(it.drop)+' m'],...(it.zone?[]:[L?['Ride',l.min?(+l.min).toFixed(0)+' min':'–']:['Average grade',gr+'%']])];
 if(it.zone)cells.shift();
 const what=L?esc((l.seats?l.seats+'-person ':'')+(l.seats?kind[l.type].toLowerCase():kind[l.type])):D[it.d][0]+(it.style?it.style==='F'?', freeride':', technical':'')+(it.bike||it.official?', '+esc(it.rated?it.area.slice(11)+' zone':it.area.replace('Bike park: ','bike park, ').replace(/^Outside/,'outside')):'')+(it.zone?', open area':'');
 const notes=[`${big(L?it.bot:it.top)} m to ${big(L?it.top:it.bot)} m`];
 if(L&&l.cap)notes.push(`Carries up to ${big(l.cap)} people an hour`);
 if(L&&l.bike)notes.push(it.name==='Peak Express'?'In summer, bikes need the extra Top of the World ticket':'Shown on the summer bike park map');
 if(it.name==='1199')notes.push('For competition races only');
 if(it.zone)notes.push('The line marks the edge of the area, not a route');
 else if(it.parts.length>1)notes.push(it.bike?`Mapped in ${it.parts.length} pieces; length is the total and the profile shows the longest`:`Mapped in ${it.parts.length} separate pieces; figures are for the longest`);
 if(it.bike&&it.raw)notes.push('Not a bike park trail; rating from OpenStreetMap, direction of travel not checked');else if(it.bike&&!it.rated)notes.push('Not on the bike park’s rating chart; rating from OpenStreetMap');
 if(!L&&!it.bike&&!it.official&&it.d!=='park'&&it.d!=='tube')notes.push('Not on the resort’s run list; any rating comes from OpenStreetMap');
 card.innerHTML=`<button id="close" aria-label="Close">×</button><h2>${esc(title(it))}</h2><div class="r">${icon(it.d)}<span>${what}</span></div>${it.closed?'<p class="shut">Closed for the 2026–27 season after the March 2026 rockslide</p>':''}<dl>${cells.map(c=>`<div><dt>${c[0]}</dt><dd>${c[1]}</dd></div>`).join('')}</dl>${it.zone?'':prof(it)}<p>${notes.join('. ')}.</p>${it.zone||it.closed?'':`<button id="fly">${verb(it)}</button>`}`;
 $('close').onclick=()=>choose(null);if($('fly'))$('fly').onclick=()=>fly?stop():begin(it);
 if(move)fit(it,move==='keep')};
const begin=it=>{const src=it.line||it.main.map(p=>[p[0],p[1],hAt(...p)]),pts=src.filter((_,i)=>i%6===0||i===src.length-1).map(p=>V(p[0],p[2]*1,p[1]));if(pts.length<2)return;tween=null;ctl.enabled=false;fly={c:new T.CatmullRomCurve3(pts),s:performance.now(),ms:clamp(it.flen/(it.d==='lift'?70:62),6,45)*1000,up:it.d==='lift'?14:26};$('fly').textContent='Stop';document.body.classList.add("flying");view.focus({preventScroll:true})};
const stop=()=>{if(!fly)return;fly=null;document.body.classList.remove("flying");ctl.enabled=true;const f=cam.getWorldDirection(V(0,0,0));ctl.target.copy(cam.position).addScaledVector(f,400);const b=$('fly');if(b&&sel)b.textContent=verb(sel);dirty=true};
addEventListener('keydown',e=>{if(e.key!=="Escape")return;if($("side").classList.contains("open"))sheet(false);else if($("tools").classList.contains("open"))options(false);else fly?stop():choose(null)});

// ---------- list and filters ----------
const on={green:true,blue:true,black:true,double:true,pro:true,park:true,lift:true,other:false},F=[['green','Easiest'],['blue','More difficult'],['black','Most difficult'],['double','Expert'],['pro','Pro line'],['lift','Lifts'],['park','Parks'],['other','Unlisted']];
const key=it=>it.bike?it.raw||it.d==='none'?'other':it.d:it.d==='lift'?'lift':it.d==='park'||it.d==='tube'?'park':it.official?it.d:'other';
$('filters').innerHTML=F.map(([k,t])=>`<button class="chip" id="f-${k}" aria-label="${t}" aria-pressed="${on[k]}"${k==='other'?' title="Mapped trails that are not on the resort’s lists"':''}>${icon(k==='other'?'none':k,16)}<span class="full">${t}</span><span class="short">${t.split(" ")[0]}</span></button>`).join('');
for(const[k]of F)$('f-'+k).onclick=e=>{on[k]=!on[k];e.currentTarget.setAttribute('aria-pressed',on[k]);apply()};
const areas=['Lifts',...['village side','Emerald and Garbanzo','Big Red','Creekside','Harmony','Symphony','Peak'].map(a=>'Whistler: '+a),...['base','Excelerator and Catskinner','Jersey Cream','Crystal Ridge','7th Heaven','Glacier and Showcase'].map(a=>'Blackcomb: '+a),'Learning areas','Parks and tubing','Not on the resort list',...['Fitzsimmons','Garbanzo','Creekside','Peak','not on the rating chart'].map(a=>'Bike park: '+a),'Outside the bike park'],norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,''),rank={green:0,blue:1,black:2,double:3,pro:4};
const apply=()=>{const s=norm($('q').value);for(const it of items)it.g.visible=on[key(it)]&&inMode(it);towers.visible=on.lift&&mode!=='bike';if(sel&&!sel.g.visible)choose(null);
 // a search looks through everything, shown or not
 $('list').innerHTML=areas.map(a=>{const m=items.filter(i=>i.area===a&&i.name&&!i.minor&&(s?norm(i.name).includes(s):i.g.visible)).sort((x,y)=>((rank[x.d]??0)-(rank[y.d]??0))||x.name.localeCompare(y.name));return m.length?`<h2>${a}</h2>`+m.map(i=>`<button class="row" id="r${items.indexOf(i)}">${icon(i.d)}<span>${esc(i.name)}${i.closed?' <em>closed 2026–27</em>':''}</span><small>${i.zone?'area':km(i.len)}</small></button>`).join(''):''}).join('')||'<div id="none">No run or lift matches. Try part of the name.</div>';
 if(sel){const r=$('r'+items.indexOf(sel));if(r)r.setAttribute('aria-current','true')}if(still)ride(0);dirty=true};
$('q').oninput=apply;
$('list').onclick=e=>{const b=e.target.closest('.row');if(!b)return;const it=items[+b.id.slice(1)],k=key(it);if(!on[k]){on[k]=true;$('f-'+k).setAttribute('aria-pressed','true');apply()}if(!inMode(it))setMode('both',false);choose(it)};
const setMode=(m,frame=true)=>{const far=cam.position.distanceTo(ctl.target)>3500;mode=m;document.body.dataset.mode=m;for(const b of $('mode').children)b.setAttribute('aria-pressed',b.dataset.m===m);$('findT').textContent={down:'Runs and lifts',bike:'Bike trails and lifts',both:'Runs, lifts and trails'}[m];$('q').placeholder=m==='down'?'Find a run or lift':m==='bike'?'Find a bike trail or lift':'Find a run, lift or trail';apply();if(frame&&far)go(...home())};
$('mode').onclick=e=>{const b=e.target.closest('button');if(b){sheet.y=0;$('list').scrollTop=0;setMode(b.dataset.m)}};
// the switch sits with the list on a big screen and in the map options on a phone
const seat=()=>{if(phone.matches)$('tools').prepend($('mode'));else $('head').insertBefore($('mode'),$('q'))};seat();phone.addEventListener('change',seat);
const sheet=o=>{const s=$("side");if(s.classList.contains("open")===o)return;if(!o)sheet.y=s.scrollTop;s.classList.toggle("open",o);$("find").setAttribute("aria-expanded",o);if(o){options(false);s.scrollTop=sheet.y||0;const r=s.querySelector(".row[aria-current]");if(r)r.scrollIntoView({block:"nearest"});$("toggle").focus({preventScroll:true})}else $("find").focus({preventScroll:true});dirty=true};
const options=o=>{$("tools").classList.toggle("open",o);$("opt").setAttribute("aria-expanded",o);dirty=true};
$("find").onclick=()=>sheet(true);$("toggle").onclick=()=>sheet(false);$("opt").onclick=()=>options(!$("tools").classList.contains("open"));

// ---------- view options ----------
const style=w=>{gm.map=w?winT:topoT;$('mTopo').setAttribute('aria-pressed',!w);$('mWin').setAttribute('aria-pressed',w);if(w&&!trees)plant();if(trees)trees.visible=w;dirty=true};
$('mTopo').onclick=()=>style(false);$('mWin').onclick=()=>style(true);
$('bLab').onclick=e=>{names=!names;e.currentTarget.setAttribute('aria-pressed',names);dirty=true};
$('ex').oninput=e=>{const o=ex;ex=+e.target.value;$('exo').textContent=ex.toFixed(1)+'×';root.scale.y=ex;const dy=ctl.target.y*(ex/o-1);ctl.target.y+=dy;cam.position.y+=dy;dirty=true};
const size=()=>{W0=innerWidth;H0=innerHeight;gl.setSize(W0,H0);res.set(W0,H0);cam.aspect=W0/H0;
 // centre the mountain in the part of the screen the panel leaves free
 if(!phone.matches)cam.setViewOffset(W0,H0,-168,0,W0,H0);else cam.setViewOffset(W0,H0,0,H0*.05,W0,H0);cam.updateProjectionMatrix();dirty=true};
addEventListener('resize',size);size();{const d=new Date(),n=d.getMonth()*100+d.getDate();setMode(n>=415&&n<1015?'bike':'down',false);const[p,t]=home();cam.position.copy(p);ctl.target.copy(t)}measure();if(document.fonts)document.fonts.ready.then(()=>{measure();dirty=true});

// ---------- live location: stays on this device unless the user shares a link ----------
const dot=document.createElement('div');dot.id='me';dot.hidden=true;$('labels').after(dot);
const ringM=lineMat('#0a84ff',2.6,.007);const ring=new T.Mesh(new T.BufferGeometry(),ringM);ring.renderOrder=5;ring.frustumCulled=false;ring.visible=false;root.add(ring);
let watch=null,here=null,follow=false,fixAt=0,first=true;
const say=t=>{if($('where').textContent!==t)$('where').textContent=t},btn=$('loc');
const mark=()=>{btn.dataset.s=watch===null?"":follow?"on":"away";btn.setAttribute('aria-pressed',watch!==null);btn.textContent=watch===null?'Where am I':follow?'Stop':'Recentre'};
const segDist=(x,z,p)=>{let b=1e9;for(let i=1;i<p.length;i++){const[a,c]=p[i-1],dx=p[i][0]-a,dz=p[i][1]-c,u=clamp(((x-a)*dx+(z-c)*dz)/((dx*dx+dz*dz)||1),0,1);b=Math.min(b,Math.hypot(x-a-u*dx,z-c-u*dz))}return b};
const describe=()=>{if(!here)return;const age=(Date.now()-fixAt)/1000;dot.classList.toggle('old',age>30);$('share').hidden=age>30;
 if(age>30)return say(`No GPS update for ${age<90?Math.round(age)+' seconds':Math.round(age/60)+' minutes'}. The dot shows your last known position.`);
 const near=items.filter(i=>i.name&&inMode(i)).map(i=>[Math.min(...i.parts.map(p=>segDist(here.x,here.z,p))),i]).sort((a,b)=>a[0]-b[0]),t=i=>i.name+' ('+D[i.d][0].toLowerCase()+(i.bike?', bike':'')+')',reach=Math.max(20,here.acc),close=near.filter((n,k,a)=>n[0]<=reach&&a.findIndex(o=>o[1].name===n[1].name)===k).slice(0,2);
 say((close.length>1?`Near ${t(close[0][1])} or ${t(close[1][1])}`:close.length?`Near ${t(close[0][1])}`:`${km(near[0][0])} from ${t(near[0][1])}`)+`. ${big(hAt(here.x,here.z)+BASE)} m, accurate to ±${Math.round(here.acc)} m.`)};
const centre=()=>{const y=hAt(here.x,here.z)*ex,t=V(here.x,y,here.z);let o=cam.position.clone().sub(ctl.target);if(first||o.length()>2200)o.setLength(1100);first=false;go(t.clone().add(o),t,900)};
const got=p=>{const c=p.coords,m=20037508.342789/180,[x,z]=toW([c.longitude*m+13693000,6470400-Math.log(Math.tan((90+c.latitude)*Math.PI/360))/Math.PI*180*m]);fixAt=p.timestamp&&Math.abs(Date.now()-p.timestamp)<864e5?p.timestamp:Date.now();
 if(!(Math.abs(x)<SX/2&&Math.abs(z)<SZ/2)){here=null;dot.hidden=true;$('share').hidden=true;ring.visible=false;showPal();dirty=true;return say(`You're off this map, about ${km(Math.hypot(Math.max(0,Math.abs(x)-SX/2),Math.max(0,Math.abs(z)-SZ/2)))} from its edge.`)}
 here={x,z,acc:c.accuracy};dot.hidden=false;const r=clamp(c.accuracy,4,1500),n=48,q=[];for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;q.push([clamp(x+Math.cos(a)*r,-SX/2,SX/2),clamp(z+Math.sin(a)*r,-SZ/2,SZ/2)])}
 ring.geometry.dispose();ring.geometry=ribbon([q],3);ring.visible=true;describe();showPal();if(follow&&!fly){if(first&&pal){first=false;fit({bike:true,pair:true,parts:[[[x,z],[pal.x,pal.z]]]})}else centre()}dirty=true};
const off=t=>{if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;here=null;follow=false;first=true;dot.hidden=true;$('share').hidden=true;ring.visible=false;mark();say(t||'');showPal();dirty=true};
btn.onclick=()=>{if(watch!==null){if(follow||!here)return off();follow=true;centre();return mark()}
 if(!navigator.geolocation||!isSecureContext)return say('Location needs a secure (https) address and a browser that supports it.');
 follow=true;say('Finding you…');watch=navigator.geolocation.watchPosition(got,e=>{if(e.code===1)off('Location is blocked. Allow it for this site in your browser settings, then try again.');else if(!here)say('No GPS fix yet. Try a spot with a clear view of the sky.')},{enableHighAccuracy:true,maximumAge:2000,timeout:20000});mark()};
ctl.addEventListener('start',()=>{if(follow){follow=false;mark()}});
setInterval(()=>{if(watch!==null)describe();showPal()},5000);
const pin=(el,p)=>{tmp.set(p.x,(hAt(p.x,p.z)+3)*ex,p.z).project(cam);const ok=tmp.z<1&&Math.abs(tmp.x)<1.05&&Math.abs(tmp.y)<1.05;el.style.visibility=ok?'visible':'hidden';if(ok)el.style.transform=`translate(${(tmp.x+1)/2*W0-11}px,${(1-tmp.y)/2*H0-11}px)`};
const spot=()=>{if(pal)pin(palDot,pal);if(here)pin(dot,here)};

// ---------- sharing a spot by link ----------
// The link ends in #PPPPTTTTname~f as base64url: P is the position on a 4096 x 4096 grid over the map (about 2 m), T is the minute of the fix
// and its accuracy, f marks a complete link. The part after # is never sent to a web server. Anything read from a link is untrusted text.
const A64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',c4=n=>[18,12,6,0].map(b=>A64[n>>b&63]).join(''),n4=t=>[...t].reduce((n,c)=>n*64+A64.indexOf(c),0),SPAN=1048576;
const tidy=t=>[...t.replace(/[\p{C}\p{Zl}\p{Zp}]/gu,' ').replace(/\s+/g,' ').trim()].slice(0,24).join('').trim();
const pack=(p,at,name)=>{const g=(v,m)=>clamp(Math.floor((v/m+.5)*4096),0,4095),a=clamp(Math.ceil(Math.log(Math.max(p.acc,5)/5)/Math.log(1.5)),0,15);
 return c4(g(p.x,SX)*4096+g(p.z,SZ))+c4(Math.floor(at/6e4)%SPAN*16+a)+btoa(String.fromCharCode(...new TextEncoder().encode(tidy(name)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'')+'f'};
const unpack=t=>{const m=/^([\w-]{4})([\w-]{4})([\w-]{0,128})f$/.exec(t);if(!m)return null;try{const p=n4(m[1]),q=n4(m[2]),now=Math.floor(Date.now()/6e4)+1440,name=tidy(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[3].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
 // the minute count repeats every two years, so take the latest match that is not in the future
 return{x:((Math.floor(p/4096)+.5)/4096-.5)*SX,z:((p%4096+.5)/4096-.5)*SZ,at:(now-((now-Math.floor(q/16))%SPAN+SPAN)%SPAN)*6e4,acc:5*1.5**(q%16),name:name||'Friend'}}catch(e){return null}};
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v);return true}catch(e){return null}};
const palDot=document.createElement('div'),palTag=document.createElement('span');palDot.id='friend';palDot.hidden=true;palDot.append(palTag);dot.before(palDot);let pal=null;
const ago=t=>{const m=Math.max(0,Math.floor((Date.now()-t)/6e4));return m<1?'just now':m<60?m+' min ago':m<1440?Math.floor(m/60)+' h '+(m%60?m%60+' min ':'')+'ago':Math.floor(m/1440)+(m<2880?' day ago':' days ago')};
const showPal=()=>{$('pal').hidden=palDot.hidden=!pal;if(!pal)return;palTag.textContent=$('palN').textContent=pal.name;palDot.classList.toggle('old',Date.now()-pal.at>36e5);
 let t='Was here '+ago(pal.at);if(here){const dx=pal.x-here.x,dz=pal.z-here.z,d=Math.hypot(dx,dz);t+=d<15?', right by you':`, ${km(d)} ${['north','north-east','east','south-east','south','south-west','west','north-west'][Math.round(Math.atan2(dx,-dz)/Math.PI*4+8)%8]} of you`}
 if(pal.acc>40)t+=`. Accurate to about ±${Math.round(pal.acc/10)*10} m`;t+='.';if($('palT').textContent!==t)$('palT').textContent=t};
const visit=()=>{const o=cam.position.clone().sub(ctl.target).setLength(1100),t=V(pal.x,hAt(pal.x,pal.z)*ex,pal.z);ctl.dispatchEvent({type:'start'});go(t.clone().add(o),t,900)};
const toast=t=>{const e=$('saved');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),6000)};
const openLink=()=>{const h=location.hash.slice(1),p=h?unpack(h):null;if(h&&!p)toast('That location link looks incomplete. Ask your friend to send it again.');
 if(p){pal=p;if(store('wb3d-friend',h))history.replaceState(null,'',location.pathname+location.search);showPal();visit()}
 else if(!pal){const k=store('wb3d-friend');pal=k?unpack(k):null;showPal()}dirty=true};
$('palGo').onclick=visit;$('palX').onclick=()=>{pal=null;store('wb3d-friend',null);if(location.hash)history.replaceState(null,'',location.pathname+location.search);showPal();dirty=true};
addEventListener('hashchange',openLink);openLink();
$('share').onclick=()=>{$('who').value=store('wb3d-name')||'';$('shareT').textContent='';$('link').hidden=true;$('ask').showModal()};
$('askX').onclick=()=>$('ask').close();$('who').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('send').click()}};
$('send').onclick=async()=>{const name=tidy($('who').value);if(!name){$('shareT').textContent='Type a name first, so your friend knows whose dot it is.';return $('who').focus()}
 if(!here||Date.now()-fixAt>3e4){$('shareT').textContent='Your GPS position is out of date. Wait for a new fix, then try again.';return}
 store('wb3d-name',name);const url=location.origin+location.pathname.replace(/index\.html$/,'')+'#'+pack(here,fixAt,name);
 if(navigator.share)try{await navigator.share({url});return $('ask').close()}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);$('shareT').textContent='Link copied. Paste it into a message to your friend.'}catch(e){$('link').hidden=false;$('link').value=url;$('link').select();$('shareT').textContent='Copy this link and send it to your friend.'}};

const ease=u=>u<.5?4*u**3:1-(2-2*u)**3/2,look=V(0,0,0);let last=0;
const frame=now=>{requestAnimationFrame(frame);let moved=dirty;dirty=false;
 if(tween){const u=tween.ms?Math.min(1,(now-tween.s)/tween.ms):1,k=ease(Math.max(0,u));cam.position.lerpVectors(tween.p0,tween.p,k);ctl.target.lerpVectors(tween.t0,tween.t,k);if(u>=1)tween=null;moved=true}
 if(fly){const u=Math.max(0,(now-fly.s)/fly.ms);if(u>=1)stop();else{const p=fly.c.getPointAt(u),b=fly.c.getPointAt(Math.max(0,u-.035)),f=fly.c.getPointAt(Math.min(1,u+.05));
  const back=V(p.x-f.x,0,p.z-f.z);if(back.lengthSq()<1)back.set(p.x-b.x,0,p.z-b.z).negate();back.normalize();const x=p.x+back.x*70,z=p.z+back.z*70,y=Math.max(p.y*ex+fly.up+14,hAt(x,z)*ex+18);
  tmp.set(x,y,z);if(u<.01&&fly.k===undefined){cam.position.copy(tmp);look.set(f.x,f.y*ex,f.z);fly.k=1}cam.position.lerp(tmp,.09);look.lerp(V(f.x,f.y*ex+6,f.z),.09);cam.lookAt(look);moved=true}}
 else{ctl.update();const g=hAt(cam.position.x,cam.position.z)*ex+14;if(cam.position.y<g&&Math.abs(cam.position.x)<SX/2&&Math.abs(cam.position.z)<SZ/2){cam.position.y=g;cam.lookAt(ctl.target)}moved=moved||dirty}
 if(!still&&now-last>30){last=now;ride(now/1000);gl.render(scene,cam)}else if(moved)gl.render(scene,cam);
 if(moved){const f=cam.getWorldDirection(tmp);$('rose').firstChild.style.transform=`rotate(${Math.atan2(-f.x,-f.z)}rad)`;place();spot()}};
requestAnimationFrame(frame);$('wait').remove();
};
const img=new Image();
if(!T||!T.OrbitControls)fail('The 3D library could not load. Check your connection and reload.');
else if((window.DEM||'').length!==Math.ceil(W*H*2/3)*4||!window.RUNS||!window.BIKE||!window.TOPO)fail('Some map data did not load. Reload to try again.');
else{img.onload=()=>{$('msg').textContent='Building the mountain…';setTimeout(()=>{try{start()}catch(e){console.error(e);fail('The map could not start: '+e.message)}},30)};img.onerror=()=>fail('The topo sheet could not load. Reload to try again.');img.src=window.TOPO}
}
