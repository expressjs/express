/*!
 * express
 * Copyright(c) 2009-2013 TJ Holowaychuk
 * Copyright(c) 2013 Roman Shtylman
 * Copyright(c) 2014-2015 Douglas Christopher Wilson
 * MIT Licensed
 */

'use strict';

/**
 * Module dependencies.
 * @private
 */

const finalhandler = require('finalhandler');
const debug = require('debug')('express:application');
const View = require('./view');
const http = require('node:http');
const { methods, compileETag, compileQueryParser, compileTrust } = require('./utils');
const { extname, resolve } = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const once = require('once');
const Router = require('router');

/**
 * Module variables.
 * @private
 */

const flatten = Array.prototype.flat;

/**
 * Default engine and engines each cached custom view was created with.
 * Unlike the built-in View, custom views do not expose these.
 * @private
 */

const customViewSettings = new WeakMap();

/**
 * Application prototype.
 */

const app = exports = module.exports = {};

/**
 * Variable for trust proxy inheritance back-compat
 * @private
 */

const trustProxyDefaultSymbol = '@@symbol:trust_proxy_default';

/**
 * Initialize the server.
 *
 *   - setup default configuration
 *   - setup the lazily created base router
 *
 * @private
 */

app.init = function init () {
  let router = null;

  this.cache = Object.create(null);
  this.engines = Object.create(null);
  this.settings = Object.create(null);

  this.defaultConfiguration();

  // Setup getter to lazily add base router
  Object.defineProperty(this, 'router', {
    configurable: true,
    enumerable: true,
    get: function getrouter () {
      if (router === null) {
        router = new Router({
          caseSensitive: this.enabled('case sensitive routing'),
          strict: this.enabled('strict routing')
        });
      }

      return router;
    }
  });
};

/**
 * Initialize application configuration.
 * @private
 */

app.defaultConfiguration = function defaultConfiguration () {
  const env = process.env.NODE_ENV || 'development';

  // default settings
  this.enable('x-powered-by');
  this.set('etag', 'weak');
  this.set('env', env);
  this.set('query parser', 'simple');
  this.set('subdomain offset', 2);
  this.set('trust proxy', false);

  // trust proxy inherit back-compat
  Object.defineProperty(this.settings, trustProxyDefaultSymbol, {
    configurable: true,
    value: true
  });

  debug('booting in %s mode', env);

  this.on('mount', function onmount (parent) {
    // inherit trust proxy
    if (this.settings[trustProxyDefaultSymbol] === true &&
      typeof parent.settings['trust proxy fn'] === 'function') {
      delete this.settings['trust proxy'];
      delete this.settings['trust proxy fn'];
    }

    // inherit protos
    Object.setPrototypeOf(this.request, parent.request);
    Object.setPrototypeOf(this.response, parent.response);
    Object.setPrototypeOf(this.engines, parent.engines);
    Object.setPrototypeOf(this.settings, parent.settings);
  });

  // setup locals
  this.locals = Object.create(null);

  // top-most app is mounted at /
  this.mountpath = '/';

  // default locals
  this.locals.settings = this.settings;

  // default configuration
  this.set('view', View);
  this.set('views', resolve('views'));
  this.set('jsonp callback name', 'callback');

  if (env === 'production') {
    this.enable('view cache');
  }
};

/**
 * Dispatch a req, res pair into the application. Starts pipeline processing.
 *
 * If no callback is provided, then default error handlers will respond
 * in the event of an error bubbling through the stack.
 *
 * @param {IncomingMessage} req
 * @param {ServerResponse} res
 * @param {Function} [callback]
 * @private
 */

app.handle = function handle (req, res, callback) {
  // final handler
  const done = callback || finalhandler(req, res, {
    env: this.get('env'),
    onerror: logerror.bind(this)
  });

  // set powered by header
  if (this.enabled('x-powered-by')) {
    res.setHeader('X-Powered-By', 'Express');
  }

  // set circular references
  req.res = res;
  res.req = req;

  // alter the prototypes
  Object.setPrototypeOf(req, this.request);
  Object.setPrototypeOf(res, this.response);

  // setup locals
  if (!res.locals) {
    res.locals = Object.create(null);
  }

  this.router.handle(req, res, done);
};

