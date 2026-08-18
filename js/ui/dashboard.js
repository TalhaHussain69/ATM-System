/**
 * ATM Dashboard UI Manager - Interactive Pure ATM System
 */
class DashboardManager {
  constructor(authService, transactionService, notificationManager, onLogout) {
    this.auth = authService;
    this.txService = transactionService;
    this.notifier = notificationManager;
    this.onLogout = onLogout;

    this.activeTab = 'dashboard';
    this.txFilter = 'all';
    this.txSort = 'newest';

    // Elements
    this.elements = {
      headerTitle: document.getElementById('header-section-title'),
      userNameText: document.getElementById('user-name-text'),
      userAvatarBox: document.getElementById('user-avatar-box'),
      liveClock: document.getElementById('header-live-clock'),
      sidebarNavBtns: document.querySelectorAll('.nav-item-btn'),
      mobileMenuBtn: document.getElementById('btn-mobile-menu'),
      sidebar: document.getElementById('dashboard-sidebar'),

      // Dynamic View Containers
      viewDashboard: document.getElementById('view-dashboard'),
      viewAccounts: document.getElementById('view-accounts'),
      viewWithdraw: document.getElementById('view-withdraw'),
      viewDeposit: document.getElementById('view-deposit'),
      viewTransfer: document.getElementById('view-transfer'),
      viewMiniStatement: document.getElementById('view-mini-statement'),
      viewTransactions: document.getElementById('view-transactions'),
      viewCards: document.getElementById('view-cards'),
      viewProfile: document.getElementById('view-profile'),
      viewChangePin: document.getElementById('view-change-pin'),
      viewSettings: document.getElementById('view-settings'),

      // Dashboard Elements
      greetingNameText: document.getElementById('dash-greeting-name'),
      balanceAmountText: document.getElementById('dashboard-balance-amount'),
      accountMetaText: document.getElementById('dashboard-account-meta'),
      accountStatusBadge: document.getElementById('dashboard-account-status'),
      accountsListContainer: document.getElementById('dashboard-accounts-list'),
      recentTxListContainer: document.getElementById('recent-tx-list'),

      // Modals
      modalOverlay: document.getElementById('modal-overlay'),
      modalTitle: document.getElementById('modal-title'),
      modalBody: document.getElementById('modal-body'),
      modalCloseBtn: document.getElementById('modal-close-btn')
    };

    this.init();
  }

  init() {
    this.initClock();
    this.bindEvents();
  }

