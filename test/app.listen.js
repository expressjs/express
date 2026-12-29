'use strict';

const express = require('../');
const assert = require('node:assert');
const http = require('node:http');
const request = require('supertest');

describe('app.listen()', function () {
  const setPrototypeOf = Object.setPrototypeOf;

  afterEach(function () {
    Object.setPrototypeOf = setPrototypeOf;
  });

  it('should wrap with an HTTP server', function (done) {
    const app = express();

    const server = app.listen(0, function () {
      server.close(done);
    });
  });
  it('should callback on HTTP server errors', function (done) {
    const app1 = express();
    const app2 = express();

    const server1 = app1.listen(0, function (err) {
      assert(!err);
      app2.listen(server1.address().port, function (err) {
        assert(err.code === 'EADDRINUSE');
        server1.close();
        done();
      });
    });
  });
  it('accepts port + hostname + backlog + callback', function (done) {
    const app = express();
    const server = app.listen(0, '127.0.0.1', 5, function () {
      const { address, port } = server.address();
      assert.strictEqual(address, '127.0.0.1');
      assert(Number.isInteger(port) && port > 0);
      // backlog isn’t directly inspectable, but if no error was thrown
      // we know it was accepted.
      server.close(done);
    });
  });
  it('accepts just a callback (no args)', function (done) {
    const app = express();
    // same as app.listen(0, done)
    const server = app.listen();
    server.close(done);
  });

  it('should not invoke callback more than once', function (done) {
    const app = express();
    let count = 0;
    const server = app.listen(0, function () {
      count++;
    });

    server.once('listening', function () {
      server.emit('error', new Error('boom'));
      server.close(function (err) {
        assert.ifError(err);
        assert.strictEqual(count, 1);
        done();
      });
    });
  });

  it('should create req and res with the app prototypes', function (done) {
    const app = express();
    let switches = 0;

    Object.setPrototypeOf = function (obj, proto) {
      if (proto === app.request || proto === app.response) switches++;
      return setPrototypeOf(obj, proto);
    };

    app.use(function (req, res) {
      assert.strictEqual(Object.getPrototypeOf(req), app.request);
      assert.strictEqual(Object.getPrototypeOf(res), app.response);
      assert(req instanceof http.IncomingMessage);
      assert(res instanceof http.ServerResponse);
      res.send(String(switches));
    });

    const server = app.listen(0, function (err) {
      if (err) return done(err);
      request(server)
        .get('/')
        .expect(200, '0', function (err) {
          server.close(function () { done(err); });
        });
    });
  });

  it('should switch prototypes when they are replaced after listen', function (done) {
    const app = express();

    app.use(function (req, res) {
      assert.strictEqual(Object.getPrototypeOf(req), app.request);
      assert.strictEqual(Object.getPrototypeOf(res), app.response);
      res.send('ok');
    });

    const server = app.listen(0, function (err) {
      if (err) return done(err);
      app.request = Object.create(app.request);
      app.response = Object.create(app.response);

      request(server)
        .get('/')
        .expect(200, 'ok', function (err) {
          server.close(function () { done(err); });
        });
    });
  });

  it('should switch prototypes for a mounted app', function (done) {
    const app = express();
    const blog = express();

    blog.use(function (req, res, next) {
      assert.strictEqual(Object.getPrototypeOf(req), blog.request);
      assert.strictEqual(Object.getPrototypeOf(res), blog.response);
      next();
    });

    app.use('/blog', blog);

    app.use(function (req, res) {
      assert.strictEqual(Object.getPrototypeOf(req), app.request);
      assert.strictEqual(Object.getPrototypeOf(res), app.response);
      res.send('ok');
    });

    const server = app.listen(0, function (err) {
      if (err) return done(err);
      request(server)
        .get('/blog')
        .expect(200, 'ok', function (err) {
          server.close(function () { done(err); });
        });
    });
  });

  it('server.address() gives a { address, port, family } object', function (done) {
    const app = express();
    const server = app.listen(0, () => {
      const addr = server.address();
      assert(addr && typeof addr === 'object');
      assert.strictEqual(typeof addr.address, 'string');
      assert(Number.isInteger(addr.port) && addr.port > 0);
      assert(typeof addr.family === 'string');
      server.close(done);
    });
  });
});
