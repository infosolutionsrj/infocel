// src/views/ClientFormView.jsx - VERSÃO COM PADRONIZAÇÃO DO TELEFONE

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc, setDoc, addDoc, collection } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import { IMaskInput } from 'react-imask';
import axios from 'axios';
import InputField from '../components/InputField';
import styles from './ClientFormView.module.css';
import { useAuth } from '../contexts/AuthContext';

const ClientFormView = () => {
    const navigate = useNavigate();
    const { clientId } = useParams();
    const { currentStore, loading: authLoading } = useAuth(); 
    const isEditing = Boolean(clientId);

    const [formData, setFormData] = useState({
        name: '', phone: '', cpf: '', cep: '', rua: '',
        numero: '', complemento: '', bairro: '', cidade: '', estado: ''
    });
    const [formLoading, setFormLoading] = useState(false);

    useEffect(() => {
        if (isEditing && currentStore?.id) {
            setFormLoading(true);
            const fetchClient = async () => {
                try {
                    const docRef = doc(db, 'lojas', currentStore.id, 'clientes', clientId);
                    const docSnap = await getDoc(docRef);
                    if (docSnap.exists()) {
                        setFormData(docSnap.data());
                    } else {
                        toast.error("Cliente não encontrado.");
                        navigate('/clientes');
                    }
                } catch (error) { 
                    console.error("Erro ao carregar cliente:", error);
                    toast.error("Falha ao carregar dados do cliente."); 
                } finally { 
                    setFormLoading(false); 
                }
            };
            fetchClient();
        }
    }, [clientId, isEditing, currentStore, navigate]);
    
    const handleInputChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    const handleMaskedChange = (value, name) => setFormData(prev => ({ ...prev, [name]: value }));

    const handleCepChange = async (e) => {
        const cep = e.target.value.replace(/\D/g, '');
        setFormData(prev => ({ ...prev, cep: e.target.value }));
        if (cep.length === 8) {
            const toastId = toast.loading('Buscando CEP...');
            try {
                const { data } = await axios.get(`https://viacep.com.br/ws/${cep}/json/`);
                if (!data.erro) {
                    toast.success('Endereço encontrado!', { id: toastId });
                    setFormData(prev => ({ ...prev, rua: data.logradouro || '', bairro: data.bairro || '', cidade: data.localidade || '', estado: data.uf || '' }));
                } else { toast.error('CEP não encontrado.', { id: toastId }); }
            } catch (error) { toast.error("Não foi possível buscar o CEP.", { id: toastId }); }
        }
    };
    
    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!currentStore?.id) {
            toast.error("ID da loja não encontrado. Não é possível salvar. Por favor, recarregue a página.");
            return;
        }
        
        const requiredFields = ['name', 'phone', 'cpf', 'cep', 'rua', 'numero'];
        for (const field of requiredFields) {
            if (!formData[field]) {
                toast.error(`Por favor, preencha o campo obrigatório: ${field}.`);
                return;
            }
        }

        const toastId = toast.loading(isEditing ? 'Atualizando cliente...' : 'Salvando cliente...');
        try {
            // ▼▼▼ CORREÇÃO APLICADA AQUI ▼▼▼
            // Garante que o telefone seja salvo apenas com números.
            const dataToSave = { 
                ...formData, 
                phone: formData.phone.replace(/\D/g, ''),
                complemento: formData.complemento || '' 
            };
            // ▲▲▲ FIM DA CORREÇÃO ▲▲▲

            if (isEditing) {
                const docRef = doc(db, 'lojas', currentStore.id, 'clientes', clientId);
                await setDoc(docRef, dataToSave, { merge: true });
                toast.success('Cliente atualizado com sucesso!', { id: toastId });
            } else {
                const docRef = collection(db, 'lojas', currentStore.id, 'clientes');
                await addDoc(docRef, { ...dataToSave, createdAt: new Date() });
                toast.success('Cliente cadastrado com sucesso!', { id: toastId });
            }
            navigate('/clientes', { state: { refresh: true } });
        } catch (error) {
            console.error("Erro ao salvar cliente:", error);
            toast.error("Erro ao salvar cliente.", { id: toastId });
        }
    };

    if (authLoading) {
        return <div className={styles.formContainer}><p>A carregar sessão...</p></div>;
    }
    if (!currentStore) {
        return <div className={styles.formContainer}><p>Dados da loja não encontrados.</p></div>
    }
    if (formLoading && isEditing) {
        return <div className={styles.formContainer}><p>A carregar dados do cliente...</p></div>;
    }

    return (
        <div className={styles.formContainer}>
            <header className={styles.header}>
                <h1 className={styles.title}>{isEditing ? 'Editar Cliente' : 'Novo Cliente'}</h1>
                <button className={styles.backButton} onClick={() => navigate('/clientes')}>&larr; Voltar para a Lista</button>
            </header>
            <form onSubmit={handleSubmit}>
                <h2 className={styles.sectionTitle}>Dados Pessoais</h2>
                <div className={styles.grid}>
                    <div className={styles.fullWidth}>
                        <InputField label="Nome Completo *" name="name" value={formData.name} onChange={handleInputChange} />
                    </div>
                    <div className={styles.inputGroup}>
                        <label className={styles.label}>Telefone / WhatsApp *</label>
                        <IMaskInput className={styles.input} mask="(00) 00000-0000" value={formData.phone} onAccept={(value) => handleMaskedChange(value, 'phone')} />
                    </div>
                    <div className={styles.inputGroup}>
                        <label className={styles.label}>CPF *</label>
                        <IMaskInput className={styles.input} mask="000.000.000-00" value={formData.cpf} onAccept={(value) => handleMaskedChange(value, 'cpf')} />
                    </div>
                </div>
                <h2 className={styles.sectionTitle}>Endereço</h2>
                <div className={styles.grid}>
                    <div className={styles.inputGroup}>
                        <label className={styles.label}>CEP *</label>
                        <IMaskInput className={styles.input} mask="00000-000" value={formData.cep} onAccept={(value) => handleMaskedChange(value, 'cep')} onBlur={handleCepChange} />
                    </div>
                    <InputField label="Rua / Logradouro *" name="rua" value={formData.rua} onChange={handleInputChange} />
                    <InputField label="Número *" name="numero" value={formData.numero} onChange={handleInputChange} />
                    <InputField label="Complemento" name="complemento" value={formData.complemento} onChange={handleInputChange} />
                    <InputField label="Bairro *" name="bairro" value={formData.bairro} onChange={handleInputChange} />
                    <InputField label="Cidade *" name="cidade" value={formData.cidade} onChange={handleInputChange} />
                    <InputField label="Estado (UF) *" name="estado" value={formData.estado} onChange={handleInputChange} />
                </div>
                <footer className={styles.footer}>
                    <button type="button" className={styles.cancelButton} onClick={() => navigate('/clientes')}>Cancelar</button>
                    <button type="submit" className={styles.saveButton}>Salvar Cliente</button>
                </footer>
            </form>
        </div>
    );
};

export default ClientFormView;