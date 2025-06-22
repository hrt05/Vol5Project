'use client';

import React from 'react';
import styles from './GroupsLayout.module.css';

interface GroupsLayoutProps {
  children: React.ReactNode;
  sidebar: React.ReactNode;
  header?: React.ReactNode;
  className?: string;
}

const GroupsLayout: React.FC<GroupsLayoutProps> = ({
  children,
  sidebar,
  header,
  className = ''
}) => {
  return (
    <div className={`${styles.pageContainer} ${className}`}>
      <div className={styles.pageWrapper}>
        {header && (
          <div className={styles.headerSection}>
            {header}
          </div>
        )}
        
        <div className={styles.mainLayout}>
          <div className={styles.sidebar}>
            {sidebar}
          </div>
          
          <div className={styles.mainContent}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GroupsLayout;