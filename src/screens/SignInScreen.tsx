import React from 'react';
import {
  Alert,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NexusPayLogo } from '../components/NexusPayLogo';
import { useHardwareBack } from '../hooks/useHardwareBack';
import { authService } from '../services/authService';
import { UserSession } from '../services/storageService';

interface SignInScreenProps {
  onBackToWelcome: () => void;
  onNavigateToRegister: () => void;
  onSignInSuccess: (session: UserSession) => void;
}

export const SignInScreen: React.FC<SignInScreenProps> = ({
  onBackToWelcome,
  onNavigateToRegister,
  onSignInSuccess,
}) => {
  // Handle Android physical/system back button
  useHardwareBack(onBackToWelcome);

  const [email, setEmail] = React.useState('abc@gmail.com');
  const [password, setPassword] = React.useState('1234');

  const handleSignIn = () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required Fields', 'Please enter both email and password.');
      return;
    }

    const result = authService.signInLocally(email, password);

    if (result.success && result.session) {
      onSignInSuccess(result.session);
    } else {
      Alert.alert('Sign In Failed', result.message);
    }
  };

  const fillDemoCredentials = () => {
    setEmail('abc@gmail.com');
    setPassword('1234');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

      {/* Top Header Bar with Touch-Optimized Back Arrow */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backIconButton}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          onPress={onBackToWelcome}
        >
          <Text style={styles.backArrowIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sign In</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.content}>
        {/* Top Logo & Title */}
        <View style={styles.brandingHeader}>
          <NexusPayLogo size={60} />
          <Text style={styles.title}>Sign In to NexusPay</Text>
          <Text style={styles.subtitle}>Cross-border transactions made simple</Text>
        </View>

        {/* Demo Credentials Info Box */}
        <TouchableOpacity style={styles.demoBox} onPress={fillDemoCredentials}>
          <Text style={styles.demoBoxTitle}>🔑 Demo Local Credentials</Text>
          <Text style={styles.demoBoxText}>Email: <Text style={styles.demoHighlight}>abc@gmail.com</Text></Text>
          <Text style={styles.demoBoxText}>Password: <Text style={styles.demoHighlight}>1234</Text></Text>
          <Text style={styles.demoTapHint}>Tap to auto-fill</Text>
        </TouchableOpacity>

        {/* Input Form */}
        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="abc@gmail.com"
              placeholderTextColor="#64748B"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="1234"
              placeholderTextColor="#64748B"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {/* Action Button */}
          <TouchableOpacity
            style={styles.signInBtn}
            activeOpacity={0.85}
            onPress={handleSignIn}
          >
            <Text style={styles.signInBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Switch Link */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <TouchableOpacity onPress={onNavigateToRegister}>
            <Text style={styles.linkText}>Register</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    zIndex: 100,
  },
  backIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#06B6D4',
    zIndex: 101,
  },
  backArrowIcon: {
    color: '#06B6D4',
    fontSize: 24,
    fontWeight: '800',
    marginTop: -2,
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'center',
  },
  brandingHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 14,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  demoBox: {
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.3)',
  },
  demoBoxTitle: {
    color: '#06B6D4',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  demoBoxText: {
    color: '#CBD5E1',
    fontSize: 13,
  },
  demoHighlight: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  demoTapHint: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 4,
    fontStyle: 'italic',
  },
  form: {
    gap: 14,
  },
  inputContainer: {
    gap: 6,
  },
  label: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 16,
    color: '#FFFFFF',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#334155',
  },
  signInBtn: {
    backgroundColor: '#06B6D4',
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  signInBtnText: {
    color: '#0B0F19',
    fontSize: 16,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {
    color: '#94A3B8',
    fontSize: 14,
  },
  linkText: {
    color: '#06B6D4',
    fontSize: 14,
    fontWeight: '700',
  },
});
