import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TextInput, FlatList, Image, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, query, where, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useThemedStyles } from '../context/ThemeContext';

const FILTERS = [
  { key: 'all', label: 'Todas' },
  { key: 'active', label: '🔴 Perdidas' },
  { key: 'found', label: '🟢 Encontradas' },
];

export default function ReportsScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const { isAdmin, can } = useAuth();
  const [reports, setReports] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    // Los administradores ven todas las alertas; los ciudadanos solo las suyas
    const q = isAdmin
      ? collection(db, 'reports')
      : query(collection(db, 'reports'), where('userId', '==', user.uid));
    return onSnapshot(q, (snapshot) => {
      setReports(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [isAdmin]);

  const stats = useMemo(() => {
    const total = reports.length;
    const found = reports.filter((r) => r.status === 'found').length;
    return { total, found, active: total - found, rate: total ? Math.round((found / total) * 100) : 0 };
  }, [reports]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports
      .filter((r) => (filter === 'all' ? true : r.status === filter))
      .filter((r) => !q || (r.petName || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  }, [reports, search, filter]);

  const isOwner = (r) => r.userId === auth.currentUser?.uid;
  const canEdit = (r) => (isOwner(r) ? can('report:edit:own') : can('report:edit:any'));
  const canDelete = (r) => (isOwner(r) ? can('report:delete:own') : can('report:delete:any'));

  const setStatus = (id, status) => {
    Alert.alert('Confirmación', status === 'found'
      ? '¿Marcar esta mascota como encontrada? El pin se removerá del mapa.'
      : '¿Reactivar esta alerta? El pin volverá al mapa.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sí', onPress: () => updateDoc(doc(db, 'reports', id), { status }).catch(() => Alert.alert('Error', 'No se pudo actualizar.')) },
    ]);
  };

  const remove = (id) => {
    Alert.alert('Eliminar alerta', 'Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => deleteDoc(doc(db, 'reports', id)).catch(() => Alert.alert('Error', 'No se pudo eliminar.')) },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.contentWrapper}>
        <View style={styles.statsRow}>
          <Stat label="Total" value={stats.total} />
          <Stat label="Perdidas" value={stats.active} />
          <Stat label="Encontradas" value={stats.found} />
          <Stat label="Éxito" value={`${stats.rate}%`} />
        </View>

        <TextInput
          style={styles.search}
          placeholder="Buscar por nombre o descripción"
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
        />

        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, filter === f.key && styles.chipActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 16, 20) }}
          ListEmptyComponent={<Text style={styles.empty}>No hay alertas para mostrar.</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Image source={{ uri: item.photoUrl }} style={styles.image} />
              <View style={styles.info}>
                <Text style={styles.petName}>{item.petName}</Text>
                <Text style={styles.status}>
                  {item.status === 'active' ? '🔴 Perdido' : '🟢 Encontrado'}
                  {isAdmin && !isOwner(item) ? '  · de otro usuario' : ''}
                </Text>
                <View style={styles.actions}>
                  {canEdit(item) && item.status === 'active' && (
                    <TouchableOpacity style={[styles.btn, styles.btnGreen]} onPress={() => setStatus(item.id, 'found')}>
                      <Text style={styles.btnText}>¡Encontrada!</Text>
                    </TouchableOpacity>
                  )}
                  {canEdit(item) && item.status === 'found' && (
                    <TouchableOpacity style={[styles.btn, styles.btnOrange]} onPress={() => setStatus(item.id, 'active')}>
                      <Text style={styles.btnText}>Reactivar</Text>
                    </TouchableOpacity>
                  )}
                  {canEdit(item) && (
                    <TouchableOpacity style={[styles.btn, styles.btnBlue]} onPress={() => navigation.navigate('AddReport', { report: item })}>
                      <Text style={styles.btnText}>Editar</Text>
                    </TouchableOpacity>
                  )}
                  {canDelete(item) && (
                    <TouchableOpacity style={[styles.btn, styles.btnRed]} onPress={() => remove(item.id)}>
                      <Text style={styles.btnText}>Eliminar</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          )}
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
  statsRow: { flexDirection: 'row', marginBottom: 12 },
  stat: { flex: 1, backgroundColor: '#EFF6FF', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 6, marginHorizontal: 3, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: 'bold', color: '#1E3A8A' },
  statLabel: { fontSize: 11, color: '#6B7280' },
  search: { color: '#111827', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 10, marginBottom: 10 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  chip: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 16, paddingVertical: 5, paddingHorizontal: 12, marginRight: 6, marginBottom: 6 },
  chipActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  chipText: { color: '#374151', fontSize: 12 },
  chipTextActive: { color: '#FFF' },
  card: { flexDirection: 'row', backgroundColor: '#F9FAFB', borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  image: { width: 70, height: 70, borderRadius: 8, backgroundColor: '#EEE' },
  info: { marginLeft: 12, flex: 1, justifyContent: 'center' },
  petName: { color: '#111827', fontSize: 16, fontWeight: 'bold' },
  status: { fontSize: 13, color: '#6B7280', marginVertical: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
  btn: { paddingVertical: 5, paddingHorizontal: 9, borderRadius: 6, marginRight: 6, marginTop: 4 },
  btnText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' },
  btnGreen: { backgroundColor: '#10B981' },
  btnOrange: { backgroundColor: '#F59E0B' },
  btnBlue: { backgroundColor: '#2563EB' },
  btnRed: { backgroundColor: '#DC2626' },
  empty: { textAlign: 'center', color: '#6B7280', marginTop: 30 },
});
