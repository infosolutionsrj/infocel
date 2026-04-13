// src/views/StoreFormView.jsx - VERSÃO FINAL CORRIGIDA

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { db, storage, functions } from '../firebaseConfig';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import toast from 'react-hot-toast';

import { IMaskInput } from 'react-imask';
import { registerLocale } from 'react-datepicker';
import { ptBR } from 'date-fns/locale/pt-BR';
import DatePicker from 'react-datepicker';

import styles from './FormView.module.css';
import "react-datepicker/dist/react-datepicker.css";
import { LuUpload, LuLoader, LuArrowLeft } from 'react-icons/lu';

registerLocale('pt-BR', ptBR);

// Aponta para a sua função de backend unificada
const createOrUpdateStoreCallable = httpsCallable(functions, 'createOrUpdateStore');
const formatCpfCnpj = (value) => {
    const numericValue = value.replace(/\D/g, '');
    if (numericValue.length <= 11) {
        return numericValue
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    } else {
        return numericValue
            .slice(0, 14)
            .replace(/(\d{2})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1/$2')
            .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
    }
};

const StoreFormView = () => {
    const navigate = useNavigate();
    const { storeId } = useParams();
    const isEditing = Boolean(storeId);

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        responsibleName: '',
        responsiblePhone: '',
        storePhone: '',
        cpfCnpj: '',
        asaasSubscriptionId: '',
        dueDate: new Date(),
        resellerId: '',
        cep: '',
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: '',
        estado: '',
        plan: 'Básico',
    });
    const [resellers, setResellers] = useState([]);
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const fetchResellers = async () => {
            const snapshot = await getDocs(collection(db, 'resellers'));
            const resellerList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setResellers(resellerList);
        };
        fetchResellers();

        if (isEditing) {
            const fetchStoreData = async () => {
                const storeDoc = await getDoc(doc(db, 'lojas', storeId));
                if (storeDoc.exists()) {
                    const data = storeDoc.data();
                    
                    const dueDate = data.dueDate && typeof data.dueDate.toDate === 'function' 
                        ? data.dueDate.toDate() 
                        : new Date(data.dueDate || new Date());

                    setFormData(prev => ({
                        ...prev,
                        ...data,
                        dueDate: dueDate,
                        password: '',
                        resellerId: data.resellerId || '',
                        plan: data.plan || 'Básico',
                    }));
                    setLogoPreview(data.logoUrl || '');
                }
            };
            fetchStoreData();
        }
    }, [storeId, isEditing]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        if (name === 'cpfCnpj') {
            setFormData(prev => ({ ...prev, [name]: formatCpfCnpj(value) }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleMaskedChange = (value, name) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleCepBlur = async (e) => {
        const cep = e.target.value.replace(/\D/g, '');
        if (cep.length !== 8) return;
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
            const data = await response.json();
            if (data.erro) {
                toast.error("CEP não encontrado.");
                return;
            }
            setFormData(prev => ({
                ...prev,
                logradouro: data.logradouro,
                bairro: data.bairro,
                cidade: data.localidade,
                estado: data.uf,
            }));
        } catch (error) {
            toast.error("Erro ao buscar CEP.");
        }
    };

    const handleFileChange = (e) => {
        if (e.target.files[0]) {
            const file = e.target.files[0];
            setLogoFile(file);
            setLogoPreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!formData.name || !formData.email) {
            return toast.error('Nome da loja e email de acesso são obrigatórios.');
        }
        if (!isEditing && !formData.password) {
            return toast.error('A senha é obrigatória para criar uma nova loja.');
        }

        setLoading(true);
        let logoUrl = logoPreview;

        try {
            if (logoFile) {
                toast('A carregar a logo...', { icon: '📤' });
                const storageRef = ref(storage, `logos_lojas/${Date.now()}_${logoFile.name}`);
                const snapshot = await uploadBytes(storageRef, logoFile);
                logoUrl = await getDownloadURL(snapshot.ref);
            }
            
            const isProfessionalPlan = formData.plan === 'Profissional';

            // Prepara o objeto de dados a ser enviado para o backend
            const dataToSend = {
                ...formData,
                price: isProfessionalPlan ? 130.00 : 100.00,
                // Define catalogModule com base no plano
                catalogModule: isProfessionalPlan, 
                dueDate: formData.dueDate.toISOString(),
                resellerId: formData.resellerId || null,
                logoUrl: logoUrl,
                // Envia o storeId se estiver a editar, ou null se estiver a criar
                storeId: storeId || null, 
            };

            // Remove campos que não devem ser salvos diretamente no documento da loja
            delete dataToSend.monthlyPrice; 
            
            // Chama a função de backend unificada
            await createOrUpdateStoreCallable(dataToSend);

            toast.success(`Loja ${isEditing ? 'atualizada' : 'criada'} com sucesso!`);
            navigate('/superadmin/lojas');
        } catch (error) {
            console.error("Erro ao salvar loja:", error);
            toast.error(error.message || 'Ocorreu um erro desconhecido.');
        } finally {
            setLoading(false);
        }
    };
    
    return (
        <div className={styles.container}>
            <header className={styles.formHeader}>
                <h1>{isEditing ? 'Editar Loja' : 'Nova Loja'}</h1>
                <button type="button" className={styles.backButton} onClick={() => navigate('/superadmin/lojas')}>
                    <LuArrowLeft size={16} />
                    <span>Voltar para a Lista</span>
                </button>
            </header>

            <form onSubmit={handleSubmit} className={styles.form}>
                <div className={styles.logoUploader}>
                    <label htmlFor="logo-upload" className={styles.logoLabel}>
                        {logoPreview ? (
                            <img src={logoPreview} alt="Pré-visualização da logo" className={styles.logoPreview} />
                        ) : (
                            <div className={styles.logoPlaceholder}>
                                <LuUpload size={24} />
                                <span>Logo da Loja</span>
                            </div>
                        )}
                    </label>
                    <input type="file" id="logo-upload" onChange={handleFileChange} accept="image/*" />
                </div>

                <h2 className={styles.sectionTitle}>Dados da Loja e Acesso</h2>
                <div className={styles.grid}>
                    <div className={styles.formGroup}>
                        <label>Nome da Loja *</label>
                        <input type="text" name="name" value={formData.name} onChange={handleInputChange} required />
                    </div>
                    <div className={styles.formGroup}>
                        <label>CPF ou CNPJ da Loja</label>
                        <input type="text" name="cpfCnpj" value={formData.cpfCnpj} onChange={handleInputChange} placeholder="00.000.000/0000-00" />
                    </div>
                     <div className={styles.formGroup}>
                        <label>Email de Acesso *</label>
                        <input type="email" name="email" value={formData.email} onChange={handleInputChange} required disabled={isEditing} />
                    </div>
                     <div className={styles.formGroup}>
                        <label>Senha de Acesso {isEditing && '(Deixe em branco para não alterar)'}</label>
                        <input type="password" name="password" value={formData.password} onChange={handleInputChange} />
                    </div>
                </div>

                <h2 className={styles.sectionTitle}>Contato</h2>
                <div className={styles.grid}>
                   <div className={styles.formGroup}>
                        <label>Nome do Responsável</label>
                        <input type="text" name="responsibleName" value={formData.responsibleName} onChange={handleInputChange} />
                    </div>
                    <div className={styles.formGroup}>
                        <label>Telefone do Responsável</label>
                        <IMaskInput
                            mask="(00) 00000-0000"
                            value={formData.responsiblePhone}
                            name="responsiblePhone"
                            onAccept={(value) => handleMaskedChange(value, 'responsiblePhone')}
                            placeholder="(00) 00000-0000"
                        />
                    </div>
                    <div className={styles.formGroup}>
                        <label>Telefone da Loja</label>
                        <IMaskInput
                            mask="(00) 00000-0000"
                            value={formData.storePhone}
                            name="storePhone"
                            onAccept={(value) => handleMaskedChange(value, 'storePhone')}
                            placeholder="(00) 00000-0000"
                        />
                    </div>
                </div>
                
                <h2 className={styles.sectionTitle}>Endereço</h2>
                <div className={styles.gridAddress}>
                    <div className={styles.formGroup} style={{gridColumn: '1 / 3'}}>
                        <label>CEP</label>
                        <IMaskInput
                            mask="00000-000"
                            value={formData.cep}
                            name="cep"
                            onAccept={(value) => handleMaskedChange(value, 'cep')}
                            onBlur={handleCepBlur}
                            placeholder="00000-000"
                        />
                    </div>
                    <div className={styles.formGroup} style={{gridColumn: '1 / 5'}}>
                        <label>Logradouro (Rua, Av.)</label>
                        <input type="text" name="logradouro" value={formData.logradouro} onChange={handleInputChange} />
                    </div>
                    <div className={styles.formGroup} style={{gridColumn: '5 / 7'}}>
                        <label>Número</label>
                        <input type="text" name="numero" value={formData.numero} onChange={handleInputChange} />
                    </div>
                     <div className={styles.formGroup} style={{gridColumn: '1 / 4'}}>
                        <label>Complemento</label>
                        <input type="text" name="complemento" value={formData.complemento} onChange={handleInputChange} />
                    </div>
                    <div className={styles.formGroup} style={{gridColumn: '4 / 7'}}>
                        <label>Bairro</label>
                        <input type="text" name="bairro" value={formData.bairro} onChange={handleInputChange} />
                    </div>
                    <div className={styles.formGroup} style={{gridColumn: '1 / 5'}}>
                        <label>Cidade</label>
                        <input type="text" name="cidade" value={formData.cidade} onChange={handleInputChange} />
                    </div>
                    <div className={styles.formGroup} style={{gridColumn: '5 / 7'}}>
                        <label>Estado</label>
                        <input type="text" name="estado" maxLength="2" value={formData.estado} onChange={handleInputChange} />
                    </div>
                </div>

                <h2 className={styles.sectionTitle}>Assinatura e Revenda</h2>
                <div className={styles.grid}>
                    <div className={styles.formGroup}>
                        <label>Plano de Assinatura *</label>
                        <select name="plan" value={formData.plan} onChange={handleInputChange} required>
                            <option value="Básico">Plano Básico (R$ 100,00)</option>
                            <option value="Profissional">Plano Profissional (R$ 130,00)</option>
                        </select>
                    </div>
                     <div className={styles.formGroup}>
                        <label>Próximo Vencimento *</label>
                        <DatePicker
                            selected={formData.dueDate}
                            onChange={(date) => setFormData(p => ({...p, dueDate: date}))}
                            dateFormat="dd/MM/yyyy"
                            className={styles.datePicker}
                            locale="pt-BR"
                            required
                        />
                    </div>
                    <div className={styles.formGroup}>
                        <label>ID Assinatura Asaas</label>
                        <input type="text" name="asaasSubscriptionId" value={formData.asaasSubscriptionId} onChange={handleInputChange} />
                    </div>
                    <div className={styles.formGroup}>
                        <label>Associar ao Revendedor (Opcional)</label>
                        <select name="resellerId" value={formData.resellerId || ''} onChange={handleInputChange}>
                            <option value="">Nenhum (Loja Direta)</option>
                            {resellers.map(reseller => (
                                <option key={reseller.id} value={reseller.id}>{reseller.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className={styles.actions}>
                    <button type="button" className={styles.cancelButton} onClick={() => navigate(-1)}>Cancelar</button>
                    <button type="submit" className={styles.submitButton} disabled={loading}>
                        {loading ? <LuLoader /> : 'Salvar Loja'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default StoreFormView;