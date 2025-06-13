"use client";

import { useState } from "react";
import CharacterSelect from "@/components/CharacterSelect";
import TextInput from "@/components/TextInput";
import VoicePlayer from "@/components/VoicePlayer";
import styles from "./page.module.css";

export default function Home() {
  const [characterId, setCharacterId] = useState("水戸明日奈");
  const [text, setText] = useState("");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePlay = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId, text}),
      });

      if (!res.ok) throw new Error("失敗");

      const arrayBuffer = await res.arrayBuffer();
      setAudioBlob(new Blob([arrayBuffer], { type: "audio/wav" }));
    } catch (err) {
      alert("エラーが発生しました");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.container}>
      <h1 className={styles.title}>🎤にじボイス読み上げ</h1>
      <CharacterSelect value={characterId} onChange={setCharacterId} />
      <TextInput value={text} onChange={setText} />
      <button 
      onClick={handlePlay}
      disabled={loading || !text}
      className={styles.button}
      >
        {loading ? "生成中..." : "音声再生"}
      </button>
      <VoicePlayer blob={audioBlob} />
    </main>
  )
}