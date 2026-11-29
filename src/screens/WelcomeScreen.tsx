import React from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NexusPayLogo } from '../components/NexusPayLogo';

interface WelcomeScreenProps {
  onNavigateToSignIn: () => void;
  onNavigateToRegister: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onNavigateToSignIn,
  onNavigateToRegister,
}) => {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

      {/* Decorative Background Glows */}
      <View style={styles.topBackgroundGlow} />
      <View style={styles.bottomBackgroundGlow} />

      {/* Main Content Area */}
      <View style={styles.content}>
        {/* CENTER CONTENT: Logo & NexusPay Branding */}
        <View style={styles.centerSection}>
          {/* Logo Badge */}
          <View style={styles.logoWrapper}>
            <NexusPayLogo size={100} />
          </View>

          {/* App Title */}
          <Text style={styles.title}>
            Nexus<Text style={styles.titleAccent}>Pay</Text>
          </Text>

          {/* App Tagline */}
          <Text style={styles.tagline}>Seamless Cross-Border Payments</Text>

          {/* Feature Badges */}
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>⚡ Fast</Text>
            </View>
            <View style={styles.badgeDotSeparator} />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>🌐 Global</Text>
            </View>
            <View style={styles.badgeDotSeparator} />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>🔒 Secure</Text>
            </View>
          </View>

          {/* Brief Description */}
          <Text style={styles.description}>
            Send money to 140 countries in 60 seconds with real-time exchange rates and zero hidden fees.
          </Text>
        </View>

        {/* BOTTOM CONTENT: Action Buttons */}
        <View style={styles.bottomSection}>
          {/* Register Button */}
          <TouchableOpacity
            style={styles.registerButton}
            activeOpacity={0.85}
            onPress={onNavigateToRegister}
          >
            <Text style={styles.registerButtonText}>Create Account</Text>
          </TouchableOpacity>

          {/* Sign In Button */}
          <TouchableOpacity
            style={styles.signInButton}
            activeOpacity={0.85}
            onPress={onNavigateToSignIn}
          >
            <Text style={styles.signInButtonText}>Sign In</Text>
          </TouchableOpacity>

          {/* Footer Note */}
          <Text style={styles.footerTermsText}>
            By continuing, you agree to NexusPay’s{' '}
            <Text style={styles.footerLink}>Terms</Text> &{' '}
            <Text style={styles.footerLink}>Privacy Policy</Text>
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19', // Modern dark fintech navy background
  },
  topBackgroundGlow: {
    position: 'absolute',
    top: -60,
    alignSelf: 'center',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(6, 182, 212, 0.12)', // Light cyan ambient glow
  },
  bottomBackgroundGlow: {
    position: 'absolute',
    bottom: -100,
    alignSelf: 'center',
    width: 350,
    height: 350,
    borderRadius: 175,
    backgroundColor: 'rgba(99, 102, 241, 0.1)', // Light indigo glow
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 40,
    paddingBottom: 24,
  },

  /* Center Section Styling */
  centerSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoWrapper: {
    marginBottom: 24,
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  title: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  titleAccent: {
    color: '#06B6D4', // Vibrant Cyan accent
  },
  tagline: {
    fontSize: 16,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 6,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.8)',
  },
  badge: {
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  badgeDotSeparator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#64748B',
    marginHorizontal: 8,
  },
  description: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 20,
    maxWidth: 280,
  },

  /* Bottom Section Styling */
  bottomSection: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  registerButton: {
    width: '100%',
    height: 56,
    backgroundColor: '#06B6D4',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  registerButtonText: {
    color: '#0B0F19',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  signInButton: {
    width: '100%',
    height: 56,
    backgroundColor: 'transparent',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#334155',
  },
  signInButtonText: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  footerTermsText: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },
  footerLink: {
    color: '#94A3B8',
    textDecorationLine: 'underline',
  },
});
