import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

export const useUsageLimit = () => {
    const { currentStore, refreshStoreData } = useAuth();
    const [isBlocked, setIsBlocked] = useState(false);
    const [blockReason, setBlockReason] = useState('');

    useEffect(() => {
        if (currentStore?.status !== 'demo') {
            setIsBlocked(false);
            return;
        }

        const limits = currentStore.limits;
        const usage = currentStore.usage;

        if (usage.inventoryItems >= limits.inventoryItems) {
            setIsBlocked(true);
            setBlockReason('limite de itens no estoque');
        } else if (usage.serviceOrders >= limits.serviceOrders) {
            setIsBlocked(true);
            setBlockReason('limite de Ordens de Serviço');
        } else if (usage.sales >= limits.sales) {
            setIsBlocked(true);
            setBlockReason('limite de vendas');
        } else {
            setIsBlocked(false);
            setBlockReason('');
        }
    }, [currentStore]);

    return { isBlocked, blockReason, refreshStoreData };
};