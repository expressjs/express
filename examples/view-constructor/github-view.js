'use strict';

/**
 * Module dependencies.
 */

const https = require('node:https');
const path = require('node:path');
const extname = path.extname;

/**
 * Expose `GithubView`.
 */

module.exports = GithubView;

/**
 * Custom view that fetches and renders
 * remote github templates. You could
 * render templates from a database etc.
 */

function GithubView (name, options) {
  this.name = name;
  options = options || {};
  this.engine = options.engines[extname(name)];
  // "root" is the app.set('views') setting, however
  // in your own implementation you could ignore this
  this.path = '/' + options.root + '/master/' + name;
}

/**
 * Render the view.
 */

GithubView.prototype.render = function (options, fn) {
  const self = this;
  const opts = {
    host: 'raw.githubusercontent.com',
    port: 443,
    path: this.path,
    method: 'GET'
  };

  let called = false;
  function callback (err, str) {
    if (called) return;
    called = true;
    fn(err, str);
  }

  const req = https.request(opts, function (res) {
    if (res.statusCode !== 200) {
      res.resume();
      return callback(new Error('Failed to fetch ' + opts.path + ': ' + res.statusCode));
    }

    let buf = '';
    res.setEncoding('utf8');
    res.on('data', function (str) { buf += str; });
    res.on('error', callback);
    res.on('end', function () {
      self.engine(buf, options, callback);
    });
  });

  req.on('error', callback);
  req.end();
};
