'use client';

import React, { useState } from 'react';
import { X, Settings, Users, Trash2, Save } from 'lucide-react';
import styles from './GroupSettingsModal.module.css';

interface Group {
  id: string;
  name: string;
  description?: string;
  owner: {
    id: string;
    name: string;
    email: string;
  };
  members: Array<{
    id: string;
    role: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  }>;
}

interface GroupSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group | null;
  onUpdateGroup?: (data: { name: string; description: string }) => void;
  onDeleteGroup?: (groupId: string) => void;
  loading?: boolean;
}

const GroupSettingsModal: React.FC<GroupSettingsModalProps> = ({
  isOpen,
  onClose,
  group,
  onUpdateGroup,
  onDeleteGroup,
  loading = false
}) => {
  const [name, setName] = useState(group?.name || '');
  const [description, setDescription] = useState(group?.description || '');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  React.useEffect(() => {
    if (group) {
      setName(group.name);
      setDescription(group.description || '');
    }
  }, [group]);

  if (!isOpen || !group) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onUpdateGroup) {
      onUpdateGroup({ name: name.trim(), description: description.trim() });
    }
  };

  const handleDelete = () => {
    if (onDeleteGroup && group) {
      onDeleteGroup(group.id);
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerIcon}>
            <Settings />
          </div>
          <div className={styles.headerContent}>
            <h2 className={styles.title}>グループ設定</h2>
            <p className={styles.subtitle}>{group.name}の設定を変更</p>
          </div>
          <button
            onClick={onClose}
            className={styles.closeButton}
            aria-label="閉じる"
          >
            <X />
          </button>
        </div>

        <div className={styles.content}>
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>基本情報</h3>
              
              <div className={styles.field}>
                <label htmlFor="groupName" className={styles.label}>
                  グループ名 <span className={styles.required}>*</span>
                </label>
                <input
                  id="groupName"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={styles.input}
                  placeholder="プロジェクト名を入力"
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="groupDescription" className={styles.label}>
                  説明
                </label>
                <textarea
                  id="groupDescription"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={styles.textarea}
                  placeholder="プロジェクトの説明を入力（任意）"
                  rows={3}
                />
              </div>
            </div>

            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>メンバー情報</h3>
              <div className={styles.memberInfo}>
                <div className={styles.metaItem}>
                  <Users className={styles.metaIcon} />
                  <span>{group.members.length} メンバー</span>
                </div>
                <div className={styles.metaItem}>
                  <span>作成者: {group.owner.name}</span>
                </div>
              </div>
            </div>

            <div className={styles.actions}>
              <div className={styles.primaryActions}>
                <button
                  type="button"
                  onClick={onClose}
                  className={styles.cancelButton}
                  disabled={loading}
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className={styles.saveButton}
                  disabled={loading || !name.trim()}
                >
                  <Save className={styles.buttonIcon} />
                  {loading ? '保存中...' : '変更を保存'}
                </button>
              </div>
              
              <div className={styles.dangerZone}>
                {!showDeleteConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className={styles.deleteButton}
                    disabled={loading}
                  >
                    <Trash2 className={styles.buttonIcon} />
                    グループを削除
                  </button>
                ) : (
                  <div className={styles.deleteConfirm}>
                    <p className={styles.deleteWarning}>
                      本当に削除しますか？この操作は取り消せません。
                    </p>
                    <div className={styles.deleteActions}>
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(false)}
                        className={styles.cancelDeleteButton}
                      >
                        キャンセル
                      </button>
                      <button
                        type="button"
                        onClick={handleDelete}
                        className={styles.confirmDeleteButton}
                        disabled={loading}
                      >
                        <Trash2 className={styles.buttonIcon} />
                        削除実行
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default GroupSettingsModal;