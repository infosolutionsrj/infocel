// src/components/SuperAdminStatCard.jsx

import React from 'react';
import styles from './SuperAdminStatCard.module.css';

const SuperAdminStatCard = ({ title, value, icon, isLoading }) => {
  return (
    <div className={styles.card}>
      <div className={styles.iconWrapper}>
        {icon}
      </div>
      <div className={styles.textWrapper}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.value}>{isLoading ? '...' : value}</p>
      </div>
    </div>
  );
};

export default SuperAdminStatCard;