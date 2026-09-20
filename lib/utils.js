/*!
 * express
 * Copyright(c) 2009-2013 TJ Holowaychuk
 * Copyright(c) 2014-2015 Douglas Christopher Wilson
 * MIT Licensed
 */

'use strict';

/**
 * Module dependencies.
 * @api private
 */

const { METHODS } = require('node:http');
const contentType = require('content-type');
const etag = require('etag');
const mime = require('mime-types');
const proxyaddr = require('proxy-addr');
const qs = require('qs');
const querystring = require('node:querystring');
const { Buffer } = require('node:buffer');

/**
 * A list of lowercased HTTP methods that are supported by Node.js.
 * @api private
 */
exports.methods = METHODS.map((method) => method.toLowerCase());

/**
 * Return strong ETag for `body`.
 *
 * @param {String|Buffer} body
 * @param {String} [encoding]
 * @return {String}
 * @api private
 */

exports.etag = createETagGenerator({ weak: false });

/**
 * Return weak ETag for `body`.
 *
 * @param {String|Buffer} body
 * @param {String} [encoding]
 * @return {String}
 * @api private
 */

exports.wetag = createETagGenerator({ weak: true });

/**
 * Normalize the given `type`, for example "html" becomes "text/html".
 *
 * @param {String} type
 * @return {Object}
 * @api private
 */

exports.normalizeType = function normalizeType (type) {
  return type.includes('/')
    ? acceptParams(type)
    : { value: (mime.lookup(type) || 'application/octet-stream'), params: {} };
};

/**
 * Normalize `types`, for example "html" becomes "text/html".
 *
 * @param {Array} types
 * @return {Array}
 * @api private
 */

exports.normalizeTypes = function normalizeTypes (types) {
  return types.map(exports.normalizeType);
};

/**
 * Parse accept params `str` returning an
 * object with `.value`, `.quality` and `.params`.
 *
 * @param {String} str
 * @return {Object}
 * @api private
 */

function acceptParams (str) {
  const length = str.length;
  let colonIndex = str.indexOf(';');
  let index = colonIndex === -1 ? length : colonIndex;
  const ret = { value: str.slice(0, index).trim(), quality: 1, params: {} };

  while (index < length) {
    const splitIndex = str.indexOf('=', index);
    if (splitIndex === -1) break;

    colonIndex = str.indexOf(';', index);
    const endIndex = colonIndex === -1 ? length : colonIndex;

    if (splitIndex > endIndex) {
      index = str.lastIndexOf(';', splitIndex - 1) + 1;
      continue;
    }

    const key = str.slice(index, splitIndex).trim();
    const value = str.slice(splitIndex + 1, endIndex).trim();

    if (key === 'q') {
      ret.quality = parseFloat(value);
    } else {
      ret.params[key] = value;
    }

    index = endIndex + 1;
  }

  return ret;
}

/**
 * Compile "etag" value to function.
 *
 * @param  {Boolean|String|Function} val
 * @return {Function|undefined}
 * @api private
 */

exports.compileETag = function compileETag (val) {
  if (typeof val === 'function') {
    return val;
  }

  switch (val) {
    case true:
    case 'weak':
      return exports.wetag;
    case false:
      return undefined;
    case 'strong':
      return exports.etag;
    default:
      throw new TypeError('unknown value for etag function: ' + val);
  }
};

/**
 * Compile "query parser" value to function.
 *
 * @param  {Boolean|String|Function} val
 * @return {Function|undefined}
 * @api private
 */

exports.compileQueryParser = function compileQueryParser (val) {
  if (typeof val === 'function') {
    return val;
  }

  switch (val) {
    case true:
    case 'simple':
      return querystring.parse;
    case false:
      return undefined;
    case 'extended':
      return parseExtendedQueryString;
    default:
      throw new TypeError('unknown value for query parser function: ' + val);
  }
};

/**
 * Compile "proxy trust" value to function.
 *
 * @param  {Boolean|String|Number|Array|Function} val
 * @return {Function}
 * @api private
 */

exports.compileTrust = function compileTrust (val) {
  if (typeof val === 'function') return val;

  if (val === true) {
    // Support plain true/false
    return function () { return true; };
  }

  if (typeof val === 'number') {
    // Support trusting hop count
    return function (a, i) { return i < val; };
  }

  if (typeof val === 'string') {
    // Support comma-separated values
    val = val.split(',')
      .map(function (v) { return v.trim(); });
  }

  return proxyaddr.compile(val || []);
};

/**
 * The results of setCharset, a map of type to result per charset: the same
 * few types come through on every response, and parsing and formatting each
 * costs a few hundred nanoseconds. One map per charset, since a key made by
 * joining the two strings would be hashed again on every call.
 * @private
 */

const setCharsetCache = new Map();

/**
 * Set the charset in a given Content-Type string.
 *
 * @param {String} type
 * @param {String} charset
 * @return {String}
 * @api private
 */

exports.setCharset = function setCharset (type, charset) {
  if (!type || !charset) {
    return type;
  }

  let byType = setCharsetCache.get(charset);

  if (byType === undefined) {
    byType = new Map();
    setCharsetCache.set(charset, byType);
  }

  let formatted = byType.get(type);

  if (formatted === undefined) {
    // parse type
    const parsed = contentType.parse(type);

    // set charset
    parsed.parameters.charset = charset;

    // format type
    formatted = contentType.format(parsed);

    if (byType.size >= 100) {
      byType.clear();
    }

    byType.set(type, formatted);
  }

  return formatted;
};

/**
 * Create an ETag generator function, generating ETags with
 * the given options.
 *
 * @param {object} options
 * @return {function}
 * @private
 */

function createETagGenerator (options) {
  return function generateETag (body, encoding) {
    const buf = !Buffer.isBuffer(body)
      ? Buffer.from(body, encoding)
      : body;

    return etag(buf, options);
  };
}

/**
 * Parse an extended query string with qs.
 *
 * @param {String} str
 * @return {Object}
 * @private
 */

function parseExtendedQueryString (str) {
  return qs.parse(str, {
    allowPrototypes: true
  });
}
