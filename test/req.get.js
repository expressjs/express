'use strict';

const express = require('../');
const request = require('supertest');
const assert = require('node:assert');

describe('req', function () {
  describe('.get(field)', function () {
    it('should return the header field value', function (done) {
      const app = express();

      app.use(function (req, res) {
        assert(req.get('Something-Else') === undefined);
        res.end(req.get('Content-Type'));
      });

      request(app)
        .post('/')
        .set('Content-Type', 'application/json')
        .expect('application/json', done);
    });

    it('should special-case Referer', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.end(req.get('Referer'));
      });

      request(app)
        .post('/')
        .set('Referrer', 'http://foobar.com')
        .expect('http://foobar.com', done);
    });

    it('should throw missing header name', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.end(req.get());
      });

      request(app)
        .get('/')
        .expect(500, /TypeError: name argument is required to req.get/, done);
    });

    it('should throw for non-string header name', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.end(req.get(42));
      });

      request(app)
        .get('/')
        .expect(500, /TypeError: name must be a string to req.get/, done);
    });

    it('should return undefined for Object.prototype properties when not sent', function (done) {
      const app = express();

      app.use(function (req, res) {
        assert.strictEqual(req.get('constructor'), undefined);
        assert.strictEqual(req.get('Constructor'), undefined);
        assert.strictEqual(req.get('__proto__'), undefined);
        assert.strictEqual(req.header('constructor'), undefined);
        assert.strictEqual(req.header('__proto__'), undefined);
        res.end('ok');
      });

      request(app)
        .get('/')
        .expect(200, 'ok', done);
    });

    it('should return own header value when Constructor header is sent', function (done) {
      const app = express();

      app.use(function (req, res) {
        assert.strictEqual(req.get('Constructor'), 'custom-value');
        assert.strictEqual(req.get('constructor'), 'custom-value');
        res.end('ok');
      });

      request(app)
        .get('/')
        .set('Constructor', 'custom-value')
        .expect(200, 'ok', done);
    });

    it('should work when req.headers has a null prototype', function (done) {
      const app = express();

      app.use(function (req, res) {
        req.headers = Object.assign(Object.create(null), { 'x-foo': 'bar' });
        assert.strictEqual(req.get('X-Foo'), 'bar');
        assert.strictEqual(req.get('constructor'), undefined);
        res.end('ok');
      });

      request(app)
        .get('/')
        .expect(200, 'ok', done);
    });
  });
});
