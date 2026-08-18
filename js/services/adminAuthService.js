/**
 * Admin Authentication Service
 * Manages single-owner admin setup, login verification, SHA-256 password hashing,
 * admin session lifecycle, and inactivity timeout.
 */
class AdminAuthService {
  constructor(storageService, activityLogService) {
    this.storage = storageService;
    this.activityLog = activityLogService;
    this.adminConfig = null;

    this.isAdminAuthenticated = false;
    this.adminSessionStart = null;
    this.inactivityTimer = null;
    this.INACTIVITY_TIMEOUT = 300000; // 5 minutes inactivity timeout
  }

  setAdminConfig(config) {
    this.adminConfig = config || null;
  }

  hasAdminAccount() {
    return Boolean(this.adminConfig && this.adminConfig.passwordHash);
  }

  // SHA-256 Client-side Password Hashing
  async hashPassword(password) {
    if (!password) return '';
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(`NOVA_BANK_ADMIN_SALT_v1_${password}`);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      // Fallback hash implementation if crypto.subtle is unavailable
      let hash = 0;
      const str = `SALT_${password}_NOVA`;
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0;
      }
      return 'HASH_FB_' + Math.abs(hash).toString(16);
    }
  }

  async setupAdminPassword(password, confirmPassword) {
    if (this.hasAdminAccount()) {
      throw new Error('Admin setup has already been completed.');
    }
    if (!password || password.length < 6) {
      throw new Error('Admin password must be at least 6 characters long.');
    }
    if (password !== confirmPassword) {
      throw new Error('Passwords do not match.');
    }

    const passwordHash = await this.hashPassword(password);
    const now = new Date().toISOString();

    this.adminConfig = {
      role: 'System Owner',
      identity: 'SYSTEM OWNER',
      passwordHash: passwordHash,
      createdAt: now,
      lastLogin: null
    };

    if (this.activityLog) {
      this.activityLog.logActivity({
        customerId: 'ADMIN',
        customerName: 'System Owner',
        activityType: 'ADMIN_SETUP',
        description: 'First-time admin credentials created',
        status: 'SUCCESSFUL'
      });
    }

    return true;
  }

  async authenticateAdmin(inputPassword) {
    if (!this.hasAdminAccount()) {
      return { success: false, reason: 'Admin account not found. Setup required.' };
    }

    const inputHash = await this.hashPassword(inputPassword);
    if (inputHash === this.adminConfig.passwordHash) {
      this.isAdminAuthenticated = true;
      this.adminSessionStart = new Date().toISOString();
      this.adminConfig.lastLogin = this.adminSessionStart;

      if (this.activityLog) {
        this.activityLog.logActivity({
          customerId: 'ADMIN',
          customerName: 'System Owner',
          activityType: 'ADMIN_LOGIN',
          description: 'Admin logged in to Control Center',
          status: 'SUCCESSFUL'
        });
      }

      this.startInactivityTimer();
      return { success: true };
    } else {
      if (this.activityLog) {
        this.activityLog.logActivity({
          customerId: 'ADMIN',
          customerName: 'System Owner',
          activityType: 'ADMIN_LOGIN_FAILED',
          description: 'Invalid admin password attempt',
          status: 'FAILED'
        });
      }
      return { success: false, reason: 'Invalid admin password.' };
    }
  }

  async changeAdminPassword(currentPassword, newPassword, confirmPassword) {
    if (!this.isAdminAuthenticated) {
      throw new Error('Admin authorization required.');
    }
    if (!currentPassword || !newPassword) {
      throw new Error('All password fields are required.');
    }

    const currentHash = await this.hashPassword(currentPassword);
    if (currentHash !== this.adminConfig.passwordHash) {
      throw new Error('Current admin password is incorrect.');
    }

    if (newPassword.length < 6) {
      throw new Error('New admin password must be at least 6 characters long.');
    }
    if (newPassword !== confirmPassword) {
      throw new Error('New password and confirmation do not match.');
    }
    if (currentPassword === newPassword) {
      throw new Error('New password must be different from current password.');
    }

    this.adminConfig.passwordHash = await this.hashPassword(newPassword);

    if (this.activityLog) {
      this.activityLog.logActivity({
        customerId: 'ADMIN',
        customerName: 'System Owner',
        activityType: 'ADMIN_PASSWORD_CHANGED',
        description: 'Admin password successfully updated',
        status: 'SUCCESSFUL'
      });
    }

    return true;
  }

  startInactivityTimer(onTimeout) {
    this.clearInactivityTimer();
    this.inactivityTimer = setTimeout(() => {
      if (typeof onTimeout === 'function') onTimeout();
      this.logoutAdmin();
    }, this.INACTIVITY_TIMEOUT);
  }

  resetInactivityTimer(onTimeout) {
    if (this.isAdminAuthenticated) {
      this.startInactivityTimer(onTimeout);
    }
  }

  clearInactivityTimer() {
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
  }

  logoutAdmin() {
    if (this.isAdminAuthenticated && this.activityLog) {
      this.activityLog.logActivity({
        customerId: 'ADMIN',
        customerName: 'System Owner',
        activityType: 'ADMIN_LOGOUT',
        description: 'Admin logged out of Control Center',
        status: 'SUCCESSFUL'
      });
    }

    this.clearInactivityTimer();
    this.isAdminAuthenticated = false;
    this.adminSessionStart = null;
  }

  getAdminInfo() {
    if (!this.adminConfig) return null;
    return {
      role: 'System Owner',
      identity: 'SYSTEM OWNER',
      createdAt: this.adminConfig.createdAt,
      lastLogin: this.adminConfig.lastLogin
    };
  }
}