  initClock() {
    const updateTime = () => {
      if (this.elements.liveClock) {
        const now = new Date();
        this.elements.liveClock.textContent = now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });
      }
    };
    updateTime();
    setInterval(updateTime, 1000);
  }

  bindEvents() {
    this.elements.sidebarNavBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.dataset.tab;
        if (tab === 'logout') {
          this.confirmLogout();
        } else if (tab) {
          this.switchTab(tab);
        }
      });
    });

    if (this.elements.mobileMenuBtn && this.elements.sidebar) {
      this.elements.mobileMenuBtn.addEventListener('click', () => {
        this.elements.sidebar.classList.toggle('open');
      });
    }

    if (this.elements.modalCloseBtn) {
      this.elements.modalCloseBtn.addEventListener('click', () => this.closeModal());
    }
    if (this.elements.modalOverlay) {
      this.elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === this.elements.modalOverlay) this.closeModal();
      });
    }

    document.addEventListener('click', (e) => {
      const quickBtn = e.target.closest('[data-quick-action]');
      if (quickBtn) {
        const action = quickBtn.dataset.quickAction;
        this.handleQuickAction(action);
      }

      const viewAccBtn = e.target.closest('[data-action="view-account"]');
      if (viewAccBtn) {
        this.switchTab('accounts');
      }

      const openProfileBtn = e.target.closest('#user-profile-badge');
      if (openProfileBtn) {
        this.switchTab('profile');
      }
    });
  }

  render() {
    if (!this.auth.isAuthorized || !this.auth.currentCustomer || !this.auth.selectedAccount) {
      return;
    }

    const customer = this.auth.currentCustomer;
    const account = this.auth.selectedAccount;

    // Header Profile & Greeting
    if (this.elements.userNameText) {
      this.elements.userNameText.textContent = customer.name;
    }
    if (this.elements.greetingNameText) {
      this.elements.greetingNameText.textContent = customer.name.split(' ')[0] || customer.name;
    }

    if (this.elements.userAvatarBox) {
      if (customer.profileImage) {
        this.elements.userAvatarBox.innerHTML = `<img src="${customer.profileImage}" alt="Profile" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
      } else {
        this.elements.userAvatarBox.textContent = customer.getInitials();
      }
    }

    // Balance Display — Robust formatCurrency Usage
    if (this.elements.balanceAmountText) {
      this.elements.balanceAmountText.textContent = Account.formatCurrency(account.balance);
    }
    if (this.elements.accountMetaText) {
      const masked = `•••• ${account.accountNumber.slice(-4)}`;
      this.elements.accountMetaText.textContent = `${account.accountType} Account  ${masked}`;
    }
    if (this.elements.accountStatusBadge) {
      this.elements.accountStatusBadge.className = `badge badge-${account.status}`;
      this.elements.accountStatusBadge.textContent = account.status === 'active' ? 'Active' : account.status;
    }

    this.renderAccountsList();
    this.renderRecentTransactions();
    this.renderActiveTabContent();
  }

  switchTab(tabName) {
    this.activeTab = tabName;
    this.notifier.playSound('click');

    if (this.elements.sidebar) this.elements.sidebar.classList.remove('open');

    this.elements.sidebarNavBtns.forEach(btn => {
      if (btn.dataset.tab === tabName) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    if (this.elements.headerTitle) {
      const titles = {
        dashboard: 'Dashboard',
        accounts: 'Accounts Management',
        withdraw: 'Withdraw Cash',
        deposit: 'Deposit Cash',
        transfer: 'Account Transfer',
        'mini-statement': 'Mini Statement',
        transactions: 'Transaction History',
        cards: 'Card Management',
        profile: 'My Customer Profile',
        'change-pin': 'Change Security PIN',
        settings: 'ATM Vault & Cash Inventory'
      };
      this.elements.headerTitle.textContent = titles[tabName] || 'Dashboard';
    }

    const views = [
      this.elements.viewDashboard,
      this.elements.viewAccounts,
      this.elements.viewWithdraw,
      this.elements.viewDeposit,
      this.elements.viewTransfer,
      this.elements.viewMiniStatement,
      this.elements.viewTransactions,
      this.elements.viewCards,
      this.elements.viewProfile,
      this.elements.viewChangePin,
      this.elements.viewSettings
    ];

    views.forEach(v => { if (v) v.classList.add('hidden'); });

    const targetMap = {
      dashboard: this.elements.viewDashboard,
      accounts: this.elements.viewAccounts,
      withdraw: this.elements.viewWithdraw,
      deposit: this.elements.viewDeposit,
      transfer: this.elements.viewTransfer,
      'mini-statement': this.elements.viewMiniStatement,
      transactions: this.elements.viewTransactions,
      cards: this.elements.viewCards,
      profile: this.elements.viewProfile,
      'change-pin': this.elements.viewChangePin,
      settings: this.elements.viewSettings
    };

    if (targetMap[tabName]) targetMap[tabName].classList.remove('hidden');

    this.renderActiveTabContent();
  }

  renderAccountsList() {
    if (!this.elements.accountsListContainer) return;
    const userAccounts = this.auth.bank.getAccountsForCustomer(this.auth.currentCustomer.id);
    const activeAcc = this.auth.selectedAccount;

    let html = '';
    userAccounts.forEach(acc => {
      const isSelected = acc.accountNumber === activeAcc.accountNumber;
      html += `
        <div class="account-item-card ${isSelected ? 'selected' : ''}" data-acc-number="${acc.accountNumber}">
          <div class="flex items-center gap-3">
            <div class="account-icon">
              <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
              </svg>
            </div>
            <div class="account-info">
              <h4>${acc.accountType} Account</h4>
              <p>${acc.accountNumber}</p>
            </div>
          </div>
          <div class="account-bal">
            <div class="amt">${Account.formatCurrency(acc.balance)}</div>
            <span class="badge badge-${acc.status}">${acc.status === 'active' ? 'Active' : acc.status}</span>
          </div>
        </div>
      `;
    });

    this.elements.accountsListContainer.innerHTML = html;

    this.elements.accountsListContainer.querySelectorAll('.account-item-card').forEach(card => {
      card.addEventListener('click', (e) => {
        const accNum = e.currentTarget.dataset.accNumber;
        if (this.auth.selectAccount(accNum)) {
          this.notifier.showToast(`Switched active account to ${accNum.slice(-4)}`, 'info');
          this.render();
        }
      });
    });
  }

  renderRecentTransactions() {
    if (!this.elements.recentTxListContainer) return;
    const account = this.auth.selectedAccount;
    const txs = this.auth.bank.getTransactionsForAccount(account.accountNumber).slice(0, 5);

    if (txs.length === 0) {
      this.elements.recentTxListContainer.innerHTML = `
        <div class="text-center" style="padding: 1.5rem 0;">
          <p style="font-size: 0.85rem; color: var(--text-muted);">No Transactions Yet</p>
          <button class="btn btn-secondary btn-sm" style="margin-top: 0.5rem;" onclick="window.atmApp.dashboard.switchTab('deposit')">Make a Deposit</button>
        </div>
      `;
      return;
    }

    let html = '';
    txs.forEach(tx => {
      let iconClass = 'withdrawal';
      let sign = '-';
      let amtClass = 'negative';
      let iconSvg = '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 14l-7 7m0 0l-7-7m7 7V3"/></svg>';

      if (tx.type === 'Deposit') {
        iconClass = 'deposit';
        sign = '+';
        amtClass = 'positive';
        iconSvg = '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18"/></svg>';
      } else if (tx.type === 'Transfer') {
        iconClass = 'transfer';
        sign = '-';
        amtClass = 'transfer';
        iconSvg = '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>';
      }

      html += `
        <div class="tx-item">
          <div class="tx-left">
            <div class="tx-icon-box ${iconClass}">${iconSvg}</div>
            <div class="tx-details">
              <h5>${tx.type}</h5>
              <p>${tx.getFormattedDate()}</p>
            </div>
          </div>
          <div class="tx-amount ${amtClass}">${sign} ${Account.formatCurrency(tx.amount)}</div>
        </div>
      `;
    });

    this.elements.recentTxListContainer.innerHTML = html;
  }

  handleQuickAction(action) {
    if (action === 'withdraw') this.switchTab('withdraw');
    else if (action === 'deposit') this.switchTab('deposit');
    else if (action === 'transfer') this.switchTab('transfer');
    else if (action === 'balance') this.showBalanceModal();
    else if (action === 'change-pin') this.switchTab('change-pin');
    else if (action === 'mini-statement') this.switchTab('mini-statement');
  }

  showBalanceModal() {
    const acc = this.auth.selectedAccount;
    const maxDaily = acc.calculateWithdrawalLimit();
    const remainingLimit = Math.max(0, maxDaily - acc.dailySpent);

    const content = `
      <div class="flex-col gap-4 text-center">
        <div class="panel-card" style="background-color: var(--bg-surface);">
          <div class="balance-label">ACCOUNT BALANCE</div>
          <div class="balance-amount" style="color: var(--accent-orange); margin: 0.5rem 0;">
            ${Account.formatCurrency(acc.balance)}
          </div>
          <div class="account-num-info">${acc.accountType} Account •••• ${acc.accountNumber.slice(-4)}</div>
        </div>
        <div class="panel-card text-left" style="background-color: var(--bg-surface);">
          <div class="receipt-row"><span>Daily Withdrawal Limit:</span><span>${Account.formatCurrency(maxDaily)}</span></div>
          <div class="receipt-row"><span>Spent Today:</span><span>${Account.formatCurrency(acc.dailySpent)}</span></div>
          <div class="receipt-row" style="font-weight: 600; color: var(--success);">
            <span>Remaining Today:</span><span>${Account.formatCurrency(remainingLimit)}</span>
          </div>
        </div>
        <button class="btn btn-primary btn-full" onclick="window.atmApp.dashboard.closeModal()">OK</button>
      </div>
    `;
    this.openModal('Account Balance Check', content);
  }

  renderActiveTabContent() {
    if (this.activeTab === 'withdraw') this.renderWithdrawView();
    else if (this.activeTab === 'deposit') this.renderDepositView();
    else if (this.activeTab === 'transfer') this.renderTransferView();
    else if (this.activeTab === 'mini-statement') this.renderMiniStatementView();
    else if (this.activeTab === 'transactions') this.renderTransactionsView();
    else if (this.activeTab === 'cards') this.renderCardsView();
    else if (this.activeTab === 'profile') this.renderProfileView();
    else if (this.activeTab === 'change-pin') this.renderChangePinView();
    else if (this.activeTab === 'settings') this.renderSettingsView();
    else if (this.activeTab === 'accounts') this.renderAccountsOverviewView();
  }

  // --- ATM VIEWS ---

  renderWithdrawView() {
    const acc = this.auth.selectedAccount;
    const maxDaily = acc.calculateWithdrawalLimit();
    const spentToday = acc.dailySpent;
    const percentSpent = Math.min(100, (spentToday / maxDaily) * 100);

    const html = `
      <div class="panel-card" style="max-width: 600px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">Withdraw Cash</h3>
          <span class="badge badge-active">${acc.accountType} •••• ${acc.accountNumber.slice(-4)}</span>
        </div>
        <div class="form-group">
          <div class="balance-label">AVAILABLE BALANCE</div>
          <div style="font-size: 1.5rem; font-weight: 700; color: var(--text-primary); margin: 0.25rem 0;">
            ${Account.formatCurrency(acc.balance)}
          </div>
        </div>

        <form id="withdraw-form" onsubmit="event.preventDefault(); window.atmApp.dashboard.submitWithdraw();">
          <div class="form-group">
            <label class="form-label">Amount (Rs.)</label>
            <input type="number" id="withdraw-amount-input" class="form-control" placeholder="e.g. 10000" min="500" max="50000" step="500" required>
          </div>

          <div class="form-label" style="margin-top: 1rem;">Quick Amount Select:</div>
          <div class="preset-amounts-grid">
            <button type="button" class="preset-btn" onclick="document.getElementById('withdraw-amount-input').value = 500">Rs. 500</button>
            <button type="button" class="preset-btn" onclick="document.getElementById('withdraw-amount-input').value = 1000">Rs. 1,000</button>
            <button type="button" class="preset-btn" onclick="document.getElementById('withdraw-amount-input').value = 5000">Rs. 5,000</button>
            <button type="button" class="preset-btn" onclick="document.getElementById('withdraw-amount-input').value = 10000">Rs. 10,000</button>
            <button type="button" class="preset-btn" onclick="document.getElementById('withdraw-amount-input').value = 20000">Rs. 20,000</button>
            <button type="button" class="preset-btn" onclick="document.getElementById('withdraw-amount-input').value = 50000">Rs. 50,000</button>
          </div>

          <div class="form-group" style="margin: 1.25rem 0;">
            <div class="flex justify-between" style="font-size: 0.8rem; color: var(--text-muted);">
              <span>Daily Limit</span>
              <span>${Account.formatCurrency(spentToday)} / ${Account.formatCurrency(maxDaily)}</span>
            </div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" style="width: ${percentSpent}%"></div></div>
          </div>

          <div class="flex gap-3" style="margin-top: 1.5rem;">
            <button type="button" class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.switchTab('dashboard')">Cancel</button>
            <button type="submit" class="btn btn-primary btn-full">Withdraw</button>
          </div>
        </form>
      </div>
    `;

    if (this.elements.viewWithdraw) this.elements.viewWithdraw.innerHTML = html;
  }

  submitWithdraw() {
    const input = document.getElementById('withdraw-amount-input');
    if (!input || !input.value) return;

    try {
      const res = this.txService.executeWithdrawal(Number(input.value));
      this.notifier.showToast('Withdrawal Successful ✓', 'success');
      this.render();
      this.showReceiptModal(res.transaction, res.denominations, 'Withdrawal Successful');
    } catch (err) {
      this.notifier.showToast(err.message, 'error');
    }
  }

  renderDepositView() {
    const acc = this.auth.selectedAccount;

    const html = `
      <div class="panel-card" style="max-width: 600px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">Deposit Cash</h3>
          <span class="badge badge-active">${acc.accountType} •••• ${acc.accountNumber.slice(-4)}</span>
        </div>
        <div class="form-group">
          <div class="balance-label">CURRENT BALANCE</div>
          <div style="font-size: 1.5rem; font-weight: 700; color: var(--text-primary); margin: 0.25rem 0;">
            ${Account.formatCurrency(acc.balance)}
          </div>
        </div>

        <form id="deposit-form" onsubmit="event.preventDefault(); window.atmApp.dashboard.submitDeposit();">
          <div class="form-group">
            <label class="form-label">Deposit Amount (Rs.)</label>
            <input type="number" id="deposit-amount-input" class="form-control" placeholder="e.g. 20000" min="100" step="100" required>
          </div>

          <div class="preset-amounts-grid">
            <button type="button" class="preset-btn" onclick="document.getElementById('deposit-amount-input').value = 5000">Rs. 5,000</button>
            <button type="button" class="preset-btn" onclick="document.getElementById('deposit-amount-input').value = 10000">Rs. 10,000</button>
            <button type="button" class="preset-btn" onclick="document.getElementById('deposit-amount-input').value = 20000">Rs. 20,000</button>
          </div>

          <div class="flex gap-3" style="margin-top: 1.5rem;">
            <button type="button" class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.switchTab('dashboard')">Cancel</button>
            <button type="submit" class="btn btn-primary btn-full">Deposit</button>
          </div>
        </form>
      </div>
    `;

    if (this.elements.viewDeposit) this.elements.viewDeposit.innerHTML = html;
  }

  submitDeposit() {
    const input = document.getElementById('deposit-amount-input');
    if (!input || !input.value) return;

    try {
      const res = this.txService.executeDeposit(Number(input.value));
      this.notifier.showToast('Deposit Successful ✓', 'success');
      this.render();
      this.showReceiptModal(res.transaction, null, 'Deposit Successful');
    } catch (err) {
      this.notifier.showToast(err.message, 'error');
    }
  }

  renderTransferView() {
    const senderAcc = this.auth.selectedAccount;

    const html = `
      <div class="panel-card" style="max-width: 600px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">Account-to-Account Transfer</h3>
          <span class="badge badge-active">${senderAcc.accountType} •••• ${senderAcc.accountNumber.slice(-4)}</span>
        </div>

        <form id="transfer-form" onsubmit="event.preventDefault(); window.atmApp.dashboard.submitTransfer();">
          <div class="form-group">
            <label class="form-label">Recipient Account Number</label>
            <input type="text" id="transfer-to-input" class="form-control" placeholder="Enter 12-digit recipient account number" required>
          </div>

          <div class="form-group">
            <label class="form-label">Transfer Amount (Rs.)</label>
            <input type="number" id="transfer-amount-input" class="form-control" placeholder="e.g. 5000" min="1" required>
          </div>

          <div class="flex gap-3" style="margin-top: 1.5rem;">
            <button type="button" class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.switchTab('dashboard')">Cancel</button>
            <button type="submit" class="btn btn-primary btn-full">Confirm Transfer</button>
          </div>
        </form>
      </div>
    `;

    if (this.elements.viewTransfer) this.elements.viewTransfer.innerHTML = html;
  }

  submitTransfer() {
    const toInput = document.getElementById('transfer-to-input');
    const amtInput = document.getElementById('transfer-amount-input');

    if (!toInput || !amtInput) return;

    const toAcc = toInput.value.trim();
    const amount = Number(amtInput.value);

    try {
      const res = this.txService.executeTransfer(toAcc, amount);
      this.notifier.showToast('Transfer Successful ✓', 'success');
      this.render();
      this.showReceiptModal(res.transaction, null, 'Transfer Receipt');
    } catch (err) {
      this.notifier.showToast(err.message, 'error');
    }
  }

  renderProfileView() {
    const cust = this.auth.currentCustomer;
    if (!cust) return;

    const html = `
      <div class="panel-card" style="max-width: 650px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">My Customer Profile</h3>
          <span class="badge badge-active">Customer ID: ${cust.id}</span>
        </div>

        <div class="flex items-center gap-4" style="margin-bottom: 1.5rem; padding-bottom: 1.25rem; border-bottom: 1px solid var(--border-color);">
          <div style="width: 80px; height: 80px; border-radius: 50%; background-color: var(--bg-elevated); color: var(--accent-orange); display: flex; align-items: center; justify-content: center; font-size: 1.8rem; font-weight: 700; overflow: hidden; position: relative;">
            ${cust.profileImage ? `<img src="${cust.profileImage}" alt="Profile" style="width:100%; height:100%; object-fit:cover;">` : cust.getInitials()}
          </div>
          <div>
            <h4 style="font-size: 1.2rem; font-weight: 700; color: var(--text-primary);">${cust.name}</h4>
            <p style="font-size: 0.85rem; color: var(--text-muted);">CNIC: ${cust.cnic}</p>
            <div style="margin-top: 0.5rem;">
              <label class="btn btn-secondary btn-sm" style="cursor: pointer;">
                Change Photo
                <input type="file" id="profile-photo-upload" accept="image/*" style="display: none;" onchange="window.atmApp.dashboard.handlePhotoUpload(this)">
              </label>
            </div>
          </div>
        </div>

        <form id="profile-edit-form" onsubmit="event.preventDefault(); window.atmApp.dashboard.submitProfileEdit();">
          <div class="form-group"><label class="form-label">Full Name</label><input type="text" class="form-control" value="${cust.name}" disabled></div>
          <div class="form-group"><label class="form-label">Father's Name</label><input type="text" class="form-control" value="${cust.fatherName}" disabled></div>
          <div class="form-group"><label class="form-label">CNIC Number</label><input type="text" class="form-control" value="${cust.cnic}" disabled></div>
          <div class="form-group"><label class="form-label">Mobile Number</label><input type="text" id="prof-phone-input" class="form-control" value="${cust.phone}" required></div>
          <div class="form-group"><label class="form-label">Email Address</label><input type="email" id="prof-email-input" class="form-control" value="${cust.email}" required></div>
          <div class="form-group"><label class="form-label">Address</label><input type="text" id="prof-address-input" class="form-control" value="${cust.address}" required></div>

          <div class="flex gap-3" style="margin-top: 1.5rem;">
            <button type="submit" class="btn btn-primary btn-full">Save Profile Updates</button>
          </div>
        </form>
      </div>
    `;

    if (this.elements.viewProfile) this.elements.viewProfile.innerHTML = html;
  }

  handlePhotoUpload(input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    const reader = new FileReader();

    reader.onload = (e) => {
      const dataUrl = e.target.result;
      this.txService.updateCustomerProfile({ profileImage: dataUrl });
      this.notifier.showToast('Profile photo updated ✓', 'success');
      this.render();
    };

    reader.readAsDataURL(file);
  }

  submitProfileEdit() {
    const data = {
      phone: document.getElementById('prof-phone-input').value,
      email: document.getElementById('prof-email-input').value,
      address: document.getElementById('prof-address-input').value
    };

    try {
      this.txService.updateCustomerProfile(data);
      this.notifier.showToast('Profile Updated Successfully ✓', 'success');
      this.render();
    } catch (err) {
      this.notifier.showToast(err.message, 'error');
    }
  }

  renderMiniStatementView() {
    const account = this.auth.selectedAccount;
    const txs = this.auth.bank.getTransactionsForAccount(account.accountNumber).slice(0, 5);

    let txRows = '';
    txs.forEach(tx => {
      const sign = tx.type === 'Deposit' ? '+' : '-';
      const dateStr = new Date(tx.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      txRows += `
        <div class="receipt-row">
          <span>${dateStr}  ${tx.type.padEnd(12)}</span>
          <span>${sign}${Account.formatCurrency(tx.amount)}</span>
        </div>
      `;
    });

    const html = `
      <div class="panel-card" style="max-width: 500px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">Mini Statement</h3>
          <span class="badge badge-active">Last 5 Transactions</span>
        </div>

        <div class="receipt-paper" id="printable-receipt">
          <div class="receipt-header">
            <h4>NOVA BANK ATM</h4>
            <p style="font-size: 0.75rem; margin-top: 0.25rem;">MINI STATEMENT RECEIPT</p>
            <p style="font-size: 0.75rem;">Terminal: ATM-NOVA-001</p>
            <p style="font-size: 0.75rem;">Date: ${new Date().toLocaleString()}</p>
          </div>

          <div style="margin: 0.75rem 0; font-size: 0.8rem;">
            <div>Account: ${account.accountType} (${account.accountNumber})</div>
            <div>Holder: ${this.auth.currentCustomer.name}</div>
          </div>

          <div style="border-top: 1px dashed #6B7280; padding-top: 0.5rem; margin-top: 0.5rem;">
            ${txRows || '<div class="receipt-row"><span>No recent transactions</span></div>'}
          </div>

          <div class="receipt-footer">
            <div class="receipt-row" style="font-weight: bold; font-size: 0.9rem; margin-bottom: 0.5rem;">
              <span>AVAILABLE BALANCE:</span>
              <span>${Account.formatCurrency(account.balance)}</span>
            </div>
            <p>Thank you for using Nova Bank ATM!</p>
          </div>
        </div>

        <div class="flex gap-3" style="margin-top: 1rem;">
          <button class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.switchTab('dashboard')">Back</button>
          <button class="btn btn-primary btn-full" onclick="window.print()">Print Statement</button>
        </div>
      </div>
    `;

    if (this.elements.viewMiniStatement) this.elements.viewMiniStatement.innerHTML = html;
  }

  renderTransactionsView() {
    const account = this.auth.selectedAccount;
    let txs = this.auth.bank.getTransactionsForAccount(account.accountNumber);

    if (this.txFilter !== 'all') {
      txs = txs.filter(t => t.type.toLowerCase() === this.txFilter.toLowerCase());
    }

    if (this.txSort === 'oldest') {
      txs.sort((a, b) => new Date(a.date) - new Date(b.date));
    } else if (this.txSort === 'highest') {
      txs.sort((a, b) => b.amount - a.amount);
    } else if (this.txSort === 'lowest') {
      txs.sort((a, b) => a.amount - b.amount);
    } else {
      txs.sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    let rows = '';
    txs.forEach(tx => {
      let badgeClass = 'badge-active';
      let sign = '-';
      let amtColor = 'var(--error)';

      if (tx.type === 'Deposit') {
        sign = '+';
        amtColor = 'var(--success)';
      } else if (tx.type === 'Transfer') {
        amtColor = 'var(--accent-orange)';
      }

      rows += `
        <tr>
          <td><span class="badge ${badgeClass}">${tx.type}</span></td>
          <td><span style="font-family: monospace;">${tx.id}</span></td>
          <td>${tx.getFormattedDate()}</td>
          <td style="font-weight: 600; color: ${amtColor}">${sign} ${Account.formatCurrency(tx.amount)}</td>
          <td><span class="badge badge-active">${tx.status}</span></td>
        </tr>
      `;
    });

    const html = `
      <div class="panel-card">
        <div class="panel-header">
          <h3 class="panel-title">Transaction History</h3>
          <span class="badge badge-active">${account.accountType} •••• ${account.accountNumber.slice(-4)}</span>
        </div>

        <div class="flex justify-between items-center" style="margin-bottom: 1rem; flex-wrap: wrap; gap: 0.75rem;">
          <div class="filter-pills" style="margin-bottom: 0;">
            <button class="pill-btn ${this.txFilter === 'all' ? 'active' : ''}" onclick="window.atmApp.dashboard.setTxFilter('all')">All</button>
            <button class="pill-btn ${this.txFilter === 'deposit' ? 'active' : ''}" onclick="window.atmApp.dashboard.setTxFilter('deposit')">Deposits</button>
            <button class="pill-btn ${this.txFilter === 'withdrawal' ? 'active' : ''}" onclick="window.atmApp.dashboard.setTxFilter('withdrawal')">Withdrawals</button>
            <button class="pill-btn ${this.txFilter === 'transfer' ? 'active' : ''}" onclick="window.atmApp.dashboard.setTxFilter('transfer')">Transfers</button>
          </div>

          <div class="flex items-center gap-2">
            <span style="font-size: 0.8rem; color: var(--text-muted);">Sort By:</span>
            <select class="form-control" style="width: auto; padding: 0.35rem 0.65rem; font-size: 0.8rem;" onchange="window.atmApp.dashboard.setTxSort(this.value)">
              <option value="newest" ${this.txSort === 'newest' ? 'selected' : ''}>Newest First</option>
              <option value="oldest" ${this.txSort === 'oldest' ? 'selected' : ''}>Oldest First</option>
              <option value="highest" ${this.txSort === 'highest' ? 'selected' : ''}>Highest Amount</option>
              <option value="lowest" ${this.txSort === 'lowest' ? 'selected' : ''}>Lowest Amount</option>
            </select>
          </div>
        </div>

        <div class="table-responsive">
          <table class="tx-table">
            <thead>
              <tr>
                <th>TYPE</th>
                <th>TRANSACTION ID</th>
                <th>DATE & TIME</th>
                <th>AMOUNT</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              ${rows || '<tr><td colspan="5" style="text-align:center; padding: 2.5rem; color: var(--text-muted);">No transactions recorded.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    if (this.elements.viewTransactions) this.elements.viewTransactions.innerHTML = html;
  }

  setTxFilter(filter) {
    this.txFilter = filter;
    this.renderTransactionsView();
  }

  setTxSort(sortVal) {
    this.txSort = sortVal;
    this.renderTransactionsView();
  }

  renderCardsView() {
    const card = this.auth.currentCard;
    const customer = this.auth.currentCustomer;
    if (!card) return;

    const isBlocked = card.isBlocked();

    const html = `
      <div class="panel-card" style="max-width: 600px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">My Debit Card</h3>
          <span class="badge badge-${isBlocked ? 'blocked' : 'active'}">${isBlocked ? 'CARD BLOCKED' : 'ACTIVE'}</span>
        </div>

        <div class="flex justify-center" style="margin: 1.5rem 0;">
          <div class="virtual-card-box">
            <div class="flex justify-between items-center">
              <span class="card-brand-name">NOVA BANK</span>
              <div class="card-chip"></div>
            </div>
            <div class="card-num-preview">${card.getMaskedNumber()}</div>
            <div class="flex justify-between items-center">
              <div>
                <div class="card-holder-preview">CARD HOLDER</div>
                <div style="font-size: 0.9rem; font-weight: 600;">${customer.name}</div>
              </div>
              <div>
                <div class="card-holder-preview">EXPIRES</div>
                <div style="font-size: 0.9rem; font-weight: 600;">${card.expiryDate}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="panel-card" style="background-color: var(--bg-surface); margin-bottom: 1.5rem;">
          <div class="receipt-row"><span>Card Status:</span><span style="font-weight: 600; color: ${isBlocked ? 'var(--error)' : 'var(--success)'}">${isBlocked ? 'Blocked' : 'Active'}</span></div>
          <div class="receipt-row"><span>Single Tx Limit:</span><span>Rs. 50,000</span></div>
        </div>

        <div class="flex gap-3">
          ${isBlocked ? 
            `<button class="btn btn-primary btn-full" onclick="window.atmApp.dashboard.toggleCardBlock()">Unblock Card</button>` : 
            `<button class="btn btn-danger btn-full" onclick="window.atmApp.dashboard.confirmBlockCard()">Block Card</button>`
          }
        </div>
      </div>
    `;

    if (this.elements.viewCards) this.elements.viewCards.innerHTML = html;
  }

  confirmBlockCard() {
    const content = `
      <div class="text-center flex-col gap-3">
        <p style="color: var(--error); font-size: 1rem; font-weight: 600;">Are you sure you want to block your card?</p>
        <p style="font-size: 0.85rem; color: var(--text-muted);">Blocking your card will stop all ATM cash withdrawals and transfers.</p>
        <div class="flex gap-3" style="margin-top: 1rem;">
          <button class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.closeModal()">Cancel</button>
          <button class="btn btn-danger btn-full" onclick="window.atmApp.dashboard.toggleCardBlock()">Yes, Block Card</button>
        </div>
      </div>
    `;
    this.openModal('Confirm Block Card', content);
  }

  toggleCardBlock() {
    this.closeModal();
    const status = this.txService.toggleCardBlock();
    if (status === 'blocked') {
      this.notifier.showToast('Card has been blocked.', 'error');
    } else {
      this.notifier.showToast('Card has been unblocked.', 'success');
    }
    this.render();
  }

  renderChangePinView() {
    const html = `
      <div class="panel-card" style="max-width: 500px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">Change Debit Card PIN</h3>
        </div>

        <form id="change-pin-form" onsubmit="event.preventDefault(); window.atmApp.dashboard.submitChangePin();">
          <div class="form-group">
            <label class="form-label">Current 4-Digit PIN</label>
            <input type="password" id="pin-current-input" class="form-control" maxlength="4" pattern="\\d{4}" placeholder="• • • •" required>
          </div>

          <div class="form-group">
            <label class="form-label">New 4-Digit PIN</label>
            <input type="password" id="pin-new-input" class="form-control" maxlength="4" pattern="\\d{4}" placeholder="• • • •" required>
          </div>

          <div class="form-group">
            <label class="form-label">Confirm New PIN</label>
            <input type="password" id="pin-confirm-input" class="form-control" maxlength="4" pattern="\\d{4}" placeholder="• • • •" required>
          </div>

          <div class="flex gap-3" style="margin-top: 1.5rem;">
            <button type="button" class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.switchTab('dashboard')">Cancel</button>
            <button type="submit" class="btn btn-primary btn-full">Change PIN</button>
          </div>
        </form>
      </div>
    `;

    if (this.elements.viewChangePin) this.elements.viewChangePin.innerHTML = html;
  }

  submitChangePin() {
    const currInput = document.getElementById('pin-current-input');
    const newInput = document.getElementById('pin-new-input');
    const confInput = document.getElementById('pin-confirm-input');

    if (!currInput || !newInput || !confInput) return;

    if (newInput.value !== confInput.value) {
      this.notifier.showToast('New PIN and confirmation do not match.', 'error');
      return;
    }

    try {
      this.txService.changePIN(currInput.value, newInput.value);
      this.notifier.showToast('PIN Changed Successfully ✓', 'success');
      this.switchTab('dashboard');
    } catch (err) {
      this.notifier.showToast(err.message, 'error');
    }
  }

  renderSettingsView() {
    const atm = this.txService.atm;
    const totalCash = atm.getTotalCash();

    const html = `
      <div class="panel-card" style="max-width: 600px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">ATM Machine Cash Vault</h3>
          <span class="badge badge-active">${atm.id}</span>
        </div>

        <div class="panel-card" style="background-color: var(--bg-surface); margin-bottom: 1.5rem;">
          <div class="balance-label">TOTAL CASH IN VAULT</div>
          <div style="font-size: 1.75rem; font-weight: 700; color: var(--accent-orange); margin: 0.5rem 0;">
            ${Account.formatCurrency(totalCash)}
          </div>
        </div>

        <div class="form-label">Note Denominations:</div>
        <div class="flex-col gap-2" style="margin: 0.75rem 0 1.5rem 0;">
          <div class="account-item-card" style="cursor: default;">
            <div><strong>Rs. 5,000 Notes</strong><div style="font-size: 0.75rem; color: var(--text-muted);">High Note</div></div>
            <div style="font-weight: 700;">${atm.cashInventory[5000]} Notes</div>
          </div>
          <div class="account-item-card" style="cursor: default;">
            <div><strong>Rs. 1,000 Notes</strong><div style="font-size: 0.75rem; color: var(--text-muted);">Standard Note</div></div>
            <div style="font-weight: 700;">${atm.cashInventory[1000]} Notes</div>
          </div>
          <div class="account-item-card" style="cursor: default;">
            <div><strong>Rs. 500 Notes</strong><div style="font-size: 0.75rem; color: var(--text-muted);">Base Note</div></div>
            <div style="font-weight: 700;">${atm.cashInventory[500]} Notes</div>
          </div>
        </div>

        <div style="border-top: 1px solid var(--border-color); padding-top: 1.25rem;">
          <button class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.resetDemoData()">Reset All Local ATM Data</button>
        </div>
      </div>
    `;

    if (this.elements.viewSettings) this.elements.viewSettings.innerHTML = html;
  }

  renderAccountsOverviewView() {
    const userAccounts = this.auth.bank.getAccountsForCustomer(this.auth.currentCustomer.id);
    let html = `
      <div class="panel-card" style="max-width: 700px; margin: 0 auto;">
        <div class="panel-header">
          <h3 class="panel-title">My Accounts</h3>
          <button class="btn btn-primary btn-sm" onclick="window.atmApp.dashboard.openCreateAccountModal()">+ Open Additional Account</button>
        </div>
        <div class="flex-col gap-3">
    `;

    userAccounts.forEach(acc => {
      const isSelected = acc.accountNumber === this.auth.selectedAccount.accountNumber;
      html += `
        <div class="panel-card" style="background-color: var(--bg-surface); border-color: ${isSelected ? 'var(--accent-orange)' : 'var(--border-color)'};">
          <div class="flex justify-between items-center">
            <div>
              <h4 style="font-size: 1.1rem; font-weight: 700; color: var(--text-primary);">${acc.accountType} Account</h4>
              <p style="font-size: 0.85rem; color: var(--text-muted);">Account Number: ${acc.accountNumber}</p>
            </div>
            <span class="badge badge-${acc.status}">${acc.status}</span>
          </div>
          <div class="flex justify-between items-center" style="margin-top: 1rem; border-top: 1px solid var(--border-color); padding-top: 0.75rem;">
            <div>
              <div style="font-size: 0.75rem; color: var(--text-muted);">AVAILABLE BALANCE</div>
              <div style="font-size: 1.4rem; font-weight: 700; color: var(--accent-orange);">${Account.formatCurrency(acc.balance)}</div>
            </div>
            ${isSelected ? 
              `<button class="btn btn-secondary btn-sm" disabled>Selected Active</button>` : 
              `<button class="btn btn-primary btn-sm" onclick="window.atmApp.dashboard.auth.selectAccount('${acc.accountNumber}'); window.atmApp.dashboard.render();">Select Account</button>`
            }
          </div>
        </div>
      `;
    });

    html += `</div></div>`;

    if (this.elements.viewAccounts) this.elements.viewAccounts.innerHTML = html;
  }

  openCreateAccountModal() {
    const userAccounts = this.auth.bank.getAccountsForCustomer(this.auth.currentCustomer.id);
    const hasSavings = userAccounts.some(a => a.accountType === 'Savings');
    const targetType = hasSavings ? 'Current' : 'Savings';

    const content = `
      <form onsubmit="event.preventDefault(); window.atmApp.dashboard.submitCreateAdditionalAccount('${targetType}');">
        <p style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 1rem;">
          Open an additional <strong>${targetType} Account</strong> linked to your customer profile.
        </p>

        <div class="form-group">
          <label class="form-label">Initial Deposit Amount (Rs.)</label>
          <input type="number" id="add-acc-deposit" class="form-control" value="5000" min="5000" required>
        </div>

        <div class="flex gap-3" style="margin-top: 1.5rem;">
          <button type="button" class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary btn-full">Open Account</button>
        </div>
      </form>
    `;
    this.openModal(`Open ${targetType} Account`, content);
  }

  submitCreateAdditionalAccount(accountType) {
    const input = document.getElementById('add-acc-deposit');
    if (!input) return;

    try {
      const newAcc = this.auth.createAdditionalAccount(accountType, Number(input.value));
      this.notifier.showToast(`New ${accountType} Account Created (${newAcc.accountNumber}) ✓`, 'success');
      this.closeModal();
      this.render();
    } catch (err) {
      this.notifier.showToast(err.message, 'error');
    }
  }

  resetDemoData() {
    this.txService.storage.resetDemoData();
    this.notifier.showToast('All local ATM data cleared.', 'info');
    setTimeout(() => window.location.reload(), 400);
  }

  showReceiptModal(transaction, denominations, title = 'Transaction Receipt') {
    const acc = this.auth.selectedAccount;
    let denomHtml = '';
    if (denominations) {
      denomHtml = `
        <div style="margin: 0.5rem 0; border-top: 1px dashed #6B7280; padding-top: 0.5rem;">
          <div style="font-weight: bold; font-size: 0.8rem;">NOTES DISPENSED:</div>
          ${denominations[5000] ? `<div class="receipt-row"><span>Rs. 5,000 x ${denominations[5000]}</span><span>${Account.formatCurrency(5000 * denominations[5000])}</span></div>` : ''}
          ${denominations[1000] ? `<div class="receipt-row"><span>Rs. 1,000 x ${denominations[1000]}</span><span>${Account.formatCurrency(1000 * denominations[1000])}</span></div>` : ''}
          ${denominations[500] ? `<div class="receipt-row"><span>Rs. 500 x ${denominations[500]}</span><span>${Account.formatCurrency(500 * denominations[500])}</span></div>` : ''}
        </div>
      `;
    }

    const modalBodyHtml = `
      <div class="receipt-paper">
        <div class="receipt-header">
          <h4>NOVA BANK ATM</h4>
          <p style="font-size: 0.75rem;">TRANSACTION RECEIPT</p>
          <p style="font-size: 0.75rem;">Ref: ${transaction.id}</p>
        </div>

        <div class="receipt-row"><span>Date & Time:</span><span>${transaction.getFormattedDate()}</span></div>
        <div class="receipt-row"><span>Account:</span><span>${acc.accountType} (${acc.accountNumber.slice(-4)})</span></div>
        <div class="receipt-row"><span>Type:</span><span>${transaction.type}</span></div>
        <div class="receipt-row" style="font-weight: bold;"><span>Amount:</span><span>${Account.formatCurrency(transaction.amount)}</span></div>
        
        ${denomHtml}

        <div class="receipt-footer">
          <div class="receipt-row" style="font-weight: bold;">
            <span>REMAINING BALANCE:</span>
            <span>${Account.formatCurrency(acc.balance)}</span>
          </div>
          <p style="margin-top: 0.5rem;">Transaction Successful ✓</p>
        </div>
      </div>

      <div class="flex gap-3" style="margin-top: 1rem;">
        <button class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.closeModal(); window.atmApp.dashboard.switchTab('dashboard');">Done</button>
        <button class="btn btn-primary btn-full" onclick="window.print()">Print Receipt</button>
      </div>
    `;

    this.openModal(title, modalBodyHtml);
  }

  openModal(title, htmlContent) {
    if (this.elements.modalTitle) this.elements.modalTitle.textContent = title;
    if (this.elements.modalBody) this.elements.modalBody.innerHTML = htmlContent;
    if (this.elements.modalOverlay) this.elements.modalOverlay.classList.remove('hidden');
  }

  closeModal() {
    if (this.elements.modalOverlay) this.elements.modalOverlay.classList.add('hidden');
  }

  confirmLogout() {
    const content = `
      <div class="text-center flex-col gap-3">
        <p style="font-size: 1rem;">Are you sure you want to end this ATM session?</p>
        <div class="flex gap-3" style="margin-top: 1rem;">
          <button class="btn btn-secondary btn-full" onclick="window.atmApp.dashboard.closeModal()">Cancel</button>
          <button class="btn btn-primary btn-full" onclick="window.atmApp.dashboard.executeLogout()">Logout & Eject Card</button>
        </div>
      </div>
    `;
    this.openModal('Eject Card & Logout', content);
  }

  executeLogout() {
    this.closeModal();
    this.auth.logout();
    this.notifier.showToast('CARD REMOVED: Thank you for using Nova Bank.', 'info');
    if (typeof this.onLogout === 'function') {
      this.onLogout();
    }
  }
}
