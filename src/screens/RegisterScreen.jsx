import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { useThemedStyles } from '../context/ThemeContext';

export default function RegisterScreen() {
  const styles = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    const nombreTrim = nombreCompleto.trim();
    const emailTrim = email.trim();
    const telefonoTrim = telefono.trim();

    if (!nombreTrim || !telefonoTrim || !emailTrim || !password) {
      Alert.alert('Error', 'Todos los campos son obligatorios.');
      return;
    }

    if (nombreTrim.length < 3) {
      Alert.alert('Error', 'El nombre completo debe tener al menos 3 caracteres.');
      return;
    }

    if (telefonoTrim.length !== 9) {
      Alert.alert('Error', 'El teléfono debe contener exactamente 9 dígitos numéricos.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, emailTrim, password);
      const user = userCredential.user;

      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        nombreCompleto: nombreTrim,
        telefono: telefonoTrim,
        email: emailTrim,
        rol: 'ciudadano',
        estado: true,
        fechaCreacion: serverTimestamp(),
      });

      setLoading(false);
      Alert.alert('¡Éxito!', 'Cuenta creada correctamente.');
    } catch (error) {
      setLoading(false);
      console.log('Error detallado:', error);

      if (error.code === 'auth/email-already-in-use') {
        Alert.alert('Error', 'El correo electrónico ya está registrado.');
      } else if (error.code === 'auth/weak-password') {
        Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres.');
      } else {
        Alert.alert('Error', 'No se pudo completar el registro: ' + error.message);
      }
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
          { paddingBottom: Math.max(insets.bottom + 24, 28) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formWrapper}>
          <Text style={styles.title}>Registro en VetFind</Text>

          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Nombre completo</Text>
              <Text style={styles.counter}>{nombreCompleto.length}/50</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Ej: Juan Pérez"
              placeholderTextColor="#9CA3AF"
              value={nombreCompleto}
              onChangeText={setNombreCompleto}
              maxLength={50}
            />
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Teléfono (9 dígitos)</Text>
              <Text style={styles.counter}>{telefono.length}/9</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Ej: 987654321"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              value={telefono}
              onChangeText={(t) => setTelefono(t.replace(/[^0-9]/g, ''))}
              maxLength={9}
            />
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Correo electrónico</Text>
              <Text style={styles.counter}>{email.length}/60</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="correo@ejemplo.com"
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
              maxLength={60}
            />
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Contraseña (mín. 6)</Text>
              <Text style={styles.counter}>{password.length}/30</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Al menos 6 caracteres"
              placeholderTextColor="#9CA3AF"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              maxLength={30}
            />
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Confirmar contraseña</Text>
              <Text style={styles.counter}>{confirmPassword.length}/30</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Repite tu contraseña"
              placeholderTextColor="#9CA3AF"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              maxLength={30}
            />
          </View>

          <TouchableOpacity style={styles.button} onPress={handleRegister} disabled={loading}>
            <Text style={styles.buttonText}>{loading ? 'Registrando...' : 'Registrarse'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const baseStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, justifyContent: 'center', backgroundColor: '#fff', flexGrow: 1 },
  formWrapper: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1E3A8A', marginBottom: 20, textAlign: 'center' },
  inputGroup: { marginBottom: 12 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151' },
  counter: { fontSize: 12, color: '#6B7280' },
  input: { color: '#111827', borderWidth: 1, borderColor: '#CCC', padding: 12, borderRadius: 8 },
  button: { backgroundColor: '#2563EB', padding: 15, borderRadius: 8, alignItems: 'center', marginTop: 10 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
