(() => {
const canvas=document.getElementById("globe");
const IS_TOUCH_DEVICE=window.matchMedia("(hover: none), (pointer: coarse)").matches;
const gl=canvas.getContext("webgl",{antialias:true,alpha:false,preserveDrawingBuffer:false});
if (!gl) {
  const message = document.createElement("p");
  message.className = "note";
  message.textContent = "The interactive globe requires WebGL. The charts and regression table below are still available.";
  canvas.replaceWith(message);
  return;
}

const vs=`attribute vec3 aPos; attribute vec2 aUv; uniform mat3 uRot; uniform float uZoom; uniform vec2 uAspect; varying vec2 vUv;\nvoid main(){ vec3 p=uRot*aPos; gl_Position=vec4(p.x*uZoom*uAspect.x,p.y*uZoom*uAspect.y,-p.z*.45,1.0); vUv=aUv; }`;
const fs=`precision mediump float; varying vec2 vUv; uniform sampler2D uTex;
void main(){ gl_FragColor=texture2D(uTex,vUv); }`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s}
const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);gl.useProgram(prog);

const latN=90, lonN=180, pos=[], uv=[], idx=[];
for(let i=0;i<=latN;i++){
  const lat=Math.PI/2-i*Math.PI/latN;
  for(let j=0;j<=lonN;j++){
    const lon=-Math.PI+j*2*Math.PI/lonN;
    const c=Math.cos(lat);
    pos.push(c*Math.sin(lon),Math.sin(lat),c*Math.cos(lon));
    uv.push(j/lonN,i/latN);
  }
}
for(let i=0;i<latN;i++)for(let j=0;j<lonN;j++){
  const a=i*(lonN+1)+j,b=a+lonN+1;
  idx.push(a,b,a+1,b,b+1,a+1);
}
function buffer(data,loc,size){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0)}
buffer(pos,gl.getAttribLocation(prog,"aPos"),3);buffer(uv,gl.getAttribLocation(prog,"aUv"),2);
const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);

const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);

let auto=true,period="pre",drag=false,lx=0,ly=0,
    downX=0,downY=0,pointerMoved=false,activePointer=null,layer="parking",
    hoverContinent=null,activeContinent=null,hoverCountry=null,selectedFeature=null,
    viewScale=1,animating=false,animationFrameId=null,autoBeforeHover=true;

// Globe orientation as quaternion [x,y,z,w].
let globeQ=[0,0,0,1];
const CONTINENT_TARGETS={
  "Africa": {v:[0.341186999,0.069756474,0.937403577], scale:2.00},
  "Asia": {v:[0.847531488,0.529919264,0.029596452], scale:2.00},
  "Europe": {v:[0.162880103,0.777145961,0.607876819], scale:2.00},
  "North America": {v:[-0.712609154,0.681998360,-0.164518786], scale:2.00},
  "South America": {v:[-0.823639104,-0.309016994,0.475528258], scale:2.00},
  "Oceania": {v:[0.640856382,-0.422618262,-0.640856382], scale:2.00},
  "Antarctica": {v:[0,-1,0], scale:2.00}
};


