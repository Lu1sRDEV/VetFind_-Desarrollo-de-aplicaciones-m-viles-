import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { ROLES, can } from '../utils/permissions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubProfile = null;
    // Salvaguarda para no bloquear nunca el arranque si no hay red al abrir la app
    const safetyTimer = setTimeout(() => setLoading(false), 6000);

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      clearTimeout(safetyTimer);
      if (unsubProfile) { unsubProfile(); unsubProfile = null; }
      setUser(u);
      setProfile(null);

      if (!u) {
        setLoading(false);
        return;
      }

      // Validación de sesión en tiempo real: si el usuario es desactivado o eliminado, se cierra la sesión
      unsubProfile = onSnapshot(
        doc(db, 'users', u.uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (data.estado === false) {
              Alert.alert('Cuenta desactivada', 'Tu cuenta ha sido desactivada. Contacta a un administrador.');
              signOut(auth);
              return;
            }
            setProfile(data);
          }
          setLoading(false);
        },
        () => setLoading(false)
      );
    });

    return () => {
      clearTimeout(safetyTimer);
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const role = profile?.rol || ROLES.CITIZEN;
  const value = {
    user,
    profile,
    role,
    loading,
    isAdmin: role === ROLES.ADMIN,
    can: (permission) => can(role, permission),
    logout: () => signOut(auth),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

