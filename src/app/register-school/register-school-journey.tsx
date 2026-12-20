"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {validateDomain} from "@/lib/domain-validation";
type Sector="public"|"private";
const packages=[{id:"core",name:"Core",price:"KSh 35,000"},{id:"growth",name:"Growth",price:"KSh 50,000"},{id:"excellence",name:"Excellence",price:"KSh 75,000"}];
export function RegisterSchoolJourney({searchParams}:{searchParams:Promise<{sector?:string;package?:string}>}){
 const [sector,setSector]=useState<Sector>("public"),[pkg,setPkg]=useState("growth"),[domain,setDomain]=useState(""),[error,setError]=useState("");
 const [initial,setInitial]=useState(false);
 // Query values are read by the server wrapper through a promise; keep the UI defaults stable
 void searchParams; void initial; void setInitial;
 const router=useRouter();
 function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const checked=validateDomain(domain,".sc.ke");if(!checked.valid){setError(checked.error||"Enter a valid school domain.");return;}setError("");const target="/school-eligibility?domain="+encodeURIComponent(checked.normalised)+"&sector="+sector+"&package="+pkg;router.push(target);}
 return <section className="section" style={{background:"var(--color-bg)"}}><div className="container" style={{maxWidth:820}}>
  <span className="eyebrow">Your school's digital home starts here</span><h1 style={{fontSize:"clamp(2.5rem,6vw,4rem)",lineHeight:1,marginBottom:".75rem"}}>Let's bring your school <em style={{color:"#A98235"}}>online.</em></h1>
  <p style={{color:"var(--color-muted)",maxWidth:650,marginBottom:"2rem"}}>Choose your school category and package, then tell us the .sc.ke address you would like to use. Our team will guide the eligibility review and next steps.</p>
  <form onSubmit={submit} className="card" style={{padding:"clamp(1.25rem,4vw,2.25rem)",display:"grid",gap:"1.5rem"}}>
   <fieldset style={{border:0,padding:0,margin:0}}><legend style={{fontWeight:700,marginBottom:".75rem"}}>1. Your school</legend><div className="sector-switch-wrap" style={{alignItems:"flex-start",margin:0}}><div className={`sector-switch ${sector}`} role="group" aria-label="School category"><span className="sector-switch-indicator"/><button type="button" aria-pressed={sector==="public"} onClick={()=>setSector("public")}>Public school</button><button type="button" aria-pressed={sector==="private"} onClick={()=>setSector("private")}>Private school</button></div></div></fieldset>
   <fieldset style={{border:0,padding:0,margin:0}}><legend style={{fontWeight:700,marginBottom:".75rem"}}>2. Choose your package</legend><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:".75rem"}}>{packages.map(item=><button key={item.id} type="button" onClick={()=>setPkg(item.id)} aria-pressed={pkg===item.id} style={{textAlign:"left",padding:"1rem",borderRadius:12,border:pkg===item.id?"2px solid var(--color-gold)":"1px solid var(--color-border)",background:pkg===item.id?"color-mix(in srgb,var(--color-gold) 10%,var(--color-card))":"var(--color-card)",color:"var(--color-text)"}}><strong style={{display:"block",fontFamily:"var(--font-display)",fontSize:"1.5rem"}}>{item.name}</strong><span style={{fontSize:".85rem"}}>{item.price}<small>/year</small></span>{pkg===item.id&&<span style={{display:"block",fontSize:".7rem",fontWeight:700,marginTop:".5rem",color:"var(--color-primary)"}}>SELECTED ✓</span>}</button>)}</div><p style={{fontSize:".75rem",color:"var(--color-muted)",marginTop:".6rem"}}>Prices exclude VAT. Your .sc.ke address and annual renewal are included.</p></fieldset>
   <fieldset style={{border:0,padding:0,margin:0}}><legend style={{fontWeight:700,marginBottom:".75rem"}}>3. Your preferred school web address</legend><label htmlFor="school-domain" className="form-label">School name for your address</label><div style={{display:"flex",alignItems:"stretch",gap:0}}><input id="school-domain" className="form-input" value={domain} onChange={e=>setDomain(e.target.value)} placeholder="your-school" autoCapitalize="none" autoComplete="off" style={{borderRadius:"10px 0 0 10px",minWidth:0}}/><span style={{display:"flex",alignItems:"center",padding:"0 .9rem",border:"1px solid var(--color-border)",borderLeft:0,borderRadius:"0 10px 10px 0",background:"var(--color-bg)",fontWeight:600}}>.sc.ke</span></div>{error&&<p role="alert" className="form-error">{error}</p>}<p style={{fontSize:".75rem",color:"var(--color-muted)",marginTop:".5rem"}}>The address will be checked as part of the review process. Enter the name only, without spaces.</p></fieldset>
   <button className="btn btn-primary" type="submit" style={{justifyContent:"center"}}>Continue to school details <span aria-hidden="true">→</span></button>
  </form>
  <p style={{fontSize:".85rem",color:"var(--color-muted)",marginTop:"1rem",textAlign:"center"}}>Already have an ElimuHost account? <a href="/login">Sign in</a></p>
 </div></section>;
}
