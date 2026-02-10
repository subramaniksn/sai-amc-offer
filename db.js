const { Pool } = require('pg');

const pool = new Pool({
  user: 'sai',              // change if needed
  password: '$@!sai123',
  host: '35.154.47.168',
  port: 5432,
  database: 'SAI_AMC_Offers',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000
});

/* Test connection */
pool
  .connect()
  .then(client => {
    console.log('✅ PostgreSQL Connected');
    client.release();
  })
  .catch(err => {
    console.error('❌ PostgreSQL Connection Failed:', err.message);
  });

module.exports = { pool };
