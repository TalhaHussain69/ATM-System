/**
 * Authentication & Registration Service
 * Manages customer registration, auto-generation of Account Numbers / Cards,
 * PIN verification, and 6-point authorization.
 */
class AuthService {
  constructor(bankInstance, storageService, activityLogService) {
    this.bank = bankInstance;
    this.storage = storageService;
    this.activityLog = activityLogService;

    this.currentCard = null;
    this.currentCustomer = null;
    this.selectedAccount = null;

    this.isAuthenticated = false;
    this.isAuthorized = false;

    this.inactivityTimer = null;
    this.INACTIVITY_TIMEOUT = 180000; // 3 minutes
  }

  saveState() {
    if (this.storage) {
      const atm = (window.atmApp && window.atmApp.atm) ? window.atmApp.atm : null;
      const adminAuth = (window.atmApp && window.atmApp.adminAuth) ? window.atmApp.adminAuth : null;
      this.storage.saveState(this.bank, atm, this.activityLog, adminAuth);
    }
  }

  // Generate Unique 12-Digit Pakistani Account Number (e.g. 1000 5823 7412)
  generateUniqueAccountNumber() {
    let accNum;
    do {
      const randDigits = Math.floor(10000000 + Math.random() * 90000000).toString();
      accNum = `1000${randDigits}`;
    } while (this.bank.getAccount(accNum));
    return accNum;
  }

  // Generate Unique Customer ID (e.g. CUS-2026-000124)
  generateUniqueCustomerId() {
    let custId;
    do {
      const randNum = Math.floor(100000 + Math.random() * 900000).toString();
      custId = `CUS-2026-${randNum}`;
    } while (this.bank.getCustomer(custId));
    return custId;
  }

  // Generate Unique 16-Digit Debit Card Number (e.g. 4532 8901 2345 5823)
  generateUniqueCardNumber() {
    let cardNum;
    do {
      const randDigits = Math.floor(100000000000 + Math.random() * 900000000000).toString();
      cardNum = `4532${randDigits}`;
    } while (this.bank.getCard(cardNum));
    return cardNum;
  }

  // Register New Customer & Account
  registerNewAccount(formData) {
    const { name, fatherName, cnic, phone, email, dob, address, city, province, accountType, initialDeposit, pin, confirmPin } = formData;

    // Field Validations
    if (!name || name.trim().length < 3) throw new Error('Please enter a valid full name.');
    if (!fatherName || fatherName.trim().length < 3) throw new Error("Please enter father's name.");
    
    // CNIC Validation: XXXXX-XXXXXXX-X
    const cnicClean = cnic.trim();
    if (!/^\d{5}-\d{7}-\d{1}$/.test(cnicClean)) {
      throw new Error('Invalid CNIC format. Format must be 12345-1234567-1');
    }

    // Mobile Validation: 03XX-XXXXXXX or 03XXXXXXXXX
    const phoneClean = phone.trim().replace(/-/g, '');
    if (!/^03\d{9}$/.test(phoneClean)) {
      throw new Error('Invalid Mobile Number. Must be a valid Pakistani mobile number (03XX-XXXXXXX)');
    }

    if (!email || !email.includes('@')) throw new Error('Please enter a valid email address.');
    if (!pin || !/^\d{4}$/.test(pin)) throw new Error('PIN must be exactly 4 digits.');
    if (pin !== confirmPin) throw new Error('PIN and confirmation PIN do not match.');

    const depositAmt = Number(initialDeposit);
    if (isNaN(depositAmt) || depositAmt < 5000) {
      throw new Error('Initial deposit must be at least Rs. 5,000.');
    }

    // Auto-Generate Customer ID, Account Number, Card Number
    const customerId = this.generateUniqueCustomerId();
    const accountNumber = this.generateUniqueAccountNumber();
    const cardNumber = this.generateUniqueCardNumber();
    const pinHash = Card.hashPIN(pin);

    // Create Customer Model
    const newCustomer = new Customer({
      id: customerId,
      name: name.trim(),
      fatherName: fatherName.trim(),
      cnic: cnicClean,
      phone: phone.trim(),
      email: email.trim(),
      dob: dob,
      address: address.trim(),
      city: city || 'Lahore',
      province: province || 'Punjab',
      accountNumbers: [accountNumber],
      cardNumbers: [cardNumber]
    });

    // Create Account Model
    const accountData = {
      id: `ACC-${accountNumber}`,
      accountNumber: accountNumber,
      balance: depositAmt,
      status: 'active',
      dailyLimit: accountType === 'Savings' ? 100000 : 250000
    };

    const newAccount = accountType === 'Savings' ? new SavingsAccount(accountData) : new CurrentAccount(accountData);

    // Create Card Model
    const newCard = new Card({
      cardNumber: cardNumber,
      pinHash: pinHash,
      status: 'active',
      failedAttempts: 0,
      expiryDate: '08/31',
      cvc: Math.floor(100 + Math.random() * 900).toString(),
      customerId: customerId,
      defaultAccountNumber: accountNumber
    });

    // Add Initial Deposit Transaction
    const initTx = new DepositTransaction({
      accountNumber: accountNumber,
      amount: depositAmt,
      balanceAfter: depositAmt,
      notes: 'Initial Account Deposit'
    });

    // Register with Bank
    this.bank.addCustomer(newCustomer);
    this.bank.addAccount(newAccount);
    this.bank.addCard(newCard);
    this.bank.addTransaction(initTx);

    // Log Activity
    if (this.activityLog) {
      this.activityLog.logActivity({
        customerId: customerId,
        customerName: newCustomer.name,
        activityType: 'ACCOUNT_CREATED',
        description: `Opened ${accountType} Account with initial deposit Rs. ${depositAmt.toLocaleString()}`,
        accountNumber: accountNumber,
        transactionId: initTx.id,
        amount: depositAmt,
        status: 'SUCCESSFUL'
      });
    }

    // Save to LocalStorage
    this.saveState();

    return {
      customer: newCustomer,
      account: newAccount,
      card: newCard
    };
  }

