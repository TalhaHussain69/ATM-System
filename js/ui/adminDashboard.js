/**
 * Admin Dashboard Manager & UI Controller
 * Manages VIP Admin Control Center, real-time analytics, customer activity timelines,
 * transaction filters, card monitoring, ATM cash tracking, and single-owner settings.
 */
class AdminDashboardManager {
  constructor(bankInstance, atmInstance, adminAuthService, activityLogService, storageService, notificationManager) {
    this.bank = bankInstance;
    this.atm = atmInstance;
    this.adminAuth = adminAuthService;
    this.activityLog = activityLogService;
    this.storage = storageService;
    this.notifier = notificationManager;

    this.activeTab = 'dashboard';
    this.txFilters = {
      customerId: '',
      type: 'all',
      status: 'all',
      dateRange: 'all',
      sortAmount: 'none',
      searchQuery: ''
    };

    this.initEventListeners();
  }

  initEventListeners() {
    // Admin entry button on welcome screen
    const btnAdminEntry = document.getElementById('btn-admin-entry');
    if (btnAdminEntry) {
      btnAdminEntry.addEventListener('click', () => this.handleAdminEntryClick());
    }

    // Admin login modal form
    const formAdminLogin = document.getElementById('admin-login-form');
    if (formAdminLogin) {
      formAdminLogin.addEventListener('submit', (e) => this.handleAdminLoginSubmit(e));
    }

    // Admin setup modal form
    const formAdminSetup = document.getElementById('admin-setup-form');
    if (formAdminSetup) {
      formAdminSetup.addEventListener('submit', (e) => this.handleAdminSetupSubmit(e));
    }

    // Admin logout buttons
    const btnAdminLogout = document.getElementById('btn-admin-logout');
    if (btnAdminLogout) {
      btnAdminLogout.addEventListener('click', () => this.requestAdminLogout());
    }

    // Sidebar navigation items
    const navButtons = document.querySelectorAll('.admin-nav-btn');
    navButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.getAttribute('data-admin-tab');
        if (tab === 'logout') {
          this.requestAdminLogout();
        } else if (tab) {
          this.switchTab(tab);
        }
      });
    });

    // Mobile sidebar toggle
    const btnMobileSidebar = document.getElementById('btn-admin-mobile-menu');
    const sidebar = document.getElementById('admin-sidebar');
    if (btnMobileSidebar && sidebar) {
      btnMobileSidebar.addEventListener('click', () => {
        sidebar.classList.toggle('open');
      });
    }

    // Global Admin Search Input
    const searchInput = document.getElementById('admin-global-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim().toLowerCase();
        this.handleGlobalSearch(query);
      });
    }

    // Customer Table Live Search
    const custSearch = document.getElementById('cust-table-search');
    if (custSearch) {
      custSearch.addEventListener('input', () => this.renderCustomersView());
    }

    // Password Change Form in Admin Settings
    const formChangePassword = document.getElementById('admin-change-password-form');
    if (formChangePassword) {
      formChangePassword.addEventListener('submit', (e) => this.handleAdminPasswordChange(e));
    }
  }

  handleAdminEntryClick() {
    if (this.adminAuth.isAdminAuthenticated) {
      this.openAdminControlCenter();
      return;
    }

    if (!this.adminAuth.hasAdminAccount()) {
      // First-Time Launch: Show Admin Setup Screen
      this.showModal('modal-admin-setup');
    } else {
      // Subsequent launch: Show Admin Login Screen
      this.showModal('modal-admin-login');
    }
  }

  async handleAdminSetupSubmit(e) {
    e.preventDefault();
    const pwdInput = document.getElementById('admin-setup-password');
    const confirmInput = document.getElementById('admin-setup-confirm-password');

    const pwd = pwdInput ? pwdInput.value : '';
    const confirmPwd = confirmInput ? confirmInput.value : '';

    try {
      await this.adminAuth.setupAdminPassword(pwd, confirmPwd);
      this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);
      
      if (this.notifier) {
        this.notifier.show('Admin account successfully created. Return to Admin Login.', 'success');
      }

      pwdInput.value = '';
      confirmInput.value = '';
      this.hideModal('modal-admin-setup');
      
      setTimeout(() => {
        this.showModal('modal-admin-login');
      }, 300);

    } catch (err) {
      if (this.notifier) this.notifier.show(err.message, 'error');
      else alert(err.message);
    }
  }

  async handleAdminLoginSubmit(e) {
    e.preventDefault();
    const pwdInput = document.getElementById('admin-login-password');
    const pwd = pwdInput ? pwdInput.value : '';

    try {
      const result = await this.adminAuth.authenticateAdmin(pwd);
      if (result.success) {
        this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);
        
        if (pwdInput) pwdInput.value = '';
        this.hideModal('modal-admin-login');

        if (this.notifier) {
          this.notifier.show('Admin Security Access Verified ✓', 'success');
        }

        this.openAdminControlCenter();
      } else {
        if (this.notifier) this.notifier.show(result.reason, 'error');
        else alert(result.reason);
      }
    } catch (err) {
      if (this.notifier) this.notifier.show(err.message, 'error');
      else alert(err.message);
    }
  }

  openAdminControlCenter() {
    // Scroll window immediately to top (0, 0)
    window.scrollTo(0, 0);
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;

    // Hide all ATM screens & customer dashboard
    const atmScreens = document.querySelectorAll('.atm-screen');
    atmScreens.forEach(s => s.classList.add('hidden'));

    const custDash = document.getElementById('dashboard-app');
    if (custDash) custDash.classList.add('hidden');

    // Show Admin Control Center screen
    const adminApp = document.getElementById('screen-admin-dashboard');
    if (adminApp) {
      adminApp.classList.remove('hidden');
    }

    this.switchTab('dashboard');

    // Start activity listener for auto reset inactivity timer
    window.addEventListener('mousemove', () => this.adminAuth.resetInactivityTimer(() => this.handleSessionTimeout()), { passive: true });
    window.addEventListener('keydown', () => this.adminAuth.resetInactivityTimer(() => this.handleSessionTimeout()), { passive: true });
  }

  handleSessionTimeout() {
    if (this.notifier) {
      this.notifier.show('Admin session expired due to inactivity', 'warning');
    }
    this.confirmAdminLogout();
  }

  requestAdminLogout() {
    this.showModal('modal-admin-logout-confirm');
  }

  confirmAdminLogout() {
    this.hideModal('modal-admin-logout-confirm');
    this.adminAuth.logoutAdmin();
    this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);

    const adminApp = document.getElementById('screen-admin-dashboard');
    if (adminApp) adminApp.classList.add('hidden');

    // Show initial ATM card insert screen
    if (window.atmApp && window.atmApp.screens) {
      window.atmApp.screens.showScreen('cardInsert');
    } else {
      const cardScreen = document.getElementById('screen-card-insert');
      if (cardScreen) cardScreen.classList.remove('hidden');
    }

    if (this.notifier) {
      this.notifier.show('Admin Session Terminated', 'info');
    }
  }

  switchTab(tabName) {
    this.activeTab = tabName;

    // Update Breadcrumb Text
    const bcText = document.getElementById('admin-breadcrumb-text');
    if (bcText) {
      const labels = {
        'dashboard': 'Dashboard',
        'customers': 'Customers Management',
        'accounts': 'Accounts Management',
        'transactions': 'System Transactions',
        'activity-logs': 'Audit Logs',
        'atm-cash': 'ATM Cash Vault',
        'overview': 'System Overview',
        'settings': 'Admin Settings'
      };
      bcText.textContent = labels[tabName] || 'Dashboard';
    }

    // Update Nav Buttons active state
    const navButtons = document.querySelectorAll('.admin-nav-btn');
    navButtons.forEach(btn => {
      if (btn.getAttribute('data-admin-tab') === tabName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Close Mobile Sidebar
    const sidebar = document.getElementById('admin-sidebar');
    if (sidebar) sidebar.classList.remove('open');

    // Hide all view panels
    const views = document.querySelectorAll('.admin-view-panel');
    views.forEach(v => v.classList.add('hidden'));

    // Show target view panel
    const targetView = document.getElementById(`admin-view-${tabName}`);
    if (targetView) {
      targetView.classList.remove('hidden');
      targetView.classList.add('fade-slide-up');
    }

    // Render active tab content
    this.render();
  }

  render() {
    if (!this.adminAuth.isAdminAuthenticated) return;

    this.renderAdminHeaderInfo();

    switch (this.activeTab) {
      case 'dashboard':
        this.renderDashboardView();
        break;
      case 'customers':
        this.renderCustomersView();
        break;
      case 'accounts':
        this.renderAccountsView();
        break;
      case 'transactions':
        this.renderTransactionsView();
        break;
      case 'activity-logs':
        this.renderActivityLogsView();
        break;
      case 'atm-cash':
        this.renderATMCashView();
        break;
      case 'overview':
        this.renderSystemOverviewView();
        break;
      case 'settings':
        this.renderSettingsView();
        break;
    }
  }

  // Smooth Count-Up Animation
  animateCounter(element, targetValue, isCurrency = false) {
    if (!element) return;
    const duration = 650; // ms
    const startTime = performance.now();
    const startVal = 0;

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3); // Ease out cubic
      const currentVal = Math.floor(startVal + (targetValue - startVal) * easeProgress);

      if (isCurrency) {
        element.textContent = `Rs. ${currentVal.toLocaleString()}`;
      } else {
        element.textContent = currentVal.toLocaleString();
      }

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        if (isCurrency) {
          element.textContent = `Rs. ${targetValue.toLocaleString()}`;
        } else {
          element.textContent = targetValue.toLocaleString();
        }
      }
    };

    requestAnimationFrame(step);
  }

  renderAdminHeaderInfo() {
    const info = this.adminAuth.getAdminInfo();
    const elLastLogin = document.getElementById('admin-header-last-login');
    if (elLastLogin && info && info.lastLogin) {
      const d = new Date(info.lastLogin);
      elLastLogin.textContent = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
  }

  // Calculate Real Dynamic Stats
  getCalculatedStats() {
    const customers = Array.from(this.bank.customers.values());
    const accounts = Array.from(this.bank.accounts.values());
    const cards = Array.from(this.bank.cards.values());
    const transactions = this.bank.transactions;

    let totalDeposits = 0;
    let totalWithdrawals = 0;
    let totalTransfers = 0;

    transactions.forEach(tx => {
      if (tx.type === 'Deposit') totalDeposits += tx.amount;
      else if (tx.type === 'Withdrawal') totalWithdrawals += tx.amount;
      else if (tx.type === 'Transfer') totalTransfers += tx.amount;
    });

    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const txToday = transactions.filter(t => {
      const d = new Date(t.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      return d === todayStr;
    });

    const blockedCardsCount = cards.filter(c => c.isBlocked()).length;
    const savingsCount = accounts.filter(a => a.accountType === 'Savings').length;
    const currentCount = accounts.filter(a => a.accountType === 'Current').length;

    return {
      totalCustomers: customers.length,
      totalAccounts: accounts.length,
      totalTransactions: transactions.length,
      totalDeposits,
      totalWithdrawals,
      totalTransfers,
      atmCash: this.atm.getTotalCash(),
      txTodayCount: txToday.length,
      blockedCardsCount,
      activeCardsCount: cards.length - blockedCardsCount,
      savingsCount,
      currentCount
    };
  }

  renderDashboardView() {
    const stats = this.getCalculatedStats();

    // Animated Statistics Counters
    const elCust = document.getElementById('admin-stat-customers');
    const elAcc = document.getElementById('admin-stat-accounts');
    const elTx = document.getElementById('admin-stat-tx');
    const elAtmCash = document.getElementById('admin-stat-atm-cash');

    this.animateCounter(elCust, stats.totalCustomers, false);
    this.animateCounter(elAcc, stats.totalAccounts, false);
    this.animateCounter(elTx, stats.totalTransactions, false);
    this.animateCounter(elAtmCash, stats.atmCash, true);

    // ATM Status Widget
    const elAtmCashWidget = document.getElementById('admin-widget-atm-cash');
    const elActiveCards = document.getElementById('admin-widget-active-cards');
    const elBlockedCards = document.getElementById('admin-widget-blocked-cards');
    const elTxToday = document.getElementById('admin-widget-tx-today');

    if (elAtmCashWidget) elAtmCashWidget.textContent = `Rs. ${stats.atmCash.toLocaleString()}`;
    if (elActiveCards) elActiveCards.textContent = stats.activeCardsCount;
    if (elBlockedCards) elBlockedCards.textContent = stats.blockedCardsCount;
    if (elTxToday) elTxToday.textContent = stats.txTodayCount;

    // Today's Activity Feed
    const todayLogs = this.activityLog.getTodayLogs();
    const containerToday = document.getElementById('admin-today-activity-list');
    if (containerToday) {
      if (todayLogs.length === 0) {
        containerToday.innerHTML = `<div class="admin-empty-state"><p>No activity logged today yet.</p></div>`;
      } else {
        containerToday.innerHTML = todayLogs.slice(0, 8).map(log => `
          <div class="activity-feed-item">
            <div class="feed-icon">
              <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
            </div>
            <div class="feed-content">
              <div class="flex justify-between items-center">
                <span class="feed-title">${this.escapeHtml(log.customerName)}</span>
                <span class="feed-time">${log.time}</span>
              </div>
              <div class="feed-desc">${this.escapeHtml(log.description)} ${log.amount ? `(Rs. ${log.amount.toLocaleString()})` : ''}</div>
            </div>
          </div>
        `).join('');
      }
    }

    // Recent Transactions Table (Latest 10)
    const recentTx = this.bank.transactions.slice(0, 10);
    const containerRecentTx = document.getElementById('admin-recent-tx-table');
    if (containerRecentTx) {
      if (recentTx.length === 0) {
        containerRecentTx.innerHTML = `
          <div class="admin-empty-state">
            <div class="empty-icon">📊</div>
            <h3>No Transactions Yet</h3>
            <p>Transactions will appear here when customers use the ATM.</p>
          </div>`;
      } else {
        containerRecentTx.innerHTML = `
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Account</th>
                  <th>Amount</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${recentTx.map(tx => {
                  const acc = this.bank.getAccount(tx.accountNumber);
                  const cust = acc ? this.getCustomerForAccount(acc.accountNumber) : null;
                  const custName = cust ? cust.name : 'Customer';
                  return `
                    <tr class="clickable-row" onclick="window.atmApp.adminDashboard.viewTransactionDetails('${tx.id}')">
                      <td class="font-semibold">${this.escapeHtml(custName)}</td>
                      <td><span class="tx-badge tx-${tx.type.toLowerCase()}">${tx.type}</span></td>
                      <td class="font-mono">${tx.accountNumber ? '•••• ' + tx.accountNumber.slice(-4) : 'N/A'}</td>
                      <td class="font-bold text-accent">Rs. ${tx.amount.toLocaleString()}</td>
                      <td class="text-muted">${tx.getFormattedDate()}</td>
                      <td><span class="badge badge-active">${tx.status}</span></td>
                      <td><button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); window.atmApp.adminDashboard.viewTransactionDetails('${tx.id}')">Details</button></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>`;
      }
    }
  }

  getCustomerForAccount(accNum) {
    for (const cust of this.bank.customers.values()) {
      if (cust.accountNumbers && cust.accountNumbers.includes(accNum)) {
        return cust;
      }
    }
    return null;
  }

  renderCustomersView() {
    let customers = Array.from(this.bank.customers.values());
    const container = document.getElementById('admin-customers-table-container');
    const custSearch = document.getElementById('cust-table-search');

    if (!container) return;

    if (custSearch && custSearch.value.trim()) {
      const q = custSearch.value.trim().toLowerCase();
      customers = customers.filter(c => c.id.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.email.toLowerCase().includes(q));
    }

    if (customers.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="empty-icon">👥</div>
          <h3>No Customers Found</h3>
          <p>No customer accounts match your search query.</p>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="table-responsive">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Name</th>
              <th>CNIC</th>
              <th>Mobile</th>
              <th>Email</th>
              <th>Accounts</th>
              <th>Cards</th>
              <th>Status</th>
              <th>Created Date</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${customers.map(cust => {
              const accountsCount = cust.accountNumbers ? cust.accountNumbers.length : 0;
              const cardsCount = cust.cardNumbers ? cust.cardNumbers.length : 0;
              const maskedCnic = cust.cnic ? cust.cnic.replace(/^(\d{5})-\d{7}-(\d{1})$/, '$1-*******-$2') : 'N/A';
              const createdDateStr = new Date(cust.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

              return `
                <tr class="clickable-row" onclick="window.atmApp.adminDashboard.openCustomerDrawer('${cust.id}')">
                  <td class="font-mono font-bold text-accent">${cust.id}</td>
                  <td class="font-semibold">${this.escapeHtml(cust.name)}</td>
                  <td class="font-mono text-muted">${maskedCnic}</td>
                  <td>${this.escapeHtml(cust.phone)}</td>
                  <td>${this.escapeHtml(cust.email)}</td>
                  <td><span class="badge badge-info">${accountsCount} Acc</span></td>
                  <td><span class="badge badge-info">${cardsCount} Card</span></td>
                  <td><span class="badge badge-active">Active</span></td>
                  <td class="text-muted">${createdDateStr}</td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); window.atmApp.adminDashboard.openCustomerDrawer('${cust.id}')">View Profile</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  openCustomerDrawer(customerId) {
    const cust = this.bank.getCustomer(customerId);
    if (!cust) return;

    this.activityLog.logActivity({
      customerId: 'ADMIN',
      customerName: 'System Owner',
      activityType: 'ADMIN_VIEW_CUSTOMER',
      description: `Viewed customer profile for ${cust.name} (${cust.id})`,
      status: 'SUCCESSFUL'
    });
    this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);

    const accounts = this.bank.getAccountsForCustomer(cust.id);
    const custCards = Array.from(this.bank.cards.values()).filter(c => c.customerId === cust.id);
    const logs = this.activityLog.getCustomerLogs(cust.id);
    const maskedCnic = cust.cnic ? cust.cnic.replace(/^(\d{5})-\d{7}-(\d{1})$/, '$1-*******-$2') : 'N/A';

    const drawerAvatar = document.getElementById('drawer-cust-avatar');
    const drawerName = document.getElementById('drawer-cust-name');
    const drawerId = document.getElementById('drawer-cust-id');
    const drawerBody = document.getElementById('drawer-cust-body');

    if (drawerAvatar) drawerAvatar.textContent = cust.getInitials();
    if (drawerName) drawerName.textContent = cust.name;
    if (drawerId) drawerId.textContent = cust.id;

    if (drawerBody) {
      drawerBody.innerHTML = `
        <div class="panel-card">
          <h4 class="panel-title" style="margin-bottom: 0.75rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem;">Personal Information</h4>
          <div class="info-row"><span>Father's Name:</span><strong>${this.escapeHtml(cust.fatherName)}</strong></div>
          <div class="info-row"><span>CNIC:</span><strong class="font-mono">${maskedCnic}</strong></div>
          <div class="info-row"><span>Mobile:</span><strong>${this.escapeHtml(cust.phone)}</strong></div>
          <div class="info-row"><span>Email:</span><strong>${this.escapeHtml(cust.email)}</strong></div>
          <div class="info-row"><span>City / Province:</span><strong>${this.escapeHtml(cust.city)}, ${this.escapeHtml(cust.province)}</strong></div>
          <div class="info-row"><span>Joined:</span><strong>${new Date(cust.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></div>
        </div>

        <div class="panel-card">
          <h4 class="panel-title" style="margin-bottom: 0.75rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem;">Accounts (${accounts.length})</h4>
          ${accounts.map(acc => `
            <div class="account-item-box flex justify-between items-center" style="padding: 0.65rem; background: var(--bg-primary); border-radius: 6px; margin-bottom: 0.5rem; border: 1px solid var(--border-color);">
              <div>
                <div style="font-weight: 600; font-size: 0.85rem;">${acc.accountType} Account</div>
                <div style="font-family: monospace; font-size: 0.8rem; color: var(--text-muted);">•••• ${acc.accountNumber.slice(-4)}</div>
              </div>
              <div style="text-align: right;">
                <div style="font-weight: 700; color: var(--success); font-size: 0.9rem;">Rs. ${acc.balance.toLocaleString()}</div>
                <span class="badge badge-active">${acc.status}</span>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="panel-card">
          <h4 class="panel-title" style="margin-bottom: 0.75rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem;">Debit Cards (${custCards.length})</h4>
          ${custCards.map(card => `
            <div class="account-item-box flex justify-between items-center" style="padding: 0.65rem; background: var(--bg-primary); border-radius: 6px; margin-bottom: 0.5rem; border: 1px solid var(--border-color);">
              <div>
                <div style="font-weight: 600; font-size: 0.85rem;">Debit Card</div>
                <div style="font-family: monospace; font-size: 0.8rem; color: var(--accent-orange);">${card.getMaskedNumber()}</div>
              </div>
              <div class="flex items-center gap-2">
                <span class="badge badge-${card.isBlocked() ? 'blocked' : 'active'}">${card.status}</span>
                <button class="btn btn-secondary btn-sm" onclick="window.atmApp.adminDashboard.confirmToggleCardBlock('${card.cardNumber}')">
                  ${card.isBlocked() ? 'Unblock' : 'Block'}
                </button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="panel-card">
          <h4 class="panel-title" style="margin-bottom: 0.75rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem;">Activity Timeline</h4>
          ${logs.length === 0 ? `<p class="text-muted">No activity logged for this customer yet.</p>` : `
            <div class="timeline-container">
              ${logs.map(log => `
                <div class="timeline-item">
                  <div class="timeline-dot"></div>
                  <div class="timeline-content">
                    <div class="flex justify-between items-center">
                      <span class="timeline-type">${log.activityType}</span>
                      <span class="timeline-date">${log.time}</span>
                    </div>
                    <div class="timeline-desc">${this.escapeHtml(log.description)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
    }

    const drawer = document.getElementById('admin-customer-drawer');
    const backdrop = document.getElementById('admin-drawer-backdrop');

    if (backdrop) backdrop.classList.remove('hidden');
    if (drawer) drawer.classList.remove('hidden');
  }

  closeCustomerDrawer() {
    const drawer = document.getElementById('admin-customer-drawer');
    const backdrop = document.getElementById('admin-drawer-backdrop');

    if (drawer) drawer.classList.add('hidden');
    if (backdrop) backdrop.classList.add('hidden');
  }

  confirmToggleCardBlock(cardNumber) {
    const card = this.bank.getCard(cardNumber);
    if (!card) return;

    const actionText = card.isBlocked() ? 'unblock' : 'block';
    const modalBody = `
      <div style="text-align: center; padding: 1rem;">
        <h3 style="font-size: 1.1rem; margin-bottom: 0.75rem;">Confirm Card Action</h3>
        <p style="font-size: 0.9rem; color: var(--text-muted); margin-bottom: 1.5rem;">
          Are you sure you want to <strong>${actionText}</strong> card <span class="font-mono text-accent">${card.getMaskedNumber()}</span>?
        </p>
        <div class="flex justify-center gap-3">
          <button class="btn btn-secondary" onclick="window.atmApp.adminDashboard.closeCustomModal()">Cancel</button>
          <button class="btn btn-primary" onclick="window.atmApp.adminDashboard.executeAdminToggleCardBlock('${cardNumber}')">
            Confirm ${actionText.toUpperCase()}
          </button>
        </div>
      </div>`;

    this.showCustomModal(`Card Security Action`, modalBody);
  }

  executeAdminToggleCardBlock(cardNumber) {
    const card = this.bank.getCard(cardNumber);
    if (!card) return;

    const wasBlocked = card.isBlocked();
    if (wasBlocked) {
      card.unblockCard();
    } else {
      card.blockCard();
    }

    const logType = wasBlocked ? 'ADMIN_UNBLOCK_CARD' : 'ADMIN_BLOCK_CARD';
    const logDesc = `Admin ${wasBlocked ? 'unblocked' : 'blocked'} card ending ${card.cardNumber.slice(-4)}`;

    this.activityLog.logActivity({
      customerId: 'ADMIN',
      customerName: 'System Owner',
      activityType: logType,
      description: logDesc,
      status: card.status
    });

    this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);
    this.closeCustomModal();
    this.closeCustomerDrawer();

    if (this.notifier) {
      this.notifier.show(`Card successfully ${wasBlocked ? 'unblocked' : 'blocked'}.`, 'success');
    }

    this.render();
  }

  renderAccountsView() {
    const accounts = Array.from(this.bank.accounts.values());
    const container = document.getElementById('admin-accounts-table-container');
    if (!container) return;

    if (accounts.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="empty-icon">💳</div>
          <h3>No Accounts Found</h3>
          <p>No customer accounts exist in the system yet.</p>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="table-responsive">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Account Number</th>
              <th>Customer</th>
              <th>Account Type</th>
              <th>Balance</th>
              <th>Daily Limit</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${accounts.map(acc => {
              const cust = this.getCustomerForAccount(acc.accountNumber);
              const custName = cust ? cust.name : 'Unlinked';
              return `
                <tr>
                  <td class="font-mono font-bold text-accent">${acc.accountNumber}</td>
                  <td class="font-semibold">${this.escapeHtml(custName)}</td>
                  <td><span class="badge badge-info">${acc.accountType}</span></td>
                  <td class="font-bold text-success">Rs. ${acc.balance.toLocaleString()}</td>
                  <td class="text-muted font-mono">Rs. ${acc.dailyLimit.toLocaleString()}</td>
                  <td><span class="badge badge-active">${acc.status}</span></td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="window.atmApp.adminDashboard.viewAccountDetails('${acc.accountNumber}')">Details</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  viewAccountDetails(accountNumber) {
    const acc = this.bank.getAccount(accountNumber);
    if (!acc) return;
    const cust = this.getCustomerForAccount(accountNumber);

    this.activityLog.logActivity({
      customerId: 'ADMIN',
      customerName: 'System Owner',
      activityType: 'ADMIN_VIEW_ACCOUNT',
      description: `Viewed account details for ${accountNumber}`,
      accountNumber: accountNumber,
      status: 'SUCCESSFUL'
    });
    this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);

    const txs = this.bank.getTransactionsForAccount(accountNumber);

    const modalBody = `
      <div>
        <div class="panel-card" style="margin-bottom: 1rem;">
          <div class="info-row"><span>Account Number:</span><strong class="font-mono text-accent">${acc.accountNumber}</strong></div>
          <div class="info-row"><span>Account Owner:</span><strong>${cust ? this.escapeHtml(cust.name) : 'N/A'}</strong></div>
          <div class="info-row"><span>Account Type:</span><strong>${acc.accountType} Account</strong></div>
          <div class="info-row"><span>Current Balance:</span><strong style="color: var(--success); font-size: 1.1rem;">Rs. ${acc.balance.toLocaleString()}</strong></div>
          <div class="info-row"><span>Daily ATM Limit:</span><strong>Rs. ${acc.dailyLimit.toLocaleString()}</strong></div>
          <div class="info-row"><span>Status:</span><span class="badge badge-active">${acc.status}</span></div>
        </div>

        <h4 style="font-size: 0.95rem; margin-bottom: 0.5rem; font-weight: 600;">Account Transactions (${txs.length})</h4>
        ${txs.length === 0 ? `<p class="text-muted">No transactions on this account yet.</p>` : `
          <div class="table-responsive" style="max-height: 250px; overflow-y: auto;">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Txn ID</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Date & Time</th>
                </tr>
              </thead>
              <tbody>
                ${txs.map(tx => `
                  <tr>
                    <td class="font-mono">${tx.id}</td>
                    <td><span class="tx-badge tx-${tx.type.toLowerCase()}">${tx.type}</span></td>
                    <td class="font-bold">Rs. ${tx.amount.toLocaleString()}</td>
                    <td class="text-muted">${tx.getFormattedDate()}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>`;

    this.showCustomModal(`Account Details — ${accountNumber}`, modalBody);
  }

  renderTransactionsView() {
    const container = document.getElementById('admin-transactions-table-container');
    if (!container) return;

    let filtered = [...this.bank.transactions];

    // Filter by Customer
    if (this.txFilters.customerId) {
      const cust = this.bank.getCustomer(this.txFilters.customerId);
      if (cust) {
        filtered = filtered.filter(tx => cust.accountNumbers.includes(tx.accountNumber) || cust.accountNumbers.includes(tx.targetAccount));
      }
    }

    // Filter by Type
    if (this.txFilters.type !== 'all') {
      filtered = filtered.filter(tx => tx.type.toLowerCase() === this.txFilters.type.toLowerCase());
    }

    // Filter by Status
    if (this.txFilters.status !== 'all') {
      filtered = filtered.filter(tx => tx.status.toLowerCase() === this.txFilters.status.toLowerCase());
    }

    // Filter by Date Range
    if (this.txFilters.dateRange !== 'all') {
      const now = new Date();
      filtered = filtered.filter(tx => {
        const txDate = new Date(tx.date);
        const diffDays = (now - txDate) / (1000 * 60 * 60 * 24);
        if (this.txFilters.dateRange === 'today') return diffDays < 1;
        if (this.txFilters.dateRange === 'yesterday') return diffDays >= 1 && diffDays < 2;
        if (this.txFilters.dateRange === '7days') return diffDays <= 7;
        if (this.txFilters.dateRange === '30days') return diffDays <= 30;
        return true;
      });
    }

    // Search Query
    if (this.txFilters.searchQuery) {
      const q = this.txFilters.searchQuery.toLowerCase();
      filtered = filtered.filter(tx => {
        const acc = this.bank.getAccount(tx.accountNumber);
        const cust = acc ? this.getCustomerForAccount(acc.accountNumber) : null;
        const custName = cust ? cust.name.toLowerCase() : '';

        return tx.id.toLowerCase().includes(q) ||
               (tx.accountNumber && tx.accountNumber.includes(q)) ||
               custName.includes(q);
      });
    }

    // Sorting by Amount
    if (this.txFilters.sortAmount === 'low-high') {
      filtered.sort((a, b) => a.amount - b.amount);
    } else if (this.txFilters.sortAmount === 'high-low') {
      filtered.sort((a, b) => b.amount - a.amount);
    }

    this.renderTransactionFilterControls();

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="empty-icon">📊</div>
          <h3>No Transactions Found</h3>
          <p>Transactions will appear here when customers use the ATM matching the selected filters.</p>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="table-responsive">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Transaction ID</th>
              <th>Customer</th>
              <th>Type</th>
              <th>Account</th>
              <th>Amount</th>
              <th>Date & Time</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(tx => {
              const acc = this.bank.getAccount(tx.accountNumber);
              const cust = acc ? this.getCustomerForAccount(acc.accountNumber) : null;
              const custName = cust ? cust.name : 'Unknown';

              return `
                <tr class="clickable-row" onclick="window.atmApp.adminDashboard.viewTransactionDetails('${tx.id}')">
                  <td class="font-mono font-bold text-accent">${tx.id}</td>
                  <td class="font-semibold">${this.escapeHtml(custName)}</td>
                  <td><span class="tx-badge tx-${tx.type.toLowerCase()}">${tx.type}</span></td>
                  <td class="font-mono">•••• ${tx.accountNumber ? tx.accountNumber.slice(-4) : 'N/A'}</td>
                  <td class="font-bold text-accent">Rs. ${tx.amount.toLocaleString()}</td>
                  <td class="text-muted">${tx.getFormattedDate()}</td>
                  <td><span class="badge badge-active">${tx.status}</span></td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); window.atmApp.adminDashboard.viewTransactionDetails('${tx.id}')">Details</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  renderTransactionFilterControls() {
    const custSelect = document.getElementById('tx-filter-customer');
    if (custSelect && custSelect.options.length <= 1) {
      const customers = Array.from(this.bank.customers.values());
      custSelect.innerHTML = `<option value="">All Customers</option>` +
        customers.map(c => `<option value="${c.id}">${this.escapeHtml(c.name)} (${c.id})</option>`).join('');
    }

    const filterIds = ['tx-filter-customer', 'tx-filter-type', 'tx-filter-status', 'tx-filter-date', 'tx-filter-sort', 'tx-filter-search'];
    filterIds.forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.dataset.bound) {
        el.dataset.bound = 'true';
        el.addEventListener('change', () => this.updateTxFilters());
        if (id === 'tx-filter-search') {
          el.addEventListener('input', () => this.updateTxFilters());
        }
      }
    });
  }

  updateTxFilters() {
    const custEl = document.getElementById('tx-filter-customer');
    const typeEl = document.getElementById('tx-filter-type');
    const statusEl = document.getElementById('tx-filter-status');
    const dateEl = document.getElementById('tx-filter-date');
    const sortEl = document.getElementById('tx-filter-sort');
    const searchEl = document.getElementById('tx-filter-search');

    this.txFilters = {
      customerId: custEl ? custEl.value : '',
      type: typeEl ? typeEl.value : 'all',
      status: statusEl ? statusEl.value : 'all',
      dateRange: dateEl ? dateEl.value : 'all',
      sortAmount: sortEl ? sortEl.value : 'none',
      searchQuery: searchEl ? searchEl.value.trim() : ''
    };

    this.renderTransactionsView();
  }

  viewTransactionDetails(txId) {
    const tx = this.bank.transactions.find(t => t.id === txId);
    if (!tx) return;

    const acc = this.bank.getAccount(tx.accountNumber);
    const cust = acc ? this.getCustomerForAccount(acc.accountNumber) : null;

    this.activityLog.logActivity({
      customerId: 'ADMIN',
      customerName: 'System Owner',
      activityType: 'ADMIN_VIEW_TRANSACTION',
      description: `Viewed transaction details for ${tx.id}`,
      transactionId: tx.id,
      status: 'SUCCESSFUL'
    });
    this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);

    const balanceBefore = tx.type === 'Withdrawal' ? (tx.balanceAfter + tx.amount) :
                          tx.type === 'Deposit' ? Math.max(0, tx.balanceAfter - tx.amount) :
                          tx.balanceAfter;

    const modalBody = `
      <div class="panel-card">
        <div class="info-row"><span>Transaction ID:</span><strong class="font-mono text-accent">${tx.id}</strong></div>
        <div class="info-row"><span>Customer:</span><strong>${cust ? this.escapeHtml(cust.name) : 'N/A'}</strong></div>
        <div class="info-row"><span>Transaction Type:</span><span class="tx-badge tx-${tx.type.toLowerCase()}">${tx.type.toUpperCase()}</span></div>
        <div class="info-row"><span>Account Number:</span><strong class="font-mono">•••• ${tx.accountNumber ? tx.accountNumber.slice(-4) : 'N/A'}</strong></div>
        <div class="info-row"><span>Amount:</span><strong style="color: var(--accent-orange); font-size: 1.1rem;">Rs. ${tx.amount.toLocaleString()}</strong></div>
        <div class="info-row"><span>Date & Time:</span><strong class="text-muted">${tx.getFormattedDate()}</strong></div>
        <div class="info-row"><span>Status:</span><span class="badge badge-active">${tx.status.toUpperCase()}</span></div>
        <div class="info-row"><span>Balance Before:</span><strong class="font-mono text-muted">Rs. ${balanceBefore.toLocaleString()}</strong></div>
        <div class="info-row"><span>Balance After:</span><strong class="font-mono text-success">Rs. ${tx.balanceAfter.toLocaleString()}</strong></div>
        ${tx.notes ? `<div class="info-row"><span>Notes:</span><span>${this.escapeHtml(tx.notes)}</span></div>` : ''}
      </div>`;

    this.showCustomModal(`Transaction Details — ${tx.id}`, modalBody);
  }

  renderActivityLogsView() {
    const container = document.getElementById('admin-activity-logs-container');
    if (!container) return;

    const logs = this.activityLog.getAllLogs();

    if (logs.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="empty-icon">📝</div>
          <h3>No Activity Logs</h3>
          <p>System activities will be logged here automatically.</p>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="table-responsive">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Activity ID</th>
              <th>Date & Time</th>
              <th>User</th>
              <th>Type</th>
              <th>Description</th>
              <th>Account</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${logs.map(log => `
              <tr>
                <td class="font-mono text-muted">${log.activityId}</td>
                <td class="text-muted">${log.date} ${log.time}</td>
                <td class="font-semibold">${this.escapeHtml(log.customerName)}</td>
                <td><span class="badge badge-info">${log.activityType}</span></td>
                <td>${this.escapeHtml(log.description)}</td>
                <td class="font-mono">${log.accountNumber ? '•••• ' + log.accountNumber.slice(-4) : 'N/A'}</td>
                <td><span class="badge badge-${log.status === 'SUCCESSFUL' ? 'active' : 'blocked'}">${log.status}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>`;
  }

  renderATMCashView() {
    const inv = this.atm.cashInventory;
    const totalCash = this.atm.getTotalCash();

    const count5000 = inv[5000] || 0;
    const count1000 = inv[1000] || 0;
    const count500 = inv[500] || 0;

    const max5000 = 50; // max capacity for Rs 5000 notes
    const max1000 = 100; // max capacity for Rs 1000 notes
    const max500 = 200; // max capacity for Rs 500 notes

    const pct5000 = Math.min(100, Math.round((count5000 / max5000) * 100));
    const pct1000 = Math.min(100, Math.round((count1000 / max1000) * 100));
    const pct500 = Math.min(100, Math.round((count500 / max500) * 100));

    const elTotal = document.getElementById('atm-cash-total');
    if (elTotal) elTotal.textContent = `Rs. ${totalCash.toLocaleString()}`;

    const containerCards = document.getElementById('atm-cash-inventory-cards');
    if (containerCards) {
      containerCards.innerHTML = `
        <div class="admin-stat-card">
          <div class="stat-label">Rs. 5,000 Notes</div>
          <div class="stat-value text-accent">${count5000.toLocaleString()} notes</div>
          <div class="note-progress-bar"><div class="note-progress-fill" style="width: ${pct5000}%;"></div></div>
          <div class="stat-subtext">Vault Value: Rs. ${(count5000 * 5000).toLocaleString()} (${pct5000}% Capacity)</div>
        </div>

        <div class="admin-stat-card">
          <div class="stat-label">Rs. 1,000 Notes</div>
          <div class="stat-value text-accent">${count1000.toLocaleString()} notes</div>
          <div class="note-progress-bar"><div class="note-progress-fill" style="width: ${pct1000}%;"></div></div>
          <div class="stat-subtext">Vault Value: Rs. ${(count1000 * 1000).toLocaleString()} (${pct1000}% Capacity)</div>
        </div>

        <div class="admin-stat-card">
          <div class="stat-label">Rs. 500 Notes</div>
          <div class="stat-value text-accent">${count500.toLocaleString()} notes</div>
          <div class="note-progress-bar"><div class="note-progress-fill" style="width: ${pct500}%;"></div></div>
          <div class="stat-subtext">Vault Value: Rs. ${(count500 * 500).toLocaleString()} (${pct500}% Capacity)</div>
        </div>
      `;
    }
  }

  renderSystemOverviewView() {
    const stats = this.getCalculatedStats();
    const container = document.getElementById('admin-system-overview-grid');

    if (container) {
      container.innerHTML = `
        <div class="admin-stat-card">
          <div class="stat-label">Total Customers</div>
          <div class="stat-value">${stats.totalCustomers}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Total Accounts</div>
          <div class="stat-value">${stats.totalAccounts}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Savings Accounts</div>
          <div class="stat-value text-success">${stats.savingsCount}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Current Accounts</div>
          <div class="stat-value text-info">${stats.currentCount}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Active Cards</div>
          <div class="stat-value text-success">${stats.activeCardsCount}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Blocked Cards</div>
          <div class="stat-value text-error">${stats.blockedCardsCount}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Total Deposits</div>
          <div class="stat-value text-success">Rs. ${stats.totalDeposits.toLocaleString()}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Total Withdrawals</div>
          <div class="stat-value text-warning">Rs. ${stats.totalWithdrawals.toLocaleString()}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Total Transfers</div>
          <div class="stat-value text-info">Rs. ${stats.totalTransfers.toLocaleString()}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">ATM Cash Vault</div>
          <div class="stat-value text-accent">Rs. ${stats.atmCash.toLocaleString()}</div>
        </div>
        <div class="admin-stat-card">
          <div class="stat-label">Transactions Today</div>
          <div class="stat-value">${stats.txTodayCount}</div>
        </div>
      `;
    }
  }

  renderSettingsView() {
    const info = this.adminAuth.getAdminInfo();
    const elRole = document.getElementById('admin-settings-role');
    const elCreated = document.getElementById('admin-settings-created');
    const elLastLogin = document.getElementById('admin-settings-last-login');

    if (elRole) elRole.textContent = 'System Owner';
    if (elCreated && info && info.createdAt) {
      elCreated.textContent = new Date(info.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    if (elLastLogin && info && info.lastLogin) {
      const d = new Date(info.lastLogin);
      elLastLogin.textContent = `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    }
  }

  async handleAdminPasswordChange(e) {
    e.preventDefault();
    const curPwdEl = document.getElementById('admin-change-current-pwd');
    const newPwdEl = document.getElementById('admin-change-new-pwd');
    const confirmPwdEl = document.getElementById('admin-change-confirm-pwd');

    const curPwd = curPwdEl ? curPwdEl.value : '';
    const newPwd = newPwdEl ? newPwdEl.value : '';
    const confirmPwd = confirmPwdEl ? confirmPwdEl.value : '';

    try {
      await this.adminAuth.changeAdminPassword(curPwd, newPwd, confirmPwd);
      this.storage.saveState(this.bank, this.atm, this.activityLog, this.adminAuth);

      if (curPwdEl) curPwdEl.value = '';
      if (newPwdEl) newPwdEl.value = '';
      if (confirmPwdEl) confirmPwdEl.value = '';

      if (this.notifier) {
        this.notifier.show('Admin password updated successfully ✓', 'success');
      }
    } catch (err) {
      if (this.notifier) this.notifier.show(err.message, 'error');
      else alert(err.message);
    }
  }

  handleGlobalSearch(query) {
    if (!query) return;
    if (query.startsWith('cus-') || query.length >= 3) {
      const cust = Array.from(this.bank.customers.values()).find(c =>
        c.id.toLowerCase().includes(query) || c.name.toLowerCase().includes(query)
      );
      if (cust) {
        this.openCustomerDrawer(cust.id);
      } else if (query.startsWith('txn-')) {
        this.txFilters.searchQuery = query;
        this.switchTab('transactions');
      }
    }
  }

  showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('hidden');
  }

  hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('hidden');
  }

  showCustomModal(title, bodyHtml) {
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const modalOverlay = document.getElementById('modal-overlay');

    if (titleEl) titleEl.textContent = title;
    if (bodyEl) bodyEl.innerHTML = bodyHtml;

    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) {
      closeBtn.onclick = () => this.closeCustomModal();
    }

    if (modalOverlay) modalOverlay.classList.remove('hidden');
  }

  closeCustomModal() {
    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) modalOverlay.classList.add('hidden');
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
