/**
 * Activity Log Service
 * Handles recording, retrieving, and formatting system-wide customer and admin activity logs.
 */
class ActivityLogService {
  constructor(storageService) {
    this.storage = storageService;
    this.logs = [];
  }

  setLogs(logs = []) {
    this.logs = Array.isArray(logs) ? logs : [];
  }

  logActivity({
    customerId = 'N/A',
    customerName = 'N/A',
    activityType = 'UNKNOWN',
    description = '',
    accountNumber = '',
    transactionId = '',
    amount = 0,
    status = 'SUCCESSFUL'
  }) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    const entry = {
      activityId: `ACT-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: customerId,
      customerName: customerName,
      activityType: activityType,
      description: description,
      accountNumber: accountNumber,
      transactionId: transactionId,
      amount: Number(amount) || 0,
      date: dateStr,
      time: timeStr,
      timestamp: now.toISOString(),
      status: status
    };

    this.logs.unshift(entry);
    return entry;
  }

  getAllLogs() {
    return [...this.logs];
  }

  getCustomerLogs(customerId) {
    if (!customerId) return [];
    return this.logs.filter(log => log.customerId === customerId);
  }

  getAdminLogs() {
    return this.logs.filter(log => log.customerId === 'ADMIN' || log.activityType.startsWith('ADMIN_'));
  }

  getTodayLogs() {
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    return this.logs.filter(log => log.date === todayStr);
  }

  clearLogs() {
    this.logs = [];
  }
}
