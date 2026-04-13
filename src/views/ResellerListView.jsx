// src/views/ResellerListView.jsx - VERSÃO COM AÇÕES DE BLOQUEAR E EXCLUIR

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './ClientListView.module.css'; // Reutilizando os estilos existentes
import { LuPlus, LuPencil, LuTrash2, LuShieldOff, LuShield } from 'react-icons/lu';

// Funções do backend
const getEnrichedResellersListCallable = httpsCallable(functions, 'getEnrichedResellersList');
const deleteResellerCallable = httpsCallable(functions, 'deleteReseller'); // NOVO
const updateResellerStatusCallable = httpsCallable(functions, 'updateResellerStatus'); // NOVO

const ResellerListView = () => {
    const navigate = useNavigate();
    const [resellers, setResellers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('todos');

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const result = await getEnrichedResellersListCallable();
                setResellers(result.data);
            } catch (error) {
                toast.error("Erro ao carregar a lista de revendedores.");
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, []);

    const filteredResellers = useMemo(() => {
        return resellers.filter(reseller => {
            const matchesStatus = statusFilter === 'todos' || reseller.status === statusFilter;
            const matchesSearch = searchTerm === '' ||
                (reseller.name && reseller.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (reseller.email && reseller.email.toLowerCase().includes(searchTerm.toLowerCase()));
            return matchesStatus && matchesSearch;
        });
    }, [resellers, searchTerm, statusFilter]);

    // ▼▼▼ NOVAS FUNÇÕES PARA GERIR REVENDEDORES ▼▼▼

    const handleDeleteReseller = async (resellerId, resellerName) => {
        if (!window.confirm(`Tem a certeza de que deseja EXCLUIR o revendedor "${resellerName}"?\nEsta ação é IRREVERSÍVEL e irá apagar o acesso dele.`)) {
            return;
        }
        const toastId = toast.loading('A excluir revendedor...');
        try {
            await deleteResellerCallable({ resellerId });
            toast.success(`Revendedor "${resellerName}" excluído com sucesso!`, { id: toastId });
            setResellers(prev => prev.filter(r => r.id !== resellerId));
        } catch (error) {
            toast.error(error.message, { id: toastId });
        }
    };

    const handleUpdateStatus = async (resellerId, resellerName, newStatus) => {
        const actionText = newStatus === 'bloqueado' ? 'bloquear' : 'desbloquear';
        if (!window.confirm(`Tem a certeza de que deseja ${actionText} o revendedor "${resellerName}"?`)) {
            return;
        }
        const toastId = toast.loading(`A ${actionText} o revendedor...`);
        try {
            await updateResellerStatusCallable({ resellerId, newStatus });
            toast.success(`Revendedor ${actionText} com sucesso!`, { id: toastId });
            setResellers(prev => prev.map(r => r.id === resellerId ? { ...r, status: newStatus } : r));
        } catch (error) {
            toast.error(error.message, { id: toastId });
        }
    };
    
    // Funções de formatação
    const formatCurrency = (value) => (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const formatDate = (date) => date ? new Date(date._seconds * 1000).toLocaleDateString('pt-BR') : 'N/D';

    if (loading) {
        return <p>A carregar revendedores...</p>;
    }

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Revendedores</h1>
                <button className={styles.addButton} onClick={() => navigate('/superadmin/revendedores/novo')}>
                    <LuPlus size={18} /><span>Novo Revendedor</span>
                </button>
            </header>

            <div className={styles.filterContainer}>
                <input
                    type="text"
                    placeholder="Pesquisar por nome ou e-mail..."
                    className={styles.searchInput}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
                <div className={styles.filterButtons}>
                    <button onClick={() => setStatusFilter('todos')} className={statusFilter === 'todos' ? styles.activeFilter : ''}>Todos</button>
                    <button onClick={() => setStatusFilter('ativo')} className={statusFilter === 'ativo' ? styles.activeFilter : ''}>Ativos</button>
                    <button onClick={() => setStatusFilter('inativo')} className={statusFilter === 'inativo' ? styles.activeFilter : ''}>Inativos/Bloq.</button>
                </div>
            </div>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nome</th>
                            <th>Lojas Ativas / Limite</th>
                            <th>MRR</th>
                            <th>Vencimento</th>
                            <th>Status Pag.</th>
                            <th>Status Conta</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredResellers.map(reseller => (
                            <tr key={reseller.id}>
                                <td>{reseller.name}<br /><small>{reseller.email}</small></td>
                                <td>{reseller.storeCount || 0} / {reseller.maxStores}</td>
                                <td>{formatCurrency(reseller.mrr)}</td>
                                <td>{formatDate(reseller.dueDate)}</td>
                                <td><span className={reseller.paymentStatus === 'CONFIRMED' ? styles.statusOnTime : styles.statusOverdue}>{reseller.paymentStatus || 'PENDENTE'}</span></td>
                                <td><span className={reseller.status === 'ativo' ? styles.statusActive : styles.statusBlocked}>{reseller.status}</span></td>
                                <td>
                                    {/* ▼▼▼ NOVOS BOTÕES DE AÇÃO ADICIONADOS ▼▼▼ */}
                                    <div className={styles.actionsContainer}>
                                        <button className={`${styles.actionButton} ${styles.iconButton}`} onClick={() => navigate(`/superadmin/revendedores/editar/${reseller.id}`)} title="Editar"><LuPencil size={16} /></button>
                                        
                                        {reseller.status === 'ativo' ? (
                                            <button className={`${styles.actionButton} ${styles.blockButton}`} onClick={() => handleUpdateStatus(reseller.id, reseller.name, 'inativo')} title="Bloquear"><LuShieldOff size={16} /></button>
                                        ) : (
                                            <button className={`${styles.actionButton} ${styles.unblockButton}`} onClick={() => handleUpdateStatus(reseller.id, reseller.name, 'ativo')} title="Desbloquear"><LuShield size={16} /></button>
                                        )}
                                        
                                        <button className={`${styles.actionButton} ${styles.deleteButton}`} onClick={() => handleDeleteReseller(reseller.id, reseller.name)} title="Excluir"><LuTrash2 size={16} /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {filteredResellers.length === 0 && !loading && <p className={styles.noClients}>Nenhum revendedor encontrado.</p>}
            </div>
        </div>
    );
};

export default ResellerListView;