  // Create Additional Account for Existing Customer
  createAdditionalAccount(accountType, initialDeposit = 5000) {
    if (!this.currentCustomer) throw new Error('Customer profile not found');
    const depositAmt = Number(initialDeposit);
    if (isNaN(depositAmt) || depositAmt < 5000) {
      throw new Error('Initial deposit must be at least Rs. 5,000.');
    }

    const accountNumber = this.generateUniqueAccountNumber();
    const accountData = {
      id: `ACC-${accountNumber}`,
      accountNumber: accountNumber,
      balance: depositAmt,
      status: 'active',
      dailyLimit: accountType === 'Savings' ? 100000 : 250000
    };

    const newAccount = accountType === 'Savings' ? new SavingsAccount(accountData) : new CurrentAccount(accountData);

    this.currentCustomer.accountNumbers.push(accountNumber);
    this.bank.addAccount(newAccount);

    const initTx = new DepositTransaction({
      accountNumber: accountNumber,
      amount: depositAmt,
      balanceAfter: depositAmt,
      notes: `Initial Deposit for New ${accountType} Account`
    });
    this.bank.addTransaction(initTx);

    if (this.activityLog) {
      this.activityLog.logActivity({
        customerId: this.currentCustomer.id,
        customerName: this.currentCustomer.name,
        activityType: 'ACCOUNT_CREATED',
        description: `Opened additional ${accountType} Account`,
        accountNumber: accountNumber,
        transactionId: initTx.id,
        amount: depositAmt,
        status: 'SUCCESSFUL'
      });
    }

    this.saveState();

    return newAccount;
  }

  detectCard(cardNumber) {
    const card = this.bank.getCard(cardNumber.replace(/\s+/g, ''));
    if (!card) {
      return { success: false, reason: 'Card not found. Please verify the card number.' };
    }
    if (card.isBlocked()) {
      return { success: false, reason: 'CARD BLOCKED: Your card has been blocked due to failed PIN attempts.', blocked: true };
    }
    if (!card.isActive()) {
      return { success: false, reason: 'Card is inactive. Contact bank support.' };
    }
    this.currentCard = card;
    return { success: true, card };
  }

  authenticatePIN(inputPin) {
    if (!this.currentCard) {
      return { success: false, reason: 'No card inserted' };
    }

    const result = this.currentCard.verifyPIN(inputPin);
    if (result.success) {
      this.isAuthenticated = true;
    } else if (result.blocked) {
      if (this.activityLog) {
        this.activityLog.logActivity({
          customerId: this.currentCard.customerId || 'N/A',
          customerName: 'Customer',
          activityType: 'CARD_BLOCKED',
          description: `Card ending ${this.currentCard.cardNumber.slice(-4)} blocked due to 3 failed PIN attempts`,
          status: 'BLOCKED'
        });
      }
      this.saveState();
    }
    return result;
  }

