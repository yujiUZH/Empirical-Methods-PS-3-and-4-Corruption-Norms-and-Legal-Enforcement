;(()=>{
const points = SCATTER_POINTS;
const fits = QUADRATIC_FITS;
const el=id=>document.getElementById(id);
const svg=el('evidencePlot'), picker=el('chartCountry');
let period='pre',selected='',showOLS=false,showQuadratic=true;
const names=[...new Set(points.map(p=>p.name))].sort((a,b)=>a.localeCompare(b));
names.forEach(name=>{const opt=document.createElement('option');opt.value=name;opt.textContent=name;picker.appendChild(opt)});
const ns='http://www.w3.org/2000/svg', left=68,right=600,top=18,bottom=326;
const px=x=>left+(x+3)/5*(right-left);
const py=y=>bottom-y/6*(bottom-top);
function node(tag,attrs,text){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;svg.appendChild(e);return e}
function select(name){selected=name;picker.value=name;render()}
// Estimate the simple OLS line on the same transformed outcome as the chart.
function linearFit(sample){
 const n=sample.length;
 const meanX=sample.reduce((sum,p)=>sum+p.x,0)/n;
 const meanY=sample.reduce((sum,p)=>sum+Math.log1p(p.rate),0)/n;
 const sxx=sample.reduce((sum,p)=>sum+(p.x-meanX)**2,0);
 const sxy=sample.reduce((sum,p)=>sum+(p.x-meanX)*(Math.log1p(p.rate)-meanY),0);
 const slope=sxy/sxx, intercept=meanY-slope*meanX;
 const sst=sample.reduce((sum,p)=>sum+(Math.log1p(p.rate)-meanY)**2,0);
 const ssr=sample.reduce((sum,p)=>sum+(Math.log1p(p.rate)-intercept-slope*p.x)**2,0);
 return {intercept,slope,r2:1-ssr/sst};
}
function render(){
 const sub=points.filter(p=>p.period===period);
 svg.replaceChildren();
 for(let y=0;y<=6;y++){node('line',{x1:left,x2:right,y1:py(y),y2:py(y),stroke:'#d8dfdf'});node('text',{x:left-9,y:py(y)+4,'text-anchor':'end'},y)}
 for(let x=-3;x<=2;x++){node('line',{x1:px(x),x2:px(x),y1:top,y2:bottom,stroke:'#edf0ee'});node('text',{x:px(x),y:bottom+19,'text-anchor':'middle'},x)}
 node('path',{d:`M${left} ${top}V${bottom}H${right}`,fill:'none',stroke:'#52636a'});
 node('text',{x:(left+right)/2,y:371,'text-anchor':'middle',class:'axis-label'},'Home-country corruption index (higher = worse)');
 node('text',{transform:'translate(18 172) rotate(-90)','text-anchor':'middle',class:'axis-label'},'Log(1 + annual violations per diplomat)');
 const [a,b,c]=fits[period],lo=Math.min(...sub.map(p=>p.x)),hi=Math.max(...sub.map(p=>p.x));
 const path=Array.from({length:101},(_,i)=>{const x=lo+(hi-lo)*i/100;return (i?'L':'M')+px(x)+' '+py(a*x*x+b*x+c)}).join(' ');
 if(showQuadratic)node('path',{d:path,fill:'none',stroke:'#34816a','stroke-width':2.5});
 const fit=linearFit(sub);
 if(showOLS)node('path',{d:'M'+px(lo)+' '+py(fit.intercept+fit.slope*lo)+' L'+px(hi)+' '+py(fit.intercept+fit.slope*hi),fill:'none',stroke:'#8c4d91','stroke-width':3,'stroke-dasharray':'7 4','pointer-events':'none'});
 el('olsStats').hidden=!showOLS;
 el('olsStats').textContent='Linear OLS: intercept '+fit.intercept.toFixed(3)+' · slope '+fit.slope.toFixed(3)+' · R² '+fit.r2.toFixed(3)+'. A one-unit higher corruption index is associated with '+fit.slope.toFixed(3)+' higher log(1 + annual violations per diplomat).';
 el('olsKey').hidden=!showOLS;el('quadraticKey').hidden=!showQuadratic;
 for(const [id,on] of [['olsToggle',showOLS],['quadraticToggle',showQuadratic]]){el(id).classList.toggle('active',on);el(id).setAttribute('aria-pressed',String(on));}
 const ordered=[...sub.filter(p=>p.name!==selected),...sub.filter(p=>p.name===selected)];
 ordered.forEach(p=>{
 const active=p.name===selected;
 const e=node('circle',{cx:px(p.x),cy:py(Math.log1p(p.rate)),r:active?6:3.5,fill:active?'#b44141':'#648798',opacity:active?1:.72,stroke:active?'#142b38':'none',class:'chart-point',tabindex:0,role:'button','aria-label':p.name+': '+p.rate.toFixed(2)+' annual violations per diplomat'});
 const title=document.createElementNS(ns,'title');title.textContent=p.name+' · '+p.rate.toFixed(2);e.appendChild(title);
 e.addEventListener('click',()=>select(p.name));e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();select(p.name)}});
 });
 el('chartCount').textContent=sub.length;
 const mean=sub.reduce((a,p)=>a+p.rate,0)/sub.length;
 el('chartMean').textContent=mean.toFixed(2);
 const p=sub.find(q=>q.name===selected);
 el('chartSelection').textContent=p?p.name+': corruption index '+p.x.toFixed(2)+'; annual unpaid violations per diplomat: '+p.rate.toFixed(2)+'.':'Tap a point or choose a country to view its values.';
 const pre=points.filter(p=>p.period==='pre'),post=points.filter(p=>p.period==='post');
 const avg=a=>a.reduce((s,p)=>s+p.rate,0)/a.length;
 const drop=100*(1-avg(post)/avg(pre));
 el('chartInterpretation').textContent=(period==='pre'?'Before enforcement, countries with higher corruption scores generally had more unpaid tickets.':'After enforcement, the points cluster much closer to zero, although the relationship remains visible.')+' Across the 149-country sample, mean annual violations per diplomat fell by '+drop.toFixed(1)+'% (unweighted country means).';
 document.querySelectorAll('[data-chart-period]').forEach(b=>{const active=b.dataset.chartPeriod===period;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
}
el('olsToggle').addEventListener('click',()=>{showOLS=!showOLS;render()});
el('quadraticToggle').addEventListener('click',()=>{showQuadratic=!showQuadratic;render()});
picker.addEventListener('change',()=>select(picker.value));
document.querySelectorAll('[data-chart-period]').forEach(b=>b.addEventListener('click',()=>{period=b.dataset.chartPeriod;render()}));
render();
})();
