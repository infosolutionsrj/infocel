// src/components/CustomerProfileModal.jsx - VERSÃO REFATORADA

import React, { useState, useEffect } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions, auth } from '../firebaseConfig'; // Importa o 'auth'
import { signOut } from 'firebase/auth'; // Importa o 'signOut'
import toast from 'react-hot-toast';
import styles from '../views/PublicCatalogView.module.css';
import { IMaskInput } from 'react-imask';
import AddressEditModal from './AddressEditModal'; // 1. Importa o novo modal

const updateCustomerProfileFn = httpsCallable(functions, 'updateCustomerProfile');

const CustomerProfileModal = ({ isOpen, onClose, customerData, themeColor }) => {
    const [formData, setFormData] = useState({});
    const [loading, setLoading] = useState(false);
    // 2. Estado para controlar a abertura do modal de endereço
    const [isAddressModalOpen, setAddressModalOpen] = useState(false);

    useEffect(() => {
        if (customerData) {
            setFormData({
                name: customerData.name || '',
                phone: customerData.phone || '',
                cpf: customerData.cpf || '',
            });
        }
    }, [customerData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        const dataToSubmit = { ...formData, phone: formData.phone.replace(/\D/g, '') };
        try {
            await updateCustomerProfileFn(dataToSubmit);
            toast.success('Dados atualizados com sucesso!');
        } catch (error) {
            toast.error(error.message || 'Falha ao atualizar dados.');
        } finally {
            setLoading(false);
        }
    };
    
    // 3. Função de Logout
    const handleLogout = async () => {
        await signOut(auth);
        toast.success('Você saiu da sua conta.');
        onClose(); // Fecha o modal de perfil
    };

    if (!isOpen) return null;

    // Formata o endereço para exibição
    const formattedAddress = customerData ? 
        [customerData.rua, customerData.numero, customerData.bairro, customerData.cidade, customerData.estado, customerData.cep]
        .filter(Boolean).join(', ') : 'Endereço não cadastrado.';

    return (
        <>
            <div className={styles.modalOverlay} onClick={onClose}>
                <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
                    <div className={styles.modalHeader}>
                        <h2>Meu Perfil</h2>
                        <button onClick={onClose} className={styles.closeButton}>&times;</button>
                    </div>
                    
                    {/* 4. Formulário apenas para dados pessoais */}
                    <form onSubmit={handleSubmit} className={styles.authForm}>
                        <label>Nome Completo</label>
                        <input type="text" name="name" value={formData.name} onChange={handleChange} required />
                        <label>Telefone (WhatsApp)</label>
                        <IMaskInput
                            mask="(00) 00000-0000" name="phone" value={formData.phone}
                            onAccept={(value) => handleChange({ target: { name: 'phone', value } })}
                            className={styles.inputField} required
                        />
                        <label>CPF</label>
                        <input type="text" name="cpf" value={formData.cpf} onChange={handleChange} />
                        <button type="submit" disabled={loading} className={styles.finalizeButton} style={{ backgroundColor: themeColor || '#007bff' }}>
                            {loading ? 'Salvando...' : 'Salvar Dados'}
                        </button>
                    </form>

                    <hr className={styles.divider} />

                    {/* 5. Seção para exibir e editar o endereço */}
                    <div className={styles.addressSection}>
                        <h4>Endereço de Entrega</h4>
                        <p>{formattedAddress}</p>
                        <button onClick={() => setAddressModalOpen(true)} className={styles.editButton} style={{ backgroundColor: themeColor || '#007bff' }}>
                            Editar Endereço
                        </button>
                    </div>

                    <hr className={styles.divider} />

                    {/* 6. Botão de Sair */}
                    <div className={styles.logoutSection}>
                         <button onClick={handleLogout} className={styles.logoutButton}>
                            Sair da Conta
                        </button>
                    </div>
                </div>
            </div>

            {/* 7. Renderiza o modal de endereço quando o estado for true */}
            <AddressEditModal 
                isOpen={isAddressModalOpen}
                onClose={() => setAddressModalOpen(false)}
                customerData={customerData}
                themeColor={themeColor}
            />
        </>
    );
};

export default CustomerProfileModal;