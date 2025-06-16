import { authOptions } from "@/lib/auth";
import NextAuth from "next-auth";

const handler = NextAuth(authOptions); // 1⃣
export { handler as GET, handler as POST }; // 2⃣
// This exports the NextAuth handler for both GET and POST requests.