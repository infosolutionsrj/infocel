import React from 'react';
import styles from './ResellerStatCard.module.css';
import { LuStore, LuDollarSign } from 'react-icons/lu';

const ResellerStatCard = ({ title, value, total, icon, isLoading }) => {
    const getIcon = () => {
        switch (icon) {
            case 'stores': return <LuStore />;
            case 'mrr': return <LuDollarSign />;
            default: return null;
        }
    };

    const displayValue = isLoading ? '...' : (
        total ? `${value} / ${total}` : value
    );

    return (
        <div className={styles.card}>
            <div className={styles.iconWrapper}>
                {getIcon()}
            </div>
            <div className={styles.content}>
                <span className={styles.title}>{title}</span>
                <span className={styles.value}>{displayValue}</span>
            </div>
        </div>
    );
};

export default ResellerStatCard;