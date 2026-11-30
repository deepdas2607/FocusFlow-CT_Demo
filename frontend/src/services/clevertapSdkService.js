// ============================================================================
// FILE: frontend/src/services/clevertapSdkService.js
// PURPOSE: Full CleverTap Web SDK integration adapted from focusflow_int/web/
// and the Web SDK Quick Start Guide, Web User Profiles, and Web User Events guides.
// Supports: init, account token, region (eu1), spa, onUserLogin, profile.push,
// event.push, Charged special event, getLocation, handleIncrement/DecrementValue,
// setLogLevel, sessionStorage['WZRK_D'], and setOffline.
// ============================================================================

// Canonical event names adapted from integrations/focusflow_int/web/events.ts
export const CLEVERTAP_EVENTS = {
  APP_LAUNCHED: 'Web App Launched', // Renamed from 'App Launched' to avoid CleverTap Error 513 (restricted system event)
  USER_REGISTERED: 'User Registered',
  USER_LOGGED_IN: 'User Logged In',
  USER_LOGGED_OUT: 'User Logged Out',
  DASHBOARD_VIEWED: 'Dashboard Viewed',
  DASHBOARD_REFRESH: 'dashboard refresh',
  DASHBOARD_REFRESH_TITLE: 'Dashboard Refresh',
  PROGRESS_VIEWED: 'Progress Viewed',
  PROFILE_VIEWED: 'Profile Viewed',
  SETTINGS_UPDATED: 'Settings Updated',
  TASK_CREATED: 'Task Created',
  TASK_COMPLETED: 'Task Completed',
  TASK_DELETED: 'Task Deleted',
  FOCUS_SESSION_STARTED: 'Focus Session Started',
  FOCUS_SESSION_COMPLETED: 'Focus Session Completed',
  FOCUS_SESSION_ABANDONED: 'Focus Session Abandoned',
  CHARGED: 'Charged',
  LOCATION_UPDATED: 'Location Updated',
  CONSENT_UPDATED: 'Consent Updated'
};

// Default SDK credentials (Account ID: K57-R8W-597Z, Token: 0b2-a53, Region: global -> eu1)
export const defaultCleverTapConfig = {
  accountId: process.env.NEXT_PUBLIC_CLEVERTAP_ACCOUNT_ID || 'K57-R8W-597Z',
  token: process.env.NEXT_PUBLIC_CLEVERTAP_TOKEN || '0b2-a53',
  region: process.env.NEXT_PUBLIC_CLEVERTAP_REGION || 'eu1',
  targetDomain: process.env.NEXT_PUBLIC_CLEVERTAP_TARGET_DOMAIN || '',
  logLevel: 4, // 0: off, 1: errors, 2: info + errors, 3: all logs, 4: debug + PE syncVariables
  spa: true,
  dismissSpamControl: true, // Web SDK v2.0+ default: true. Set false to restrict repeat notifications per session.
  optOut: false,
  useIP: false,
  isOffline: false,
  wzrkDebug: true
};

// Secondary dashboard instance credentials for simultaneous multi-dashboard tracking (Web SDK v3.0.0+)
export const secondaryCleverTapConfig = {
  accountId: process.env.NEXT_PUBLIC_CLEVERTAP_SECONDARY_ACCOUNT_ID || '587-878-Z97Z',
  token: process.env.NEXT_PUBLIC_CLEVERTAP_SECONDARY_TOKEN || 'bab-ab5',
  region: process.env.NEXT_PUBLIC_CLEVERTAP_SECONDARY_REGION || 'eu1',
  targetDomain: process.env.NEXT_PUBLIC_CLEVERTAP_SECONDARY_TARGET_DOMAIN || ''
};

let secondaryCleverTapInstance = null;

// Safely loads the clevertap-web-sdk package in the browser (avoids Next.js SSR crashes)
export function getCleverTapInstance() {
  if (typeof window === 'undefined') return null;

  if (window.__clevertapSdkModule) return window.__clevertapSdkModule;
  if (window.clevertap) {
    window.__clevertapSdkModule = window.clevertap;
    return window.clevertap;
  }

  try {
    if (typeof require === 'function') {
      const sdkModule = require('clevertap-web-sdk');
      const clevertap = sdkModule.default || sdkModule;
      window.__clevertapSdkModule = clevertap;
      window.clevertap = clevertap;
      return clevertap;
    }
  } catch {
    // Graceful fallback if require is not available or module resolution fails
  }

  return window.clevertap || null;
}

// Returns the secondary CleverTap Web SDK instance (e.g., window.clevertap_587_878_Z97Z) if initialized
export function getSecondaryCleverTapInstance() {
  if (typeof window === 'undefined') return null;
  if (secondaryCleverTapInstance) return secondaryCleverTapInstance;
  const globalKey = `clevertap_${secondaryCleverTapConfig.accountId.replace(/-/g, '_')}`;
  return window[globalKey] || null;
}

// Runs a callback on the primary instance and any initialized secondary instance
function forEachCleverTapInstance(fn) {
  const primary = getCleverTapInstance();
  const secondary = getSecondaryCleverTapInstance();
  if (primary) fn(primary, false);
  if (secondary && secondary !== primary) fn(secondary, true);
}

// 1. INITIALIZE SDK (clevertap.init + secondary createInstance + spa + dismissSpamControl + privacy + setLogLevel)
export function initializeCleverTapSdk(customConfig = {}) {
  const clevertap = getCleverTapInstance();
  const config = { ...defaultCleverTapConfig, ...customConfig };

  if (!clevertap) {
    return { status: 'SSR_SKIPPED', config };
  }

  try {
    // Enable Single Page Application (SPA) mode
    clevertap.spa = Boolean(config.spa);

    // Set Dismiss Spam Control flag (default true in Web SDK v2.0+)
    try {
      clevertap.dismissSpamControl = Boolean(config.dismissSpamControl ?? true);
    } catch {
      // Safe fallback if property is read-only
    }

    // Push initial privacy flags
    clevertap.privacy.push({ optOut: Boolean(config.optOut) });
    clevertap.privacy.push({ useIP: Boolean(config.useIP) });

    const targetDomainParam =
      config.targetDomain && config.targetDomain.trim() !== ''
        ? config.targetDomain.trim()
        : undefined;
    const tokenParam =
      config.token && config.token.trim() !== '' ? config.token.trim() : undefined;

    // Initialize with Account ID, Region, Target Domain, and Project Token
    // SDK init signature: init(accountId, region, targetDomain, token)
    clevertap.init(config.accountId, config.region, targetDomainParam, tokenParam);

    // If legacy array-based clevertap.account exists (HTML script snippet), push to it safely
    if (Array.isArray(clevertap.account)) {
      clevertap.account.push(
        { id: config.accountId, token: config.token },
        config.region,
        targetDomainParam
      );
    }

    // Do not enable enableFetchApi as CleverTap endpoint returns script ($WZRK_WR), which crashes JSON.parse in handleFetchResponse

    // Set SDK console log level (0 = off, 1 = errors, 2 = info, 3 = all logs, 4 = debug + PE sync)
    if (typeof clevertap.setLogLevel === 'function') {
      clevertap.setLogLevel(Number(config.logLevel ?? 4));
    }

    // Initialize secondary dashboard instance (587-878-Z97Z) if distinct from primary
    const secId = customConfig.secondaryAccountId || secondaryCleverTapConfig.accountId;
    const secToken = customConfig.secondaryToken || secondaryCleverTapConfig.token;
    const secRegion = customConfig.secondaryRegion || secondaryCleverTapConfig.region;
    const secDomain = (customConfig.secondaryTargetDomain ?? secondaryCleverTapConfig.targetDomain)?.trim() || undefined;
    let activeSecondaryId = null;

    if (
      secId &&
      secId !== config.accountId &&
      clevertap.CleverTap &&
      typeof clevertap.CleverTap.createInstance === 'function'
    ) {
      const existingSecondary = getSecondaryCleverTapInstance();
      const ct2 =
        existingSecondary ||
        clevertap.CleverTap.createInstance({
          accountId: secId,
          region: secRegion,
          ...(secDomain ? { targetDomain: secDomain } : {}),
          ...(secToken ? { token: secToken } : {})
        });
      if (ct2) {
        if (!existingSecondary) {
          ct2.init();
          ct2.privacy.push({ optOut: Boolean(config.optOut) });
          ct2.privacy.push({ useIP: Boolean(config.useIP) });
          ct2.enablePersonalization = true;
        }
        if (typeof ct2.setLogLevel === 'function') {
          ct2.setLogLevel(Number(config.logLevel ?? 4));
        }
        secondaryCleverTapInstance = ct2;
        activeSecondaryId = secId;
      }
    }

    // Enable verbose browser console debugging
    if (config.wzrkDebug && typeof window !== 'undefined') {
      window.sessionStorage['WZRK_D'] = '';
    } else if (typeof window !== 'undefined') {
      delete window.sessionStorage['WZRK_D'];
    }

    console.log(
      `[CleverTap Web SDK] Initialized with Account ID: ${config.accountId}, Region: ${config.region}, Token: ${config.token}${activeSecondaryId ? ` | Secondary: ${activeSecondaryId}` : ''}`
    );

    return {
      method: 'clevertap.init + CleverTap.createInstance (multi-instance)',
      accountId: config.accountId,
      secondaryAccountId: activeSecondaryId,
      token: config.token || '(not set)',
      region: config.region,
      targetDomain: config.targetDomain || 'clevertap-prod.com (default)',
      spa: clevertap.spa,
      dismissSpamControl: Boolean(clevertap.dismissSpamControl ?? config.dismissSpamControl ?? true),
      logLevel: Number(config.logLevel ?? 3),
      wzrkDebug: Boolean(config.wzrkDebug),
      privacy: { optOut: Boolean(config.optOut), useIP: Boolean(config.useIP) }
    };
  } catch (error) {
    console.warn('[CleverTap Web SDK] Initialization warning:', error);
    return { method: 'clevertap.init', error: error.message };
  }
}

// Helper to safely format Date values into ISO string without crashing if mutated
function toSafeIsoString(val, fallback = '1998-05-14T00:00:00.000Z') {
  if (!val) return fallback;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? fallback : val.toISOString();
  }
  if (typeof val === 'string') {
    if (val.startsWith('$D_')) {
      const sec = parseInt(val.replace('$D_', ''), 10);
      return !isNaN(sec) ? new Date(sec * 1000).toISOString() : val;
    }
    const parsed = new Date(val);
    return isNaN(parsed.getTime()) ? val : parsed.toISOString();
  }
  if (typeof val === 'number') {
    return new Date(val).toISOString();
  }
  return String(val);
}