// A shared log scale keeps small values distinguishable without clipping outliers.
const parkingMax=Math.max(...Object.values(DATA).flatMap(d=>[d.pre.violPc,d.post.violPc]));
function parkingColor(v){
  if(v==null)return "#d8d7d2";
  return gradientColor(Math.log1p(Math.max(0,v))/Math.log1p(parkingMax));
}
// Use the observed range, not a 0–1 scale: the corruption index includes negatives.
const corruptionMin=Math.min(...Object.values(DATA).map(d=>d.corruption));
const corruptionMax=Math.max(...Object.values(DATA).map(d=>d.corruption));
const corruptionPalette=[[46,125,50],[102,168,63],[242,201,76],[230,126,34],[214,69,69],[127,29,29]];
function corruptionColor(v){
  if(v==null)return "#d8d7d2";
  const t=Math.max(0,Math.min(1,(v-corruptionMin)/(corruptionMax-corruptionMin)));
  return gradientColor(t);
}
function gradientColor(t){
  t=Math.max(0,Math.min(1,t));
  const position=t*(corruptionPalette.length-1);
  const i=Math.min(Math.floor(position),corruptionPalette.length-2);
  const fraction=position-i;
  const rgb=corruptionPalette[i].map((a,j)=>Math.round(a+(corruptionPalette[i+1][j]-a)*fraction));
  return "rgb("+rgb.join(",")+")";
}
function drawGeom(ctx,geom,fill,stroke="#f8f8f5",width=.45){
  const project=pt=>[(pt[0]+180)/360*ctx.canvas.width,(90-pt[1])/180*ctx.canvas.height];
  function poly(rings){
    ctx.beginPath();
    rings.forEach(coords=>{
      coords.forEach((p,i)=>{
        const q=project(p);
        if(i===0)ctx.moveTo(q[0],q[1]);else ctx.lineTo(q[0],q[1]);
      });
      ctx.closePath();
    });
    if(fill!==null){ctx.fillStyle=fill;ctx.fill("evenodd");}
    ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
  }
  if(geom.type==="Polygon")poly(geom.coordinates);
  if(geom.type==="MultiPolygon")geom.coordinates.forEach(poly);
}
function buildLayerTexture(){
  const c=document.createElement("canvas");c.width=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)||2048);c.height=c.width/2;
  const ctx=c.getContext("2d");
  ctx.fillStyle="#dce9ef";ctx.fillRect(0,0,c.width,c.height);

  [...GEO.features.slice(4),...GEO.features.slice(0,4)].forEach(f=>{
    const d=DATA[MAP_DATA_ALIASES[f.properties.name]||f.properties.name];
    const cont=CONTINENT_BY_COUNTRY[f.properties.name]||"Other";
    let fill="#d8d7d2";
    if(layer==="parking"&&d)fill=parkingColor(d[period].violPc);
    if(layer==="corruption"&&d)fill=corruptionColor(d.corruption);

    if(!activeContinent && hoverContinent && cont===hoverContinent){
      // 3D-like lifted highlight: brighten fill and add stronger outline.
      const prevAlpha=ctx.globalAlpha;
      ctx.globalAlpha=.92;
      drawGeom(ctx,f.geometry,fill);
      ctx.globalAlpha=prevAlpha;
      ctx.save();
      ctx.shadowColor="rgba(0,0,0,.35)";
      ctx.shadowBlur=8;
      ctx.shadowOffsetY=3;
      drawGeom(ctx,f.geometry,"rgba(255,255,255,.16)");
      ctx.restore();
    }else{
      drawGeom(ctx,f.geometry,fill);
    }
  });

  // Draw outlines last so neighboring country fills cannot cover them.
  if(activeContinent){
    for(const name of new Set([selectedFeature,hoverCountry])){
      if(!name)continue;
      const feature=GEO.features.find(f=>f.properties.name===name);
      if(!feature)continue;
      ctx.save();
      ctx.shadowColor="rgba(0,0,0,.6)";
      ctx.shadowBlur=5;
      drawGeom(ctx,feature.geometry,null,"#142b38",3.5);
      ctx.restore();
      drawGeom(ctx,feature.geometry,null,name===selectedFeature?"#fff4bc":"#ffffff",1.8);
    }
  }

  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  draw();
}
function updateLayerUI(){
  ["parkingLayer","corruptionLayer"].forEach(id=>document.getElementById(id).classList.remove("active"));
  const bar=document.getElementById("legendBar");
  if(layer==="parking"){
    document.getElementById("parkingLayer").classList.add("active");
    document.getElementById("legendTitle").textContent=(period==="pre"?"Before":"After")+" enforcement · unpaid violations per diplomat per year";
    bar.style.opacity="1";
    bar.style.background="linear-gradient(90deg,"+corruptionPalette.map(rgb=>"rgb("+rgb.join(",")+")").join(",")+")";
    document.getElementById("legendLabels").innerHTML=Array.from({length:5},(_,i)=>"<span>"+Math.expm1(Math.log1p(parkingMax)*i/4).toFixed(1).replace(/\.0$/,"")+"</span>").join("");
  }else if(layer==="corruption"){
    document.getElementById("corruptionLayer").classList.add("active");
    document.getElementById("legendTitle").textContent="Home-country corruption index (same in both periods)";
    bar.style.opacity="1";
    bar.style.background="linear-gradient(90deg,#2e7d32,#66a83f,#f2c94c,#e67e22,#d64545,#7f1d1d)";
    document.getElementById("legendLabels").innerHTML="<span>Lower</span><span></span><span>Higher</span><span>Extreme</span>";
  }
}
const uRot=gl.getUniformLocation(prog,"uRot");
const uZoom=gl.getUniformLocation(prog,"uZoom");
const uAspect=gl.getUniformLocation(prog,"uAspect");
function qNormalize(q){
  const n=Math.hypot(q[0],q[1],q[2],q[3])||1;
  return [q[0]/n,q[1]/n,q[2]/n,q[3]/n];
}
function qMul(a,b){
  const [ax,ay,az,aw]=a,[bx,by,bz,bw]=b;
  return [
    aw*bx + ax*bw + ay*bz - az*by,
    aw*by - ax*bz + ay*bw + az*bx,
    aw*bz + ax*by - ay*bx + az*bw,
    aw*bw - ax*bx - ay*by - az*bz
  ];
}
function qFromAxisAngle(axis,angle){
  const h=angle/2,s=Math.sin(h);
  return qNormalize([axis[0]*s,axis[1]*s,axis[2]*s,Math.cos(h)]);
}
function qConj(q){ return [-q[0],-q[1],-q[2],q[3]]; }

