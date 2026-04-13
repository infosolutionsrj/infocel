// src/views/EmployeeListView.jsx - VERSÃO COM CSS DEDICADO

import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { collection, getDocs, query } from 'firebase/firestore';
import { getFunctions, httpsCallable } from "firebase/functions";
import { db, app } from '../firebaseConfig';
import toast from 'react-hot-toast';
import { LuPlus, LuPencil, LuTrash2 } from 'react-icons/lu';
import { useAuth } from '../contexts/AuthContext';

import ConfirmationModal from '../components/ConfirmationModal'; 
// ALTERAÇÃO: Importando o CSS correto e dedicado
import styles from './EmployeeListView.module.css';

const EmployeeListView = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { currentUser, currentStore } = useAuth();
    const currentStoreId = currentStore?.id;

    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [employeeToDelete, setEmployeeToDelete] = useState(null);

    useEffect(() => {
        const fetchEmployees = async () => {
            if (!currentStoreId) { setLoading(false); return; }
            setLoading(true);
            try {
                const employeesCollectionRef = collection(db, 'lojas', currentStoreId, 'funcionarios');
                const querySnapshot = await getDocs(employeesCollectionRef);
                const employeesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setEmployees(employeesData);
            } catch (error) {
                console.error("Erro ao buscar funcionários: ", error);
                toast.error("Não foi possível carregar a lista de funcionários.");
            } finally {
                setLoading(false);
            }
        };
        fetchEmployees();
    }, [currentStoreId, location.state]);

    const openDeleteModal = (employee) => {
        setEmployeeToDelete(employee);
        setIsModalOpen(true);
    };

    const closeDeleteModal = () => {
        setEmployeeToDelete(null);
        setIsModalOpen(false);
    };

    const handleDeleteConfirm = async () => {
        if (!employeeToDelete || !currentStoreId) return;
        if (!currentUser) { toast.error("Sessão expirada. Por favor, faça login novamente."); return; }
        const toastId = toast.loading("Excluindo funcionário...");
        try {
            const functions = getFunctions(app);
            const deleteEmployee = httpsCallable(functions, 'deleteEmployee');
            await deleteEmployee({ employeeUid: employeeToDelete.id, storeId: currentStoreId });
            setEmployees(prevEmployees => prevEmployees.filter(emp => emp.id !== employeeToDelete.id));
            toast.success("Funcionário e seu acesso foram removidos!", { id: toastId });
        } catch (error) {
            console.error("Erro ao chamar a função de exclusão:", error);
            toast.error(`Erro: ${error.message}`, { id: toastId });
        } finally {
            closeDeleteModal();
        }
    };

    if (loading) return <p>Carregando funcionários...</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Funcionários</h1>
                <Link to="/cadastros/funcionarios/novo" className={styles.addButton}>
                    <LuPlus size={18} />
                    <span>Novo Funcionário</span>
                </Link>
            </header>
            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nome Completo</th>
                            <th>Email</th>
                            <th>Cargo</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {employees.map(employee => (
                            <tr key={employee.id}>
                                <td>{employee.name}</td>
                                <td>{employee.email}</td>
                                <td style={{textTransform: 'capitalize'}}>{employee.roleId}</td>
                                <td>
                                    <div className={styles.actions}>
                                        <button 
                                            className={`${styles.actionButton} ${styles.editButton}`} 
                                            onClick={() => navigate(`/cadastros/funcionarios/editar/${employee.id}`)}
                                        >
                                            <LuPencil size={16} />
                                        </button>
                                        <button 
                                            className={`${styles.actionButton} ${styles.deleteButton}`} 
                                            onClick={() => openDeleteModal(employee)}
                                        >
                                            <LuTrash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                 {employees.length === 0 && !loading && <p className={styles.noClients}>Nenhum funcionário cadastrado.</p>}
            </div>
            {isModalOpen && (
                <ConfirmationModal isOpen={isModalOpen} onClose={closeDeleteModal} onConfirm={handleDeleteConfirm} title="Confirmar Exclusão"
                    message={`Tem certeza que deseja excluir o funcionário "${employeeToDelete?.name}"? Isso removerá permanentemente o seu acesso ao sistema.`}
                    confirmText="Confirmar Exclusão" cancelText="Cancelar" />
            )}
        </div>
    );
};

export default EmployeeListView;