// 2. IDENTIFY USER ON LOGIN / REGISTER (clevertap.onUserLogin.push)
export function sendCleverTapUserLogin(user, dashboardStats = {}) {
  const clevertap = getCleverTapInstance();

  const rawDob = user.dob ? new Date(user.dob) : new Date('1998-05-14');
  const validDob = rawDob instanceof Date && !isNaN(rawDob.getTime()) ? rawDob : new Date('1998-05-14');
  const dobIso = validDob.toISOString();

  const userEmail = (user.email || 'elena.vance@focusflow.app').trim().toLowerCase();
  const userName = user.name || 'Elena Vance';
  const userId = user.id || 'usr_elena_vance';

  const sitePayload = {
    Site: {
      Name: userName,
      // Setting Identity to userEmail ensures Find People in CleverTap finds Elena whether searching by Email or Identity
      Identity: userEmail,
      'User ID': String(userId),
      Email: userEmail,
      Phone: user.phone || '+14155552671',
      Gender: user.gender || 'F',
      DOB: validDob,
      Occupation: user.occupation || 'Senior Product Designer',
      'Focus Goal': user.focusGoal || 'Deep Work',
      'Customer Type': user.isPro ? 'Pro Member' : 'Standard Member',
      'Total Focus Minutes': dashboardStats.totalFocusMinutes ?? 0,
      'Total Sessions Completed': dashboardStats.totalFocusSessionsCompleted ?? 0,
      'Total Tasks Completed': dashboardStats.totalTasksCompleted ?? 0,
      'Current Streak': dashboardStats.currentStreak ?? 0,
      'MSG-email': Boolean(user.preferences?.marketingConsent ?? true),
      'MSG-push': Boolean(user.preferences?.notificationsEnabled ?? true),
      'MSG-sms': true,
      'MSG-whatsapp': true,
      'category-resubscribe': { email: ['Productivity Tips', 'Weekly Digest'] },
      'category-unsubscribe': { email: ['Promotions'] }
    }
  };

  forEachCleverTapInstance((ct) => {
    try {
      // Pass a fresh clone per instance because CleverTap SDK mutates Site/Date objects in place
      ct.onUserLogin.push({
        Site: {
          ...sitePayload.Site,
          DOB: new Date(validDob.getTime()),
          'category-resubscribe': { email: [...sitePayload.Site['category-resubscribe'].email] },
          'category-unsubscribe': { email: [...sitePayload.Site['category-unsubscribe'].email] }
        }
      });
    } catch (error) {
      console.warn('[CleverTap Web SDK] onUserLogin error:', error);
    }
  });
  console.log('[CleverTap Web SDK] onUserLogin pushed for:', userEmail);

  return {
    method: 'clevertap.onUserLogin.push',
    payload: {
      Site: {
        ...sitePayload.Site,
        DOB: dobIso
      }
    }
  };
}

// 3. UPDATE USER PROFILE ATTRIBUTES (clevertap.profile.push)
export function sendCleverTapProfileUpdate(user, dashboardStats = {}) {
  const clevertap = getCleverTapInstance();

  const rawDob = user.dob ? new Date(user.dob) : new Date('1998-05-14');
  const validDob = rawDob instanceof Date && !isNaN(rawDob.getTime()) ? rawDob : new Date('1998-05-14');
  const dobIso = validDob.toISOString();
  const lastActiveDate = new Date();
  const lastActiveIso = lastActiveDate.toISOString();

  const userEmail = (user.email || 'elena.vance@focusflow.app').trim().toLowerCase();
  const userName = user.name || 'Elena Vance';
  const userId = user.id || 'usr_elena_vance';

  const sitePayload = {
    Site: {
      Name: userName,
      Identity: userEmail,
      'User ID': String(userId),
      Email: userEmail,
      Phone: user.phone || '+14155552671',
      DOB: validDob,
      Occupation: user.occupation || 'Senior Product Designer',
      'Focus Goal': user.focusGoal || 'Deep Work',
      'Customer Type': user.isPro ? 'Pro Member' : 'Standard Member',
      'Notifications Enabled': Boolean(user.preferences?.notificationsEnabled ?? true),
      'Productivity Reminders': Boolean(user.preferences?.productivityReminders ?? true),
      'Session Reminders': Boolean(user.preferences?.sessionReminders ?? true),
      'Weekly Summary': Boolean(user.preferences?.weeklySummary ?? true),
      'Total Focus Minutes': dashboardStats.totalFocusMinutes ?? 0,
      'Total Sessions Completed': dashboardStats.totalFocusSessionsCompleted ?? 0,
      'Total Tasks Completed': dashboardStats.totalTasksCompleted ?? 0,
      'Current Streak': dashboardStats.currentStreak ?? 0,
      'MSG-email': Boolean(user.preferences?.marketingConsent ?? true),
      'MSG-push': Boolean(user.preferences?.notificationsEnabled ?? true),
      'Last Active Date': lastActiveDate
    }
  };

  forEachCleverTapInstance((ct) => {
    try {
      // Pass a fresh clone per instance because CleverTap SDK mutates Site/Date objects in place
      ct.profile.push({
        Site: {
          ...sitePayload.Site,
          DOB: new Date(validDob.getTime()),
          'Last Active Date': new Date(lastActiveDate.getTime())
        }
      });
    } catch (error) {
      console.warn('[CleverTap Web SDK] profile.push error:', error);
    }
  });
  console.log('[CleverTap Web SDK] profile.push pushed for:', userEmail);

  return {
    method: 'clevertap.profile.push',
    payload: {
      Site: {
        ...sitePayload.Site,
        DOB: dobIso,
        'Last Active Date': lastActiveIso
      }
    }
  };
}

// 4. SET USER LOCATION (clevertap.getLocation(lat, lng))
export function sendCleverTapLocation(lat = null, lng = null) {
  let result = {};

  forEachCleverTapInstance((ct) => {
    if (typeof ct.getLocation === 'function') {
      try {
        if (lat !== null && lng !== null) {
          ct.getLocation(Number(lat), Number(lng));
          result = { mode: 'manual', latitude: Number(lat), longitude: Number(lng) };
        } else {
          ct.getLocation();
          result = { mode: 'auto-geolocation' };
        }
      } catch (error) {
        console.warn('[CleverTap Web SDK] getLocation error:', error);
        result = { error: error.message };
      }
    }
  });

  return {
    method: lat !== null ? `clevertap.getLocation(${lat}, ${lng})` : 'clevertap.getLocation()',
    details: result
  };
}

// 5. INCREMENT / DECREMENT NUMERIC PROFILE PROPERTIES
export function incrementCleverTapProfileProperty(propName, propValue = 1) {
  const numericValue = Number(propValue) || 1;

  forEachCleverTapInstance((ct) => {
    if (typeof ct.handleIncrementValue === 'function') {
      try {
        ct.handleIncrementValue(propName, numericValue);
      } catch (error) {
        console.warn('[CleverTap Web SDK] handleIncrementValue error:', error);
      }
    }
  });

  return {
    method: `clevertap.handleIncrementValue("${propName}", ${numericValue})`,
    property: propName,
    incrementBy: numericValue
  };
}

export function decrementCleverTapProfileProperty(propName, propValue = 1) {
  const numericValue = Number(propValue) || 1;

  forEachCleverTapInstance((ct) => {
    if (typeof ct.handleDecrementValue === 'function') {
      try {
        ct.handleDecrementValue(propName, numericValue);
      } catch (error) {
        console.warn('[CleverTap Web SDK] handleDecrementValue error:', error);
      }
    }
  });

  return {
    method: `clevertap.handleDecrementValue("${propName}", ${numericValue})`,
    property: propName,
    decrementBy: numericValue
  };
}

// 6. TRACK CUSTOM USER EVENTS (clevertap.event.push)
export function sendCleverTapEvent(eventName, eventProperties = null) {
  const hasProperties =
    eventProperties &&
    typeof eventProperties === 'object' &&
    Object.keys(eventProperties).length > 0;

  forEachCleverTapInstance((ct) => {
    try {
      if (hasProperties) {
        ct.event.push(eventName, { ...eventProperties });
      } else {
        ct.event.push(eventName);
      }
    } catch (error) {
      console.warn(`[CleverTap Web SDK] event.push("${eventName}") error:`, error);
    }
  });

  return {
    method: hasProperties
      ? `clevertap.event.push("${eventName}", properties)`
      : `clevertap.event.push("${eventName}")`,
    eventName,
    eventProperties: hasProperties ? eventProperties : '(no properties)'
  };
}

// 7. RECORD PURCHASES VIA "CHARGED" SPECIAL EVENT (clevertap.event.push("Charged", ...))
export function sendCleverTapChargedEvent(chargeData) {
  const chargedPayload = {
    Amount: Number(chargeData.amount) || 29.99,
    'Payment mode': chargeData.paymentMode || 'Credit Card',
    'Charged ID': chargeData.chargedId || `CHG_${Date.now()}`,
    Items: chargeData.items || [
      {
        Category: 'Subscription',
        'Item name': 'FocusFlow Pro Annual Plan',
        Quantity: 1,
        Price: 24.99
      },
      {
        Category: 'Add-on',
        'Item name': 'Deep Work Ambient Soundtrack Pack',
        Quantity: 1,
        Price: 5.0
      }
    ]
  };

  forEachCleverTapInstance((ct) => {
    try {
      ct.event.push('Charged', {
        ...chargedPayload,
        Items: chargedPayload.Items.map((item) => ({ ...item }))
      });
    } catch (error) {
      console.warn('[CleverTap Web SDK] Charged event error:', error);
    }
  });

  return {
    method: 'clevertap.event.push("Charged", payload)',
    payload: chargedPayload
  };
}

// 8. PRIVACY & DATA CONSENT (clevertap.privacy.push)
export function sendCleverTapPrivacyUpdate(optOutBoolean, useIpBoolean = false) {
  forEachCleverTapInstance((ct) => {
    try {
      ct.privacy.push({ optOut: Boolean(optOutBoolean) });
      ct.privacy.push({ useIP: Boolean(useIpBoolean) });
    } catch (error) {
      console.warn('[CleverTap Web SDK] privacy.push error:', error);
    }
  });

  return {
    method: 'clevertap.privacy.push',
    payload: {
      optOut: Boolean(optOutBoolean),
      useIP: Boolean(useIpBoolean)
    }
  };
}

