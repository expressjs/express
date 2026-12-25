'use strict';

const assert = require('node:assert');
const express = require('..');
const request = require('supertest');
const utils = require('./support/utils');

describe('res', function () {
  describe('.redirect(url)', function () {
    it('should default to a 302 redirect', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('http://google.com');
      });

      request(app)
        .get('/')
        .expect('location', 'http://google.com')
        .expect(302, done);
    });

    it('should encode "url"', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('https://google.com?q=\u2603 §10');
      });

      request(app)
        .get('/')
        .expect('Location', 'https://google.com?q=%E2%98%83%20%C2%A710')
        .expect(302, done);
    });

    it('should not touch already-encoded sequences in "url"', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('https://google.com?q=%A710');
      });

      request(app)
        .get('/')
        .expect('Location', 'https://google.com?q=%A710')
        .expect(302, done);
    });
  });

  describe('.redirect(status, url)', function () {
    it('should set the response status', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect(303, 'http://google.com');
      });

      request(app)
        .get('/')
        .expect('Location', 'http://google.com')
        .expect(303, done);
    });

    it('should preserve headers and body for valid custom redirect status', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect(307, 'http://google.com');
      });

      request(app)
        .get('/')
        .set('Accept', 'text/html')
        .expect('Location', 'http://google.com')
        .expect('Vary', 'Accept')
        .expect('Content-Type', 'text/html; charset=utf-8')
        .expect(307, '<!DOCTYPE html><head><title>Temporary Redirect</title></head><body><p>Temporary Redirect. Redirecting to http://google.com</p></body>', done);
    });

    it('should not set redirect headers when status code is out of range', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect(9999, 'http://google.com');
      });

      app.use(function (err, req, res, next) {
        assert(err instanceof RangeError);
        res.status(500).json({ error: err.message });
      });

      request(app)
        .get('/')
        .set('Accept', 'text/html')
        .expect(utils.shouldNotHaveHeader('Location'))
        .expect(utils.shouldNotHaveHeader('Vary'))
        .expect('Content-Type', 'application/json; charset=utf-8')
        .expect(500, { error: 'Invalid status code: 9999. Status code must be greater than 99 and less than 1000.' }, done);
    });

    it('should not set redirect headers when status code is not an integer', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect(302.5, 'http://google.com');
      });

      app.use(function (err, req, res, next) {
        assert(err instanceof TypeError);
        res.status(500).json({ error: err.message });
      });

      request(app)
        .get('/')
        .set('Accept', 'text/html')
        .expect(utils.shouldNotHaveHeader('Location'))
        .expect(utils.shouldNotHaveHeader('Vary'))
        .expect('Content-Type', 'application/json; charset=utf-8')
        .expect(500, { error: 'Invalid status code: 302.5. Status code must be an integer.' }, done);
    });
  });

  describe('when the request method is HEAD', function () {
    it('should ignore the body', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('http://google.com');
      });

      request(app)
        .head('/')
        .expect(302)
        .expect('Location', 'http://google.com')
        .expect(utils.shouldNotHaveBody())
        .end(done);
    });
  });

  describe('when accepting html', function () {
    it('should respond with html', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('http://google.com');
      });

      request(app)
        .get('/')
        .set('Accept', 'text/html')
        .expect('Content-Type', /html/)
        .expect('Location', 'http://google.com')
        .expect(302, '<!DOCTYPE html><head><title>Found</title></head><body><p>Found. Redirecting to http://google.com</p></body>', done);
    });

    it('should escape the url', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('<la\'me>');
      });

      request(app)
        .get('/')
        .set('Host', 'http://example.com')
        .set('Accept', 'text/html')
        .expect('Content-Type', /html/)
        .expect('Location', '%3Cla\'me%3E')
        .expect(302, '<!DOCTYPE html><head><title>Found</title></head><body><p>Found. Redirecting to %3Cla&#39;me%3E</p></body>', done);
    });

    it('should not render evil javascript links in anchor href (prevent XSS)', function (done) {
      const app = express();
      const xss = 'javascript:eval(document.body.innerHTML=`<p>XSS</p>`);';
      const encodedXss = 'javascript:eval(document.body.innerHTML=%60%3Cp%3EXSS%3C/p%3E%60);';

      app.use(function (req, res) {
        res.redirect(xss);
      });

      request(app)
        .get('/')
        .set('Host', 'http://example.com')
        .set('Accept', 'text/html')
        .expect('Content-Type', /html/)
        .expect('Location', encodedXss)
        .expect(302, '<!DOCTYPE html><head><title>Found</title></head><body><p>Found. Redirecting to ' + encodedXss + '</p></body>', done);
    });

    it('should include the redirect type', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect(301, 'http://google.com');
      });

      request(app)
        .get('/')
        .set('Accept', 'text/html')
        .expect('Content-Type', /html/)
        .expect('Location', 'http://google.com')
        .expect(301, '<!DOCTYPE html><head><title>Moved Permanently</title></head><body><p>Moved Permanently. Redirecting to http://google.com</p></body>', done);
    });
  });

  describe('when accepting text', function () {
    it('should respond with text', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('http://google.com');
      });

      request(app)
        .get('/')
        .set('Accept', 'text/plain, */*')
        .expect('Content-Type', /plain/)
        .expect('Location', 'http://google.com')
        .expect(302, 'Found. Redirecting to http://google.com', done);
    });

    it('should encode the url', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('http://example.com/?param=<script>alert("hax");</script>');
      });

      request(app)
        .get('/')
        .set('Host', 'http://example.com')
        .set('Accept', 'text/plain, */*')
        .expect('Content-Type', /plain/)
        .expect('Location', 'http://example.com/?param=%3Cscript%3Ealert(%22hax%22);%3C/script%3E')
        .expect(302, 'Found. Redirecting to http://example.com/?param=%3Cscript%3Ealert(%22hax%22);%3C/script%3E', done);
    });

    it('should include the redirect type', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect(301, 'http://google.com');
      });

      request(app)
        .get('/')
        .set('Accept', 'text/plain, */*')
        .expect('Content-Type', /plain/)
        .expect('Location', 'http://google.com')
        .expect(301, 'Moved Permanently. Redirecting to http://google.com', done);
    });
  });

  describe('when accepting neither text or html', function () {
    it('should respond with an empty body', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.redirect('http://google.com');
      });

      request(app)
        .get('/')
        .set('Accept', 'application/octet-stream')
        .expect(302)
        .expect('location', 'http://google.com')
        .expect('content-length', '0')
        .expect(utils.shouldNotHaveHeader('Content-Type'))
        .expect(utils.shouldNotHaveBody())
        .end(done);
    });
  });
});
