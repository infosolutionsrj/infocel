import React from 'react';
import styles from './Form.module.css';

const CheckboxField = ({ label, ...props }) => (
  <div className={styles.checkboxGroup}>
    <input type="checkbox" className={styles.checkbox} {...props} />
    <label className={styles.checkboxLabel}>{label}</label>
  </div>
);

export default CheckboxField;