// 9. DEBUGGING LOG LEVEL & WZRK_D
export function updateCleverTapDebugSettings(logLevel = 3, enableWzrkDebug = true) {
  const numericLevel = Number(logLevel);

  forEachCleverTapInstance((ct) => {
    if (typeof ct.setLogLevel === 'function') {
      try {
        ct.setLogLevel(numericLevel);
      } catch (error) {
        console.warn('[CleverTap Web SDK] setLogLevel error:', error);
      }
    }
  });

  if (typeof window !== 'undefined') {
    if (enableWzrkDebug) {
      window.sessionStorage['WZRK_D'] = '';
    } else {
      delete window.sessionStorage['WZRK_D'];
    }
  }

  return {
    method: `clevertap.setLogLevel(${numericLevel})`,
    logLevel: numericLevel,
    sessionStorage_WZRK_D: enableWzrkDebug ? "'' (enabled)" : 'disabled'
  };
}

// 10. OFFLINE MODE (clevertap.setOffline)
export function updateCleverTapOfflineMode(isOfflineBoolean) {
  const offlineState = Boolean(isOfflineBoolean);

  forEachCleverTapInstance((ct) => {
    if (typeof ct.setOffline === 'function') {
      try {
        ct.setOffline(offlineState);
      } catch (error) {
        console.warn('[CleverTap Web SDK] setOffline error:', error);
      }
    }
  });

  return {
    method: `clevertap.setOffline(${offlineState})`,
    isOffline: offlineState,
    behavior: offlineState
      ? 'SDK is OFFLINE — events are queued locally in browser storage'
      : 'SDK is ONLINE — queued events flushed immediately to CleverTap server'
  };
}

// ============================================================================
// WEB POP-UPS & EXIT INTENT (CleverTap Web Pop-ups & Exit Intent Guide)
// ============================================================================

// 11. DISMISS SPAM CONTROL (clevertap.dismissSpamControl)
// When dismissSpamControl = false:
//   A campaign shown once will NOT be shown again until a new session begins.
// When dismissSpamControl = true (SDK v2.0+ default):
//   Overrides restriction; campaign can show repeatedly within the same session.
export function updateCleverTapDismissSpamControl(enabledBoolean) {
  const clevertap = getCleverTapInstance();
  const flag = Boolean(enabledBoolean);

  if (clevertap) {
    try {
      clevertap.dismissSpamControl = flag;
    } catch (error) {
      console.warn('[CleverTap Web SDK] dismissSpamControl set error:', error);
    }
  }

  return {
    method: `clevertap.dismissSpamControl = ${flag}`,
    dismissSpamControl: flag,
    behavior: flag
      ? 'Campaigns can repeat within the same session after being dismissed'
      : 'Campaigns will NOT repeat within the same session once dismissed (one-time delivery per session)'
  };
}

// 12. CLOSE BUTTON HELPERS (Matching official CleverTap DOM identifiers)
// Box Pop-up: #wizParDiv0
export function closeCleverTapBoxPopup() {
  if (typeof window === 'undefined') return { status: 'SSR_SKIPPED' };
  const wrapper = window.document.getElementById('wizParDiv0');
  if (wrapper) {
    setTimeout(() => {
      wrapper.remove();
    }, 0);
    return { method: 'closeBoxPopUp()', elementId: 'wizParDiv0', removed: true };
  }
  return { method: 'closeBoxPopUp()', elementId: 'wizParDiv0', removed: false, reason: 'Element not found in DOM' };
}

// Banner Pop-up: #wizParDiv2
export function closeCleverTapBannerPopup() {
  if (typeof window === 'undefined') return { status: 'SSR_SKIPPED' };
  const wrapper = window.document.getElementById('wizParDiv2');
  if (wrapper) {
    setTimeout(() => {
      wrapper.remove();
    }, 0);
    return { method: 'closeBannerPopUp()', elementId: 'wizParDiv2', removed: true };
  }
  return { method: 'closeBannerPopUp()', elementId: 'wizParDiv2', removed: false, reason: 'Element not found in DOM' };
}

// Interstitial Pop-up: #intentOpacityDiv (overlay) + #intentPreview (wrapper)
export function closeCleverTapInterstitialPopup() {
  if (typeof window === 'undefined') return { status: 'SSR_SKIPPED' };
  const overlay = window.document.getElementById('intentOpacityDiv');
  const wrapper = window.document.getElementById('intentPreview');
  setTimeout(() => {
    if (overlay) overlay.remove();
    if (wrapper) wrapper.remove();
  }, 0);
  return {
    method: 'closeInterstitialPopUp()',
    overlayId: 'intentOpacityDiv',
    wrapperId: 'intentPreview',
    removed: Boolean(overlay || wrapper)
  };
}

// Image-Only Pop-up: #wzrkImageOnlyDiv
export function closeCleverTapImageOnlyPopup() {
  if (typeof window === 'undefined') return { status: 'SSR_SKIPPED' };
  const wrapper = window.document.getElementById('wzrkImageOnlyDiv');
  if (wrapper) {
    setTimeout(() => {
      wrapper.remove();
    }, 0);
    return { method: 'closeImageOnlyPopUp()', elementId: 'wzrkImageOnlyDiv', removed: true };
  }
  return { method: 'closeImageOnlyPopUp()', elementId: 'wzrkImageOnlyDiv', removed: false };
}

// PIP Pop-up: <ct-web-popup-pip> or #ct-web-popup-pip
export function closeCleverTapPipPopup() {
  if (typeof window === 'undefined') return { status: 'SSR_SKIPPED' };
  const pipEl = window.document.querySelector('ct-web-popup-pip') || window.document.getElementById('ct-web-popup-pip');
  if (pipEl) {
    setTimeout(() => {
      pipEl.remove();
    }, 0);
    return { method: 'closePipPopUp()', element: '<ct-web-popup-pip>', removed: true };
  }
  return { method: 'closePipPopUp()', element: '<ct-web-popup-pip>', removed: false };
}

// Generic close function for active popups
export function closeActiveCleverTapPopup(templateType = 'all') {
  if (typeof window === 'undefined') return { status: 'SSR_SKIPPED' };
  const results = {};
  if (templateType === 'box' || templateType === 'all') {
    results.box = closeCleverTapBoxPopup();
  }
  if (templateType === 'banner' || templateType === 'all') {
    results.banner = closeCleverTapBannerPopup();
  }
  if (templateType === 'interstitial' || templateType === 'all') {
    results.interstitial = closeCleverTapInterstitialPopup();
  }
  if (templateType === 'imageOnly' || templateType === 'all') {
    results.imageOnly = closeCleverTapImageOnlyPopup();
  }
  if (templateType === 'pip' || templateType === 'all') {
    results.pip = closeCleverTapPipPopup();
  }
  return results;
}

// 13. SINGLE-PAGE APPLICATIONS (SPA) ROUTE CHANGE DISMISSAL
// When clevertap.spa is true, active Web popups (Box, Banner, Image Only) are automatically dismissed on route changes.
export function handleSpaRoutePopupDismissal() {
  if (typeof window === 'undefined') return { status: 'SSR_SKIPPED' };
  const clevertap = getCleverTapInstance();
  if (clevertap && clevertap.spa) {
    const box = closeCleverTapBoxPopup();
    const banner = closeCleverTapBannerPopup();
    const imageOnly = closeCleverTapImageOnlyPopup();
    return {
      spaMode: true,
      dismissed: {
        box: box.removed,
        banner: banner.removed,
        imageOnly: imageOnly.removed
      }
    };
  }
  return { spaMode: false, dismissed: null };
}

// 14. CUSTOM NOTIFICATION CALLBACK & RENDER TRACKING
export function registerCleverTapNotificationCallback(customHandler) {
  const clevertap = getCleverTapInstance();
  if (clevertap) {
    clevertap.notificationCallback = function (msg) {
      console.log('[CleverTap Web SDK] Custom notificationCallback triggered with msg:', msg);
      if (typeof customHandler === 'function') {
        customHandler(msg);
      }
    };
    return {
      method: 'clevertap.notificationCallback = function(msg){...}',
      registered: true
    };
  }
  return { method: 'clevertap.notificationCallback', registered: false };
}

export function unregisterCleverTapNotificationCallback() {
  const clevertap = getCleverTapInstance();
  if (clevertap && 'notificationCallback' in clevertap) {
    try {
      delete clevertap.notificationCallback;
    } catch {
      clevertap.notificationCallback = undefined;
    }
    return { method: 'delete clevertap.notificationCallback', unregistered: true };
  }
  return { method: 'unregisterCleverTapNotificationCallback', unregistered: false };
}

// Completely purges cached CleverTap campaigns (WZRK_CAMP), session cookies, and stored payloads
export function purgeCleverTapLocalCache() {
  if (typeof window === 'undefined') return { purged: false, reason: 'SSR' };
  try {
    const removedKeys = [];
    if (window.localStorage) {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith('WZRK_') || key.startsWith('wzrk_') || key === 'WZRK_CAMP')) {
          window.localStorage.removeItem(key);
          removedKeys.push(key);
        }
      }
    }
    if (window.sessionStorage) {
      window.sessionStorage.clear();
    }
    if (typeof document !== 'undefined' && document.cookie) {
      document.cookie.split(';').forEach((c) => {
        const name = c.split('=')[0].trim();
        if (name.startsWith('WZRK') || name.startsWith('wzrk')) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
        }
      });
    }
    return { purged: true, removedKeys };
  } catch (err) {
    return { purged: false, error: err.message };
  }
}

// Safely inspects qualified campaigns currently stored in browser localStorage or SDK memory
export function getCleverTapQualifiedCampaigns() {
  if (typeof window === 'undefined') return [];
  try {
    const clevertap = getCleverTapInstance();
    let campaigns = [];
    if (clevertap && typeof clevertap.getAllQualifiedCampaignDetails === 'function') {
      const details = clevertap.getAllQualifiedCampaignDetails();
      if (details) campaigns = Array.isArray(details) ? details : [details];
    }
    if (!campaigns.length) {
      const raw = window.localStorage?.getItem('WZRK_QC') || window.localStorage?.getItem('WZRK_CAMP');
      if (raw) {
        try {
          const parsed = JSON.parse(decodeURIComponent(raw));
          campaigns = Array.isArray(parsed) ? parsed : [parsed];
        } catch {
          const parsed = JSON.parse(raw);
          campaigns = Array.isArray(parsed) ? parsed : [parsed];
        }
      }
    }
    // Sort descending so the most recent campaign (highest ID/timestamp) is prioritized
    if (campaigns.length > 1) {
      campaigns.sort((a, b) => {
        const idA = parseInt(String(a?.wzrk_id || '').split('_')[0], 10) || 0;
        const idB = parseInt(String(b?.wzrk_id || '').split('_')[0], 10) || 0;
        return idB - idA;
      });
    }
    return campaigns;
  } catch (err) {
    console.warn('[CleverTap] Error retrieving qualified campaigns:', err);
  }
  return [];
}