  performAuthorization(accountNumber = null) {
    if (!this.isAuthenticated || !this.currentCard) {
      return { success: false, reason: 'Authentication required' };
    }

    if (!this.currentCard.isActive()) {
      return { success: false, reason: 'Card is invalid or inactive' };
    }

    const customer = this.bank.getCustomer(this.currentCard.customerId);
    if (!customer) {
      return { success: false, reason: 'Customer profile not found' };
    }

    const userAccounts = this.bank.getAccountsForCustomer(customer.id);
    if (!userAccounts || userAccounts.length === 0) {
      return { success: false, reason: 'No active accounts associated with this customer' };
    }

    let targetAccount = null;
    if (accountNumber) {
      targetAccount = this.bank.getAccount(accountNumber);
    } else if (this.currentCard.defaultAccountNumber) {
      targetAccount = this.bank.getAccount(this.currentCard.defaultAccountNumber);
    }
    if (!targetAccount) targetAccount = userAccounts[0];

    if (!targetAccount || !targetAccount.isActive()) {
      return { success: false, reason: 'Selected account is inactive or unavailable' };
    }

    if (!customer.accountNumbers.includes(targetAccount.accountNumber)) {
      return { success: false, reason: 'Customer is not authorized for this account' };
    }

    this.currentCustomer = customer;
    this.selectedAccount = targetAccount;
    this.isAuthorized = true;

    if (this.activityLog) {
      this.activityLog.logActivity({
        customerId: customer.id,
        customerName: customer.name,
        activityType: 'LOGIN',
        description: `Login with card ending ${this.currentCard.cardNumber.slice(-4)}`,
        accountNumber: targetAccount.accountNumber,
        status: 'SUCCESSFUL'
      });
    }

    this.saveState();
    this.startInactivityTimer();

    return {
      success: true,
      customer,
      account: targetAccount,
      allAccounts: userAccounts
    };
  }

  selectAccount(accountNumber) {
    if (!this.isAuthorized || !this.currentCustomer) return false;
    const acc = this.bank.getAccount(accountNumber);
    if (acc && this.currentCustomer.accountNumbers.includes(accountNumber) && acc.isActive()) {
      this.selectedAccount = acc;
      if (this.activityLog) {
        this.activityLog.logActivity({
          customerId: this.currentCustomer.id,
          customerName: this.currentCustomer.name,
          activityType: 'ACCOUNT_SELECTED',
          description: `Selected account ending ${accountNumber.slice(-4)}`,
          accountNumber: accountNumber,
          status: 'SUCCESSFUL'
        });
      }
      this.saveState();
      this.resetInactivityTimer();
      return true;
    }
    return false;
  }

  startInactivityTimer(onTimeout) {
    this.clearInactivityTimer();
    this.inactivityTimer = setTimeout(() => {
      if (this.currentCustomer && this.activityLog) {
        this.activityLog.logActivity({
          customerId: this.currentCustomer.id,
          customerName: this.currentCustomer.name,
          activityType: 'SESSION_TIMEOUT',
          description: 'Session timed out due to inactivity',
          status: 'EXPIRED'
        });
      }
      if (typeof onTimeout === 'function') onTimeout();
      this.logout();
    }, this.INACTIVITY_TIMEOUT);
  }

  resetInactivityTimer(onTimeout) {
    this.startInactivityTimer(onTimeout);
  }

  clearInactivityTimer() {
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
  }

  logout() {
    if (this.currentCustomer && this.activityLog) {
      this.activityLog.logActivity({
        customerId: this.currentCustomer.id,
        customerName: this.currentCustomer.name,
        activityType: 'LOGOUT',
        description: 'Logged out of ATM session',
        accountNumber: this.selectedAccount ? this.selectedAccount.accountNumber : '',
        status: 'SUCCESSFUL'
      });
    }

    this.clearInactivityTimer();
    this.currentCard = null;
    this.currentCustomer = null;
    this.selectedAccount = null;
    this.isAuthenticated = false;
    this.isAuthorized = false;
    this.saveState();
  }
}
