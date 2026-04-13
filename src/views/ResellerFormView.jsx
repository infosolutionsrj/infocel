// src/views/ResellerFormView.jsx - VERSÃO COM VALIDAÇÃO DE CPF/CNPJ

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db, functions } from '../firebaseConfig';
import { httpsCallable } from 'firebase/functions';
import toast from 'react-hot-toast';
import styles from './FormView.module.css';

import { IMaskInput } from 'react-imask';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import { registerLocale } from  "react-datepicker";
import ptBR from 'date-fns/locale/pt-BR';
import { LuArrowLeft, LuLoader } from 'react-icons/lu';

registerLocale('pt-BR', ptBR);

const createResellerCallable = httpsCallable(functions, 'createReseller');
const updateResellerCallable = httpsCallable(functions, 'updateReseller');

// ▼▼▼ FUNÇÃO AUXILIAR DE VALIDAÇÃO DE CPF/CNPJ ▼▼▼
const isValidCpfCnpj = (value) => {
    if (!value) return true; // Permite que o campo seja opcional
    const numericValue = value.replace(/\D/g, '');
    // Verifica se tem 11 dígitos (CPF) ou 14 dígitos (CNPJ)
    return numericValue.length === 11 || numericValue.length === 14;
};

const ResellerFormView = () => {
    const { resellerId } = useParams();
    const navigate = useNavigate();
    const isEditing = Boolean(resellerId);

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        phone: '',
        cpfCnpj: '',
        maxStores: 1,
        pricePerStore: 0,
        dueDate: new Date(),
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isEditing) {
            setLoading(true);
            const fetchResellerData = async () => {
                try {
                    const docRef = doc(db, 'resellers', resellerId);
                    const docSnap = await getDoc(docRef);
                    if (docSnap.exists()) {
                        const data = docSnap.data();
                        setFormData({
                            ...data,
                            password: '',
                            dueDate: data.dueDate?.toDate() || new Date(),
                        });
                    } else {
                        toast.error("Revendedor não encontrado.");
                        navigate('/superadmin/revendedores');
                    }
                } catch (error) {
                    toast.error("Falha ao carregar dados do revendedor.");
                } finally {
                    setLoading(false);
                }
            };
            fetchResellerData();
        }
    }, [isEditing, resellerId, navigate]);
    
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleMaskedChange = (value, name) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // ▼▼▼ VERIFICAÇÃO DE CPF/CNPJ ADICIONADA AQUI ▼▼▼
        if (formData.cpfCnpj && !isValidCpfCnpj(formData.cpfCnpj)) {
            return toast.error('O CPF/CNPJ fornecido é inválido. Deve ter 11 (CPF) ou 14 (CNPJ) dígitos.');
        }

        setLoading(true);
        try {
            if (isEditing) {
                await updateResellerCallable({ resellerId, data: formData });
                toast.success("Revendedor atualizado com sucesso!");
            } else {
                await createResellerCallable(formData);
                toast.success("Revendedor criado com sucesso!");
            }
            navigate('/superadmin/revendedores');
        } catch (error) {
            console.error("Erro ao salvar revendedor:", error);
            toast.error(error.message || "Ocorreu um erro desconhecido.");
        } finally {
            setLoading(false);
        }
    };

    const cpfCnpjMask = [
        {
          mask: '000.000.000-00',
          maxLength: 11
        },
        {
          mask: '00.000.000/0000-00'
        }
    ];

    return (
        <div className={styles.container}>
            <header className={styles.formHeader}>
                <h1>{isEditing ? 'Editar Revendedor' : 'Novo Revendedor'}</h1>
                <button type="button" className={styles.backButton} onClick={() => navigate('/superadmin/revendedores')}>
                    <LuArrowLeft size={16} />
                    <span>Voltar para a Lista</span>
                </button>
            </header>

            <form onSubmit={handleSubmit} className={styles.form}>
                <div className={styles.grid}>
                    <div className={styles.formGroup}><label>Nome *</label><input type="text" name="name" value={formData.name} onChange={handleChange} required /></div>
                    <div className={styles.formGroup}><label>Email *</label><input type="email" name="email" value={formData.email} onChange={handleChange} required disabled={isEditing} /></div>
                    <div className={styles.formGroup}><label>Senha {isEditing ? '(Deixe em branco para não alterar)' : '*'}</label><input type="password" name="password" value={formData.password} onChange={handleChange} required={!isEditing}/></div>
                    
                    <div className={styles.formGroup}>
                        <label>Telefone</label>
                        <IMaskInput
                            mask="(00) 00000-0000"
                            value={formData.phone}
                            onAccept={(value) => handleMaskedChange(value, 'phone')}
                            placeholder="(00) 00000-0000"
                        />
                    </div>
                    <div className={styles.formGroup}>
                        <label>CPF/CNPJ</label>
                        <IMaskInput
                            mask={cpfCnpjMask}
                            value={formData.cpfCnpj}
                            onAccept={(value) => handleMaskedChange(value, 'cpfCnpj')}
                            placeholder="000.000.000-00"
                        />
                    </div>
                    
                    <div className={styles.formGroup}><label>Limite de Lojas</label><input type="number" name="maxStores" value={formData.maxStores} onChange={handleChange} min="1" /></div>
                    <div className={styles.formGroup}><label>Preço por Loja (R$)</label><input type="number" name="pricePerStore" value={formData.pricePerStore} onChange={handleChange} step="0.01" /></div>
                    
                    <div className={styles.formGroup}>
                        <label>Próximo Vencimento</label>
                        <DatePicker
                            selected={formData.dueDate}
                            onChange={(date) => setFormData(p => ({...p, dueDate: date}))}
                            dateFormat="dd/MM/yyyy"
                            className={styles.datePicker}
                            locale="pt-BR"
                        />
                    </div>
                </div>

                <div className={styles.actions}>
                    <button type="button" className={styles.cancelButton} onClick={() => navigate('/superadmin/revendedores')}>Cancelar</button>
                    <button type="submit" className={styles.submitButton} disabled={loading}>
                        {loading ? <LuLoader className={styles.spinner} /> : (isEditing ? 'Atualizar' : 'Salvar Revendedor')}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default ResellerFormView;