function qRotateVec(q,v){
  const p=[v[0],v[1],v[2],0];
  const r=qMul(qMul(q,p),qConj(q));
  return [r[0],r[1],r[2]];
}

function qToMat3(q){
  const [x,y,z,w]=qNormalize(q);
  const xx=x*x, yy=y*y, zz=z*z;
  const xy=x*y, xz=x*z, yz=y*z;
  const wx=w*x, wy=w*y, wz=w*z;
  return new Float32Array([
    1-2*(yy+zz), 2*(xy+wz),   2*(xz-wy),
    2*(xy-wz),   1-2*(xx+zz), 2*(yz+wx),
    2*(xz+wy),   2*(yz-wx),   1-2*(xx+yy)
  ]);
}

function qFromTo(from,to){
  const fn=Math.hypot(from[0],from[1],from[2])||1;
  const tn=Math.hypot(to[0],to[1],to[2])||1;

  const fx=from[0]/fn,fy=from[1]/fn,fz=from[2]/fn;
  const tx=to[0]/tn,ty=to[1]/tn,tz=to[2]/tn;

  const dot=Math.max(-1,Math.min(1,fx*tx+fy*ty+fz*tz));

  if(dot<-0.999999){
    let axis=Math.abs(fx)<0.9 ? [0,-fz,fy] : [-fy,fx,0];
    const n=Math.hypot(axis[0],axis[1],axis[2])||1;
    axis=axis.map(v=>v/n);
    return qFromAxisAngle(axis,Math.PI);
  }

  const cx=fy*tz-fz*ty;
  const cy=fz*tx-fx*tz;
  const cz=fx*ty-fy*tx;
  return qNormalize([cx,cy,cz,1+dot]);
}

