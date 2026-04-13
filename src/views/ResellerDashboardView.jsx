import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { db } from '../firebaseConfig';
import { collection, query, where, orderBy, limit, getDocs, doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import toast from 'react-hot-toast';
import styles from './ResellerDashboardView.module.css';
import { useAuth } from '../contexts/AuthContext';
import ResellerStatCard from '../components/ResellerStatCard';
import NotificationModal from '../components/NotificationModal';

const getResellerDashboardData = httpsCallable(getFunctions(), 'getResellerDashboardData');

const ResellerDashboardView = () => {
    const { currentUser } = useAuth();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notifications, setNotifications] = useState([]);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                const result = await getResellerDashboardData();
                setStats(result.data);
            } catch (error) {
                toast.error("Erro ao carregar os dados do dashboard.");
                console.error("Erro ao buscar dados do revendedor:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchDashboardData();
    }, []);
    
    useEffect(() => {
        if (!currentUser || !currentUser.uid) return;

        const q = query(
            collection(db, 'communications'),
            where('targetType', '==', 'reseller'),
            orderBy('sentAt', 'desc'),
            limit(5)
        );

        const unsubscribe = onSnapshot(q, async (commsSnap) => {
            const unreadMessages = [];
            for (const commDoc of commsSnap.docs) {
                const readRef = doc(db, 'communications', commDoc.id, 'readBy', currentUser.uid);
                const readSnap = await getDoc(readRef);

                if (!readSnap.exists()) {
                    const commData = commDoc.data();
                    if (commData.recipients === 'ALL' || commData.recipients.includes(currentUser.uid)) {
                        unreadMessages.push({ id: commDoc.id, ...commData });
                    }
                }
            }
            setNotifications(unreadMessages);
        });
        
        return () => unsubscribe();
    }, [currentUser]);

    const markAsRead = async (messageId) => {
        if (!currentUser || !currentUser.uid) return;
        const readRef = doc(db, 'communications', messageId, 'readBy', currentUser.uid);
        await setDoc(readRef, { readAt: new Date() });
        setNotifications(prev => prev.filter(msg => msg.id !== messageId));
    };

    const formatCurrency = (value) => {
        if (typeof value !== 'number') return 'R$ 0,00';
        return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    };

    return (
        <div className={styles.container}>
            {notifications.length > 0 && (
                <NotificationModal 
                    notification={notifications[0]} 
                    onClose={() => markAsRead(notifications[0].id)} 
                />
            )}
            <div className={styles.header}>
                <h1>Painel do Revendedor</h1>
                <p>Olá, <strong>{currentUser?.name || currentUser?.email}</strong>!</p>
            </div>

            <div className={styles.statGrid}>
                <ResellerStatCard 
                    title="Lojas Ativas"
                    value={stats?.activeStores}
                    total={stats?.maxStores}
                    icon="stores"
                    isLoading={loading}
                />
                <ResellerStatCard 
                    title="Receita Mensal (MRR)"
                    value={formatCurrency(stats?.mrr)}
                    icon="mrr"
                    isLoading={loading}
                />
            </div>

            <div className={styles.ctaContainer}>
                <h2>Gestão de Lojas</h2>
                <p>Crie novas lojas para os seus clientes ou gira as existentes.</p>
                <Link to="/revendedor/lojas/nova" className={styles.ctaButton}>
                    + Criar Nova Loja
                </Link>
            </div>
        </div>
    );
};

export default ResellerDashboardView;