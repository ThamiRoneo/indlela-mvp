const viewFares = jest.fn(() => Promise.resolve({ data: [], error: null }));
const reportFare = jest.fn(() => Promise.resolve({ error: null }));
const getCachedFares = jest.fn(() => Promise.resolve(null));
const viewFareAlerts = jest.fn(() => Promise.resolve({ data: [], error: null }));
const listFaresForCurrentRank = jest.fn(() => Promise.resolve({ ok: true, rankName: 'Rustenburg Taxi Rank', reports: [], source: 'live', fuelAlertActive: false }));
const createFares = jest.fn();

module.exports = { viewFares, reportFare, getCachedFares, viewFareAlerts, listFaresForCurrentRank, createFares };
module.exports.default = { viewFares, reportFare, getCachedFares, viewFareAlerts, listFaresForCurrentRank, createFares };
