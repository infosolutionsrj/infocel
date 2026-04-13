import { useContext } from 'react';
import { AuthContext } from '../contexts/AuthContext'; // Importamos o contexto diretamente

export const useAuth = () => {
  return useContext(AuthContext);
};