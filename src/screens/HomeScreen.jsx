import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Linking,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { getFirestore, collection, onSnapshot, query, where, doc, getDoc } from 'firebase/firestore';
import { auth } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useThemedStyles, useTheme } from '../context/ThemeContext';

// Estilo oscuro para Google Maps
const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#1f2937' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9ca3af' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#111827' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#374151' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
];

// Distancia en km entre dos coordenadas (fórmula de Haversine)
const distanceKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Ubicación por defecto (Lima) cuando no hay GPS disponible
const DEFAULT_REGION = { latitude: -12.0464, longitude: -77.0428, latitudeDelta: 0.05, longitudeDelta: 0.05 };

export default function HomeScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height < 680;

  const [mapReady, setMapReady] = useState(false);
  const [mapSlow, setMapSlow] = useState(false);
  const [location, setLocation] = useState(null);
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [radioKm, setRadioKm] = useState(null);
  const { user: currentUser, profile: myProfile, isAdmin } = useAuth();

  const myUid = currentUser?.uid || auth.currentUser?.uid || null;
  const isOwnReport = (report) => {
    if (!report) return false;
    if (report.userId) return Boolean(myUid && report.userId === myUid);
    const myDigits = (myProfile?.telefono || '').replace(/\D/g, '');
    const repDigits = (report.phone || '').replace(/\D/g, '');
    return Boolean(myDigits && repDigits && myDigits === repDigits);
  };

  const mapRef = useRef(null);

  // Si el mapa no carga en 8 s, mostrar un aviso con la causa más probable
  useEffect(() => {
    if (loadingLocation || mapReady) return;
    const t = setTimeout(() => setMapSlow(true), 8000);
    return () => clearTimeout(t);
  }, [loadingLocation, mapReady]);

  useEffect(() => {
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permiso denegado', 'Sin acceso al GPS se mostrará una ubicación por defecto.');
          setLocation(DEFAULT_REGION);
          return;
        }
        let currentLocation = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('GPS timeout')), 6000)),
        ]);
        setLocation({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.0121,
        });
      } catch (error) {
        // GPS no disponible (p. ej. emulador): usar ubicación por defecto para mostrar el mapa
        setLocation(DEFAULT_REGION);
      } finally {
        setLoadingLocation(false);
      }
    })();

    const db = getFirestore();
    // Cargar el radio de alerta configurado en Preferencias
    (async () => {
      try {
        if (!auth.currentUser) return;
        const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
        const km = snap.exists() ? snap.data().preferencias?.radioKm : null;
        if (km) setRadioKm(km);
      } catch (e) {}
    })();
    const q = query(collection(db, 'reports'), where('status', '==', 'active'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const activeReports = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setReports(activeReports);
      setSelectedReport((prev) => (prev ? activeReports.find((r) => r.id === prev.id) || null : null));
    });

    return () => unsubscribe();
  }, []);

  const centerToUserLocation = async () => {
    try {
      let currentLocation = await Location.getCurrentPositionAsync({});
      const userRegion = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        latitudeDelta: 0.015,
        longitudeDelta: 0.0121,
      };
      mapRef.current?.animateToRegion(userRegion, 1000);
    } catch (error) {
      Alert.alert('Aviso', 'No se pudo obtener la ubicación actual.');
    }
  };

  const makeCall = (phone) => {
    const digits = (phone || '').replace(/\D/g, '');
    if (!digits) {
      Alert.alert('Aviso', 'Este reporte no cuenta con un número de teléfono válido.');
      return;
    }
    Linking.openURL(`tel:${digits}`);
  };

  const openWhatsApp = (phone, petName) => {
    const digits = (phone || '').replace(/\D/g, '');
    if (!digits) {
      Alert.alert('Aviso', 'Este reporte no cuenta con un número de teléfono válido.');
      return;
    }
    // Si tiene 9 dígitos (celular en Perú), anteponer código de país 51
    const fullPhone = digits.length === 9 ? `51${digits}` : digits;
    const message = petName
      ? `Hola, vi tu alerta de "${petName}" en VetFind y tengo información.`
      : 'Hola, vi tu alerta en VetFind y tengo información.';
    const url = `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'No se pudo abrir WhatsApp en este dispositivo.');
    });
  };

  if (loadingLocation) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1E3A8A" />
        <Text style={{ marginTop: 10, color: dark ? '#93C5FD' : '#1E3A8A' }}>
          Obteniendo ubicación GPS...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {location ? (
        <MapView
          provider={PROVIDER_GOOGLE}
          ref={mapRef}
          style={styles.map}
          initialRegion={location}
          showsUserLocation={true}
          showsMyLocationButton={false}
          customMapStyle={dark ? DARK_MAP_STYLE : undefined}
          onMapReady={() => setMapReady(true)}
        >
          {reports
            .filter((r) => typeof r.latitude === 'number' && typeof r.longitude === 'number')
            .filter((r) => !radioKm || distanceKm(location.latitude, location.longitude, r.latitude, r.longitude) <= radioKm)
            .map((report) => (
              <Marker
                key={report.id}
                coordinate={{ latitude: report.latitude, longitude: report.longitude }}
                title={report.petName}
                description={report.description}
                onPress={() => setSelectedReport(report)}
              />
            ))}
        </MapView>
      ) : (
        <View style={styles.centerContainer}>
          <Text style={styles.fallbackText}>No se pudo cargar la ubicación del mapa.</Text>
        </View>
      )}

      {mapSlow && !mapReady && (
        <View style={[styles.mapWarning, { bottom: Math.max(insets.bottom + 16, 24) }]}>
          <Text style={styles.mapWarningText}>
            El mapa no se pudo cargar. Usa un development build (no Expo Go) y verifica que la API key de Google Maps tenga habilitado "Maps SDK for Android".
          </Text>
        </View>
      )}

      {/* Columna responsiva de botones flotantes (respeta barra de estado / notch) */}
      <View
        pointerEvents="box-none"
        style={[
          styles.fabColumn,
          { top: Math.max(insets.top + 12, 24) },
          compact && styles.fabColumnCompact,
        ]}
      >
        {/* 📍 1. Botón: Crear Nueva Alerta (+) */}
        <TouchableOpacity
          style={[styles.fab, compact && styles.fabCompact]}
          onPress={() => navigation.navigate('AddReport')}
        >
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>

        {/* 📋 2. Botón: Gestión de Alertas */}
        <TouchableOpacity
          style={[styles.fab, compact && styles.fabCompact]}
          onPress={() => navigation.navigate('Reports')}
        >
          <Text style={styles.fabIcon}>📋</Text>
        </TouchableOpacity>

        {/* 🎯 3. Botón: Centrar Ubicación */}
        <TouchableOpacity
          style={[styles.fab, compact && styles.fabCompact]}
          onPress={centerToUserLocation}
        >
          <Text style={styles.fabIcon}>📍</Text>
        </TouchableOpacity>

        {/* 👤 4. Botón: Editar Perfil */}
        <TouchableOpacity
          style={[styles.fab, compact && styles.fabCompact]}
          onPress={() => navigation.navigate('Profile')}
        >
          <Text style={styles.fabIcon}>👤</Text>
        </TouchableOpacity>

        {/* 🛡️ 5. Botón: Gestión de usuarios (solo administradores) */}
        {isAdmin && (
          <TouchableOpacity
            style={[styles.fab, compact && styles.fabCompact]}
            onPress={() => navigation.navigate('UsersAdmin')}
          >
            <Text style={styles.fabIcon}>🛡️</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tarjeta Flotante al seleccionar un Pin */}
      {selectedReport && (
        <View
          pointerEvents="box-none"
          style={[styles.cardWrapper, { bottom: Math.max(insets.bottom + 16, 24) }]}
        >
          <View style={styles.card}>
            <Image source={{ uri: selectedReport.photoUrl }} style={styles.cardImage} />
            <View style={styles.cardDetails}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {selectedReport.petName}
                </Text>
                <TouchableOpacity
                  onPress={() => setSelectedReport(null)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.closeCardText}>✕</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.cardSub} numberOfLines={2}>
                {selectedReport.description}
              </Text>
              {isOwnReport(selectedReport) ? (
                <TouchableOpacity
                  style={styles.ownReportBanner}
                  onPress={() => navigation.navigate('Reports')}
                >
                  <Text style={styles.ownReportText}>📌 Tu alerta publicada · Gestionar</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.contactButtonsRow}>
                  <TouchableOpacity
                    style={styles.callButton}
                    onPress={() => makeCall(selectedReport.phone)}
                  >
                    <Text style={styles.callButtonText}>📞 Llamar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.whatsappButton}
                    onPress={() => openWhatsApp(selectedReport.phone, selectedReport.petName)}
                  >
                    <Text style={styles.whatsappButtonText}>💬 WhatsApp</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  fallbackText: {
    color: '#374151',
    textAlign: 'center',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  fabColumn: {
    position: 'absolute',
    right: 16,
    gap: 14,
    zIndex: 10,
    alignItems: 'center',
  },
  fabColumnCompact: {
    gap: 10,
  },
  fab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#1E3A8A',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  fabCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  mapWarning: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 12,
    zIndex: 10,
  },
  mapWarningText: { color: '#92400E', fontSize: 13 },
  fabText: {
    color: '#FFF',
    fontSize: 28,
    lineHeight: 30,
  },
  fabIcon: {
    fontSize: 20,
  },
  cardWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 10,
  },
  card: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
  },
  cardImage: { width: 78, height: 78, borderRadius: 10, backgroundColor: '#eee' },
  cardDetails: { marginLeft: 12, flex: 1, justifyContent: 'center' },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: 'bold', color: '#1E3A8A', marginRight: 8 },
  closeCardText: { fontSize: 16, color: '#6B7280', fontWeight: 'bold', paddingHorizontal: 4 },
  cardSub: { fontSize: 13, color: '#6B7280', marginVertical: 4 },
  ownReportBanner: {
    marginTop: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  ownReportText: {
    color: '#1E3A8A',
    fontWeight: 'bold',
    fontSize: 12,
  },
  contactButtonsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  callButton: {
    flexGrow: 1,
    minWidth: 92,
    backgroundColor: '#1E3A8A',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  callButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },
  whatsappButton: {
    flexGrow: 1,
    minWidth: 92,
    backgroundColor: '#1EBE5D',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  whatsappButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },
});
