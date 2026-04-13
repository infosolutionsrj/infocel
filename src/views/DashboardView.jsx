// src/views/DashboardView.jsx - VERSÃO COMBINADA

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebaseConfig';
import { collection, query, where, getDocs, orderBy, limit, doc, getDoc, setDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';

import { useAuth } from '../contexts/AuthContext'; 

import StatCard from '../components/StatCard';
import QuickActionButton from '../components/QuickActionButton';
import styles from './DashboardView.module.css';
import LowStockModal from '../components/LowStockModal';
import UpcomingInvoiceCard from '../components/UpcomingInvoiceCard';
import NotificationModal from '../components/NotificationModal';
import WelcomeModal from '../components/WelcomeModal'; // Import do modal de boas-vindas
import toast from 'react-hot-toast';
import { LuCopy, LuHeadphones } from 'react-icons/lu';

ChartJS.register(ArcElement, Tooltip, Legend);

// Ícones (sem alterações)
const ChartBarIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" /></svg>);
const CheckBadgeIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> );
const ClockIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> );
const DocumentPlusIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg> );
const ShoppingCartIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c.51 0 .962-.343 1.087-.835l1.823-6.841M16.5 3.75l-1.683 6.309" /></svg> );
const CurrencyDollarIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" style={{ width: '16px', height: '16px' }}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
const AlertIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.007H12v-.007z" /></svg>);
const FileTextIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" style={{ width: '20px', height: '20px' }}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m9.19 4.995a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
const PedidosIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.658-.463 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" /></svg>);


