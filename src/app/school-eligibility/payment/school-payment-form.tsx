"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TSO_PACKAGES, type TsoPackage, type TsoPaymentPlan } from "@/lib/tso-packages";

type Details={domain:string;school_name:string;status:string;package?:string;payment_plan?:{payment_plan:string;payment_preference:string;installment_amount:number;currency:string;package:string}|null};
const money=(value:number)=>new Intl.NumberFormat("en-KE",{style:"currency",currency:"KES",minimumFractionDigits:0,maximumFractionDigits:0}).format(value);

export function SchoolPaymentForm({reference}:{reference:string}) {
 const router=useRouter();
 const [details,setDetails]=useState<Details|null>(null);
 const [plan,setPlan]=useState<TsoPaymentPlan>("annual");
 const [selectedPackage,setSelectedPackage]=useState<TsoPackage|"to_be_confirmed">("growth");
 const [changePackage,setChangePackage]=useState(false);
 const [paymentMethod,setPaymentMethod]=useState("not_available");
 const [payNowMethod,setPayNowMethod]=useState<"card"|"mobile_money">("card");
 const [paymentDetails,setPaymentDetails]=useState("");
 const [preference,setPreference]=useState<"pay_now"|"arrange_later">("arrange_later");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  fetch(`/api/school-eligibility/applications?reference=${encodeURIComponent(reference)}`,{cache:"no-store"})
   .then(async r=>{const j=await r.json();if(!r.ok||!j.success)throw new Error(j.message||"Unable to load your saved application.");if(j.data.status==="submitted" && j.data.payment_plan?.payment_status==="paid")throw new Error("Your first instalment is already recorded as paid. Contact ElimuHost if you need to change your school details or billing schedule.");if(active){setDetails(j.data);const savedPackage=j.data.payment_plan?.package||j.data.package;if(["core","growth","excellence","to_be_confirmed"].includes(savedPackage)){setSelectedPackage(savedPackage as TsoPackage|"to_be_confirmed");setChangePackage(false);}else{setSelectedPackage("to_be_confirmed");setChangePackage(true);}if(j.data.payment_plan){if(["annual","termly","monthly"].includes(j.data.payment_plan.payment_plan))setPlan(j.data.payment_plan.payment_plan);if(["pay_now","arrange_later"].includes(j.data.payment_plan.payment_preference))setPreference(j.data.payment_plan.payment_preference);}}})
   .catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load application.");});
  return()=>{active=false};
 },[reference]);
 const pkg=selectedPackage;
 const packageKnown=pkg!== "to_be_confirmed";
 const packageLabel=packageKnown?`Elimu TSO ${TSO_PACKAGES[pkg].name}`:"Elimu TSO package to be confirmed with the team";
 const amount=useMemo(()=>packageKnown? (plan==="annual"?TSO_PACKAGES[pkg].annual:Math.round((TSO_PACKAGES[pkg].annual/(plan==="termly"?3:12))/100)*100):null,[pkg,plan,packageKnown]);
 async function submit(){
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/school-eligibility/payment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({application_reference:reference,package:pkg,payment_plan:plan,payment_preference:preference,payment_method:preference==="arrange_later"?paymentMethod:payNowMethod,payment_details:preference==="arrange_later"?paymentDetails:""})});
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
   <p style={{marginTop:".75rem",fontWeight:700}}>{packageLabel}</p>
   <p style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Package includes the ElimuCMS school website. No cPanel hosting account or domain registration is created at this step.</p>
  </div>
  <div className="card" style={{marginBottom:"1rem"}}>
   <h2 style={{fontSize:"var(--text-lg)"}}>1. Your selected package</h2>
   <p style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Your original package selection is kept automatically. You only need to change it if your school wants a different package.</p>
   <label style={{display:"flex",gap:".6rem",alignItems:"center",marginBottom:".75rem"}}><input type="checkbox" checked={changePackage} onChange={e=>{setChangePackage(e.target.checked);if(!e.target.checked){const saved=details.payment_plan?.package||details.package;if(["core","growth","excellence","to_be_confirmed"].includes(saved||""))setSelectedPackage(saved as TsoPackage|"to_be_confirmed");}}}/> <span>I&apos;d like to change the selected package</span></label>
   {changePackage&&<label style={{display:"block",marginBottom:".75rem"}}><span style={{display:"block",fontWeight:600,marginBottom:".35rem"}}>Choose a different package</span>
    <select value={pkg} onChange={e=>{const value=e.target.value as TsoPackage|"to_be_confirmed";setSelectedPackage(value);if(value==="to_be_confirmed")setPreference("arrange_later");}} style={input}>
     <option value="core">Core — KSh 35,000/year</option>
     <option value="growth">Growth — KSh 50,000/year</option>
     <option value="excellence">Excellence — KSh 75,000/year</option>
     <option value="to_be_confirmed">I would like the Elimu TSO team to confirm my package</option>
    </select>
   </label>}
   <h2 style={{fontSize:"var(--text-lg)"}}>2. Select billing schedule</h2>
   <label style={{display:"block",marginBottom:".75rem"}}><span style={{display:"block",fontWeight:600,marginBottom:".35rem"}}>How would your school like to pay?</span>
    <select value={plan} onChange={e=>setPlan(e.target.value as TsoPaymentPlan)} style={input}>
     <option value="annual">Annually — one payment per year</option>
     <option value="termly">Termly — 3 instalments per year</option>
     <option value="monthly">Monthly — 12 instalments per year</option>
    </select>
   </label>
   <div style={{padding:"1rem",borderRadius:"var(--radius-sm)",background:"var(--color-surface, var(--color-bg))"}}>
    <p style={{fontSize:"var(--text-xs)",color:"var(--color-muted)",marginBottom:".25rem"}}>AMOUNT DUE PER INSTALMENT</p>
    <p style={{fontSize:"var(--text-2xl)",fontWeight:800,margin:0}}>{amount===null?"To be confirmed with Elimu TSO":money(amount)}</p>
    <p style={{fontSize:"var(--text-xs)",color:"var(--color-muted)",margin:".25rem 0 0"}}>KES · Excludes VAT · {plan==="annual"?"Annual payment":plan==="termly"?"Each of 3 termly instalments":"Each of 12 monthly instalments"}</p>
   </div>
  </div>
  <div className="card" style={{marginBottom:"1rem"}}>
   <h2 style={{fontSize:"var(--text-lg)"}}>3. Choose when to pay</h2>
   <label style={{display:"flex",gap:".75rem",alignItems:"flex-start",padding:"1rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)",marginBottom:".75rem",cursor:"pointer"}}>
    <input type="radio" name="payment-preference" checked={preference==="pay_now"} disabled={!packageKnown} onChange={()=>setPreference("pay_now")} style={{marginTop:".25rem"}}/>
    <span><strong>Pay the first instalment now</strong>{!packageKnown&&<span style={{display:"block",fontSize:"var(--text-xs)",color:"var(--color-muted)"}}>Select a package above to enable online payment.</span>}<br/><span style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>A standalone WHMCS invoice will be created and checked before you are redirected to Paystack.</span></span>
   </label>
   <label style={{display:"flex",gap:".75rem",alignItems:"flex-start",padding:"1rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)",cursor:"pointer"}}>
    <input type="radio" name="payment-preference" checked={preference==="arrange_later"} onChange={()=>setPreference("arrange_later")} style={{marginTop:".25rem"}}/>
    <span><strong>Arrange payment with Elimu TSO</strong><br/><span style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Submit your application now. The TSO team will contact your school to arrange payment.</span></span>
   </label>
   {preference==="pay_now"&&<div style={{marginTop:"1rem",padding:"1rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)"}}>
    <h3 style={{fontSize:"var(--text-base)",marginTop:0}}>Choose a payment method</h3>
    <p style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Choose how you would like to pay on the secure Paystack checkout page. Only methods supported for this transaction will be offered.</p>
    <label style={{display:"flex",gap:".65rem",alignItems:"center",padding:".7rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)",marginBottom:".5rem",cursor:"pointer"}}><input type="radio" name="pay-now-method" checked={payNowMethod==="card"} onChange={()=>setPayNowMethod("card")}/><span><strong>Debit or credit card</strong><span style={{display:"block",fontSize:"var(--text-xs)",color:"var(--color-muted)"}}>Pay securely by card.</span></span></label>
    <label style={{display:"flex",gap:".65rem",alignItems:"center",padding:".7rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)",cursor:"pointer"}}><input type="radio" name="pay-now-method" checked={payNowMethod==="mobile_money"} onChange={()=>setPayNowMethod("mobile_money")}/><span><strong>Mobile money</strong><span style={{display:"block",fontSize:"var(--text-xs)",color:"var(--color-muted)"}}>Use mobile money where supported by Paystack for this transaction.</span></span></label>
   </div>}
   {preference==="arrange_later"&&<div style={{marginTop:"1rem",padding:"1rem",border:"1px solid var(--color-border)",borderRadius:"var(--radius-sm)"}}>
    <h3 style={{fontSize:"var(--text-base)",marginTop:0}}>Payment method or details (optional)</h3>
    <p style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Tell the Elimu TSO team how your school would prefer to pay. If your preferred method is not listed or no option is currently available, choose that and describe your preferred arrangement.</p>
    <label style={{display:"block",marginBottom:".75rem"}}><span style={{display:"block",fontWeight:600,marginBottom:".35rem"}}>Preferred payment method</span><select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)} style={input}><option value="not_available">No suitable payment option / discuss with team</option><option value="mpesa">M-Pesa</option><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option><option value="cash">Cash / in-person</option><option value="other">Other</option></select></label>
    <label style={{display:"block"}}><span style={{display:"block",fontWeight:600,marginBottom:".35rem"}}>Payment instructions or preferred details</span><textarea value={paymentDetails} onChange={e=>setPaymentDetails(e.target.value)} maxLength={1500} rows={3} placeholder="E.g. the payment method your school prefers, payer/contact details, or a suitable time for the team to call." style={input}/></label>
   </div>}
  </div>
  <div className="card" style={{marginBottom:"1rem"}}>
   <h2 style={{fontSize:"var(--text-lg)"}}>Before you submit</h2>
   <p style={{fontSize:"var(--text-sm)",color:"var(--color-muted)"}}>Your eligibility review is separate from payment. Paying does not automatically approve your school or register the .sc.ke domain. Domain registration and school-site activation remain subject to review and the required KeNIC/operational approvals.</p>
  </div>
  {error&&<p role="alert" className="card">{error}</p>}
  <div style={{display:"flex",gap:".75rem",flexWrap:"wrap"}}>
   <Link className="btn btn-ghost" href={`/school-eligibility?reference=${encodeURIComponent(reference)}&domain=${encodeURIComponent(details.domain)}`}>Back to edit school details</Link>
   <button className="btn btn-primary" type="button" disabled={busy} onClick={submit}>{busy?"Submitting securely…":preference==="pay_now"?"Submit & continue to secure checkout":"Submit application for Elimu TSO review"}</button>
  </div>
 </div>;
}
