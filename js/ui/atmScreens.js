/**
 * ATM Screen Manager - Screen State Machine & Authentication / Registration UI Flow
 */
class ATMScreenManager {
  constructor(authService, notificationManager, onAuthSuccess) {
    this.auth = authService;
    this.notifier = notificationManager;
    this.onAuthSuccess = onAuthSuccess;

    this.enteredPin = '';

    // DOM Elements
    this.screens = {
      cardInsert: document.getElementById('screen-card-insert'),
      registration: document.getElementById('screen-registration'),
      accountCreated: document.getElementById('screen-account-created'),
      pinEntry: document.getElementById('screen-pin-entry'),
      cardBlocked: document.getElementById('screen-card-blocked'),
      authorization: document.getElementById('screen-auth-loading'),
      dashboard: document.getElementById('dashboard-app')
    };

    this.cardVisual = document.getElementById('debit-card-visual');
    this.cardStatusMsg = document.getElementById('card-status-msg');
    this.insertBtn = document.getElementById('btn-insert-card');
    this.openRegisterBtn = document.getElementById('btn-open-register');

    this.pinDots = document.querySelectorAll('.pin-dot');
    this.attemptsBadge = document.getElementById('attempts-badge');
    this.pinErrorMsg = document.getElementById('pin-error-msg');

    this.initEventListeners();
  }

