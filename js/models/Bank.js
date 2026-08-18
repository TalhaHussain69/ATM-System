/**
 * Bank Central Model Class
 * Holds customers, accounts, cards, transactions, and handles account-to-account transfers.
 */
class Bank {
  constructor({ name = 'Nova Bank', customers = [], accounts = [], cards = [], transactions = [] }) {
    this.name = name;
    this.customers = new Map(); // customerId -> Customer
    this.accounts = new Map();  // accountNumber -> Account
    this.cards = new Map();     // cardNumber -> Card
    this.transactions = [];

    customers.forEach(c => this.addCustomer(c));
    accounts.forEach(a => this.addAccount(a));
    cards.forEach(card => this.addCard(card));
    transactions.forEach(t => this.addTransaction(t));
  }

  addCustomer(customer) {
    const inst = customer instanceof Customer ? customer : new Customer(customer);
    this.customers.set(inst.id, inst);
  }

  addAccount(accountData) {
    let inst;
    if (accountData instanceof Account) {
      inst = accountData;
    } else if (accountData.accountType === 'Savings') {
      inst = new SavingsAccount(accountData);
    } else {
      inst = new CurrentAccount(accountData);
    }
    this.accounts.set(inst.accountNumber, inst);
  }

  addCard(cardData) {
    const inst = cardData instanceof Card ? cardData : new Card(cardData);
    this.cards.set(inst.cardNumber, inst);
  }

  addTransaction(txData) {
    let inst;
    if (txData instanceof Transaction) {
      inst = txData;
    } else if (txData.type === 'Withdrawal') {
      inst = new WithdrawalTransaction(txData);
    } else if (txData.type === 'Deposit') {
      inst = new DepositTransaction(txData);
    } else if (txData.type === 'Transfer') {
      inst = new TransferTransaction(txData);
    } else {
      inst = new Transaction(txData);
    }
    this.transactions.unshift(inst);
  }

  getCustomer(customerId) {
    return this.customers.get(customerId);
  }

  getAccount(accountNumber) {
    return this.accounts.get(accountNumber);
  }

  getCard(cardNumber) {
    return this.cards.get(cardNumber);
  }

  getAccountsForCustomer(customerId) {
    const cust = this.getCustomer(customerId);
    if (!cust) return [];
    return cust.accountNumbers.map(num => this.getAccount(num)).filter(Boolean);
  }

  getTransactionsForAccount(accountNumber) {
    return this.transactions.filter(t => t.accountNumber === accountNumber || t.targetAccount === accountNumber);
  }

  processTransfer(fromAccNum, toAccNum, amount) {
    amount = Number(amount);
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Transfer amount must be greater than zero.');
    }

    const senderAcc = this.getAccount(fromAccNum);
    const recipientAcc = this.getAccount(toAccNum);

    if (!senderAcc) throw new Error('Source account not found.');
    if (!recipientAcc) throw new Error('Recipient account not found.');
    if (fromAccNum === toAccNum) throw new Error('Sender and recipient accounts cannot be the same.');
    if (!senderAcc.isActive()) throw new Error('Source account is inactive.');
    if (!recipientAcc.isActive()) throw new Error('Recipient account is inactive.');

    // Validate sender balance strictly before touch
    const canWithdrawCheck = senderAcc.canWithdraw(amount);
    if (!canWithdrawCheck.allowed) {
      throw new Error(`Transfer failed: ${canWithdrawCheck.reason}`);
    }

    // Execute transfer safely
    senderAcc.withdraw(amount);
    recipientAcc.deposit(amount);

    // Sender Debit Transaction
    const senderTx = new TransferTransaction({
      accountNumber: fromAccNum,
      targetAccount: toAccNum,
      amount: amount,
      balanceAfter: senderAcc.balance,
      notes: `Transfer to account ${toAccNum.slice(-4)}`
    });

    // Recipient Credit Transaction
    const recipientTx = new DepositTransaction({
      accountNumber: toAccNum,
      amount: amount,
      balanceAfter: recipientAcc.balance,
      notes: `Transfer received from account ${fromAccNum.slice(-4)}`
    });

    this.addTransaction(senderTx);
    this.addTransaction(recipientTx);

    return senderTx;
  }

  toJSON() {
    return {
      name: this.name,
      customers: Array.from(this.customers.values()).map(c => c.toJSON()),
      accounts: Array.from(this.accounts.values()).map(a => a.toJSON()),
      cards: Array.from(this.cards.values()).map(c => c.toJSON()),
      transactions: this.transactions.map(t => t.toJSON())
    };
  }
}
