import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HomeScreen } from './src/screens/HomeScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { SendMoneyScreen } from './src/screens/SendMoneyScreen';
import { SignInScreen } from './src/screens/SignInScreen';
import { TransferDetails, TransferVerificationScreen } from './src/screens/TransferVerificationScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { authService } from './src/services/authService';
import { storageService, UserSession } from './src/services/storageService';

type ScreenName = 'welcome' | 'signin' | 'register' | 'home' | 'sendMoney' | 'verification';

function App(): React.JSX.Element {
  const [currentScreen, setCurrentScreen] = useState<ScreenName>('welcome');
  const [activeSession, setActiveSession] = useState<UserSession | null>(null);
  const [pendingTransfer, setPendingTransfer] = useState<TransferDetails | null>(null);

  const handleSignInSuccess = (session: UserSession) => {
    setActiveSession(session);
    setCurrentScreen('home');
  };

  const handleSignOut = () => {
    authService.signOutLocally();
    setActiveSession(null);
    setPendingTransfer(null);
    setCurrentScreen('welcome');
  };

  const handleRefreshHome = () => {
    const updated = storageService.getSession();
    setActiveSession(updated);
  };

  return (
    <SafeAreaProvider style={styles.container}>
      <View style={styles.container}>
        {currentScreen === 'welcome' && (
          <WelcomeScreen
            onNavigateToSignIn={() => setCurrentScreen('signin')}
            onNavigateToRegister={() => setCurrentScreen('register')}
          />
        )}
        {currentScreen === 'signin' && (
          <SignInScreen
            onBackToWelcome={() => setCurrentScreen('welcome')}
            onNavigateToRegister={() => setCurrentScreen('register')}
            onSignInSuccess={handleSignInSuccess}
          />
        )}
        {currentScreen === 'register' && (
          <RegisterScreen
            onBackToWelcome={() => setCurrentScreen('welcome')}
            onNavigateToSignIn={() => setCurrentScreen('signin')}
            onRegisterSuccess={handleSignInSuccess}
          />
        )}
        {currentScreen === 'home' && activeSession && (
          <HomeScreen
            session={activeSession}
            onNavigateToSendMoney={() => {
              setPendingTransfer(null);
              setCurrentScreen('sendMoney');
            }}
            onSignOut={handleSignOut}
          />
        )}
        {currentScreen === 'sendMoney' && (
          <SendMoneyScreen
            initialValues={pendingTransfer}
            onBack={() => {
              handleRefreshHome();
              setPendingTransfer(null);
              setCurrentScreen('home');
            }}
            onProceedToVerification={(details) => {
              setPendingTransfer(details);
              setCurrentScreen('verification');
            }}
          />
        )}
        {currentScreen === 'verification' && pendingTransfer && (
          <TransferVerificationScreen
            transferDetails={pendingTransfer}
            onBack={() => setCurrentScreen('sendMoney')}
            onTransferComplete={() => {
              handleRefreshHome();
              setPendingTransfer(null);
              setCurrentScreen('home');
            }}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
});

export default App;
