import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { bridgePost } from "@/lib/whmcs/client";
import { getSession } from "@/lib/whmcs/session";
import { createInvoice, getInvoice, getClientsDetails, createPaystackPayment } from "@/lib/whmcs/actions";
import { initializePaystackTransaction } from "@/lib/paystack";
import { TSO_PACKAGES, isTsoPackage, isTsoPaymentPlan, tsoInstallmentAmount, type TsoPaymentPreference } from "@/lib/tso-packages";

type FinalizeData = { application_reference: string; status: string };
function reply(status:number, body:Record<string,unknown>) {
  return NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
function subunits(value:unknown):number {
  const amount=Number(String(value??"").replace(/,/g,""));
  return Number.isFinite(amount)?Math.round(amount*100):-1;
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

  const application=await bridgePost<{status:string;domain:string;package:string}>("GetSchoolEligibilityApplication",{
    client_id:session.clientId,application_reference:applicationReference
  });
  if(!application.success)return reply(404,{success:false,message:"The saved school application could not be found."});
  if(!["draft","submitted","more_information_required"].includes(application.data.status))
    return reply(409,{success:false,message:"This application cannot continue through payment in its current state."});

  const currentPlan=await bridgePost<{package:string;invoice_id:number|null;payment_status:string}>(
    "GetSchoolEligibilityPaymentPlan",{client_id:session.clientId,application_reference:applicationReference}
  );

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

  // Notify the two TSO teams immediately after submission; this is deliberately
  // independent of invoice creation and Paystack initialization.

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

  // Reuse a previously attached invoice only when it is still a valid unpaid
  // invoice belonging to this client; never create an order or provision hosting.
  const client=await getClientsDetails(session.clientId);
  if(!client.success) {
    console.error("[TSO payment] WHMCS client lookup failed", {
      clientId: session.clientId,
      code: client.code ?? "WHMCS_CLIENT_LOOKUP_FAILED",
    });
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
    return reply(503,{success:false,message:"Your application is submitted, but we could not connect to your WHMCS billing account. Please sign in again; if the problem continues, contact ElimuHost with your application reference.",data:{application_reference:applicationReference,status,payment_status:"pending",notification_status:notification.success&&notification.data.sent?"sent":"pending"}});
  }
  const billingEmail=String(client.data.client?.email ?? "").trim();
  if(!billingEmail) {
    console.error("[TSO payment] WHMCS client record has no primary email", { clientId: session.clientId });
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
    return reply(422,{success:false,message:"Your WHMCS billing account has no primary email address. Update your account email and try again.",data:{application_reference:applicationReference,status,payment_status:"pending",notification_status:notification.success&&notification.data.sent?"sent":"pending"}});
  }
  const billingCurrency=String(client.data.client?.currency_code ?? "").trim().toUpperCase();
  if(billingCurrency!=="KES") {
    // Keep the KES safeguard, but record the actual non-sensitive WHMCS values.
    // This distinguishes a real client-currency mismatch from a wrong API record/instance.
    console.error("[TSO payment] WHMCS client currency is not KES", {
      requestedClientId: session.clientId,
      returnedClientId: String(client.data.client?.id ?? ""),
      currencyCode: billingCurrency || "(missing)",
      currencyId: String(client.data.client?.currency ?? ""),
    });
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
    const notificationStatus=notification.success ? (notification.data.sent ? "sent" : notification.data.status || "pending") : "pending";
    // The application is already submitted. A WHMCS currency mismatch must
    // stop online payment, not make the school believe its application failed.
    // Route the school to its pending tracker and be explicit about whether
    // the TSO notification was accepted.
    return reply(503,{success:false,message:notificationStatus==="sent"
      ?"Your application has been submitted and your Pay Now choice is saved, but checkout could not start because your WHMCS account is reporting a non-KES currency. No invoice or Paystack payment was created. The TSO notification emails were accepted by the mail server; please contact ElimuHost with your application reference before retrying."
      :"Your application has been submitted and your Pay Now choice is saved, but checkout could not start because your WHMCS account is reporting a non-KES currency. No invoice or Paystack payment was created. We could not confirm the TSO notification emails, so please contact ElimuHost with your application reference.",data:{
      application_reference:applicationReference,status,payment_status:"pending",
      payment_issue:"whmcs_currency_mismatch",notification_status:notificationStatus
    }});
  }
  // The plan lookup can legitimately return 404 before the recovery save; in that case no prior invoice exists.
  let invoiceId=currentPlan.success ? Number(currentPlan.data.invoice_id||0) : 0;
  let invoiceCheck=invoiceId>0?await getInvoice(invoiceId):null;
  if(!invoiceCheck||!invoiceCheck.success||Number(invoiceCheck.data.userid)!==session.clientId||
     !["Unpaid","Overdue"].includes(invoiceCheck.data.status)||subunits(invoiceCheck.data.balance)<=0) {
    const created=await createInvoice({
      userid:session.clientId,
      itemdescription:`Elimu TSO ${TSO_PACKAGES[schoolPackage].name} package — ${paymentPlan} instalment (${applicationReference})`,
      itemamount:planAmount,
      paymentmethod:"banktransfer"
    });
    if(!created.success) {
      const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
      return reply(502,{success:false,message:"Your application is submitted, but WHMCS could not create its invoice. Contact ElimuHost with your application reference.",data:{application_reference:applicationReference,status,payment_status:"pending",notification_status:notification.success&&notification.data.sent?"sent":"pending"}});
    }
    invoiceId=Number(created.data.invoiceid);
    invoiceCheck=Number.isSafeInteger(invoiceId)&&invoiceId>0?await getInvoice(invoiceId):null;
  }

  if(!invoiceCheck||!invoiceCheck.success||Number(invoiceCheck.data.userid)!==session.clientId||
     Number(invoiceCheck.data.invoiceid)!==invoiceId||!["Unpaid","Overdue"].includes(invoiceCheck.data.status)||
     subunits(invoiceCheck.data.balance)<=0) {
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
    return reply(502,{success:false,message:"Your application is submitted, but the WHMCS invoice could not be verified safely. Do not pay another invoice; contact ElimuHost with your application reference.",data:{application_reference:applicationReference,status,payment_status:"pending",notification_status:notification.success&&notification.data.sent?"sent":"pending"}});
  }

  // Never initialize a KES Paystack payment against a non-KES WHMCS invoice.
  // Client currency and invoice currency are checked independently.
  const invoiceCurrency=String(invoiceCheck.data.currencycode ?? "").trim().toUpperCase();
  if(invoiceCurrency!=="KES") {
    console.error("[TSO payment] WHMCS invoice currency is not KES", {
      clientId: session.clientId,
      invoiceId,
      invoiceCurrency: invoiceCurrency || "(missing)",
    });
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
    return reply(422,{success:false,message:"The WHMCS invoice is not denominated in KES, so online payment has been stopped. Do not pay this invoice; contact ElimuHost with your application reference.",data:{application_reference:applicationReference,status,payment_status:"pending",invoice_id:invoiceId,notification_status:notification.success&&notification.data.sent?"sent":"pending"}});
  }

  const amountSubunit=subunits(invoiceCheck.data.balance);
  const paymentReference=`EH-${invoiceId}-${randomUUID()}`;
  try {
    const initialized=await initializePaystackTransaction({
      email:billingEmail,
      amount:amountSubunit,currency:"KES",reference:paymentReference,
      channel:paymentMethod as "card"|"mobile_money",
      metadata:{invoiceId,orderId:null,clientId:session.clientId,applicationReference,paymentType:"tso",package:schoolPackage,paymentPlan}
    });
    if(initialized.reference!==paymentReference)throw new Error("Paystack reference mismatch");
    const ledger=await createPaystackPayment({
      reference:paymentReference,invoice_id:invoiceId,order_id:null,payment_type:"tso",
      client_id:session.clientId,amount_subunit:amountSubunit,currency:"KES",
      authorization_url:initialized.authorizationUrl
    });
    if(!ledger.success||!ledger.data.created)throw new Error("Payment ledger insert failed");
    const attached=await bridgePost<{updated:boolean}>("AttachSchoolEligibilityPaymentInvoice",{
      client_id:session.clientId,application_reference:applicationReference,
      invoice_id:invoiceId,payment_reference:paymentReference
    });
    if(!attached.success||attached.data.updated!==true)throw new Error("Invoice could not be attached to the application");
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
    return reply(201,{success:true,message:"Your application is submitted. Continue to Paystack to pay the first instalment.",data:{
      application_reference:applicationReference,status,payment_status:"pending",
      notification_status:notification.success&&notification.data.sent?"sent":"pending",
      authorization_url:initialized.authorizationUrl,invoice_id:invoiceId
    }});
  } catch(error) {
    console.error("[TSO payment] Safe Paystack initialization failed:",error);
    const notification=await bridgePost<{sent:boolean;status:string}>("NotifySchoolEligibilityApplication",{client_id:session.clientId,application_reference:applicationReference});
    return reply(502,{success:false,message:"Your application is submitted, but online payment could not be safely prepared. Do not pay using another link; contact ElimuHost with your application reference.",data:{application_reference:applicationReference,status,payment_status:"pending",invoice_id:invoiceId,notification_status:notification.success&&notification.data.sent?"sent":"pending"}});
  }
}
