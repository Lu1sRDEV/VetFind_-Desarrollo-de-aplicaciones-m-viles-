import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, onSnapshot, getDocs, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../utils/permissions';
import { useThemedStyles } from '../context/ThemeContext';
import { previewOrSaveUsersPdf, shareUsersPdfFile } from '../utils/userReportPdf';

const FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'active', label: 'Activos' },
  { key: 'inactive', label: 'Desactivados' },
  { key: 'admin', label: 'Admins' },
];

export default function UsersAdminScreen() {
  const styles = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const { user: me, profile: myProfile, isAdmin, can } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    if (!can('user:view:any')) return;
    return onSnapshot(collection(db, 'users'), (snap) => {
      setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, []);

  const stats = useMemo(() => ({
    total: users.length,
    active: users.filter((u) => u.estado !== false).length,
    inactive: users.filter((u) => u.estado === false).length,
    admins: users.filter((u) => u.rol === ROLES.ADMIN).length,
  }), [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'active' && u.estado === false) return false;
      if (filter === 'inactive' && u.estado !== false) return false;
      if (filter === 'admin' && u.rol !== ROLES.ADMIN) return false;
      if (!q) return true;
      return (u.nombreCompleto || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
    });
  }, [users, search, filter]);

  const confirm = (title, message, onOk) =>
    Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Confirmar', onPress: onOk }]);

  const run = async (fn) => {
    try { await fn(); } catch (e) { Alert.alert('Error', 'No tienes permisos o falló la operación.'); }
  };

  const toggleActive = (u) => {
    const activating = u.estado === false;
    confirm(
      activating ? 'Restaurar usuario' : 'Desactivar usuario',
      `${activating ? 'Se restaurará' : 'Se desactivará'} la cuenta de ${u.nombreCompleto || u.email}.`,
      () => run(() => updateDoc(doc(db, 'users', u.id), { estado: activating }))
    );
  };

  const toggleRole = (u) => {
    const newRole = u.rol === ROLES.ADMIN ? ROLES.CITIZEN : ROLES.ADMIN;
    confirm('Cambiar rol', `El rol de ${u.nombreCompleto || u.email} pasará a "${newRole}".`,
      () => run(() => updateDoc(doc(db, 'users', u.id), { rol: newRole })));
  };

  const removeUser = (u) => {
    confirm('Eliminar usuario', 'Se eliminará su perfil de la base de datos. Esta acción no se puede deshacer.',
      () => run(() => deleteDoc(doc(db, 'users', u.id))));
  };

  const runPdfExport = async (mode) => {
    setExportingPdf(true);
    try {
      let reportsList = [];
      try {
        const repSnap = await getDocs(collection(db, 'reports'));
        reportsList = repSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch (_) {}

      const payload = {
        users,
        reports: reportsList,
        generatedBy: myProfile || { email: me?.email },
      };

      if (mode === 'share') {
        await shareUsersPdfFile(payload);
      } else {
        await previewOrSaveUsersPdf(payload);
      }
    } catch (error) {
      const msg = String(error?.message || '');
      if (msg.includes('ExpoPrint') || msg.includes('ExpoSharing') || msg.includes('native module')) {
        Alert.alert(
          'Actualización nativa requerida',
          'Para usar la exportación PDF en un development build personalizado, recompila el APK (npx expo run:android o eas build) para incluir expo-print.'
        );
      } else {
        Alert.alert('Error', 'No se pudo generar el informe PDF: ' + msg);
      }
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportPdf = () => {
    if (!isAdmin || !can('user:view:any')) {
      Alert.alert('Acceso restringido', 'Solo un administrador puede generar este informe de respaldo.');
      return;
    }
    if (users.length === 0) {
      Alert.alert('Aviso', 'No hay usuarios cargados para incluir en el informe.');
      return;
    }
    Alert.alert(
      'Informe y Respaldo PDF',
      `Se generará un respaldo en PDF con las ${users.length} cuentas registradas, sus datos completos e indicadores del sistema.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Vista previa / Guardar PDF', onPress: () => runPdfExport('print') },
        { text: 'Compartir PDF', onPress: () => runPdfExport('share') },
      ]
    );
  };

  const renderItem = ({ item: u }) => {
    const isMe = u.id === me?.uid;
    const inactive = u.estado === false;
    return (
      <View style={[styles.card, inactive && styles.cardInactive]}>
        <View style={styles.cardHeader}>
          <Text style={styles.name}>{u.nombreCompleto || 'Sin nombre'}{isMe ? ' (tú)' : ''}</Text>
          <Text style={[styles.badge, u.rol === ROLES.ADMIN ? styles.badgeAdmin : styles.badgeUser]}>
            {u.rol === ROLES.ADMIN ? 'ADMIN' : 'CIUDADANO'}
          </Text>
        </View>
        <Text style={styles.meta}>{u.email}</Text>
        <Text style={styles.meta}>Tel: {u.telefono || '-'}  ·  {inactive ? '⛔ Desactivado' : '✅ Activo'}</Text>
        {!isMe && (
          <View style={styles.actions}>
            <TouchableOpacity style={[styles.btn, inactive ? styles.btnGreen : styles.btnOrange]} onPress={() => toggleActive(u)}>
              <Text style={styles.btnText}>{inactive ? 'Restaurar' : 'Desactivar'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnBlue]} onPress={() => toggleRole(u)}>
              <Text style={styles.btnText}>{u.rol === ROLES.ADMIN ? 'Quitar admin' : 'Hacer admin'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnRed]} onPress={() => removeUser(u)}>
              <Text style={styles.btnText}>Eliminar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if (!can('user:view:any')) {
    return <View style={styles.container}><Text>No tienes permisos para ver esta sección.</Text></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.contentWrapper}>
        <View style={styles.statsRow}>
          <Stat label="Total" value={stats.total} />
          <Stat label="Activos" value={stats.active} />
          <Stat label="Inactivos" value={stats.inactive} />
          <Stat label="Admins" value={stats.admins} />
        </View>

        <TouchableOpacity
          style={[styles.pdfBtn, exportingPdf && styles.pdfBtnDisabled]}
          onPress={handleExportPdf}
          disabled={exportingPdf}
        >
          {exportingPdf ? (
            <ActivityIndicator color="#FFF" size="small" />
          ) : (
            <Text style={styles.pdfBtnText}>📄 Generar Informe / Respaldo PDF ({users.length})</Text>
          )}
        </TouchableOpacity>

        <TextInput
          style={styles.search}
          placeholder="Buscar por nombre o correo"
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <TouchableOpacity key={f.key} style={[styles.chip, filter === f.key && styles.chipActive]} onPress={() => setFilter(f.key)}>
              <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(u) => u.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 16, 20) }}
          ListEmptyComponent={<Text style={styles.empty}>No se encontraron usuarios.</Text>}
        />
      </View>
    </View>
  );
}

const Stat = ({ label, value }) => {
  const styles = useThemedStyles(baseStyles);
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 16, backgroundColor: '#FFF' },
  contentWrapper: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  pdfBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  pdfBtnDisabled: { opacity: 0.7 },
  pdfBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 13.5 },
  stat: { flex: 1, backgroundColor: '#EFF6FF', borderRadius: 8, padding: 10, marginHorizontal: 3, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: 'bold', color: '#1E3A8A' },
  statLabel: { fontSize: 11, color: '#6B7280' },
  search: { color: '#111827', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 10, marginBottom: 10 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  chip: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 16, paddingVertical: 5, paddingHorizontal: 12, marginRight: 6, marginBottom: 6 },
  chipActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  chipText: { color: '#374151', fontSize: 12 },
  chipTextActive: { color: '#FFF' },
  card: { backgroundColor: '#F9FAFB', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  cardInactive: { opacity: 0.65 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: '#111827', fontSize: 16, fontWeight: 'bold', flex: 1, marginRight: 8 },
  badge: { fontSize: 10, fontWeight: 'bold', paddingVertical: 2, paddingHorizontal: 8, borderRadius: 10, overflow: 'hidden' },
  badgeAdmin: { backgroundColor: '#FEF3C7', color: '#92400E' },
  badgeUser: { backgroundColor: '#DBEAFE', color: '#1E40AF' },
  meta: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  btn: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6, marginRight: 6, marginTop: 4 },
  btnText: { color: '#FFF', fontSize: 12, fontWeight: 'bold' },
  btnGreen: { backgroundColor: '#10B981' },
  btnOrange: { backgroundColor: '#F59E0B' },
  btnBlue: { backgroundColor: '#2563EB' },
  btnRed: { backgroundColor: '#DC2626' },
  empty: { textAlign: 'center', color: '#6B7280', marginTop: 30 },
});

