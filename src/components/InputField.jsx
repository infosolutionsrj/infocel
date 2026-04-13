// src/components/InputField.jsx (VERSÃO FINAL E CORRETA)
import React from 'react';
import styles from './InputField.module.css';

const InputField = ({ label, name, ...props }) => {
  return (
    <div className={styles.inputGroup}>
      {label && <label htmlFor={name} className={styles.label}>{label}</label>}
      <input
        id={name}
        name={name}
        className={styles.input}
        {...props}
      />
    </div>
  );
};

export default InputField;