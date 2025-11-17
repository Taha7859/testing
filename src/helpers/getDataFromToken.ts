import { NextRequest } from "next/server";
import jwt, { JwtPayload } from "jsonwebtoken";

export const getDataFromToken = (request: NextRequest): string | null => {
  try {
    // Cookie se token lo
    const token = request.cookies.get("token")?.value;
    console.log("Token from cookie:", token); // debug purpose

    if (!token) return null;

    const decodedToken = jwt.verify(token, process.env.TOKEN_SECRET!) as JwtPayload;

    if (!decodedToken || typeof decodedToken.id !== "string") return null;

    return decodedToken.id;
  } catch (error) {
    console.error("getDataFromToken error:", error);
    return null;
  }
};
