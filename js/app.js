/**
 * App Bootstrapper & Main Controller
 * Initializes OOP instances, services, UI state machine, and binds application logic.
 */
document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Storage Service
  const storageService = new StorageService();
  const rawState = storageService.loadState();

  // 2. Instantiate Base OOP Domain Models
  const bank = new Bank(rawState.bank);
  const atm = new ATM(rawState.atm);

  // 3. Initialize Business Services & Activity Logger
  const notificationManager = new NotificationManager();
  const activityLogService = new ActivityLogService(storageService);
  activityLogService.setLogs(rawState.activityLogs || []);

  const adminAuthService = new AdminAuthService(storageService, activityLogService);
  adminAuthService.setAdminConfig(rawState.adminConfig || null);

  const authService = new AuthService(bank, storageService, activityLogService);
  const transactionService = new TransactionService(bank, atm, authService, storageService, activityLogService);

  // 4. Initialize UI Controllers
  let dashboardManager = null;

  const atmScreenManager = new ATMScreenManager(
    authService,
    notificationManager,
    () => {
      // On successful authentication & authorization
      if (dashboardManager) {
        dashboardManager.switchTab('dashboard');
        dashboardManager.render();
      }
    }
  );

  dashboardManager = new DashboardManager(
    authService,
    transactionService,
    notificationManager,
    () => {
      // On Logout
      atmScreenManager.showScreen('cardInsert');
    }
  );

  const adminDashboardManager = new AdminDashboardManager(
    bank,
    atm,
    adminAuthService,
    activityLogService,
    storageService,
    notificationManager
  );

  // Global namespace reference for inline event bindings & console debugging
  window.atmApp = {
    bank,
    atm,
    auth: authService,
    adminAuth: adminAuthService,
    activityLog: activityLogService,
    txService: transactionService,
    notifier: notificationManager,
    screens: atmScreenManager,
    dashboard: dashboardManager,
    adminDashboard: adminDashboardManager
  };

  // Start initial ATM Flow on Card Insert Screen
  atmScreenManager.showScreen('cardInsert');

  console.log('⚡ Nova Bank — Pakistani Banking, ATM & VIP Admin System Initialized.');
});