// 14. CUSTOM NOTIFICATION RENDER TRACKING
export function renderCleverTapNotificationViewed(customNotificationPayload = {}) {
  const clevertap = getCleverTapInstance();
  let rawId = customNotificationPayload?.wzrk_id || customNotificationPayload?.msgId;
  if (!rawId) {
    const activeCampaigns = getCleverTapQualifiedCampaigns();
    if (activeCampaigns.length > 0 && activeCampaigns[0].wzrk_id) {
      rawId = activeCampaigns[0].wzrk_id;
    }
  }
  const msgId = rawId ? String(rawId) : `1792409435_${Date.now()}`;
  const campaignOnlyId = String(msgId).split('_')[0];
  const pivotId = customNotificationPayload?.wzrk_pivot || customNotificationPayload?.pivotId;
  const payload = {
    msgId,
    ...(pivotId ? { pivotId } : {})
  };

  if (clevertap && typeof clevertap.renderNotificationViewed === 'function') {
    try {
      clevertap.renderNotificationViewed(payload);
      console.log('[CleverTap Web SDK] renderNotificationViewed invoked:', payload);
    } catch (error) {
      console.warn('[CleverTap Web SDK] renderNotificationViewed error:', error);
    }
  }

  // Note: clevertap.renderNotificationViewed(payload) handles impression tracking internally.
  // Manual clevertap.event.push('Notification Viewed') is omitted to avoid Error 513 (restricted system event).

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('CT_notification_viewed_dispatched', {
        detail: { msgId, campaignId: campaignOnlyId, pivotId }
      })
    );
  }

  return {
    method: 'clevertap.renderNotificationViewed(payload)',
    payload
  };
}

export function renderCleverTapNotificationClicked(customNotificationPayload = {}) {
  const clevertap = getCleverTapInstance();
  let rawId = customNotificationPayload?.wzrk_id || customNotificationPayload?.msgId;
  if (!rawId) {
    const activeCampaigns = getCleverTapQualifiedCampaigns();
    if (activeCampaigns.length > 0 && activeCampaigns[0].wzrk_id) {
      rawId = activeCampaigns[0].wzrk_id;
    }
  }
  const msgId = rawId ? String(rawId) : `1792409435_${Date.now()}`;
  const campaignOnlyId = String(msgId).split('_')[0];
  const pivotId = customNotificationPayload?.wzrk_pivot || customNotificationPayload?.pivotId;
  const c2a =
    customNotificationPayload?.kv?.wzrk_c2a ||
    customNotificationPayload?.display?.onClickText ||
    'Stay and Focus';
  const payload = {
    msgId,
    ...(pivotId ? { pivotId } : {}),
    kv: { wzrk_c2a: c2a, ...(customNotificationPayload?.kv || {}) }
  };

  if (clevertap && typeof clevertap.renderNotificationClicked === 'function') {
    try {
      clevertap.renderNotificationClicked(payload);
      console.log('[CleverTap Web SDK] renderNotificationClicked invoked:', payload);
    } catch (error) {
      console.warn('[CleverTap Web SDK] renderNotificationClicked error:', error);
    }
  }

  // Note: clevertap.renderNotificationClicked(payload) handles click tracking internally.
  // Manual clevertap.event.push('Notification Clicked') is omitted to avoid Error 513 (restricted system event).

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('CT_notification_clicked_dispatched', {
        detail: { msgId, campaignId: campaignOnlyId, cta: c2a }
      })
    );
  }

  return {
    method: 'clevertap.renderNotificationClicked(payload)',
    payload
  };
}

// 15. CUSTOM HTML POP-UP POPUPCALLBACK & CLICK TRACKING
// window.parent.clevertap.popupCallback = (notificationData) => { notificationObj = notificationData; }
// window.parent.clevertap.raisePopupNotificationClicked(notificationObj)
export function registerCleverTapPopupCallback(customHandler) {
  const clevertap = getCleverTapInstance();
  if (clevertap) {
    clevertap.popupCallback = function (notificationData) {
      console.log('[CleverTap Web SDK] Custom popupCallback received notificationData:', notificationData);
      if (typeof customHandler === 'function') {
        customHandler(notificationData);
      }
    };
    return {
      method: 'clevertap.popupCallback = (notificationData) => {...}',
      registered: true
    };
  }
  return { method: 'clevertap.popupCallback', registered: false };
}

export function raiseCleverTapPopupNotificationClicked(notificationObj) {
  const clevertap = getCleverTapInstance();
  const validObj = notificationObj || {
    msgId: `camp_custom_html_${Date.now()}`,
    pivotId: 'Variant_HTML_1'
  };

  if (clevertap && typeof clevertap.raisePopupNotificationClicked === 'function') {
    try {
      clevertap.raisePopupNotificationClicked(validObj);
      console.log('[CleverTap Web SDK] raisePopupNotificationClicked invoked with:', validObj);
    } catch (error) {
      console.warn('[CleverTap Web SDK] raisePopupNotificationClicked error:', error);
    }
  }

  return {
    method: 'clevertap.raisePopupNotificationClicked(notificationObj)',
    notificationObj: validObj
  };
}

// 16. DESKTOP EXIT INTENT DETECTION LISTENER
// Monitors pointer movement towards window top edge (desktop viewports > 480px)
export function setupCleverTapExitIntentListener(onExitIntentCallback) {
  if (typeof window === 'undefined') return () => {};

  function handleMouseLeave(event) {
    // Exit intent triggers when user moves pointer outside the browser window (desktop only)
    if (window.innerWidth <= 480) return; // Desktop only
    if (event.clientY <= 10) {
      if (typeof onExitIntentCallback === 'function') {
        onExitIntentCallback({
          trigger: 'mouse_leave_top',
          clientY: event.clientY,
          viewportWidth: window.innerWidth,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  window.document.documentElement.addEventListener('mouseleave', handleMouseLeave);

  return function cleanup() {
    window.document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
  };
}

// 17. PIP (PICTURE-IN-PICTURE) ANCHOR POSITIONS & BREAKPOINTS
export const PIP_ANCHOR_POSITIONS = [
  'center',
  'top-left',
  'top',
  'top-right',
  'left',
  'right',
  'bottom-left',
  'bottom',
  'bottom-right'
];

export function getPipPositionClasses(anchor = 'bottom-right') {
  switch (anchor) {
    case 'center':
      return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
    case 'top-left':
      return 'top-5 left-5';
    case 'top':
      return 'top-5 left-1/2 -translate-x-1/2';
    case 'top-right':
      return 'top-5 right-5';
    case 'left':
      return 'top-1/2 left-5 -translate-y-1/2';
    case 'right':
      return 'top-1/2 right-5 -translate-y-1/2';
    case 'bottom-left':
      return 'bottom-5 left-5';
    case 'bottom':
      return 'bottom-5 left-1/2 -translate-x-1/2';
    case 'bottom-right':
    default:
      return 'bottom-5 right-5';
  }
}

export function resolvePipClickAction(pipConfig = {}) {
  if (typeof window === 'undefined') return pipConfig.desktopAction || 'open_details';
  const isDesktop = window.innerWidth > 480;
  if (isDesktop) {
    return pipConfig.display?.pip?.onClick || pipConfig.desktopAction || 'open_details';
  }
  // Mobile <= 480px: falls back to display.pip if display.mobile.pip is not set
  return pipConfig.display?.mobile?.pip?.onClick || pipConfig.display?.pip?.onClick || pipConfig.mobileAction || 'open_details';
}

// ============================================================================
// 17. WEB PUSH (VAPID PROTOCOL, SOFT PROMPT, SERVICE WORKER & PERMISSIONS)
// Official Documentation: https://developer.clevertap.com/docs/web-push
// ============================================================================

// 17.1 CHECK CLEVERTAP SDK VERSION (VAPID requires >= 1.1.0, Custom VAPID + Soft Prompt >= 2.7.1)
export function getCleverTapSdkVersion() {
  const clevertap = getCleverTapInstance();
  let rawVersion = '3.0.3';
  if (clevertap && typeof clevertap.getSDKVersion === 'function') {
    try {
      rawVersion = clevertap.getSDKVersion();
    } catch {
      rawVersion = '3.0.3';
    }
  }

  // Parse numeric version, e.g. "web-sdk-v3.0.3" -> "3.0.3"
  const cleanVersion = String(rawVersion).replace(/^[^\d]*/, '');
  const [major = 3, minor = 0, patch = 0] = cleanVersion.split('.').map(Number);

  const meetsVapidRequirement = major > 1 || (major === 1 && minor >= 1);
  const meetsCustomVapidSoftPrompt = major > 2 || (major === 2 && (minor > 7 || (minor === 7 && patch >= 1)));

  return {
    raw: rawVersion,
    version: cleanVersion,
    major,
    minor,
    patch,
    meetsVapidRequirement, // >= 1.1.0
    meetsCustomVapidSoftPrompt // >= 2.7.1
  };
}

// 17.2 BROWSER COMPATIBILITY & FEATURE MATRIX DETECTOR
// Evaluates Chrome, Firefox, Safari capabilities against official CleverTap documentation
export function getBrowserWebPushSupport() {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      browser: 'SSR',
      os: 'unknown',
      secureOrigin: false,
      serviceWorker: false,
      pushManager: false,
      notificationApi: false,
      features: {}
    };
  }

  const ua = window.navigator.userAgent || '';
  const isSecure = window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  // Detect OS
  let os = 'other';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'ios';
  else if (/Android/i.test(ua)) os = 'android';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macos';
  else if (/Windows NT/i.test(ua)) os = 'windows';
  else if (/Linux/i.test(ua)) os = 'linux';

  // Detect Browser & Version
  let browser = 'other';
  let version = 0;

  if (/Edg\//i.test(ua)) {
    browser = 'edge';
    const match = ua.match(/Edg\/(\d+)/);
    if (match) version = parseInt(match[1], 10);
  } else if (/Chrome\//i.test(ua) && !/Chromium|Edg/i.test(ua)) {
    browser = 'chrome';
    const match = ua.match(/Chrome\/(\d+)/);
    if (match) version = parseInt(match[1], 10);
  } else if (/Firefox\//i.test(ua)) {
    browser = 'firefox';
    const match = ua.match(/Firefox\/(\d+)/);
    if (match) version = parseInt(match[1], 10);
  } else if (/Safari\//i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)) {
    browser = 'safari';
    const match = ua.match(/Version\/(\d+)/);
    if (match) version = parseInt(match[1], 10);
  }

  const hasServiceWorker = 'serviceWorker' in window.navigator;
  const hasPushManager = 'PushManager' in window;
  const hasNotificationApi = 'Notification' in window;

  // iOS Safari requires Add to Home Screen (Standalone PWA mode) to register Web Push
  const isIos = os === 'ios';
  const isStandalonePwa = Boolean(
    (window.navigator && window.navigator.standalone) ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
  );

  // Supported browsers from docs:
  // Chrome: v42+ (desktop and android)
  // Firefox: v44+ (desktop), v48+ (android)
  // Safari: v16+ (macOS), v16.4+ (iOS standalone)
  let meetsBrowserVersion = false;
  if (browser === 'chrome' && (version >= 42 || version === 0)) meetsBrowserVersion = true;
  else if (browser === 'firefox' && (version >= 44 || version === 0)) meetsBrowserVersion = true;
  else if (browser === 'safari' && (version >= 16 || version === 0)) {
    meetsBrowserVersion = isIos ? (isStandalonePwa && (version >= 16 || version === 0)) : true;
  } else if (browser === 'edge' && (version >= 79 || version === 0)) meetsBrowserVersion = true;

  const supported = isSecure && hasServiceWorker && hasPushManager && hasNotificationApi;

  // Features available across browsers (CleverTap Documentation Table)
  const features = {
    cta: browser === 'chrome' ? 'v53+ (desktop, android)' : 'No',
    icon: browser === 'chrome'
      ? 'v33+ (desktop), v42+ (android)'
      : browser === 'firefox'
        ? 'v26+ (desktop, android)'
        : 'No',
    image: browser === 'chrome' ? 'v56+ (desktop, android)' : 'No',
    requiresInteraction: browser === 'chrome'
      ? 'v47+ (desktop, android)'
      : browser === 'firefox'
        ? 'v117+ (desktop, android)'
        : 'No'
  };

  return {
    supported,
    browser,
    version,
    os,
    secureOrigin: isSecure,
    serviceWorker: hasServiceWorker,
    pushManager: hasPushManager,
    notificationApi: hasNotificationApi,
    isIos,
    isStandalonePwa,
    meetsBrowserVersion,
    features,
    serviceWorkerPath: '/clevertap_sw.js',
    manifestPath: '/manifest.json'
  };
}

// 17.3 NOTIFICATION PERMISSION STATE
export function getNotificationPermissionStatus() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission; // 'default' | 'granted' | 'denied'
}

// 17.4 REQUEST NATIVE BROWSER PERMISSION DIRECTLY
export async function requestNativeBrowserPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch (error) {
    console.warn('[CleverTap Web Push] Native permission request error:', error);
    return window.Notification.permission;
  }
}

// 17.5 REJECTION COOLDOWN & 1-WEEK FREQUENCY RULE CHECK
// CleverTap API automatically suppresses clevertap.notifications.push if user rejected < 1 week ago
const STORAGE_KEY_PUSH_REJECTED = 'ct_webpush_last_rejected_ts';

export function getPushRejectionCooldown(askAgainTimeInSeconds = null) {
  if (typeof window === 'undefined') return { inCooldown: false, remainingSeconds: 0 };
  const raw = window.localStorage.getItem(STORAGE_KEY_PUSH_REJECTED);
  if (!raw) return { inCooldown: false, remainingSeconds: 0 };

  const lastRejectedMs = parseInt(raw, 10);
  const nowMs = Date.now();
  const elapsedSeconds = Math.floor((nowMs - lastRejectedMs) / 1000);

  // Standard CleverTap cooldown is 1 week (7 days = 604800 seconds).
  // If user passes askAgainTimeInSeconds (e.g. 5 seconds for testing), respect it.
  const requiredCooldownSeconds = askAgainTimeInSeconds !== null && !isNaN(askAgainTimeInSeconds)
    ? Number(askAgainTimeInSeconds)
    : 7 * 24 * 60 * 60;

  const remainingSeconds = Math.max(0, requiredCooldownSeconds - elapsedSeconds);
  return {
    inCooldown: remainingSeconds > 0,
    remainingSeconds,
    elapsedSeconds,
    lastRejectedAt: new Date(lastRejectedMs).toISOString()
  };
}

export function recordPushRejection(timestamp = Date.now()) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY_PUSH_REJECTED, String(timestamp));
}

