import { NextResponse } from "next/server";
import Stripe from "stripe";
import Order from "@/models/orderModel";
import { connect } from "@/dbConfig/dbConfig";
import { Resend } from "resend";
import fs from "fs";
import path from "path";

export const config = {
  api: { bodyParser: false },
};

connect();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const resend = new Resend(process.env.RESEND_API_KEY!);
const FROM_EMAIL = process.env.RESEND_FROM!;
const ADMIN_EMAIL = process.env.MAIL_ADMIN!;

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature")!;
  const body = await req.text();

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (error: any) {
    return new NextResponse(`Webhook Error: ${error.message}`, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session: any = event.data.object;
    const md = session.metadata;

    // Move file from temp to uploads
    let finalFilePath = "";
    if (md.filePath) {
      const uploadDir = path.join(process.cwd(), "uploads");
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
      const fileName = path.basename(md.filePath);
      finalFilePath = path.join(uploadDir, fileName);
      await fs.promises.rename(md.filePath, finalFilePath);
    }

    // ✅ Save order in DB or update status if exists
    let order = await Order.findOne({ stripeSessionId: session.id });
    if (!order) {
      order = await Order.create({
        productId: md.productId,
        productTitle: md.productTitle,
        productPrice: Number(md.productPrice),
        userName: md.userName,
        userEmail: md.userEmail,
        requirement: md.requirement,
        additional: md.additional,
        referenceFile: finalFilePath,
        status: "paid",
        stripeSessionId: session.id,
        stripePaymentIntentId: session.payment_intent,
      });
    } else {
      order.status = "paid";
      order.stripePaymentIntentId = session.payment_intent;
      await order.save();
    }

    // ✅ Send Professional Email
    const userEmailHtml = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111;">
        <h2 style="color:#1e3a8a;">Thank you for your order, ${md.userName}!</h2>
        <p>We have successfully received your payment for <strong>${md.productTitle}</strong>.</p>
        <p><strong>Order Details:</strong></p>
        <ul>
          <li>Product: ${md.productTitle}</li>
          <li>Price: $${md.productPrice}</li>
          <li>Requirement: ${md.requirement}</li>
          <li>Additional: ${md.additional || "N/A"}</li>
        </ul>
        <p style="margin-top:20px;">Your order will be processed shortly. If you have any questions, reply to this email.</p>
        <p style="margin-top:30px;color:#555;">— The Team</p>
      </div>
    `;

    const adminEmailHtml = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111;">
        <h2 style="color:#1e3a8a;">New Paid Order Received</h2>
        <p><strong>Customer:</strong> ${md.userName} (${md.userEmail})</p>
        <p><strong>Product:</strong> ${md.productTitle}</p>
        <p><strong>Price:</strong> $${md.productPrice}</p>
        <p><strong>Requirement:</strong> ${md.requirement}</p>
        <p><strong>Additional:</strong> ${md.additional || "N/A"}</p>
      </div>
    `;

    await Promise.all([
      resend.emails.send({
        from: FROM_EMAIL,
        to: md.userEmail,
        subject: `Your Order is Confirmed — ${md.productTitle}`,
        html: userEmailHtml,
      }),
      resend.emails.send({
        from: FROM_EMAIL,
        to: ADMIN_EMAIL,
        subject: `New Paid Order — ${md.productTitle}`,
        html: adminEmailHtml,
      }),
    ]);

    console.log("✔ Payment updated and professional emails sent.");
  }

  return new Response("OK", { status: 200 });
}
