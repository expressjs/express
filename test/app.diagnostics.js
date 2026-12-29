'use strict';

const assert = require('node:assert');
const dc = require('node:diagnostics_channel');
const express = require('..');
const request = require('supertest');

// tracingChannel is not available in every supported Node.js version, and on
// Node.js 19 only the first test that subscribes receives events
const isNode19 = process.versions.node.split('.')[0] === '19';
const describeTracing = dc.tracingChannel && !isNode19 ? describe : describe.skip;

describeTracing('app diagnostics channel', function () {
  let channel;
  let events;
  let subscribers;

  beforeEach(function () {
    events = [];
    channel = dc.tracingChannel('express.router.request');
    subscribers = {
      start: function (ctx) { events.push({ type: 'start', app: ctx.req.app, ctx }); },
      end: function () {},
      asyncStart: function () {},
      asyncEnd: function () {},
      error: function (ctx) { events.push({ type: 'error', app: ctx.req.app, ctx }); }
    };
    channel.subscribe(subscribers);
  });

  afterEach(function () {
    channel.unsubscribe(subscribers);
  });

  function summary (type) {
    return events.filter(function (event) {
      return event.type === type;
    }).map(function (event) {
      return [event.ctx.handler.name, event.ctx.route];
    });
  }

  it('should trace middleware and route handlers', function (done) {
    const app = express();

    app.use(function logger (req, res, next) { next(); });
    app.get('/user/:id', function show (req, res) { res.send(req.params.id); });

    request(app)
      .get('/user/42')
      .expect(200, '42', function (err) {
        if (err) return done(err);
        assert.deepStrictEqual(summary('start'), [['logger', '/'], ['show', '/user/:id']]);
        assert.deepStrictEqual(summary('error'), []);
        events.forEach(function (event) {
          assert.strictEqual(event.app, app);
          assert.strictEqual(event.ctx.res.app, app);
        });
        done();
      });
  });

  it('should trace app.param() callbacks', function (done) {
    const app = express();

    app.param('id', function loadUser (req, res, next, id) {
      req.user = 'user ' + id;
      next();
    });
    app.get('/user/:id', function show (req, res) { res.send(req.user); });

    request(app)
      .get('/user/42')
      .expect(200, 'user 42', function (err) {
        if (err) return done(err);
        assert.deepStrictEqual(summary('start'), [['loadUser', '/user/:id'], ['show', '/user/:id']]);
        assert.strictEqual(events[0].ctx.param, 'id');
        done();
      });
  });

  it('should trace handlers in mounted apps', function (done) {
    const app = express();
    const admin = express();

    admin.get('/user/:id', function show (req, res) { res.send(req.params.id); });
    app.use('/admin', admin);
    app.use(function notFound (req, res) { res.sendStatus(404); });

    request(app)
      .get('/admin/user/42')
      .expect(200, '42', function (err) {
        if (err) return done(err);
        assert.deepStrictEqual(summary('start'), [['mounted_app', '/admin'], ['show', '/user/:id']]);
        assert.strictEqual(events[0].app, app);
        assert.strictEqual(events[1].app, admin);
        done();
      });
  });

  it('should report an error from a mounted app once, where it originates', function (done) {
    const app = express();
    const admin = express();
    const error = new Error('boom');

    admin.get('/', function fail (req, res, next) { next(error); });
    app.use('/admin', admin);
    app.use(function onError (err, req, res, next) {
      res.status(500).send(err.message);
    });

    request(app)
      .get('/admin')
      .expect(500, 'boom', function (err) {
        if (err) return done(err);
        assert.deepStrictEqual(summary('error'), [['fail', '/']]);

        const last = events[events.length - 1];
        assert.strictEqual(last.ctx.handler.name, 'onError');
        assert.strictEqual(last.ctx.errorHandler, true);
        assert.strictEqual(last.ctx.incomingError, error);
        assert.strictEqual(last.app, app);
        done();
      });
  });
});
