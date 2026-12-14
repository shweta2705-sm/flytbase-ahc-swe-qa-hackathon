
import { randomBytes, randomUUID } from 'node:crypto';
import type { Express } from 'express';
import type { Server } from 'socket.io';
import type { RetainedStore } from './socket/retained.js';

type IncidentEvent = {
  id: string;
  at: number;
  actor: string;
  type: string;
  data: unknown;
};

type Participant = {
  id: string;
  name: string;
  joinedAt: number;
  lastSeen: number;
  connected: boolean;
};

type Incident = {
  id: string;
  title: string;
  location: { latitude: number; longitude: number };
  owner: string;
  token: string;
  createdAt: number;
  endedAt: number | null;
  participants: Map<string, Participant>;
  events: IncidentEvent[];
};

const incidents = new Map<string, Incident>();

const room = (id: string) => `incident:${id}`;

function snapshot(i: Incident) {
  return {
    id: i.id,
    title: i.title,
    location: i.location,
    owner: i.owner,
    createdAt: i.createdAt,
    endedAt: i.endedAt,
    status: i.endedAt ? 'closed' : 'active',
    participants: [...i.participants.values()],
    events: i.events,
  };
}

function record(i: Incident, actor: string, type: string, data: unknown) {
  i.events.push({ id: randomUUID(), at: Date.now(), actor, type, data });
}

function broadcast(io: Server | undefined, i: Incident) {
  io?.to(room(i.id)).emit('incident:update', {
    incident: snapshot(i),
  });
}

