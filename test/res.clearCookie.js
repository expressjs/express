'use strict';

const express = require('../');
const request = require('supertest');
const cookieParser = require('cookie-parser');
const assert = require('node:assert');

describe('res', function () {
  describe('.clearCookie(name)', function () {
    it('should set a cookie passed expiry', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.clearCookie('sid').end();
      });

      request(app)
        .get('/')
        .expect('Set-Cookie', 'sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT')
        .expect(200, done);
    });
  });

  describe('.clearCookie(name, options)', function () {
    it('should set the given params', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.clearCookie('sid', { path: '/admin' }).end();
      });

      request(app)
        .get('/')
        .expect('Set-Cookie', 'sid=; Path=/admin; Expires=Thu, 01 Jan 1970 00:00:00 GMT')
        .expect(200, done);
    });

    it('should ignore maxAge', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.clearCookie('sid', { path: '/admin', maxAge: 1000 }).end();
      });

      request(app)
        .get('/')
        .expect('Set-Cookie', 'sid=; Path=/admin; Expires=Thu, 01 Jan 1970 00:00:00 GMT')
        .expect(200, done);
    });

    it('should ignore user supplied expires param', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.clearCookie('sid', { path: '/admin', expires: new Date() }).end();
      });

      request(app)
        .get('/')
        .expect('Set-Cookie', 'sid=; Path=/admin; Expires=Thu, 01 Jan 1970 00:00:00 GMT')
        .expect(200, done);
    });

    it('should ignore signed option when secret is not set', function (done) {
      const app = express();
      const options = { path: '/admin', signed: true };

      app.use(cookieParser());

      app.use(function (req, res) {
        res.clearCookie('sid', options);
        assert.strictEqual(options.signed, true);
        res.end();
      });

      request(app)
        .get('/')
        .expect('Set-Cookie', 'sid=; Path=/admin; Expires=Thu, 01 Jan 1970 00:00:00 GMT')
        .expect(200, done);
    });

    it('should ignore signed option when secret is set', function (done) {
      const app = express();
      const options = { path: '/admin', signed: true };

      app.use(cookieParser('foo bar baz'));

      app.use(function (req, res) {
        res.clearCookie('sid', options);
        assert.strictEqual(options.signed, true);
        res.end();
      });

      request(app)
        .get('/')
        .expect('Set-Cookie', 'sid=; Path=/admin; Expires=Thu, 01 Jan 1970 00:00:00 GMT')
        .expect(200, done);
    });
  });
});
