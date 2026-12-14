import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

describe('incident adversarial journey', () => {
  const app = createApp({
    simSharedSecret: 'test',
    simUrl: 'http://127.0.0.1:1',
    corsOrigin: ['*'],
    orgId: 'flytbase',
    videoApiUrl: 'http://127.0.0.1:1',
    videoRtspInternal: 'rtsp://localhost:8554',
    videoWhepPublicUrl: 'http://localhost:8889',
    videoSampleFiles: [],
  });

  it('blocks non-owner close, protects private incident and rejects joining after closure', async () => {
    const c = await request(app.app).post('/api/incidents').send({ name: 'Owner' });
    const id = c.body.incident.id;
    const token = c.body.inviteToken;

    const deniedRead = await request(app.app).get(`/api/incidents/${id}`).query({ token: 'bad' });
    expect(deniedRead.status).toBe(403);

    const deniedClose = await request(app.app).post(`/api/incidents/${id}/end`)
      .send({ token, actor: 'Intruder' });
    expect(deniedClose.status).toBe(403);

    const closed = await request(app.app).post(`/api/incidents/${id}/end`)
      .send({ token, actor: 'Owner' });
    expect(closed.body.incident.status).toBe('closed');

    const joinClosed = await request(app.app).post(`/api/incidents/${id}/join`)
      .send({ token, name: 'Late responder' });
    expect(joinClosed.status).toBe(404);

    app.io.close();
    app.httpServer.close();
  });
});
