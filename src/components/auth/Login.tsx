"use client";
import { signIn } from "next-auth/react";
import styles from "@/app/page.module.css";

export default function Login() {
  return (
    <div className={styles.card}>
      {/* 外側の魔法陣 */}
      <div className={styles.magicCircleOuter}>
        <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
          {/* 外側の円 */}
          <circle cx="200" cy="200" r="190" fill="none" stroke="rgba(59, 130, 246, 0.8)" strokeWidth="3"/>
          {/* 内側の円 */}
          <circle cx="200" cy="200" r="170" fill="none" stroke="rgba(59, 130, 246, 0.6)" strokeWidth="2"/>
          
          {/* 目盛り線 */}
          <g stroke="rgba(59, 130, 246, 0.8)" strokeWidth="2">
            {Array.from({ length: 24 }, (_, i) => (
              <line 
                key={i}
                x1="200" 
                y1="10" 
                x2="200" 
                y2="30" 
                transform={`rotate(${i * 15} 200 200)`}
              />
            ))}
          </g>
          
          {/* 魔法文字（ルーン風） */}
          <g fill="rgba(59, 130, 246, 0.9)" fontFamily="serif" fontSize="20" fontWeight="bold" textAnchor="middle">
            {[
              { angle: 0, char: "ᚨ" },
              { angle: 30, char: "ᛒ" },
              { angle: 60, char: "ᚲ" },
              { angle: 90, char: "ᛞ" },
              { angle: 120, char: "ᛖ" },
              { angle: 150, char: "ᚠ" },
              { angle: 180, char: "ᚷ" },
              { angle: 210, char: "ᚺ" },
              { angle: 240, char: "ᛁ" },
              { angle: 270, char: "ᛃ" },
              { angle: 300, char: "ᚲ" },
              { angle: 330, char: "ᛚ" }
            ].map((rune, i) => (
              <text 
                key={i}
                x="200" 
                y="40" 
                transform={`rotate(${rune.angle} 200 200)`}
              >
                {rune.char}
              </text>
            ))}
          </g>
        </svg>
      </div>

      {/* 内側の魔法陣 - 六芒星 */}
      <div className={styles.magicCircleInner}>
        <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
          {/* 六芒星 */}
          <g fill="none" stroke="rgba(29, 78, 216, 0.9)" strokeWidth="3">
            {/* 上向きの三角形 */}
            <polygon points="200,80 320,280 80,280" fill="rgba(29, 78, 216, 0.1)"/>
            {/* 下向きの三角形 */}
            <polygon points="200,320 80,120 320,120" fill="rgba(29, 78, 216, 0.1)"/>
          </g>
          
          {/* 中央の円 */}
          <circle cx="200" cy="200" r="25" fill="none" stroke="rgba(29, 78, 216, 0.8)" strokeWidth="2"/>
          
          {/* 六芒星の各頂点の小さな円 */}
          <g fill="rgba(29, 78, 216, 0.6)">
            <circle cx="200" cy="80" r="4"/>   {/* 上 */}
            <circle cx="280" cy="140" r="4"/>  {/* 右上 */}
            <circle cx="280" cy="260" r="4"/>  {/* 右下 */}
            <circle cx="200" cy="320" r="4"/>  {/* 下 */}
            <circle cx="120" cy="260" r="4"/>  {/* 左下 */}
            <circle cx="120" cy="140" r="4"/>  {/* 左上 */}
          </g>
          
          {/* 内側の装飾線 */}
          <g stroke="rgba(29, 78, 216, 0.5)" strokeWidth="1">
            <line x1="200" y1="175" x2="200" y2="225"/>
            <line x1="175" y1="200" x2="225" y2="200"/>
          </g>
        </svg>
      </div>

      {/* カードの内容 */}
      <h1 className={styles.title}>知恵の帳</h1>
      <p className={styles.description}>知恵の帳を開きましょう</p>
      <button
        onClick={() => signIn("google", { callbackUrl: '/' })}
        className={styles.loginButton}
      >
        アルス・グラモリウスを習得
      </button>
    </div>
  );
}