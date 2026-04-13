import React, { useState } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

const SuperAdminToolView = () => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const { currentUser } = useAuth();

    const handleClaimAction = async (action) => {
        if (!email) {
            toast.error("Por favor, insira um email.");
            return;
        }
        if (!currentUser?.isSuperAdmin) {
            toast.error("Você precisa estar logado como Super Admin.");
            return;
        }

        setLoading(true);
        const toastId = toast.loading(`Executando ação '${action}'...`);

        try {
            const functions = getFunctions();
            const manageUserClaims = httpsCallable(functions, 'manageUserClaims');
            const result = await manageUserClaims({ email, action });

            if (action === 'read') {
                toast.success(`Claims de ${email}: ${JSON.stringify(result.data.claims)}`, { id: toastId, duration: 6000 });
            } else if (action === 'clear') {
                toast.success(result.data.message, { id: toastId });
            }
        } catch (error) {
            console.error("Erro na ferramenta de claims:", error);
            toast.error(`Erro: ${error.message}`, { id: toastId });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: '40px', maxWidth: '600px', margin: '50px auto', border: '1px solid #ccc', borderRadius: '8px' }}>
            <h1>Ferramenta de Gestão de Permissões</h1>
            <p>Use esta ferramenta para diagnosticar e limpar permissões (Custom Claims) de utilizadores.</p>
            
            <div style={{ marginTop: '20px' }}>
                <label htmlFor="email">Email do Utilizador:</label>
                <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="utilizador@exemplo.com"
                    style={{ width: '100%', padding: '8px', marginTop: '5px' }}
                />
            </div>

            <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
                <button onClick={() => handleClaimAction('read')} disabled={loading}>
                    {loading ? 'A verificar...' : 'Verificar Permissões (Claims)'}
                </button>
                <button onClick={() => handleClaimAction('clear')} disabled={loading} style={{ backgroundColor: '#dc3545', color: 'white' }}>
                    {loading ? 'A limpar...' : 'Limpar Permissões (Claims)'}
                </button>
            </div>
        </div>
    );
};

export default SuperAdminToolView;