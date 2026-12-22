import { NextResponse } from "next/server";
import { bridgePost } from "@/lib/whmcs/client";
import { getSession } from "@/lib/whmcs/session";
import { createInvoice, getInvoice, getClientsDetails, createPaystackPayment } from "@/lib/whmcs/actions";
import { initializePaystackTransaction } from "@/lib/paystack";
import { randomUUID } from "node:crypto";
import { TSO_PACKAGES, isTsoPackage, isTsoPaymentPlan, type TsoPaymentPlan } from "@/lib/tso-packages";
function reply(status: number, body: Record<string, unknown>) { return NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}}); }
function subunits(value: unknown): number { const amount=Number(String(value??"").replace(/,/g,"")); return Number.isFinite(amount)?Math.round(amount*100):-1; }
function installmentAmount(pkg:keyof typeof TSO_PACKAGES,plan:TsoPaymentPlan):number { const annual=TSO_PACKAGES[pkg].annual; return plan==="annual"?annual:Math.round((annual/(plan==="termly"?3:12))*100)/100; }
export async function POST(request:Request) {
 const session=await getSession();
 if(!session||!Number.isSafeInteger(session.clientId)||session.clientId<=0)return reply(401,{success:false,message:"Please sign in to continue."});
 let body:Record<string,unknown>; try{body=await request.json() as Record<string,unknown>}catch{return reply(400,{success:false,message:"Invalid payment selection."})}
 const applicationReference=typeof body.application_reference==="string"?body.application_reference.trim():"";
 const paymentPlan=body.payment_plan, paymentPreference=body.payment_preference;
 if(!/^ELU-[A-F0-9]{16}$/.test(applicationReference)||!isTsoPaymentPlan(paymentPlan)||!["pay_now","arrange_later"].includes(String(paymentPreference)))return reply(400,{success:false,message:"Choose a valid payment plan and payment preference."});
 const saved=await bridgePost<{package:string;invoice_id:number|null}>("GetSchoolEligibilityPaymentPlan",{client_id:session.clientId,application_reference:applicationReference});
 if(!saved.success||!isTsoPackage(saved.data.package))return reply(404,{success:false,message:"The saved school application or TSO package could not be found."});
 const schoolPackage=saved.data.package, planAmount=installmentAmount(schoolPackage,paymentPlan);
 const savePlan=await bridgePost<{saved:boolean}>("SaveSchoolEligibilityPaymentPlan",{client_id:session.clientId,application_reference:applicationReference,package:schoolPackage,payment_plan:paymentPlan,payment_preference:paymentPreference,installment_amount:planAmount,currency:"KES"});
 if(!savePlan.success||savePlan.data.saved!==true)return reply(409,{success:false,message:"The payment plan could not be saved. Please contact ElimuHost support with your application reference."});
  // An application without uploaded files is still a valid submission.
  // Any evidence can be requested by the review team during assessment.
  const finalised = await bridgePost<FinalizeApplicationData>(
    "FinalizeSchoolEligibilityApplication",
    {
      client_id: session.clientId,
      application_reference: applicationReference,
    }
  );

  if (!finalised.success || finalised.data.status !== "submitted") {
    return reply(502, {
      success: false,
      message: "Your documents were stored securely, but the application could not be submitted for review. Please contact ElimuHost support with your application reference.",
      data: { application_reference: applicationReference, status: "draft" },
    });
  }

  return reply(201, {
    success: true,
    message: authorizationUrl
      ? "Your school application has been submitted. Continue to Paystack to complete your first instalment."
      : "Your school eligibility application and payment preference have been submitted for review.",
    data: {
      application_reference: applicationReference,
      status: finalised.data.status,
      payment_status: paymentStatus,
      notification_status: notification.success && notification.data.sent ? "sent" : "pending",
      ...(authorizationUrl ? { authorization_url: authorizationUrl } : {}),
    },
  });
}
