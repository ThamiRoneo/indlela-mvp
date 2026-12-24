const listFaresForCurrentRank = jest.fn(() => Promise.resolve({ ok: true, rankName: 'Rustenburg Taxi Rank', reports: [], source: 'live', fuelAlertActive: false }));
const getReportForm = jest.fn(() => Promise.resolve({ ok: true, ranks: [], routes: [] }));
const submitReport = jest.fn(() => Promise.resolve({ ok: true, route: '' }));
const createFares = jest.fn();

module.exports = { listFaresForCurrentRank, getReportForm, submitReport, createFares };
module.exports.default = { listFaresForCurrentRank, getReportForm, submitReport, createFares };
