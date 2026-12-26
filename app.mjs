import {estimate,projection,headroomShifts,taxBand,currentTaxPeriod,pensionRate,explainTaxCode,positive,PERIODS} from './tax-engine.mjs';
const $=id=>document.getElementById(id), form=$('calculatorForm'), radio=n=>form.querySelector('[name="'+n+'"]:checked').value;
const money=v=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(v);
const num=id=>positive($(id).value), set=(id,v)=>$(id).textContent=v;
const shiftKinds=['longday','shortday','late','night'];
const doctors=[['FY1',41226],['FY2',47610],['CT1–2 / ST1–2',55355],['CT3 / ST3',67325],['CT4–5 / ST4–5',67998],['ST6',76582],['ST7–8',77348],['Specialty doctor (entry)',63696],['Specialty doctor (3 years)',73383],['Specialty doctor (6 years)',81804],['Specialty doctor (9 years)',90548],['Specialty doctor (12 years)',102689],['Consultant (entry)',113565],['Salaried GP (range minimum)',78699]];
const bands=Object.entries({'Band 1':25272,'Band 2':25272,'Band 3':25760,'Band 4':28392,'Band 5':32073,'Band 6':39959,'Band 7':49387,'Band 8a':57528,'Band 8b':66582,'Band 8c':79504,'Band 8d':94356,'Band 9':112782});
const roleRates={doctor:45,nurse:25,hca:15,ahp:27};
let autoSalary=true,autoRate=true,autoPension=true,example=true;
const current=currentTaxPeriod(),first=Math.max(0,current),remaining=Math.max(0,12-first);
let plans=Array.from({length:12},(_,i)=>i>=first?num('futureShifts'):0);
$('taxYearNotice').hidden=current>=0&&current<12;
set('periodNote',remaining+' tax month'+(remaining===1?'':'s')+' remaining (including current month if applicable). Edit individual months in the results.');
function populateGrades(){
 const role=radio('role'), list=role==='doctor'?doctors:bands;
 $('grade').replaceChildren(...list.map(([label,value])=>new Option(label,String(value))),new Option('Other / enter own salary','custom'));
 $('grade').selectedIndex=role==='doctor'?1:role==='hca'?1:4;
}
function applySalary(){
 if(autoSalary)$('salary').value=$('region').value==='england'&&$('grade').value!=='custom'?$('grade').value:'';
 set('gradeNote',$('region').value==='england'?'England 2026/27 entry/basic salary examples. Replace with your actual part-time or full-time annual salary.':'Enter your actual annual salary. Automatic examples cover England only.');
 pensionSuggestion();
}
function pensionSuggestion(){
 const pay=$('pensionableSalary').value===''?num('salary')+num('enhancements'):num('pensionableSalary'), scheme=$('pensionScheme').value;
 const r=pensionRate(pay,scheme);set('pensionSuggestion',scheme==='manual'?'Enter your actual rate.':'Suggested tier for '+money(pay)+' pensionable pay: '+r+'%. Check your payslip.');
 if(autoPension&&scheme!=='manual')$('salaryPensionRate').value=r;
}
function mode(){
 const c=radio('contract'), bank=c!=='salonly', salary=c!=='bank';
 for(const id of ['salaryFields','pensionSalaryFields'])$(id).hidden=!salary;
 for(const id of ['locumFields','pensionLocumFields','futurePlanField','nextShiftCard','plannerCard','milestoneCard'])$(id).hidden=!bank;
 $('employerField').hidden=c!=='salaried';
}
function paid(){
 let count=0,hours=0;
 for(const k of shiftKinds){const n=Math.floor(num('count-'+k));count+=n;hours+=n*num('hours-'+k);}
 let total=hours*num('rate');
 set('shiftSummary',count+' shift'+(count===1?'':'s')+' · '+hours.toLocaleString('en-GB')+' paid hours');
 set('shiftGross',money(total));
 return $('actualLocum').value===''?total:num('actualLocum');
}
function uniform(){
 const n=Math.min(40,Math.floor(num('futureShifts')));$('futureShifts').value=n;plans=plans.map((_,i)=>i>=first?n:0);
}
function markEdited(){example=false;set('estimateBadge','UPDATE ESTIMATE');}
function validate(){
 for(const el of form.querySelectorAll('input[type=number]')){
 if(el.closest('[hidden]'))continue;
 if(el.value!==''&&!el.checkValidity())return 'Check the value for '+(el.getAttribute('aria-label')||el.id.replace(/[-]/g,' '))+'.';
 }
 if(radio('contract')!=='bank'&&$('salary').value==='')return 'Enter your contracted annual basic salary.';
 if(radio('contract')!=='salonly'&&(num('rate')<=0||num('plannedHours')<.5))return 'Enter an hourly rate and paid hours greater than zero.';
 return '';
}
function run(){
 const error=validate();$('formError').hidden=!error;set('formError',error);if(error)return false;
 const c=radio('contract'), sal=c!=='bank', bank=c!=='salonly', salary=sal?num('salary')+num('enhancements'):0;
 const input={salary,other:num('other'),salaryPensionable:sal?($('pensionableSalary').value===''?salary:num('pensionableSalary')):0,salaryPensionRate:sal?num('salaryPensionRate'):0,locumPensionRate:bank?num('locumPensionRate'):0,region:$('region').value,separateEmployers:c==='salaried'&&radio('employer')==='separate',loan:$('studentLoan').value,postgrad:$('postgrad').checked};
 const paidGross=bank?paid():0,perShift=bank?num('rate')*num('plannedHours'):0;
 const p=projection(input,paidGross,bank?plans:Array(12).fill(0),perShift,current), e=p.final;
 set('estimateBadge',example?'EXAMPLE':'YOUR PLAN');set('annualNet',money(e.net));set('annualGross',money(e.gross)+' gross');set('monthlyNet',money(e.net/12));set('keepPct',e.gross?(e.net/e.gross*100).toFixed(1)+'%':'—');
 const segments=[['Take-home',e.net,'#a5cfac'],['Tax',e.tax,'#dfc17e'],['NI',e.ni,'#91aec2'],['Pension',e.pension,'#bca2c7'],['Loan',e.studentLoan,'#e49a83']];
 $('breakdownBar').replaceChildren();$('breakdownLegend').replaceChildren();
 for(const [label,value,color] of segments){let bar=document.createElement('div');bar.style.width=(e.gross?value/e.gross*100:0)+'%';bar.style.background=color;$('breakdownBar').append(bar);let s=document.createElement('span'),i=document.createElement('i');i.style.background=color;s.append(i,document.createTextNode(label));$('breakdownLegend').append(s);}
 set('taxAmount',money(e.tax));set('niAmount',money(e.ni));set('pensionAmount',money(e.pension));set('studentAmount',money(e.studentLoan));set('totalDeductions',money(e.gross-e.net));
 set('deductionNote','Estimated adjusted net income '+money(e.ani)+'; personal allowance '+money(e.allowance)+'. NI and loans use annualised '+(input.separateEmployers?'separate-employer':'payroll')+' thresholds; actual deductions can differ.');
 if(!bank)return true;
 const next=estimate(input,e.locum+perShift),delta=next.net-e.net,head=headroomShifts(input,e.locum,perShift),band=taxBand(e.ani,input.region);
 set('bandTag',band.name+' · '+band.rate+'%');set('nextShiftNet',money(delta));set('nextShiftGross',money(perShift)+' gross · '+(100*delta/perShift).toFixed(1)+'% retained');
 set('thresholdLabel',head.threshold?'Before '+head.threshold.label.toLowerCase():'Next tax threshold');
 set('headroomShifts',head.threshold?head.shifts+' shift'+(head.shifts===1?'':'s'):'No higher band');
 set('headroomText',head.threshold?money(head.headroom)+' adjusted-income headroom':'You are already in the highest tax band.');
 set('insightText',head.threshold&&head.shifts===0?'Your next shift may cross a threshold. Only the affected portion is taxed at the increased marginal rate.':'Your next shift is estimated to add '+money(delta)+' to take-home after incremental deductions. Amounts vary with payroll timing.');
 set('plannedCount',p.plannedCount+' planned shifts');
 $('plannerBody').innerHTML=p.rows.map(r=>'<tr'+(r.current?' class="current-month"':'')+'><td>'+r.label+(r.current?' <small>Now</small>':'')+'</td><td>'+(r.past?'—':'<input aria-label="Shifts for '+r.label+'" type="number" min="0" max="999" step="1" data-month="'+r.i+'" value="'+r.count+'">')+'</td><td>'+money(r.gross)+'</td><td>'+money(r.net)+'</td><td>'+money(estimate(input,r.projectedGross-salary-input.other).net)+'</td></tr>').join('');
 const milestones=[0,1,4,8,12];if(head.shifts!==null&&head.shifts<=2000)milestones.push(head.shifts,head.shifts+1);
 $('milestoneBody').innerHTML=[...new Set(milestones)].sort((a,b)=>a-b).map(n=>{const z=estimate(input,e.locum+n*perShift);return '<tr><td>'+n+(n===0?' (base)':'')+'</td><td>'+money(n*perShift)+'</td><td>'+money(z.net-e.net)+'</td><td>'+money(z.net)+'</td></tr>'}).join('');
 return true;
}
form.addEventListener('input',e=>{
 const id=e.target.id;if(id==='salary')autoSalary=false;if(id==='rate')autoRate=false;if(id==='salaryPensionRate')autoPension=false;
 if(['salary','enhancements','pensionableSalary'].includes(id))pensionSuggestion();if(id==='taxCode'){set('taxCodeHint',explainTaxCode(e.target.value));return;}
 if(id==='futureShifts')uniform();paid();markEdited();
});
form.addEventListener('change',e=>{
 const el=e.target;
 if(el.name==='role'){populateGrades();autoSalary=true;applySalary();if(autoRate)$('rate').value=roleRates[radio('role')];}
 if(el.id==='grade'){autoSalary=true;applySalary();}
 if(el.id==='region'){const scheme={england:'nhs',wales:'nhs',northernIreland:'hsc',scotland:'sppaNew'}[el.value];$('pensionScheme').value=scheme;applySalary();}
 if(el.id==='pensionScheme')pensionSuggestion();
 if(el.name==='contract')mode();
 paid();markEdited();
});
form.addEventListener('submit',e=>{e.preventDefault();example=false;if(run()&&window.innerWidth<841)$('results').scrollIntoView({behavior:'smooth',block:'start'});});
$('shiftList').addEventListener('click',e=>{const b=e.target.closest('[data-shift]');if(!b)return;const x=$('count-'+b.dataset.shift);x.value=Math.min(999,Math.max(0,Math.floor(num(x.id))+Number(b.dataset.delta)));paid();markEdited();});
for(const [id,d] of [['decreasePlan',-1],['increasePlan',1]])$(id).addEventListener('click',()=>{$('futureShifts').value=Math.max(0,Math.min(40,num('futureShifts')+d));uniform();markEdited();});
$('suggestPension').addEventListener('click',()=>{autoPension=true;pensionSuggestion();markEdited();});
$('plannerBody').addEventListener('change',e=>{if(e.target.dataset.month===undefined)return;plans[Number(e.target.dataset.month)]=Math.min(999,Math.floor(positive(e.target.value)));example=false;run();});
let consent=null;try{consent=localStorage.getItem('suk_cookie');}catch{}
function setConsent(v){try{localStorage.setItem('suk_cookie',v);}catch{}window.gtag?.('consent','update',{analytics_storage:v==='accepted'?'granted':'denied'});if(v==='accepted'&&location.protocol!=='file:'&&!document.getElementById('analyticsScript')){const script=document.createElement('script');script.id='analyticsScript';script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id=G-KWHP3N0PS5';document.head.append(script);window.gtag?.('js',new Date());window.gtag?.('config','G-KWHP3N0PS5');}$('cookieBanner').hidden=true;}
if(consent==='accepted')setConsent('accepted');else if(consent!=='declined')$('cookieBanner').hidden=false;
$('acceptCookies').addEventListener('click',()=>setConsent('accepted'));$('declineCookies').addEventListener('click',()=>setConsent('declined'));$('cookieSettings').addEventListener('click',()=>{$('cookieBanner').hidden=false;});
populateGrades();applySalary();mode();paid();run();
