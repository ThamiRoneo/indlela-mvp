const viewJobFeed = jest.fn(() => Promise.resolve({ data: [], error: null }));
const viewJobDetails = jest.fn(() => Promise.resolve({ data: null, error: null }));
const submitApplication = jest.fn(() => Promise.resolve({ error: null }));
const cacheJobs = jest.fn(() => Promise.resolve());
const getCachedJobs = jest.fn(() => Promise.resolve(null));
const loadJobFeed = jest.fn(() => Promise.resolve({ ok: true, jobs: [], budget: null, source: 'live' }));
const loadJob = jest.fn(() => Promise.resolve({ ok: false, reason: 'not_found', message: 'not found' }));
const createJobFeed = jest.fn();

module.exports = { viewJobFeed, viewJobDetails, submitApplication, cacheJobs, getCachedJobs, loadJobFeed, loadJob, createJobFeed };
module.exports.default = { viewJobFeed, viewJobDetails, submitApplication, cacheJobs, getCachedJobs, loadJobFeed, loadJob, createJobFeed };
