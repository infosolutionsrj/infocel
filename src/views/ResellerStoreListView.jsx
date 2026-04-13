// src/views/ResellerStoreListView.jsx - VERSÃO COM BUSCA, FILTROS E CORREÇÕES

import React, { useState, useEffect, useCallback, useMemo } from 'react'; // Adicionado useMemo
import { useNavigate } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { signInWithCustomToken, getAuth } from 'firebase/auth';
import { functions } from '../firebaseConfig';
import toast from 'react-hot-toast';

import styles from './ClientListView.module.css'; 

import { LuPlus, LuPencil, LuTrash2, LuShield, LuShieldOff, LuLogIn } from 'react-icons/lu';
import { BsWhatsapp } from 'react-icons/bs';
import PaymentHistoryModal from '../components/PaymentHistoryModal';
import WhatsAppControlModal from '../components/WhatsAppControlModal';

// Chamadas para as Cloud Functions
const getEnrichedResellerStoresCallable = httpsCallable(functions, 'getEnrichedResellerStores');
const generateImpersonationTokenByResellerCallable = httpsCallable(functions, 'generateImpersonationTokenByReseller');
const updateStoreStatusByResellerCallable = httpsCallable(functions, 'updateStoreStatusByReseller');
const deleteStoreByResellerCallable = httpsCallable(functions, 'deleteStoreByReseller');

