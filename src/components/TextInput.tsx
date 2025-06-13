"use client";

import styles from "./TextInput.module.css"

export default function TextInput({
    value,
    onChange,
}: {
    value: string;
    onChange: (val: string)=> void;
}) {
    return (
        <textarea className={styles.textarea} placeholder="セリフを入力..." value={value} onChange={(e) => onChange(e.target.value)}/>
    );
}