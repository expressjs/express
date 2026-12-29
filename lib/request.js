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

var accepts = require('accepts');
var isIP = require('node:net').isIP;
var typeis = require('type-is');
var http = require('node:http');
var fresh = require('fresh');
var parseRange = require('range-parser');
var parse = require('parseurl');
var proxyaddr = require('proxy-addr');

/**
 * Determine whether a string is a valid port, i.e. only ASCII digits,
 * per RFC 3986 section 3.2.3 ("port = *DIGIT").
 *
 * @param {string} str
 * @return {boolean}
 * @private
 */

function isValidPort (str) {
  for (var i = 0; i < str.length; i++) {
    var code = str.charCodeAt(i);
    if (code < 0x30 || code > 0x39) return false;
  }
  return true;
}

/**
 * Request prototype.
 * @public
 */

var req = Object.create(http.IncomingMessage.prototype)

/**
 * Module exports.
 * @public
 */

module.exports = req

/**
 * Return request header.
 *
 * The `Referrer` header field is special-cased,
 * both `Referrer` and `Referer` are interchangeable.
 *
 * Examples:
 *
 *     req.get('Content-Type');
 *     // => "text/plain"
 *
 *     req.get('content-type');
 *     // => "text/plain"
 *
 *     req.get('Something');
 *     // => undefined
 *
 * Aliased as `req.header()`.
 *
 * @param {String} name
 * @return {String|undefined}
 * @public
 */

req.get =
req.header = function header(name) {
  if (!name) {
    throw new TypeError('name argument is required to req.get');
  }

  if (typeof name !== 'string') {
    throw new TypeError('name must be a string to req.get');
  }

  var lc = name.toLowerCase();

  switch (lc) {
    case 'referer':
    case 'referrer':
      return this.headers.referrer
        || this.headers.referer;
    default:
      return this.headers[lc];
  }
};

/**
 * Check if the given `types` are acceptable, returning
 * the best match when true, otherwise `false`, in which
 * case you should respond with 406 "Not Acceptable" or send
 * the default representation.
 *
 * The `types` argument(s) can be:
 * - A single MIME type string or extension name (e.g., `'application/json'` or `'json'`)
 * - Multiple MIME type strings or extensions as arguments (e.g., `'json', 'html', 'text/plain'`)
 * - An array of types (e.g., `['json', 'html', 'text/plain']`)
 *
 * When more than one type is given, the _best_ match, if any is returned.
 *
 * When called without arguments returns an array with
 * all accepted types in order of client's preference.
 *
 * Examples:
 *
 *     // Accept: text/html
 *     req.accepts('html');
 *     // => "html"
 *     req.accepts();
 *     // => ["text/html"]
 *
 *     // Accept: text/*, application/json
 *     req.accepts('html');
 *     // => "html"
 *     req.accepts('text/html');
 *     // => "text/html"
 *     req.accepts('json', 'text');
 *     // => "json"
 *     req.accepts('application/json');
 *     // => "application/json"
 *     req.accepts();
 *     // => ["text/*", "application/json"]
 *
 *     // Accept: text/*, application/json
 *     req.accepts('image/png');
 *     req.accepts('png');
 *     // => false
 *
 *     // Accept: text/*;q=.5, application/json
 *     req.accepts(['html', 'json']);
 *     req.accepts('html', 'json');
 *     // => "json"
 *     req.accepts();
 *     // => ["application/json", "text/*"]
 *
 * @param {...(string|string[])} [types]
 * @return {string|string[]|false}
 * @public
 */

req.accepts = function(){
  var accept = accepts(this);
  return accept.types.apply(accept, arguments);
};

