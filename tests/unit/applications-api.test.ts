import { createJobApplication, type JobApplicationRepo, type JobApplicationAuth } from '../../lib/api/applications';
import { messages } from '../../lib/messages';

const makeAuth = (user: { id: string } | null = { id: 'user-1' }): JobApplicationAuth => ({
  getCurrentUser: async () => user,
});

const makeRepo = (overrides: Partial<JobApplicationRepo> = {}): JobApplicationRepo => ({
  getJobSummary: async () => ({ id: 'job-1', title: 'Retail Assistant', company: 'Shoprite', wage_zar: 150 }),
  insertApplication: async () => {},
  ...overrides,
});

const baseDeps = () => ({
  auth: makeAuth(),
  repo: makeRepo(),
  isOnline: async () => true,
});

describe('JobApplication module', () => {
  it('loadApplicationContext returns real job summary from canonical job_listings source', async () => {
    const calls: string[] = [];
    const app = createJobApplication({
      ...baseDeps(),
      repo: makeRepo({
        getJobSummary: async (jobId) => {
          calls.push(jobId);
          return { id: 'job-1', title: 'Retail Assistant', company: 'Shoprite', wage_zar: 150 };
        },
      }),
    });

    const result = await app.loadApplicationContext('job-1');

    expect(result).toEqual({
      ok: true,
      job: { id: 'job-1', title: 'Retail Assistant', company: 'Shoprite', wage_zar: 150 },
    });
    expect(calls).toEqual(['job-1']);
  });

  it('loadApplicationContext returns unauthenticated when there is no current user', async () => {
    const app = createJobApplication({ ...baseDeps(), auth: makeAuth(null) });
    await expect(app.loadApplicationContext('job-1')).resolves.toEqual({
      ok: false,
      reason: 'unauthenticated',
      message: messages.navigation.loginExpired,
    });
  });

  it('loadApplicationContext returns offline when disconnected', async () => {
    const app = createJobApplication({ ...baseDeps(), isOnline: async () => false });
    await expect(app.loadApplicationContext('job-1')).resolves.toEqual({
      ok: false,
      reason: 'offline',
      message: messages.jobs.offlineSubmit,
    });
  });

  it('loadApplicationContext returns not_found when job summary is missing', async () => {
    const app = createJobApplication({ ...baseDeps(), repo: makeRepo({ getJobSummary: async () => null }) });
    await expect(app.loadApplicationContext('missing')).resolves.toEqual({
      ok: false,
      reason: 'not_found',
      message: messages.jobs.applicationNotFound,
    });
  });

  it('loadApplicationContext returns load_error when repo throws', async () => {
    const app = createJobApplication({
      ...baseDeps(),
      repo: makeRepo({ getJobSummary: async () => { throw new Error('db down'); } }),
    });
    await expect(app.loadApplicationContext('job-1')).resolves.toEqual({
      ok: false,
      reason: 'load_error',
      message: messages.jobs.applicationLoadError,
    });
  });

  it('submitApplication returns validation_error for missing/invalid fields', async () => {
    const repo = makeRepo({ insertApplication: jest.fn(async () => {}) });
    const app = createJobApplication({ ...baseDeps(), repo });

    const bad = { jobId: 'job-1', name: ' ', phone: '082', email: 'not-an-email' };
    await expect(app.submitApplication(bad)).resolves.toEqual({
      ok: false,
      reason: 'validation_error',
      message: messages.jobs.applicationValidationError,
    });
    expect(repo.insertApplication).not.toHaveBeenCalled();
  });

  it('submitApplication returns offline when disconnected', async () => {
    const app = createJobApplication({ ...baseDeps(), isOnline: async () => false });
    await expect(app.submitApplication({ jobId: 'job-1', name: 'Lerato', phone: '082', email: 'a@b.com' })).resolves.toEqual({
      ok: false,
      reason: 'offline',
      message: messages.jobs.offlineSubmit,
    });
  });

  it('submitApplication returns unauthenticated when no current user', async () => {
    const app = createJobApplication({ ...baseDeps(), auth: makeAuth(null) });
    await expect(app.submitApplication({ jobId: 'job-1', name: 'Lerato', phone: '082', email: 'a@b.com' })).resolves.toEqual({
      ok: false,
      reason: 'unauthenticated',
      message: messages.navigation.loginExpired,
    });
  });

  it('submitApplication returns not_found when job is missing', async () => {
    const app = createJobApplication({ ...baseDeps(), repo: makeRepo({ getJobSummary: async () => null }) });
    await expect(app.submitApplication({ jobId: 'missing', name: 'Lerato', phone: '082', email: 'a@b.com' })).resolves.toEqual({
      ok: false,
      reason: 'not_found',
      message: messages.jobs.applicationNotFound,
    });
  });

  it('submitApplication returns submit_error when insert fails', async () => {
    const app = createJobApplication({
      ...baseDeps(),
      repo: makeRepo({ insertApplication: async () => { throw new Error('insert failed'); } }),
    });
    await expect(app.submitApplication({ jobId: 'job-1', name: 'Lerato', phone: '082', email: 'a@b.com' })).resolves.toEqual({
      ok: false,
      reason: 'submit_error',
      message: messages.jobs.submitError,
    });
  });

  it('submitApplication submits trimmed values and returns real loaded/submitted context', async () => {
    const insert = jest.fn(async (_input: any) => {});
    const app = createJobApplication({
      ...baseDeps(),
      repo: makeRepo({
        getJobSummary: async () => ({ id: 'job-9', title: 'Warehouse Packer', company: 'Takealot', wage_zar: 220 }),
        insertApplication: insert,
      }),
    });

    const result = await app.submitApplication({
      jobId: ' job-9 ',
      name: ' Lerato Mokoena ',
      phone: ' 0820000000 ',
      email: ' lerato@example.com ',
    });

    expect(insert).toHaveBeenCalledWith({
      jobId: 'job-9',
      name: 'Lerato Mokoena',
      phone: '0820000000',
      email: 'lerato@example.com',
    });
    expect(result).toEqual({
      ok: true,
      job: { id: 'job-9', title: 'Warehouse Packer', company: 'Takealot', wage_zar: 220 },
      application: { name: 'Lerato Mokoena', phone: '0820000000', email: 'lerato@example.com' },
    });
  });
});
