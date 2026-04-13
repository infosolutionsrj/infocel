// src/contexts/AuthContext.jsx - VERSÃO FINAL E DEFINITIVA

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { auth, db } from "../firebaseConfig.js"; 
import { doc, getDoc, collection, query, where, getDocs, limit, collectionGroup } from "firebase/firestore";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentStore, setCurrentStore] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [isStoreBlocked, setIsStoreBlocked] = useState(false);
  const [pendingInvoiceUrl, setPendingInvoiceUrl] = useState(null);

  const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
  const logout = () => signOut(auth);
  
  const refreshStoreData = useCallback(async () => {
    if (currentUser && currentUser.storeId) {
      try {
        const storeRef = doc(db, "lojas", currentUser.storeId);
        const storeSnap = await getDoc(storeRef);
        if (storeSnap.exists()) {
          setCurrentStore({ id: storeSnap.id, ...storeSnap.data() });
        }
      } catch (error) {
        console.error("Erro ao atualizar os dados da loja:", error);
      }
    }
  }, [currentUser]);

  const fetchUserData = useCallback(async (user) => {
    setCurrentUser(null);
    setCurrentStore(null);
    setPermissions(null);
    setIsStoreBlocked(false);
    setPendingInvoiceUrl(null);
    setLoading(true);

    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const tokenResult = await user.getIdTokenResult(true);
      const claims = tokenResult.claims;
      
      let finalUser = null;
      let finalStore = null;
      let finalPermissions = null;
      
      let storeIdToUse = claims.storeId;
      const userRoleFromClaims = claims.role || claims.type;

      if (!storeIdToUse && !['superadmin', 'reseller', 'customer'].includes(userRoleFromClaims)) {
          const employeesQuery = query(collectionGroup(db, 'funcionarios'), where('email', '==', user.email), limit(1));
          const employeeSnapshot = await getDocs(employeesQuery);

          if (!employeeSnapshot.empty) {
              const employeeDoc = employeeSnapshot.docs[0];
              storeIdToUse = employeeDoc.ref.parent.parent.id;
          }
      }

      if (userRoleFromClaims === "superadmin" || claims.superAdmin === true) {
        finalUser = { ...user, role: 'superadmin', name: user.email };
        finalPermissions = { type: 'superadmin', role: 'superadmin' };

      } else if (userRoleFromClaims === "reseller") {
        const resellerRef = doc(db, "resellers", user.uid);
        const resellerSnap = await getDoc(resellerRef);
        finalUser = { ...user, role: 'reseller', ...(resellerSnap.exists() ? resellerSnap.data() : {}) };
        finalPermissions = { type: 'reseller', role: 'reseller' };

      } else if (userRoleFromClaims === "customer" && storeIdToUse) {
        const storeRef = doc(db, "lojas", storeIdToUse);
        const storeSnap = await getDoc(storeRef); 
        if (!storeSnap.exists()) throw new Error("Loja do cliente não encontrada.");
        finalStore = { id: storeSnap.id, ...storeSnap.data() };
        
        const clientesRef = collection(db, "lojas", storeIdToUse, "clientes");
        const q = query(clientesRef, where("authUid", "==", user.uid), limit(1));
        const customerQuerySnap = await getDocs(q);
        if (customerQuerySnap.empty) throw new Error("Dados do cliente não encontrados no Firestore.");
        
        const customerDoc = customerQuerySnap.docs[0];
        finalUser = { ...user, ...customerDoc.data(), id: customerDoc.id, storeId: storeIdToUse, role: 'customer' };
        finalPermissions = { type: 'customer', role: 'customer' };

      } else if (storeIdToUse) { 
        const storeRef = doc(db, "lojas", storeIdToUse);
        const storeSnap = await getDoc(storeRef); 
        if (!storeSnap.exists()) throw new Error("Loja não encontrada.");
        finalStore = { id: storeSnap.id, ...storeSnap.data() };

        const employeeRef = doc(db, "lojas", storeIdToUse, "funcionarios", user.uid);
        const employeeSnap = await getDoc(employeeRef);
        if (!employeeSnap.exists()) throw new Error("Dados do funcionário não encontrados.");
        
        const employeeData = employeeSnap.data();
        const userRole = employeeData.roleId === 'admin' ? 'admin' : 'employee';
        
        // ▼▼▼ LÓGICA ADICIONADA E CORRIGIDA PARA CARREGAR AS PERMISSÕES DETALHADAS ▼▼▼
        let rolePermissionsData = {};
        // Assumindo que as permissões estão numa subcoleção 'roles' dentro da loja
        const rolePermissionsRef = doc(db, "lojas", storeIdToUse, "roles", userRole);
        const rolePermissionsSnap = await getDoc(rolePermissionsRef);
        if (rolePermissionsSnap.exists()) {
          rolePermissionsData = rolePermissionsSnap.data();
        } else {
          console.warn(`Documento de permissões para a role '${userRole}' não encontrado.`);
        }

        finalUser = { ...user, ...employeeData, storeId: storeIdToUse, role: userRole };
        
        // Junta os dados do funcionário com as permissões da sua role
        finalPermissions = { 
          ...employeeData, 
          ...rolePermissionsData, 
          type: userRole, 
          role: userRole // Garante que a propriedade 'role' também existe para o rodapé
        };
        
      } else {
        throw new Error(`Utilizador não pertence a nenhuma loja ou não tem permissões válidas.`);
      }
      
      setCurrentUser(finalUser);
      setCurrentStore(finalStore);
      setPermissions(finalPermissions);

    } catch (error) {
      console.error("ERRO CRÍTICO no AuthContext:", error);
      await signOut(auth); 
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      fetchUserData(user);
    });
    return unsubscribe;
  }, [fetchUserData]);

  const value = {
    currentUser,
    currentStore,
    permissions,
    login,
    logout,
    loading,
    isStoreBlocked,
    pendingInvoiceUrl,
    refreshStoreData,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}