import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Ticket } from '../src/models/Ticket.js';
import { Comment } from '../src/models/Comment.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { Counter } from '../src/models/Counter.js';

let mongoServer;
let app;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    ActivityLog.deleteMany({}),
    Comment.deleteMany({}),
    Ticket.deleteMany({}),
    User.deleteMany({}),
    Counter.deleteMany({}),
  ]);
});

async function createUserAndLogin({ name, email, password, role = 'user' }) {
  const user = await User.create({ name, email, password, role, isActive: true });
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { user, token: res.body.token };
}

describe('HelpDesk API & RBAC Suite', () => {
  it('1. Registers a new user successfully and ignores client-supplied role escalation', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Rohan Test',
      email: 'rohan@test.com',
      password: 'Password@123',
      role: 'admin', // should be ignored on signup
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('rohan@test.com');
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.password).toBeUndefined();
  });

  it('2. Prevents duplicate email registration (409)', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'dup@test.com',
      password: 'Password@123',
    });

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'DUP@test.com',
      password: 'Password@456',
    });

    expect(dup.status).toBe(409);
    expect(dup.body.success).toBe(false);
  });

  it('3. Logs in with valid credentials and returns sanitized user on /me', async () => {
    await User.create({
      name: 'Valid User',
      email: 'valid@test.com',
      password: 'Password@123',
      role: 'user',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'valid@test.com',
      password: 'Password@123',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();
    expect(loginRes.body.user.password).toBeUndefined();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('valid@test.com');
    expect(meRes.body.user.password).toBeUndefined();
  });

  it('4. Rejects incorrect passwords (401)', async () => {
    await User.create({
      name: 'Wrong Pass',
      email: 'wrong@test.com',
      password: 'Password@123',
      role: 'user',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'wrong@test.com',
      password: 'IncorrectPassword',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('5. Blocks access to protected routes without authentication (401)', async () => {
    const ticketsRes = await request(app).get('/api/tickets');
    const meRes = await request(app).get('/api/auth/me');
    const adminRes = await request(app).get('/api/admin/dashboard');

    expect(ticketsRes.status).toBe(401);
    expect(meRes.status).toBe(401);
    expect(adminRes.status).toBe(401);
  });

  it('6. Prevents normal users and agents from accessing admin APIs (403)', async () => {
    const { token: userToken } = await createUserAndLogin({
      name: 'Normal User',
      email: 'u@test.com',
      password: 'Password@123',
      role: 'user',
    });
    const { token: agentToken } = await createUserAndLogin({
      name: 'Agent User',
      email: 'ag@test.com',
      password: 'Password@123',
      role: 'agent',
    });

    const userAdminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${userToken}`);
    const userAdminList = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${userToken}`);
    const agentAdminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${agentToken}`);

    expect(userAdminDash.status).toBe(403);
    expect(userAdminList.status).toBe(403);
    expect(agentAdminDash.status).toBe(403);
  });

  it('7. Creates a support ticket and validates missing/invalid fields', async () => {
    const { token: userToken } = await createUserAndLogin({
      name: 'Ticket Creator',
      email: 'creator@test.com',
      password: 'Password@123',
      role: 'user',
    });

    const invalidRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Hi',
        description: 'Too short',
        category: 'UnknownCategory',
      });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.errors?.length).toBeGreaterThan(0);

    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Cannot access billing dashboard',
        description: 'Getting a 500 error whenever opening the invoices tab.',
        category: 'Billing',
        priority: 'High',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.ticket.ticketNumber).toBe('HD-1001');
    expect(createRes.body.ticket.status).toBe('Open');

    const stored = await Ticket.findById(createRes.body.ticket._id);
    expect(stored).not.toBeNull();
    const logs = await ActivityLog.find({ ticketId: stored._id });
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('CREATED');
  });

  it('8. Supports admin ticket assignment, agent self-accept, and status updates', async () => {
    const { token: userToken } = await createUserAndLogin({
      name: 'Alice',
      email: 'alice@test.com',
      password: 'Password@123',
      role: 'user',
    });
    const { user: agent1, token: agent1Token } = await createUserAndLogin({
      name: 'Agent One',
      email: 'agent1@test.com',
      password: 'Password@123',
      role: 'agent',
    });
    const { user: agent2, token: agent2Token } = await createUserAndLogin({
      name: 'Agent Two',
      email: 'agent2@test.com',
      password: 'Password@123',
      role: 'agent',
    });
    const { token: adminToken } = await createUserAndLogin({
      name: 'Admin',
      email: 'admin@test.com',
      password: 'Password@123',
      role: 'admin',
    });

    const t1 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'VPN disconnects every 10 minutes',
        description: 'Started happening after the latest macOS security patch.',
        category: 'Technical',
        priority: 'High',
      });

    const ticketId = t1.body.ticket._id;

    // A regular user shouldn't be allowed to assign tickets
    const userAssign = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ assignedTo: agent1._id.toString() });
    expect(userAssign.status).toBe(403);

    // Admin assigns the ticket to agent1
    const adminAssign = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: agent1._id.toString() });
    expect(adminAssign.status).toBe(200);
    expect(adminAssign.body.ticket.assignedTo._id).toBe(agent1._id.toString());

    // Make sure agent2 can't take over agent1's ticket
    const stealAttempt = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set('Authorization', `Bearer ${agent2Token}`)
      .send({ assignedTo: agent2._id.toString() });
    expect(stealAttempt.status).toBe(403);

    // Agent1 moves the ticket from In Progress to Resolved
    const inProg = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${agent1Token}`)
      .send({ status: 'In Progress' });
    expect(inProg.status).toBe(200);
    expect(inProg.body.ticket.status).toBe('In Progress');

    const resolved = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${agent1Token}`)
      .send({ status: 'Resolved' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.ticket.resolvedAt).toBeTruthy();

    // Once resolved, the requester can close it themselves
    const ownerClose = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'Closed' });
    expect(ownerClose.status).toBe(200);
    expect(ownerClose.body.ticket.status).toBe('Closed');
  });

  it('9. Adds public comments and keeps internal notes hidden from users', async () => {
    const { token: userToken } = await createUserAndLogin({
      name: 'User A',
      email: 'usera@test.com',
      password: 'Password@123',
      role: 'user',
    });
    const { token: agentToken } = await createUserAndLogin({
      name: 'Agent A',
      email: 'agenta@test.com',
      password: 'Password@123',
      role: 'agent',
    });

    const t = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'API webhook returns 403 intermittently',
        description: 'Our staging webhook receiver gets rejected occasionally.',
        category: 'Technical',
        priority: 'Medium',
      });
    const ticketId = t.body.ticket._id;

    // Regular users aren't allowed to post staff-only notes
    const userInternalAttempt = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ message: 'Sneaky internal note', isInternal: true });
    expect(userInternalAttempt.status).toBe(403);

    // Agent leaves one private note and one public reply
    await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ message: 'Checking firewall logs internally', isInternal: true });

    await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ message: 'We are looking into your webhook logs now.', isInternal: false });

    // Staff should see both messages
    const agentComments = await request(app)
      .get(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(agentComments.body.comments).toHaveLength(2);

    // The requester should only see the public reply and public timeline entries
    const userComments = await request(app)
      .get(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(userComments.body.comments).toHaveLength(1);
    expect(userComments.body.comments[0].isInternal).toBe(false);

    const userDetail = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(
      userDetail.body.activityLogs.some((l) => l.action === 'INTERNAL_NOTE_ADDED')
    ).toBe(false);
    expect(userDetail.body.ticket.firstResponseAt).toBeTruthy();
    // Raw counter fields stay private; commentCount only counts what this role can see
    expect(userDetail.body.ticket.commentCount).toBe(1);
    expect(userDetail.body.ticket.internalNoteCount).toBeUndefined();
    expect(userDetail.body.ticket.publicCommentCount).toBeUndefined();

    const agentDetail = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(agentDetail.body.ticket.commentCount).toBe(2);
    expect(agentDetail.body.ticket.internalNoteCount).toBeUndefined();
  });

  it('10. Prevents unauthorized ticket access, edits, and deletions between users', async () => {
    const { token: user1Token } = await createUserAndLogin({
      name: 'User One',
      email: 'u1@test.com',
      password: 'Password@123',
      role: 'user',
    });
    const { token: user2Token } = await createUserAndLogin({
      name: 'User Two',
      email: 'u2@test.com',
      password: 'Password@123',
      role: 'user',
    });

    const t = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Private billing inquiry',
        description: 'Requesting credit memo for previous invoice period.',
        category: 'Billing',
        priority: 'Low',
      });
    const ticketId = t.body.ticket._id;

    // User2 shouldn't see user1's ticket in the list or open it directly
    const listRes = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${user2Token}`);
    expect(listRes.body.tickets).toHaveLength(0);

    const detailRes = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(detailRes.status).toBe(403);

    // User1 can't bump their own ticket's priority through PATCH
    const escalateRes = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ priority: 'Critical' });
    expect(escalateRes.status).toBe(403);

    // Deleting tickets is admin-only
    const deleteRes = await request(app)
      .delete(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(deleteRes.status).toBe(403);
  });

  it('11. Handles invalid ticket IDs (400) and missing resources (404)', async () => {
    const { token } = await createUserAndLogin({
      name: 'Tester',
      email: 'tester@test.com',
      password: 'Password@123',
      role: 'admin',
    });

    const invalidIdRes = await request(app)
      .get('/api/tickets/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);
    expect(invalidIdRes.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missingRes = await request(app)
      .get(`/api/tickets/${missingId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(missingRes.status).toBe(404);
  });

  it('12. Supports search, filtering, priority sorting, pagination, and admin analytics', async () => {
    const { token: userToken } = await createUserAndLogin({
      name: 'Rohan',
      email: 'rohan@dash.com',
      password: 'Password@123',
      role: 'user',
    });
    const { token: adminToken } = await createUserAndLogin({
      name: 'Admin',
      email: 'admin@dash.com',
      password: 'Password@123',
      role: 'admin',
    });

    await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Low priority typography fix',
        description: 'Minor spacing issue on footer links.',
        category: 'General',
        priority: 'Low',
      });
    await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Critical production outage',
        description: 'Payment webhook queue is completely stalled.',
        category: 'Technical',
        priority: 'Critical',
      });

    const sortedRes = await request(app)
      .get('/api/tickets?sortBy=priority&sortOrder=desc&limit=1&page=1')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(sortedRes.status).toBe(200);
    expect(sortedRes.body.tickets[0].priority).toBe('Critical');
    expect(sortedRes.body.pagination.total).toBe(2);
    expect(sortedRes.body.pagination.totalPages).toBe(2);

    const searchRes = await request(app)
      .get('/api/tickets?search=typography')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.body.tickets).toHaveLength(1);
    // List view skips the full description to keep responses light
    expect(searchRes.body.tickets[0].description).toBeUndefined();

    const idPrefixRes = await request(app)
      .get('/api/tickets?search=HD-1002')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(idPrefixRes.body.tickets).toHaveLength(1);
    expect(idPrefixRes.body.tickets[0].ticketNumber).toBe('HD-1002');

    const oldestFirstRes = await request(app)
      .get('/api/tickets?sortBy=createdAt&sortOrder=asc&limit=1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(oldestFirstRes.body.tickets[0].ticketNumber).toBe('HD-1001');

    const analyticsRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.stats.totalUsers).toBe(2);
    expect(analyticsRes.body.stats.totalTickets).toBe(2);
    expect(analyticsRes.body.byPriority.find((p) => p.name === 'Critical').value).toBe(1);
  });

  it('13. Protects against admin self-deactivation and supports user management', async () => {
    const { user: admin, token: adminToken } = await createUserAndLogin({
      name: 'Main Admin',
      email: 'main@admin.com',
      password: 'Password@123',
      role: 'admin',
    });

    const selfDeactivate = await request(app)
      .patch(`/api/admin/users/${admin._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(400);

    const newAgent = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'New Agent',
        email: 'newagent@helpdesk.dev',
        password: 'Password@123',
        role: 'agent',
      });
    expect(newAgent.status).toBe(201);
    expect(newAgent.body.user.role).toBe('agent');

    // Deactivating the agent should block their existing token right away
    const agentLogin = await request(app).post('/api/auth/login').send({
      email: 'newagent@helpdesk.dev',
      password: 'Password@123',
    });
    expect(agentLogin.status).toBe(200);

    const deactivateRes = await request(app)
      .patch(`/api/admin/users/${newAgent.body.user._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);

    const blockedMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${agentLogin.body.token}`);
    expect(blockedMe.status).toBe(403);
  });

  it('14. Allows admin to archive and permanently delete tickets with cascading cleanup', async () => {
    const { token: userToken } = await createUserAndLogin({
      name: 'Owner',
      email: 'owner@test.com',
      password: 'Password@123',
      role: 'user',
    });
    const { token: adminToken } = await createUserAndLogin({
      name: 'Admin',
      email: 'admin2@test.com',
      password: 'Password@123',
      role: 'admin',
    });

    const t = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Temporary ticket for deletion test',
        description: 'Testing archive and cascading permanent delete.',
        category: 'General',
        priority: 'Low',
      });
    const ticketId = t.body.ticket._id;

    await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ message: 'Sample comment' });

    const archiveRes = await request(app)
      .patch(`/api/tickets/${ticketId}/archive`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.ticket.isArchived).toBe(true);

    const delRes = await request(app)
      .delete(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    expect(await Ticket.findById(ticketId)).toBeNull();
    expect(await Comment.countDocuments({ ticketId })).toBe(0);
    expect(await ActivityLog.countDocuments({ ticketId })).toBe(0);
  });

  it('15. Generates unique sequential ticket IDs under concurrent creation on empty DB', async () => {
    const { token } = await createUserAndLogin({
      name: 'Concurrent User',
      email: 'concurrent@test.com',
      password: 'Password@123',
      role: 'user',
    });

    const requests = Array.from({ length: 5 }, (_, i) =>
      request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: `Parallel request number ${i + 1}`,
          description: 'Testing atomic counter sequence under concurrent writes.',
          category: 'Technical',
          priority: 'Medium',
        })
    );

    const results = await Promise.all(requests);
    expect(results.every((r) => r.status === 201)).toBe(true);

    const numbers = results.map((r) => r.body.ticket.ticketNumber).sort();
    expect(numbers).toEqual(['HD-1001', 'HD-1002', 'HD-1003', 'HD-1004', 'HD-1005']);
  });

  it('16. Rejects malformed JSON (400), invalid assignedTo query (400), and disallowed CORS origin (403)', async () => {
    const { token } = await createUserAndLogin({
      name: 'Validation Admin',
      email: 'valadmin@test.com',
      password: 'Password@123',
      role: 'admin',
    });

    const badQuery = await request(app)
      .get('/api/tickets?assignedTo=not-an-object-id')
      .set('Authorization', `Bearer ${token}`);
    expect(badQuery.status).toBe(400);

    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');
    expect(badJson.status).toBe(400);

    const badOrigin = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-example.invalid');
    expect(badOrigin.status).toBe(403);
  });
});