function qSlerp(a,b,t){
  a=qNormalize(a); b=qNormalize(b);
  let dot=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
  if(dot<0){ b=[-b[0],-b[1],-b[2],-b[3]]; dot=-dot; }

  if(dot>0.9995){
    return qNormalize([
      a[0]+t*(b[0]-a[0]),
      a[1]+t*(b[1]-a[1]),
      a[2]+t*(b[2]-a[2]),
      a[3]+t*(b[3]-a[3])
    ]);
  }

  const theta0=Math.acos(Math.max(-1,Math.min(1,dot)));
  const sin0=Math.sin(theta0);
  const s0=Math.sin((1-t)*theta0)/sin0;
  const s1=Math.sin(t*theta0)/sin0;

  return [
    s0*a[0]+s1*b[0],
    s0*a[1]+s1*b[1],
    s0*a[2]+s1*b[2],
    s0*a[3]+s1*b[3]
  ];
}

function resizeCanvasToDisplaySize(){
  const rect=canvas.getBoundingClientRect();
  // Cap DPR to 2 to keep mobile Safari/Chrome memory usage reasonable.
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const width=Math.max(1,Math.round(rect.width*dpr));
  const height=Math.max(1,Math.round(rect.height*dpr));

  if(canvas.width!==width || canvas.height!==height){
    canvas.width=width;
    canvas.height=height;
  }
}

function draw(){
  resizeCanvasToDisplaySize();
  gl.viewport(0,0,canvas.width,canvas.height);gl.enable(gl.DEPTH_TEST);gl.clearColor(.86,.91,.94,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(uRot,false,qToMat3(globeQ));gl.uniform1f(uZoom,0.92*viewScale);const m=Math.min(canvas.width,canvas.height);gl.uniform2f(uAspect,m/canvas.width,m/canvas.height);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);

}
if(IS_TOUCH_DEVICE){
  document.getElementById("continentStatus").textContent="Tap a continent";
}
buildLayerTexture();
updateLayerUI();
function tick(){
  if(auto&&!drag&&!activeContinent&&!animating){
    const dq=qFromAxisAngle([0,1,0],0.0018);
    globeQ=qNormalize(qMul(dq,globeQ));
  }
  draw();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

canvas.addEventListener("pointerdown",e=>{
  if(animating || activePointer!==null || e.button!==0)return;
  e.preventDefault();
  activePointer=e.pointerId;
  drag=true;
  pointerMoved=false;
  downX=lx=e.clientX;
  downY=ly=e.clientY;
  if(canvas.setPointerCapture)canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove",e=>{
  if(!drag || animating || e.pointerId!==activePointer)return;
  e.preventDefault();
  const totalMove=Math.hypot(e.clientX-downX,e.clientY-downY);
  if(!pointerMoved && totalMove<=8)return;
  pointerMoved=true;
  if(hoverCountry){hoverCountry=null;document.getElementById("globeTooltip").hidden=true;buildLayerTexture();}

  const dragSpeed=IS_TOUCH_DEVICE?0.0065:0.008;
  const dx=(e.clientX-lx)*dragSpeed;
  const dy=(e.clientY-ly)*dragSpeed;

  const qYaw=qFromAxisAngle([0,1,0],dx);
  const qPitch=qFromAxisAngle([1,0,0],dy);
  globeQ=qNormalize(qMul(qPitch,qMul(qYaw,globeQ)));

  lx=e.clientX;
  ly=e.clientY;
});
function endPointer(e){
  if(!drag || e.pointerId!==activePointer)return;
  activePointer=null;
  const wasClick=!pointerMoved && Math.hypot(e.clientX-downX,e.clientY-downY)<=8;

  drag=false;

  if(canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)){
    canvas.releasePointerCapture(e.pointerId);
  }

  if(wasClick){
    handleGlobeSelection(e);
  }
}
canvas.addEventListener("pointerup",endPointer);
function cancelPointer(e){
  if(e.pointerId!==activePointer)return;
  activePointer=null;
  drag=false;
  pointerMoved=false;
  if(canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)){
    canvas.releasePointerCapture(e.pointerId);
  }
}
canvas.addEventListener("pointercancel",cancelPointer);
canvas.addEventListener("lostpointercapture",cancelPointer);

