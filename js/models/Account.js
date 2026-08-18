/**
 * Account - Abstract Base Model Class for Bank Accounts
 * Strictly enforces non-negative balance rules.
 */
class Account {
  constructor({ id, accountNumber, accountType, balance = 0, status = 'active', dailyLimit = 100000, dailySpent = 0 }) {
    this.id = id;
    this.accountNumber = accountNumber;
    this.accountType = accountType; // 'Savings' | 'Current'
    this._balance = Math.max(0, Number(balance) || 0); // Strict non-negative initialization
    this._status = status;
    this.dailyLimit = Number(dailyLimit);
    this.dailySpent = Number(dailySpent);
    this.createdAt = new Date().toISOString();
  }

  // Centralized Currency Formatting Helper
  static formatCurrency(amount) {
    const val = Math.max(0, Number(amount) || 0);
    return `Rs. ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  get balance() {
    return Math.max(0, this._balance);
  }

  get status() {
    return this._status;
  }

  isActive() {
    return this._status === 'active';
  }

  setStatus(newStatus) {
    if (['active', 'blocked', 'inactive'].includes(newStatus)) {
      this._status = newStatus;
    }
  }

  calculateWithdrawalLimit() {
    return this.dailyLimit;
  }

  canWithdraw(amount) {
    amount = Number(amount);
    if (!this.isActive()) {
      return { allowed: false, reason: 'Account is not active' };
    }
    if (isNaN(amount) || amount <= 0) {
      return { allowed: false, reason: 'Invalid withdrawal amount' };
    }
    if (amount > this._balance) {
      return { allowed: false, reason: `Insufficient account balance. Available: ${Account.formatCurrency(this._balance)}` };
    }
    const maxDaily = this.calculateWithdrawalLimit();
    if (this.dailySpent + amount > maxDaily) {
      const remainingLimit = Math.max(0, maxDaily - this.dailySpent);
      return { 
        allowed: false, 
        reason: `Daily withdrawal limit exceeded. Remaining limit: ${Account.formatCurrency(remainingLimit)}` 
      };
    }
    return { allowed: true };
  }

  withdraw(amount) {
    const check = this.canWithdraw(amount);
    if (!check.allowed) {
      throw new Error(check.reason);
    }
    amount = Number(amount);
    if (this._balance - amount < 0) {
      throw new Error('Transaction declined: Insufficient funds.');
    }
    this._balance = Math.max(0, this._balance - amount);
    this.dailySpent += amount;
    return this._balance;
  }

  deposit(amount) {
    if (!this.isActive()) {
      throw new Error('Account is not active');
    }
    amount = Number(amount);
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Deposit amount must be positive');
    }
    this._balance += amount;
    return this._balance;
  }

  resetDailySpent() {
    this.dailySpent = 0;
  }

  toJSON() {
    return {
      id: this.id,
      accountNumber: this.accountNumber,
      accountType: this.accountType,
      balance: this.balance,
      status: this._status,
      dailyLimit: this.dailyLimit,
      dailySpent: this.dailySpent,
      createdAt: this.createdAt
    };
  }
}
