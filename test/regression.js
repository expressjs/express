'use strict';

const express = require('../');
const request = require('supertest');

describe('throw after .end()', function () {
  it('should fail gracefully', function (done) {
    const app = express();

    app.get('/', function (req, res) {
      res.end('yay');
      throw new Error('boom');
    });

    request(app)
      .get('/')
      .expect('yay')
      .expect(200, done);
  });
});

describe('mounted app after headers sent', function () {
  it('should not throw when setting X-Powered-By', function (done) {
    const app = express();
    const sub = express();

    sub.get('/', function (req, res) {
      res.end('ok');
    });

    app.use(function (req, res, next) {
      res.flushHeaders();
      next();
    });
    app.use(sub);

    request(app)
      .get('/')
      .expect('ok')
      .expect(200, done);
  });
});
