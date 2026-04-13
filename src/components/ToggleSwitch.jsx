// src/components/ToggleSwitch.jsx

import React from 'react';
import styles from './ToggleSwitch.module.css';

const ToggleSwitch = ({ label, checked, onChange, name }) => {
    const handleChange = (e) => {
        // Para o nosso caso, o valor será 'pos_and_catalog' se ligado, e 'pos_only' se desligado.
        const mockEvent = {
            target: {
                name: name,
                value: e.target.checked ? 'pos_and_catalog' : 'pos_only'
            }
        };
        onChange(mockEvent);
    };

    return (
        <div className={styles.wrapper}>
            <label className={styles.label}>{label}</label>
            <label className={styles.switch}>
                <input 
                    type="checkbox" 
                    checked={checked} 
                    onChange={handleChange}
                />
                <span className={`${styles.slider} ${styles.round}`}></span>
            </label>
        </div>
    );
};

export default ToggleSwitch;