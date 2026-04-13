import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import styles from './Sidebar.module.css';
import { LuLayoutDashboard, LuStore, LuLogOut } from 'react-icons/lu';
import { useAuth } from '../contexts/AuthContext';

const ResellerSidebar = () => {
    const { currentUser, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (error) {
            console.error("Erro ao fazer logout:", error);
        }
    };

    return (
        <aside className={styles.sidebar}>
            <div className={styles.header}>
                <img src="/logo.png" alt="InfoCel Logo" className={styles.logo} />
                <h2 className={styles.title}>Painel do Revendedor</h2>
            </div>
            <div className={styles.scrollableContent}>
                {/* ALTERAÇÃO: A classe aqui foi padronizada para styles.nav */}
                <nav className={styles.nav}>
                    <NavLink to="/revendedor" end className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                        <LuLayoutDashboard />
                        <span>Dashboard</span>
                    </NavLink>
                    <NavLink to="/revendedor/lojas" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                        <LuStore />
                        <span>Minhas Lojas</span>
                    </NavLink>
                </nav>
            </div>
            <div className={styles.footer}>
                 <div className={styles.userName}>
                    <span>{currentUser?.name || 'Revendedor'}</span>
                    <span className={styles.userRole}>Revendedor</span>
                </div>
                <button onClick={handleLogout} className={styles.logoutButton}>
                    <LuLogOut />
                    <span>Sair</span>
                </button>
            </div>
        </aside>
    );
};

export default ResellerSidebar;