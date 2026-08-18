/**
 * Transaction Models Hierarchy
 * Core ATM Transaction Classes: Transaction -> DepositTransaction, WithdrawalTransaction, TransferTransaction
 */
class Transaction {
  constructor({ id, type, amount, date = new Date().toISOString(), accountNumber, status = 'Completed', balanceAfter = 0, notes = '' }) {
    this.id = id || `TXN-${Math.floor(100000 + Math.random() * 900000)}`;
    this.type = type; // 'Deposit' | 'Withdrawal' | 'Transfer'
    this.amount = Math.max(0, Number(amount) || 0);
    this.date = date;
    this.accountNumber = accountNumber;
    this.status = status;
    this.balanceAfter = Math.max(0, Number(balanceAfter) || 0); // Strict non-negative balanceAfter
    this.notes = notes;
  }

  getFormattedDate() {
    const d = new Date(this.date);
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      amount: this.amount,
      date: this.date,
      accountNumber: this.accountNumber,
      status: this.status,
      balanceAfter: this.balanceAfter,
      notes: this.notes
    };
  }
}

class DepositTransaction extends Transaction {
  constructor(data) {
    super({
      ...data,
      type: 'Deposit',
      notes: data.notes || 'ATM Cash Deposit'
    });
  }
}

class WithdrawalTransaction extends Transaction {
  constructor(data) {
    super({
      ...data,
      type: 'Withdrawal',
      notes: data.notes || 'ATM Cash Withdrawal'
    });
    this.denominations = data.denominations || {};
  }

  toJSON() {
    return {
      ...super.toJSON(),
      denominations: this.denominations
    };
  }
}

class TransferTransaction extends Transaction {
  constructor(data) {
    super({
      ...data,
      type: 'Transfer',
      notes: data.notes || `Transfer to account ${data.targetAccount}`
    });
    this.targetAccount = data.targetAccount;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      targetAccount: this.targetAccount
    };
  }
}
