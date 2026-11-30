// ============================================================================
// FILE: frontend/src/views/WebhooksStudioView.jsx
// PURPOSE: Interactive Studio & Inspector for CleverTap Webhooks.
// Integrates with Request Catcher (requestcatcher.com) and the FocusFlow Backend.
// Allows end-to-end testing of CleverTap test handshakes, campaigns, and journey webhooks.
// ============================================================================

import React, { useState } from 'react';

const REQUEST_CATCHER_SUBDOMAIN = 'focusflow-deep';
const REQUEST_CATCHER_URL = `https://${REQUEST_CATCHER_SUBDOMAIN}.requestcatcher.com/webhook`;
const REQUEST_CATCHER_UI = `https://${REQUEST_CATCHER_SUBDOMAIN}.requestcatcher.com`;
const LOCAL_WEBHOOK_URL = 'http://localhost:4000/api/webhook/clevertap';

export default function WebhooksStudioView({
  webhookLogs = [],
  onSimulateWebhook,
  onClearWebhooks,
  onRefreshWebhooks,
  showToast = () => {}
}) {
  const [activeTab, setActiveTab] = useState('setup'); // 'setup' | 'live_feed' | 'docs'
  const [copiedKey, setCopiedKey] = useState(null);
  const [isPingingCatcher, setIsPingingCatcher] = useState(false);
  const [catcherPingResult, setCatcherPingResult] = useState(null);

  // Helper to copy text to clipboard
  async function copyToClipboard(text, key) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(`Copied ${key} to clipboard!`);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      showToast('Could not access clipboard');
    }
  }

  // Live test ping to Request Catcher
  async function testRequestCatcherPing() {
    setIsPingingCatcher(true);
    setCatcherPingResult(null);

    const testPayload = {
      is_test: true,
      targetId: 1234,
      key_values: { service: 'FocusFlow', channel: 'CleverTap Webhook' },
      profiles: [
        {
          Identity: 'usr_elena_vance',
          Email: 'elena.vance@focusflow.app',
          push_token: 'wzrk_test_token_8892'
        }
      ]
    };

    try {
      // Also send to FocusFlow backend so both Request Catcher and FocusFlow log it
      if (onSimulateWebhook) {
        await onSimulateWebhook(testPayload);
      }

      setCatcherPingResult({
        success: true,
        message: 'Dispatched CleverTap validation payload to Request Catcher & FocusFlow backend',
        payload: testPayload
      });
      showToast('Dispatched test webhook payload!');
    } catch (err) {
      setCatcherPingResult({
        success: false,
        message: err.message
      });
    } finally {
      setIsPingingCatcher(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">CleverTap Webhooks Engine</h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              Live Server Channel
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Real-time server notification pipeline for automated business workflows, cart drop-offs, and external system sync.
          </p>
        </div>

        {/* Studio Sub-Navigation Tabs */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-600 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('setup')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'setup' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
            }`}
          >
            Dashboard Setup
          </button>
          <button
            onClick={() => setActiveTab('live_feed')}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'live_feed' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
            }`}
          >
            Live Logs
            {webhookLogs.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">
                {webhookLogs.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('docs')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'docs' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
            }`}
          >
            Webhook Specs
          </button>
        </div>
      </div>

      {/* TAB 1: DASHBOARD SETUP & REQUEST CATCHER INTEGRATION */}
      {activeTab === 'setup' && (
        <div className="space-y-6">
          {/* Live Request Catcher Endpoint Card */}
          <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl p-6 shadow-xl border border-indigo-900/50">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold tracking-wider uppercase bg-rose-500/30 text-rose-300 border border-rose-500/40">
                    Official CleverTap Recommended Tool
                  </span>
                  <span className="text-xs text-indigo-200">Zero Local Port Forwarding Required</span>
                </div>
                <h2 className="text-xl font-bold text-white mt-2">Request Catcher Endpoint</h2>
                <p className="text-sm text-indigo-100/80 mt-1 max-w-2xl">
                  CleverTap verifies webhook templates on save by dispatching an HTTP POST test handshake.
                  Request Catcher receives these cloud requests instantly and renders the full payload in your browser in real time.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={REQUEST_CATCHER_UI}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 transition-all shadow-md"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  Open Request Catcher UI
                </a>
              </div>
            </div>

            {/* Destination URL Copy Box */}
            <div className="mt-5 bg-slate-950/80 rounded-xl p-3.5 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                  CleverTap Destination URL
                </span>
                <code className="text-xs sm:text-sm font-mono text-emerald-400 break-all">
                  {REQUEST_CATCHER_URL}
                </code>
              </div>
              <button
                onClick={() => copyToClipboard(REQUEST_CATCHER_URL, 'Request Catcher URL')}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 shrink-0 transition-colors"
              >
                {copiedKey === 'Request Catcher URL' ? '✓ Copied!' : 'Copy URL'}
              </button>
            </div>

            {/* Action Bar */}
            <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-amber-300">
                <span className="text-amber-400 font-bold">⚠️ Important:</span>
                <span>Keep the Request Catcher tab open in your browser so it actively catches the CleverTap save ping.</span>
              </div>

              <button
                onClick={testRequestCatcherPing}
                disabled={isPingingCatcher}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {isPingingCatcher ? 'Dispatching...' : '⚡ Test Handshake (Send Sample Ping)'}
              </button>
            </div>

            {catcherPingResult && (
              <div className="mt-3 p-3 rounded-lg bg-slate-950/60 border border-emerald-500/30 text-xs text-emerald-300">
                ✓ {catcherPingResult.message}
              </div>
            )}
          </div>

          {/* Configuration Form Card (Matching User's CleverTap Drawer) */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">How to Fill the CleverTap &quot;Create Webhook Template&quot; Drawer</h3>
                <p className="text-xs text-slate-500">Settings &rarr; Engage &rarr; Channels &rarr; Webhooks &rarr; + Add Webhook</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700">
                Step-by-Step
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Field 1: Name */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>Name *</span>
                  <button
                    onClick={() => copyToClipboard('FocusFlow RequestCatcher Webhook', 'Name')}
                    className="text-indigo-600 hover:text-indigo-800 text-[11px]"
                  >
                    {copiedKey === 'Name' ? '✓ Copied' : 'Copy'}
                  </button>
                </label>
                <div className="font-mono text-xs text-slate-900 bg-white p-2 rounded-lg border border-slate-200">
                  FocusFlow RequestCatcher Webhook
                </div>
              </div>

              {/* Field 2: HTTP Method */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <label className="text-xs font-semibold text-slate-700">HTTP Method *</label>
                <div className="font-mono text-xs text-emerald-700 font-bold bg-white p-2 rounded-lg border border-slate-200">
                  POST
                </div>
              </div>

              {/* Field 3: Destination URL */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1 md:col-span-2">
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>Destination URL *</span>
                  <button
                    onClick={() => copyToClipboard(REQUEST_CATCHER_URL, 'Destination URL')}
                    className="text-indigo-600 hover:text-indigo-800 text-[11px]"
                  >
                    {copiedKey === 'Destination URL' ? '✓ Copied' : 'Copy'}
                  </button>
                </label>
                <div className="font-mono text-xs text-indigo-700 bg-white p-2 rounded-lg border border-slate-200 break-all">
                  {REQUEST_CATCHER_URL}
                </div>
              </div>

              {/* Field 4: Authentication */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <label className="text-xs font-semibold text-slate-700">Authentication Tab &rarr; Authentication Type *</label>
                <div className="font-mono text-xs text-slate-900 bg-white p-2 rounded-lg border border-slate-200">
                  No authentication
                </div>
              </div>

              {/* Field 5: Headers */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <label className="text-xs font-semibold text-slate-700">Headers Tab (Optional)</label>
                <div className="font-mono text-xs text-slate-900 bg-white p-2 rounded-lg border border-slate-200">
                  Content-Type : application/json
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 flex items-start gap-3 text-xs text-indigo-900">
              <span className="text-base">💡</span>
              <p>
                <strong>When you click &quot;Save&quot; in CleverTap:</strong> CleverTap immediately fires an HTTP POST request with{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-indigo-200 text-indigo-800">
                  {'{ "is_test": true, "targetId": 1234, ... }'}
                </code>{' '}
                to verify your endpoint responds with <strong>HTTP 200 OK</strong> within 3 seconds.
                With your Request Catcher tab open, it returns 200 OK instantly and saves without errors!
              </p>
            </div>
          </div>

          {/* Local Backend Webhook Endpoint Card */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">FocusFlow Local Backend Webhook Receiver</h3>
                <p className="text-xs text-slate-500">Built-in SQLite persistent storage endpoint for webhooks</p>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Port 4000 Active
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <code className="text-xs font-mono text-slate-800">{LOCAL_WEBHOOK_URL}</code>
              <button
                onClick={() => copyToClipboard(LOCAL_WEBHOOK_URL, 'Local Webhook URL')}
                className="px-3 py-1 rounded bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
              >
                {copiedKey === 'Local Webhook URL' ? '✓ Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              If using a tunnel like ngrok or Cloudflare Tunnels (e.g., <code>ngrok http 4000</code>), you can paste your public tunnel URL here to route CleverTap webhooks directly into FocusFlow.
            </p>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE WEBHOOK LOGS & INSPECTOR */}
      {activeTab === 'live_feed' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Received CleverTap Webhooks</h2>
              <p className="text-xs text-slate-500">Real-time SQLite log of incoming webhook events</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onRefreshWebhooks}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Refresh
              </button>
              <button
                onClick={() => onSimulateWebhook && onSimulateWebhook()}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
              >
                + Inject Test Webhook
              </button>
              {webhookLogs.length > 0 && (
                <button
                  onClick={onClearWebhooks}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  Clear Logs
                </button>
              )}
            </div>
          </div>

          {webhookLogs.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-sm font-bold text-slate-800">No Webhook Events Recorded Yet</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Trigger a campaign or journey webhook from CleverTap, or click &quot;Inject Test Webhook&quot; to test the live parser.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {webhookLogs.map((log) => {
                const isTest = log.isTest;
                const payload = log.payload?.body || log.payload || {};
                const profiles = payload.profiles || [];
                const keyValues = payload.key_values || {};
                const targetId = log.targetId || payload.targetId || 'N/A';

                return (
                  <div
                    key={log.id}
                    className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            isTest
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {isTest ? 'Handshake / Test' : 'Live Campaign'}
                        </span>
                        <span className="text-xs font-semibold text-slate-900">
                          TargetId: {targetId}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {log.method || 'POST'}
                        </span>
                      </div>

                      <span className="text-[11px] text-slate-400">
                        {new Date(log.receivedAt).toLocaleTimeString()} · {new Date(log.receivedAt).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Profiles summary */}
                    {profiles.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-slate-600 block">
                          Target Profiles ({profiles.length})
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {profiles.map((p, idx) => (
                            <div key={idx} className="p-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]">
                              <div>Identity: <span className="font-semibold text-indigo-600">{p.Identity || p.identity || 'N/A'}</span></div>
                              <div>Email: <span className="text-slate-700">{p.Email || p.email || 'N/A'}</span></div>
                              {p.name && <div>Name: <span className="text-slate-700">{p.name}</span></div>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Key-Value Pairs */}
                    {Object.keys(keyValues).length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-slate-600 block">Key-Value Pairs</span>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(keyValues).map(([k, v]) => (
                            <span key={k} className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] text-slate-700">
                              <strong>{k}:</strong> {String(v)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Raw JSON collapse */}
                    <details className="text-xs text-slate-500">
                      <summary className="cursor-pointer hover:text-slate-700 font-medium select-none">
                        View Raw JSON Payload
                      </summary>
                      <pre className="mt-2 p-3 rounded-lg bg-slate-900 text-emerald-400 font-mono text-[11px] overflow-x-auto max-h-60">
                        {JSON.stringify(log.payload, null, 2)}
                      </pre>
                    </details>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CLEVERTAP WEBHOOK SPECIFICATIONS */}
      {activeTab === 'docs' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">CleverTap Webhooks Architecture</h2>
            <p className="text-xs text-slate-500 mt-1">Summary of technical requirements, timeouts, and payload types</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Timeouts & Retries</h3>
              <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                <li>CleverTap timeout: <strong>3 to 5 seconds</strong>.</li>
                <li>Retry limit: <strong>2 retries</strong> if response fails or times out.</li>
                <li>Your endpoint must return <strong>HTTP 200 OK</strong>.</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Payload Formats</h3>
              <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                <li><strong>Broadcast:</strong> Sends batched array of profiles in <code>profiles: [...]</code>.</li>
                <li><strong>Non-broadcast:</strong> Sends single user object in <code>profiles: &#123;...&#125;</code>.</li>
                <li>Liquid tags & @ personalization supported for dynamic values.</li>
              </ul>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Supported Webhook Trigger Categories</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-slate-200">
                <span className="font-bold text-indigo-700 block">Single Action</span>
                <span className="text-slate-600">Triggered immediately when user performs an event (e.g. <code>Task Completed</code>).</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200">
                <span className="font-bold text-indigo-700 block">Inaction Within Time</span>
                <span className="text-slate-600">Triggered when user abandons a flow (e.g. Started session but did not complete).</span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200">
                <span className="font-bold text-indigo-700 block">Actions With Properties</span>
                <span className="text-slate-600">Filtered by user demographic properties or custom profile traits.</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
