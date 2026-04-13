// src/views/SuperAdminManagementView.jsx - VERSÃO COM LAYOUT MELHORADO

import React, { useState, useEffect } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebaseConfig';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import styles from './SuperAdminManagementView.module.css';
import { LuPlus, LuUserCog, LuTrash2 } from 'react-icons/lu';

// Funções do backend que vamos usar
const listSuperAdminsCallable = httpsCallable(functions, 'listSuperAdmins');
const createAndPromoteSuperAdminCallable = httpsCallable(functions, 'createAndPromoteSuperAdmin');
const revokeSuperAdminCallable = httpsCallable(functions, 'revokeSuperAdmin');

const SuperAdminManagementView = () => {
    const { currentUser } = useAuth();
    const [admins, setAdmins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newAdminData, setNewAdminData] = useState({ email: '', password: '', displayName: '' });

    const PRIMARY_ADMIN_UID = "hvRhEoc9ZyZPTAhxrI3pFaEsJbn1";
    const canManageAdmins = currentUser?.uid === PRIMARY_ADMIN_UID;

    const fetchAdmins = async () => {
        setLoading(true);
        try {
            const result = await listSuperAdminsCallable();
            setAdmins(result.data);
        } catch (error) {
            toast.error(`Erro ao carregar administradores: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAdmins();
    }, []);
    
    const handleCreateAndPromote = async (e) => {
        e.preventDefault();
        const { email, password, displayName } = newAdminData;
        if (!email || !password || !displayName) return toast.error("Preencha todos os campos para criar o novo admin.");
        
        const toastId = toast.loading(`A criar e promover ${email}...`);
        try {
            const result = await createAndPromoteSuperAdminCallable({ email, password, displayName });
            toast.success(result.data.message, { id: toastId });
            setNewAdminData({ email: '', password: '', displayName: '' });
            fetchAdmins();
        } catch (error) {
            toast.error(error.message, { id: toastId });
        }
    };

    const handleRevoke = async (targetUid, targetEmail) => {
        if (!window.confirm(`Tem a certeza de que deseja revogar as permissões de Super Admin de ${targetEmail}?`)) return;
        const toastId = toast.loading(`A revogar permissões de ${targetEmail}...`);
        try {
            const result = await revokeSuperAdminCallable({ targetUid });
            toast.success(result.data.message, { id: toastId });
            fetchAdmins();
        } catch (error) {
            toast.error(error.message, { id: toastId });
        }
    };
    
    const formatDate = (date) => {
        if (!date?._seconds) return 'N/D';
        return new Date(date._seconds * 1000).toLocaleDateString('pt-BR');
    };

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <LuUserCog size={28} />
                <h1>Gestão de Super Administradores</h1>
            </header>

            {canManageAdmins && (
                <div className={styles.formContainer}>
                    <h2 className={styles.formTitle}>Criar Novo Super Admin</h2>
                    <form onSubmit={handleCreateAndPromote}>
                        <div className={styles.formGrid}>
                            <input type="text" value={newAdminData.displayName} onChange={(e) => setNewAdminData({...newAdminData, displayName: e.target.value})} placeholder="Nome de Exibição" required />
                            <input type="email" value={newAdminData.email} onChange={(e) => setNewAdminData({...newAdminData, email: e.target.value})} placeholder="Email do novo admin" required />
                            <input type="password" value={newAdminData.password} onChange={(e) => setNewAdminData({...newAdminData, password: e.target.value})} placeholder="Senha" required />
                            <button type="submit" className={styles.submitButton}><LuPlus size={18} /><span>Criar e Promover</span></button>
                        </div>
                    </form>
                </div>
            )}

            <div className={styles.tableContainer}>
                <h2 className={styles.tableTitle}>Super Admins Atuais</h2>
                <table className={styles.adminTable}>
                    <thead>
                        <tr>
                            <th>Email</th>
                            <th>Promovido Em</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="3" style={{ textAlign: 'center' }}>A carregar...</td></tr>
                        ) : admins.length > 0 ? admins.map(admin => (
                            <tr key={admin.id}>
                                <td>
                                    {admin.email}
                                    {admin.id === PRIMARY_ADMIN_UID && <span className={styles.primaryAdminTag}>Admin Principal</span>}
                                </td>
                                <td>{formatDate(admin.promotedAt)}</td>
                                <td>
                                    {admin.id !== PRIMARY_ADMIN_UID && canManageAdmins && (
                                        <button className={`${styles.actionButton} ${styles.revokeButton}`} onClick={() => handleRevoke(admin.id, admin.email)} title="Revogar Permissões">
                                            <LuTrash2 size={18} />
                                        </button>
                                    )}
                                </td>
                            </tr>
                        )) : (
                           <tr><td colSpan="3" className={styles.noAdmins}>Nenhum Super Admin encontrado.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default SuperAdminManagementView;