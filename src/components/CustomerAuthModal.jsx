// src/components/CustomerAuthModal.jsx - VERSÃO CORRIGIDA E COMPLETA

import React, { useState } from 'react';
import { auth, functions } from '../firebaseConfig';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import toast from 'react-hot-toast';
import styles from '../views/PublicCatalogView.module.css';

const registerCustomerFn = httpsCallable(functions, 'registerCustomer');
const findCustomerByPhoneFn = httpsCallable(functions, 'findCustomerByPhone');

const CustomerAuthModal = ({ isOpen, onClose, storeId }) => {
    const [isLoginView, setIsLoginView] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [loading, setLoading] = useState(false);
    const [lookupLoading, setLookupLoading] = useState(false);

    if (!isOpen) return null;

    const handlePhoneBlur = async () => {
        if (phone.replace(/\D/g, '').length < 10) return;

        setLookupLoading(true);
        try {
            const result = await findCustomerByPhoneFn({ storeId, phone });
            
            if (result.data.found) {
                if (result.data.alreadyRegistered) {
                    toast('Este telefone já está associado a uma conta. Por favor, faça login.');
                    setIsLoginView(true);
                } else {
                    setName(result.data.name || '');
                    setEmail(result.data.email || '');
                    toast.success('Encontramos seu cadastro! Complete as informações para criar sua conta.');
                }
            }
        } catch (error) {
            console.error("Erro na busca por telefone:", error);
            // Silencioso para o usuário
        } finally {
            setLookupLoading(false);
        }
    };

    // ▼▼▼ LÓGICA DE LOGIN IMPLEMENTADA ▼▼▼
    const handleLogin = async (e) => {
        e.preventDefault();
        if (!email || !password) {
            toast.error("Por favor, preencha email e senha.");
            return;
        }
        setLoading(true);
        try {
            await signInWithEmailAndPassword(auth, email, password);
            toast.success('Login efetuado com sucesso!');
            onClose(); // Fecha o modal ao logar
        } catch (error) {
            console.error("Erro de login:", error);
            toast.error('Email ou senha inválidos.');
        } finally {
            setLoading(false);
        }
    };

    // ▼▼▼ LÓGICA DE REGISTRO IMPLEMENTADA ▼▼▼
    const handleRegister = async (e) => {
        e.preventDefault();
        if (!email || !password || !name || !phone) {
            toast.error("Todos os campos são obrigatórios.");
            return;
        }
        setLoading(true);
        try {
            const result = await registerCustomerFn({
                storeId,
                email,
                password,
                name,
                phone
            });

            if (result.data.success) {
                toast.success(result.data.message || 'Cadastro realizado com sucesso!');
                // Força o login do usuário recém-criado
                await signInWithEmailAndPassword(auth, email, password);
                onClose(); // Fecha o modal
            }
        } catch (error) {
            console.error("Erro de registro:", error);
            toast.error(error.message || 'Não foi possível realizar o cadastro.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.modalOverlay} onClick={onClose}>
            <div className={styles.modalContent} style={{ maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
                <div className={styles.modalHeader}>
                    <h2>{isLoginView ? 'Acessar Conta' : 'Criar Conta'}</h2>
                    <button onClick={onClose} className={styles.closeButton}>&times;</button>
                </div>
                
                <form onSubmit={isLoginView ? handleLogin : handleRegister} className={styles.authForm}>
                    {!isLoginView && (
                        <>
                            <input type="text" placeholder="Nome completo" value={name} onChange={e => setName(e.target.value)} required />
                            
                            <div style={{ position: 'relative' }}>
                                <input 
                                    type="tel" 
                                    placeholder="Telefone (WhatsApp)" 
                                    value={phone} 
                                    onChange={e => setPhone(e.target.value)} 
                                    onBlur={handlePhoneBlur}
                                    required 
                                />
                                {lookupLoading && <span className={styles.spinner}></span>}
                            </div>
                        </>
                    )}
                    <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
                    <input type="password" placeholder="Senha" value={password} onChange={e => setPassword(e.target.value)} minLength="6" required />
                    
                    <button type="submit" disabled={loading || lookupLoading} className={styles.finalizeButton}>
                        {loading ? 'Aguarde...' : (isLoginView ? 'Entrar' : 'Cadastrar')}
                    </button>
                </form>

                <div className={styles.authToggle}>
                    {isLoginView ? (
                        <p>Não tem uma conta? <button onClick={() => setIsLoginView(false)}>Cadastre-se</button></p>
                    ) : (
                        <p>Já tem uma conta? <button onClick={() => setIsLoginView(true)}>Faça login</button></p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CustomerAuthModal;