  initEventListeners() {
    // Insert Card / Login Button
    if (this.insertBtn) {
      this.insertBtn.addEventListener('click', () => this.handleCardInsertion());
    }

    // Open Registration Button
    if (this.openRegisterBtn) {
      this.openRegisterBtn.addEventListener('click', () => this.showScreen('registration'));
    }

    // Cancel Registration Button
    const cancelRegBtn = document.getElementById('btn-cancel-reg');
    if (cancelRegBtn) {
      cancelRegBtn.addEventListener('click', () => this.showScreen('cardInsert'));
    }

    // Registration Form Submit
    const regForm = document.getElementById('registration-form');
    if (regForm) {
      regForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleRegistrationSubmit();
      });
    }

    // Account Created Proceed Button
    const proceedBtn = document.getElementById('btn-proceed-created');
    if (proceedBtn) {
      proceedBtn.addEventListener('click', () => {
        const lastCardNum = proceedBtn.dataset.cardNumber;
        if (lastCardNum) {
          this.auth.detectCard(lastCardNum);
          this.openPinEntryScreen();
        } else {
          this.showScreen('cardInsert');
        }
      });
    }

    // Keypad Event Listeners
    const keypadBtns = document.querySelectorAll('.keypad-btn');
    keypadBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const val = e.currentTarget.dataset.val;
        const action = e.currentTarget.dataset.action;
        if (val !== undefined) {
          this.handlePinInput(val);
        } else if (action === 'clear') {
          this.clearPinInput();
        } else if (action === 'cancel') {
          this.cancelPinEntry();
        }
      });
    });

    // Physical Keyboard Listener for PIN
    window.addEventListener('keydown', (e) => {
      if (this.screens.pinEntry && !this.screens.pinEntry.classList.contains('hidden')) {
        if (/^[0-9]$/.test(e.key)) {
          this.handlePinInput(e.key);
        } else if (e.key === 'Backspace') {
          this.popPinDigit();
        } else if (e.key === 'Escape') {
          this.cancelPinEntry();
        }
      }
    });

    // Exit Blocked Card Screen Button
    const exitBlockedBtn = document.getElementById('btn-exit-blocked');
    if (exitBlockedBtn) {
      exitBlockedBtn.addEventListener('click', () => this.showScreen('cardInsert'));
    }
  }

  showScreen(screenName) {
    Object.keys(this.screens).forEach(key => {
      if (this.screens[key]) {
        if (key === screenName) {
          this.screens[key].classList.remove('hidden');
        } else {
          this.screens[key].classList.add('hidden');
        }
      }
    });

    if (screenName === 'cardInsert') {
      this.populateCardSelectOptions();
    }
  }

  populateCardSelectOptions() {
    const cardSelect = document.getElementById('existing-card-select');
    const existingCards = Array.from(this.auth.bank.cards.values());

    if (!cardSelect) return;

    if (existingCards.length === 0) {
      cardSelect.innerHTML = '<option value="">No existing accounts found — Click "Open New Account"</option>';
      cardSelect.disabled = true;
    } else {
      cardSelect.disabled = false;
      let html = '<option value="">Select an Existing Card to Insert...</option>';
      existingCards.forEach(c => {
        const cust = this.auth.bank.getCustomer(c.customerId);
        const name = cust ? cust.name : 'Customer';
        const masked = `•••• ${c.cardNumber.slice(-4)}`;
        html += `<option value="${c.cardNumber}">${name} — Card ${masked} (${c.status})</option>`;
      });
      cardSelect.innerHTML = html;
    }
  }

  handleRegistrationSubmit() {
    const formData = {
      name: document.getElementById('reg-name').value,
      fatherName: document.getElementById('reg-father-name').value,
      cnic: document.getElementById('reg-cnic').value,
      phone: document.getElementById('reg-phone').value,
      email: document.getElementById('reg-email').value,
      dob: document.getElementById('reg-dob').value,
      address: document.getElementById('reg-address').value,
      city: document.getElementById('reg-city').value,
      province: document.getElementById('reg-province').value,
      accountType: document.querySelector('input[name="reg-acc-type"]:checked') ? document.querySelector('input[name="reg-acc-type"]:checked').value : 'Savings',
      initialDeposit: document.getElementById('reg-initial-deposit').value,
      pin: document.getElementById('reg-pin').value,
      confirmPin: document.getElementById('reg-confirm-pin').value
    };

    try {
      const res = this.auth.registerNewAccount(formData);
      this.notifier.showToast('Account Created Successfully ✓', 'success');

      // Populate Created Account Confirmation Screen
      document.getElementById('created-acc-num').textContent = res.account.accountNumber;
      document.getElementById('created-cust-id').textContent = res.customer.id;
      document.getElementById('created-acc-type').textContent = `${res.account.accountType} Account`;
      document.getElementById('created-balance').textContent = `Rs. ${res.account.balance.toLocaleString('en-US')}`;
      document.getElementById('created-card-num').textContent = `•••• •••• •••• ${res.card.cardNumber.slice(-4)}`;

      const proceedBtn = document.getElementById('btn-proceed-created');
      if (proceedBtn) proceedBtn.dataset.cardNumber = res.card.cardNumber;

      this.showScreen('accountCreated');
    } catch (err) {
      this.notifier.showToast(err.message, 'error');
    }
  }

  handleCardInsertion() {
    const cardSelect = document.getElementById('existing-card-select');
    const existingCards = Array.from(this.auth.bank.cards.values());

    let targetCardNum = null;
    if (cardSelect && cardSelect.value) {
      targetCardNum = cardSelect.value;
    } else if (existingCards.length > 0) {
      targetCardNum = existingCards[0].cardNumber;
    } else {
      this.notifier.showToast('No accounts found. Please click "Open New Account" to register.', 'warning');
      this.showScreen('registration');
      return;
    }

    this.notifier.playSound('click');
    if (this.insertBtn) this.insertBtn.disabled = true;

    if (this.cardVisual) this.cardVisual.classList.add('inserting');
    if (this.cardStatusMsg) this.cardStatusMsg.innerHTML = '<span style="color: var(--accent-orange)">Card detected ✓</span>';

    setTimeout(() => {
      if (this.cardStatusMsg) this.cardStatusMsg.innerHTML = '<span style="color: var(--text-secondary)">Reading card data...</span>';
    }, 500);

    setTimeout(() => {
      if (this.cardStatusMsg) this.cardStatusMsg.innerHTML = '<span style="color: var(--text-secondary)">Validating card...</span>';

      const cardResult = this.auth.detectCard(targetCardNum);

      if (!cardResult.success) {
        if (cardResult.blocked) {
          this.showScreen('cardBlocked');
        } else {
          this.notifier.showToast(cardResult.reason, 'error');
          this.resetCardInsertScreen();
        }
        return;
      }

      setTimeout(() => {
        this.resetCardInsertScreen();
        this.openPinEntryScreen();
      }, 600);
    }, 1100);
  }

  resetCardInsertScreen() {
    if (this.cardVisual) this.cardVisual.classList.remove('inserting');
    if (this.insertBtn) this.insertBtn.disabled = false;
    if (this.cardStatusMsg) this.cardStatusMsg.textContent = 'Please insert your debit card to continue';
  }

  openPinEntryScreen() {
    this.enteredPin = '';
    this.updatePinDisplay();
    if (this.pinErrorMsg) this.pinErrorMsg.classList.add('hidden');

    const card = this.auth.currentCard;
    if (card) {
      const cardMetaEl = document.getElementById('pin-screen-card-meta');
      if (cardMetaEl) {
        const cust = this.auth.bank.getCustomer(card.customerId);
        cardMetaEl.textContent = `${cust ? cust.name : ''} — **** **** **** ${card.cardNumber.slice(-4)}`;
      }
      this.updateAttemptsBadge(3 - card.failedAttempts);
    }

    this.showScreen('pinEntry');
  }

  handlePinInput(digit) {
    if (this.enteredPin.length < 4) {
      this.enteredPin += digit;
      this.notifier.playSound('click');
      this.updatePinDisplay();

      if (this.enteredPin.length === 4) {
        setTimeout(() => this.verifyPinSubmit(), 200);
      }
    }
  }

  popPinDigit() {
    if (this.enteredPin.length > 0) {
      this.enteredPin = this.enteredPin.slice(0, -1);
      this.notifier.playSound('click');
      this.updatePinDisplay();
    }
  }

  clearPinInput() {
    this.enteredPin = '';
    this.notifier.playSound('warning');
    this.updatePinDisplay();
  }

  cancelPinEntry() {
    this.auth.logout();
    this.notifier.showToast('CARD REMOVED: Session ended.', 'info');
    this.showScreen('cardInsert');
  }

  updatePinDisplay() {
    this.pinDots.forEach((dot, idx) => {
      if (idx < this.enteredPin.length) {
        dot.classList.add('filled');
      } else {
        dot.classList.remove('filled');
      }
    });
  }

  updateAttemptsBadge(remaining) {
    if (this.attemptsBadge) {
      this.attemptsBadge.textContent = `Attempts remaining: ${remaining}`;
    }
  }

  verifyPinSubmit() {
    const result = this.auth.authenticatePIN(this.enteredPin);

    if (result.success) {
      this.notifier.showToast('PIN Verified ✓', 'success');
      this.startAuthorizationFlow();
    } else {
      if (result.blocked) {
        this.notifier.showToast('CARD BLOCKED due to 3 failed PIN attempts.', 'error');
        this.showScreen('cardBlocked');
      } else {
        this.notifier.showToast(`Incorrect PIN. ${result.remaining} attempts remaining.`, 'error');
        if (this.pinErrorMsg) {
          this.pinErrorMsg.textContent = `Incorrect PIN. ${result.remaining} attempts remaining.`;
          this.pinErrorMsg.classList.remove('hidden');
        }
        this.updateAttemptsBadge(result.remaining);
        this.clearPinInput();
      }
    }
  }

  startAuthorizationFlow() {
    this.showScreen('authorization');

    const step1 = document.getElementById('auth-step-1');
    const step2 = document.getElementById('auth-step-2');
    const step3 = document.getElementById('auth-step-3');
    const step4 = document.getElementById('auth-step-4');

    const resetSteps = () => {
      [step1, step2, step3, step4].forEach(s => { if (s) s.className = 'auth-step-item'; });
    };

    resetSteps();
    if (step1) step1.classList.add('active');

    setTimeout(() => {
      if (step1) step1.className = 'auth-step-item done';
      if (step2) step2.className = 'auth-step-item active';

      setTimeout(() => {
        if (step2) step2.className = 'auth-step-item done';
        if (step3) step3.className = 'auth-step-item active';

        const authResult = this.auth.performAuthorization();

        setTimeout(() => {
          if (!authResult.success) {
            this.notifier.showToast(authResult.reason, 'error');
            this.cancelPinEntry();
            return;
          }

          if (step3) step3.className = 'auth-step-item done';
          if (step4) step4.className = 'auth-step-item active done';

          setTimeout(() => {
            this.showScreen('dashboard');
            if (typeof this.onAuthSuccess === 'function') {
              this.onAuthSuccess();
            }
          }, 400);
        }, 400);
      }, 400);
    }, 400);
  }
}
