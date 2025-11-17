import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getDataFromToken } from "@/helpers/getDataFromToken";

export const config = {
  matcher: ["/login", "/signup", "/some-protected-route"], // jahan middleware lagana ho
  runtime: "nodejs", // 🔹 must for JWT
};

export async function middleware(req: NextRequest) {
  const tokenData = getDataFromToken(req);

  // Agar token exists hai, user logged in hai
  if (tokenData) {
    // Agar login/signup page pe already logged in user aaya
    if (req.nextUrl.pathname.startsWith("/login") || req.nextUrl.pathname.startsWith("/signup")) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  // Agar protected route hai aur token nahi hai
  if (req.nextUrl.pathname !== "/login" && req.nextUrl.pathname !== "/signup") {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return NextResponse.next();
}