/**
 * Proxy `Router#use()` to add middleware to the app router.
 * See Router#use() documentation for details.
 *
 * If the _fn_ parameter is an express app, then it will be
 * mounted at the _route_ specified.
 *
 * @param {String|RegExp|Array} [path]
 * @param {...(Function|Array)} fn
 * @return {app} for chaining
 * @public
 */

app.use = function use (fn, ...rest) {
  let handlers = [fn, ...rest];
  let path = '/';

  // default path to '/'
  // disambiguate app.use([fn])
  if (typeof fn !== 'function') {
    let arg = fn;

    while (Array.isArray(arg) && arg.length !== 0) {
      arg = arg[0];
    }

    // first arg is the path
    if (typeof arg !== 'function') {
      handlers = rest;
      path = fn;
    }
  }

  const fns = flatten.call(handlers, Infinity);

  if (fns.length === 0) {
    throw new TypeError('app.use() requires a middleware function');
  }

  // get router
  const router = this.router;

  fns.forEach(function (fn) {
    // non-express app
    if (!fn || !fn.handle || !fn.set) {
      return router.use(path, fn);
    }

    debug('.use app under %s', path);
    fn.mountpath = path;
    fn.parent = this;

    // restore .app property on req and res
    // eslint-disable-next-line camelcase -- the name is visible in `router.stack`
    router.use(path, function mounted_app (req, res, next) {
      const orig = req.app;
      fn.handle(req, res, function (err) {
        Object.setPrototypeOf(req, orig.request);
        Object.setPrototypeOf(res, orig.response);
        next(err);
      });
    });

    // mounted an app
    fn.emit('mount', this);
  }, this);

  return this;
};

/**
 * Proxy to the app `Router#route()`
 * Returns a new `Route` instance for the _path_.
 *
 * Routes are isolated middleware stacks for specific paths.
 * See the Route api docs for details.
 *
 * @param {String|RegExp|Array} path
 * @return {Route}
 * @public
 */

app.route = function route (path) {
  return this.router.route(path);
};

/**
 * Register the given template engine callback `fn`
 * as `ext`.
 *
 * By default will `require()` the engine based on the
 * file extension. For example if you try to render
 * a "foo.ejs" file Express will invoke the following internally:
 *
 *     app.engine('ejs', require('ejs').__express);
 *
 * For engines that do not provide `.__express` out of the box,
 * or if you wish to "map" a different extension to the template engine
 * you may use this method. For example mapping the EJS template engine to
 * ".html" files:
 *
 *     app.engine('html', require('ejs').renderFile);
 *
 * In this case EJS provides a `.renderFile()` method with
 * the same signature that Express expects: `(path, options, callback)`,
 * though note that it aliases this method as `ejs.__express` internally
 * so if you're using ".ejs" extensions you don't need to do anything.
 *
 * Some template engines do not follow this convention, the
 * [Consolidate.js](https://github.com/tj/consolidate.js)
 * library was created to map all of node's popular template
 * engines to follow this convention, thus allowing them to
 * work seamlessly within Express.
 *
 * @param {String} ext
 * @param {Function} fn
 * @return {app} for chaining
 * @public
 */

app.engine = function engine (ext, fn) {
  if (typeof fn !== 'function') {
    throw new Error('callback function required');
  }

  // get file extension
  const extension = ext[0] !== '.'
    ? '.' + ext
    : ext;

  // custom views may have used any engine, or a fallback for a missing one
  if (this.cache && this.engines[extension] !== fn) {
    for (const name of Object.keys(this.cache)) {
      const view = this.cache[name];
      if (!isBuiltInView(view) || view.ext === extension) {
        delete this.cache[name];
      }
    }
  }

  // store engine
  this.engines[extension] = fn;

  return this;
};

/**
 * Proxy to `Router#param()` with one added api feature. The _name_ parameter
 * can be an array of names.
 *
 * See the Router#param() docs for more details.
 *
 * @param {String|Array} name
 * @param {Function} fn
 * @return {app} for chaining
 * @public
 */

app.param = function param (name, fn) {
  if (Array.isArray(name)) {
    for (let i = 0; i < name.length; i++) {
      this.param(name[i], fn);
    }

    return this;
  }

  this.router.param(name, fn);

  return this;
};

