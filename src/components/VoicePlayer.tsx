"use client";

import { useEffect, useRef } from "react";

export default function VoicePlayer({ blob }: { blob: Blob | null}) {
    const audioRef = useRef<HTMLAudioElement | null>(null); // audioRefは<audio>要素への参照を保持します</audio> // refを使うことで、ReactコンポーネントからDOMのメソッド(例:play())に直接アクセスできます。

    useEffect(() => { // blobが変化したときに実行される処理です。
        if (blob && audioRef.current) {
            const url = URL.createObjectURL(blob); // URL.createObjectURL(blob)で、blobをブラウザ上で一時的にアクセス可能なURLに変換します
            audioRef.current.src = url; // それを<audio>要素のsrcに設定。</audio>
            audioRef.current.play(); // 音声を再生
        }
    }, [blob]);

    return <audio ref={audioRef} controls style={{ marginTop: "10px" }} />;
    // red={audioRef}で先ほどのuseRefと紐づけ controls属性で再生・停止ボタンなどのUIが表示 style={{marginTop: "10px"}}でちょっとしたマージン追加
}