'use client';

import React, { useState } from 'react';
import { Plus, X, Users } from 'lucide-react';
import styles from './CreateGroupForm.module.css';

interface CreateGroupFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    description: string;
    memberEmails: string[];
  }) => void;
  loading: boolean;
}

const CreateGroupForm: React.FC<CreateGroupFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  loading
}) => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    memberEmails: ['']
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
    setFormData({ name: '', description: '', memberEmails: [''] });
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
            <Users />
          </div>
          <h2 className={styles.title}>新しいグループを作成</h2>
          <p className={styles.subtitle}>チームメンバーを招待して、一緒にプロジェクトを進めましょう</p>
        </div>
        
        <div className={styles.content}>
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                グループ名 <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={styles.input}
                required
                placeholder="プロジェクト名を入力してください"
              />
            </div>
            
            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                説明
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className={styles.textarea}
                placeholder="グループの目的や概要を説明してください"
              />
            </div>

            <div className={styles.emailSection}>
              <label className={styles.label}>
                メンバーのメールアドレス
              </label>
              <div className={styles.emailList}>
                {formData.memberEmails.map((email, index) => (
                  <div key={index} className={styles.emailRow}>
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
                <Plus className={styles.addMemberIcon} />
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
            作成
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateGroupForm;