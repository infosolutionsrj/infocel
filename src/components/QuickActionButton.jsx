// src/components/QuickActionButton.jsx
import React from 'react';
import styles from './QuickActionButton.module.css';

const QuickActionButton = ({ text, icon, color, onClick }) => (
  <button
    onClick={onClick}
    className={styles.button}
    style={{ backgroundColor: color }}
  >
    {icon}
    <span>{text}</span>
  </button>
);

export default QuickActionButton;