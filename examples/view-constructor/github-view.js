'use strict'

/**
 * Module dependencies.
 */

var https = require('node:https');
var path = require('node:path');
var extname = path.extname;

/**
 * Expose `GithubView`.
 */

module.exports = GithubView;

/**
 * Custom view that fetches and renders
 * remote github templates. You could
 * render templates from a database etc.
 */

function GithubView(name, options){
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

GithubView.prototype.render = function(options, fn){
  var self = this;
  var opts = {
    host: 'raw.githubusercontent.com',
    port: 443,
    path: this.path,
    method: 'GET'
  };

  var called = false;
  function callback(err, str) {
    if (called) return;
    called = true;
    fn(err, str);
  }

  var req = https.request(opts, function(res) {
    if (res.statusCode !== 200) {
      res.resume();
      return callback(new Error('Failed to fetch ' + opts.path + ': ' + res.statusCode));
    }

    var buf = '';
    res.setEncoding('utf8');
    res.on('data', function(str){ buf += str });
    res.on('error', callback);
    res.on('end', function(){
      self.engine(buf, options, callback);
    });
  });

  req.on('error', callback);
  req.end();
};