export function clearPushRejectionCooldown() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY_PUSH_REJECTED);
}

// 17.6 REQUEST USER PERMISSION (SOFT PROMPT VIA clevertap.notifications.push)
// Calling signature matching documentation:
// clevertap.notifications.push({
//   "titleText": "Would you like to receive Push Notifications?",
//   "bodyText": "We promise to only send you relevant content and give you updates on your transactions",
//   "okButtonText": "Sign me up!",
//   "rejectButtonText": "No thanks",
//   "okButtonColor": "#F28046",
//   "askAgainTimeInSeconds": 5,
//   "serviceWorkerPath": "/clevertap_sw.js"
// });
export function requestCleverTapPushPermission(customOptions = {}) {
  const clevertap = getCleverTapInstance();

  const options = {
    titleText: customOptions.titleText || 'Would you like to receive Push Notifications?',
    bodyText: customOptions.bodyText || 'We promise to only send you relevant content and give you updates on your transactions',
    okButtonText: customOptions.okButtonText || 'Sign me up!',
    rejectButtonText: customOptions.rejectButtonText || 'No thanks',
    okButtonColor: customOptions.okButtonColor || '#4f46e5',
    askAgainTimeInSeconds: customOptions.askAgainTimeInSeconds ?? 5,
    serviceWorkerPath: customOptions.serviceWorkerPath || '/clevertap_sw.js',
    skipDialog: Boolean(customOptions.skipDialog)
  };

  const cooldown = getPushRejectionCooldown(options.askAgainTimeInSeconds);

  if (cooldown.inCooldown) {
    console.log(`[CleverTap Web Push] Permission prompt suppressed by 1-week/cooldown frequency rule (${cooldown.remainingSeconds}s remaining).`);
    return {
      status: 'SUPPRESSED_COOLDOWN',
      cooldown,
      payload: options
    };
  }

  if (clevertap) {
    try {
      if (!clevertap.notifications) {
        clevertap.notifications = [];
      }
      clevertap.notifications.push(options);
      console.log('[CleverTap Web Push] clevertap.notifications.push invoked with payload:', options);
    } catch (error) {
      console.warn('[CleverTap Web Push] Error invoking clevertap.notifications.push:', error);
    }
  }

  return {
    status: 'PROMPT_REQUESTED',
    payload: options,
    method: 'clevertap.notifications.push({...})'
  };
}

// 17.7 TOKEN MIGRATION SIMULATION (Handling 3 Cases from Official Documentation)
// Case 1: Existing Users - Registered with previous service provider -> Auto-migrated, soft prompt skipped
// Case 2: Existing Users - Declined with previous service provider -> No token generated, soft prompt skipped
// Case 3: New Users -> Soft prompt displayed, token generated on acceptance
export function evaluateTokenMigration(scenario) {
  switch (scenario) {
    case 'registered':
      return {
        scenario: 'Case 1: Existing Users - Registered with previous provider',
        showSoftPrompt: false,
        tokenMigrated: true,
        description: 'User already accepted Web Push on this domain through previous service provider. Soft-prompt is bypassed, and user token is automatically migrated to CleverTap.'
      };
    case 'declined':
      return {
        scenario: 'Case 2: Existing Users - Declined with previous provider',
        showSoftPrompt: false,
        tokenMigrated: false,
        description: 'User previously declined notifications on this domain. Token is not generated and soft-prompt is not displayed.'
      };
    case 'new_user':
    default:
      return {
        scenario: 'Case 3: New Users',
        showSoftPrompt: true,
        tokenMigrated: false,
        description: 'Calling clevertap.notifications.push displays the soft-prompt. When accepted, a Web Push token is generated and registered with CleverTap.'
      };
  }
}

// 17.8 CHECK SERVICE WORKER REGISTRATION IN BROWSER
export async function checkServiceWorkerRegistration(swPath = '/clevertap_sw.js') {
  if (typeof window === 'undefined' || !('serviceWorker' in window.navigator)) {
    return { registered: false, scope: null, reason: 'ServiceWorker unsupported' };
  }
  try {
    const reg = await window.navigator.serviceWorker.getRegistration(swPath);
    if (reg) {
      return {
        registered: true,
        scope: reg.scope,
        active: Boolean(reg.active),
        state: reg.active ? reg.active.state : 'installing'
      };
    }
    return { registered: false, scope: null, reason: 'Not yet registered' };
  } catch (error) {
    return { registered: false, scope: null, reason: error.message };
  }
}

// ============================================================================
// 18. WEB NATIVE DISPLAY (CUSTOM KEY-VALUE PAIRS, TOPIC DISPATCH & PRIORITY)
// Official Documentation: https://developer.clevertap.com/docs/web-native-display
// ============================================================================

export const CT_NATIVE_EVENTS = {
  KV_DISPLAY: 'CT_web_native_display',
  BUILDER: 'CT_web_native_display_builder',
  JSON_DISPLAY: 'CT_web_native_display_json'
};

// 18.1 DISPATCH NATIVE DISPLAY CUSTOM EVENT
// Emits CustomEvent for testing, simulated campaigns, and client-side triggers
export function dispatchCleverTapNativeDisplayEvent(eventName = CT_NATIVE_EVENTS.KV_DISPLAY, payload = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { status: 'SSR_SKIPPED', eventName, payload };
  }

  // Ensure topic is always the first key in the kv object per CleverTap specification
  const kvData = payload.kv || {};
  const topic = kvData.topic || payload.topic || 'Cart drop-off';
  const orderedKv = { topic, ...kvData };

  const eventDetail = {
    kv: orderedKv,
    msgId: payload.msgId || `1649748667_${Date.now()}`,
    wzrk_pivot: payload.wzrk_pivot || 'wzrk_default',
    ...payload
  };

  try {
    const customEvent = new CustomEvent(eventName, {
      detail: eventDetail,
      bubbles: true,
      cancelable: true
    });
    document.dispatchEvent(customEvent);
    console.log(`[CleverTap Native Display] Dispatched "${eventName}" event:`, eventDetail);
    return { status: 'DISPATCHED', eventName, detail: eventDetail };
  } catch (error) {
    console.warn(`[CleverTap Native Display] Dispatch error:`, error);
    return { status: 'ERROR', error: error.message };
  }
}

// 18.2 LISTEN TO KEY-VALUE PAIRS SENT BY CLEVERTAP
// document.addEventListener("CT_web_native_display", function(event) { ... })
export function registerCleverTapNativeDisplayListener(callback, eventName = CT_NATIVE_EVENTS.KV_DISPLAY) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  function handleNativeDisplayEvent(event) {
    const data = event.detail || {};
    console.log(`[CleverTap Native Display] Received "${eventName}":`, data);
    if (typeof callback === 'function') {
      callback(data, event);
    }
  }

  document.addEventListener(eventName, handleNativeDisplayEvent);

  return function cleanup() {
    document.removeEventListener(eventName, handleNativeDisplayEvent);
  };
}