/**
 * Check if the given `encodings` are accepted, returning
 * the best match when true, otherwise `false`, in which
 * case you should respond with 406 "Not Acceptable" or send
 * the default representation. The identity coding is always
 * accepted, unless explicitly excluded by the client.
 *
 * The `encodings` argument(s) can be:
 * - A single encoding string (e.g., 'gzip')
 * - Multiple encoding strings as arguments (e.g., `'gzip', 'deflate'`)
 * - An array of encodings (e.g., `['gzip', 'deflate']`)
 *
 * When more than one encoding is given, the _best_ match,
 * if any is returned.
 *
 * When called without arguments returns an array with
 * all accepted encodings in order of client's preference.
 *
 * Examples:
 *
 *     // Accept-Encoding: gzip
 *     req.acceptsEncodings('gzip');
 *     // => "gzip"
 *     req.acceptsEncodings('identity');
 *     // => "identity"
 *     req.acceptsEncodings('zstd');
 *     // => false
 *     req.acceptsEncodings();
 *     // => ["gzip", "identity"]
 *
 *     // Accept-Encoding: gzip;q=0.5, br, identity;q=0
 *     req.acceptsEncodings('gzip');
 *     // => "gzip"
 *     req.acceptsEncodings('identity');
 *     // => false
 *     req.acceptsEncodings('gzip', 'br');
 *     // => "br"
 *     req.acceptsEncodings(['gzip', 'br']);
 *     // => "br"
 *     req.acceptsEncodings();
 *     // => ["br", "gzip"]
 *
 * @param {...(string|string[])} [encodings]
 * @return {string|string[]|false}
 * @public
 */

req.acceptsEncodings = function(){
  var accept = accepts(this);
  return accept.encodings.apply(accept, arguments);
};

/**
 * Check if the given `charsets` are accepted, returning
 * the best match when true, otherwise `false`, in which
 * case you should respond with 406 "Not Acceptable" or send
 * the default representation.
 *
 * **Note:** The `Accept-Charset` header is deprecated and
 * most user agents do not send it, as UTF-8 has become
 * nearly ubiquitous.
 *
 * The `charsets` argument(s) can be:
 * - A single charset string (e.g., 'utf-8')
 * - Multiple charset strings as arguments (e.g., `'utf-8', 'iso-8859-1'`)
 * - An array of charsets (e.g., `['utf-8', 'iso-8859-1']`)
 *
 * When more than one charset is given, the _best_ match, if any is returned.
 *
 * When called without arguments returns an array with
 * all accepted charsets in order of client's preference.
 *
 * Examples:
 *
 *     // Accept-Charset: utf-8, iso-8859-1
 *     req.acceptsCharsets('utf-8');
 *     // => "utf-8"
 *     req.acceptsCharsets('utf-16');
 *     // => false
 *     req.acceptsCharsets('utf-8', 'iso-8859-1');
 *     // => "utf-8"
 *     req.acceptsCharsets(['utf-8', 'utf-16']);
 *     // => "utf-8"
 *     req.acceptsCharsets();
 *     // => ["utf-8", "iso-8859-1"]
 *
 * @param {...(string|string[])} [charsets]
 * @return {string|string[]|false}
 * @public
 */

req.acceptsCharsets = function(...charsets) {
  const accept = accepts(this);
  return accept.charsets(...charsets);
};

/**
 * Check if the given `languages` are accepted, returning
 * the best match when true, otherwise `false`, in which
 * case you should respond with 406 "Not Acceptable" or send
 * the default representation.
 *
 * The `languages` argument(s) can be:
 * - A single language string (e.g., 'en-gb')
 * - Multiple language strings as arguments (e.g., `'en-gb', 'en'`)
 * - An array of languages (e.g., `['en-gb', 'en']`)
 *
 * When more than one language is given, the _best_ match, if any is returned.
 *
 * When called without arguments returns an array with
 * all accepted languages in order of client's preference.
 *
 * Examples:
 *
 *     // Accept-Language: en-gb, en;q=0.9
 *     req.acceptsLanguages('en-gb');
 *     // => "en-gb"
 *     req.acceptsLanguages('de');
 *     // => false
 *     req.acceptsLanguages('en', 'en-us', 'en-gb');
 *     // => "en-gb"
 *     req.acceptsLanguages(['en', 'en-us']);
 *     // => "en"
 *     req.acceptsLanguages();
 *     // => ["en-gb", "en"]
 *
 * @param {...(string|string[])} [languages]
 * @return {string|string[]|false}
 * @public
 */

req.acceptsLanguages = function(...languages) {
  return accepts(this).languages(...languages);
};

/**
 * Parse Range header field, capping to the given `size`.
 *
 * Unspecified ranges such as "0-" require knowledge of your resource length. In
 * the case of a byte range this is of course the total number of bytes. If the
 * Range header field is not given `undefined` is returned, `-1` when unsatisfiable,
 * and `-2` when syntactically invalid.
 *
 * When ranges are returned, the array has a "type" property which is the type of
 * range that is required (most commonly, "bytes"). Each array element is an object
 * with a "start" and "end" property for the portion of the range.
 *
 * The "combine" option can be set to `true` and overlapping & adjacent ranges
 * will be combined into a single range.
 *
 * NOTE: remember that ranges are inclusive, so for example "Range: users=0-3"
 * should respond with 4 users when available, not 3.
 *
 * @param {number} size
 * @param {object} [options]
 * @param {boolean} [options.combine=false]
 * @return {number|array|undefined}
 * @public
 */

