// src/views/CatalogOrderListView.jsx - VERSÃO COM SOM DE ALERTA PERSISTENTE

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { db, functions } from '../firebaseConfig';
import { httpsCallable } from 'firebase/functions';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import toast from 'react-hot-toast';
import styles from './CatalogOrderListView.module.css';

const updateOrderStatusFn = httpsCallable(functions, 'updateCatalogOrderStatus');

const CatalogOrderListView = () => {
    const { currentStore } = useAuth();
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [filteredOrders, setFilteredOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const isInitialLoad = useRef(true);

    // ▼▼▼ 1. Criamos uma referência para guardar nosso objeto de áudio ▼▼▼
    const notificationSoundRef = useRef(null);

    // ▼▼▼ 2. Este useEffect executa apenas uma vez para preparar o áudio ▼▼▼
    useEffect(() => {
        // Prepara o objeto de áudio quando o componente é montado
        const audio = new Audio('/sounds/notification.mp3');
        audio.loop = true; // Define que o som tocará em loop
        notificationSoundRef.current = audio;

        // Função de limpeza para pausar o som se o usuário sair da página
        return () => {
            audio.pause();
            audio.currentTime = 0;
        };
    }, []); // O array vazio [] garante que isto execute apenas uma vez

    // ▼▼▼ 3. Este useEffect agora controla se o som toca ou para ▼▼▼
    useEffect(() => {
        const audio = notificationSoundRef.current;
        if (!audio) return;

        // Verifica se existe ALGUM pedido com o status 'pending' na lista
        const hasPendingOrders = orders.some(order => order.status === 'pending');

        if (hasPendingOrders) {
            // Se existem pedidos pendentes e o som está pausado, toca o som
            if (audio.paused) {
                audio.play().catch(error => {
                    console.warn("O som de notificação precisa de interação do usuário para começar.", error);
                });
            }
        } else {
            // Se NÃO existem pedidos pendentes, para o som
            audio.pause();
            audio.currentTime = 0; // Reinicia o áudio para a próxima vez
        }

    }, [orders]); // Este efeito executa sempre que a lista de 'orders' mudar

    // useEffect que ouve os pedidos em tempo real (lógica de som foi removida daqui)
    useEffect(() => {
        if (!currentStore?.id) return;
        setLoading(true);
        const ordersRef = collection(db, 'lojas', currentStore.id, 'catalogOrders');
        const q = query(ordersRef, orderBy('createdAt', 'desc'));

        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const ordersData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Mostra um toast na primeira vez que um pedido pendente aparece na carga inicial
            if (isInitialLoad.current && ordersData.some(o => o.status === 'pending')) {
                 toast('Existem pedidos pendentes!', { icon: '🔔' });
            }
            isInitialLoad.current = false;
            
            setOrders(ordersData);
            setLoading(false);
        }, (error) => {
            console.error("Erro ao ouvir os pedidos: ", error);
            toast.error("Não foi possível carregar os pedidos em tempo real.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [currentStore?.id]);
    
    // useEffect para filtrar os pedidos (sem alterações)
    useEffect(() => {
        const showCompleted = currentStore?.showCompletedOrders || false;
        if (showCompleted) {
            setFilteredOrders(orders);
        } else {
            const activeOrders = orders.filter(order => order.status !== 'completed' && order.status !== 'cancelled');
            setFilteredOrders(activeOrders);
        }
    }, [orders, currentStore]);

    const handleUpdateStatus = async (orderId, newStatus) => {
        const confirmationText = newStatus === 'confirmed' 
            ? 'Tem certeza que deseja confirmar este pedido?' 
            : 'Tem certeza que deseja cancelar este pedido?';

        if (window.confirm(confirmationText)) {
            const toastId = toast.loading('Atualizando status...');
            try {
                await updateOrderStatusFn({ orderId, newStatus });
                toast.success('Status atualizado!', { id: toastId });
            } catch (error) {
                console.error("Erro ao atualizar status:", error);
                toast.error(error.message || 'Falha ao atualizar.', { id: toastId });
            }
        }
    };
    
    // ... (resto do seu componente, handleLaunchToPDV, getStatusLabel, JSX, etc., permanece o mesmo)
    const handleLaunchToPDV = (order) => {
        const cartForPDV = order.items.map(item => ({
            id: item.itemId, name: item.itemName, price: item.price,
            quantity: item.quantity, type: 'Item',
        }));
        const customerForPDV = { id: null, name: order.customerName, phone: order.customerContact };
        navigate('/pdv', { state: { cart: cartForPDV, customer: customerForPDV, sourceOrder: { id: order.id } } });
    };

    const getStatusLabel = (status) => {
        switch (status) {
            case 'pending': return 'Pendente';
            case 'confirmed': return 'Confirmado';
            case 'cancelled': return 'Cancelado';
            case 'completed': return 'Finalizado';
            default: return status;
        }
    };

    if (loading) {
        return <p>A carregar pedidos do catálogo...</p>;
    }

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1 className={styles.title}>Pedidos do Catálogo Online</h1>
            </header>
            {filteredOrders.length === 0 ? (
                <p>Nenhum pedido a ser exibido no momento.</p>
            ) : (
                <div className={styles.cardsGrid}>
                    {filteredOrders.map(order => (
                        <div key={order.id} className={styles.card}>
                            <div className={styles.cardHeader}>
                                <strong>Pedido de: {order.customerName}</strong>
                                <span className={`${styles.status} ${styles[order.status]}`}>
                                    {getStatusLabel(order.status)}
                                </span>
                            </div>
                            <div className={styles.cardBody}>
                                <p><strong>Contato:</strong> {order.customerContact}</p>
                                <div className={styles.itemsList}>
                                    <strong>Itens:</strong>
                                    <ul>
                                        {order.items.map((item, index) => (
                                            <li key={index}>
                                                {item.quantity}x {item.itemName} - {(item.price || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                <p><strong>Pagamento:</strong> {order.paymentMethod}</p>
                            </div>
                            <div className={styles.cardActions}>
                                {order.status === 'pending' && (
                                    <>
                                        <button onClick={() => handleUpdateStatus(order.id, 'cancelled')} className={`${styles.actionButton} ${styles.cancelButton}`}>
                                            Cancelar
                                        </button>
                                        <button onClick={() => handleUpdateStatus(order.id, 'confirmed')} className={`${styles.actionButton} ${styles.confirmButton}`}>
                                            Confirmar Pedido
                                        </button>
                                    </>
                                )}
                                {order.status === 'confirmed' && (
                                    <button onClick={() => handleLaunchToPDV(order)} className={`${styles.actionButton} ${styles.launchButton}`}>
                                        Lançar Venda no PDV
                                    </button>
                                )}
                            </div>
                            <div className={styles.cardFooter}>
                                <small>Recebido em: {order.createdAt?.toDate().toLocaleString('pt-BR')}</small>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default CatalogOrderListView;