// 18.3 OFFICIAL TOPIC RENDERING FUNCTIONS
// Implements renderCartDropOffPersonalisationCampaign from documentation + productivity topics

export function renderCartDropOffPersonalisationCampaign(data, elements = {}) {
  const name = data.kv?.Name || 'User';
  const product = data.kv?.Cart || 'Item';
  const discount = data.kv?.DiscountCode || 'SALE20';

  if (elements.userNameEl) elements.userNameEl.innerText = name;
  if (elements.productNameEl) elements.productNameEl.innerText = product;

  // Track Notification Viewed
  renderCleverTapNotificationViewed(data);

  return {
    rendered: true,
    topic: 'Cart drop-off',
    personalizedFields: { name, product, discount }
  };
}

export function renderStreakPersonalisationCampaign(data, elements = {}) {
  const name = data.kv?.Name || 'Elena Vance';
  const streak = data.kv?.StreakCount || 7;
  const badge = data.kv?.MilestoneBadge || 'Golden Pomodoro Champion';

  if (elements.userNameEl) elements.userNameEl.innerText = name;
  if (elements.streakEl) elements.streakEl.innerText = String(streak);

  renderCleverTapNotificationViewed(data);

  return {
    rendered: true,
    topic: 'Focus Streak Milestone',
    personalizedFields: { name, streak, badge }
  };
}

export function renderProOfferPersonalisationCampaign(data, elements = {}) {
  const name = data.kv?.Name || 'Elena Vance';
  const plan = data.kv?.PlanName || 'Annual Pro';
  const price = data.kv?.OfferPrice || '$29.99';

  if (elements.userNameEl) elements.userNameEl.innerText = name;
  if (elements.priceEl) elements.priceEl.innerText = price;

  renderCleverTapNotificationViewed(data);

  return {
    rendered: true,
    topic: 'Pro Upgrade Offer',
    personalizedFields: { name, plan, price }
  };
}

// 18.4 CAMPAIGN PRIORITY RESOLUTION SPECIFICATION
// Follows CleverTap documentation on Priority Conflicts:
// 1. Conflicting KV Pair Topics: If two campaigns share same topic, highest priority executes.
// 2. Unique KV Pair Topics: Execute concurrently without conflict.
// 3. Overlapping Selectors: If campaigns target same element (e.g. #native-banner-container), highest priority executes entirely.
// 4. Cross-Event Isolation: JSON and Visual Editor campaigns do not compete with each other.
export function resolveNativeDisplayPriorities(campaigns = []) {
  const executed = [];
  const suppressed = [];

  const kvByTopic = {};
  const domBySelector = {};
  const otherCustomerEvents = {};

  campaigns.forEach((camp) => {
    if (camp.type === 'kv_pair' && (camp.eventName === CT_NATIVE_EVENTS.KV_DISPLAY || !camp.eventName)) {
      const topic = camp.topic || camp.payload?.kv?.topic || 'default';
      if (!kvByTopic[topic]) kvByTopic[topic] = [];
      kvByTopic[topic].push(camp);
    } else if (camp.type === 'banner' || camp.type === 'carousel' || camp.selector) {
      const sel = camp.selector || 'default_selector';
      if (!domBySelector[sel]) domBySelector[sel] = [];
      domBySelector[sel].push(camp);
    } else {
      const ev = camp.eventName || CT_NATIVE_EVENTS.JSON_DISPLAY;
      if (!otherCustomerEvents[ev]) otherCustomerEvents[ev] = [];
      otherCustomerEvents[ev].push(camp);
    }
  });

  // 1. KV Pair Topic Resolution
  Object.entries(kvByTopic).forEach(([topic, list]) => {
    list.sort((a, b) => b.priority - a.priority);
    const winner = list[0];
    executed.push({
      ...winner,
      resolution: `Won execution (Highest Priority ${winner.priority} for topic "${topic}").`
    });
    for (let i = 1; i < list.length; i++) {
      suppressed.push({
        ...list[i],
        resolution: `Suppressed: Lower priority (${list[i].priority}) vs winning campaign "${winner.name}" (${winner.priority}) on topic "${topic}".`
      });
    }
  });

  // 2. DOM Selector Resolution
  Object.entries(domBySelector).forEach(([sel, list]) => {
    list.sort((a, b) => b.priority - a.priority);
    const winner = list[0];
    executed.push({
      ...winner,
      resolution: `Won execution (Highest Priority ${winner.priority} for selector "${sel}").`
    });
    for (let i = 1; i < list.length; i++) {
      suppressed.push({
        ...list[i],
        resolution: `Suppressed: Lower priority (${list[i].priority}) vs winning campaign "${winner.name}" (${winner.priority}) targeting selector "${sel}".`
      });
    }
  });

  // 3. Other Events Resolution (Cross-Event Isolation)
  Object.entries(otherCustomerEvents).forEach(([ev, list]) => {
    list.sort((a, b) => b.priority - a.priority);
    const winner = list[0];
    executed.push({
      ...winner,
      resolution: `Won execution (Highest Priority ${winner.priority} under event "${ev}").`
    });
    for (let i = 1; i < list.length; i++) {
      suppressed.push({
        ...list[i],
        resolution: `Suppressed under event "${ev}".`
      });
    }
  });

  return {
    total: campaigns.length,
    executedCount: executed.length,
    suppressedCount: suppressed.length,
    executed,
    suppressed
  };
}

// ============================================================================
// WEB INBOX (CleverTap Web Inbox Official Guide)
// Documentation: https://developer.clevertap.com/docs/web-inbox
// ============================================================================

export const INBOX_POSITION_MODES = {
  TOP_RIGHT: 'top-right',
  TOP_LEFT: 'top-left',
  BOTTOM_RIGHT: 'bottom-right',
  BOTTOM_LEFT: 'bottom-left',
  TOP_CENTER: 'top-center',
  BOTTOM_CENTER: 'bottom-center',
  LEFT_CENTER: 'left-center',
  RIGHT_CENTER: 'right-center'
};

// In-memory / browser synchronized store for Web Inbox messages
let _inboxMessagesStore = [];
const _viewedMessageIdsSet = new Set();

// Synchronizes the local message store with data from CleverTap Web SDK
export function setCleverTapInboxMessages(messages = []) {
  _inboxMessagesStore = Array.isArray(messages) ? [...messages] : [];
  return _inboxMessagesStore;
}

// Helper: Safely parse and extract real messages from CleverTap's localStorage cache (WZRK_INBOX)
export function extractMessagesFromCleverTapStorage() {
  if (typeof window === 'undefined') return [];
  try {
    const rawInbox = window.localStorage.getItem('WZRK_INBOX');
    if (!rawInbox) return [];
    let parsed = null;
    try {
      parsed = JSON.parse(decodeURIComponent(rawInbox));
    } catch {
      try {
        parsed = JSON.parse(rawInbox);
      } catch {
        return [];
      }
    }
    if (!parsed || typeof parsed !== 'object') return [];

    const extracted = [];
    Object.values(parsed).forEach((val) => {
      if (val && typeof val === 'object') {
        if (val.wzrk_id || val.msg || val.date || val.templateType) {
          extracted.push(val);
        } else {
          // Nested by User GUID: { "user_guid": { "msg_id": { ... } } }
          Object.values(val).forEach((inner) => {
            if (inner && typeof inner === 'object' && (inner.wzrk_id || inner.msg || inner.date || inner.templateType)) {
              extracted.push(inner);
            }
          });
        }
      }
    });

    const nowSec = Math.floor(Date.now() / 1000);
    // Exclude expired campaigns (wzrk_ttl)
    return extracted.filter((m) => !(m.wzrk_ttl && m.wzrk_ttl > 0 && m.wzrk_ttl < nowSec));
  } catch (err) {
    console.warn('[FocusFlow CT] Error parsing WZRK_INBOX from localStorage:', err);
    return [];
  }
}

// Helper: Normalizes raw CleverTap SDK / storage message format into standard UI props
export function normalizeCleverTapInboxMessage(raw) {
  if (!raw) return null;
  const msgFirst = Array.isArray(raw.msg) ? raw.msg[0] : (raw.msg || {});
  const msgId = raw.id || raw.msgId || raw.wzrk_id || `ct_msg_${Date.now()}`;
  const title = msgFirst.title || raw.title || raw.msgContent?.title || raw.kv?.title || 'Notification';
  const description =
    msgFirst.description ||
    msgFirst.message ||
    raw.description ||
    raw.body ||
    raw.msgContent?.description ||
    raw.msgContent?.message ||
    '';
  const imageUrl = msgFirst.imageUrl || raw.imageUrl || raw.msgContent?.imageUrl || null;
  const iconUrl = msgFirst.iconUrl || raw.iconUrl || raw.msgContent?.iconUrl || null;
  const button = msgFirst.buttons?.[0] || raw.msgContent?.actions?.[0] || null;
  const actionText = button?.text || raw.actionText || '';
  const actionUrl = button?.url || button?.onClickUrl || raw.actionUrl || '';
  const isRead = raw.viewed === 1 || Boolean(raw.isRead);
  const dateVal = raw.date || (raw.id && raw.id.includes('_') ? Number(raw.id.split('_')[1]) : Date.now());

  return {
    ...raw,
    id: msgId,
    msgId,
    wzrk_id: raw.wzrk_id || msgId,
    wzrk_pivot: raw.wzrk_pivot || 'wzrk_default',
    title,
    body: description,
    description,
    imageUrl,
    iconUrl,
    actionText,
    actionUrl,
    isRead,
    viewed: isRead ? 1 : 0,
    date: dateVal,
    timestamp: dateVal,
    tags: raw.tags || []
  };
}

// 1. clevertap.getInboxMessageCount() — Get Total Inbox Message Count
export function getCleverTapInboxMessageCount() {
  return getAllCleverTapInboxMessages().length;
}

// 2. clevertap.getInboxMessageUnreadCount() — Get Inbox Unread Message Count
export function getCleverTapInboxMessageUnreadCount() {
  return getUnreadCleverTapInboxMessages().length;
}