function invRotate(x,y,z){
  return qRotateVec(qConj(globeQ),[x,y,z]);
}
function pointInRing(pt,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if(((a[1]>pt[1])!=(b[1]>pt[1]))&&(pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1]+1e-12)+a[0]))c=!c}return c}
function polygonContains(poly,pt){
  if(!poly.length || !pointInRing(pt,poly[0]))return false;
  // If the point lies inside any interior ring, it is in a hole.
  for(let i=1;i<poly.length;i++)if(pointInRing(pt,poly[i]))return false;
  return true;
}
function contains(geom,pt){
  if(geom.type==="Polygon")return polygonContains(geom.coordinates,pt);
  if(geom.type==="MultiPolygon")return geom.coordinates.some(poly=>polygonContains(poly,pt));
  return false;
}

function screenToLonLat(e){
  const r=canvas.getBoundingClientRect();

  // Invert the same zoom used by the WebGL vertex shader.
  const sx=(e.clientX-r.left)/r.width;
  const sy=(e.clientY-r.top)/r.height;
  const m=Math.min(canvas.width,canvas.height);
  const nx=(sx*2-1)/(0.92*viewScale*m/canvas.width);
  const ny=(1-sy*2)/(0.92*viewScale*m/canvas.height);

  const rr=nx*nx+ny*ny;
  if(rr>1)return null;

  const z=Math.sqrt(Math.max(0,1-rr));
  const p=invRotate(nx,ny,z);
  const len=Math.hypot(p[0],p[1],p[2])||1;
  const px=p[0]/len,py=p[1]/len,pz=p[2]/len;

  return [
    Math.atan2(px,pz)*180/Math.PI,
    Math.asin(Math.max(-1,Math.min(1,py)))*180/Math.PI
  ];
}
function featureAtLonLat(ll){
  if(!ll)return null;
  return GEO.features.find(f=>contains(f.geometry,ll))||null;
}
function continentForFeature(f){
  return f ? (CONTINENT_BY_COUNTRY[f.properties.name]||null) : null;
}
function cancelContinentAnimation(){
  if(animationFrameId!==null){
    cancelAnimationFrame(animationFrameId);
    animationFrameId=null;
  }
  animating=false;
}

function setCameraScale(scale){
  viewScale=scale;

  document.getElementById("zoomStatus").textContent=Math.round(scale*100)+"%";
}

function ease(t){return t*t*(3-2*t);}

function animateToContinent(cont){
  const target=CONTINENT_TARGETS[cont];
  if(!target)return;

  cancelContinentAnimation();

  const startQ=globeQ.slice();
  const startScale=viewScale;

  // First find where the continent is *right now* after the current
  // globe orientation. Then rotate that current direction directly to +Z.
  // This is the critical step that keeps centering correct after auto-rotation
  // or manual dragging.
  const currentDirection=qRotateVec(startQ,target.v);
  const alignQ=qFromTo(currentDirection,[0,0,1]);
  const endQ=qNormalize(qMul(alignQ,startQ));

  const endScale=target.scale;
  const started=performance.now();
  const duration=1100;

  animating=true;
  auto=false;
  updateRotationButton();
  document.getElementById("actionStatus").textContent="Animating";

  function frame(now){
    if(!animating)return;

    const t=Math.max(0,Math.min(1,(now-started)/duration));
    const q=ease(t);

    globeQ=qSlerp(startQ,endQ,q);
    setCameraScale(startScale+(endScale-startScale)*q);
    draw();

    if(t<1){
      animationFrameId=requestAnimationFrame(frame);
      return;
    }

    animationFrameId=null;
    animating=false;
    globeQ=endQ;

    // Numerical safety: if the target is not effectively camera-centered,
    // perform one final corrective quaternion.
    const finalDirection=qRotateVec(globeQ,target.v);
    const correction=qFromTo(finalDirection,[0,0,1]);
    globeQ=qNormalize(qMul(correction,globeQ));

    activeContinent=cont;
    hoverContinent=null;
    hoverCountry=null;
    setCameraScale(endScale);
    draw();

    document.getElementById("continentStatus").textContent=cont+" · select a country";
    document.getElementById("actionStatus").textContent="Zoom complete";
    buildLayerTexture();
  }

  animationFrameId=requestAnimationFrame(frame);
}

