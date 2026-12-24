const listRecentActivity = jest.fn(() => Promise.resolve({ ok: true, items: [], source: 'live' }));
const listFareAlerts = jest.fn(() => Promise.resolve({ ok: true, items: [], source: 'live' }));
const createActivity = jest.fn();

module.exports = { listRecentActivity, listFareAlerts, createActivity };
module.exports.default = { listRecentActivity, listFareAlerts, createActivity };
