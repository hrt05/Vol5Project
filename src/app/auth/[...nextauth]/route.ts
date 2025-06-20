import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";

console.log("NextAuth API route loaded");
console.log("AuthOptions:", {
  providersCount: authOptions.providers?.length,
  hasCallbacks: !!authOptions.callbacks,
  debug: authOptions.debug
});

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };