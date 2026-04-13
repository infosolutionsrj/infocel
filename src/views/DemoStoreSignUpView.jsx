// src/views/DemoStoreSignUpView.jsx - VERSÃO FINAL COM LOGIN AUTOMÁTICO

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { functions, storage } from '../firebaseConfig';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import toast from 'react-hot-toast';

import { useAuth } from '../contexts/AuthContext'; // 1. IMPORTAR O useAuth
import { IMaskInput } from 'react-imask';
import styles from './FormView.module.css';
import { LuUpload, LuLoader } from 'react-icons/lu';

const createDemoStoreCallable = httpsCallable(functions, 'createDemoStore');

const formatCpfCnpj = (value) => {
    const numericValue = value.replace(/\D/g, '');
    if (numericValue.length <= 11) {
        return numericValue.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    } else {
        return numericValue.slice(0, 14).replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2');
    }
};

const DemoStoreSignUpView = () => {
    const navigate = useNavigate();
    const { login } = useAuth(); // 2. OBTER A FUNÇÃO DE LOGIN DO CONTEXTO

    const [formData, setFormData] = useState({
        name: '', email: '', password: '', responsibleName: '', responsiblePhone: '',
        storePhone: '', cpfCnpj: '', cep: '', logradouro: '', numero: '',
        complemento: '', bairro: '', cidade: '', estado: '',
    });
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState('');
    const [loading, setLoading] = useState(false);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleMaskedChange = (value, name) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };
    
    const handleFileChange = (e) => {
        if (e.target.files[0]) {
            const file = e.target.files[0];
            setLogoFile(file);
            setLogoPreview(URL.createObjectURL(file));
        }
    };

    const handleCepBlur = async (e) => {
        const cep = e.target.value.replace(/\D/g, '');
        if (cep.length !== 8) return;
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
            const data = await response.json();
            if (data.erro) { toast.error("CEP não encontrado."); return; }
            setFormData(prev => ({ ...prev, logradouro: data.logradouro, bairro: data.bairro, cidade: data.localidade, estado: data.uf }));
        } catch (error) { toast.error("Erro ao buscar CEP."); }
    };

    // 3. ATUALIZAR A LÓGICA DE SUBMISSÃO
    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!formData.name || !formData.responsibleName || !formData.email || !formData.password) {
            return toast.error('Nome da loja, seu nome, email e senha são obrigatórios.');
        }

        setLoading(true);
        let logoUrl = '';

        try {
            if (logoFile) {
                toast('A carregar a logo...', { icon: '📤' });
                const storageRef = ref(storage, `logos_lojas/${Date.now()}_${logoFile.name}`);
                const snapshot = await uploadBytes(storageRef, logoFile);
                logoUrl = await getDownloadURL(snapshot.ref);
            }

            // Passo 1: Cria a loja no backend
            await createDemoStoreCallable({ ...formData, logoUrl: logoUrl });
            toast.success('Loja criada com sucesso! A autenticar...');

            // Passo 2: Faz o login automático no frontend
            await login(formData.email, formData.password);

            // Passo 3: Redireciona para a página principal (o router irá para o dashboard)
            navigate('/');

        } catch (error) {
            console.error("Erro ao criar loja demo:", error);
            toast.error(error.message || 'Ocorreu um erro desconhecido.');
            setLoading(false); // Garante que o botão seja reativado em caso de erro
        } 
        // Não precisamos do 'finally' aqui porque o redirecionamento já acontece
    };
    
    return (
        <div className={styles.publicPageContainer}> 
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
                    <input type="file" id="logo-upload" onChange={handleFileChange} accept="image/*" style={{ display: 'none' }} />
                </div>

                <h2 className={styles.sectionTitle}>Dados da Loja e Acesso</h2>
                <div className={styles.grid}>
                    <div className={styles.formGroup}><label>Nome da Loja *</label><input type="text" name="name" value={formData.name} onChange={handleInputChange} required /></div>
                    <div className={styles.formGroup}><label>CPF ou CNPJ da Loja</label><input type="text" name="cpfCnpj" value={formatCpfCnpj(formData.cpfCnpj)} onChange={handleInputChange} placeholder="00.000.000/0000-00" /></div>
                    <div className={styles.formGroup}><label>Seu Email de Acesso *</label><input type="email" name="email" value={formData.email} onChange={handleInputChange} required /></div>
                    <div className={styles.formGroup}><label>Crie uma Senha *</label><input type="password" name="password" value={formData.password} onChange={handleInputChange} required /></div>
                </div>

                <h2 className={styles.sectionTitle}>Contato</h2>
                <div className={styles.grid}>
                   <div className={styles.formGroup}><label>Seu Nome (Responsável) *</label><input type="text" name="responsibleName" value={formData.responsibleName} onChange={handleInputChange} required /></div>
                    <div className={styles.formGroup}><label>Seu Telefone (WhatsApp)</label><IMaskInput mask="(00) 00000-0000" value={formData.responsiblePhone} name="responsiblePhone" onAccept={(value) => handleMaskedChange(value, 'responsiblePhone')} placeholder="(00) 00000-0000" /></div>
                    <div className={styles.formGroup}><label>Telefone da Loja</label><IMaskInput mask="(00) 00000-0000" value={formData.storePhone} name="storePhone" onAccept={(value) => handleMaskedChange(value, 'storePhone')} placeholder="(00) 00000-0000" /></div>
                </div>
                
                <h2 className={styles.sectionTitle}>Endereço da Loja</h2>
                <div className={styles.gridAddress}>
                    <div className={styles.formGroup} style={{gridColumn: '1 / 3'}}><label>CEP</label><IMaskInput mask="00000-000" value={formData.cep} name="cep" onAccept={(value) => handleMaskedChange(value, 'cep')} onBlur={handleCepBlur} placeholder="00000-000"/></div>
                    <div className={styles.formGroup} style={{gridColumn: '1 / 5'}}><label>Logradouro (Rua, Av.)</label><input type="text" name="logradouro" value={formData.logradouro} onChange={handleInputChange} /></div>
                    <div className={styles.formGroup} style={{gridColumn: '5 / 7'}}><label>Número</label><input type="text" name="numero" value={formData.numero} onChange={handleInputChange} /></div>
                    <div className={styles.formGroup} style={{gridColumn: '1 / 4'}}><label>Complemento</label><input type="text" name="complemento" value={formData.complemento} onChange={handleInputChange} /></div>
                    <div className={styles.formGroup} style={{gridColumn: '4 / 7'}}><label>Bairro</label><input type="text" name="bairro" value={formData.bairro} onChange={handleInputChange} /></div>
                    <div className={styles.formGroup} style={{gridColumn: '1 / 5'}}><label>Cidade</label><input type="text" name="cidade" value={formData.cidade} onChange={handleInputChange} /></div>
                    <div className={styles.formGroup} style={{gridColumn: '5 / 7'}}><label>Estado</label><input type="text" name="estado" maxLength="2" value={formData.estado} onChange={handleInputChange} /></div>
                </div>

                <div className={styles.actions}>
                    <button type="button" className={styles.cancelButton} onClick={() => navigate('/login')}>Já tenho uma conta</button>
                    <button type="submit" className={styles.submitButton} disabled={loading}>
                        {loading ? <LuLoader className={styles.loaderIcon} /> : 'Criar Loja de Teste'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default DemoStoreSignUpView;