import React from 'react';
import styles from './Form.module.css';

const SelectField = ({ label, children, ...props }) => (
  <div className={styles.formGroup}>
    {label && <label className={styles.label}>{label}</label>}
    <select className={styles.select} {...props}>
      {children}
    </select>
  </div>
);

export default SelectField;