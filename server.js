const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// BUG 1 (SECURITY): Hardcoded secrets / sensitive keys
const JWT_SECRET = "super-secret-key-12345!@#";
const DB_PASSWORD = "database_admin_password_998";

// Initialize in-memory SQLite DB
const db = new sqlite3.Database(':memory:');

db.serialize(() => {
  db.run("CREATE TABLE users (id INT, username TEXT, secret_info TEXT)");
  db.run("INSERT INTO users VALUES (1, 'alice', 'Flag: AdminSecretInfo')");
  db.run("INSERT INTO users VALUES (2, 'bob', 'Flag: UserSecretInfo')");
});

app.use(express.json());

app.get('/', (req, res) => {
  res.send('Demo Broken Node.js App');
});

// BUG 2 (SECURITY): SQL Injection vulnerability via string concatenation
app.get('/api/users/search', (req, res) => {
  const username = req.query.username;
  // Dangerous concatenation allowing injection
  const query = "SELECT * FROM users WHERE username = '" + username + "'";
  
  db.all(query, [], (err, rows) => {
    if (err) {
      // BUG 3 (RELIABILITY): Exposing raw database errors directly to client
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// BUG 4 (PERFORMANCE): Synchronous blocking file read in HTTP request handler
// This blocks Node's single-threaded event loop for all incoming requests.
app.get('/api/config', (req, res) => {
  const configPath = path.join(__dirname, 'package.json');
  const content = fs.readFileSync(configPath, 'utf8'); // Blocks execution
  res.json(JSON.parse(content));
});

// BUG 5 (PERFORMANCE): Hanging HTTP request (does not call res.end() or res.send() under conditions)
app.get('/api/status', (req, res) => {
  const ping = req.query.ping;
  console.log("Status check pinged: " + ping);
  
  if (ping === 'quiet') {
    // BUG: Missing response termination — client will hang and timeout
    return;
  }
  
  res.json({ status: "online", time: new Date() });
});

// BUG 6 (RUNTIME): ReferenceError - using an undeclared variable
app.get('/api/debug', (req, res) => {
  // BUG: undefinedVariable is not imported or defined anywhere
  const info = undefinedVariable.details;
  res.json({ debugInfo: info });
});

// BUG 7 (RUNTIME): Unhandled asynchronous exception that crashes the process
app.get('/api/crash', (req, res) => {
  // Throwing an asynchronous error inside setTimeout without try/catch
  // will cause the entire Node process to crash and terminate.
  setTimeout(() => {
    throw new Error("Fatal unhandled asynchronous crash!");
  }, 100);
  
  res.json({ message: "Crash scheduled in 100ms..." });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
