;(()=>{
const models = REGRESSION_MODELS;
const el=id=>document.getElementById(id);
const fmt=n=>n.toFixed(3);
function render(id){
 const m=models.find(x=>x.id===id);if(!m)return;
 document.querySelectorAll('[data-model]').forEach(b=>{const active=b.dataset.model===id;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
 el('regModelTitle').textContent=m.label;el('regDescription').textContent=m.desc;el('regReference').textContent="Paper reference: "+m.reference;
 el('regMethod').textContent=m.method;el('regN').textContent=m.n+' observations · 149 countries';el('regFit').textContent=m.fitLabel+': '+(m.fitLabel==='R²'?m.fit.toFixed(3):m.fit.toFixed(2));el('regOutcome').textContent='Outcome: '+m.outcome;
 el('regRows').innerHTML=m.rows.map(([name,b,se])=>'<tr class="'+(['Corruption index','After enforcement'].includes(name)?'emphasis':'')+'"><th scope="row">'+name+'</th><td>'+fmt(b)+'</td><td>'+fmt(se)+'</td><td>['+fmt(b-1.96*se)+', '+fmt(b+1.96*se)+']</td></tr>').join('');
 const c=m.rows[1][1],p=m.rows[2][1];el('regCorruption').textContent=fmt(c);el('regEnforcement').textContent=fmt(p);
 if(m.method==='Negative binomial'){
  el('regCorruptionComparison').textContent='Baseline (1): 0.480 · change '+(c-.480>=0?'+':'')+fmt(c-.480);
  el('regEnforcementComparison').textContent='Baseline (1): −4.411';
  el('regInterpretation').textContent='A one-unit increase in the corruption index is associated with '+(100*Math.expm1(c)).toFixed(1)+'% more expected unpaid tickets'+(id==='nb5'?' before enforcement':'')+'. The enforcement coefficient implies '+(100*(1-Math.exp(p))).toFixed(1)+'% fewer expected unpaid tickets'+(id==='nb5'?' at a corruption index of zero':'')+', holding other included variables fixed. This is an association, not proof of causality.';
 }else{
  el('regCorruptionComparison').textContent='Different outcome scale; do not compare directly with baseline.';
  el('regEnforcementComparison').textContent='Negative association after enforcement.';
  el('regInterpretation').textContent=id==='ols6'?'A one-unit increase in corruption is associated with '+c.toFixed(1)+' additional unpaid tickets, while the post-enforcement period is associated with '+Math.abs(p).toFixed(1)+' fewer tickets, all else equal. The observation periods differ in length.':'A one-unit increase in corruption is associated with '+fmt(c)+' higher log(1 + annualized unpaid tickets); enforcement is associated with a '+fmt(Math.abs(p))+' lower log outcome, holding other included variables fixed.';
 }
}
document.querySelectorAll('[data-model]').forEach(b=>b.addEventListener('click',()=>render(b.dataset.model)));render('nb1');
})();