canvas.addEventListener("mouseenter",()=>{
  if(IS_TOUCH_DEVICE)return;
  if(!activeContinent){
    autoBeforeHover=auto;
    auto=false;
  }
});
canvas.addEventListener("mouseleave",()=>{
  if(IS_TOUCH_DEVICE)return;
  if(!activeContinent && !animating){
    auto=autoBeforeHover;
  }
});

canvas.addEventListener("mousemove",e=>{
  if(IS_TOUCH_DEVICE || animating || drag)return;

  if(activeContinent){
    const feature=featureAtLonLat(screenToLonLat(e));
    const name=feature?feature.properties.name:null;
    if(name!==hoverCountry){
      hoverCountry=name;
      buildLayerTexture();
    }
    const tooltip=document.getElementById("globeTooltip");
    tooltip.hidden=!name;
    if(name){
      tooltip.textContent=name;
      const rect=canvas.getBoundingClientRect();
      tooltip.style.left=Math.max(0,Math.min(e.clientX-rect.left+12,rect.width-tooltip.offsetWidth-5))+"px";
      tooltip.style.top=Math.max(0,Math.min(e.clientY-rect.top+12,rect.height-tooltip.offsetHeight-5))+"px";
    }
    return;
  }

  const ll=screenToLonLat(e);
  const f=featureAtLonLat(ll);
  const c=continentForFeature(f);

  if(c!==hoverContinent){
    hoverContinent=c;
    document.getElementById("continentStatus").textContent=c?(c+" · click to zoom"):"Hover a continent";
    buildLayerTexture();
  }
});

canvas.addEventListener("mouseleave",()=>{
  if(IS_TOUCH_DEVICE)return;
  document.getElementById("globeTooltip").hidden=true;
  if(activeContinent){
    if(hoverCountry){hoverCountry=null;buildLayerTexture();}
  }else{
    hoverContinent=null;
    document.getElementById("continentStatus").textContent="Hover a continent";
    buildLayerTexture();
  }
});

function handleGlobeSelection(e){
  if(animating)return;

  const f=featureAtLonLat(screenToLonLat(e));
  if(!f)return;

  const cont=continentForFeature(f);

  if(!activeContinent){
    if(!cont || !CONTINENT_TARGETS[cont])return;

    hoverContinent=cont;
    document.getElementById("continentStatus").textContent=cont+" · zooming";
    buildLayerTexture();

    // Start continent animation directly from the pointer-up event.
    animateToContinent(cont);
    return;
  }

  // Select the actual visible country, including across continent borders.
  selectedFeature=f.properties.name;
  showCountry(f.properties.name);
  buildLayerTexture();
}