/**
 * Assign `setting` to `val`, or return `setting`'s value.
 *
 *    app.set('foo', 'bar');
 *    app.set('foo');
 *    // => "bar"
 *
 * Mounted servers inherit their parent server's settings.
 *
 * @param {String} setting
 * @param {*} [val]
 * @return {*} the app for chaining, or the value of `setting` when `val` is omitted
 * @public
 */

app.set = function set (setting, val) {
  if (arguments.length === 1) {
    // app.get(setting)
    return this.settings[setting];
  }

  debug('set "%s" to %o', setting, val);

  // Cached views retain the resolved path and rendering engine.
  if (this.cache && (setting === 'views' || setting === 'view engine' || setting === 'view') &&
      (this.settings[setting] !== val || Array.isArray(val))) {
    for (const name of Object.keys(this.cache)) {
      // the default engine does not affect built-in views with an explicit extension
      if (setting !== 'view engine' || !isBuiltInView(this.cache[name]) || !extname(name)) {
        delete this.cache[name];
      }
    }
  }

  // set value
  this.settings[setting] = val;

  // trigger matched settings
  switch (setting) {
    case 'etag':
      this.set('etag fn', compileETag(val));
      break;
    case 'query parser':
      this.set('query parser fn', compileQueryParser(val));
      break;
    case 'trust proxy':
      this.set('trust proxy fn', compileTrust(val));

      // trust proxy inherit back-compat
      Object.defineProperty(this.settings, trustProxyDefaultSymbol, {
        configurable: true,
        value: false
      });

      break;
  }

  return this;
};

/**
 * Return the app's absolute pathname
 * based on the parent(s) that have
 * mounted it.
 *
 * For example if the application was
 * mounted as "/admin", which itself
 * was mounted as "/blog" then the
 * return value would be "/blog/admin".
 *
 * @return {String}
 * @private
 */

app.path = function path () {
  return this.parent
    ? this.parent.path() + this.mountpath
    : '';
};

/**
 * Check if `setting` is enabled (truthy).
 *
 *    app.enabled('foo')
 *    // => false
 *
 *    app.enable('foo')
 *    app.enabled('foo')
 *    // => true
 *
 * @param {String} setting
 * @return {Boolean}
 * @public
 */

app.enabled = function enabled (setting) {
  return Boolean(this.set(setting));
};

/**
 * Check if `setting` is disabled.
 *
 *    app.disabled('foo')
 *    // => true
 *
 *    app.enable('foo')
 *    app.disabled('foo')
 *    // => false
 *
 * @param {String} setting
 * @return {Boolean}
 * @public
 */

app.disabled = function disabled (setting) {
  return !this.set(setting);
};

/**
 * Enable `setting`.
 *
 * @param {String} setting
 * @return {app} for chaining
 * @public
 */

app.enable = function enable (setting) {
  return this.set(setting, true);
};

/**
 * Disable `setting`.
 *
 * @param {String} setting
 * @return {app} for chaining
 * @public
 */

app.disable = function disable (setting) {
  return this.set(setting, false);
};

/**
 * Delegate `.VERB(...)` calls to `router.VERB(...)`.
 */

methods.forEach(function (method) {
  app[method] = function (path, ...handlers) {
    if (method === 'get' && arguments.length === 1) {
      // app.get(setting)
      return this.set(path);
    }

    const route = this.route(path);
    route[method](...handlers);
    return this;
  };
});

/**
 * Special-cased "all" method, applying the given route `path`,
 * middleware, and callback to _every_ HTTP method.
 *
 * @param {String|RegExp|Array} path
 * @param {...(Function|Array)} handlers
 * @return {app} for chaining
 * @public
 */

app.all = function all (path, ...handlers) {
  const route = this.route(path);

  for (let i = 0; i < methods.length; i++) {
    route[methods[i]](...handlers);
  }

  return this;
};

/**
 * Render the given view `name` with `options`
 * and a callback accepting an error and the
 * rendered template string.
 *
 * Example:
 *
 *    app.render('email', { name: 'Tobi' }, function(err, html){
 *      // ...
 *    })
 *
 * @param {String} name
 * @param {Object|Function} [options] or callback
 * @param {Function} callback
 * @return {void}
 * @public
 */

