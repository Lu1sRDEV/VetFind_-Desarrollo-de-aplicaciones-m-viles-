import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { DefaultTheme, DarkTheme } from '@react-navigation/native';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import ProfileScreen from '../screens/ProfileScreen';
import PreferencesScreen from '../screens/PreferencesScreen';
import HomeScreen from '../screens/HomeScreen';
import AddReportScreen from '../screens/AddReportScreen';
import ReportsScreen from '../screens/ReportsScreen';
import UsersAdminScreen from '../screens/UsersAdminScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { user, loading, isAdmin } = useAuth();
  const { dark } = useTheme();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <NavigationContainer theme={dark ? DarkTheme : DefaultTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: '#1E3A8A' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        {!user ? (
          // Interfaz de sesión no autenticada
          <>
            <Stack.Screen name="LoginScreen" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="RegisterScreen" component={RegisterScreen} options={{ title: 'Registro de Usuario' }} />
            <Stack.Screen name="ForgotPasswordScreen" component={ForgotPasswordScreen} options={{ title: 'Recuperar Contraseña' }} />
          </>
        ) : (
          // Interfaz de sesión autenticada (según rol)
          <>
            <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Mi Perfil' }} />
            <Stack.Screen name="PreferencesScreen" component={PreferencesScreen} options={{ title: 'Otras Preferencias' }} />
            <Stack.Screen name="AddReport" component={AddReportScreen} options={{ title: 'Alerta de Extravío' }} />
            <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Alertas' }} />
            {isAdmin && (
              <Stack.Screen name="UsersAdmin" component={UsersAdminScreen} options={{ title: 'Gestión de Usuarios' }} />
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
