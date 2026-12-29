'use strict';

// install redis first:
// https://redis.io/

// then:
// $ npm install redis
// $ redis-server

/**
 * Module dependencies.
 */

const express = require('../..');
const path = require('node:path');
const redis = require('redis');

const db = redis.createClient();
const app = express();

app.use(express.static(path.join(__dirname, 'public')));

/**
 * Redis Initialization
 */

async function initializeRedis () {
  try {
    // connect to Redis

    await db.connect();

    // populate search

    await db.sAdd('ferret', 'tobi');
    await db.sAdd('ferret', 'loki');
    await db.sAdd('ferret', 'jane');
    await db.sAdd('cat', 'manny');
    await db.sAdd('cat', 'luna');
  } catch (err) {
    console.error('Error initializing Redis:', err);
    process.exit(1);
  }
}

/**
 * GET search for :query.
 */

app.get('/search/{:query}', function (req, res, next) {
  const query = req.params.query || '';
  db.sMembers(query)
    .then((vals) => res.send(vals))
    .catch((err) => {
      console.error(`Redis error for query "${query}":`, err);
      next(err);
    });
});

/**
 * Start the Server
 */

(async () => {
  await initializeRedis();
  if (require.main === module) {
    app.listen(3000);
    console.log('Express started on port 3000');
  }
})();
