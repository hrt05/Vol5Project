'use client';

import React, { useState } from 'react';
import { Plus, X, Users, Mail, FileText, Sparkles, UserPlus } from 'lucide-react';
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
        {/* Enhanced Header */}
        <div className={styles.header}>
          <button className={styles.closeButton} onClick={onClose} aria-label="モーダルを閉じる">
            <X />
          </button>
          <div className={styles.headerVisual}>
            <div className={styles.headerIcon}>
              <Sparkles className={styles.sparkleIcon} />
              <Users className={styles.usersIcon} />
            </div>
            <div className={styles.headerContent}>
              <h2 className={styles.title}>チームを作成して、コラボを開始</h2>
              <p className={styles.subtitle}>新しいプロジェクトを始めて、メンバーを招待しましょう</p>
            </div>
          </div>
        </div>
        
        {/* Enhanced Content */}
        <div className={styles.content}>
          <form onSubmit={handleSubmit} className={styles.form}>
            {/* Step Indicators */}
            <div className={styles.stepIndicator}>
              <div className={styles.step}>
                <div className={styles.stepIcon}>
                  <FileText />
                </div>
                <span className={styles.stepLabel}>基本情報</span>
              </div>
              <div className={styles.stepConnector}></div>
              <div className={styles.step}>
                <div className={styles.stepIcon}>
                  <UserPlus />
                </div>
                <span className={styles.stepLabel}>メンバー招待</span>
              </div>
            </div>
            
            {/* Basic Information Section */}
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <div className={styles.sectionIcon}>
                  <FileText />
                </div>
                <h3 className={styles.sectionTitle}>グループ情報</h3>
              </div>
              
              <div className={styles.fieldGroup}>
                <label className={styles.label}>
                  <span className={styles.labelText}>グループ名</span>
                  <span className={styles.required}>*</span>
                </label>
                <div className={styles.inputWrapper}>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={styles.input}
                    required
                    placeholder="例: マーケティングチーム、開発プロジェクト"
                  />
                  <div className={styles.inputIcon}>
                    <Users />
                  </div>
                </div>
                <div className={styles.fieldHint}>
                  メンバーが識別しやすい名前を付けてください
                </div>
              </div>
              
              <div className={styles.fieldGroup}>
                <label className={styles.label}>
                  <span className={styles.labelText}>説明</span>
                  <span className={styles.optional}>任意</span>
                </label>
                <div className={styles.inputWrapper}>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className={styles.textarea}
                    placeholder="グループの目的、プロジェクトの概要、期限などを書いてください"
                    rows={3}
                  />
                  <div className={styles.inputIcon}>
                    <FileText />
                  </div>
                </div>
              </div>
            </div>

            {/* Member Invitation Section */}
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <div className={styles.sectionIcon}>
                  <Mail />
                </div>
                <h3 className={styles.sectionTitle}>メンバー招待</h3>
                <div className={styles.sectionBadge}>
                  {formData.memberEmails.filter(email => email.trim()).length} 人
                </div>
              </div>
              
              <div className={styles.emailSection}>
                <div className={styles.emailList}>
                  {formData.memberEmails.map((email, index) => (
                    <div key={`email-${index}-${email}`} className={styles.emailRow}>
                      <div className={styles.emailInputWrapper}>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => updateEmailField(index, e.target.value)}
                          className={styles.emailInput}
                          placeholder={`メンバー${index + 1}@example.com`}
                        />
                        <div className={styles.emailInputIcon}>
                          <Mail />
                        </div>
                      </div>
                      {formData.memberEmails.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeEmailField(index)}
                          className={styles.removeButton}
                          aria-label={`メンバー${index + 1}を削除`}
                        >
                          <X />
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
                  <Plus className={styles.addIcon} />
                  <span>メンバーを追加</span>
                </button>
                
                <div className={styles.emailHint}>
                  💬 招待メールが送信され、メンバーが参加するとグループに追加されます
                </div>
              </div>
            </div>
          </form>
        </div>
        
        {/* Enhanced Footer */}
        <div className={styles.footer}>
          <div className={styles.footerInfo}>
            <span className={styles.infoIcon}>ℹ️</span>
            <span className={styles.infoText}>グループ作成後にメンバーを追加することもできます</span>
          </div>
          <div className={styles.footerActions}>
            <button
              type="button"
              onClick={onClose}
              className={styles.cancelButton}
            >
              キャンセル
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || !formData.name.trim()}
              className={styles.submitButton}
            >
              {loading ? (
                <>
                  <div className={styles.loading} />
                  <span>作成中...</span>
                </>
              ) : (
                <>
                  <Sparkles className={styles.submitIcon} />
                  <span>グループを作成</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateGroupForm;