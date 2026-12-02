import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Image,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, db } from '../config/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { updatePassword, signOut, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import * as ImagePicker from 'expo-image-picker';
import { useThemedStyles } from '../context/ThemeContext';

export default function ProfileScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState(null);
  const [telefono, setTelefono] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [uploading, setUploading] = useState(false);

  const currentUser = auth.currentUser;

  useEffect(() => {
    const fetchProfile = async () => {
      if (currentUser) {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setProfile(data);
          setTelefono(data.telefono || '');
          setPhotoUri(data.photoURL || currentUser.photoURL);
        }
      }
    };
    fetchProfile();
  }, []);

  // Seleccionar foto desde la galería y convertirla a Base64 sin usar fetch/blob
  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso denegado', 'Se requiere acceso a la galería para cambiar la foto.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.2, // Optimizado para no superar el límite de 1MB de Firestore
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0].base64) {
        setPhotoUri(`data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo cargar la imagen seleccionada.');
    }
  };

  const uploadImageAndSaveURL = async () => {
    if (!currentUser) return;
    setUploading(true);
    try {
      const downloadURL = photoUri || profile?.photoURL || '';
      await setDoc(
        doc(db, 'users', currentUser.uid),
        {
          telefono: telefono.trim(),
          photoURL: downloadURL,
        },
        { merge: true }
      );
      setProfile((prev) => (prev ? { ...prev, telefono: telefono.trim(), photoURL: downloadURL } : prev));
      Alert.alert('¡Éxito!', 'Perfil actualizado correctamente.');
    } catch (error) {
      console.error('Error al actualizar perfil:', error);
      Alert.alert('Error', 'No se pudieron guardar los datos: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      Alert.alert('Atención', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    try {
      // Reautenticación obligatoria antes de cambiar la contraseña
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setNewPassword('');
      setCurrentPassword('');
      Alert.alert('Éxito', 'Contraseña actualizada correctamente.');
    } catch (error) {
      Alert.alert('Error', 'La contraseña actual es incorrecta o no se pudo actualizar.');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      Alert.alert('Error', 'No se pudo cerrar la sesión.');
    }
  };

  if (!profile) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E3A8A" />
        <Text style={styles.loading}>Cargando perfil...</Text>
      </View>
    );
  }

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
          <Text style={styles.title}>Mi Perfil</Text>

          <View style={styles.profilePictureContainer}>
            <View style={styles.avatarWrapper}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.profilePicture} />
              ) : (
                <View style={[styles.profilePicture, styles.profilePicturePlaceholder]}>
                  <Text style={styles.placeholderText}>Sin Foto</Text>
                </View>
              )}
              <TouchableOpacity style={styles.editPhotoButton} onPress={pickImage} disabled={uploading}>
                <Text style={styles.editPhotoText}>Editar</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.label}>Nombre:</Text>
          <Text style={styles.value}>{profile.nombreCompleto}</Text>

          <Text style={styles.label}>Correo:</Text>
          <Text style={styles.value}>{profile.email}</Text>

          <Text style={styles.label}>Rol:</Text>
          <Text style={styles.value}>{profile.rol === 'admin' ? 'Administrador' : 'Ciudadano'}</Text>

          <Text style={styles.label}>Teléfono de contacto:</Text>
          <TextInput
            style={styles.input}
            value={telefono}
            onChangeText={(t) => setTelefono(t.replace(/[^0-9]/g, ''))}
            keyboardType="numeric"
            maxLength={9}
            placeholder="Ej: 987654321"
            placeholderTextColor="#9CA3AF"
          />

          <TouchableOpacity style={styles.button} onPress={uploadImageAndSaveURL} disabled={uploading}>
            {uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Guardar Cambios</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.prefButton} onPress={() => navigation.navigate('PreferencesScreen')}>
            <Text style={styles.prefButtonText}>⚙️ Configurar Otras Preferencias</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>Actualizar Contraseña</Text>
          <TextInput
            style={styles.input}
            placeholder="Contraseña actual"
            placeholderTextColor="#9CA3AF"
            secureTextEntry
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
          <TextInput
            style={styles.input}
            placeholder="Nueva contraseña"
            placeholderTextColor="#9CA3AF"
            secureTextEntry
            value={newPassword}
            onChangeText={setNewPassword}
            maxLength={30}
          />

          <TouchableOpacity style={styles.secondaryButton} onPress={handleChangePassword}>
            <Text style={styles.secondaryButtonText}>Cambiar Contraseña</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutButtonText}>Cerrar Sesión</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const baseStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, backgroundColor: '#fff', flexGrow: 1 },
  formWrapper: { width: '100%', maxWidth: 500, alignSelf: 'center' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  loading: { textAlign: 'center', marginTop: 12, fontSize: 16, color: '#374151' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1E3A8A', marginBottom: 20 },
  profilePictureContainer: { alignItems: 'center', marginBottom: 25 },
  avatarWrapper: { width: 110, height: 110, position: 'relative' },
  profilePicture: { width: 110, height: 110, borderRadius: 55, borderWidth: 3, borderColor: '#E5E7EB' },
  profilePicturePlaceholder: { backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center' },
  placeholderText: { color: '#9CA3AF', fontSize: 13 },
  editPhotoButton: {
    position: 'absolute',
    bottom: 0,
    right: -6,
    backgroundColor: '#2563EB',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#fff',
  },
  editPhotoText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  label: { fontSize: 14, color: '#666', marginTop: 10 },
  value: { color: '#111827', fontSize: 16, fontWeight: '600', marginBottom: 5 },
  input: { color: '#111827', borderWidth: 1, borderColor: '#CCC', padding: 10, borderRadius: 8, marginTop: 5, marginBottom: 15 },
  button: { backgroundColor: '#2563EB', padding: 12, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  prefButton: { marginTop: 15, backgroundColor: '#F3F4F6', padding: 12, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: '#D1D5DB' },
  prefButtonText: { color: '#1F2937', fontWeight: 'bold', textAlign: 'center' },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 25 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#1E3A8A', marginBottom: 10 },
  secondaryButton: { borderWidth: 1, borderColor: '#2563EB', padding: 12, borderRadius: 8, alignItems: 'center' },
  secondaryButtonText: { color: '#2563EB', fontWeight: 'bold' },
  logoutButton: { marginTop: 25, backgroundColor: '#DC2626', padding: 12, borderRadius: 8, alignItems: 'center' },
  logoutButtonText: { color: '#fff', fontWeight: 'bold' },
});