export function registerIncidentRoutes(
  app: Express,
  retained?: RetainedStore,
  orgId = 'flytbase',
  io?: Server,
) {
  io?.on('connection', (socket) => {
    socket.on('incident:subscribe', (payload: { id?: string; token?: string }) => {
      const id = String(payload?.id ?? '');
      const token = String(payload?.token ?? '');
      const incident = incidents.get(id);

      if (!incident || token !== incident.token) {
        socket.emit('incident:error', { error: 'Invalid incident or invite token' });
        return;
      }

      socket.join(room(id));
      socket.emit('incident:update', { incident: snapshot(incident) });
    });

    socket.on('incident:unsubscribe', (payload: { id?: string }) => {
      if (payload?.id) socket.leave(room(String(payload.id)));
    });
  });

  app.get('/api/incident-telemetry', (_req, res) => {
    const devices = retained?.get('devices') as Array<{ id: string; type: string; name: string }> | undefined;
    const now = Date.now();

    const result = (devices ?? []).map((device) => {
      const prefix = `${orgId}/${device.id}/telemetry/`;
      const attributes = [
        'heartbeat',
        'global_position',
        'battery',
        'flight_status',
        'attitude',
        'alerts',
        'video',
        'dock',
      ];

      const telemetry: Record<string, { payload: unknown; ageMs: number; freshness: string }> = {};

      for (const attribute of attributes) {
        const payload = retained?.get(prefix + attribute);
        if (payload === undefined) continue;

        const receivedAt = retained?.getReceivedAt(prefix + attribute);
        if (receivedAt === undefined) continue;

        const ageMs = Math.max(0, now - receivedAt);
        const freshness = ageMs < 5000 ? 'Live' : ageMs < 15000 ? 'Delayed' : 'Stale';

        telemetry[attribute] = { payload, ageMs, freshness };
      }

      const heartbeat = telemetry.heartbeat?.payload as { connected?: boolean } | undefined;
      const values = Object.values(telemetry);

      const freshness = heartbeat?.connected === false
        ? 'Disconnected'
        : values.some((item) => item.freshness === 'Live')
          ? 'Live'
          : values.some((item) => item.freshness === 'Delayed')
            ? 'Delayed'
            : values.length
              ? 'Stale'
              : 'Unavailable';

      return { ...device, telemetry, freshness };
    });

    res.json({ simulatorDevices: result, sampledAt: now });
  });

  app.post('/api/incidents', (req, res) => {
    const name = String(req.body?.name ?? '').trim().slice(0, 60);
    const title = String(req.body?.title ?? 'Live Incident').trim().slice(0, 120);

    if (!name) return res.status(400).json({ error: 'name is required' });

    const ownerParticipantId = randomUUID();
    const createdAt = Date.now();

    const incident: Incident = {
      id: randomUUID(),
      title,
      location: {
        latitude: Number(req.body?.latitude) || 0,
        longitude: Number(req.body?.longitude) || 0,
      },
      owner: name,
      token: randomBytes(24).toString('hex'),
      createdAt,
      endedAt: null,
      participants: new Map([
        [ownerParticipantId, {
          id: ownerParticipantId,
          name,
          joinedAt: createdAt,
          lastSeen: createdAt,
          connected: true,
        }],
      ]),
      events: [],
    };

    incidents.set(incident.id, incident);

    record(incident, name, 'incident.started', { title });
    record(incident, name, 'participant.joined', {
      participantId: ownerParticipantId,
    });

    res.status(201).json({
      incident: snapshot(incident),
      inviteToken: incident.token,
      participantId: ownerParticipantId,
    });
  });

  app.post('/api/incidents/:id/join', (req, res) => {
    const i = incidents.get(req.params.id);

    if (!i || i.endedAt) return res.status(404).json({ error: 'incident unavailable' });
    if (req.body?.token !== i.token) return res.status(403).json({ error: 'invalid invite token' });

    const name = String(req.body?.name ?? '').trim().slice(0, 60);
    if (!name) return res.status(400).json({ error: 'name is required' });

    const joinedAt = Date.now();

    const p: Participant = {
      id: randomUUID(),
      name,
      joinedAt,
      lastSeen: joinedAt,
      connected: true,
    };

    i.participants.set(p.id, p);
    record(i, name, 'participant.joined', { participantId: p.id });
    broadcast(io, i);

    res.json({ incident: snapshot(i), participantId: p.id });
  });

  app.post('/api/incidents/:id/leave', (req, res) => {
    const i = incidents.get(req.params.id);

    if (!i || i.endedAt) return res.status(404).json({ error: 'incident unavailable' });
    if (req.body?.token !== i.token) return res.status(403).json({ error: 'invalid invite token' });

    const participant = i.participants.get(String(req.body?.participantId ?? ''));
    if (!participant) return res.status(404).json({ error: 'participant not found' });

    participant.connected = false;
    participant.lastSeen = Date.now();

    record(i, participant.name, 'participant.left', { participantId: participant.id });
    broadcast(io, i);

    res.json({ incident: snapshot(i) });
  });

  app.get('/api/incidents/:id', (req, res) => {
    const i = incidents.get(req.params.id);

    if (!i) return res.status(404).json({ error: 'incident not found' });
    if (req.query.token !== i.token) return res.status(403).json({ error: 'invalid invite token' });

    res.json({ incident: snapshot(i) });
  });

  app.post('/api/incidents/:id/events', (req, res) => {
    const i = incidents.get(req.params.id);

    if (!i || i.endedAt) return res.status(404).json({ error: 'incident unavailable' });
    if (req.body?.token !== i.token) return res.status(403).json({ error: 'invalid invite token' });

    const actor = String(req.body?.actor ?? '').trim().slice(0, 60);
    const type = String(req.body?.type ?? '').trim().slice(0, 60);

    if (!actor || !type) return res.status(400).json({ error: 'actor and type required' });

    record(i, actor, type, req.body?.data ?? null);
    broadcast(io, i);

    res.status(201).json({ event: i.events[i.events.length - 1] });
  });

  app.post('/api/incidents/:id/end', (req, res) => {
    const i = incidents.get(req.params.id);

    if (!i) return res.status(404).json({ error: 'incident not found' });
    if (req.body?.token !== i.token) return res.status(403).json({ error: 'invalid invite token' });
    if (req.body?.actor !== i.owner) return res.status(403).json({ error: 'owner only' });

    if (!i.endedAt) {
      i.endedAt = Date.now();
      record(i, i.owner, 'incident.ended', {});
      broadcast(io, i);
    }

    res.json({ incident: snapshot(i) });
  });
}
