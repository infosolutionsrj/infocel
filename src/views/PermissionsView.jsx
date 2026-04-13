// src/views/PermissionsView.jsx

import React, { useState, useEffect } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebaseConfig';
import styles from './PermissionsView.module.css';
import toast from 'react-hot-toast';

const getRolesCallable = httpsCallable(functions, 'getRoles');
const createRoleCallable = httpsCallable(functions, 'createRole');
const updateRoleCallable = httpsCallable(functions, 'updateRole');

const allPermissions = [
    { id: 'canAccessPDV', label: 'Aceder ao Ponto de Venda (PDV)' },
    { id: 'canCreateOS', label: 'Criar e editar Ordens de Serviço' },
    { id: 'canViewReports', label: 'Visualizar Relatórios' },
    { id: 'canManageInventory', label: 'Gerir Inventário (adicionar/editar produtos)' },
    { id: 'canManageClients', label: 'Gerir Clientes (adicionar/editar)' },
    { id: 'canManageEmployees', label: 'Gerir Funcionários e Permissões' },
];

const PermissionsView = () => {
    const [roles, setRoles] = useState([]);
    const [selectedRole, setSelectedRole] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editedPermissions, setEditedPermissions] = useState({});

    useEffect(() => {
        const fetchRoles = async () => {
            setLoading(true);
            try {
                const result = await getRolesCallable();
                setRoles(result.data);
            } catch (error) {
                toast.error(error.message);
            } finally {
                setLoading(false);
            }
        };
        fetchRoles();
    }, []);

    const handleSelectRole = (role) => {
        setSelectedRole(role);
        setEditedPermissions(role.permissions || {});
    };

    const handleCreateNewRole = async () => {
        const roleName = prompt("Qual o nome do novo cargo? (ex: Técnico)");
        if (roleName && roleName.trim() !== '') {
            try {
                const result = await createRoleCallable({ roleName: roleName.trim() });
                toast.success(`Cargo "${roleName}" criado!`);
                const newRole = result.data;
                setRoles([...roles, newRole]);
                handleSelectRole(newRole);
            } catch (error) {
                toast.error(error.message);
            }
        }
    };

    const handlePermissionChange = (permissionId, isChecked) => {
        setEditedPermissions(prev => ({
            ...prev,
            [permissionId]: isChecked
        }));
    };

    const handleSaveChanges = async () => {
        if (!selectedRole) return;
        
        const toastId = toast.loading('A salvar alterações...');
        try {
            await updateRoleCallable({ 
                roleId: selectedRole.id, 
                name: selectedRole.name,
                permissions: editedPermissions 
            });
            toast.dismiss(toastId);
            toast.success('Permissões salvas com sucesso!');
            
            setRoles(roles.map(r => r.id === selectedRole.id ? { ...r, permissions: editedPermissions } : r));

            // ✅ Alteração implementada aqui:
            setSelectedRole(null);

        } catch (error) {
            toast.dismiss(toastId);
            toast.error(error.message);
        }
    };

    if (loading) {
        return <p>A carregar cargos e permissões...</p>;
    }

    return (
        <div className={styles.container}>
            <h1 className={styles.title}>Gestão de Permissões</h1>
            <p className={styles.subtitle}>Crie cargos e defina o que cada funcionário pode fazer no sistema.</p>

            <div className={styles.mainLayout}>
                <div className={styles.rolesListContainer}>
                    <div className={styles.listHeader}>
                        <h2>Cargos</h2>
                        <button className={styles.addButton} onClick={handleCreateNewRole}>Novo Cargo</button>
                    </div>
                    <ul className={styles.rolesList}>
                        {roles.map(role => (
                            <li 
                                key={role.id} 
                                className={`${styles.roleItem} ${selectedRole?.id === role.id ? styles.selected : ''}`}
                                onClick={() => handleSelectRole(role)}
                            >
                                {role.name}
                            </li>
                        ))}
                    </ul>
                </div>

                <div className={styles.permissionsContainer}>
                    {selectedRole ? (
                        <>
                            <h2>Permissões para "{selectedRole.name}"</h2>
                            <div className={styles.permissionsGrid}>
                                {allPermissions.map(permission => (
                                    <div key={permission.id} className={styles.permissionItem}>
                                        <input
                                            type="checkbox"
                                            id={permission.id}
                                            checked={editedPermissions[permission.id] || false}
                                            onChange={(e) => handlePermissionChange(permission.id, e.target.checked)}
                                        />
                                        <label htmlFor={permission.id}>{permission.label}</label>
                                    </div>
                                ))}
                            </div>
                            <div className={styles.actions}>
                                <button className={styles.saveButton} onClick={handleSaveChanges}>Salvar Alterações</button>
                            </div>
                        </>
                    ) : (
                        <div className={styles.noRoleSelected}>
                            <p>Selecione um cargo à esquerda para ver ou editar as suas permissões.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PermissionsView;