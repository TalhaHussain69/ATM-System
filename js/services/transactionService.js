/**
 * Transaction Service - Coordinates Core ATM Operations
 * Handles cash withdrawals, cash deposits, account-to-account transfers, PIN changes, and card blocking.
 */
class TransactionService {
  constructor(bankInstance, atmInstance, authService, storageService, activityLogService) {
    this.bank = bankInstance;
    this.atm = atmInstance;
    this.auth = authService;
    this.storage = storageService;
    this.activityLog = activityLogService;
  }

  saveState() {
    if (this.storage) {
      const adminAuth = (window.atmApp && window.atmApp.adminAuth) ? window.atmApp.adminAuth : null;
      this.storage.saveState(this.bank, this.atm, this.activityLog, adminAuth);
    }
  }

  executeWithdrawal(amount) {
    amount = Number(amount);
    if (!this.auth.isAuthorized || !this.auth.selectedAccount) {
      throw new Error('Customer authorization required to withdraw');
    }

    const card = this.auth.currentCard;
    if (card && card.isBlocked()) {
      throw new Error('Transaction declined: Card is blocked.');
    }

    const account = this.auth.selectedAccount;

    if (isNaN(amount) || amount <= 0) {
      throw new Error('Withdrawal amount must be greater than zero.');
    }
    if (amount < 500) {
      throw new Error('Minimum withdrawal amount is Rs. 500.');
    }
    if (amount > 50000) {
      throw new Error('Maximum single transaction limit is Rs. 50,000.');
    }
    if (amount % 500 !== 0) {
      throw new Error('Withdrawal amount must be in multiples of Rs. 500.');
    }

    // Strict balance & daily limit check
    const accountCheck = account.canWithdraw(amount);
    if (!accountCheck.allowed) {
      throw new Error(accountCheck.reason);
    }

    // ATM cash inventory check
    const atmCheck = this.atm.canDispense(amount);
    if (!atmCheck.possible) {
      throw new Error(atmCheck.reason);
    }

    const denominations = this.atm.dispenseCash(amount);
    const newBalance = account.withdraw(amount);

    const tx = new WithdrawalTransaction({
      accountNumber: account.accountNumber,
      amount: amount,
      balanceAfter: newBalance,
      denominations: denominations,
      notes: 'ATM Cash Withdrawal'
    });

    this.bank.addTransaction(tx);

    if (this.activityLog && this.auth.currentCustomer) {
      this.activityLog.logActivity({
        customerId: this.auth.currentCustomer.id,
        customerName: this.auth.currentCustomer.name,
        activityType: 'WITHDRAWAL',
        description: `Withdrew Rs. ${amount.toLocaleString()}`,
        accountNumber: account.accountNumber,
        transactionId: tx.id,
        amount: amount,
        status: 'SUCCESSFUL'
      });
    }

    this.saveState();

    return {
      success: true,
      transaction: tx,
      account: account,
      denominations: denominations,
      newBalance: newBalance
    };
  }

  executeDeposit(amount) {
    amount = Number(amount);
    if (!this.auth.isAuthorized || !this.auth.selectedAccount) {
      throw new Error('Customer authorization required to deposit');
    }

    const card = this.auth.currentCard;
    if (card && card.isBlocked()) {
      throw new Error('Transaction declined: Card is blocked.');
    }

    const account = this.auth.selectedAccount;

    if (isNaN(amount) || amount <= 0) {
      throw new Error('Deposit amount must be a positive number.');
    }

    const newBalance = account.deposit(amount);
    this.atm.acceptDepositCash(amount);

    const tx = new DepositTransaction({
      accountNumber: account.accountNumber,
      amount: amount,
      balanceAfter: newBalance,
      notes: 'ATM Cash Deposit'
    });

    this.bank.addTransaction(tx);

    if (this.activityLog && this.auth.currentCustomer) {
      this.activityLog.logActivity({
        customerId: this.auth.currentCustomer.id,
        customerName: this.auth.currentCustomer.name,
        activityType: 'DEPOSIT',
        description: `Deposited Rs. ${amount.toLocaleString()}`,
        accountNumber: account.accountNumber,
        transactionId: tx.id,
        amount: amount,
        status: 'SUCCESSFUL'
      });
    }

    this.saveState();

    return {
      success: true,
      transaction: tx,
      account: account,
      newBalance: newBalance
    };
  }

