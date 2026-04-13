import React from 'react';
import styles from './TextareaField.module.css'; // Importando o novo arquivo de estilos

const TextareaField = ({ label, name, value, onChange, placeholder }) => {
  return (
    <div className={styles.formGroup}>
      {label && <label htmlFor={name} className={styles.label}>{label}</label>}
      <textarea
        id={name}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={styles.textarea}
        rows="4" // Define uma altura inicial padrão
      />
    </div>
  );
};

export default TextareaField;