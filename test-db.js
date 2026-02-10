const { poolPromise } = require('./db');

(async () => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT 1 AS test');
    console.log('DB TEST RESULT:', result.recordset);
    process.exit(0);
  } catch (err) {
    console.error('DB TEST FAILED:', err);
    process.exit(1);
  }
})();
