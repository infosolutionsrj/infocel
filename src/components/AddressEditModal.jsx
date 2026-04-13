// src/components/AddressEditModal.jsx - NOVO ARQUIVO

import React, { useState, useEffect } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from '../views/PublicCatalogView.module.css';

const updateCustomerProfileFn = httpsCallable(functions, 'updateCustomerProfile');

const AddressEditModal = ({ isOpen, onClose, customerData, themeColor }) => {
    const [formData, setFormData] = useState({});
    const [loading, setLoading] = useState(false);
    const [cepLoading, setCepLoading] = useState(false);

    useEffect(() => {
        if (customerData) {
            setFormData({
                cep: customerData.cep || '',
                rua: customerData.rua || '',
                numero: customerData.numero || '',
                complemento: customerData.complemento || '',
                bairro: customerData.bairro || '',
                cidade: customerData.cidade || '',
                estado: customerData.estado || '',
            });
        }
    }, [customerData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleCepBlur = async (e) => {
        const cep = e.target.value.replace(/\D/g, '');
        if (cep.length !== 8) return;
        setCepLoading(true);
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
            const data = await response.json();
            if (data.erro) {
                toast.error('CEP não encontrado.');
            } else {
                setFormData(prev => ({
                    ...prev,
                    rua: data.logradouro,
                    bairro: data.bairro,
                    cidade: data.localidade,
                    estado: data.uf
                }));
                toast.success('Endereço preenchido!');
            }
        } catch (error) {
            toast.error('Não foi possível buscar o CEP.');
        } finally {
            setCepLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await updateCustomerProfileFn(formData); // Envia apenas os dados do endereço
            toast.success('Endereço atualizado com sucesso!');
            onClose();
        } catch (error) {
            toast.error(error.message || 'Falha ao atualizar endereço.');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className={styles.modalOverlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
                <div className={styles.modalHeader}>
                    <h2>Editar Endereço</h2>
                    <button onClick={onClose} className={styles.closeButton}>&times;</button>
                </div>
                <form onSubmit={handleSubmit} className={styles.authForm}>
                    <label>CEP</label>
                    <input type="text" name="cep" value={formData.cep} onChange={handleChange} onBlur={handleCepBlur} />
                    {cepLoading && <small>Buscando endereço...</small>}
                    <label>Rua</label>
                    <input type="text" name="rua" value={formData.rua} onChange={handleChange} />
                    <label>Número</label>
                    <input type="text" name="numero" value={formData.numero} onChange={handleChange} />
                    <label>Complemento</label>
                    <input type="text" name="complemento" value={formData.complemento} onChange={handleChange} />
                    <label>Bairro</label>
                    <input type="text" name="bairro" value={formData.bairro} onChange={handleChange} />
                    <label>Cidade</label>
                    <input type="text" name="cidade" value={formData.cidade} onChange={handleChange} />
                    <label>Estado</label>
                    <input type="text" name="estado" value={formData.estado} onChange={handleChange} />
                    <button type="submit" disabled={loading || cepLoading} className={styles.finalizeButton} style={{ backgroundColor: themeColor || '#007bff' }}>
                        {loading ? 'Salvando...' : 'Salvar Endereço'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default AddressEditModal;