// ============================================================================
// FILE: backend/src/controllers/linkedContentController.js
// PURPOSE: Serves real-time dynamic data for CleverTap Linked Content testing.
// Supports: GET and POST with URL params and request body personalization.
// ============================================================================

const RECOMMENDATIONS_DB = {
  'Deep Work': [
    { id: 'rec_01', name: 'Deep Work Rain & Thunder', category: 'Deep Work', rating: '4.9', discount_code: 'DEEP50' },
    { id: 'rec_02', name: 'Binaural Alpha Waves 14Hz', category: 'Deep Work', rating: '4.8', discount_code: 'ALPHA20' }
  ],
  'Standard': [
    { id: 'rec_03', name: 'Pomodoro Mastery Blueprint', category: 'Time Management', rating: '4.7', discount_code: 'POMO15' },
    { id: 'rec_04', name: 'Coffee Shop Ambient Focus', category: 'Light Focus', rating: '4.6', discount_code: 'COFFEE10' }
  ]
};

// GET /api/linked-content/recommendations?goal=Deep+Work&userId=usr_alex_turner
exports.handleGetLinkedRecommendations = (req, res) => {
  const goal = req.query.goal || 'Deep Work';
  const userId = req.query.userId || req.query.identity || 'user';
  const recs = RECOMMENDATIONS_DB[goal] || RECOMMENDATIONS_DB['Deep Work'];

  return res.json({
    status: 'success',
    user: userId,
    focus_goal: goal,
    daily_tip: 'Turn off browser notifications for your next 25-minute sprint.',
    energy_level: 'High',
    top_recommendations: recs
  });
};

// POST /api/linked-content/recommendations
// Body: { "userId": "{{identity}}", "subscriptionPlan": "{{Profile.plan}}", "focusgoal": "{{Profile.focusgoal}}" }
exports.handlePostLinkedRecommendations = (req, res) => {
  const { userId, subscriptionPlan, focusgoal } = req.body || {};
  const goal = focusgoal || 'Deep Work';
  const recs = RECOMMENDATIONS_DB[goal] || RECOMMENDATIONS_DB['Deep Work'];

  return res.json({
    status: 'success',
    userId: userId || 'usr_unknown',
    plan: subscriptionPlan || 'Free',
    focusgoal: goal,
    eligible_discount: subscriptionPlan === 'Pro Annual' ? 'PRO_VIP_30' : 'WELCOME_15',
    daily_tip: 'Break large tasks into 3 bite-sized steps before starting.',
    top_recommendations: recs
  });
};

