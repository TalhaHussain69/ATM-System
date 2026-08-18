/**
 * Beneficiary Model Class
 * Represents a saved payee for quick inter-account and interbank transfers.
 */
class Beneficiary {
  constructor({ id, name, accountNumber, bankName = 'Nova Bank', nickname = '', customerId }) {
    this.id = id || `BEN-${Math.floor(100000 + Math.random() * 900000)}`;
    this.name = name;
    this.accountNumber = accountNumber;
    this.bankName = bankName;
    this.nickname = nickname || name;
    this.customerId = customerId;
    this.createdAt = new Date().toISOString();
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      accountNumber: this.accountNumber,
      bankName: this.bankName,
      nickname: this.nickname,
      customerId: this.customerId,
      createdAt: this.createdAt
    };
  }
}