const ResellerStoreListView = () => {
    const navigate = useNavigate();
    const [stores, setStores] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedStore, setSelectedStore] = useState(null);
    const [managingWppStore, setManagingWppStore] = useState(null);

    // ▼▼▼ NOVO: Estados para a busca e filtros ▼▼▼
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('todos');

    const fetchStores = useCallback(async () => {
        setLoading(true);
        try {
            const result = await getEnrichedResellerStoresCallable();
            setStores(result.data);
        } catch (error) {
            console.error("Erro ao buscar lojas:", error);
            toast.error(error.message || "Não foi possível carregar as lojas.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStores();
    }, [fetchStores]);

    // ▼▼▼ NOVO: Lógica de filtragem ▼▼▼
    const filteredStores = useMemo(() => {
        return stores.filter(store => {
            const matchesStatus = statusFilter === 'todos' || store.status === statusFilter;
            const matchesSearch = searchTerm === '' ||
                (store.name && store.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (store.email && store.email.toLowerCase().includes(searchTerm.toLowerCase()));
            return matchesStatus && matchesSearch;
        });
    }, [stores, searchTerm, statusFilter]);


    const handleImpersonate = async (storeId) => {
        const toastId = toast.loading("A entrar na loja...");
        try {
            const result = await generateImpersonationTokenByResellerCallable({ storeId });
            const localAuth = getAuth();
            await signInWithCustomToken(localAuth, result.data.token);
            toast.success("Login efetuado com sucesso!", { id: toastId });
            window.location.href = '/dashboard';
        } catch (error) {
            toast.error(error.message || "Falha ao entrar na loja.", { id: toastId });
        }
    };

    const handleToggleStatus = async (storeId, currentStatus) => {
        const newStatus = currentStatus === 'ativo' ? 'bloqueado' : 'ativo';
        const action = newStatus === 'bloqueado' ? 'Bloquear' : 'Desbloquear';
        if (window.confirm(`Tem a certeza de que deseja ${action.toLowerCase()} esta loja?`)) {
            try {
                await updateStoreStatusByResellerCallable({ storeId, newStatus });
                toast.success(`Loja ${action.toLowerCase()} com sucesso!`);
                fetchStores();
            } catch (error) {
                toast.error(error.message);
            }
        }
    };

    const handleDelete = async (storeId, storeName) => {
        if (window.confirm(`ATENÇÃO: Deseja excluir permanentemente a loja "${storeName}" e todos os seus dados? Esta ação não pode ser desfeita.`)) {
            try {
                await deleteStoreByResellerCallable({ storeId });
                toast.success("Loja excluída com sucesso!");
                fetchStores();
            } catch (error) {
                toast.error(error.message);
            }
        }
    };

    const getPaymentStatus = (dueDate) => {
        if (!dueDate) return { text: 'N/D', className: styles.statusInactive };
        let jsDate;
        if (dueDate && typeof dueDate._seconds === 'number') jsDate = new Date(dueDate._seconds * 1000);
        else if (typeof dueDate.toDate === 'function') jsDate = dueDate.toDate();
        else jsDate = new Date(dueDate);
        if (isNaN(jsDate.getTime())) return { text: 'Inválida', className: styles.statusInactive };
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (jsDate < today) return { text: 'Atrasado', className: styles.statusOverdue };
        return { text: 'Em Dia', className: styles.statusOnTime };
    };

    const formatDate = (date) => {
        if (!date) return 'Nenhuma';
        let jsDate;
        if (date && typeof date._seconds === 'number') jsDate = new Date(date._seconds * 1000);
        else if (typeof date.toDate === 'function') jsDate = date.toDate();
        else jsDate = new Date(date);
        if (isNaN(jsDate.getTime())) return 'Inválida';
        return jsDate.toLocaleDateString('pt-BR');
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
                    <h1>Minhas Lojas</h1>
                    <button className={styles.addButton} onClick={() => navigate('/revendedor/lojas/nova')}>
                        <LuPlus size={18} /><span>Nova Loja</span>
                    </button>
                </header>

                {/* ▼▼▼ NOVO: Barra de busca e filtros ▼▼▼ */}
                <div className={styles.filterContainer}>
                    <input
                        type="text"
                        placeholder="Pesquisar por nome ou email..."
                        className={styles.searchInput}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <div className={styles.filterButtons}>
                        <button onClick={() => setStatusFilter('todos')} className={statusFilter === 'todos' ? styles.activeFilter : ''}>Todas</button>
                        <button onClick={() => setStatusFilter('ativo')} className={statusFilter === 'ativo' ? styles.activeFilter : ''}>Ativas</button>
                        <button onClick={() => setStatusFilter('bloqueado')} className={statusFilter === 'bloqueado' ? styles.activeFilter : ''}>Bloqueadas</button>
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
                            {/* ▼▼▼ ALTERADO: Mapeando a lista filtrada ▼▼▼ */}
                            {filteredStores.length > 0 ? (
                                filteredStores.map(store => {
                                    const paymentStatus = getPaymentStatus(store.dueDate);
                                    return (
                                        <tr key={store.id}>
                                            <td><img src={store.logoUrl || 'https://via.placeholder.com/150'} alt={`Logo de ${store.name}`} className={styles.storeLogo} onError={handleImageError} /></td>
                                            <td onClick={() => setSelectedStore(store)} className={styles.clickableName}>{store.name}</td>
                                            <td><span className={store.status === 'ativo' ? styles.statusActive : styles.statusBlocked}>{store.status}</span></td>
                                            <td>{store.osCountLast30Days}</td>
                                            <td>{formatDate(store.lastActivityDate)}</td>
                                            <td><div className={styles.wppIconContainer} onClick={() => setManagingWppStore(store)} title="Gerir Conexão WhatsApp"><BsWhatsapp /></div></td>
                                            <td>{formatDate(store.dueDate)}</td>
                                            <td><span className={paymentStatus.className}>{paymentStatus.text}</span></td>
                                            <td>
                                                <div className={styles.actionsContainer}>
                                                    <button className={`${styles.actionButton} ${styles.iconButton}`} onClick={() => navigate(`/revendedor/lojas/editar/${store.id}`)} title="Editar"><LuPencil size={16} /></button>
                                                    <button className={`${styles.actionButton} ${styles.impersonateButton}`} onClick={() => handleImpersonate(store.id)} title="Aceder como Admin da Loja"><LuLogIn size={16} /></button>
                                                    
                                                    {/* ▼▼▼ BUG CORRIGIDO AQUI ▼▼▼ */}
                                                    {store.status === 'ativo' ? (
                                                        <button className={`${styles.actionButton} ${styles.blockButton}`} onClick={() => handleToggleStatus(store.id, store.status)} title="Bloquear"><LuShieldOff size={16} /></button>
                                                    ) : (
                                                        <button className={`${styles.actionButton} ${styles.unblockButton}`} onClick={() => handleToggleStatus(store.id, store.status)} title="Desbloquear"><LuShield size={16} /></button>
                                                    )}

                                                    <button className={`${styles.actionButton} ${styles.deleteButton}`} onClick={() => handleDelete(store.id, store.name)} title="Excluir"><LuTrash2 size={16} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="9" className={styles.noClients}>Nenhuma loja encontrada com os filtros atuais.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {selectedStore && (
                <PaymentHistoryModal 
                    store={selectedStore} 
                    onClose={() => setSelectedStore(null)} 
                    markAsPaidCallable={httpsCallable(functions, 'markPaymentAsPaidByReseller')}
                    getPaymentsCallable={httpsCallable(functions, 'getStorePaymentsByReseller')}
                    onPaymentUpdated={fetchStores}
                />
            )}
            
            {managingWppStore && (
                <WhatsAppControlModal 
                    store={managingWppStore} 
                    onClose={() => setManagingWppStore(null)}
                />
            )}
        </>
    );
};

export default ResellerStoreListView;