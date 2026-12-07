// Connects to SQL Server. Every other file imports { query } from here,
// so connection settings live in exactly one place.
const sql = require("mssql");

const config = {
  server: process.env.DB_SERVER,
  port: Number(process.env.DB_PORT || 1433),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: process.env.DB_ENCRYPT === "true", // Azure SQL needs true
    trustServerCertificate: process.env.DB_TRUST_CERT === "true", // true for local dev
  },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};

let poolPromise;
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config).connect().catch((err) => {
      poolPromise = undefined; // allow a retry on the next request
      throw err;
    });
  }
  return poolPromise;
}

// query("SELECT * FROM Users WHERE Email = @email", { email: "a@b.com" })
// Using @named parameters (never string-joining) prevents SQL injection.
async function execute(request, text, params = {}) {
  for (const [name, value] of Object.entries(params)) request.input(name, value);
  const result = await request.query(text);
  return result.recordset;
}

async function query(text, params) {
  const pool = await getPool();
  return execute(pool.request(), text, params);
}

// Inside work, use the supplied query function so every write uses the same transaction and rolls back together.
async function withTransaction(work) {
  const transaction = new sql.Transaction(await getPool());
  await transaction.begin();
  try {
    const result = await work((text, params) => execute(transaction.request(), text, params));
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback().catch(() => {});
    throw error;
  }
}

module.exports = { query, getPool, withTransaction };