const DashboardView = () => {
    const navigate = useNavigate();
    const { currentUser, currentStore } = useAuth();
    const storeId = currentStore?.id;
    // Dentro de DashboardView, logo após a definição de 'storeId'

const WHATSAPP_SUPPORT_NUMBER = "5522981714165"; // <-- MUDE PARA O SEU NÚMERO DE SUPORTE!
const supportMessage = `Olá, preciso de ajuda com o sistema. Minha loja é ${currentStore?.name || 'Não identificada'}.`;
const whatsappLink = `https://wa.me/${WHATSAPP_SUPPORT_NUMBER}?text=${encodeURIComponent(supportMessage)}`;
    const [stats, setStats] = useState({ revenue: 0, profit: 0, salesCount: 0, averageTicket: 0, newOSCount: 0, lowStockCount: 0 });
    const [osFunnelData, setOsFunnelData] = useState({});
    const [topCustomers, setTopCustomers] = useState([]);
    const [topProducts, setTopProducts] = useState([]);
    const [topSellers, setTopSellers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [dateRange, setDateRange] = useState({ key: 'today', start: new Date(new Date().setHours(0,0,0,0)), end: new Date(new Date().setHours(23,59,59,999)) });
    const [pieChartData, setPieChartData] = useState({ labels: [], datasets: [] });
    const [isLowStockModalOpen, setIsLowStockModalOpen] = useState(false);
    const [lowStockItems, setLowStockItems] = useState([]);
    const [upcomingInvoices, setUpcomingInvoices] = useState([]);
    const [paymentAlert, setPaymentAlert] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
    const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState(false); // Estado para o modal de boas-vindas

    // Lógica para exibir o modal de boas-vindas
    useEffect(() => {
        if (currentStore?.status === 'demo' && currentStore?.hasSeenWelcomeModal === false) {
            setIsWelcomeModalOpen(true);
        }
    }, [currentStore]);

    const handleCloseWelcomeModal = async () => {
        setIsWelcomeModalOpen(false);
        if (storeId) {
            const storeRef = doc(db, 'lojas', storeId);
            await updateDoc(storeRef, { hasSeenWelcomeModal: true });
        }
    };

    const getStatusClassName = (status) => {
        return (status || '').replace(/\s+/g, '').replace(/\(|\)/g, '');
    };

    const handleCopyLink = () => {
        if (!currentStore?.subdomainSlug) return;
        const link = `${window.location.origin}/catalogo/${currentStore.subdomainSlug}`;
        navigator.clipboard.writeText(link).then(() => {
            toast.success('Link do catálogo copiado para a área de transferência!');
        }).catch(err => {
            console.error('Falha ao copiar o link: ', err);
            toast.error('Não foi possível copiar o link.');
        });
    };

    const fetchDashboardData = useCallback(async () => {
        if (!storeId) return;
        setIsLoading(true);
        try {
            const salesRef = collection(db, 'lojas', storeId, 'sales');
            const osRef = collection(db, 'lojas', storeId, 'ordensDeServico');
            
            const funnelOsQuery = query(osRef, where("status", "in", ["Aguardando Laudo", "Aguardando Aprovação", "Aprovado", "Em Andamento", "Pronto para Retirada"]));
            const finalizedOsQuery = query(osRef, where("status", "in", ["Finalizado", "Reprovado"]), where("finalizadoEm", ">=", dateRange.start), where("finalizadoEm", "<=", dateRange.end));
            const pendingPaymentQuery = query(collection(db, 'lojas', storeId, 'payments'), where("status", "==", "pending"), orderBy("dueDate", "asc"));

            const [
              salesSnapshot, 
              newOsSnapshot, 
              inventorySnapshot,
              funnelOsSnapshot,
              finalizedOsSnapshot,
              pendingPaymentSnap,
            ] = await Promise.all([
                getDocs(query(salesRef, where("createdAt", ">=", dateRange.start), where("createdAt", "<=", dateRange.end))), 
                getDocs(query(osRef, where("createdAt", ">=", dateRange.start), where("createdAt", "<=", dateRange.end))), 
                getDocs(collection(db, 'lojas', storeId, 'inventory')),
                getDocs(funnelOsQuery),
                getDocs(finalizedOsQuery),
                getDocs(pendingPaymentQuery),
            ]);
            
            if (!pendingPaymentSnap.empty) {
                const invoicesData = pendingPaymentSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setUpcomingInvoices(invoicesData);
                const firstInvoice = invoicesData[0];
                if (firstInvoice.dueDate && typeof firstInvoice.dueDate.toDate === 'function') {
                    const dueDateJs = firstInvoice.dueDate.toDate();
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const timeDiff = dueDateJs.getTime() - today.getTime();
                    const daysUntilDue = Math.ceil(timeDiff / (1000 * 3600 * 24));
                    if (daysUntilDue >= 0 && daysUntilDue <= 10) {
                        setPaymentAlert({ daysUntilDue, invoiceUrl: firstInvoice.invoiceUrl || '#' });
                    } else {
                        setPaymentAlert(null);
                    }
                }
            } else {
                setUpcomingInvoices([]);
                setPaymentAlert(null);
            }

            const lowStockItemsList = [];
            inventorySnapshot.forEach(doc => {
              const item = { id: doc.id, ...doc.data() };
              if (item.estoqueAtual <= item.estoqueMinimo && item.estoqueMinimo > 0 && item.tipo !== 'Mão de Obra') {
                lowStockItemsList.push(item);
              }
            });
            setLowStockItems(lowStockItemsList);

            let totalRevenue = 0, totalProfit = 0;
            const customerTotals = {}, productTotals = {}, sellerTotals = {}, paymentTotals = {};

            salesSnapshot.forEach(doc => {
                const sale = doc.data();
                totalRevenue += sale.total;

                const saleCost = sale.items.reduce((acc, item) => {
                    return acc + (item.cost || 0) * item.quantity;
                }, 0);
                
                totalProfit += (sale.total - saleCost);

                if (sale.customer?.name !== 'Cliente Avulso') {
                    customerTotals[sale.customer.name] = (customerTotals[sale.customer.name] || 0) + sale.total;
                }
                if (sale.seller?.name) {
                    sellerTotals[sale.seller.name] = (sellerTotals[sale.seller.name] || 0) + sale.total;
                }
                sale.items.forEach(item => {
                    if (item.type && item.type.toLowerCase() === 'item') {
                       productTotals[item.name] = (productTotals[item.name] || 0) + item.quantity;
                    }
                });
                sale.paymentMethods.forEach(pm => {
                    paymentTotals[pm.method] = (paymentTotals[pm.method] || 0) + pm.amount;
                });
            });

            setStats({
                revenue: totalRevenue,
                profit: totalProfit,
                salesCount: salesSnapshot.size,
                averageTicket: salesSnapshot.size > 0 ? totalRevenue / salesSnapshot.size : 0,
                newOSCount: newOsSnapshot.size,
                lowStockCount: lowStockItemsList.length,
            });
            
            setPieChartData({
                labels: Object.keys(paymentTotals),
                datasets: [{
                    label: ' Faturamento',
                    data: Object.values(paymentTotals),
                    backgroundColor: ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'],
                    borderColor: ['#FFFFFF'],
                    borderWidth: 2,
                }]
            });

            setTopCustomers(Object.entries(customerTotals).sort(([,a],[,b]) => b-a).slice(0, 4).map(([name, total]) => ({ name, total })));
            setTopProducts(Object.entries(productTotals).sort(([,a],[,b]) => b-a).slice(0, 5).map(([name, quantity]) => ({ name, quantity })));
            setTopSellers(Object.entries(sellerTotals).sort(([,a],[,b]) => b-a).slice(0, 4).map(([name, total]) => ({ name, total })));
            
            const funnelCounts = { 'Aguardando Laudo': 0, 'Aguardando Aprovação': 0, 'Aprovado': 0, 'Em Andamento': 0, 'Pronto para Retirada': 0 };
            funnelOsSnapshot.forEach(doc => {
                const status = doc.data().status;
                if (funnelCounts.hasOwnProperty(status)) {
                    funnelCounts[status]++;
                }
            });
            funnelCounts['Finalizado (período)'] = finalizedOsSnapshot.size;
            setOsFunnelData(funnelCounts);
        } catch (error) { 
            console.error("Erro ao buscar dados do dashboard:", error); 
        } 
        finally { setIsLoading(false); }
    }, [storeId, dateRange]);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    useEffect(() => {
        if (!currentUser || !currentUser.uid || !storeId) return;

        const ordersRef = collection(db, 'lojas', storeId, 'catalogOrders');
        const qOrders = query(ordersRef, where("status", "==", "pending"));
        const unsubscribeOrders = onSnapshot(qOrders, (querySnapshot) => {
            setPendingOrdersCount(querySnapshot.size);
        }, (error) => {
            console.error("Erro ao buscar pedidos do catálogo: ", error);
        });

        const qComms = query(collection(db, 'communications'), where('targetType', '==', 'store'), orderBy('sentAt', 'desc'), limit(5));
        const unsubscribeComms = onSnapshot(qComms, async (commsSnap) => {
            const unreadMessages = [];
            for (const commDoc of commsSnap.docs) {
                const readRef = doc(db, 'communications', commDoc.id, 'readBy', currentUser.uid);
                const readSnap = await getDoc(readRef);
                
                if (!readSnap.exists()) {
                    const commData = commDoc.data();
                    if (commData.recipients === 'ALL' || commData.recipients.includes(storeId)) {
                        unreadMessages.push({ id: commDoc.id, ...commData });
                    }
                }
            }
            setNotifications(unreadMessages);
        });

        return () => {
            unsubscribeOrders();
            unsubscribeComms();
        };
    }, [currentUser, storeId]);

    const markAsRead = async (messageId) => {
        if (!currentUser || !currentUser.uid) return;
        const readRef = doc(db, 'communications', messageId, 'readBy', currentUser.uid);
        await setDoc(readRef, { readAt: new Date() });
        setNotifications(prev => prev.filter(msg => msg.id !== messageId));
    };

    const handleDateRangeChange = (key) => {
        const end = new Date();
        const start = new Date();
        end.setHours(23, 59, 59, 999);
        if (key === 'today') start.setHours(0, 0, 0, 0);
        else if (key === '7days') { start.setDate(start.getDate() - 6); start.setHours(0, 0, 0, 0); }
        else if (key === '30days') { start.setDate(start.getDate() - 29); start.setHours(0, 0, 0, 0); }
        setDateRange({ key, start, end });
    };

    return (
        <div>
            <WelcomeModal 
                isOpen={isWelcomeModalOpen}
                onClose={handleCloseWelcomeModal}
                storeName={currentStore?.name}
            />

            {notifications.length > 0 && (
                <NotificationModal 
                    notification={notifications[0]} 
                    onClose={() => markAsRead(notifications[0].id)} 
                />
            )}
           <header className={styles.header}>
    <h1 className={styles.title}>Dashboard</h1>
    
    <div className={styles.headerActions}>
        <div className={styles.dateFilter}>
            <button onClick={() => handleDateRangeChange('today')} className={dateRange.key === 'today' ? styles.active : ''}>Hoje</button>
            <button onClick={() => handleDateRangeChange('7days')} className={dateRange.key === '7days' ? styles.active : ''}>Últimos 7 Dias</button>
            <button onClick={() => handleDateRangeChange('30days')} className={dateRange.key === '30days' ? styles.active : ''}>Últimos 30 Dias</button>
        </div>
        <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className={styles.supportButton}>
            <LuHeadphones size={16} />
            <span>Suporte</span>
        </a>
    </div>
</header>

            {currentStore?.plan === 'Profissional' && currentStore?.catalogModule && currentStore?.subdomainSlug && (
                <div className={styles.shareLinkContainer}>
                    <span className={styles.shareLinkLabel}>Link do seu Catálogo:</span>
                    <div className={styles.shareLinkBox}>
                        {`${window.location.origin}/catalogo/${currentStore.subdomainSlug}`}
                    </div>
                    <button className={styles.copyButton} onClick={handleCopyLink} title="Copiar link">
                        <LuCopy size={18} />
                    </button>
                </div>
            )}
            
            <div className={styles.quickActionsContainer}>
                <div className={styles.mainActions}>
                    <QuickActionButton text="Nova Ordem de Serviço" icon={<DocumentPlusIcon />} color="#3b82f6" onClick={() => navigate('/os/novo')} />
                    <QuickActionButton text="Nova Venda (PDV)" icon={<ShoppingCartIcon />} color="#22c55e" onClick={() => navigate('/pdv')} />
                </div>
                 {paymentAlert && (
                    <div className={styles.paymentAlert}>
                        <FileTextIcon />
                        <span>
                            Sua fatura vence em <strong>{paymentAlert.daysUntilDue}</strong>
                            {paymentAlert.daysUntilDue === 1 ? ' dia' : ' dias'}.
                        </span>
                        <a href={paymentAlert.invoiceUrl} target="_blank" rel="noopener noreferrer" className={styles.payButton}>
                            <CurrencyDollarIcon />
                            Pagar Agora
                        </a>
                    </div>
                )}
            </div>
            <div className={styles.statGrid}>
                <StatCard title="Faturamento Total" value={isLoading ? '...' : stats.revenue.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})} icon={<ChartBarIcon />} color="rgb(96 165 250)" />
                <StatCard title="Lucro Total (Estimado)" value={isLoading ? '...' : stats.profit.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})} icon={<CurrencyDollarIcon />} color="rgb(34 197 94)" />
                <StatCard title="Ticket Médio" value={isLoading ? '...' : stats.averageTicket.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})} icon={<CheckBadgeIcon />} color="rgb(234 179 8)" />
                <div onClick={() => navigate('/catalogo')} style={{cursor: 'pointer'}}>
                    <StatCard 
                        title="Pedidos Pendentes (Catálogo)" 
                        value={isLoading ? '...' : pendingOrdersCount} 
                        icon={<PedidosIcon />} 
                        color="rgb(249 115 22)"
                    />
                </div>
                <StatCard title="Nº de Vendas" value={isLoading ? '...' : stats.salesCount} icon={<ShoppingCartIcon />} color="rgb(249 115 22)" />
                <StatCard title="Novas Ordens de Serviço" value={isLoading ? '...' : stats.newOSCount} icon={<ClockIcon />} color="rgb(139 92 246)" />
                <div onClick={() => setIsLowStockModalOpen(true)} style={{cursor: 'pointer'}}>
                    <StatCard title="Itens com Estoque Baixo" value={isLoading ? '...' : stats.lowStockCount} icon={<AlertIcon />} color="rgb(239 68 68)" />
                </div>
            </div>
            <div className={styles.bottomGrid}>
                <UpcomingInvoiceCard invoices={upcomingInvoices} />
                <div className={styles.chartContainer}>
                    <h2 className={styles.chartTitle}>Status da Oficina</h2>
                    {isLoading ? <p>Carregando...</p> : (
                        <ul className={styles.rankingList}>
                        {Object.entries(osFunnelData).map(([status, count]) => (
                            <li key={status} className={styles.rankingItem}>
                                <div className={styles.rankingLabel}>
                                    <span className={`${styles.statusTag} ${styles[getStatusClassName(status)]}`}>
                                        {status}
                                    </span>
                                </div>
                                <span className={styles.rankingValue}>{count}</span>
                            </li>
                        ))}
                        </ul>
                    )}
                </div>
                <div className={styles.chartContainer}>
                    <h2 className={styles.chartTitle}>Top 5 Itens Mais Vendidos</h2>
                    {isLoading ? <p>Carregando...</p> : (
                        <ul className={styles.rankingList}>
                            {topProducts.map((p, i) => <li key={i} className={styles.rankingItem}><span>{i + 1}. {p.name}</span><span className={styles.rankingValue}>{p.quantity} Unid.</span></li>)}
                        </ul>
                    )}
                </div>
                <div className={styles.chartContainer}>
                    <h2 className={styles.chartTitle}>Top 4 Vendedores</h2>
                    {isLoading ? <p>Carregando...</p> : (
                        <ul className={styles.rankingList}>
                            {topSellers.map((s, i) => <li key={i} className={styles.rankingItem}><span>{i + 1}. {s.name}</span><span className={styles.rankingValue}>{s.total.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</span></li>)}
                        </ul>
                    )}
                </div>
                <div className={styles.chartContainer}>
                    <h2 className={styles.chartTitle}>Top 4 Clientes</h2>
                    {isLoading ? <p>Carregando...</p> : (
                        <ul className={styles.rankingList}>
                           {topCustomers.map((c, i) => <li key={i} className={styles.rankingItem}><span>{i + 1}. {c.name}</span><span className={styles.rankingValue}>{c.total.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</span></li>)}
                        </ul>
                    )}
                </div>
                <div className={styles.chartContainer}>
                    <h2 className={styles.chartTitle}>Vendas por Forma de Pagamento</h2>
                    {isLoading ? <p>Carregando...</p> : (
                        <div style={{ height: '250px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                            <Pie data={pieChartData} />
                        </div>
                    )}
                </div>
            </div>
            
            <LowStockModal
                isOpen={isLowStockModalOpen}
                onClose={() => setIsLowStockModalOpen(false)}
                items={lowStockItems}
                storeId={storeId}
                onRefreshData={fetchDashboardData}
            />
        </div>
    );
};

export default DashboardView;