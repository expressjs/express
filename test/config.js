'use strict';

const assert = require('node:assert');
const express = require('..');

describe('config', function () {
  describe('.set()', function () {
    it('should set a value', function () {
      const app = express();
      app.set('foo', 'bar');
      assert.equal(app.get('foo'), 'bar');
    });

    it('should set prototype values', function () {
      const app = express();
      app.set('hasOwnProperty', 42);
      assert.strictEqual(app.get('hasOwnProperty'), 42);
    });

    it('should return the app', function () {
      const app = express();
      assert.equal(app.set('foo', 'bar'), app);
    });

    it('should return the app when undefined', function () {
      const app = express();
      assert.equal(app.set('foo', undefined), app);
    });

    it('should return set value', function () {
      const app = express();
      app.set('foo', 'bar');
      assert.strictEqual(app.set('foo'), 'bar');
    });

    it('should return undefined for prototype values', function () {
      const app = express();
      assert.strictEqual(app.set('hasOwnProperty'), undefined);
    });

    describe('"etag"', function () {
      it('should throw on bad value', function () {
        const app = express();
        assert.throws(app.set.bind(app, 'etag', 42), /unknown value/);
        assert.strictEqual(app.get('etag'), 'weak');
        assert.strictEqual(typeof app.get('etag fn'), 'function');
      });

      it('should not mutate setting when disabled and given a bad value', function () {
        const app = express();
        app.disable('etag');
        assert.throws(app.set.bind(app, 'etag', 'invalid'), /unknown value/);
        assert.strictEqual(app.get('etag'), false);
        assert.strictEqual(app.enabled('etag'), false);
        assert.strictEqual(app.get('etag fn'), undefined);
      });

      it('should set "etag fn"', function () {
        const app = express();
        const fn = function () {};
        app.set('etag', fn);
        assert.equal(app.get('etag fn'), fn);
      });
    });

    describe('"query parser"', function () {
      it('should not mutate setting when given a bad value', function () {
        const app = express();
        app.disable('query parser');
        assert.throws(app.set.bind(app, 'query parser', 'invalid'), /unknown value/);
        assert.strictEqual(app.get('query parser'), false);
        assert.strictEqual(app.enabled('query parser'), false);
        assert.strictEqual(app.get('query parser fn'), undefined);
      });
    });

    describe('"trust proxy"', function () {
      it('should set "trust proxy fn"', function () {
        const app = express();
        const fn = function () {};
        app.set('trust proxy', fn);
        assert.equal(app.get('trust proxy fn'), fn);
      });

      it('should not mutate setting when given a bad value', function () {
        const app = express();
        const fn = function () { return true; };
        app.set('trust proxy', fn);
        assert.throws(app.set.bind(app, 'trust proxy', 'not-an-ip'), /invalid IP address/);
        assert.strictEqual(app.get('trust proxy'), fn);
        assert.strictEqual(app.get('trust proxy fn'), fn);
      });

      it('should not shadow parent setting on mounted child when given a bad value', function () {
        const app = express();
        const blog = express();
        const fn = function () { return false; };

        app.set('trust proxy', fn);
        app.use(blog);

        assert.throws(blog.set.bind(blog, 'trust proxy', 'not-an-ip'), /invalid IP address/);
        assert.strictEqual(Object.prototype.hasOwnProperty.call(blog.settings, 'trust proxy'), false);
        assert.strictEqual(blog.get('trust proxy'), fn);
        assert.strictEqual(blog.get('trust proxy fn'), fn);
      });

      it('should keep default inheritance when unmounted child is given a bad value', function () {
        const app = express();
        const blog = express();
        const fn = function () { return false; };

        assert.throws(blog.set.bind(blog, 'trust proxy', 'not-an-ip'), /invalid IP address/);
        assert.strictEqual(blog.get('trust proxy'), false);

        app.set('trust proxy', fn);
        app.use(blog);

        assert.strictEqual(blog.get('trust proxy'), fn);
        assert.strictEqual(blog.get('trust proxy fn'), fn);
      });
    });
  });

  describe('.get()', function () {
    it('should return undefined when unset', function () {
      const app = express();
      assert.strictEqual(app.get('foo'), undefined);
    });

    it('should return undefined for prototype values', function () {
      const app = express();
      assert.strictEqual(app.get('hasOwnProperty'), undefined);
    });

    it('should otherwise return the value', function () {
      const app = express();
      app.set('foo', 'bar');
      assert.equal(app.get('foo'), 'bar');
    });

    describe('when mounted', function () {
      it('should default to the parent app', function () {
        const app = express();
        const blog = express();

        app.set('title', 'Express');
        app.use(blog);
        assert.equal(blog.get('title'), 'Express');
      });

      it('should given precedence to the child', function () {
        const app = express();
        const blog = express();

        app.use(blog);
        app.set('title', 'Express');
        blog.set('title', 'Some Blog');

        assert.equal(blog.get('title'), 'Some Blog');
      });

      it('should inherit "trust proxy" setting', function () {
        const app = express();
        const blog = express();

        function fn () { return false; }

        app.set('trust proxy', fn);
        assert.equal(app.get('trust proxy'), fn);
        assert.equal(app.get('trust proxy fn'), fn);

        app.use(blog);

        assert.equal(blog.get('trust proxy'), fn);
        assert.equal(blog.get('trust proxy fn'), fn);
      });

      it('should prefer child "trust proxy" setting', function () {
        const app = express();
        const blog = express();

        function fn1 () { return false; }
        function fn2 () { return true; }

        app.set('trust proxy', fn1);
        assert.equal(app.get('trust proxy'), fn1);
        assert.equal(app.get('trust proxy fn'), fn1);

        blog.set('trust proxy', fn2);
        assert.equal(blog.get('trust proxy'), fn2);
        assert.equal(blog.get('trust proxy fn'), fn2);

        app.use(blog);

        assert.equal(app.get('trust proxy'), fn1);
        assert.equal(app.get('trust proxy fn'), fn1);
        assert.equal(blog.get('trust proxy'), fn2);
        assert.equal(blog.get('trust proxy fn'), fn2);
      });
    });
  });

  describe('.enable()', function () {
    it('should set the value to true', function () {
      const app = express();
      assert.equal(app.enable('tobi'), app);
      assert.strictEqual(app.get('tobi'), true);
    });

    it('should set prototype values', function () {
      const app = express();
      app.enable('hasOwnProperty');
      assert.strictEqual(app.get('hasOwnProperty'), true);
    });
  });

  describe('.disable()', function () {
    it('should set the value to false', function () {
      const app = express();
      assert.equal(app.disable('tobi'), app);
      assert.strictEqual(app.get('tobi'), false);
    });

    it('should set prototype values', function () {
      const app = express();
      app.disable('hasOwnProperty');
      assert.strictEqual(app.get('hasOwnProperty'), false);
    });
  });

  describe('.enabled()', function () {
    it('should default to false', function () {
      const app = express();
      assert.strictEqual(app.enabled('foo'), false);
    });

    it('should return true when set', function () {
      const app = express();
      app.set('foo', 'bar');
      assert.strictEqual(app.enabled('foo'), true);
    });

    it('should default to false for prototype values', function () {
      const app = express();
      assert.strictEqual(app.enabled('hasOwnProperty'), false);
    });
  });

  describe('.disabled()', function () {
    it('should default to true', function () {
      const app = express();
      assert.strictEqual(app.disabled('foo'), true);
    });

    it('should return false when set', function () {
      const app = express();
      app.set('foo', 'bar');
      assert.strictEqual(app.disabled('foo'), false);
    });

    it('should default to true for prototype values', function () {
      const app = express();
      assert.strictEqual(app.disabled('hasOwnProperty'), true);
    });
  });
});
