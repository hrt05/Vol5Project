// src/components/CharacterSelector.tsx
import styles from '../../app/schedule/Schedule.module.css';

interface VoiceActor {
  id: string;
  name: string;
  nameReading?: string;
  imageUrl?: string;
}

interface CharacterSelectorProps {
  voiceActors: VoiceActor[];
  selectedVoiceActor: string;
  setSelectedVoiceActor: (id: string) => void;
  selectedCharacter?: VoiceActor;
}

export default function CharacterSelector({
  voiceActors,
  selectedVoiceActor,
  setSelectedVoiceActor,
  selectedCharacter
}: CharacterSelectorProps) {
  return (
    <div className={styles.section}>
      <label className={styles.label}>案内キャラクター</label>
      <div className={styles.characterSelector}>
        <select
          value={selectedVoiceActor}
          onChange={(e) => setSelectedVoiceActor(e.target.value)}
          className={styles.select}
        >
          {voiceActors.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.name}
            </option>
          ))}
        </select>
        {selectedCharacter && (
          <div className={styles.selectedCharacter}>
            <img
              src={selectedCharacter.imageUrl}
              alt={selectedCharacter.name}
              className={styles.characterIcon}
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = '/images/default-character.jpg';
              }}
            />
            <span>{selectedCharacter.name}</span>
          </div>
        )}
      </div>
    </div>
  );
}