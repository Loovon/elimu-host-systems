import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { bridgePost } from "@/lib/whmcs/client";
import { getSession } from "@/lib/whmcs/session";
import { createPaystackPayment, attachPaystackAuthorizationUrl, markPaystackPaymentForReconciliation } from "@/lib/whmcs/actions";
import { initializePaystackTransaction } from "@/lib/paystack";
import { isTsoPackage, isTsoPaymentPlan, tsoInstallmentAmount, type TsoPaymentPreference } from "@/lib/tso-packages";

type FinalizeData = { application_reference: string; status: string };
function reply(status:number, body:Record<string,unknown>) {
  return NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request) {
  const session=await getSession();
  if(!session||!Number.isSafeInteger(session.clientId)||session.clientId<=0)
    return reply(401,{success:false,message:"Please sign in to continue."});

  let body:Record<string,unknown>;
  try { body=await request.json() as Record<string,unknown>; }
  catch { return reply(400,{success:false,message:"Invalid payment selection."}); }

  const applicationReference=typeof body.application_reference==="string"?body.application_reference.trim():"";
  const requestedPackage=body.package;
  const paymentPlan=body.payment_plan;
  const paymentPreference=body.payment_preference;
  const paymentMethod=typeof body.payment_method==="string"?body.payment_method.trim():"";
  const paymentDetails=typeof body.payment_details==="string"?body.payment_details.trim():"";
  const packageToConfirm = requestedPackage === "to_be_confirmed";
  const schoolPackage = isTsoPackage(requestedPackage) ? requestedPackage : null;
  if(!/^ELU-[A-F0-9]{16}$/.test(applicationReference)||(!schoolPackage&&!packageToConfirm)||!isTsoPaymentPlan(paymentPlan)||
     (paymentPreference!=="pay_now"&&paymentPreference!=="arrange_later")||
     (packageToConfirm&&paymentPreference!=="arrange_later")||
     (paymentPreference==="arrange_later"&&(!["","not_available","mpesa","bank_transfer","cheque","cash","other"].includes(paymentMethod)||paymentDetails.length>1500))||
     (paymentPreference==="pay_now"&&(!["card","mobile_money"].includes(paymentMethod)||paymentDetails.length>0)))
    return reply(400,{success:false,message:"Choose a valid package, payment plan and payment preference."});
  const validatedPaymentPreference: TsoPaymentPreference = paymentPreference;

  const application=await bridgePost<{status:string;domain:string;package:string;school_email:string}>("GetSchoolEligibilityApplication",{
    client_id:session.clientId,application_reference:applicationReference
  });
  if(!application.success)return reply(404,{success:false,message:"The saved school application could not be found."});
  if(!["draft","submitted","more_information_required"].includes(application.data.status))
    return reply(409,{success:false,message:"This application cannot continue through payment in its current state."});

  

  // Older or previously submitted applications may predate the separate
  // payment-plan row. The authoritative package is already stored on the
  // eligibility application, so recover it there and create the missing plan.
  const planAmount=schoolPackage ? tsoInstallmentAmount(schoolPackage,paymentPlan) : 0;
  const saved=await bridgePost<{saved:boolean}>("SaveSchoolEligibilityPaymentPlan",{
    client_id:session.clientId,application_reference:applicationReference,package:schoolPackage || "to_be_confirmed",
    payment_plan:paymentPlan,payment_preference:validatedPaymentPreference,installment_amount:planAmount,currency:"KES",payment_method:paymentMethod,payment_details:paymentDetails
  });
  if(!saved.success||saved.data.saved!==true)
    return reply(409,{success:false,message:"We could not save your payment selection. Please contact ElimuHost support with your application reference."});

  let status=application.data.status;
  if(status!=="submitted") {
    const finalized=await bridgePost<FinalizeData>("FinalizeSchoolEligibilityApplication",{
      client_id:session.clientId,application_reference:applicationReference
    });
    if(!finalized.success||finalized.data.status!=="submitted")
      return reply(502,{success:false,message:"Your application is saved, but it could not be sent for review yet.",data:{application_reference:applicationReference,status:"draft"}});
    status="submitted";
  }

  // Arrange Payment is notified immediately. Pay Now is notified only after
  // Paystack verification and atomic payment completion.

  if(validatedPaymentPreference==="arrange_later" || packageToConfirm) {
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{
      client_id:session.clientId,application_reference:applicationReference
    });
    return reply(201,{success:true,message:packageToConfirm
      ?"Your application is submitted for review. The Elimu TSO team will contact your school to confirm the package and payment amount."
      :"Your application is submitted for review. The Elimu TSO team will contact you to arrange payment.",data:{
      application_reference:applicationReference,status,payment_status:"arrange_later",
      package_status:packageToConfirm?"to_be_confirmed":"confirmed",
      notification_status:notification.success&&notification.data.sent?"sent":"pending"
    }});
  }

  if(!schoolPackage) return reply(400,{success:false,message:"Please confirm your package before choosing online payment."});

  const amountSubunit=planAmount*100;
  if(!Number.isSafeInteger(amountSubunit)||amountSubunit<=0)
    return reply(422,{success:false,message:"The selected instalment amount is invalid."});

  const paymentReference=`EH-TSO-${session.clientId}-${randomUUID()}`;
  try {
    // Create the pending row in the established paystack_payments ledger
    // before contacting Paystack. TSO is a payment_type, not a second ledger.
    const ledger=await createPaystackPayment({
      reference:paymentReference,invoice_id:null,order_id:null,payment_type:"tso",
      client_id:session.clientId,amount_subunit:amountSubunit,currency:"KES",
      application_reference:applicationReference
    });
    if(!ledger.success||ledger.data.created!==true) throw new Error("TSO payment ledger insert failed");
    const initialized=await initializePaystackTransaction({
      email: application.data.school_email,
      amount:amountSubunit,currency:"KES",reference:paymentReference,
      channel:paymentMethod as "card"|"mobile_money",
      metadata:{clientId:session.clientId,applicationReference,paymentType:"tso",paymentReference,package:schoolPackage,paymentPlan}
    });
    if(initialized.reference!==paymentReference) throw new Error("Paystack reference mismatch");
    const attached=await attachPaystackAuthorizationUrl({
      reference:paymentReference,authorizationUrl:initialized.authorizationUrl
    });
    if(!attached.success||attached.data.attached!==true) throw new Error("Paystack authorization URL could not be attached to the TSO ledger");
    return reply(201,{success:true,message:"Your application is submitted. Continue to Paystack to pay the first instalment.",data:{
      application_reference:applicationReference,status,payment_status:"pending",
      notification_status:"pending",authorization_url:initialized.authorizationUrl,
      payment_reference:paymentReference,amount:planAmount,currency:"KES"
    }});
  } catch(error) {
    await markPaystackPaymentForReconciliation({reference:paymentReference,error:"TSO Paystack initialization or authorization URL attachment returned an uncertain result."});
    console.error("[TSO payment] External Paystack initialization failed:",error);
    return reply(502,{success:false,message:"Your application is submitted, but online payment could not be safely prepared. No payment has been confirmed. Contact ElimuHost with your application reference before retrying.",data:{application_reference:applicationReference,status,payment_status:"pending"}});
  }
}
