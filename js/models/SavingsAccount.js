/**
 * SavingsAccount - Derived Account Model
 * Enforces Savings Account rules:
 * - Minimum balance requirement Rs. 5,000
 * - Per-transaction withdrawal limit Rs. 50,000
 * - Daily withdrawal limit Rs. 100,000
 */
class SavingsAccount extends Account {
  constructor(data) {
    super({
      ...data,
      accountType: 'Savings',
      dailyLimit: data.dailyLimit || 100000
    });
    this.minBalanceRequirement = 5000;
    this.singleTxLimit = 50000;
  }

  calculateWithdrawalLimit() {
    return this.dailyLimit;
  }

  canWithdraw(amount) {
    const parentCheck = super.canWithdraw(amount);
    if (!parentCheck.allowed) return parentCheck;

    amount = Number(amount);
    if (amount > this.singleTxLimit) {
      return {
        allowed: false,
        reason: `Savings Account single transaction limit is ${Account.formatCurrency(this.singleTxLimit)}`
      };
    }

    if (this._balance - amount < this.minBalanceRequirement) {
      return { 
        allowed: false, 
        reason: `Savings Account must maintain a minimum balance of ${Account.formatCurrency(this.minBalanceRequirement)}` 
      };
    }

    return { allowed: true };
  }
}
