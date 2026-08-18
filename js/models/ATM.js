/**
 * ATM Machine Model
 * Handles physical cash inventory, note denominations (500, 1000, 5000), and cash dispensing logic.
 */
class ATM {
  constructor({ id = 'ATM-NOVA-001', location = 'Main Branch - Downtown', cashInventory }) {
    this.id = id;
    this.location = location;
    // Default initial note counts:
    // 100 x Rs. 5000 = Rs. 500,000
    // 200 x Rs. 1000 = Rs. 200,000
    // 300 x Rs. 500  = Rs. 150,000
    // Total ATM cash = Rs. 850,000
    this.cashInventory = cashInventory || {
      5000: 100,
      1000: 200,
      500: 300
    };
  }

  getTotalCash() {
    let total = 0;
    for (const [noteStr, count] of Object.entries(this.cashInventory)) {
      total += Number(noteStr) * count;
    }
    return total;
  }

  canDispense(amount) {
    amount = Number(amount);
    if (isNaN(amount) || amount <= 0) {
      return { possible: false, reason: 'Invalid amount' };
    }
    if (amount % 500 !== 0) {
      return { possible: false, reason: 'Amount must be in multiples of Rs. 500' };
    }
    if (amount > this.getTotalCash()) {
      return { possible: false, reason: 'ATM has insufficient cash to complete this transaction.' };
    }

    const calc = this.calculateDenominations(amount);
    if (!calc.possible) {
      return { possible: false, reason: 'ATM cannot dispense the exact requested denominations with available cash notes.' };
    }

    return { possible: true, denominations: calc.denominations };
  }

  calculateDenominations(amount) {
    const tempInventory = { ...this.cashInventory };
    const result = { 5000: 0, 1000: 0, 500: 0 };
    let remaining = amount;

    const denominations = [5000, 1000, 500];

    for (const denom of denominations) {
      if (remaining <= 0) break;
      const countNeeded = Math.floor(remaining / denom);
      const countToTake = Math.min(countNeeded, tempInventory[denom] || 0);

      if (countToTake > 0) {
        result[denom] = countToTake;
        remaining -= countToTake * denom;
        tempInventory[denom] -= countToTake;
      }
    }

    if (remaining === 0) {
      return { possible: true, denominations: result };
    } else {
      return { possible: false };
    }
  }

  dispenseCash(amount) {
    const check = this.canDispense(amount);
    if (!check.possible) {
      throw new Error(check.reason);
    }

    const denoms = check.denominations;
    for (const [noteStr, count] of Object.entries(denoms)) {
      this.cashInventory[noteStr] -= count;
    }

    return denoms;
  }

  acceptDepositCash(amount) {
    amount = Number(amount);
    // Simple distribution of deposited notes
    let remaining = amount;

    if (remaining >= 5000) {
      const count = Math.floor(remaining / 5000);
      this.cashInventory[5000] += count;
      remaining -= count * 5000;
    }
    if (remaining >= 1000) {
      const count = Math.floor(remaining / 1000);
      this.cashInventory[1000] += count;
      remaining -= count * 1000;
    }
    if (remaining >= 500) {
      const count = Math.floor(remaining / 500);
      this.cashInventory[500] += count;
      remaining -= count * 500;
    }
    return this.getTotalCash();
  }

  toJSON() {
    return {
      id: this.id,
      location: this.location,
      cashInventory: this.cashInventory
    };
  }
}
