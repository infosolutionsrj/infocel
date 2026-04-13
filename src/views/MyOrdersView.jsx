// src/views/MyOrdersView.jsx - NOVO ARQUIVO

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebaseConfig';
import toast from 'react-hot-toast';
import OrderDetailModal from '../components/OrderDetailModal';
import styles from './MyOrdersView.module.css'; // Vamos criar este arquivo de estilo
import { useNavigate } from 'react-router-dom';

const getCustomerOrdersFn = httpsCallable(functions, 'getCustomerOrders');

const MyOrdersView = () => {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeFilter, setActiveFilter] = useState('all');
    const [selectedOrder, setSelectedOrder] = useState(null);
    const navigate = useNavigate();

    const fetchOrders = useCallback(async () => {
        setLoading(true);
        try {
            const result = await getCustomerOrdersFn();
            setOrders(result.data);
        } catch (error) {
            toast.error(error.message || "Não foi possível carregar os pedidos.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    const filteredOrders = useMemo(() => {
        if (activeFilter === 'all') {
            return orders;
        }
        return orders.filter(order => order.status === activeFilter);
    }, [orders, activeFilter]);

    const handleViewDetails = (order) => {
        setSelectedOrder(order);
    };

    const getStatusLabel = (status) => {
        // ... (função getStatusLabel como no modal)
        switch (status) {
            case 'pending': return { text: 'Pendente', color: '#f59e0b' };
            case 'confirmed': return { text: 'Confirmado', color: '#22c55e' };
            case 'cancelled': return { text: 'Cancelado', color: '#ef4444' };
            case 'completed': return { text: 'Finalizado', color: '#6b7280' };
            default: return { text: status, color: '#6b7280' };
        }
    };
    
    if (loading) return <p className={styles.loadingText}>Carregando seus pedidos...</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <button onClick={() => navigate(-1)} className={styles.backButton}>&larr;</button>
                <h1>Meus Pedidos</h1>
            </header>

            <div className={styles.filterContainer}>
                <button onClick={() => setActiveFilter('all')} className={activeFilter === 'all' ? styles.activeFilter : ''}>Todos</button>
                <button onClick={() => setActiveFilter('pending')} className={activeFilter === 'pending' ? styles.activeFilter : ''}>Pendentes</button>
                <button onClick={() => setActiveFilter('confirmed')} className={activeFilter === 'confirmed' ? styles.activeFilter : ''}>Confirmados</button>
                <button onClick={() => setActiveFilter('completed')} className={activeFilter === 'completed' ? styles.activeFilter : ''}>Finalizados</button>
            </div>

            <main className={styles.orderList}>
                {filteredOrders.length === 0 ? (
                    <p className={styles.noOrdersText}>Nenhum pedido encontrado.</p>
                ) : (
                    filteredOrders.map(order => (
                        <div key={order.id} className={styles.orderCard} onClick={() => handleViewDetails(order)}>
                            <div className={styles.orderInfo}>
                                <span>Pedido de {order.createdAt?.toDate().toLocaleDateString('pt-BR')}</span>
                                <strong>{(order.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                            </div>
                            <span className={styles.orderStatus} style={{ backgroundColor: getStatusLabel(order.status).color }}>
                                {getStatusLabel(order.status).text}
                            </span>
                        </div>
                    ))
                )}
            </main>
            
            <OrderDetailModal 
                isOpen={!!selectedOrder}
                onClose={() => setSelectedOrder(null)}
                order={selectedOrder}
            />
        </div>
    );
};

export default MyOrdersView;