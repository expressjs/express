'use strict';

const assert = require('node:assert');
const { Buffer } = require('node:buffer');
const express = require('..');
const methods = require('../lib/utils').methods;
const request = require('supertest');
const utils = require('./support/utils');

const shouldSkipQuery = require('./support/utils').shouldSkipQuery;

describe('res', function () {
  describe('.send()', function () {
    it('should set body to ""', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send();
      });

      request(app)
        .get('/')
        .expect(200, '', done);
    });
  });

  describe('.send(null)', function () {
    it('should set body to ""', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send(null);
      });

      request(app)
        .get('/')
        .expect('Content-Length', '0')
        .expect(200, '', done);
    });
  });

  describe('.send(undefined)', function () {
    it('should set body to ""', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send(undefined);
      });

      request(app)
        .get('/')
        .expect(200, '', done);
    });
  });

  describe('.send(Number)', function () {
    it('should send as application/json', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send(1000);
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'application/json; charset=utf-8')
        .expect(200, '1000', done);
    });
  });

  describe('.send(String)', function () {
    it('should send as html', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send('<p>hey</p>');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/html; charset=utf-8')
        .expect(200, '<p>hey</p>', done);
    });

    it('should set ETag', function (done) {
      const app = express();

      app.use(function (req, res) {
        const str = Array(1000).join('-');
        res.send(str);
      });

      request(app)
        .get('/')
        .expect('ETag', 'W/"3e7-qPnkJ3CVdVhFJQvUBfF10TmVA7g"')
        .expect(200, done);
    });

    it('should not override Content-Type', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.set('Content-Type', 'text/plain').send('hey');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/plain; charset=utf-8')
        .expect(200, 'hey', done);
    });

    it('should override charset in Content-Type', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.set('Content-Type', 'text/plain; charset=iso-8859-1').send('hey');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/plain; charset=utf-8')
        .expect(200, 'hey', done);
    });

    it('should preserve existing parameters when adding charset', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.set('Content-Type', 'text/plain; foo=bar').send('hey');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/plain; foo=bar; charset=utf-8')
        .expect(200, 'hey', done);
    });

    it('should not throw on a Content-Type that fails to parse', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.set('Content-Type', 'text/plain; foo').send('hey');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/plain; charset=utf-8')
        .expect(200, 'hey', done);
    });

    it('should keep charset in Content-Type for Buffers', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.set('Content-Type', 'text/plain; charset=iso-8859-1').send(Buffer.from('hi'));
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/plain; charset=iso-8859-1')
        .expect(200, 'hi', done);
    });
  });

  describe('.send(Buffer)', function () {
    it('should send as octet-stream', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send(Buffer.from('hello'));
      });

      request(app)
        .get('/')
        .expect(200)
        .expect('Content-Type', 'application/octet-stream')
        .expect(utils.shouldHaveBody(Buffer.from('hello')))
        .end(done);
    });

    it('should set ETag', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send(Buffer.alloc(999, '-'));
      });

      request(app)
        .get('/')
        .expect('ETag', 'W/"3e7-qPnkJ3CVdVhFJQvUBfF10TmVA7g"')
        .expect(200, done);
    });

    it('should not override Content-Type', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.set('Content-Type', 'text/plain').send(Buffer.from('hey'));
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/plain; charset=utf-8')
        .expect(200, 'hey', done);
    });

    it('should accept Uint8Array', function (done) {
      const app = express();
      app.use(function (req, res) {
        const encodedHey = new TextEncoder().encode('hey');
        res.set('Content-Type', 'text/plain').send(encodedHey);
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/plain; charset=utf-8')
        .expect(200, 'hey', done);
    });

    it('should send only the bytes of a typed array window', function (done) {
      const app = express();
      const body = new Uint16Array([0xffff, 0x0102, 0x0304, 0xeeee]).subarray(1, 3);
      const bytes = Buffer.from(body.buffer, body.byteOffset, body.byteLength);

      app.use(function (req, res) {
        res.send(body);
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'application/octet-stream')
        .expect('Content-Length', String(bytes.length))
        .expect('ETag', app.get('etag fn')(bytes))
        .expect(200)
        .expect(function (res) {
          assert.deepStrictEqual(res.body, bytes);
        })
        .end(done);
    });

    it('should send the bytes of other typed arrays when etag is disabled', function (done) {
      const app = express();
      const body = new Uint16Array([0x0102, 0x0304]);
      const bytes = Buffer.from(body.buffer);
      app.set('etag', false);

      app.use(function (req, res) {
        res.send(body);
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'application/octet-stream')
        .expect('Content-Length', String(bytes.length))
        .expect(200)
        .expect(function (res) {
          assert.deepStrictEqual(res.body, bytes);
          assert.strictEqual(res.headers.etag, undefined);
        })
        .end(done);
    });

    it('should send only the bytes of a DataView window', function (done) {
      const app = express();
      const body = new DataView(new Uint8Array([0xaa, 0, 0xff, 0x80, 0xbb]).buffer, 1, 3);

      app.use(function (req, res) {
        res.send(body);
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'application/octet-stream')
        .expect('Content-Length', '3')
        .expect(200)
        .expect(function (res) {
          assert.deepStrictEqual(res.body, Buffer.from([0, 0xff, 0x80]));
        })
        .end(done);
    });

    it('should send the raw bytes of a large typed array', function (done) {
      const app = express();
      const body = new Uint16Array(1001).fill(0x0102);
      const bytes = Buffer.from(body.buffer);

      app.use(function (req, res) {
        res.send(body);
      });

      request(app)
        .get('/')
        .expect('Content-Length', String(bytes.length))
        .expect('ETag', app.get('etag fn')(bytes))
        .expect(200)
        .expect(function (res) {
          assert.deepStrictEqual(res.body, bytes);
        })
        .end(done);
    });

    it('should report view length and etag without sending a HEAD body', function (done) {
      const app = express();
      const body = new Uint16Array([0xffff, 0x0102, 0x0304, 0xeeee]).subarray(1, 3);
      const bytes = Buffer.from(body.buffer, body.byteOffset, body.byteLength);

      app.use(function (req, res) {
        res.send(body);
      });

      request(app)
        .head('/')
        .expect('Content-Length', String(bytes.length))
        .expect('ETag', app.get('etag fn')(bytes))
        .expect(200)
        .expect(function (res) {
          assert.strictEqual(res.text, undefined);
          assert.deepStrictEqual(res.body, {});
        })
        .end(done);
    });

    it('should return 304 for a matching raw-byte view etag', function (done) {
      const app = express();
      const body = new Uint16Array([0xffff, 0x0102, 0x0304, 0xeeee]).subarray(1, 3);
      const bytes = Buffer.from(body.buffer, body.byteOffset, body.byteLength);

      app.use(function (req, res) {
        res.send(body);
      });

      request(app)
        .get('/')
        .set('If-None-Match', app.get('etag fn')(bytes))
        .expect(304)
        .expect(function (res) {
          assert.strictEqual(res.headers['content-length'], undefined);
          assert.strictEqual(res.text, '');
        })
        .end(done);
    });

    it('should not override ETag', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.type('text/plain').set('ETag', '"foo"').send(Buffer.from('hey'));
      });

      request(app)
        .get('/')
        .expect('ETag', '"foo"')
        .expect(200, 'hey', done);
    });
  });

  describe('.send(Object)', function () {
    it('should send as application/json', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send({ name: 'tobi' });
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'application/json; charset=utf-8')
        .expect(200, '{"name":"tobi"}', done);
    });
  });

  describe('when the request method is HEAD', function () {
    it('should ignore the body', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.send('yay');
      });

      request(app)
        .head('/')
        .expect(200)
        .expect(utils.shouldNotHaveBody())
        .end(done);
    });
  });

  describe('when .statusCode is 204', function () {
    it('should strip Content-* fields, Transfer-Encoding field, and body', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.status(204).set('Transfer-Encoding', 'chunked').send('foo');
      });

      request(app)
        .get('/')
        .expect(utils.shouldNotHaveHeader('Content-Type'))
        .expect(utils.shouldNotHaveHeader('Content-Length'))
        .expect(utils.shouldNotHaveHeader('Transfer-Encoding'))
        .expect(204, '', done);
    });
  });

  describe('when .statusCode is 205', function () {
    it('should strip Transfer-Encoding field and body, set Content-Length', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.status(205).set('Transfer-Encoding', 'chunked').send('foo');
      });

      request(app)
        .get('/')
        .expect(utils.shouldNotHaveHeader('Transfer-Encoding'))
        .expect('Content-Length', '0')
        .expect(205, '', done);
    });
  });

  describe('when .statusCode is 304', function () {
    it('should strip Content-* fields, Transfer-Encoding field, and body', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.status(304).set('Transfer-Encoding', 'chunked').send('foo');
      });

      request(app)
        .get('/')
        .expect(utils.shouldNotHaveHeader('Content-Type'))
        .expect(utils.shouldNotHaveHeader('Content-Length'))
        .expect(utils.shouldNotHaveHeader('Transfer-Encoding'))
        .expect(304, '', done);
    });
  });

  it('should always check regardless of length', function (done) {
    const app = express();
    const etag = '"asdf"';

    app.use(function (req, res, next) {
      res.set('ETag', etag);
      res.send('hey');
    });

    request(app)
      .get('/')
      .set('If-None-Match', etag)
      .expect(304, done);
  });

  it('should respond with 304 Not Modified when fresh', function (done) {
    const app = express();
    const etag = '"asdf"';

    app.use(function (req, res) {
      const str = Array(1000).join('-');
      res.set('ETag', etag);
      res.send(str);
    });

    request(app)
      .get('/')
      .set('If-None-Match', etag)
      .expect(304, done);
  });

  it('should not perform freshness check unless 2xx or 304', function (done) {
    const app = express();
    const etag = '"asdf"';

    app.use(function (req, res, next) {
      res.status(500);
      res.set('ETag', etag);
      res.send('hey');
    });

    request(app)
      .get('/')
      .set('If-None-Match', etag)
      .expect('hey')
      .expect(500, done);
  });

  it('should not support jsonp callbacks', function (done) {
    const app = express();

    app.use(function (req, res) {
      res.send({ foo: 'bar' });
    });

    request(app)
      .get('/?callback=foo')
      .expect('{"foo":"bar"}', done);
  });

  it('should be chainable', function (done) {
    const app = express();

    app.use(function (req, res) {
      assert.equal(res.send('hey'), res);
    });

    request(app)
      .get('/')
      .expect(200, 'hey', done);
  });

  describe('"etag" setting', function () {
    describe('when enabled', function () {
      it('should send ETag', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.send('kajdslfkasdf');
        });

        app.enable('etag');

        request(app)
          .get('/')
          .expect('ETag', 'W/"c-IgR/L5SF7CJQff4wxKGF/vfPuZ0"')
          .expect(200, done);
      });

      methods.forEach(function (method) {
        if (method === 'connect') return;

        it('should send ETag in response to ' + method.toUpperCase() + ' request', function (done) {
          if (method === 'query' && shouldSkipQuery(process.versions.node)) {
            this.skip();
          }
          const app = express();

          app[method]('/', function (req, res) {
            res.send('kajdslfkasdf');
          });

          request(app)[method]('/')
            .expect('ETag', 'W/"c-IgR/L5SF7CJQff4wxKGF/vfPuZ0"')
            .expect(200, done);
        });
      });

      it('should send ETag for empty string response', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.send('');
        });

        app.enable('etag');

        request(app)
          .get('/')
          .expect('ETag', 'W/"0-2jmj7l5rSw0yVb/vlWAYkK/YBwk"')
          .expect(200, done);
      });

      it('should send ETag for long response', function (done) {
        const app = express();

        app.use(function (req, res) {
          const str = Array(1000).join('-');
          res.send(str);
        });

        app.enable('etag');

        request(app)
          .get('/')
          .expect('ETag', 'W/"3e7-qPnkJ3CVdVhFJQvUBfF10TmVA7g"')
          .expect(200, done);
      });

      it('should not override ETag when manually set', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.set('etag', '"asdf"');
          res.send('hello!');
        });

        app.enable('etag');

        request(app)
          .get('/')
          .expect('ETag', '"asdf"')
          .expect(200, done);
      });

      it('should not send ETag for res.send()', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.send();
        });

        app.enable('etag');

        request(app)
          .get('/')
          .expect(utils.shouldNotHaveHeader('ETag'))
          .expect(200, done);
      });
    });

    describe('when disabled', function () {
      it('should send no ETag', function (done) {
        const app = express();

        app.use(function (req, res) {
          const str = Array(1000).join('-');
          res.send(str);
        });

        app.disable('etag');

        request(app)
          .get('/')
          .expect(utils.shouldNotHaveHeader('ETag'))
          .expect(200, done);
      });

      it('should send ETag when manually set', function (done) {
        const app = express();

        app.disable('etag');

        app.use(function (req, res) {
          res.set('etag', '"asdf"');
          res.send('hello!');
        });

        request(app)
          .get('/')
          .expect('ETag', '"asdf"')
          .expect(200, done);
      });
    });

    describe('when "strong"', function () {
      it('should send strong ETag', function (done) {
        const app = express();

        app.set('etag', 'strong');

        app.use(function (req, res) {
          res.send('hello, world!');
        });

        request(app)
          .get('/')
          .expect('ETag', '"d-HwnTDHB9U/PRbFMN1z1wps51lqk"')
          .expect(200, done);
      });
    });

    describe('when "weak"', function () {
      it('should send weak ETag', function (done) {
        const app = express();

        app.set('etag', 'weak');

        app.use(function (req, res) {
          res.send('hello, world!');
        });

        request(app)
          .get('/')
          .expect('ETag', 'W/"d-HwnTDHB9U/PRbFMN1z1wps51lqk"')
          .expect(200, done);
      });
    });

    describe('when a function', function () {
      it('should send custom ETag', function (done) {
        const app = express();

        app.set('etag', function (body, encoding) {
          const chunk = !Buffer.isBuffer(body)
            ? Buffer.from(body, encoding)
            : body;
          assert.strictEqual(chunk.toString(), 'hello, world!');
          return '"custom"';
        });

        app.use(function (req, res) {
          res.send('hello, world!');
        });

        request(app)
          .get('/')
          .expect('ETag', '"custom"')
          .expect(200, done);
      });

      it('should not send falsy ETag', function (done) {
        const app = express();

        app.set('etag', function (body, encoding) {
          return undefined;
        });

        app.use(function (req, res) {
          res.send('hello, world!');
        });

        request(app)
          .get('/')
          .expect(utils.shouldNotHaveHeader('ETag'))
          .expect(200, done);
      });
    });
  });

  describe('when Transfer-Encoding header is present', function () {
    const transferEncodings = [
      'chunked',
      'compress',
      'deflate',
      'gzip'
    ];

    transferEncodings.forEach(function (encoding) {
      it('should not add Content-Length header if Transfer-Encoding header is equal to ' + encoding, function (done) {
        const app = express();

        app.use(function (_, res) {
          res.status(200).set('Transfer-Encoding', encoding).send('');
        });

        request(app)
          .get('/')
          .expect(utils.shouldNotHaveHeader('Content-Length'))
          .expect(utils.shouldHaveHeader('Transfer-Encoding'))
          .expect(200, '', done);
      });
    });

    it('should still generate an ETag', function (done) {
      const app = express();

      app.use(function (_, res) {
        res.set('Transfer-Encoding', 'chunked').send('hello');
      });

      request(app)
        .get('/')
        .expect(utils.shouldNotHaveHeader('Content-Length'))
        .expect(utils.shouldHaveHeader('Transfer-Encoding'))
        .expect('ETag', 'W/"5-qvTGHdzF6KLavt4PO0gs2a6pQ00"')
        .expect(200, 'hello', done);
    });
  });
});
