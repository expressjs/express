'use strict';

const assert = require('node:assert');
const ejs = require('ejs');
const express = require('..');
const path = require('node:path');
const { promisify } = require('node:util');
const tmpl = require('./support/tmpl');

describe('app', function () {
  describe('.render(name, fn)', function () {
    it('should support absolute paths', function (done) {
      const app = createApp();

      app.locals.user = { name: 'tobi' };

      app.render(path.join(__dirname, 'fixtures', 'user.tmpl'), function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<p>tobi</p>');
        done();
      });
    });

    it('should support absolute paths with "view engine"', function (done) {
      const app = createApp();

      app.set('view engine', 'tmpl');
      app.locals.user = { name: 'tobi' };

      app.render(path.join(__dirname, 'fixtures', 'user'), function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<p>tobi</p>');
        done();
      });
    });

    it('should throw without a view engine or file extension', function () {
      const app = express();

      assert.throws(function () {
        app.render('user', function () {
          assert.fail('render callback should not be called');
        });
      }, /No default engine was specified and no extension was provided\./);
    });

    it('should throw when the view engine module does not exist', function () {
      const app = express();

      app.set('view engine', 'express-test-missing-engine');

      assert.throws(function () {
        app.render('user', function () {
          assert.fail('render callback should not be called');
        });
      }, {
        code: 'MODULE_NOT_FOUND',
        message: /^Cannot find module 'express-test-missing-engine'(?:\n|$)/
      });
    });

    it('should expose app.locals', function (done) {
      const app = createApp();

      app.set('views', path.join(__dirname, 'fixtures'));
      app.locals.user = { name: 'tobi' };

      app.render('user.tmpl', function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<p>tobi</p>');
        done();
      });
    });

    it('should support index.<engine>', function (done) {
      const app = createApp();

      app.set('views', path.join(__dirname, 'fixtures'));
      app.set('view engine', 'tmpl');

      app.render('blog/post', function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<h1>blog post</h1>');
        done();
      });
    });

    it('should handle render error throws', function (done) {
      const app = express();

      function View (name, options) {
        this.name = name;
        this.path = 'fale';
      }

      View.prototype.render = function (options, fn) {
        throw new Error('err!');
      };

      app.set('view', View);

      app.render('something', function (err, str) {
        assert.ok(err);
        assert.strictEqual(err.message, 'err!');
        done();
      });
    });

    describe('when the file does not exist', function () {
      it('should provide a helpful error', function (done) {
        const app = createApp();

        app.set('views', path.join(__dirname, 'fixtures'));
        app.render('rawr.tmpl', function (err) {
          assert.ok(err);
          assert.equal(err.message, 'Failed to lookup view "rawr.tmpl" in views directory "' + path.join(__dirname, 'fixtures') + '"');
          done();
        });
      });
    });

    describe('when an error occurs', function () {
      it('should invoke the callback', function (done) {
        const app = createApp();

        app.set('views', path.join(__dirname, 'fixtures'));

        app.render('user.tmpl', function (err) {
          assert.ok(err);
          assert.equal(err.name, 'RenderError');
          done();
        });
      });

      it('should pass a sync engine throw to the callback on first render', function (done) {
        const app = express();
        const error = new Error('render failed');

        app.engine('tmpl', function () {
          throw error;
        });
        app.set('views', path.join(__dirname, 'fixtures'));

        app.render('user.tmpl', function (err) {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('when an extension is given', function () {
      it('should render the template', function (done) {
        const app = createApp();

        app.set('views', path.join(__dirname, 'fixtures'));

        app.render('email.tmpl', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(str, '<p>This is an email</p>');
          done();
        });
      });
    });

    describe('when "view engine" is given', function () {
      it('should render the template', function (done) {
        const app = createApp();

        app.set('view engine', 'tmpl');
        app.set('views', path.join(__dirname, 'fixtures'));

        app.render('email', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(str, '<p>This is an email</p>');
          done();
        });
      });
    });

    describe('when "views" is given', function () {
      it('should lookup the file in the path', function (done) {
        const app = createApp();

        app.set('views', path.join(__dirname, 'fixtures', 'default_layout'));
        app.locals.user = { name: 'tobi' };

        app.render('user.tmpl', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(str, '<p>tobi</p>');
          done();
        });
      });

      describe('when array of paths', function () {
        it('should lookup the file in the path', function (done) {
          const app = createApp();
          const views = [
            path.join(__dirname, 'fixtures', 'local_layout'),
            path.join(__dirname, 'fixtures', 'default_layout')
          ];

          app.set('views', views);
          app.locals.user = { name: 'tobi' };

          app.render('user.tmpl', function (err, str) {
            if (err) return done(err);
            assert.strictEqual(str, '<span>tobi</span>');
            done();
          });
        });

        it('should lookup in later paths until found', function (done) {
          const app = createApp();
          const views = [
            path.join(__dirname, 'fixtures', 'local_layout'),
            path.join(__dirname, 'fixtures', 'default_layout')
          ];

          app.set('views', views);
          app.locals.name = 'tobi';

          app.render('name.tmpl', function (err, str) {
            if (err) return done(err);
            assert.strictEqual(str, '<p>tobi</p>');
            done();
          });
        });

        it('should continue past an empty-string root', function (done) {
          const app = createApp();

          app.set('views', ['', path.join(__dirname, 'fixtures')]);
          app.locals.user = { name: 'tobi' };

          app.render('user.tmpl', function (err, str) {
            if (err) return done(err);
            assert.strictEqual(str, '<p>tobi</p>');
            done();
          });
        });

        it('should continue looking up after an ENOTDIR stat error', function (done) {
          const app = createApp();
          const views = [
            path.join(__dirname, 'fixtures', 'user.tmpl'),
            path.join(__dirname, 'fixtures')
          ];

          app.set('views', views);
          app.locals.user = { name: 'tobi' };

          app.render('user.tmpl', function (err, str) {
            if (err) return done(err);
            assert.strictEqual(str, '<p>tobi</p>');
            done();
          });
        });

        it('should error if file does not exist', function (done) {
          const app = createApp();
          const views = [
            path.join(__dirname, 'fixtures', 'local_layout'),
            path.join(__dirname, 'fixtures', 'default_layout')
          ];

          app.set('views', views);
          app.locals.name = 'tobi';

          app.render('pet.tmpl', function (err, str) {
            assert.ok(err);
            assert.equal(err.message, 'Failed to lookup view "pet.tmpl" in views directories "' + views[0] + '" or "' + views[1] + '"');
            done();
          });
        });
      });
    });

    describe('when a "view" constructor is given', function () {
      it('should create an instance of it', function (done) {
        const app = express();

        function View (name, options) {
          this.name = name;
          this.path = 'path is required by application.js as a signal of success even though it is not used there.';
        }

        View.prototype.render = function (options, fn) {
          fn(null, 'abstract engine');
        };

        app.set('view', View);

        app.render('something', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(str, 'abstract engine');
          done();
        });
      });

      it('should error when a custom view leaves path unset', function (done) {
        const app = express();

        function View (name, options) {
          this.name = name;
          this.root = options.root;
        }

        View.prototype.render = function () {
          throw new Error('render should not be called');
        };

        app.set('view', View);

        app.render('something', function (err) {
          assert.ok(err);
          assert.match(err.message, /^Failed to lookup view "something"/);
          done();
        });
      });

      it('should honor a View subclass that clears path to deny a view', function (done) {
        const app = express();
        const BaseView = app.get('view');

        app.engine('tmpl', function (file, options, fn) {
          fn(null, 'served');
        });
        app.set('views', path.join(__dirname, 'fixtures'));

        function DenyView (name, options) {
          BaseView.call(this, name, options);
          this.path = null;
        }

        DenyView.prototype = Object.create(BaseView.prototype);
        DenyView.prototype.constructor = DenyView;

        app.set('view', DenyView);

        app.render('user.tmpl', function (err) {
          assert.ok(err, 'denied view must not be served');
          assert.match(err.message, /^Failed to lookup view "user\.tmpl"/);
          done();
        });
      });
    });

    describe('engine caching', function () {
      it('should cache an automatically loaded engine', function (done) {
        const app = express();

        app.disable('view cache');
        app.set('views', path.join(__dirname, 'fixtures'));
        app.locals.user = { name: 'tobi' };

        assert.strictEqual(app.engines['.ejs'], undefined);

        app.render('user.ejs', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(str, '<p>tobi</p>');
          assert.strictEqual(app.engines['.ejs'], ejs.__express);
          done();
        });
      });

      it('should use a replacement engine on subsequent renders', function (done) {
        const app = express();
        let calls = 0;

        // Construct a new View on each render so its cached engine is exercised.
        app.disable('view cache');
        app.set('views', path.join(__dirname, 'fixtures'));
        app.locals.user = { name: 'tobi' };

        app.render('user.ejs', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(str, '<p>tobi</p>');

          const engine = app.engines['.ejs'];
          assert.strictEqual(engine, ejs.__express);

          app.engine('ejs', function (file, options, callback) {
            calls++;
            engine(file, options, callback);
          });
          app.locals.user = { name: 'loki' };

          app.render('user.ejs', function (err2, str2) {
            if (err2) return done(err2);
            assert.strictEqual(str2, '<p>loki</p>');
            assert.strictEqual(calls, 1);
            done();
          });
        });
      });
    });

    describe('caching', function () {
      it('should look up a cached name again when the views directory changes', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        app.enable('view cache');
        app.locals.user = { name: 'tobi' };

        app.set('views', path.join(__dirname, 'fixtures', 'default_layout'));
        assert.strictEqual(await render('user.tmpl'), '<p>tobi</p>');

        app.set('views', path.join(__dirname, 'fixtures', 'local_layout'));
        assert.strictEqual(await render('user.tmpl'), '<span>tobi</span>');
      });

      it('should use the current default engine for a cached name', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        app.set('views', path.join(__dirname, 'fixtures'));
        app.locals.user = { name: 'tobi' };
        app.engine('html', function (file, options, done) { done(null, 'html'); });

        app.set('view engine', 'tmpl');
        assert.strictEqual(await render('user', { cache: true }), '<p>tobi</p>');

        app.set('view engine', 'html');
        assert.strictEqual(await render('user', { cache: true }), 'html');
      });

      it('should use a replacement engine for cached views', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        app.enable('view cache');
        app.set('views', path.join(__dirname, 'fixtures'));
        app.locals.user = { name: 'tobi' };

        assert.strictEqual(await render('user.tmpl'), '<p>tobi</p>');
        app.engine('tmpl', function (file, options, done) { done(null, 'updated'); });
        assert.strictEqual(await render('user.tmpl'), 'updated');
      });

      it('should use the replacement View constructor for cached names', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        app.enable('view cache');
        app.set('views', path.join(__dirname, 'fixtures'));
        app.locals.user = { name: 'tobi' };

        assert.strictEqual(await render('user.tmpl'), '<p>tobi</p>');
        app.set('view', function View (name) {
          this.path = name;
          this.render = function (options, done) { done(null, 'updated'); };
        });
        assert.strictEqual(await render('user.tmpl'), 'updated');
      });

      it('should follow changes to inherited engines and default extensions', async function () {
        const parent = createApp();
        const child = express();
        const render = promisify(child.render.bind(child));
        parent.set('view engine', 'tmpl');
        parent.engine('html', function (file, options, done) { done(null, 'html'); });
        parent.use('/child', child);
        child.enable('view cache');
        child.set('views', path.join(__dirname, 'fixtures'));
        child.locals.user = { name: 'tobi' };

        assert.strictEqual(await render('user'), '<p>tobi</p>');
        parent.engine('tmpl', function (file, options, done) { done(null, 'updated'); });
        assert.strictEqual(await render('user'), 'updated');
        parent.set('view engine', 'html');
        assert.strictEqual(await render('user'), 'html');
      });

      it('should honor a reordered list of view directories', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        const views = [
          path.join(__dirname, 'fixtures', 'default_layout'),
          path.join(__dirname, 'fixtures', 'local_layout')
        ];
        app.enable('view cache');
        app.locals.user = { name: 'tobi' };
        app.set('views', views);
        assert.strictEqual(await render('user.tmpl'), '<p>tobi</p>');
        app.set('views', views.reverse());
        assert.strictEqual(await render('user.tmpl'), '<span>tobi</span>');
      });

      it('should keep cached views when the configuration is unchanged', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        const views = path.join(__dirname, 'fixtures');
        app.set('views', views);
        app.enable('view cache');
        app.locals.user = { name: 'tobi' };

        await render('user.tmpl');
        const cached = app.cache['user.tmpl'];
        app.engine('html', tmpl);
        app.engine('html', function (file, options, done) { done(null, 'other'); });
        app.set('views', views);
        app.engine('tmpl', tmpl);
        app.set('title', 'Updated');
        await render('user.tmpl');
        assert.ok(cached);
        assert.strictEqual(app.cache['user.tmpl'], cached);
      });

      it('should follow inherited engine changes when a sub-app uses a custom View', async function () {
        const parent = createApp();
        const child = express();
        const render = promisify(child.render.bind(child));
        parent.set('view engine', 'tmpl');
        parent.engine('tmpl', function (file, options, done) { done(null, 'tmpl-v1'); });
        parent.engine('html', function (file, options, done) { done(null, 'html'); });
        parent.use('/child', child);
        child.enable('view cache');
        child.set('view', createCustomView());

        assert.strictEqual(await render('user'), 'tmpl-v1');
        const cached = child.cache.user;
        assert.strictEqual(await render('user'), 'tmpl-v1');
        assert.strictEqual(child.cache.user, cached);

        parent.engine('tmpl', function (file, options, done) { done(null, 'tmpl-v2'); });
        assert.strictEqual(await render('user'), 'tmpl-v2');
        parent.set('view engine', 'html');
        assert.strictEqual(await render('user'), 'html');
      });

      it('should follow inherited engines when a sub-app is mounted after rendering', async function () {
        const parent = createApp();
        const child = express();
        const render = promisify(child.render.bind(child));
        parent.engine('custom', function (file, options, done) { done(null, 'custom'); });
        child.enable('view cache');
        child.set('view', createCustomView());

        assert.strictEqual(await render('user.custom'), 'fallback');
        parent.use('/child', child);
        assert.strictEqual(await render('user.custom'), 'custom');
      });

      it('should treat subclasses of the built-in View as custom views', async function () {
        const parent = createApp();
        const child = express();
        const render = promisify(child.render.bind(child));
        const BuiltInView = child.get('view');
        let created = 0;

        class CustomView extends BuiltInView {
          constructor (name, options) {
            super(name, options);
            created++;
            const engine = this.engine;
            this.engine = function (file, opts, done) { engine(file, opts, done); };
            this.path = path.basename(name) + '.' + options.defaultEngine;
          }

          lookup (name) { return name; }
        }

        parent.engine('html', function (file, options, done) { done(null, file); });
        parent.set('view engine', 'tmpl');
        parent.use('/child', child);
        child.enable('view cache');
        child.set('view', CustomView);

        assert.strictEqual(await render('user.html'), 'user.html.tmpl');
        assert.strictEqual(await render('user.html'), 'user.html.tmpl');
        assert.strictEqual(created, 1);
        parent.set('view engine', 'html');
        assert.strictEqual(await render('user.html'), 'user.html.html');
        assert.strictEqual(created, 2);

        child.set('view engine', 'tmpl');
        assert.strictEqual(await render('user.html'), 'user.html.tmpl');
      });

      it('should allow engines to be replaced without a cache', async function () {
        for (const cache of [null, undefined]) {
          const app = createApp();
          app.set('views', path.join(__dirname, 'fixtures'));
          app.disable('view cache');
          app.cache = cache;
          app.engine('tmpl', function (file, options, done) { done(null, 'updated'); });
          app.set('view engine', 'tmpl');
          assert.strictEqual(await promisify(app.render.bind(app))('user'), 'updated');
          assert.strictEqual(app.cache, cache);
        }
      });

      it('should refresh custom views when an engine is first registered', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        app.enable('view cache');
        app.set('view', createCustomView());

        assert.strictEqual(await render('foo.custom'), 'fallback');
        app.engine('custom', function (file, options, done) { done(null, 'custom'); });
        assert.strictEqual(await render('foo.custom'), 'custom');
      });

      it('should drop a stale sub-app view when its new lookup fails', async function () {
        const parent = createApp();
        const child = express();
        const render = promisify(child.render.bind(child));
        parent.engine('html', function (file, options, done) { done(null, 'html'); });
        parent.set('view engine', 'tmpl');
        parent.use('/child', child);
        child.enable('view cache');
        child.set('views', path.join(__dirname, 'fixtures', 'default_layout'));
        child.locals.user = { name: 'tobi' };

        assert.strictEqual(await render('user'), '<p>tobi</p>');
        parent.set('view engine', 'html');
        await assert.rejects(render('user'), /Failed to lookup view "user"/);
        assert.strictEqual('user' in child.cache, false);
      });

      it('should keep views with an explicit extension when the default engine changes', async function () {
        const parent = createApp();
        const child = express();
        parent.use('/child', child);
        parent.engine('html', function (file, options, done) { done(null, 'html'); });
        parent.set('view engine', 'tmpl');

        for (const app of [parent, child]) {
          app.enable('view cache');
          app.set('views', path.join(__dirname, 'fixtures'));
          app.locals.user = { name: 'tobi' };
          await promisify(app.render.bind(app))('user.tmpl');
          await promisify(app.render.bind(app))('user');
        }

        const cached = [parent.cache['user.tmpl'], child.cache['user.tmpl']];
        parent.set('view engine', 'html');

        for (const app of [parent, child]) {
          assert.strictEqual(await promisify(app.render.bind(app))('user.tmpl'), '<p>tobi</p>');
          assert.strictEqual(await promisify(app.render.bind(app))('user'), 'html');
        }

        assert.ok(cached[0] && cached[1]);
        assert.strictEqual(parent.cache['user.tmpl'], cached[0]);
        assert.strictEqual(child.cache['user.tmpl'], cached[1]);
      });

      it('should clear app.cache in place', async function () {
        const app = createApp();
        const render = promisify(app.render.bind(app));
        const cache = app.cache;
        app.enable('view cache');
        app.engine('html', function (file, options, done) { done(null, 'html'); });
        app.locals.user = { name: 'tobi' };
        app.set('views', path.join(__dirname, 'fixtures', 'default_layout'));
        app.set('view engine', 'tmpl');

        const changes = [
          ['views', path.join(__dirname, 'fixtures')],
          ['view engine', 'html'],
          ['view', createCustomView()]
        ];

        for (const [setting, value] of changes) {
          await render('user');
          assert.deepStrictEqual(Object.keys(cache), ['user']);
          app.set(setting, value);
          assert.strictEqual(app.cache, cache);
          assert.deepStrictEqual(Object.keys(cache), []);
        }
      });

      it('should not cache views whose lookup failed', function (done) {
        const app = createApp();

        app.enable('view cache');
        app.set('views', path.join(__dirname, 'fixtures', 'local_layout'));

        app.render('email.tmpl', function (err) {
          assert.ok(err);
          assert.match(err.message, /^Failed to lookup view "email\.tmpl"/);

          app.set('views', path.join(__dirname, 'fixtures'));

          app.render('email.tmpl', function (err2, str) {
            if (err2) return done(err2);
            assert.strictEqual(str, '<p>This is an email</p>');
            done();
          });
        });
      });

      it('should always lookup view without cache', function (done) {
        const app = express();
        let count = 0;

        function View (name, options) {
          this.name = name;
          this.path = 'fake';
          count++;
        }

        View.prototype.render = function (options, fn) {
          fn(null, 'abstract engine');
        };

        app.set('view cache', false);
        app.set('view', View);

        app.render('something', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(count, 1);
          assert.strictEqual(str, 'abstract engine');
          app.render('something', function (err, str) {
            if (err) return done(err);
            assert.strictEqual(count, 2);
            assert.strictEqual(str, 'abstract engine');
            done();
          });
        });
      });

      it('should cache with "view cache" setting', function (done) {
        const app = express();
        let count = 0;

        function View (name, options) {
          this.name = name;
          this.path = 'fake';
          count++;
        }

        View.prototype.render = function (options, fn) {
          fn(null, 'abstract engine');
        };

        app.set('view cache', true);
        app.set('view', View);

        app.render('something', function (err, str) {
          if (err) return done(err);
          assert.strictEqual(count, 1);
          assert.strictEqual(str, 'abstract engine');
          app.render('something', function (err, str) {
            if (err) return done(err);
            assert.strictEqual(count, 1);
            assert.strictEqual(str, 'abstract engine');
            done();
          });
        });
      });
    });
  });

  describe('.render(name, options, fn)', function () {
    it('should render the template', function (done) {
      const app = createApp();

      app.set('views', path.join(__dirname, 'fixtures'));

      const user = { name: 'tobi' };

      app.render('user.tmpl', { user }, function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<p>tobi</p>');
        done();
      });
    });

    it('should expose app.locals', function (done) {
      const app = createApp();

      app.set('views', path.join(__dirname, 'fixtures'));
      app.locals.user = { name: 'tobi' };

      app.render('user.tmpl', {}, function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<p>tobi</p>');
        done();
      });
    });

    it('should give precedence to app.render() locals', function (done) {
      const app = createApp();

      app.set('views', path.join(__dirname, 'fixtures'));
      app.locals.user = { name: 'tobi' };
      const jane = { name: 'jane' };

      app.render('user.tmpl', { user: jane }, function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<p>jane</p>');
        done();
      });
    });

    it('should accept null or undefined options', function (done) {
      const app = createApp();

      app.set('views', path.join(__dirname, 'fixtures'));
      app.locals.user = { name: 'tobi' };

      app.render('user.tmpl', null, function (err, str) {
        if (err) return done(err);
        assert.strictEqual(str, '<p>tobi</p>');

        app.render('user.tmpl', undefined, function (err2, str2) {
          if (err2) return done(err2);
          assert.strictEqual(str2, '<p>tobi</p>');
          done();
        });
      });
    });

    describe('caching', function () {
      it('should cache with cache option', function (done) {
        const app = express();
        let count = 0;

        function View (name, options) {
          this.name = name;
          this.path = 'fake';
          count++;
        }

        View.prototype.render = function (options, fn) {
          fn(null, 'abstract engine');
        };

        app.set('view cache', false);
        app.set('view', View);

        app.render('something', { cache: true }, function (err, str) {
          if (err) return done(err);
          assert.strictEqual(count, 1);
          assert.strictEqual(str, 'abstract engine');
          app.render('something', { cache: true }, function (err, str) {
            if (err) return done(err);
            assert.strictEqual(count, 1);
            assert.strictEqual(str, 'abstract engine');
            done();
          });
        });
      });
    });
  });
});

function createApp () {
  const app = express();

  app.engine('.tmpl', tmpl);

  return app;
}

function createCustomView () {
  return function CustomView (name, options) {
    const ext = path.extname(name) || '.' + options.defaultEngine;
    const engine = options.engines[ext];
    this.path = name;
    this.render = function (opts, done) {
      if (!engine) return done(null, 'fallback');
      engine(name, opts, done);
    };
  };
}
