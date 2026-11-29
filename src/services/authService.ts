import { storageService, UserSession } from './storageService';

// Default local user credentials required by system
const LOCAL_USERS: Record<string, { name: string; pass: string }> = {
  'abc@gmail.com': { name: 'Nexus User', pass: '1234' },
};

export const authService = {
  /**
   * Validate user credentials against local data
   */
  signInLocally: (
    email: string,
    pass: string
  ): { success: boolean; message: string; session?: UserSession } => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = pass.trim();

    const user = LOCAL_USERS[cleanEmail];

    if (!user) {
      return {
        success: false,
        message: 'Invalid credentials. User does not exist.',
      };
    }

    if (user.pass !== cleanPass) {
      return {
        success: false,
        message: 'Incorrect password. Please try again.',
      };
    }

    // Success - update local storage session
    const session = storageService.saveSession({
      email: cleanEmail,
      name: user.name,
      isLoggedIn: true,
    });

    return {
      success: true,
      message: 'Signed in successfully!',
      session,
    };
  },

  /**
   * Register a new user into local storage
   */
  registerLocally: (
    name: string,
    email: string,
    pass: string
  ): { success: boolean; message: string; session?: UserSession } => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = pass.trim();

    if (LOCAL_USERS[cleanEmail]) {
      return {
        success: false,
        message: 'User already exists with this email.',
      };
    }

    // Register into local map
    LOCAL_USERS[cleanEmail] = {
      name: name.trim() || 'New User',
      pass: cleanPass,
    };

    // Save session
    const session = storageService.saveSession({
      email: cleanEmail,
      name: name.trim() || 'New User',
      isLoggedIn: true,
    });

    return {
      success: true,
      message: 'Account created successfully!',
      session,
    };
  },

  /**
   * Sign out user from local storage
   */
  signOutLocally: () => {
    storageService.clearSession();
  },
};
