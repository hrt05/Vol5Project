import AuthButton from "@/components/auth/AuthButton"; // 新しく作ったコンポーネントをインポート
import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.container}>
      <div className={styles.card}>
        {/* AuthButtonを呼び出すだけ */}
        <AuthButton />
      </div>
    </div>
  );
}