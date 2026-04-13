// src/components/StatCard.jsx
import React from 'react';
import styles from './StatCard.module.css';

const StatCard = ({ title, value, icon, color }) => (
  <div className={styles.card}>
    <div className={styles.info}>
      <h3>{title}</h3>
      <p>{value}</p>
    </div>
    <div className={styles.iconWrapper} style={{ backgroundColor: color }}>
      {icon}
    </div>
  </div>
);

export default StatCard;