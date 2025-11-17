import { NextResponse } from "next/server";
import Stripe from "stripe";
import { connect } from "@/dbConfig/dbConfig";
import Order from "@/models/orderModel";

export const runtime = "nodejs"; // IMPORTANT: Webhooks cannot run with edge runtime

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});

export async function POST(req: Request) {
  await connect();

  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature")!;

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as any;

      const orderId = session.metadata?.orderId;
      if (!orderId) {
        console.error("Order ID missing in session.metadata");
        break;
      }

      await Order.findByIdAndUpdate(orderId, {
        paymentStatus: "paid",
        stripePaymentId: session.payment_intent,
      });

      console.log("ORDER MARKED PAID:", orderId);
      break;
    }

    case "checkout.session.expired": {
      const session = event.data.object as any;
      const orderId = session.metadata?.orderId;

      if (orderId) {
        await Order.findByIdAndUpdate(orderId, {
          paymentStatus: "expired",
        });
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
