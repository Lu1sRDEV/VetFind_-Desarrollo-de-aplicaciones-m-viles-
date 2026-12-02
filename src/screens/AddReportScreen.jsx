import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { getFirestore, collection, addDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth } from '../config/firebase';
import { useThemedStyles } from '../context/ThemeContext';

export default function AddReportScreen({ navigation, route }) {
  const styles = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height < 680;

  const editing = route?.params?.report || null;
  const [petName, setPetName] = useState(editing?.petName || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [imageUri, setImageUri] = useState(editing?.photoUrl || null);
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(true);

  useEffect(() => {
    if (editing) { setLoadingLocation(false); return; }
    // Prellenar el teléfono con el del perfil del usuario
    (async () => {
      try {
        if (!auth.currentUser) return;
        const snap = await getDoc(doc(getFirestore(), 'users', auth.currentUser.uid));
        if (snap.exists() && snap.data().telefono) setPhone(snap.data().telefono);
      } catch (e) {}
    })();

    // Solicitar permisos y obtener la posición actual del GPS
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permiso denegado', 'Se necesita acceso al GPS para fijar la ubicación del reporte.');
          setLoadingLocation(false);
          return;
        }

        let currentLocation = await Location.getCurrentPositionAsync({});
        setLocation(currentLocation);
      } catch (error) {
        Alert.alert('Error GPS', 'No se pudo obtener la ubicación actual.');
      } finally {
        setLoadingLocation(false);
      }
    })();
  }, []);

  // Seleccionar foto desde la galería y convertirla a Base64 sin usar fetch
  const pickImage = async () => {
    try {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.15, // Calidad optimizada para no superar el límite de 1MB de Firestore
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0].base64) {
        const base64Uri = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setImageUri(base64Uri);
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo cargar la imagen seleccionada.');
    }
  };

  // Función principal para publicar la alerta en Firestore
  const handleSaveReport = async () => {
    if (loading) return;

    try {
      const petNameTrim = petName.trim();
      const phoneTrim = phone.trim();
      const descTrim = description.trim();

      if (!petNameTrim || !imageUri) {
        Alert.alert('Atención', 'Por favor ingresa el nombre de la mascota y selecciona una foto.');
        return;
      }

      if (petNameTrim.length < 2) {
        Alert.alert('Atención', 'El nombre de la mascota debe tener al menos 2 caracteres.');
        return;
      }

      if (phoneTrim && phoneTrim.length !== 9) {
        Alert.alert('Atención', 'El teléfono de contacto debe tener exactamente 9 dígitos.');
        return;
      }

      const lat = editing ? editing.latitude : (location?.coords?.latitude || location?.latitude);
      const lng = editing ? editing.longitude : (location?.coords?.longitude || location?.longitude);

      if (!lat || !lng) {
        Alert.alert(
          'Ubicación no disponible',
          'Aún no se ha detectado tu posición GPS. Intenta nuevamente en unos segundos.'
        );
        return;
      }

      setLoading(true);

      const db = getFirestore();
      if (editing) {
        await updateDoc(doc(db, 'reports', editing.id), {
          petName: petNameTrim,
          description: descTrim || 'Sin descripción',
          phone: phoneTrim || 'Sin teléfono registrado',
          photoUrl: imageUri,
          updatedAt: new Date(),
        });
        Alert.alert('Éxito', 'Alerta actualizada correctamente.');
        navigation.goBack();
        return;
      }

      await addDoc(collection(db, 'reports'), {
        petName: petNameTrim,
        description: descTrim || 'Sin descripción',
        phone: phoneTrim || 'Sin teléfono registrado',
        latitude: lat,
        longitude: lng,
        photoUrl: imageUri,
        status: 'active',
        userId: auth.currentUser?.uid || null,
        createdAt: new Date(),
      });

      Alert.alert('Éxito', '¡Alerta de extravío publicada correctamente!');
      navigation.goBack();
    } catch (error) {
      console.error('Error al guardar el reporte:', error);
      Alert.alert('Error al publicar', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom + 28, 32) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formWrapper}>
          <Text style={styles.title}>
            {editing ? 'Editar Alerta de Extravío' : 'Nueva Alerta de Extravío'}
          </Text>

          {/* Selector de Imagen */}
          <TouchableOpacity
            style={[styles.imagePickerContainer, compact && styles.imagePickerCompact]}
            onPress={pickImage}
          >
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.imagePreview} />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Text style={styles.imagePlaceholderText}>📷 Presiona para seleccionar foto</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Formulario */}
          <View style={styles.labelRow}>
            <Text style={styles.label}>Nombre de la mascota *</Text>
            <Text style={styles.counter}>{petName.length}/30</Text>
          </View>
          <TextInput
            placeholder="Ej: Fido"
            placeholderTextColor="#9CA3AF"
            style={styles.input}
            value={petName}
            onChangeText={setPetName}
            maxLength={30}
          />

          <View style={styles.labelRow}>
            <Text style={styles.label}>Teléfono de contacto (9 dígitos)</Text>
            <Text style={styles.counter}>{phone.length}/9</Text>
          </View>
          <TextInput
            placeholder="Ej: 987654321"
            placeholderTextColor="#9CA3AF"
            style={styles.input}
            keyboardType="numeric"
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ''))}
            maxLength={9}
          />

          <View style={styles.labelRow}>
            <Text style={styles.label}>Descripción / Detalles del extravío</Text>
            <Text style={styles.counter}>{description.length}/200</Text>
          </View>
          <TextInput
            placeholder="Ej: Visto por última vez cerca del parque central con collar rojo."
            placeholderTextColor="#9CA3AF"
            style={[styles.input, styles.textArea]}
            multiline
            numberOfLines={3}
            value={description}
            onChangeText={setDescription}
            maxLength={200}
          />

          {/* Estado del GPS */}
          {!editing && (
            <View style={styles.gpsStatusContainer}>
              {loadingLocation ? (
                <Text style={styles.gpsText}>⏳ Obteniendo ubicación GPS...</Text>
              ) : location ? (
                <Text style={styles.gpsTextSuccess}>📍 Ubicación GPS obtenida correctamente</Text>
              ) : (
                <Text style={styles.gpsTextError}>⚠️ No se obtuvo la ubicación GPS</Text>
              )}
            </View>
          )}

          {/* Botón de Publicar */}
          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleSaveReport}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.buttonText}>
                {editing ? 'GUARDAR CAMBIOS' : 'PUBLICAR REPORTE'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  container: {
    padding: 20,
    backgroundColor: '#FFF',
    flexGrow: 1,
  },
  formWrapper: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1E3A8A',
    marginBottom: 15,
    textAlign: 'center',
  },
  imagePickerContainer: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    marginBottom: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  imagePickerCompact: {
    height: 145,
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  imagePlaceholderText: {
    color: '#6B7280',
    fontSize: 15,
    textAlign: 'center',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  counter: {
    fontSize: 12,
    color: '#6B7280',
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 5,
  },
  input: {
    color: '#111827',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
    fontSize: 15,
  },
  textArea: {
    color: '#111827',
    height: 84,
    textAlignVertical: 'top',
  },
  gpsStatusContainer: {
    marginBottom: 20,
    alignItems: 'center',
  },
  gpsText: { color: '#D97706', fontSize: 13, textAlign: 'center' },
  gpsTextSuccess: { color: '#059669', fontSize: 13, fontWeight: '500', textAlign: 'center' },
  gpsTextError: { color: '#DC2626', fontSize: 13, textAlign: 'center' },
  button: {
    backgroundColor: '#1E3A8A',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  buttonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
