// import { NextResponse } from "next/server";
// import Order from "@/models/orderModel";
// import { connect } from "@/dbConfig/dbConfig";
// import { Resend } from "resend";
// import { v4 as uuidv4 } from "uuid";
// import fs from "fs";
// import path from "path";
// import Stripe from "stripe";

// connect(); // Connect to DB

// const resend = new Resend(process.env.RESEND_API_KEY!);
// const FROM_EMAIL = process.env.RESEND_FROM!;
// const ADMIN_EMAIL = process.env.MAIL_ADMIN!;
// const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// export async function POST(req: Request) {
//   try {
//     const formData = await req.formData();

//     // 1️⃣ Get all form fields
//     const productId = formData.get("productId") as string;
//     const productTitle = formData.get("productTitle") as string;
//     const productPrice = Number(formData.get("productPrice"));
//     const userName = formData.get("userName") as string;
//     const userEmail = formData.get("userEmail") as string;
//     const requirement = formData.get("requirement") as string;
//     const additional = formData.get("additional") as string;
//     const referenceFile = formData.get("file") as File | null;

//     // 2️⃣ File handling
//     let filePath = "";
//     let attachment: { filename: string; content: Buffer } | undefined;

//     if (referenceFile) {
//       const bytes = await referenceFile.arrayBuffer();
//       const buffer = Buffer.from(bytes);
//       const uploadDir = path.join(process.cwd(), "uploads");
//       if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
//       filePath = path.join(uploadDir, `${uuidv4()}-${referenceFile.name}`);
//       await fs.promises.writeFile(filePath, buffer);
//       attachment = { filename: referenceFile.name, content: buffer };
//     }

//     // 3️⃣ Save order in MongoDB
//     const newOrder = await Order.create({
//       productId,
//       productTitle,
//       productPrice,
//       userName,
//       userEmail,
//       requirement,
//       additional,
//       referenceFile: filePath || "",
//     });

//     // 4️⃣ Send emails (optional)
//     await Promise.all([
//       resend.emails.send({
//         from: FROM_EMAIL,
//         to: userEmail,
//         subject: `Order Confirmation — ${productTitle}`,
//         html: `<p>Hi ${userName},</p><p>Thanks for your order of ${productTitle} ($${productPrice})</p>`,
//         attachments: attachment ? [{ filename: attachment.filename, content: attachment.content }] : undefined,
//       }),
//       resend.emails.send({
//         from: FROM_EMAIL,
//         to: ADMIN_EMAIL,
//         subject: `New Order Received — ${productTitle}`,
//         html: `<p>New order by ${userName} (${userEmail})</p><p>Product: ${productTitle}</p><p>Price: $${productPrice}</p>`,
//         attachments: attachment ? [{ filename: attachment.filename, content: attachment.content }] : undefined,
//       }),
//     ]);

//     // 5️⃣ Create Stripe checkout session
//     const session = await stripe.checkout.sessions.create({
//       payment_method_types: ["card"],
//       mode: "payment",
//       line_items: [
//         {
//           price_data: {
//             currency: "usd",
//             product_data: { name: productTitle },
//             unit_amount: Math.round(productPrice * 100),
//           },
//           quantity: 1,
//         },
//       ],
//       success_url: `${process.env.NEXT_PUBLIC_BASE_URL}/success`,
//       cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL}/cancel`,
//     });

//     return NextResponse.json({ success: true, checkoutUrl: session.url });
//   } catch (error: any) {
//     console.error("Checkout API error:", error);
//     return NextResponse.json({
//       success: false,
//       message: error.message || "Server error",
//     });
//   }
// }




import { NextResponse } from "next/server";
import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  try {
    const formData = await req.formData();

    // Get fields
    const productId = formData.get("productId") as string;
    const productTitle = formData.get("productTitle") as string;
    const productPrice = Number(formData.get("productPrice"));
    const userName = formData.get("userName") as string;
    const userEmail = formData.get("userEmail") as string;
    const requirement = formData.get("requirement") as string;
    const additional = formData.get("additional") as string;
    const referenceFile = formData.get("file") as File | null;

    // File save temporary for webhook
    let filePath = "";

    if (referenceFile) {
      const bytes = await referenceFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const uploadDir = path.join(process.cwd(), "uploads-temp");

      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

      filePath = path.join(uploadDir, `${uuidv4()}-${referenceFile.name}`);
      await fs.promises.writeFile(filePath, buffer);
    }

    // IMPORTANT: session metadata (passes data to webhook)
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",

      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: productTitle },
            unit_amount: Math.round(productPrice * 100),
          },
          quantity: 1,
        },
      ],

      success_url: `${process.env.NEXT_PUBLIC_BASE_URL}/success`,
      cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL}/cancel`,

      metadata: {
        productId,
        productTitle,
        productPrice: productPrice.toString(),
        userName,
        userEmail,
        requirement,
        additional,
        filePath,
      },
    });

    return NextResponse.json({ success: true, checkoutUrl: session.url });
  } catch (error: any) {
    console.log("Checkout error:", error);
    return NextResponse.json({ success: false, message: error.message });
  }
}
