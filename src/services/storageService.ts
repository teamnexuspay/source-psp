export interface Transaction {
  id: string;
  recipient: string;
  amount: number;
  currency: string;
  type: 'sent' | 'received' | 'converted';
  date: string;
  status: 'Completed' | 'Pending';
}

export interface UserSession {
  email: string;
  name: string;
  isLoggedIn: boolean;
  balances: Record<string, number>;
  transactions: Transaction[];
}

// Default initial data for demo user abc@gmail.com
const DEFAULT_USER_SESSION: UserSession = {
  email: 'abc@gmail.com',
  name: 'Nexus User',
  isLoggedIn: false,
  balances: {
    USD: 5450.0,
    EUR: 3200.0,
    GBP: 1850.0,
    INR: 125000.0,
  },
  transactions: [
    {
      id: 'tx-101',
      recipient: 'Sarah Jenkins (UK)',
      amount: 450.0,
      currency: 'GBP',
      type: 'sent',
      date: 'Today, 2:30 PM',
      status: 'Completed',
    },
    {
      id: 'tx-102',
      recipient: 'TechCorp LLC (US)',
      amount: 1200.0,
      currency: 'USD',
      type: 'received',
      date: 'Yesterday, 10:15 AM',
      status: 'Completed',
    },
    {
      id: 'tx-103',
      recipient: 'Currency Exchange (USD → EUR)',
      amount: 500.0,
      currency: 'EUR',
      type: 'converted',
      date: 'May 18, 2025',
      status: 'Completed',
    },
  ],
};

let currentSession: UserSession = { ...DEFAULT_USER_SESSION };

export const storageService = {
  // Get active session
  getSession: (): UserSession => {
    return { ...currentSession };
  },

  // Save/Update active session
  saveSession: (session: Partial<UserSession>): UserSession => {
    currentSession = {
      ...currentSession,
      ...session,
    };
    return { ...currentSession };
  },

  // Add a new cross-border transaction locally
  addTransaction: (tx: Omit<Transaction, 'id' | 'date' | 'status'>): Transaction => {
    const newTx: Transaction = {
      ...tx,
      id: `tx-${Date.now().toString().slice(-4)}`,
      date: 'Just now',
      status: 'Completed',
    };

    // Update balance
    const currentBalances = { ...currentSession.balances };
    const cur = tx.currency;
    if (tx.type === 'sent') {
      currentBalances[cur] = (currentBalances[cur] || 0) - tx.amount;
    } else if (tx.type === 'received') {
      currentBalances[cur] = (currentBalances[cur] || 0) + tx.amount;
    }

    currentSession = {
      ...currentSession,
      balances: currentBalances,
      transactions: [newTx, ...currentSession.transactions],
    };

    return newTx;
  },

  // Clear session on logout
  clearSession: () => {
    currentSession = {
      ...DEFAULT_USER_SESSION,
      isLoggedIn: false,
    };
  },
};
