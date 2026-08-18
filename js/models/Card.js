/**
 * Card Model Class
 * Handles card status, PIN verification, attempt counting, and card blocking.
 */
class Card {
  constructor({ cardNumber, pinHash, status = 'active', failedAttempts = 0, expiryDate = '08/28', cvc = '892', customerId, defaultAccountNumber }) {
    this.cardNumber = cardNumber;
    this.pinHash = pinHash || Card.hashPIN('1234');
    this._status = status;
    this.failedAttempts = Number(failedAttempts);
    this.expiryDate = expiryDate;
    this.cvc = cvc;
    this.customerId = customerId;
    this.defaultAccountNumber = defaultAccountNumber;
  }

  // Simple demo-safe hashing for PIN storage in accordance with security requirement 20
  static hashPIN(pin) {
    if (!pin || pin.length !== 4) return '';
    let hash = 0;
    for (let i = 0; i < pin.length; i++) {
      const char = pin.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return 'NOVA_' + Math.abs(hash).toString(16);
  }

  get status() {
    return this._status;
  }

  isActive() {
    return this._status === 'active';
  }

  isBlocked() {
    return this._status === 'blocked';
  }

  blockCard() {
    this._status = 'blocked';
  }

  unblockCard() {
    this._status = 'active';
    this.failedAttempts = 0;
  }

  verifyPIN(inputPin) {
    if (this.isBlocked()) {
      return { success: false, reason: 'Card is blocked' };
    }

    const inputHash = Card.hashPIN(inputPin);
    if (inputHash === this.pinHash) {
      this.resetFailedAttempts();
      return { success: true };
    } else {
      const remaining = this.incrementFailedAttempts();
      if (remaining <= 0) {
        this.blockCard();
        return { success: false, reason: 'Card blocked due to 3 failed PIN attempts', remaining: 0, blocked: true };
      }
      return { success: false, reason: 'Incorrect PIN', remaining, blocked: false };
    }
  }

  incrementFailedAttempts() {
    this.failedAttempts += 1;
    const maxAttempts = 3;
    const remaining = maxAttempts - this.failedAttempts;
    if (remaining <= 0) {
      this.blockCard();
    }
    return Math.max(0, remaining);
  }

  resetFailedAttempts() {
    this.failedAttempts = 0;
  }

  changePIN(currentPin, newPin) {
    if (!this.verifyPIN(currentPin).success) {
      throw new Error('Current PIN is incorrect');
    }
    if (!/^\d{4}$/.test(newPin)) {
      throw new Error('New PIN must be exactly 4 digits');
    }
    if (currentPin === newPin) {
      throw new Error('New PIN cannot be the same as the current PIN');
    }

    this.pinHash = Card.hashPIN(newPin);
    this.resetFailedAttempts();
    return true;
  }

  getMaskedNumber() {
    const clean = this.cardNumber.replace(/\s+/g, '');
    if (clean.length < 4) return this.cardNumber;
    const last4 = clean.slice(-4);
    return `•••• •••• •••• ${last4}`;
  }

  toJSON() {
    return {
      cardNumber: this.cardNumber,
      pinHash: this.pinHash,
      status: this._status,
      failedAttempts: this.failedAttempts,
      expiryDate: this.expiryDate,
      cvc: this.cvc,
      customerId: this.customerId,
      defaultAccountNumber: this.defaultAccountNumber
    };
  }
}
