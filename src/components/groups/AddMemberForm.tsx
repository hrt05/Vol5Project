'use client';

import React, { useState } from 'react';
import { Plus, X, UserPlus, Info } from 'lucide-react';
import styles from './AddMemberForm.module.css';

interface AddMemberFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    memberEmails: string[];
    role: string;
  }) => void;
  loading: boolean;
}

const AddMemberForm: React.FC<AddMemberFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  loading
}) => {
  const [formData, setFormData] = useState({
    memberEmails: [''],
    role: 'member'
  });

  const addEmailField = () => {
    setFormData({
      ...formData,
      memberEmails: [...formData.memberEmails, '']
    });
  };

  const updateEmailField = (index: number, value: string) => {
    const newEmails = [...formData.memberEmails];
    newEmails[index] = value;
    setFormData({
      ...formData,
      memberEmails: newEmails
    });
  };

  const removeEmailField = (index: number) => {
    if (formData.memberEmails.length > 1) {
      const newEmails = formData.memberEmails.filter((_, i) => i !== index);
      setFormData({
        ...formData,
        memberEmails: newEmails
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
    setFormData({ memberEmails: [''], role: 'member' });
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <button className={styles.closeButton} onClick={onClose}>
            <X />
          </button>
          <div className={styles.headerIcon}>
            <UserPlus />
          </div>
          <h2 className={styles.title}>メンバーを追加</h2>
          <p className={styles.subtitle}>新しいメンバーをグループに招待</p>
        </div>
        
        <div className={styles.content}>
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                権限 <span className={styles.required}>*</span>
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className={styles.select}
              >
                <option value="member">メンバー</option>
                <option value="admin">管理者</option>
              </select>
              <div className={styles.roleInfo}>
                <div className={styles.roleTitle}>
                  <Info />
                  権限について
                </div>
                <p className={styles.roleDescription}>
                  {formData.role === 'admin' 
                    ? '管理者はグループの設定、メンバー管理、イベント作成などすべての機能を利用できます。'
                    : 'メンバーはグループのコンテンツを閲覧し、イベントに参加することができます。'}
                </p>
              </div>
            </div>

            <div className={styles.emailSection}>
              <label className={styles.label}>
                メンバーのメールアドレス <span className={styles.required}>*</span>
              </label>
              <div className={styles.emailList}>
                {formData.memberEmails.map((email, index) => (
                  <div key={`email-${index}-${email}`} className={styles.emailRow}>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => updateEmailField(index, e.target.value)}
                      className={styles.emailInput}
                      placeholder="member@example.com"
                    />
                    {formData.memberEmails.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeEmailField(index)}
                        className={styles.removeButton}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addEmailField}
                className={styles.addButton}
              >
                <Plus />
                メールアドレスを追加
              </button>
            </div>
          </form>
        </div>
        
        <div className={styles.footer}>
          <button
            type="button"
            onClick={onClose}
            className={styles.cancelButton}
          >
            キャンセル
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className={styles.submitButton}
          >
            {loading && <div className={styles.loading} />}
            招待送信
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddMemberForm;