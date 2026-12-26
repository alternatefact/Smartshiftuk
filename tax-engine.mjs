/**
 * SmartShiftUK 2026/27 annual planning model.
 * Official thresholds: HMRC 2026/27 employer rates; NHSBSA, HSC and SPPA member tiers.
 * This estimates annual liabilities/annualised PAYE deductions, not payroll withholding.
 */
export const TAX_YEAR = Object.freeze({ label:'2026/27', start:'2026-04-06', end:'2027-04-05', personalAllowance:12570, taperStart:100000, taperEnd:125140, niPrimary:12570, niUpper:50270, niMain:.08, niAbove:.02 });
export const LOANS = Object.freeze({ none:{name:'None',threshold:0,rate:0}, plan1:{name:'Plan 1',threshold:26900,rate:.09},plan2:{name:'Plan 2',threshold:29385,rate:.09},plan4:{name:'Plan 4',threshold:33795,rate:.09},plan5:{name:'Plan 5',threshold:25000,rate:.09},postgrad:{name:'Postgraduate loan',threshold:21000,rate:.06} });
export const TAX_BANDS = Object.freeze({
  ewni:[{upTo:37700,rate:.20,name:'Basic rate'},{upTo:125140,rate:.40,name:'Higher rate'},{upTo:Infinity,rate:.45,name:'Additional rate'}],
  scotland:[{upTo:3967,rate:.19,name:'Starter rate'},{upTo:16956,rate:.20,name:'Basic rate'},{upTo:31092,rate:.21,name:'Intermediate rate'},{upTo:62430,rate:.42,name:'Higher rate'},{upTo:125140,rate:.45,name:'Advanced rate'},{upTo:Infinity,rate:.48,name:'Top rate'}]
});
export const PENSIONS=Object.freeze({
  nhs:{name:'NHS England & Wales', ceilings:[13259,28854,35155,52778,67668,Infinity],rates:[5.2,6.5,8.3,9.8,10.7,12.5]},
  hsc:{name:'HSC Northern Ireland',ceilings:[13259,28854,35155,52778,67668,Infinity],rates:[5.2,6.7,8.5,10,10.9,12.7]},
  sppaPrior:{name:'NHS Scotland – prior-year table',ceilings:[13330,27940,33062,41482,43502,52879,57223,80025,Infinity],rates:[5.7,6.4,7,8.7,9.8,10.5,11.2,11.6,12.7]},
  sppaNew:{name:'NHS Scotland – current-year annualised table',ceilings:[13330,28987,34302,43038,45134,54862,59369,83026,Infinity],rates:[5.7,6.4,7,8.7,9.8,10.5,11.2,11.6,12.7]}
});
export const positive=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
export const ratePct=v=>Math.min(20,positive(v))/100;
export function pensionRate(pensionablePay,scheme='nhs'){
  const t=PENSIONS[scheme];if(!t)return 0;
  const i=t.ceilings.findIndex(x=>positive(pensionablePay)<=x);
  return t.rates[i<0?t.rates.length-1:i];
}
export function personalAllowance(adjustedNetIncome){
  return Math.max(0,TAX_YEAR.personalAllowance-Math.max(0,positive(adjustedNetIncome)-TAX_YEAR.taperStart)/2);
}
export function annualIncomeTax(gross,pension=0,region='england'){
  const ani=Math.max(0,positive(gross)-positive(pension)),allowance=personalAllowance(ani),taxable=Math.max(0,ani-allowance);
  const bands=region==='scotland'?TAX_BANDS.scotland:TAX_BANDS.ewni;
  let tax=0,previous=0;for(const b of bands){if(taxable<=previous)break;tax+=(Math.min(taxable,b.upTo)-previous)*b.rate;previous=b.upTo;}
  return {tax,allowance,taxable,ani};
}
export function annualNI(pay){const g=positive(pay);return Math.max(0,Math.min(g,TAX_YEAR.niUpper)-TAX_YEAR.niPrimary)*TAX_YEAR.niMain+Math.max(0,g-TAX_YEAR.niUpper)*TAX_YEAR.niAbove;}
export function annualLoan(pay,plan='none',postgraduate=false){const g=positive(pay),l=LOANS[plan]||LOANS.none,pg=LOANS.postgrad;return {undergrad:Math.max(0,g-l.threshold)*l.rate,postgrad:postgraduate?Math.max(0,g-pg.threshold)*pg.rate:0};}
export function estimate(input,locumGrossOverride){
  const salary=positive(input.salary),locum=positive(locumGrossOverride??input.locumGross),other=positive(input.other);
  const mainPensionable=Math.min(salary,positive(input.salaryPensionable??salary));
  const pensionSalary=mainPensionable*ratePct(input.salaryPensionRate),pensionLocum=locum*ratePct(input.locumPensionRate);
  const pension=pensionSalary+pensionLocum,gross=salary+locum+other;
  const it=annualIncomeTax(gross,pension,input.region);
  // Different employers calculate Class 1 and PAYE loan deductions separately.
  const jobs=input.separateEmployers?[salary,locum,other]:[salary+locum,other];
  const ni=jobs.reduce((n,x)=>n+annualNI(x),0);
  const loans=jobs.reduce((v,x)=>{const l=annualLoan(x,input.loan,input.postgrad);return {undergrad:v.undergrad+l.undergrad,postgrad:v.postgrad+l.postgrad};},{undergrad:0,postgrad:0});
  const studentLoan=loans.undergrad+loans.postgrad;
  return {gross,salary,locum,other,pension,pensionSalary,pensionLocum,tax:it.tax,allowance:it.allowance,taxable:it.taxable,ani:it.ani,ni,studentLoan,loans,net:gross-it.tax-ni-studentLoan-pension};
}
export function marginalRate(ani,region='england'){
  const {tax:now}=annualIncomeTax(ani,0,region),{tax:next}=annualIncomeTax(ani+1,0,region);
  return Math.max(0,Math.round((next-now)*1000)/10);
}
export function taxBand(ani,region='england'){
  const a=positive(ani);if(a<12570)return {name:'Personal allowance',rate:0};
  if(a>=100000&&a<125140)return {name:'Allowance taper',rate:marginalRate(a,region)};
  const taxable=Math.max(0,a-personalAllowance(a)),bands=region==='scotland'?TAX_BANDS.scotland:TAX_BANDS.ewni;
  const b=bands.find(b=>taxable<b.upTo)||bands.at(-1);return {name:b.name,rate:marginalRate(a,region)};
}
export function nextThreshold(ani,region='england'){
  const cuts=region==='scotland'?[{at:12570,label:'Starter rate'},{at:16537,label:'Basic rate'},{at:29526,label:'Intermediate rate'},{at:43662,label:'Higher rate'},{at:75000,label:'Advanced rate'},{at:100000,label:'Personal allowance taper'},{at:125140,label:'Top rate'}]:
    [{at:12570,label:'Basic rate'},{at:50270,label:'Higher rate'},{at:100000,label:'Personal allowance taper'},{at:125140,label:'Additional rate'}];
  return cuts.find(x=>positive(ani)<x.at)||null;
}
export function headroomShifts(input,assumedLocumGross,perShift){
  const e=estimate(input,assumedLocumGross),next=nextThreshold(e.ani,input.region);
  const increment=positive(perShift)*(1-ratePct(input.locumPensionRate));
  if(!next)return {threshold:null,headroom:null,shifts:null};
  const headroom=Math.max(0,next.at-e.ani);
  return {threshold:next,headroom,shifts:increment>0?Math.floor((headroom+1e-8)/increment):null};
}
const DAY=24*60*60*1000;
export const PERIODS=Object.freeze(Array.from({length:12},(_,i)=>{
  const start=new Date(Date.UTC(2026,3+i,6)),end=new Date(Date.UTC(2026,4+i,6)-DAY);
  const fmt=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
  return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10),label:fmt(start)+' – '+fmt(end)};
}));
export function currentTaxPeriod(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const val=t=>parts.find(p=>p.type===t).value;
  const day=val('year')+'-'+val('month')+'-'+val('day');
  if(day<TAX_YEAR.start)return -1;if(day>TAX_YEAR.end)return 12;
  return PERIODS.findIndex(p=>day>=p.start&&day<=p.end);
}
export function projection(input,paidLocumGross,plannedCounts,perShift,current=currentTaxPeriod()){
  let running=positive(paidLocumGross),last=estimate(input,running);
  const rows=PERIODS.map((period,i)=>{
    const past=i<Math.max(0,current)||current===12;
    const count=past?0:Math.floor(positive(plannedCounts[i]));
    const gross=count*positive(perShift);running+=gross;
    const next=estimate(input,running),increment=next.net-last.net;last=next;
    return {...period,i,past,current:i===current,count,gross,net:increment,perShift:count?increment/count:0,projectedGross:next.gross,ani:next.ani,band:taxBand(next.ani,input.region)};
  });
  const final=estimate(input,running),baseline=estimate(input,paidLocumGross);
  return {rows,final,baseline,plannedGross:running-positive(paidLocumGross),plannedNet:final.net-baseline.net,plannedCount:rows.reduce((n,r)=>n+r.count,0)};
}
export function explainTaxCode(raw){
  const code=String(raw||'').trim().toUpperCase().replace(/\s/g,'');
  if(!code)return 'Optional. Your combined annual tax estimate uses tax-year rules, not a payslip code.';
  if(/(W1|M1|X)$/.test(code))return 'Non-cumulative / emergency code. Actual withholding depends on the pay period and year-to-date record.';
  const fixed={BR:'20% basic rate',D0:'40% higher rate',D1:'45% additional rate',SBR:'20% Scottish basic rate',SD0:'21% Scottish intermediate rate',SD1:'42% Scottish higher rate',SD2:'45% Scottish advanced rate',SD3:'48% Scottish top rate',CBR:'20% Welsh basic rate',CD0:'40% Welsh higher rate',CD1:'45% Welsh additional rate',NT:'No tax withholding', '0T':'No personal allowance','S0T':'No Scottish personal allowance','C0T':'No Welsh personal allowance'};
  if(fixed[code])return fixed[code]+' for that employment. It does not determine total annual income tax across jobs.';
  if(/^[SC]?K\d+$/.test(code))return 'K code: HMRC adds an amount to taxable pay. Actual deductions depend on payroll and the tax-code notice.';
  if(/^[SC]?\d+[LMNTP]$/.test(code))return 'A numbered allowance code for that employment. The prefix S or C indicates Scottish or Welsh rates. Check HMRC if anything differs.';
  return 'Code not recognised. Check your payslip and HMRC. The annual estimate is unchanged.';
}
