import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getSession } from "@/lib/whmcs/session";
import { TSO_PACKAGES, type TsoPackage } from "@/lib/tso-packages";
import { SchoolPaymentForm } from "./school-payment-form";

export const metadata = {
  title: "TSO Payment Options | ElimuHost",
  description: "Choose the payment schedule for your Elimu TSO school package.",
};
type Props = { searchParams: Promise<{ reference?: string }> };

async function PaymentContent({searchParams}:Props) {
  const session=await getSession();
  if(!session) redirect("/login?next=%2Fschool-eligibility%2Fpayment");
  const {reference=""}=await searchParams;
  if(!/^ELU-[A-F0-9]{16}$/.test(reference)) redirect("/school-eligibility");
  return <>
    <Header/>
    <main id="main-content" className="section" style={{backgroundColor:"var(--color-bg)"}}>
      <div className="container" style={{maxWidth:760}}>
        <p style={{color:"var(--color-muted)",fontSize:"var(--text-xs)"}}>ELIMU TSO · STEP 2 OF 2</p>
        <h1 style={{marginBottom:".5rem"}}>Choose your payment arrangement</h1>
        <p style={{color:"var(--color-muted)",marginBottom:"1.5rem"}}>Your school details and supporting documents have been saved. Select a billing schedule and decide whether to pay the first instalment now or arrange payment with the Elimu TSO team.</p>
        <SchoolPaymentForm reference={reference}/>
      </div>
    </main>
    <Footer/>
  </>;
}
function Fallback(){return <main className="section"><div className="container">Loading payment options…</div></main>}
export default function SchoolPaymentPage(props:Props){return <Suspense fallback={<Fallback/>}><PaymentContent searchParams={props.searchParams}/></Suspense>}
