import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

let app: ReturnType<typeof createApp>;

beforeAll(() => {
  app = createApp({
    simSharedSecret: 'test',
    simUrl: 'http://127.0.0.1:1',
    corsOrigin: ['*'],
    orgId: 'flytbase',
    videoApiUrl: 'http://127.0.0.1:1',
    videoRtspInternal: 'rtsp://localhost:8554',
    videoWhepPublicUrl: 'http://localhost:8889',
    videoSampleFiles: [],
  });
});

afterAll(() => {
  app.io.close();
});

describe('incident lifecycle', () => {
  it('creates, joins, records event and closes incident', async () => {
    const created = await request(app.app).post('/api/incidents')
      .send({ name: 'Owner', title: 'Drone rescue' });

    expect(created.status).toBe(201);
    const id = created.body.incident.id;
    const token = created.body.inviteToken;

    expect((await request(app.app).post(`/api/incidents/${id}/join`)
      .send({ name: 'Responder', token })).status).toBe(200);

    expect((await request(app.app).post(`/api/incidents/${id}/events`)
      .send({ token, actor: 'Responder', type: 'annotation', data: { note: 'Target spotted' } })).status).toBe(201);

    expect((await request(app.app).post(`/api/incidents/${id}/end`)
      .send({ token, actor: 'Owner' })).body.incident.status).toBe('closed');
  });

  it('allows a joined responder to leave and records the departure', async () => {
    const created = await request(app.app).post('/api/incidents')
      .send({ name: 'Owner', title: 'Test leave' });
    const id = created.body.incident.id;
    const token = created.body.inviteToken;

    const joined = await request(app.app).post(`/api/incidents/${id}/join`)
      .send({ name: 'Responder', token });
    const participantId = joined.body.participantId;

    const left = await request(app.app).post(`/api/incidents/${id}/leave`)
      .send({ token, participantId });

    expect(left.status).toBe(200);
    expect(left.body.incident.participants.find((p: { id: string }) => p.id === participantId).connected).toBe(false);
    expect(left.body.incident.events.some((e: { type: string }) => e.type === 'participant.left')).toBe(true);
  });

  it('returns simulator telemetry with receive-time freshness', async () => {
    app.retained.set('devices', [{ id: 'drone-1', type: 'drone', name: 'Test Drone' }]);
    app.retained.set('flytbase/drone-1/telemetry/battery', { percent: 81 });

    const response = await request(app.app).get('/api/incident-telemetry');

    expect(response.status).toBe(200);
    expect(response.body.simulatorDevices[0].freshness).toBe('Live');
    expect(response.body.simulatorDevices[0].telemetry.battery.payload.percent).toBe(81);
  });

  it('rejects an invalid invite token', async () => {
    const created = await request(app.app).post('/api/incidents')
      .send({ name: 'Owner' });
    const id = created.body.incident.id;

    expect((await request(app.app).get(`/api/incidents/${id}`).query({ token: 'wrong' })).status).toBe(403);
  });
});