// 3. clevertap.getAllInboxMessages() — Get All Inbox Messages (Live from CT Web SDK, zero mocks)
export function getAllCleverTapInboxMessages() {
  const clevertap = getCleverTapInstance();
  let rawList = [];

  // Try reading directly from CleverTap SDK instance
  if (clevertap && typeof clevertap.getAllInboxMessages === 'function') {
    try {
      const sdkMsgs = clevertap.getAllInboxMessages();
      if (Array.isArray(sdkMsgs)) {
        rawList = sdkMsgs;
      } else if (sdkMsgs && typeof sdkMsgs === 'object') {
        rawList = Object.values(sdkMsgs);
      }
    } catch (e) {
      console.warn('[FocusFlow CT] clevertap.getAllInboxMessages() error:', e);
    }
  }

  // Fallback to CleverTap's localStorage cache (WZRK_INBOX)
  if (rawList.length === 0) {
    rawList = extractMessagesFromCleverTapStorage();
  }

  // Deduplicate and normalize
  const map = new Map();
  rawList.forEach((raw) => {
    const norm = normalizeCleverTapInboxMessage(raw);
    if (norm && norm.id) {
      map.set(norm.id, norm);
    }
  });

  const result = Array.from(map.values()).sort((a, b) => (b.date || 0) - (a.date || 0));
  _inboxMessagesStore = result;
  return result;
}

// 4. clevertap.getUnreadInboxMessages() — Get only Unread messages
export function getUnreadCleverTapInboxMessages() {
  return getAllCleverTapInboxMessages().filter((m) => !m.isRead);
}

// 5. clevertap.getInboxMessageForId(messageId) — Get message object belonging to given id
export function getCleverTapInboxMessageForId(messageId) {
  if (!messageId) return null;
  const strId = String(messageId);
  const all = getAllCleverTapInboxMessages();
  return all.find((m) => m.id === strId || m.msgId === strId || m.wzrk_id === strId) || null;
}

// 6. clevertap.deleteInboxMessage(messageId) — Delete message from Inbox
export function deleteCleverTapInboxMessage(messageId) {
  if (!messageId) return false;
  const strId = String(messageId);
  const clevertap = getCleverTapInstance();
  if (clevertap && typeof clevertap.deleteInboxMessage === 'function') {
    try {
      clevertap.deleteInboxMessage(strId);
    } catch {
      // Continue to local sync
    }
  }
  // Sync localStorage WZRK_INBOX directly
  if (typeof window !== 'undefined') {
    try {
      const rawInbox = window.localStorage.getItem('WZRK_INBOX');
      if (rawInbox) {
        let parsed = null;
        try {
          parsed = JSON.parse(decodeURIComponent(rawInbox));
        } catch {
          parsed = JSON.parse(rawInbox);
        }
        let modified = false;
        if (parsed && typeof parsed === 'object') {
          if (parsed[strId]) {
            delete parsed[strId];
            modified = true;
          } else {
            Object.keys(parsed).forEach((k) => {
              if (parsed[k] && typeof parsed[k] === 'object' && parsed[k][strId]) {
                delete parsed[k][strId];
                modified = true;
              }
            });
          }
          if (modified) {
            window.localStorage.setItem('WZRK_INBOX', JSON.stringify(parsed));
          }
        }
      }
    } catch {
      // Safe fallback
    }
  }
  _inboxMessagesStore = _inboxMessagesStore.filter((m) => m.msgId !== strId && m.id !== strId);
  return true;
}

// 7. clevertap.markReadInboxMessage(messageId) — Mark Message as Read
export function markReadCleverTapInboxMessage(messageId) {
  if (!messageId) return false;
  const strId = String(messageId);
  const clevertap = getCleverTapInstance();
  if (clevertap && typeof clevertap.markReadInboxMessage === 'function') {
    try {
      clevertap.markReadInboxMessage(strId);
    } catch {
      // Continue to local sync
    }
  }
  // Sync localStorage WZRK_INBOX directly
  if (typeof window !== 'undefined') {
    try {
      const rawInbox = window.localStorage.getItem('WZRK_INBOX');
      if (rawInbox) {
        let parsed = null;
        try {
          parsed = JSON.parse(decodeURIComponent(rawInbox));
        } catch {
          parsed = JSON.parse(rawInbox);
        }
        let modified = false;
        if (parsed && typeof parsed === 'object') {
          if (parsed[strId]) {
            parsed[strId].viewed = 1;
            modified = true;
          } else {
            Object.keys(parsed).forEach((k) => {
              if (parsed[k] && typeof parsed[k] === 'object' && parsed[k][strId]) {
                parsed[k][strId].viewed = 1;
                modified = true;
              }
            });
          }
          if (modified) {
            window.localStorage.setItem('WZRK_INBOX', JSON.stringify(parsed));
          }
        }
      }
    } catch {
      // Safe fallback
    }
  }
  _inboxMessagesStore = _inboxMessagesStore.map((m) => {
    if (m.msgId === strId || m.id === strId) {
      return { ...m, isRead: true, viewed: 1 };
    }
    return m;
  });
  return true;
}

// 8. clevertap.markReadAllInboxMessage() — Mark all messages as read
export function markReadAllCleverTapInboxMessages() {
  const clevertap = getCleverTapInstance();
  if (clevertap && typeof clevertap.markReadAllInboxMessage === 'function') {
    try {
      clevertap.markReadAllInboxMessage();
    } catch {
      // Continue to local sync
    }
  }
  // Sync localStorage WZRK_INBOX directly
  if (typeof window !== 'undefined') {
    try {
      const rawInbox = window.localStorage.getItem('WZRK_INBOX');
      if (rawInbox) {
        let parsed = null;
        try {
          parsed = JSON.parse(decodeURIComponent(rawInbox));
        } catch {
          parsed = JSON.parse(rawInbox);
        }
        if (parsed && typeof parsed === 'object') {
          Object.values(parsed).forEach((val) => {
            if (val && typeof val === 'object') {
              if ('viewed' in val) {
                val.viewed = 1;
              } else {
                Object.values(val).forEach((inner) => {
                  if (inner && typeof inner === 'object' && 'viewed' in inner) {
                    inner.viewed = 1;
                  }
                });
              }
            }
          });
          window.localStorage.setItem('WZRK_INBOX', JSON.stringify(parsed));
        }
      }
    } catch {
      // Safe fallback
    }
  }
  _inboxMessagesStore = _inboxMessagesStore.map((m) => ({ ...m, isRead: true, viewed: 1 }));
  return true;
}

// 9. TRACK NOTIFICATION VIEWED (Only raised ONCE for a given message)
export function renderCleverTapInboxNotificationViewed(messageData) {
  if (!messageData) return { status: 'NO_DATA' };
  const msgId = messageData.msgId || messageData.id;
  if (!msgId) return { status: 'NO_MSG_ID' };

  // Strict Rule: Raised only ONCE for a given message
  if (_viewedMessageIdsSet.has(msgId)) {
    return {
      status: 'ALREADY_VIEWED',
      msgId,
      message: 'Notification Viewed event was already raised for this message. Suppressing duplicate.'
    };
  }

  _viewedMessageIdsSet.add(msgId);
  const trackingPayload = {
    msgId: String(msgId),
    wzrk_pivot: messageData.wzrk_pivot || 'wzrk_default'
  };

  renderCleverTapNotificationViewed(trackingPayload);
  return {
    status: 'VIEWED_RECORDED',
    msgId,
    trackingPayload
  };
}

// 10. TRACK NOTIFICATION CLICKED (Raised each time the user clicks on the message)
export function renderCleverTapInboxNotificationClicked(messageData) {
  if (!messageData) return { status: 'NO_DATA' };
  const msgId = messageData.msgId || messageData.id;

  const trackingPayload = {
    msgId: String(msgId || 'inbox_default'),
    wzrk_pivot: messageData.wzrk_pivot || 'wzrk_default',
    ...(messageData.actionUrl ? { actionUrl: messageData.actionUrl } : {})
  };

  renderCleverTapNotificationClicked(trackingPayload);
  markReadCleverTapInboxMessage(msgId);

  return {
    status: 'CLICKED_RECORDED',
    msgId,
    trackingPayload
  };
}

// 11. 8 POSITIONING MODES CALCULATOR WITH RESPECT TO THE BELL ICON
// Given the bounding rect of the bell icon, computes exact CSS fixed coordinates.
export function calculateWebInboxPosition(bellRect, positionMode = 'top-right', customDimensions = {}) {
  const width = customDimensions.width || 392;
  const height = customDimensions.height || 546;
  const gap = 8; // 8px spacing from trigger

  if (!bellRect || typeof window === 'undefined') {
    return {
      position: 'fixed',
      top: '64px',
      right: '24px',
      width: `${width}px`,
      maxHeight: `${height}px`,
      zIndex: 50
    };
  }

  const winWidth = window.innerWidth;
  const winHeight = window.innerHeight;

  // On Mobile Viewports (<= 480px), documentation specifies occupying entire width & height
  if (winWidth <= 480) {
    return {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: '100vw',
      height: '100vh',
      maxHeight: '100vh',
      zIndex: 50
    };
  }

  const coords = {
    position: 'fixed',
    width: `${width}px`,
    maxHeight: `${height}px`,
    zIndex: 50
  };

  switch (positionMode) {
    case INBOX_POSITION_MODES.TOP_RIGHT:
      // Right side just below the bell icon
      coords.top = `${Math.min(winHeight - height - 16, bellRect.bottom + gap)}px`;
      coords.right = `${Math.max(16, winWidth - bellRect.right)}px`;
      break;

    case INBOX_POSITION_MODES.TOP_LEFT:
      // Left side just below the bell icon
      coords.top = `${Math.min(winHeight - height - 16, bellRect.bottom + gap)}px`;
      coords.left = `${Math.max(16, bellRect.left)}px`;
      break;

    case INBOX_POSITION_MODES.BOTTOM_RIGHT:
      // Right side just above the bell icon
      coords.bottom = `${Math.max(16, winHeight - bellRect.top + gap)}px`;
      coords.right = `${Math.max(16, winWidth - bellRect.right)}px`;
      break;

    case INBOX_POSITION_MODES.BOTTOM_LEFT:
      // Left side just above the bell icon
      coords.bottom = `${Math.max(16, winHeight - bellRect.top + gap)}px`;
      coords.left = `${Math.max(16, bellRect.left)}px`;
      break;

    case INBOX_POSITION_MODES.TOP_CENTER:
      // Just below the bell icon, horizontally centered on bell
      coords.top = `${Math.min(winHeight - height - 16, bellRect.bottom + gap)}px`;
      coords.left = `${Math.max(16, Math.min(winWidth - width - 16, bellRect.left + bellRect.width / 2 - width / 2))}px`;
      break;

    case INBOX_POSITION_MODES.BOTTOM_CENTER:
      // Just above the bell icon, horizontally centered on bell
      coords.bottom = `${Math.max(16, winHeight - bellRect.top + gap)}px`;
      coords.left = `${Math.max(16, Math.min(winWidth - width - 16, bellRect.left + bellRect.width / 2 - width / 2))}px`;
      break;

    case INBOX_POSITION_MODES.LEFT_CENTER:
      // To the right of the bell icon, vertically aligned
      coords.top = `${Math.max(16, Math.min(winHeight - height - 16, bellRect.top + bellRect.height / 2 - height / 2))}px`;
      coords.left = `${Math.min(winWidth - width - 16, bellRect.right + gap)}px`;
      break;

    case INBOX_POSITION_MODES.RIGHT_CENTER:
      // To the left of the bell icon, vertically aligned
      coords.top = `${Math.max(16, Math.min(winHeight - height - 16, bellRect.top + bellRect.height / 2 - height / 2))}px`;
      coords.right = `${Math.max(16, winWidth - bellRect.left + gap)}px`;
      break;

    default:
      coords.top = `${bellRect.bottom + gap}px`;
      coords.right = `${Math.max(16, winWidth - bellRect.right)}px`;
      break;
  }

  return coords;
}

