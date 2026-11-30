// ============================================================================
// FILE: backend/src/controllers/webhookController.js
// PURPOSE: Handles incoming CleverTap Webhooks (test pings, live campaigns, journeys)
// Stores received payloads in SQLite and responds with HTTP 200 within CleverTap SLA (<3s).
// ============================================================================

const { db } = require('../database/sqliteDatabase');

// 1. RECEIVE CLEVERTAP WEBHOOK (POST /api/webhook/clevertap)
function handleReceiveCleverTapWebhook(req, res) {
  try {
    const method = req.method;
    const body = req.body || {};
    const query = req.query || {};
    const headers = req.headers || {};

    const isTest = Boolean(body.is_test || body.isTest || query.is_test);
    const targetId = String(body.targetId || query.targetId || '');
    const receivedAt = new Date().toISOString();
    const id = `wh_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const fullRecord = {
      body,
      query,
      headers: {
        'content-type': headers['content-type'],
        'user-agent': headers['user-agent'],
        authorization: headers.authorization ? '[REDACTED]' : undefined
      }
    };

    // Store in SQLite database
    const insertStmt = db.prepare(`
      INSERT INTO clevertap_webhooks (id, targetId, isTest, method, payload, headers, receivedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertStmt.run(
      id,
      targetId,
      isTest ? 1 : 0,
      method,
      JSON.stringify(fullRecord),
      JSON.stringify(headers),
      receivedAt
    );

    console.log(`[CleverTap Webhook] Received ${isTest ? 'TEST' : 'LIVE'} webhook | TargetId: ${targetId || 'N/A'} at ${receivedAt}`);

    // CleverTap requires HTTP 200 OK within 3 seconds
    return res.status(200).json({
      status: 'success',
      message: isTest ? 'CleverTap test handshake verified successfully' : 'CleverTap webhook processed successfully',
      targetId,
      is_test: isTest,
      receivedAt
    });
  } catch (error) {
    console.error('[CleverTap Webhook] Error processing incoming webhook:', error);
    // Even on error, return 200 if possible or 500 with message
    return res.status(200).json({
      status: 'error_logged',
      error: error.message
    });
  }
}

// 2. GET RECENT WEBHOOK LOGS (GET /api/webhook/clevertap/logs)
function handleGetCleverTapWebhooks(req, res) {
  try {
    const stmt = db.prepare(`
      SELECT id, targetId, isTest, method, payload, headers, receivedAt
      FROM clevertap_webhooks
      ORDER BY receivedAt DESC
      LIMIT 50
    `);
    const rows = stmt.all();

    const formatted = rows.map((r) => {
      let parsedPayload = {};
      try {
        parsedPayload = JSON.parse(r.payload);
      } catch {
        parsedPayload = { raw: r.payload };
      }

      return {
        id: r.id,
        targetId: r.targetId,
        isTest: Boolean(r.isTest),
        method: r.method,
        payload: parsedPayload,
        receivedAt: r.receivedAt
      };
    });

    return res.json({
      success: true,
      count: formatted.length,
      webhooks: formatted
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// 3. CLEAR WEBHOOK LOGS (DELETE /api/webhook/clevertap/logs)
function handleClearCleverTapWebhooks(req, res) {
  try {
    db.prepare('DELETE FROM clevertap_webhooks').run();
    return res.json({ success: true, message: 'All CleverTap webhook logs cleared' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// 4. SIMULATE WEBHOOK (POST /api/webhook/clevertap/simulate)
function handleSimulateCleverTapWebhook(req, res) {
  const simulatedPayload = req.body && Object.keys(req.body).length > 0
    ? req.body
    : {
        targetId: 1984210,
        key_values: {
          Campaign: 'Focus Streak Nudge',
          Channel: 'Webhook',
          Action: 'Notify Support'
        },
        profiles: [
          {
            Identity: 'usr_elena_vance',
            Email: 'elena.vance@focusflow.app',
            name: 'Elena Vance',
            ProfileData: {
              'Focus Goal': 'Deep Work',
              Occupation: 'Senior Product Designer'
            },
            Event_properties: {
              'Task Title': 'Complete Quarterly Roadmap',
              Category: 'Work'
            }
          }
        ]
      };

  req.body = simulatedPayload;
  return handleReceiveCleverTapWebhook(req, res);
}

module.exports = {
  handleReceiveCleverTapWebhook,
  handleGetCleverTapWebhooks,
  handleClearCleverTapWebhooks,
  handleSimulateCleverTapWebhook
};

