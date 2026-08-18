/**
 * CurrentAccount - Derived Account Model
 * Enforces Current Account rules:
 * - Available balance is strictly non-negative
 * - Optional overdraft allowance kept separate from displayed available balance
 * - Daily withdrawal limit Rs. 250,000
 */
class CurrentAccount extends Account {
  constructor(data) {
    super({
      ...data,
      accountType: 'Current',
      dailyLimit: data.dailyLimit || 250000
    });
    this.overdraftLimit = 50000;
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
    // Strict non-negative available balance check for ATM application
    if (amount > this._balance) {
      return { allowed: false, reason: `Insufficient account balance. Available: ${Account.formatCurrency(this._balance)}` };
    }
    if (this.dailySpent + amount > this.calculateWithdrawalLimit()) {
      return { allowed: false, reason: 'Daily withdrawal limit exceeded for Current Account' };
    }
    return { allowed: true };
  }
}
