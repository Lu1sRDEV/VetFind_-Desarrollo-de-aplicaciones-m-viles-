import React, { useState, useEffect } from 'react';
import { View, Text, Switch, TouchableOpacity, Alert, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, db } from '../config/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { useThemedStyles, useTheme } from '../context/ThemeContext';

export default function PreferencesScreen() {
  const styles = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const [radioKm, setRadioKm] = useState(5);
  const [notificaciones, setNotificaciones] = useState(true);
  const { dark: modoOscuro, setDark: setModoOscuro } = useTheme();
  const [loading, setLoading] = useState(false);

  const currentUser = auth.currentUser;

  useEffect(() => {
    const fetchPreferences = async () => {
      if (currentUser) {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists() && userDoc.data().preferencias) {
          const prefs = userDoc.data().preferencias;
          setRadioKm(prefs.radioKm || 5);
          setNotificaciones(prefs.notificacionesPush ?? true);
        }
      }
    };
    fetchPreferences();
  }, []);

  const handleSavePreferences = async () => {
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        preferencias: {
          radioKm,
          notificacionesPush: notificaciones,
          modoOscuro,
        },
      });
      setLoading(false);
      Alert.alert('Éxito', 'Preferencias guardadas correctamente.');
    } catch (error) {
      setLoading(false);
      Alert.alert('Error', 'No se pudieron guardar las preferencias.');
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom + 24, 28) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formWrapper}>
          <Text style={styles.title}>Otras Preferencias</Text>
          <Text style={styles.subtitle}>Personaliza tu experiencia de alertas en VetFind.</Text>

          <View style={styles.optionRow}>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Notificaciones Push</Text>
              <Text style={styles.optionDescription}>
                Recibe alertas inmediatas de mascotas perdidas cercanas.
              </Text>
            </View>
            <Switch
              value={notificaciones}
              onValueChange={setNotificaciones}
              trackColor={{ false: '#767577', true: '#2563EB' }}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.optionRow}>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Modo Oscuro</Text>
              <Text style={styles.optionDescription}>Ajusta la interfaz a tonos oscuros.</Text>
            </View>
            <Switch
              value={modoOscuro}
              onValueChange={setModoOscuro}
              trackColor={{ false: '#767577', true: '#2563EB' }}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.radioContainer}>
            <Text style={styles.optionTitle}>Radio de Alerta Geográfica</Text>
            <Text style={styles.optionDescription}>
              Distancia máxima: <Text style={styles.highlight}>{radioKm} km</Text>
            </Text>

            <View style={styles.buttonGroup}>
              {[3, 5, 10, 20].map((km) => (
                <TouchableOpacity
                  key={km}
                  style={[styles.kmButton, radioKm === km && styles.kmButtonActive]}
                  onPress={() => setRadioKm(km)}
                >
                  <Text style={[styles.kmButtonText, radioKm === km && styles.kmButtonTextActive]}>
                    {km} km
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity style={styles.saveButton} onPress={handleSavePreferences} disabled={loading}>
            <Text style={styles.saveButtonText}>
              {loading ? 'Guardando...' : 'Guardar Preferencias'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, backgroundColor: '#fff', flexGrow: 1 },
  formWrapper: { width: '100%', maxWidth: 500, alignSelf: 'center' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1E3A8A', marginBottom: 5 },
  subtitle: { fontSize: 14, color: '#666', marginBottom: 25 },
  optionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  optionTextContainer: { flex: 1, marginRight: 15 },
  optionTitle: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  optionDescription: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  highlight: { fontWeight: 'bold', color: '#2563EB' },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 15 },
  radioContainer: { marginBottom: 30 },
  buttonGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  kmButton: {
    flexGrow: 1,
    minWidth: 68,
    padding: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    alignItems: 'center',
  },
  kmButtonActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  kmButtonText: { color: '#374151', fontWeight: '500' },
  kmButtonTextActive: { color: '#fff' },
  saveButton: { backgroundColor: '#2563EB', padding: 15, borderRadius: 8, alignItems: 'center', marginTop: 10 },
  saveButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