const countryPicker=document.getElementById("countryPicker");
const mapNames=new Set(GEO.features.map(f=>MAP_DATA_ALIASES[f.properties.name]||f.properties.name));
const countryNames=[...new Set([...mapNames,...Object.keys(DATA)])].sort((a,b)=>a.localeCompare(b));
countryNames.forEach(name=>{
  const option=document.createElement("option");
  option.value=name;option.textContent=name;
  countryPicker.appendChild(option);
});
countryPicker.addEventListener("change",()=>{
  if(countryPicker.value){
    const feature=GEO.features.find(f=>f.properties.name===countryPicker.value || MAP_DATA_ALIASES[f.properties.name]===countryPicker.value);
    selectedFeature=feature?feature.properties.name:null;
    showCountry(countryPicker.value);
  }else clearCountry();
  buildLayerTexture();
});
let selectedCountry=null;
// The country panel and the comparison bars use the same source records.
const comparisonMissions=Object.values(DATA);
const comparisonMean=p=>comparisonMissions.reduce((sum,d)=>sum+d[p].violPc,0)/comparisonMissions.length;
const countryMeans=[comparisonMean("pre"),comparisonMean("post")];
// Use the same axis for every mission on a continent, including both periods.
const missionContinents = {};
for (const [country, continent] of Object.entries(CONTINENT_BY_COUNTRY)) {
  missionContinents[MAP_DATA_ALIASES[country] || country] = continent;
}
const continentMaximums = {};
for (const [country, record] of Object.entries(DATA)) {
  const continent = missionContinents[country];
  const largest = Math.max(record.pre.violPc, record.post.violPc, ...countryMeans);
  continentMaximums[continent] = Math.max(continentMaximums[continent] || 0, largest);
}
function roundAxisMaximum(value) {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].find(step => step * magnitude >= value) * magnitude;
}
function countryRate(v){
  return v>0&&v<0.005?"<0.01":v.toLocaleString("en-US",{maximumFractionDigits:2});
}
function renderCountryComparison(d){
  const panel=document.getElementById("countryComparison");
  panel.hidden=!d;
  if(!d)return;
  const before=d.pre.violPc,after=d.post.violPc;
  let finding;
  if(before===after)finding=before===0?"No unpaid violations were recorded in either period.":"The annual rate remained unchanged.";
  else if(before===0)finding="The annual rate increased from zero to "+countryRate(after)+". A percentage change cannot be calculated from zero.";
  else finding="Annual unpaid violations per diplomat "+(after<before?"fell":"rose")+" by "+(Math.abs(after-before)/before*100).toLocaleString("en-US",{maximumFractionDigits:1})+"% after enforcement began.";
  document.getElementById("countryFinding").textContent=finding;
  const values=[before,after,...countryMeans];
  const continent=missionContinents[selectedCountry];
  const maximum=Math.min(100,roundAxisMaximum(continentMaximums[continent] || Math.max(...values)));
  ["Before","After","MeanBefore","MeanAfter"].forEach((id,i)=>{
    document.getElementById("countryValue"+id).textContent=values[i]>100?">100":countryRate(values[i]);
    const bar=document.getElementById("countryBar"+id);
    bar.style.height=(100*Math.min(values[i],maximum)/maximum)+"%";
    bar.title=countryRate(values[i])+" annual unpaid violations per diplomat";
    bar.classList.toggle("capped",values[i]>100);
    bar.setAttribute("aria-label",(i<2?"Selected country":"Sample average")+" · "+(i%2===0?"before":"after")+": "+countryRate(values[i])+" annual unpaid violations per diplomat");
  });
  document.getElementById("countryAxisMid").textContent=countryRate(maximum/2);
  document.getElementById("countryAxisMax").textContent=countryRate(maximum);
}


