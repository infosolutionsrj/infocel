import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './ClientListView.module.css';
import { LuPlus, LuPencil, LuTrash2, LuShieldOff, LuShield, LuLogIn } from 'react-icons/lu';
import { BsWhatsapp } from 'react-icons/bs';
import PaymentHistoryModal from '../components/PaymentHistoryModal';
import WhatsAppControlModal from '../components/WhatsAppControlModal';

const getEnrichedDirectStoresListCallable = httpsCallable(functions, 'getEnrichedDirectStoresList');
const updateStoreStatusCallable = httpsCallable(functions, 'updateStoreStatus');
const deleteStoreCallable = httpsCallable(functions, 'deleteStore');
const generateImpersonationTokenCallable = httpsCallable(functions, 'generateImpersonationToken');
const getStorePaymentsCallable = httpsCallable(functions, 'getStorePaymentsBySuperAdmin');
const markAsPaidCallable = httpsCallable(functions, 'markAsPaid');

const SuperAdminStoreListView = () => {
    const navigate = useNavigate();
    const [stores, setStores] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedStore, setSelectedStore] = useState(null);
    const [managingWppStore, setManagingWppStore] = useState(null);
    const [whatsappStatuses, setWhatsappStatuses] = useState({});
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('todos');

    const handleWppStatusUpdate = (storeId, newStatus) => {
        setWhatsappStatuses(prevStatuses => ({
            ...prevStatuses,
            [storeId]: newStatus.toUpperCase(),
        }));
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const result = await getEnrichedDirectStoresListCallable();
            setStores(result.data);
        } catch (error) {
            console.error("Erro ao buscar lojas diretas:", error);
            toast.error(error.message || "Não foi possível carregar os dados das lojas.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const filteredStores = useMemo(() => {
        return stores.filter(store => {
            const matchesStatus = statusFilter === 'todos' || store.status === statusFilter;
            const matchesSearch = searchTerm === '' ||
                (store.name && store.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (store.email && store.email.toLowerCase().includes(searchTerm.toLowerCase()));
            return matchesStatus && matchesSearch;
        });
    }, [stores, searchTerm, statusFilter]);

    const handleUpdateStoreStatus = async (storeId, newStatus) => {
        const actionText = newStatus === 'bloqueado' ? 'bloquear' : 'desbloquear';
        if (!window.confirm(`Tem a certeza de que deseja ${actionText} esta loja?`)) return;
        const toastId = toast.loading(`A ${actionText} a loja...`);
        try {
            await updateStoreStatusCallable({ storeId, newStatus });
            toast.dismiss(toastId);
            toast.success(`Loja ${actionText} com sucesso!`);
            loadData();
        } catch (error) {
            toast.dismiss(toastId);
            toast.error(error.message);
        }
    };

    const handleDeleteStore = async (storeId, storeName) => {
        if (!window.confirm(`Tem a certeza de que deseja EXCLUIR a loja "${storeName}"?\nEsta ação é IRREVERSÍVEL.`)) return;
        const toastId = toast.loading('A excluir loja...');
        try {
            await deleteStoreCallable({ storeId });
            toast.dismiss(toastId);
            toast.success(`Loja "${storeName}" excluída com sucesso!`);
            loadData();
        } catch (error) {
            toast.dismiss(toastId);
            toast.error(error.message);
        }
    };

    const handleImpersonate = async (targetUid) => {
        if (!targetUid) {
            toast.error("Esta loja não tem um administrador definido para personificação.");
            return;
        }
        const toastId = toast.loading('A gerar link de acesso...');
        try {
            const result = await generateImpersonationTokenCallable({ targetUid });
            const token = result.data.token;
            const loginUrl = `${window.location.origin}/login-com-token?token=${token}`;
            toast.dismiss(toastId);
            prompt("Copie este link e cole-o numa nova janela anónima:", loginUrl);
        } catch (error) {
            toast.dismiss(toastId);
            toast.error(error.message);
        }
    };

    const formatDate = (date) => {
        if (!date) return 'Nenhuma';
        const jsDate = date._seconds ? new Date(date._seconds * 1000) : new Date(date);
        if (isNaN(jsDate.getTime())) return 'Inválida';
        return jsDate.toLocaleDateString('pt-BR');
    };

    const getPaymentStatus = (dueDate) => {
        if (!dueDate) return { text: 'N/D', className: styles.statusInactive };
        const jsDueDate = dueDate._seconds ? new Date(dueDate._seconds * 1000) : new Date(dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (jsDueDate < today) return { text: 'Atrasado', className: styles.statusOverdue };
        return { text: 'Em Dia', className: styles.statusOnTime };
    };

    const handleImageError = (e) => {
        e.target.onerror = null;
        e.target.src = 'https://via.placeholder.com/150';
    };

    if (loading) {
        return <p>A carregar lojas...</p>;
    }

    return (
        <>
            <div className={styles.container}>
                <header className={styles.header}>
                    <h1>Minhas Lojas Diretas</h1>
                    <button className={styles.addButton} onClick={() => navigate('/superadmin/lojas/novo')}>
                        <LuPlus size={18} /><span>Nova Loja</span>
                    </button>
                </header>

                <div className={styles.filterContainer}>
                    <input
                        type="text"
                        placeholder="Buscar por nome ou email da loja..."
                        className={styles.searchInput}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <div className={styles.filterButtons}>
                        <button 
                            onClick={() => setStatusFilter('todos')} 
                            className={statusFilter === 'todos' ? styles.activeFilter : ''}
                        >
                            Todas
                        </button>
                        <button 
                            onClick={() => setStatusFilter('ativo')} 
                            className={statusFilter === 'ativo' ? styles.activeFilter : ''}
                        >
                            Ativas
                        </button>
                        <button 
                            onClick={() => setStatusFilter('bloqueado')} 
                            className={statusFilter === 'bloqueado' ? styles.activeFilter : ''}
                        >
                            Bloqueadas
                        </button>
                    </div>
                </div>

                <div className={styles.tableContainer}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Logo</th>
                                <th>Nome da Loja</th>
                                <th>Status da Loja</th>
                                <th>OS (Últimos 30d)</th>
                                <th>Última Atividade</th>
                                <th>WhatsApp</th>
                                <th>Vencimento</th>
                                <th>Status Pag.</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStores.map(store => {
                                const wppStatus = (whatsappStatuses[store.id] || 'UNKNOWN').toUpperCase();
                                const paymentStatus = getPaymentStatus(store.dueDate);
                                return (
                                    <tr key={store.id}>
                                        <td><img src={store.logoUrl || 'https://via.placeholder.com/150'} alt={`Logo de ${store.name}`} className={styles.storeLogo} onError={handleImageError} /></td>
                                        <td onClick={() => setSelectedStore(store)} className={styles.clickableName}>{store.name}</td>
                                        <td>
                                            {/* ▼▼▼ LÓGICA ATUALIZADA AQUI ▼▼▼ */}
                                            {store.status === 'demo' ? (
                                                <span className={styles.statusDemo}>DEMO</span>
                                            ) : (
                                                <span className={store.status === 'ativo' ? styles.statusActive : styles.statusBlocked}>
                                                    {store.status}
                                                </span>
                                            )}
                                        </td>
                                        <td>{store.osCountLast30Days}</td>
                                        <td>{formatDate(store.lastActivityDate)}</td>
                                        <td><div className={`${styles.wppIconContainer} ${styles['wppStatus' + wppStatus.replace(/ /g, '_')] || styles.wppIconContainerDefault}`} onClick={() => setManagingWppStore(store)} title="Gerir Conexão WhatsApp"><BsWhatsapp /></div></td>
                                        <td>{formatDate(store.dueDate)}</td>
                                        <td><span className={paymentStatus.className}>{paymentStatus.text}</span></td>
                                        <td>
                                            <div className={styles.actionsContainer}>
                                                <button className={`${styles.actionButton} ${styles.iconButton}`} onClick={() => navigate(`/superadmin/lojas/editar/${store.id}`)} title="Editar"><LuPencil size={16} /></button>
                                                <button className={`${styles.actionButton} ${styles.impersonateButton}`} onClick={() => handleImpersonate(store.adminUid)} title="Aceder como Admin da Loja"><LuLogIn size={16} /></button>
                                                {store.status === 'ativo' ? (
                                                    <button className={`${styles.actionButton} ${styles.blockButton}`} onClick={() => handleUpdateStoreStatus(store.id, 'bloqueado')} title="Bloquear"><LuShieldOff size={16} /></button>
                                                ) : (
                                                    <button className={`${styles.actionButton} ${styles.unblockButton}`} onClick={() => handleUpdateStoreStatus(store.id, 'ativo')} title="Desbloquear"><LuShield size={16} /></button>
                                                )}
                                                <button className={`${styles.actionButton} ${styles.deleteButton}`} onClick={() => handleDeleteStore(store.id, store.name)} title="Excluir"><LuTrash2 size={16} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {filteredStores.length === 0 && !loading && <p className={styles.noClients}>Nenhuma loja encontrada com os filtros atuais.</p>}
                </div>
            </div>
            
            {selectedStore && (<PaymentHistoryModal store={selectedStore} onClose={() => setSelectedStore(null)} getPaymentsCallable={getStorePaymentsCallable} markAsPaidCallable={markAsPaidCallable} onPaymentUpdated={loadData}/>)}
            {managingWppStore && (<WhatsAppControlModal store={managingWppStore} onClose={() => {setManagingWppStore(null);}} onStatusUpdate={(newStatus) => handleWppStatusUpdate(managingWppStore.id, newStatus)} />)}
        </>
    );
};

export default SuperAdminStoreListView;