req.range = function range(size, options) {
  var range = this.get('Range');
  if (!range) return;
  return parseRange(size, range, options);
};

/**
 * Parse the query string of `req.url`.
 *
 * This uses the "query parser" setting to parse the raw
 * string into an object.
 *
 * @return {Object}
 * @api public
 */

defineGetter(req, 'query', function query(){
  var queryparse = this.app.get('query parser fn');

  if (!queryparse) {
    // parsing is disabled
    return Object.create(null);
  }

  var querystring = parse(this).query;

  return queryparse(querystring);
});

/**
 * Check if the incoming request contains the "Content-Type"
 * header field, and it contains the given mime `type`.
 *
 * Examples:
 *
 *      // With Content-Type: text/html; charset=utf-8
 *      req.is('html');
 *      // => "html"
 *      req.is('text/html');
 *      // => "text/html"
 *      req.is('text/*');
 *      // => "text/html"
 *
 *      // When Content-Type is application/json
 *      req.is('json');
 *      // => "json"
 *      req.is('application/json');
 *      // => "application/json"
 *      req.is('application/*');
 *      // => "application/json"
 *
 *      req.is('html');
 *      // => false
 *
 * @param {...(String|Array)} types
 * @return {String|false|null}
 * @public
 */

req.is = function is(types) {
  var arr = types;

  // support flattened arguments
  if (!Array.isArray(types)) {
    arr = new Array(arguments.length);
    for (var i = 0; i < arr.length; i++) {
      arr[i] = arguments[i];
    }
  }

  return typeis(this, arr);
};

/**
 * Return the protocol string "http" or "https"
 * when requested with TLS. When the "trust proxy"
 * setting trusts the socket address, the
 * "X-Forwarded-Proto" header field will be trusted
 * and used if present.
 *
 * If you're running behind a reverse proxy that
 * supplies https for you this may be enabled.
 *
 * @return {String}
 * @public
 */

defineGetter(req, 'protocol', function protocol(){
  var proto = this.socket.encrypted
    ? 'https'
    : 'http';
  var trust = this.app.get('trust proxy fn');

  if (!trust(this.socket.remoteAddress, 0)) {
    return proto;
  }

  // Note: X-Forwarded-Proto is normally only ever a
  //       single value, but this is to be safe.
  var header = this.get('X-Forwarded-Proto') || proto
  var index = header.indexOf(',')

  return index !== -1
    ? header.substring(0, index).trim()
    : header.trim()
});

/**
 * Short-hand for:
 *
 *    req.protocol === 'https'
 *
 * @return {Boolean}
 * @public
 */

defineGetter(req, 'secure', function secure(){
  return this.protocol === 'https';
});

/**
 * Return the remote address from the trusted proxy.
 *
 * This is the remote address on the socket unless
 * "trust proxy" is set.
 *
 * @return {String}
 * @public
 */

defineGetter(req, 'ip', function ip(){
  var trust = this.app.get('trust proxy fn');
  return proxyaddr(this, trust);
});

/**
 * When "trust proxy" is set, trusted proxy addresses + client.
 *
 * For example if the value were "client, proxy1, proxy2"
 * you would receive the array `["client", "proxy1", "proxy2"]`
 * where "proxy2" is the furthest down-stream and "proxy1" and
 * "proxy2" were trusted.
 *
 * @return {Array}
 * @public
 */

defineGetter(req, 'ips', function ips() {
  var trust = this.app.get('trust proxy fn');
  var addrs = proxyaddr.all(this, trust);

  // reverse the order (to farthest -> closest)
  // and remove socket address
  addrs.reverse().pop()

  return addrs
});

/**
 * Return subdomains as an array.
 *
 * Subdomains are the dot-separated parts of the host before the main domain of
 * the app. By default, the domain of the app is assumed to be the last two
 * parts of the host. This can be changed by setting "subdomain offset".
 *
 * For example, if the domain is "tobi.ferrets.example.com":
 * If "subdomain offset" is not set, req.subdomains is `["ferrets", "tobi"]`.
 * If "subdomain offset" is 3, req.subdomains is `["tobi"]`.
 *
 * @return {Array}
 * @public
 */