function clearCountry(){
  selectedCountry=null;selectedFeature=null;countryPicker.value="";
  renderCountryComparison(null);
  document.getElementById("name").textContent="";
  document.getElementById("detail").hidden=true;
  document.getElementById("empty").hidden=false;
}
function showCountry(name){
  name=MAP_DATA_ALIASES[name]||name;
  selectedCountry=name;countryPicker.value=name;
  document.getElementById("empty").hidden=true;document.getElementById("detail").hidden=false;document.getElementById("name").textContent=name;
  const d=DATA[name];
  renderCountryComparison(d);
  if(!d){
    ["pc","all","corr","chg"].forEach(id=>document.getElementById(id).textContent="N/A");
    document.getElementById("msg").textContent="No observation for this country or territory in parking-data_jun07(1).csv. Missing data does not mean zero violations.";
    return;
  }
  const q=d[period],pct=d.pre.violPc>0?(d.post.violPc-d.pre.violPc)/d.pre.violPc*100:null;
  document.getElementById("pc").textContent=q.violPc>0 && q.violPc<0.005?"<0.01":q.violPc.toLocaleString("en-US",{maximumFractionDigits:2});
  document.getElementById("all").textContent=q.violAll.toLocaleString("en-US");
  document.getElementById("corr").textContent=d.corruption.toLocaleString("en-US",{maximumFractionDigits:2});
  document.getElementById("chg").textContent=pct===null?"N/A":pct.toFixed(1)+"%";
  document.getElementById("msg").textContent=(period==="pre"?"Pre-enforcement observation.":"Post-enforcement observation.")+" Source: parking-data_jun07(1).csv ("+d.sourceCode+")."+(pct===null?" Percentage change undefined because the baseline is zero.":"")+(mapNames.has(name)?"":" This record has no separate map boundary.")+(d.sourceCode==="YUG"?" Historical joint mission: Serbia and Montenegro share this single observation; no separate national values are available.":"");
}
document.getElementById("parkingLayer").onclick=()=>{layer="parking";updateLayerUI();buildLayerTexture()};
document.getElementById("corruptionLayer").onclick=()=>{layer="corruption";updateLayerUI();buildLayerTexture()};
function updateRotationButton(){
  const button=document.getElementById("pause");
  const locked=Boolean(activeContinent||animating);
  const playing=auto&&!locked;
  document.getElementById("pauseIcon").toggleAttribute("hidden",!playing);
  document.getElementById("playIcon").toggleAttribute("hidden",playing);
  button.disabled=locked;
  const label=locked?"Rotation locked while zoomed: reset to resume":playing?"Pause rotation":"Play rotation";
  button.setAttribute("aria-label",label);
  button.title=label;
}
document.getElementById("pause").onclick=()=>{
  if(activeContinent||animating){
    auto=false;
    updateRotationButton();
    return;
  }
  auto=!auto;
  autoBeforeHover=auto;
  updateRotationButton();
};
document.getElementById("reset").onclick=()=>{
  cancelContinentAnimation();
  globeQ=[0,0,0,1];
  auto=true;
  autoBeforeHover=true;
  activeContinent=null;
  hoverContinent=null;
  hoverCountry=null;
  document.getElementById("globeTooltip").hidden=true;
  pointerMoved=false;
  if(activePointer!==null && canvas.hasPointerCapture(activePointer))canvas.releasePointerCapture(activePointer);
  activePointer=null;
  drag=false;
  setCameraScale(1);
  document.getElementById("continentStatus").textContent=IS_TOUCH_DEVICE?"Tap a continent":"Hover a continent";
  document.getElementById("actionStatus").textContent="Ready";
  updateRotationButton();
  clearCountry();
  buildLayerTexture();
  draw();
};
function setPeriod(nextPeriod){
  period=nextPeriod;
  ["pre","post"].forEach(id=>{
    const button=document.getElementById(id);
    button.classList.toggle("active",id===period);
    button.setAttribute("aria-pressed",String(id===period));
  });
  if(selectedCountry)showCountry(selectedCountry);
  updateLayerUI();
  // The corruption index is fixed; parking violations vary by period.
  if(layer==="parking")buildLayerTexture();
}
document.getElementById("pre").onclick=()=>setPeriod("pre");
document.getElementById("post").onclick=()=>setPeriod("post");

window.addEventListener("resize",()=>{
  draw();
},{passive:true});

window.addEventListener("orientationchange",()=>{
  setTimeout(()=>draw(),120);
},{passive:true});

if(window.visualViewport){
  window.visualViewport.addEventListener("resize",()=>draw(),{passive:true});
}
})();