app.render = function render (name, options, callback) {
  const cache = this.cache;
  let done = callback;
  const engines = this.engines;
  let opts = options || {};
  let view;

  // support callback function as second arg
  if (typeof options === 'function') {
    done = options;
    opts = {};
  }

  // merge options
  const renderOptions = { ...this.locals, ...opts._locals, ...opts };

  // set .cache unless explicitly provided
  if (renderOptions.cache == null) {
    renderOptions.cache = this.enabled('view cache');
  }

  // primed cache
  if (renderOptions.cache) {
    view = cache[name];

    // An inherited engine can change without a call to the sub-app's setters.
    if (this.parent && view && isStaleView(view, name, this.get('view engine'), engines)) {
      delete cache[name];
      view = undefined;
    }
  }

  // view
  if (!view) {
    const View = this.get('view');

    view = new View(name, {
      defaultEngine: this.get('view engine'),
      root: this.get('views'),
      engines
    });

    if (!view.path) {
      const dirs = Array.isArray(view.root) && view.root.length > 1
        ? 'directories "' + view.root.slice(0, -1).join('", "') + '" or "' + view.root[view.root.length - 1] + '"'
        : 'directory "' + view.root + '"';
      const err = new Error('Failed to lookup view "' + name + '" in views ' + dirs);
      err.view = view;
      return done(err);
    }

    // prime the cache
    if (renderOptions.cache) {
      cache[name] = view;

      if (!isBuiltInView(view)) {
        customViewSettings.set(view, {
          defaultEngine: this.get('view engine'),
          engines: flattenEngines(engines)
        });
      }
    }
  }

  // render
  tryRender(view, renderOptions, done);
};

/**
 * Listen for connections.
 *
 * A node `http.Server` is returned, with this
 * application (which is a `Function`) as its
 * callback. If you wish to create both an HTTP
 * and HTTPS server you may do so with the "http"
 * and "https" modules as shown here:
 *
 *    var http = require('node:http')
 *      , https = require('node:https')
 *      , express = require('express')
 *      , app = express();
 *
 *    http.createServer(app).listen(80);
 *    https.createServer({ ... }, app).listen(443);
 *
 * @param {...*} args passed to `http.Server#listen()`
 * @return {http.Server}
 * @public
 */

app.listen = function listen (...args) {
  const server = http.createServer(this);
  if (typeof args[args.length - 1] === 'function') {
    const done = args[args.length - 1] = once(args[args.length - 1]);
    server.once('error', done);
  }
  return server.listen(...args);
};

/**
 * Log error using console.error.
 *
 * @param {Error} err
 * @private
 */

function logerror (err) {
  /* istanbul ignore next */
  if (this.get('env') !== 'test') console.error(err);
}

/**
 * Copy own and inherited engines into a single object.
 *
 * @param {Object} engines
 * @return {Object}
 * @private
 */

function flattenEngines (engines) {
  const result = Object.create(null);

  for (const ext in engines) {
    result[ext] = engines[ext];
  }

  return result;
}

/**
 * Check whether a view was created by the built-in View itself. Subclasses can
 * use the engines in other ways, so they count as custom views.
 *
 * @param {*} view
 * @return {Boolean}
 * @private
 */

function isBuiltInView (view) {
  return view instanceof View && Object.getPrototypeOf(view) === View.prototype;
}

/**
 * Check whether a cached view was created with other engine settings.
 *
 * @param {Object} view
 * @param {String} name
 * @param {String} defaultEngine
 * @param {Object} engines
 * @return {Boolean}
 * @private
 */

function isStaleView (view, name, defaultEngine, engines) {
  if (isBuiltInView(view)) {
    return view.engine !== engines[view.ext] ||
      (!extname(name) && view.defaultEngine !== defaultEngine);
  }

  const settings = customViewSettings.get(view);

  // views placed in the cache by other code are used as they are
  if (!settings) return false;

  return settings.defaultEngine !== defaultEngine ||
    !isDeepStrictEqual(settings.engines, flattenEngines(engines));
}

/**
 * Try rendering a view.
 *
 * @param {View} view
 * @param {Object} options
 * @param {Function} callback
 * @private
 */

function tryRender (view, options, callback) {
  try {
    view.render(options, callback);
  } catch (err) {
    callback(err);
  }
}