  executeTransfer(targetAccountNumber, amount) {
    amount = Number(amount);
    if (!this.auth.isAuthorized || !this.auth.selectedAccount) {
      throw new Error('Customer authorization required to perform transfer');
    }

    const card = this.auth.currentCard;
    if (card && card.isBlocked()) {
      throw new Error('Transaction declined: Card is blocked.');
    }

    const fromAccount = this.auth.selectedAccount;
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Transfer amount must be greater than zero.');
    }

    const tx = this.bank.processTransfer(fromAccount.accountNumber, targetAccountNumber, amount);

    if (this.activityLog && this.auth.currentCustomer) {
      this.activityLog.logActivity({
        customerId: this.auth.currentCustomer.id,
        customerName: this.auth.currentCustomer.name,
        activityType: 'TRANSFER',
        description: `Transferred Rs. ${amount.toLocaleString()} to account ${targetAccountNumber.slice(-4)}`,
        accountNumber: fromAccount.accountNumber,
        transactionId: tx.id,
        amount: amount,
        status: 'SUCCESSFUL'
      });
    }

    this.saveState();

    return {
      success: true,
      transaction: tx,
      account: fromAccount,
      newBalance: fromAccount.balance
    };
  }

  updateCustomerProfile(data) {
    const cust = this.auth.currentCustomer;
    if (!cust) throw new Error('No active customer session');

    if (data.email) cust.email = data.email.trim();
    if (data.phone) cust.phone = data.phone.trim();
    if (data.address) cust.address = data.address.trim();
    if (data.city) cust.city = data.city;
    if (data.province) cust.province = data.province;
    if (data.profileImage !== undefined) cust.profileImage = data.profileImage;

    if (this.activityLog) {
      this.activityLog.logActivity({
        customerId: cust.id,
        customerName: cust.name,
        activityType: 'PROFILE_UPDATED',
        description: 'Updated customer profile information',
        status: 'SUCCESSFUL'
      });
    }

    this.saveState();
    return cust;
  }

  changePIN(currentPin, newPin) {
    if (!this.auth.currentCard) throw new Error('No card inserted');
    this.auth.currentCard.changePIN(currentPin, newPin);

    if (this.activityLog && this.auth.currentCustomer) {
      this.activityLog.logActivity({
        customerId: this.auth.currentCustomer.id,
        customerName: this.auth.currentCustomer.name,
        activityType: 'PIN_CHANGED',
        description: 'ATM Card PIN was changed',
        accountNumber: this.auth.selectedAccount ? this.auth.selectedAccount.accountNumber : '',
        status: 'SUCCESSFUL'
      });
    }

    this.saveState();
    return true;
  }

  toggleCardBlock() {
    if (!this.auth.currentCard) return false;
    const isNowBlocked = !this.auth.currentCard.isBlocked();
    if (this.auth.currentCard.isBlocked()) {
      this.auth.currentCard.unblockCard();
    } else {
      this.auth.currentCard.blockCard();
    }

    if (this.activityLog && this.auth.currentCustomer) {
      this.activityLog.logActivity({
        customerId: this.auth.currentCustomer.id,
        customerName: this.auth.currentCustomer.name,
        activityType: isNowBlocked ? 'CARD_BLOCKED' : 'CARD_UNBLOCKED',
        description: `Card ending ${this.auth.currentCard.cardNumber.slice(-4)} was ${isNowBlocked ? 'blocked' : 'unblocked'}`,
        status: isNowBlocked ? 'BLOCKED' : 'ACTIVE'
      });
    }

    this.saveState();
    return this.auth.currentCard.status;
  }
}
