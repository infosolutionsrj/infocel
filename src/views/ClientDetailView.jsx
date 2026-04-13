// src/views/ClientDetailView.jsx (COMPLETO E COM HISTÓRICO)
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './ClientDetailView.module.css';
import { LuChevronRight } from 'react-icons/lu';

const ClientDetailView = ({ storeId }) => {
    const [client, setClient] = useState(null);
    const [serviceOrders, setServiceOrders] = useState([]);
    const [sales, setSales] = useState([]);
    const [summaryStats, setSummaryStats] = useState({ totalSpent: 0, osCount: 0 });
    const [loading, setLoading] = useState(true);
    const [expandedItem, setExpandedItem] = useState(null);
    const { clientId } = useParams();
    const navigate = useNavigate();

    useEffect(() => {
        if (!clientId || !storeId) return;
        const fetchAllClientData = async () => {
            setLoading(true);
            try {
                // Busca os dados do cliente
                const clientDocRef = doc(db, 'lojas', storeId, 'clientes', clientId);
                const clientSnap = await getDoc(clientDocRef);

                if (!clientSnap.exists()) {
                    toast.error("Cliente não encontrado.");
                    navigate('/clientes');
                    return;
                }
                setClient({ id: clientSnap.id, ...clientSnap.data() });

                // Busca as Ordens de Serviço
                const osQuery = query(collection(db, 'lojas', storeId, 'ordensDeServico'), where('clientId', '==', clientId), orderBy('createdAt', 'desc'));
                const osSnap = await getDocs(osQuery);
                const osData = osSnap.docs.map(d => ({id: d.id, ...d.data()}));
                setServiceOrders(osData);

                // Busca as Vendas
                const salesQuery = query(collection(db, 'lojas', storeId, 'sales'), where('customer.id', '==', clientId), orderBy('createdAt', 'desc'));
                const salesSnap = await getDocs(salesQuery);
                const salesData = salesSnap.docs.map(d => ({id: d.id, ...d.data()}));
                setSales(salesData);

                // Calcula as estatísticas
                const totalSpent = salesData.reduce((acc, sale) => acc + sale.total, 0);
                setSummaryStats({ totalSpent, osCount: osData.length });

            } catch (error) {
                toast.error("Erro ao buscar dados do cliente.");
                console.error(error);
            } finally {
                setLoading(false);
            }
        };
        fetchAllClientData();
    }, [clientId, storeId, navigate]);

    const handleToggleExpand = (id) => {
        setExpandedItem(expandedItem === id ? null : id);
    };

    if (loading) return <p>Carregando dados do cliente...</p>;
    if (!client) return <p>Cliente não encontrado.</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1 className={styles.title}>Detalhes de {client.name}</h1>
                <button className={styles.backButton} onClick={() => navigate('/clientes')}>&larr; Voltar para a Lista</button>
            </header>

            <div className={styles.summaryGrid}>
                <div className={styles.summaryCard}>
                    <h4>Total Gasto</h4>
                    <p>{summaryStats.totalSpent.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                </div>
                <div className={styles.summaryCard}>
                    <h4>Ordens de Serviço</h4>
                    <p>{summaryStats.osCount}</p>
                </div>
            </div>

            <div className={styles.historyContainer}>
                <div className={styles.historySection}>
                    <h2>Histórico de Ordens de Serviço</h2>
                    {serviceOrders.length > 0 ? serviceOrders.map(os => (
                        <div key={os.id} className={styles.historyItem} onClick={() => handleToggleExpand(`os-${os.id}`)}>
                            <div className={styles.itemHeader}>
                                <div className={styles.itemInfo}>
                                    <p className={styles.itemDate}>{os.createdAt?.toDate().toLocaleDateString('pt-BR')}</p>
                                    <p className={styles.itemTitle}>{`${os.deviceBrand} ${os.deviceModel} (OS: ${os.osNumber})`}</p>
                                    <p className={styles.itemStatus}>{os.status}</p>
                                </div>
                                <div style={{display: 'flex', alignItems: 'center'}}>
                                    <span className={styles.itemValue}>{(os.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                                    <LuChevronRight size={20} className={`${styles.expandIcon} ${expandedItem === `os-${os.id}` ? styles.expanded : ''}`} />
                                </div>
                            </div>
                            {expandedItem === `os-${os.id}` && (
                                <div className={styles.itemDetails}>
                                    <strong>Defeito Reclamado:</strong> {os.reportedIssue}
                                </div>
                            )}
                        </div>
                    )) : <p>Nenhuma Ordem de Serviço encontrada.</p>}
                </div>
                
                <div className={styles.historySection}>
                    <h2>Histórico de Compras</h2>
                    {sales.length > 0 ? sales.map(sale => (
                         <div key={sale.id} className={styles.historyItem} onClick={() => handleToggleExpand(`sale-${sale.id}`)}>
                            <div className={styles.itemHeader}>
                                <div className={styles.itemInfo}>
                                    <p className={styles.itemDate}>{sale.createdAt?.toDate().toLocaleDateString('pt-BR')}</p>
                                    <p className={styles.itemTitle}>{`Compra #${sale.cupomNumber}`}</p>
                                </div>
                                <div style={{display: 'flex', alignItems: 'center'}}>
                                    <span className={styles.itemValue}>{(sale.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                                     <LuChevronRight size={20} className={`${styles.expandIcon} ${expandedItem === `sale-${sale.id}` ? styles.expanded : ''}`} />
                                </div>
                            </div>
                            {expandedItem === `sale-${sale.id}` && (
                                <div className={styles.itemDetails}>
                                    <ul>
                                        {sale.items.map(item => (
                                            <li key={item.id}>{item.quantity}x {item.name}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )) : <p>Nenhuma compra encontrada.</p>}
                </div>
            </div>
        </div>
    );
};

export default ClientDetailView;