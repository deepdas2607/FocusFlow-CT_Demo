// ============================================================================
// FILE: frontend/src/views/ProductExperiencesStudioView.jsx
// PURPOSE: Real CleverTap Product Experiences (Remote Config + A/B Tests) View.
// Zero mocks or fallbacks — syncs, fetches, and inspects live Web SDK state.
// ============================================================================

import React from 'react';

function formatValue(val) {
  if (val === undefined) return 'undefined';
  if (val === null) return 'null';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export default function ProductExperiencesStudioView({
  user,
  clevertapConfig,
  peSnapshot,
  peLastFetchedAt,
  peIsSyncing,
  peIsFetching,
  peSyncResult,
  peCallbackEvents = [],
  onSyncVariables,
  onFetchVariables,
  onNavigateTab
}) {
  const variables = peSnapshot?.variables || [];
  const allRemoteVars = peSnapshot?.allRemoteVars || {};
  const remoteVarEntries = Object.entries(allRemoteVars);
  const variants = peSnapshot?.variants || [];
  const overriddenCount = variables.filter((v) => v.isOverridden).length;

  return (
    <div className="space-y-6">
      {/* Header & Primary SDK Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">Product Experiences</h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
              Live CleverTap Remote Config &amp; A/B Tests
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Zero mocks or local fallbacks. Every variable below is defined via{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">clevertap.defineVariable()</code>{' '}
            and synced/fetched directly with CleverTap ({clevertapConfig?.region || 'eu1'}).
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={peIsSyncing}
            onClick={onSyncVariables}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {peIsSyncing ? 'Syncing...' : 'Sync Variables (syncVariables)'}
          </button>
          <button
            type="button"
            disabled={peIsFetching}
            onClick={() => onFetchVariables('manual')}
            className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer disabled:opacity-50"
          >
            {peIsFetching ? 'Fetching...' : 'Fetch Live Variables'}
          </button>
        </div>
      </div>

      {/* Sync Result Feedback */}
      {peSyncResult && (
        <div
          className={`p-4 rounded-2xl border text-xs font-medium flex items-start justify-between gap-3 ${
            peSyncResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div>
            <p className="font-bold">
              {peSyncResult.success ? 'syncVariables() Succeeded' : 'syncVariables() Rejected by CleverTap'}
            </p>
            <p className="mt-1">{peSyncResult.message}</p>
          </div>
          <span className="font-mono text-[11px] opacity-75 shrink-0">
            {new Date(peSyncResult.timestamp).toLocaleTimeString()}
          </span>
        </div>
      )}

      {/* Live SDK Connection Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-400 uppercase font-mono">SDK Version</p>
          <p className="text-sm font-bold text-slate-900 mt-1 font-mono">{peSnapshot?.sdkVersion || 'loading...'}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-400 uppercase font-mono">Token / LogLevel</p>
          <p className="text-sm font-bold text-slate-900 mt-1 font-mono">
            {clevertapConfig?.token || 'missing'} · L{clevertapConfig?.logLevel ?? 4}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-400 uppercase font-mono">Profile Identity</p>
          <p className="text-xs font-bold text-slate-900 mt-1 truncate" title={user?.email}>
            {user?.email || 'Not signed in'}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-400 uppercase font-mono">Overridden Vars</p>
          <p className="text-sm font-bold text-teal-700 mt-1 font-mono">
            {overriddenCount} / {variables.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-400 uppercase font-mono">Last Fetch</p>
          <p className="text-xs font-bold text-slate-900 mt-1 font-mono">
            {peLastFetchedAt ? new Date(peLastFetchedAt).toLocaleTimeString() : 'Waiting...'}
          </p>
        </div>
      </div>

      {/* Defined Remote Config Variables Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Defined Remote Config Variables</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit &amp; Publish any key in CleverTap Dashboard &gt; Product Experiences &gt; Remote Config, then click{' '}
              <strong>Fetch Live Variables</strong> to see changes immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('dashboard')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer shrink-0"
          >
            View Live Dashboard →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono">
                <th className="py-3 px-4">Variable Key</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Code Default</th>
                <th className="py-3 px-4">Live Value (getValue)</th>
                <th className="py-3 px-4">Controls On Website</th>
                <th className="py-3 px-4">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {variables.map((v) => (
                <tr key={v.name} className={v.isOverridden ? 'bg-teal-50/40' : 'bg-white'}>
                  <td className="py-3 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">{v.name}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[11px]">
                      {v.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-500 max-w-[180px] truncate" title={formatValue(v.defaultValue)}>
                    {formatValue(v.defaultValue)}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900 max-w-[220px]">
                    <div className="flex items-center gap-2">
                      {v.name === 'hero_banner_color' && (
                        <span
                          className="w-4 h-4 rounded border border-slate-300 shrink-0"
                          style={{ backgroundColor: String(v.value) }}
                        />
                      )}
                      <span className="truncate" title={formatValue(v.value)}>
                        {formatValue(v.value)}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{v.controls}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {v.isOverridden ? (
                      <span className="px-2.5 py-1 rounded-full bg-teal-100 text-teal-800 font-bold text-[10px]">
                        Overridden by CT
                      </span>
                    ) : v.hasServerKey ? (
                      <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                        Synced (Default)
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-semibold text-[10px]">
                        Code Default
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active A/B Test Variants + Ad-Hoc Dashboard Server Variables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* A/B Test Variants */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Active A/B Test Variants</h2>
              <p className="text-xs text-slate-500">
                Returned by <code className="font-mono">clevertap.getVariants()</code> (SDK v2.7.2+)
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-100 text-slate-700">
              {variants.length}
            </span>
          </div>

          {variants.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              No active A/B test variants returned for this profile yet. Create &amp; publish an A/B Test in CleverTap
              Dashboard &gt; Product Experiences &gt; A/B Tests, then click <strong>Fetch Live Variables</strong>.
            </div>
          ) : (
            <div className="space-y-2">
              {variants.map((variant, idx) => (
                <div
                  key={`${variant.abTestId || idx}`}
                  className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">{variant.abTestName || 'Unnamed A/B Test'}</p>
                    <p className="text-[11px] font-mono text-slate-500">ID: {variant.abTestId}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-indigo-600 text-white font-bold text-[11px]">
                    {variant.name}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* All Raw Server Variables (WZRK_PE / clevertap.getVariables) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Raw Server Payload (WZRK_PE)</h2>
              <p className="text-xs text-slate-500">
                All keys from <code className="font-mono">clevertap.getVariables()</code> (includes Dashboard-only vars)
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-100 text-slate-700">
              {remoteVarEntries.length} keys
            </span>
          </div>

          {remoteVarEntries.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              <code className="font-mono">localStorage[&apos;WZRK_PE&apos;]</code> is currently empty. Sync variables
              (using a Test Profile) or create &amp; publish a variable in CleverTap Remote Config, then fetch.
            </div>
          ) : (
            <pre className="p-3.5 rounded-xl bg-slate-950 text-teal-300 text-xs font-mono overflow-x-auto max-h-56">
              {JSON.stringify(allRemoteVars, null, 2)}
            </pre>
          )}
        </div>
      </div>

      {/* Real-Time SDK Callback Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Real-Time SDK Callback Stream</h2>
            <p className="text-xs text-slate-500">
              Live log of <code className="font-mono">addOneTimeVariablesChangedCallback</code>,{' '}
              <code className="font-mono">addVariablesChangedCallback</code>,{' '}
              <code className="font-mono">addValueChangedCallback</code>, and sync/fetch requests
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            CT ID: {peSnapshot?.clevertapId || 'pending'}
          </span>
        </div>

        {peCallbackEvents.length === 0 ? (
          <p className="text-xs text-slate-500">Waiting for CleverTap SDK variable callbacks...</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {peCallbackEvents.map((ev) => (
              <div key={ev.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-teal-700">{ev.callbackName}</span>
                  <span className="text-[10px] text-slate-400">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                </div>
                <pre className="text-[11px] text-slate-600 mt-1 whitespace-pre-wrap break-all">
                  {JSON.stringify(ev.detail)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
