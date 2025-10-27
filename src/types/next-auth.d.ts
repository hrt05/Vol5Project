import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
    accessToken?: string | null;
    provider?: 'google' | 'apple-caldav' | null;
    appleCalDavEmail?: string | null;
    appleCalDavPassword?: string | null;
  }
}