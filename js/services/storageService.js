/**
 * Storage Service - LocalStorage Persistence Manager
 * Manages clean persistence of customers, accounts, cards, transactions, and ATM state.
 */
class StorageService {
  constructor() {
    this.STORAGE_KEY = 'nova_bank_atm_state_v1';
  }

  loadState() {
    try {
      const serialized = localStorage.getItem(this.STORAGE_KEY);
      if (!serialized) {
        return this.getEmptyStateData();
      }
      return JSON.parse(serialized);
    } catch (e) {
      console.error('Failed to load storage state:', e);
      return this.getEmptyStateData();
    }
  }

  saveState(bankInstance, atmInstance, activityLogService, adminAuthService) {
    try {
      const state = {
        bank: bankInstance ? bankInstance.toJSON() : {},
        atm: atmInstance ? atmInstance.toJSON() : {},
        activityLogs: activityLogService ? activityLogService.getAllLogs() : [],
        adminConfig: adminAuthService ? adminAuthService.adminConfig : null,
        savedAt: new Date().toISOString()
      };
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Failed to save state to localStorage:', e);
    }
  }

  resetDemoData() {
    localStorage.removeItem(this.STORAGE_KEY);
    return this.getEmptyStateData();
  }

  getEmptyStateData() {
    return {
      bank: {
        name: 'Nova Bank',
        customers: [],
        accounts: [],
        cards: [],
        transactions: []
      },
      atm: {
        id: 'ATM-NOVA-001',
        location: 'Main Branch - Lahore',
        cashInventory: {
          5000: 50,
          1000: 100,
          500: 200
        }
      },
      activityLogs: [],
      adminConfig: null
    };
  }
}
