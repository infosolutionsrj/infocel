import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
// A importação do useAuth não é mais necessária aqui, então foi removida.
import styles from './LoginView.module.css';

function LoginView() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  // ALTERAÇÃO 1: A linha abaixo foi removida.
  // const { login } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const auth = getAuth();
      // A linha abaixo já faz o login e aciona o AuthContext
      await signInWithEmailAndPassword(auth, email, password);
      
      // ALTERAÇÃO 2: A linha abaixo foi removida, pois é desnecessária e causava o erro.
      // login(user);
      
      navigate('/', { replace: true });  // redireciona ao dashboard
     } catch (err) {
      console.error('Erro de login DETALHADO:', err); // Adicionamos a palavra 'DETALHADO'
      setError(`Erro: ${err.code}`); // Mostra o código de erro específico
  } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.loginBox}>
        <img src="/logo.png" alt="Logo da Loja" className={styles.logo} />
        <h2>Acessar o Sistema</h2>
        <form onSubmit={handleLogin}>
          <input
            type="email"
            placeholder="E-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className={styles.error}>{error}</p>}
          <button type="submit" disabled={isLoading}>
            {isLoading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default LoginView;