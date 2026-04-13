import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc, setDoc, collection, getDocs, query, orderBy } from 'firebase/firestore';
import { getFunctions, httpsCallable } from "firebase/functions";
import { db, functions } from '../firebaseConfig';
import toast from 'react-hot-toast';
import { IMaskInput } from 'react-imask';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext'; // ✅ 1. Importar o useAuth

import InputField from '../components/InputField';
import SelectField from '../components/SelectField';
import styles from './EmployeeFormView.module.css';

const CheckboxField = ({ label, name, checked, onChange }) => (
    <div className={styles.checkboxGroup}>
        <input type="checkbox" id={name} name={name} checked={checked} onChange={onChange} />
        <label htmlFor={name}>{label}</label>
    </div>
);

const EmployeeFormView = () => {
    const navigate = useNavigate();
    const { employeeId } = useParams();
    const { currentStore } = useAuth(); // ✅ 2. Obter a loja do contexto
    const storeId = currentStore?.id;
    const isEditing = Boolean(employeeId);

    const [formData, setFormData] = useState({
        name: '', phone: '', cpf: '',
        cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '',
        email: '', password: '', 
        roleId: '',
        permiteDesconto: false, porcentagemDesconto: '0', valorDesconto: '0',
    });
    const [loading, setLoading] = useState(false);
    const [rolesList, setRolesList] = useState([]);

    useEffect(() => {
        if (!storeId) return;
        const fetchRoles = async () => {
            try {
                const q = query(collection(db, 'lojas', storeId, 'roles'), orderBy("name"));
                const querySnapshot = await getDocs(q);
                let fetchedRoles = querySnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name }));
                if (!fetchedRoles.some(role => role.id === 'admin')) {
                    fetchedRoles.unshift({ id: 'admin', name: 'Admin' });
                }
                setRolesList(fetchedRoles);
            } catch (error) {
                console.error("Erro ao buscar cargos: ", error);
                toast.error("Não foi possível carregar os cargos.");
            }
        };
        fetchRoles();
    }, [storeId]);

    useEffect(() => {
        if (isEditing && storeId) {
            setLoading(true);
            const fetchEmployee = async () => {
                try {
                    const docRef = doc(db, 'lojas', storeId, 'funcionarios', employeeId);
                    const docSnap = await getDoc(docRef);
                    if (docSnap.exists()) {
                        setFormData(prev => ({ ...prev, ...docSnap.data(), password: '' }));
                    } else {
                        toast.error("Funcionário não encontrado.");
                        navigate('/cadastros/funcionarios');
                    }
                } catch (error) {
                    toast.error("Falha ao carregar dados do funcionário.");
                } finally {
                    setLoading(false);
                }
            };
            fetchEmployee();
        }
    }, [employeeId, isEditing, storeId, navigate]);

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleMaskedChange = (value, name) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };
    
    const handleCepChange = async (e) => {
        const cep = e.target.value.replace(/\D/g, '');
        setFormData(prev => ({ ...prev, cep: e.target.value })); // Atualiza o campo com a máscara
        if (cep.length === 8) {
            const toastId = toast.loading('Buscando CEP...');
            try {
                const { data } = await axios.get(`https://viacep.com.br/ws/${cep}/json/`);
                if (!data.erro) {
                    toast.success('Endereço encontrado!', { id: toastId });
                    setFormData(prev => ({ 
                        ...prev,
                        rua: data.logradouro || '', bairro: data.bairro || '', 
                        cidade: data.localidade || '', estado: data.uf || '' 
                    }));
                } else {
                    toast.error('CEP não encontrado.', { id: toastId });
                }
            } catch (error) {
                toast.error("Não foi possível buscar o CEP.", { id: toastId });
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!storeId) {
            toast.error("ID da loja não encontrado. Recarregue a página.");
            return;
        }
        if (!formData.name || !formData.email || !formData.roleId) {
            toast.error("Nome, Email e Cargo são obrigatórios.");
            return;
        }
        
        setLoading(true);
        const toastId = toast.loading(isEditing ? 'Atualizando...' : 'Criando funcionário...');
        try {
            if (isEditing) {
                const { password, ...dataToSave } = formData;
                const docRef = doc(db, 'lojas', storeId, 'funcionarios', employeeId);
                await setDoc(docRef, dataToSave, { merge: true });
                toast.success('Funcionário atualizado!', { id: toastId });
            } else {
                if (!formData.password || formData.password.length < 6) {
                    toast.error("A Senha é obrigatória e deve ter no mínimo 6 caracteres.");
                    setLoading(false);
                    return;
                }
                const createEmployee = httpsCallable(functions, 'createEmployee');
                await createEmployee(formData);
                toast.success('Funcionário cadastrado com sucesso!', { id: toastId });
            }
            navigate('/cadastros/funcionarios', { state: { refresh: true } });
        } catch (error) {
            console.error("Erro ao salvar funcionário:", error);
            toast.error(`Erro: ${error.message}`, { id: toastId });
        } finally {
            setLoading(false);
        }
    };
    
    if (!currentStore) return <p>Carregando dados da loja...</p>;
    if (loading && isEditing) return <p>Carregando dados do funcionário...</p>;

    return (
        <div className={styles.formContainer}>
            <header className={styles.header}>
                <h1 className={styles.title}>{isEditing ? 'Editar Funcionário' : 'Novo Funcionário'}</h1>
                <button className={styles.backButton} onClick={() => navigate('/cadastros/funcionarios')}>&larr; Voltar para a Lista</button>
            </header>

            <form onSubmit={handleSubmit}>
                <h2 className={styles.sectionTitle}>Dados Pessoais</h2>
                {/* ✅ 6. ESTRUTURA DE GRID APLICADA CORRETAMENTE */}
                <div className={styles.grid}>
                    <div className={styles.colSpan7}><InputField label="Nome Completo *" name="name" value={formData.name} onChange={handleInputChange} required/></div>
                    <div className={styles.colSpan3}>
                        <label className={styles.label}>Telefone / WhatsApp</label>
                        <IMaskInput className={styles.input} mask="(00) 00000-0000" value={formData.phone} onAccept={(value) => handleMaskedChange(value, 'phone')} />
                    </div>
                    <div className={styles.colSpan4}>
                        <label className={styles.label}>CPF</label>
                        <IMaskInput className={styles.input} mask="000.000.000-00" value={formData.cpf} onAccept={(value) => handleMaskedChange(value, 'cpf')} />
                    </div>
                </div>

                <h2 className={styles.sectionTitle}>Endereço</h2>
                <div className={styles.grid}>
                    <div className={styles.colSpan2}>
                        <label className={styles.label}>CEP</label>
                        <IMaskInput className={styles.input} mask="00000-000" value={formData.cep} onAccept={(value) => handleMaskedChange(value, 'cep')} onBlur={handleCepChange}/>
                    </div>
                    <div className={styles.colSpan5}><InputField label="Rua / Logradouro" name="rua" value={formData.rua} onChange={handleInputChange} /></div>
                    <div className={styles.colSpan2}><InputField label="Número" name="numero" value={formData.numero} onChange={handleInputChange} /></div>
                    <div className={styles.colSpan5}><InputField label="Complemento" name="complemento" value={formData.complemento} onChange={handleInputChange} /></div>
                    <div className={styles.colSpan3}><InputField label="Bairro" name="bairro" value={formData.bairro} onChange={handleInputChange} /></div>
                    <div className={styles.colSpan2}><InputField label="Cidade" name="cidade" value={formData.cidade} onChange={handleInputChange} /></div>
                    <div className={styles.colSpan2}><InputField label="Estado (UF)" name="estado" value={formData.estado} onChange={handleInputChange} /></div>
                </div>

                <h2 className={styles.sectionTitle}>Acesso e Permissões</h2>
                <div className={styles.grid}>
                    <div className={styles.colSpan4}><InputField label="Email *" type="email" name="email" value={formData.email} onChange={handleInputChange} readOnly={isEditing} required /></div>
                    {!isEditing && (
                        <div className={styles.colSpan3}><InputField label="Senha *" type="password" name="password" value={formData.password} onChange={handleInputChange} placeholder="Mínimo 6 caracteres" required /></div>
                    )}
                    <div className={isEditing ? styles.colSpan3 : styles.colSpan7}>
                        <SelectField label="Cargo *" name="roleId" value={formData.roleId} onChange={handleInputChange} required>
                            <option value="" disabled>Selecione um cargo</option>
                            {rolesList.map(role => (
                                <option key={role.id} value={role.id} style={{textTransform: 'capitalize'}}>{role.name}</option>
                            ))}
                        </SelectField>
                    </div>
                </div>

                <div className={styles.permissionArea}>
                    <CheckboxField label="Permitir Desconto" name="permiteDesconto" checked={formData.permiteDesconto} onChange={handleInputChange} />
                    {formData.permiteDesconto && (
                        <div className={styles.discountFields}>
                            <InputField label="Desconto Máx. (%)" name="porcentagemDesconto" type="number" value={formData.porcentagemDesconto} onChange={handleInputChange} />
                            <InputField label="Desconto Máx. (R$)" name="valorDesconto" type="number" value={formData.valorDesconto} onChange={handleInputChange} />
                        </div>
                    )}
                </div>
                
                <footer className={styles.footer}>
                    <button type="button" className={styles.cancelButton} onClick={() => navigate('/cadastros/funcionarios')}>Cancelar</button>
                    <button type="submit" className={styles.saveButton} disabled={loading}>
                        {loading ? 'Salvando...' : (isEditing ? 'Atualizar' : 'Salvar Funcionário')}
                    </button>
                </footer>
            </form>
        </div>
    );
};

export default EmployeeFormView;