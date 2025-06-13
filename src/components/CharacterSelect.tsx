"use Client";

import styles from "./CharacterSelect.module.css";

export const characters = [ // charactersはコンポーネント外で定義されたキャラクター一覧です。
    { id: "dba2fa0e-f750-43ad-b9f6-d5aeaea7dc16", name: "水戸明日奈" },// id は<option>の値として扱われます(value属性)</option>
    { id: "47abf5ad-5336-4ace-9254-c145590a9576", name: "ラピス" },//nameは画面に表示される文字列です。
];

export default function CharacterSelect({ // この関数コンポーネントは、以下のpropsを受け取ります
    value,
    onChange,
}: {
    value: string; // 現在選択されているキャラクターID
    onChange: (val: string) => void; // 新しいキャラクターが選ばれた時に呼び出される関数。
}) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={styles.select}> // value=が現在選択中の値。 onChangeはセレクトの値が変更されたときにイベントのターゲット(e.target.valur)をonChangeに渡します。
            {characters.map((char) => ( //各キャラクターごとにoption>要素を生成。 keyはReactが効率的に更新するための識別子。valurにキャラクターID、表示内容にはキャラクター名を使用しています。
                <option key={char.id} value={char.id}>
                {char.name}
                </option>
            ))}
        </select>
    );
}