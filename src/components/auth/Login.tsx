"use client";
import { signIn } from "next-auth/react";
import styles from "@/app/page.module.css"; // スタイルは既存のものを流用

export default function Login() {
  return (
    <>
      <h1 className={styles.title}>知恵の帳</h1>
      <p className={styles.description}>知恵の帳を開きましょう</p>
      <button
        onClick={() => signIn("google", { callbackUrl: '/' })}
        className={styles.loginButton}
      >
        アルス・グラモリウスを習得
      </button>
    </>
  );
}