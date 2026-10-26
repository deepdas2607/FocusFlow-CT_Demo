/* eslint-disable @next/next/no-img-element */
// ============================================================================
// FILE: frontend/src/views/WebInboxCustomOverlayView.jsx
// PURPOSE: 100% Custom Themed UI for CleverTap Web Inbox.
// Renders campaign notifications fetched from CleverTap Web SDK APIs
// (clevertap.getAllInboxMessages(), markReadInboxMessage, deleteInboxMessage)
// styled completely with FocusFlow's Tailwind & design system theme.
// ============================================================================

import React, { useState, useEffect, useRef } from 'react';

export default function WebInboxCustomOverlayView({
  isOpen,
  onClose,
  messages = [],
  unreadCount = 0,
  uiMode = 'custom',
  onSetUiMode,
  onMarkRead,
  onMarkAllRead,
  onDeleteMessage,
  onActionClick,
  onMessageViewed
}) {
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'unread'
  const overlayRef = useRef(null);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event) {
      if (
        overlayRef.current &&
        !overlayRef.current.contains(event.target) &&
        !event.target.closest('#focusflow-inbox-bell') &&
        !event.target.closest('#ct-inbox-bell-trigger') &&
        !event.target.closest('#ct-inbox-bell-trigger-studio')
      ) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  // Track Notification Viewed for visible messages
  useEffect(() => {
    if (!isOpen || !Array.isArray(messages)) return;
    messages.forEach((msg) => {
      if (onMessageViewed) {
        onMessageViewed(msg);
      }
    });
  }, [isOpen, messages, onMessageViewed]);

  if (!isOpen) return null;

  const filteredMessages = messages.filter((m) => {
    if (filterTab === 'unread') return !m.isRead;
    return true;
  });

  function formatTime(dateVal) {
    if (!dateVal) return 'Just now';
    try {
      const num = Number(dateVal);
      const d = !isNaN(num) ? new Date(num < 1e11 ? num * 1000 : num) : new Date(dateVal);
      if (isNaN(d.getTime())) return 'Just now';
      const now = new Date();
      const diffMs = now - d;
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return 'Just now';
    }
  }

  return (
    <div
      ref={overlayRef}
      className="fixed top-16 right-4 sm:right-8 z-50 w-full max-w-sm sm:max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scaleUp flex flex-col max-h-[85vh]"
      style={{ minHeight: '380px' }}
    >
      {/* 1. Custom Themed Header */}
      <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-indigo-900/40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/60 border border-indigo-400/40 flex items-center justify-center text-white">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm tracking-tight">FocusFlow Inbox</h3>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                Live CT Sync
              </span>
            </div>
            <p className="text-[10px] text-slate-300/80 mt-0.5 font-medium">
              Custom Themed Notifications • CleverTap Connected
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-[11px] text-indigo-300 hover:text-white font-medium underline px-1 py-0.5 cursor-pointer"
              title="Mark all as read"
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center text-sm font-bold transition-colors cursor-pointer"
            aria-label="Close Inbox"
          >
            ✕
          </button>
        </div>
      </div>

      {/* 2. Filter Bar */}
      <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterTab === 'all'
                ? 'bg-white text-indigo-600 shadow-2xs border border-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            All ({messages.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('unread')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              filterTab === 'unread'
                ? 'bg-white text-indigo-600 shadow-2xs border border-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Unread</span>
            {unreadCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        <span className="text-[10px] text-slate-400 font-mono">
          Powered by clevertap.getAllInboxMessages()
        </span>
      </div>

      {/* 3. Message List */}
      <div className="overflow-y-auto flex-1 p-3 space-y-2.5 divide-y divide-slate-100">
        {filteredMessages.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
            </div>
            <h4 className="text-sm font-bold text-slate-800">
              {filterTab === 'unread' ? 'No unread notifications' : 'Your inbox is clear'}
            </h4>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto leading-relaxed">
              When you launch a Web Inbox campaign in CleverTap, it will be delivered here in your custom theme.
            </p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const msgId = msg.msgId || msg.id;
            const title = msg.title || msg.msg?.[0]?.title || msg.msgContent?.title || msg.kv?.title || 'Notification';
            const body =
              msg.body ||
              msg.description ||
              msg.msg?.[0]?.description ||
              msg.msg?.[0]?.message ||
              msg.msgContent?.description ||
              msg.msgContent?.message ||
              msg.kv?.description ||
              '';
            const imageUrl = msg.imageUrl || msg.msg?.[0]?.imageUrl || msg.msgContent?.imageUrl || msg.kv?.imageUrl;
            const iconUrl = msg.iconUrl || msg.msg?.[0]?.iconUrl || msg.msgContent?.iconUrl || msg.kv?.iconUrl;
            const actionText =
              msg.actionText ||
              msg.msg?.[0]?.buttons?.[0]?.text ||
              msg.msgContent?.actions?.[0]?.text ||
              msg.kv?.c2aText ||
              msg.kv?.button_text ||
              '';
            const actionUrl =
              msg.actionUrl ||
              msg.msg?.[0]?.buttons?.[0]?.url ||
              msg.msg?.[0]?.onClickUrl ||
              msg.msgContent?.actions?.[0]?.url ||
              msg.kv?.c2aUrl ||
              msg.kv?.url ||
              '';
            const isRead = Boolean(msg.isRead || msg.viewed === 1);

            return (
              <div
                key={msgId}
                className={`pt-2.5 first:pt-0 rounded-xl p-3 transition-all ${
                  !isRead ? 'bg-indigo-50/50 border border-indigo-100/70' : 'bg-white hover:bg-slate-50/70'
                }`}
              >
                {/* Image preview (4:3 ratio) */}
                {imageUrl && (
                  <div className="mb-2.5 rounded-lg overflow-hidden bg-slate-100 max-h-36 border border-slate-200">
                    <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="flex items-start gap-3">
                  {/* Icon (1:1 ratio) */}
                  {iconUrl ? (
                    <img
                      src={iconUrl}
                      alt="icon"
                      className="w-9 h-9 rounded-xl object-cover shrink-0 border border-slate-200"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 font-bold text-xs">
                      ⚡
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!isRead && (
                          <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" title="Unread" />
                        )}
                        <h4
                          className={`text-xs truncate ${
                            !isRead ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'
                          }`}
                        >
                          {title}
                        </h4>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                        {formatTime(msg.date || msg.createdAt)}
                      </span>
                    </div>

                    {body && (
                      <p className="text-[11px] text-slate-600 mt-1 leading-relaxed line-clamp-3">
                        {body}
                      </p>
                    )}

                    {/* Action Buttons & Management */}
                    <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div>
                        {actionText ? (
                          <button
                            type="button"
                            onClick={() => {
                              onActionClick({ ...msg, actionUrl });
                            }}
                            className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1"
                          >
                            <span>{actionText}</span>
                            <span>&rarr;</span>
                          </button>
                        ) : actionUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              onActionClick({ ...msg, actionUrl });
                            }}
                            className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold underline cursor-pointer"
                          >
                            View details &rarr;
                          </button>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1">
                        {!isRead && (
                          <button
                            type="button"
                            onClick={() => onMarkRead(msgId)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 text-[10px] font-medium transition-colors cursor-pointer"
                            title="Mark as read"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteMessage(msgId)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-[10px] font-medium transition-colors cursor-pointer"
                          title="Delete message"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 4. Footer */}
      <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center flex items-center justify-between px-4">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-medium text-slate-500">CleverTap Inbox Connected</span>
        </div>
        <span className="text-[10px] font-mono text-slate-400">
          {unreadCount} unread · {messages.length} total
        </span>
      </div>
    </div>
  );
}

