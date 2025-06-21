"use client";
import { useSession } from "next-auth/react";
import UserProfileLoader from "./UserProfileLoader";
import Login from "./Login";
import styles from "@/app/page.module.css";

export default function AuthButton() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>読み込み中...</p>
      </div>
    );
  }

  if (session) {
    return <UserProfileLoader session={session} />;
  }

  return <Login />;
}