// ============================================================================
// PRODUCT EXPERIENCES — REMOTE CONFIG & A/B TESTS (REAL CLEVERTAP WEB SDK)
// Requires Web SDK v1.11.10+ (Remote Config) & v2.7.2+ (getVariants).
// Zero mocks or fake fallbacks: reads/syncs/fetches strictly via CleverTap SDK.
// ============================================================================

export const PE_VARIABLE_DEFINITIONS = [
  {
    name: 'hero_banner_title',
    type: 'string',
    defaultValue: 'Ready to enter deep work?',
    controls: 'Dashboard Hero Banner Title'
  },
  {
    name: 'hero_banner_subtitle',
    type: 'string',
    defaultValue: 'Launch a timed Pomodoro session linked to one of your tasks and track your focus progress.',
    controls: 'Dashboard Hero Banner Subtitle'
  },
  {
    name: 'hero_cta_text',
    type: 'string',
    defaultValue: 'Launch Focus Timer',
    controls: 'Dashboard Hero Banner CTA Button'
  },
  {
    name: 'hero_banner_color',
    type: 'string',
    defaultValue: '#4f46e5',
    controls: 'Dashboard Hero Banner Background Color (HEX)'
  },
  {
    name: 'show_promo_announcement',
    type: 'boolean',
    defaultValue: false,
    controls: 'Top Global Announcement Bar Visibility'
  },
  {
    name: 'promo_announcement_text',
    type: 'string',
    defaultValue: 'FocusFlow Pro is live — unlock unlimited deep work analytics!',
    controls: 'Top Global Announcement Bar Copy'
  },
  {
    name: 'default_focus_minutes',
    type: 'number',
    defaultValue: 25,
    controls: 'Focus Timer Default Duration (Minutes)'
  },
  {
    name: 'show_pro_upgrade_card',
    type: 'boolean',
    defaultValue: true,
    controls: 'Sidebar Pro Upgrade Card Visibility'
  }
];

const definedPeVarInstances = {};

// Defines all Product Experiences variables on the live CleverTap SDK instance
export function defineCleverTapVariables() {
  const clevertap = getCleverTapInstance();
  if (!clevertap || typeof clevertap.defineVariable !== 'function') {
    return { defined: [], error: 'clevertap.defineVariable is unavailable on SDK instance' };
  }

  const defined = [];
  for (const def of PE_VARIABLE_DEFINITIONS) {
    const varInst = clevertap.defineVariable(def.name, def.defaultValue);
    if (varInst) {
      definedPeVarInstances[def.name] = varInst;
      defined.push({
        name: def.name,
        type: def.type,
        defaultValue: typeof varInst.getdefaultValue === 'function' ? varInst.getdefaultValue() : def.defaultValue,
        value: typeof varInst.getValue === 'function' ? varInst.getValue() : def.defaultValue
      });
    }
  }

  return { method: 'clevertap.defineVariable(...)', count: defined.length, defined };
}

// Registers real SDK global + per-variable change callbacks and returns a cleanup function
export function registerCleverTapVariableCallbacks({
  onVariablesChanged,
  onOneTimeVariablesChanged,
  onVariableValueChanged
} = {}) {
  const clevertap = getCleverTapInstance();
  if (!clevertap) return () => {};

  defineCleverTapVariables();

  if (onVariablesChanged && typeof clevertap.addVariablesChangedCallback === 'function') {
    clevertap.addVariablesChangedCallback(onVariablesChanged);
  }
  if (onOneTimeVariablesChanged && typeof clevertap.addOneTimeVariablesChangedCallback === 'function') {
    clevertap.addOneTimeVariablesChangedCallback(onOneTimeVariablesChanged);
  }

  const perVarHandlers = [];
  if (onVariableValueChanged) {
    for (const def of PE_VARIABLE_DEFINITIONS) {
      const varInst = definedPeVarInstances[def.name];
      if (varInst && typeof varInst.addValueChangedCallback === 'function') {
        const handler = (changedVar) => {
          onVariableValueChanged({
            name: changedVar?.name || def.name,
            value: typeof changedVar?.getValue === 'function' ? changedVar.getValue() : changedVar?.value,
            defaultValue: typeof changedVar?.getdefaultValue === 'function' ? changedVar.getdefaultValue() : def.defaultValue
          });
        };
        varInst.addValueChangedCallback(handler);
        perVarHandlers.push({ varInst, handler });
      }
    }
  }

  return () => {
    if (onVariablesChanged && typeof clevertap.removeVariablesChangedCallback === 'function') {
      clevertap.removeVariablesChangedCallback(onVariablesChanged);
    }
    if (onOneTimeVariablesChanged && typeof clevertap.removeOneTimeVariablesChangedCallback === 'function') {
      clevertap.removeOneTimeVariablesChangedCallback(onOneTimeVariablesChanged);
    }
    for (const { varInst, handler } of perVarHandlers) {
      if (typeof varInst.removeValueChangedCallback === 'function') {
        varInst.removeValueChangedCallback(handler);
      }
    }
  };
}

// Reads real live values from SDK Var instances, WZRK_PE localStorage, and getVariants()
export function getCleverTapProductExperiencesSnapshot() {
  const clevertap = getCleverTapInstance();
  const valuesMap = {};
  const variablesList = [];

  let allRemoteVars = {};
  let rawWzrkPe = null;
  let variants = [];

  if (typeof window !== 'undefined' && window.localStorage) {
    rawWzrkPe = window.localStorage.getItem('WZRK_PE');
  }

  if (clevertap) {
    if (typeof clevertap.getVariables === 'function') {
      try {
        allRemoteVars = clevertap.getVariables() || {};
      } catch {
        allRemoteVars = {};
      }
    }
    if (typeof clevertap.getVariants === 'function') {
      try {
        const v = clevertap.getVariants();
        variants = Array.isArray(v) ? v : [];
      } catch {
        variants = [];
      }
    }
  }

  for (const def of PE_VARIABLE_DEFINITIONS) {
    const varInst = definedPeVarInstances[def.name];
    const defaultValue = varInst && typeof varInst.getdefaultValue === 'function'
      ? varInst.getdefaultValue()
      : def.defaultValue;

    let currentValue = varInst && typeof varInst.getValue === 'function'
      ? varInst.getValue()
      : defaultValue;

    // Reflect cached WZRK_PE value if already stored by CleverTap SDK prior to fetchVariables completing
    if (
      allRemoteVars &&
      Object.prototype.hasOwnProperty.call(allRemoteVars, def.name) &&
      currentValue === defaultValue &&
      allRemoteVars[def.name] !== defaultValue
    ) {
      currentValue = allRemoteVars[def.name];
    }

    const hasServerKey = Boolean(allRemoteVars && Object.prototype.hasOwnProperty.call(allRemoteVars, def.name));
    const isOverridden = hasServerKey && currentValue !== defaultValue;

    valuesMap[def.name] = currentValue;
    variablesList.push({
      ...def,
      defaultValue,
      value: currentValue,
      hasServerKey,
      isOverridden
    });
  }

  return {
    values: valuesMap,
    variables: variablesList,
    allRemoteVars,
    variants,
    rawWzrkPe,
    sdkVersion: clevertap && typeof clevertap.getSDKVersion === 'function' ? clevertap.getSDKVersion() : null,
    clevertapId: clevertap && typeof clevertap.getCleverTapID === 'function' ? clevertap.getCleverTapID() : null
  };
}

// Syncs all defined variables to CleverTap Dashboard (requires logLevel === 4 and Test Profile)
export function syncCleverTapVariables() {
  const clevertap = getCleverTapInstance();
  if (!clevertap || typeof clevertap.syncVariables !== 'function') {
    return Promise.reject(new Error('clevertap.syncVariables is not available'));
  }

  defineCleverTapVariables();

  // SDK strictly enforces logLevel === 4 inside syncVariables()
  if (typeof clevertap.setLogLevel === 'function') {
    clevertap.setLogLevel(4);
  }
  if (typeof window !== 'undefined') {
    window.sessionStorage['WZRK_D'] = '';
  }

  return new Promise((resolve, reject) => {
    try {
      const maybePromise = clevertap.syncVariables(
        (res) => {
          resolve({
            method: 'clevertap.syncVariables()',
            success: true,
            response: res || 'OK',
            syncedCount: PE_VARIABLE_DEFINITIONS.length
          });
        },
        (err) => {
          const status = err?.status;
          let hint = err?.message || 'Sync failed';
          if (status === 401) {
            hint = 'HTTP 401 — Current user is NOT marked as a Test Profile in CleverTap Dashboard (Segments > Find People > Mark as Test Profile).';
          } else if (status === 400) {
            hint = 'HTTP 400 — Invalid sync payload or an unpublished draft by another user exists in Remote Config (Publish or Discard it first).';
          }
          reject(new Error(hint));
        }
      );

      // Guard against synchronous SDK rejections (e.g. missing token)
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch((err) => {
          const status = err?.status;
          if (status === 401) {
            reject(new Error('HTTP 401 — Current user is NOT marked as a Test Profile in CleverTap Dashboard.'));
          } else if (status === 400) {
            reject(new Error('HTTP 400 — Invalid sync payload or existing draft conflict in CleverTap Dashboard.'));
          } else {
            reject(err instanceof Error ? err : new Error(String(err)));
          }
        });
      }
    } catch (error) {
      reject(error);
    }
  });
}

// Fetches live Remote Config variables & A/B test variants from CleverTap server (wzrk_fetch)
export function fetchCleverTapVariables(onComplete) {
  const clevertap = getCleverTapInstance();
  if (!clevertap || typeof clevertap.fetchVariables !== 'function') {
    return { method: 'clevertap.fetchVariables()', error: 'clevertap.fetchVariables is unavailable' };
  }

  defineCleverTapVariables();

  clevertap.fetchVariables(() => {
    const snapshot = getCleverTapProductExperiencesSnapshot();
    if (typeof onComplete === 'function') {
      onComplete(snapshot);
    }
  });

  return {
    method: 'clevertap.fetchVariables()',
    status: 'REQUESTED'
  };
}