defineGetter(req, 'subdomains', function subdomains() {
  var hostname = this.hostname;

  if (!hostname) return [];

  var offset = this.app.get('subdomain offset');
  var subdomains = !isIP(hostname)
    ? hostname.split('.').reverse()
    : [hostname];

  return subdomains.slice(offset);
});

/**
 * Short-hand for `url.parse(req.url).pathname`.
 *
 * @return {String}
 * @public
 */

defineGetter(req, 'path', function path() {
  return parse(this).pathname;
});

/**
 * Parse the "Host" header field to a host.
 *
 * When the "trust proxy" setting trusts the socket
 * address, the "X-Forwarded-Host" header field will
 * be trusted.
 *
 * @return {String|undefined}
 * @public
 */

defineGetter(req, 'host', function host(){
  var trust = this.app.get('trust proxy fn');
  var val = this.get('X-Forwarded-Host');

  if (!val || !trust(this.socket.remoteAddress, 0)) {
    val = this.get('Host');
  } else if (val.indexOf(',') !== -1) {
    // Note: X-Forwarded-Host is normally only ever a
    //       single value, but this is to be safe.
    val = val.substring(0, val.indexOf(',')).trimEnd()
  }

  if (!val) return;

  // A Host header must not contain userinfo (RFC 9110 section 7.2). Drop any
  // "user@" / "user:pass@" prefix so a crafted value like
  // "evil.com:x@good.com" cannot inject an attacker-controlled host via
  // req.hostname; the real host is the part after the last "@".
  var atIndex = val.lastIndexOf('@');
  if (atIndex !== -1) val = val.slice(atIndex + 1);

  if (!val) return;

  // The optional port must be numeric (RFC 3986 section 3.2.3). Reject
  // malformed authorities, e.g. an encoded "@" smuggled in as the port
  // ("evil.com:x%40good.com"), which would otherwise leak a fake hostname.
  var portOffset = val[0] === '[' ? val.indexOf(']') + 1 : 0;
  var portIndex = val.indexOf(':', portOffset);
  if (portIndex !== -1 && !isValidPort(val.slice(portIndex + 1))) return;

  return val;
});

/**
 * Parse the "Host" header field to a hostname.
 *
 * When the "trust proxy" setting trusts the socket
 * address, the "X-Forwarded-Host" header field will
 * be trusted.
 *
 * @return {String|undefined}
 * @api public
 */

defineGetter(req, 'hostname', function hostname(){
  var host = this.host;

  if (!host) return;

  // IPv6 literal support
  var offset = host[0] === '['
    ? host.indexOf(']') + 1
    : 0;
  var index = host.indexOf(':', offset);

  return index !== -1
    ? host.substring(0, index)
    : host;
});

/**
 * Check if the request is fresh, aka
 * Last-Modified or the ETag
 * still match.
 *
 * @return {Boolean}
 * @public
 */

defineGetter(req, 'fresh', function(){
  var method = this.method;
  var res = this.res
  var status = res.statusCode

  // GET, HEAD, or QUERY for weak freshness validation only
  if ('GET' !== method && 'HEAD' !== method && 'QUERY' !== method) return false;

  // 2xx or 304 as per rfc2616 14.26
  if ((status >= 200 && status < 300) || 304 === status) {
    return fresh(this.headers, {
      'etag': res.get('ETag'),
      'last-modified': res.get('Last-Modified')
    })
  }

  return false;
});

/**
 * Check if the request is stale, aka
 * "Last-Modified" and / or the "ETag" for the
 * resource has changed.
 *
 * @return {Boolean}
 * @public
 */

defineGetter(req, 'stale', function stale(){
  return !this.fresh;
});

/**
 * Check if the request was an _XMLHttpRequest_.
 *
 * @return {Boolean}
 * @public
 */

defineGetter(req, 'xhr', function xhr(){
  var val = this.get('X-Requested-With') || '';
  return val.toLowerCase() === 'xmlhttprequest';
});

/**
 * Helper function for creating a getter on an object.
 *
 * @param {Object} obj
 * @param {String} name
 * @param {Function} getter
 * @private
 */
function defineGetter(obj, name, getter) {
  Object.defineProperty(obj, name, {
    configurable: true,
    enumerable: true,
    get: getter
  });
}
