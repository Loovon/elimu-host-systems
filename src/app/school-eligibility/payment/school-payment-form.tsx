"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TSO_PACKAGES, type TsoPackage, type TsoPaymentPlan } from "@/lib/tso-packages";

type Details={domain:string;school_name:string;status:string;payment_plan?:{payment_plan:string;payment_preference:string;installment_amount:number;currency:string;package:string}|null};
const money=(value:number)=>new Intl.NumberFormat("en-KE",{style:"currency",currency:"KES",maximumFractionDigits:2}).format(value);

export function SchoolPaymentForm({reference}:{reference:string}) {
 const router=useRouter();
 const [details,setDetails]=useState<Details|null>(null);
 const [plan,setPlan]=useState<TsoPaymentPlan>("annual");
 const [preference,setPreference]=useState<"pay_now"|"arrange_later">("arrange_later");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  fetch(`/api/school-eligibility/applications?reference=${encodeURIComponent(reference)}`,{cache:"no-store"})
   .then(async r=>{const j=await r.json();if(!r.ok||!j.success)throw new Error(j.message||"Unable to load your saved application.");if(j.data.status==="submitted" && j.data.payment_plan?.payment_status==="paid")throw new Error("Your first instalment is already recorded as paid. Contact ElimuHost if you need to change your school details or billing schedule.");if(active){setDetails(j.data);if(j.data.payment_plan){if(["annual","termly","monthly"].includes(j.data.payment_plan.payment_plan))setPlan(j.data.payment_plan.payment_plan);if(["pay_now","arrange_later"].includes(j.data.payment_plan.payment_preference))setPreference(j.data.payment_plan.payment_preference);}}})
   .catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load application.");});
  return()=>{active=false};
 },[reference]);
 const pkg=(details?.payment_plan?.package||"growth") as TsoPackage;
 const amount=useMemo(()=>{const annual=TSO_PACKAGES[pkg]?.annual||50000;return plan==="annual"?annual:Math.round(annual/(plan==="termly"?3:12)*100)/100},[pkg,plan]);
 async function submit(){
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/school-eligibility/payment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({application_reference:reference,payment_plan:plan,payment_preference:preference})});
   const result=await response.json();
   if(!response.ok||!result.success)throw new Error(result.message||"Unable to save your payment choice.");
   if(result.data.authorization_url){window.location.assign(result.data.authorization_url);return;}
   router.push(`/school-eligibility/pending?reference=${encodeURIComponent(reference)}`);
  }catch(e){setError(e instanceof Error?e.message:"Unable to continue.");}
  finally{setBusy(false);}
 }
 const input:React.CSSProperties={width:"100%",padding:".8rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)",background:"var(--color-bg)",color:"var(--color-text)",font:"inherit"};
 if(error&&!details)return <div className="card" role="alert"><p>{error}</p><Link className="btn btn-secondary" href={`/school-eligibility?reference=${encodeURIComponent(reference)}`}>Return to application</Link></div>;
 if(!details)return <p role="status">Loading your saved school details…</p>;
 return <div>
  <div className="card" style={{marginBottom:"1rem"}}>
   <p style={{fontSize:"var(--text-xs)",color:"var(--color-muted)"}}>SCHOOL APPLICATION</p>
   <h2 style={{fontSize:"var(--text-lg)"}}>{details.school_name||"Your school"} · {details.domain}</h2>
   <p style={{margin:0,color:"var(--color-muted)"}}>Application reference: {reference}</p>
   <p style={{marginTop:".75rem",fontWeight:700}}>Elimu TSO {TSO_PACKAGES[pkg]?.name||"Growth"}</p>
   <p style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Package includes the ElimuCMS school website. No cPanel hosting account or domain registration is created at this step.</p>
  </div>
  <div className="card" style={{marginBottom:"1rem"}}>
   <h2 style={{fontSize:"var(--text-lg)"}}>1. Select billing schedule</h2>
   <label style={{display:"block",marginBottom:".75rem"}}><span style={{display:"block",fontWeight:600,marginBottom:".35rem"}}>How would your school like to pay?</span>
    <select value={plan} onChange={e=>setPlan(e.target.value as TsoPaymentPlan)} style={input}>
     <option value="annual">Annually — one payment per year</option>
     <option value="termly">Termly — 3 instalments per year</option>
     <option value="monthly">Monthly — 12 instalments per year</option>
    </select>
   </label>
   <div style={{padding:"1rem",borderRadius:"var(--radius-sm)",background:"var(--color-surface, var(--color-bg))"}}>
    <p style={{fontSize:"var(--text-xs)",color:"var(--color-muted)",marginBottom:".25rem"}}>AMOUNT DUE PER INSTALMENT</p>
    <p style={{fontSize:"var(--text-2xl)",fontWeight:800,margin:0}}>{money(amount)}</p>
    <p style={{fontSize:"var(--text-xs)",color:"var(--color-muted)",margin:".25rem 0 0"}}>KES · Excludes VAT · {plan==="annual"?"Annual payment":plan==="termly"?"Each of 3 termly instalments":"Each of 12 monthly instalments"}</p>
   </div>
  </div>
  <div className="card" style={{marginBottom:"1rem"}}>
   <h2 style={{fontSize:"var(--text-lg)"}}>2. Choose when to pay</h2>
   <label style={{display:"flex",gap:".75rem",alignItems:"flex-start",padding:"1rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)",marginBottom:".75rem",cursor:"pointer"}}>
    <input type="radio" name="payment-preference" checked={preference==="pay_now"} onChange={()=>setPreference("pay_now")} style={{marginTop:".25rem"}}/>
    <span><strong>Pay the first instalment now</strong><br/><span style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>A standalone WHMCS invoice will be created and checked before you are redirected to Paystack.</span></span>
   </label>
   <label style={{display:"flex",gap:".75rem",alignItems:"flex-start",padding:"1rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)",cursor:"pointer"}}>
    <input type="radio" name="payment-preference" checked={preference==="arrange_later"} onChange={()=>setPreference("arrange_later")} style={{marginTop:".25rem"}}/>
    <span><strong>Arrange payment with Elimu TSO</strong><br/><span style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Submit your application now. The TSO team will contact your school to arrange payment.</span></span>
   </label>
  </div>
  <div className="card" style={{marginBottom:"1rem"}}>
   <h2 style={{fontSize:"var(--text-lg)"}}>Before you submit</h2>
   <p style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Your eligibility review is separate from payment. Paying does not automatically approve your school or register the .sc.ke domain. Domain registration and school-site activation remain subject to review and the required KeNIC/operational approvals.</p>
  </div>
  {error&&<p role="alert" className="card">{error}</p>}
  <div style={{display:"flex",gap:".75rem",flexWrap:"wrap"}}>
   <Link className="btn btn-ghost" href={`/school-eligibility?reference=${encodeURIComponent(reference)}&domain=${encodeURIComponent(details.domain)}`}>Back to edit school details</Link>
   <button className="btn btn-primary" type="button" disabled={busy} onClick={submit}>{busy?"Submitting securely…":preference==="pay_now"?"Submit & continue to Paystack":"Submit application for review"}</button>
  </div>
 </div>;
}
