const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const xml2js = require('xml2js');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const app = express();
const PORT = 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static('public'));

// VULNERABLE: Weak session configuration (Security Misconfiguration)
app.use(session({
  secret: 'weak-secret-123', // Hardcoded weak secret
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: false, // Should be true in production with HTTPS
    httpOnly: false, // VULNERABLE: Allows JavaScript access to session cookie
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// Initialize SQLite Database
const db = new sqlite3.Database(':memory:');

// Create tables and seed data
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    email TEXT,
    role TEXT,
    ssn TEXT,
    credit_card TEXT
  )`);

  // Posts table
  db.run(`CREATE TABLE posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT,
    content TEXT,
    private BOOLEAN
  )`);

  // Files table
  db.run(`CREATE TABLE files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    filename TEXT,
    content TEXT
  )`);

  // Seed users (VULNERABLE: Weak password hashing)
  const users = [
    { username: 'admin', password: 'admin123', email: 'admin@example.com', role: 'admin', ssn: '123-45-6789', credit_card: '4111111111111111' },
    { username: 'user1', password: 'password', email: 'user1@example.com', role: 'user', ssn: '987-65-4321', credit_card: '5500000000000004' },
    { username: 'user2', password: '123456', email: 'user2@example.com', role: 'user', ssn: '555-55-5555', credit_card: '340000000000009' }
  ];

  users.forEach(user => {
    // VULNERABLE: Using MD5-equivalent weak hashing (just storing plaintext for demo)
    db.run('INSERT INTO users (username, password, email, role, ssn, credit_card) VALUES (?, ?, ?, ?, ?, ?)',
      [user.username, user.password, user.email, user.role, user.ssn, user.credit_card]);
  });

  // Seed posts
  db.run('INSERT INTO posts (user_id, title, content, private) VALUES (1, "Public Post", "This is a public post", 0)');
  db.run('INSERT INTO posts (user_id, title, content, private) VALUES (2, "User1 Private Post", "This is user1 private data", 1)');
  db.run('INSERT INTO posts (user_id, title, content, private) VALUES (1, "Admin Secret", "Admin secret information", 1)');
});

// Logging function (VULNERABLE: Insufficient logging)
function log(message) {
  // VULNERABLE: No proper logging, monitoring, or alerting
  console.log(message);
}

// ========================================
// A01:2021 – Broken Access Control
// ========================================

// VULNERABLE: Direct object reference without authorization check
app.get('/api/user/:id', (req, res) => {
  const userId = req.params.id;

  db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    // VULNERABLE: Exposing sensitive data without access control
    res.json(user);
  });
});

// VULNERABLE: Missing function level access control
app.get('/api/admin/users', (req, res) => {
  // VULNERABLE: No check if user is actually an admin
  db.all('SELECT * FROM users', [], (err, users) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(users);
  });
});

// VULNERABLE: Path traversal
app.get('/api/file', (req, res) => {
  const filename = req.query.name;
  // VULNERABLE: No validation of file path
  const filePath = path.join(__dirname, 'files', filename);

  fs.readFile(filePath, 'utf8', (err, data) => {
    if (err) {
      return res.status(404).json({ error: 'File not found' });
    }
    res.send(data);
  });
});

// ========================================
// A02:2021 – Cryptographic Failures
// ========================================

// VULNERABLE: Transmitting sensitive data without encryption
app.post('/api/payment', (req, res) => {
  const { creditCard, cvv, amount } = req.body;

  // VULNERABLE: Logging sensitive data in plaintext
  log(`Payment processed: Card=${creditCard}, CVV=${cvv}, Amount=${amount}`);

  // VULNERABLE: Storing sensitive data without encryption
  db.run('INSERT INTO payments (card_number, cvv, amount) VALUES (?, ?, ?)',
    [creditCard, cvv, amount]);

  res.json({ success: true, message: 'Payment processed' });
});

// VULNERABLE: Using weak cryptographic algorithm
app.get('/api/generate-token', (req, res) => {
  const { username } = req.query;

  // VULNERABLE: Using weak secret and algorithm
  const token = jwt.sign({ username }, 'secret', { algorithm: 'HS256' });

  res.json({ token });
});

// ========================================
// A03:2021 – Injection
// ========================================

// VULNERABLE: SQL Injection
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  // VULNERABLE: String concatenation in SQL query
  const query = `SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`;

  log(`Login attempt: ${query}`);

  db.get(query, [], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (user) {
      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.role = user.role;
      res.json({ success: true, user: { username: user.username, role: user.role } });
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  });
});

// VULNERABLE: Command Injection
app.post('/api/ping', (req, res) => {
  const { host } = req.body;

  // VULNERABLE: Executing user input without sanitization
  exec(`ping -c 4 ${host}`, (error, stdout, stderr) => {
    if (error) {
      return res.json({ output: stderr });
    }
    res.json({ output: stdout });
  });
});

// VULNERABLE: NoSQL Injection (simulated)
app.post('/api/search', (req, res) => {
  const { username } = req.body;

  // VULNERABLE: Direct use of user input in query
  db.all(`SELECT id, username, email FROM users WHERE username LIKE '%${username}%'`, [], (err, users) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(users);
  });
});

// VULNERABLE: XML External Entity (XXE) Injection
app.post('/api/parse-xml', (req, res) => {
  const { xml } = req.body;

  // VULNERABLE: Parsing XML without disabling external entities
  const parser = new xml2js.Parser({
    // VULNERABLE: External entities enabled by default
  });

  parser.parseString(xml, (err, result) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    res.json(result);
  });
});

// ========================================
// A04:2021 – Insecure Design
// ========================================

// VULNERABLE: No rate limiting on password reset
app.post('/api/reset-password', (req, res) => {
  const { email } = req.body;

  // VULNERABLE: No rate limiting, allows brute force enumeration
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (user) {
      // VULNERABLE: Confirms user existence
      res.json({ message: 'Password reset link sent to ' + email });
    } else {
      res.status(404).json({ error: 'Email not found' });
    }
  });
});

// VULNERABLE: Insecure password recovery using security questions
app.post('/api/recover-account', (req, res) => {
  const { username, mothersMaidenName } = req.body;

  // VULNERABLE: Weak security questions, easily guessable
  if (mothersMaidenName === 'Smith') {
    res.json({ success: true, message: 'Account recovered', newPassword: 'temp123' });
  } else {
    res.status(401).json({ error: 'Incorrect answer' });
  }
});

// ========================================
// A05:2021 – Security Misconfiguration
// ========================================

// VULNERABLE: Exposing detailed error messages
app.get('/api/debug', (req, res) => {
  const { query } = req.query;

  try {
    // VULNERABLE: Eval is extremely dangerous
    const result = eval(query);
    res.json({ result });
  } catch (error) {
    // VULNERABLE: Exposing stack trace and system information
    res.status(500).json({
      error: error.message,
      stack: error.stack,
      nodeVersion: process.version,
      platform: process.platform
    });
  }
});

// VULNERABLE: Default credentials
app.post('/api/admin-login', (req, res) => {
  const { username, password } = req.body;

  // VULNERABLE: Default admin credentials
  if (username === 'admin' && password === 'admin') {
    res.json({ success: true, message: 'Admin access granted' });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

// VULNERABLE: Directory listing enabled
app.get('/api/list-files', (req, res) => {
  // VULNERABLE: Exposing directory structure
  fs.readdir(__dirname, (err, files) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ files });
  });
});

// ========================================
// A06:2021 – Vulnerable and Outdated Components
// ========================================

// VULNERABLE: Using outdated and vulnerable packages
// Check package.json for outdated versions
app.get('/api/component-info', (req, res) => {
  res.json({
    message: 'This application uses intentionally outdated components',
    vulnerable_components: [
      'express: using old version with known vulnerabilities',
      'jsonwebtoken: using weak configuration',
      'xml2js: XXE vulnerabilities if not configured properly'
    ]
  });
});

// ========================================
// A07:2021 – Identification and Authentication Failures
// ========================================

// VULNERABLE: Weak password policy
app.post('/api/register', (req, res) => {
  const { username, password, email } = req.body;

  // VULNERABLE: No password complexity requirements
  // VULNERABLE: No checking for common passwords

  db.run('INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
    [username, password, email, 'user'], function(err) {
      if (err) {
        return res.status(400).json({ error: err.message });
      }
      res.json({ success: true, userId: this.lastID });
    });
});

// VULNERABLE: Session fixation
app.get('/api/get-session-id', (req, res) => {
  // VULNERABLE: Exposing session ID
  res.json({ sessionId: req.sessionID });
});

// VULNERABLE: No account lockout after failed attempts
let loginAttempts = {};

app.post('/api/login-unsafe', (req, res) => {
  const { username, password } = req.body;

  // VULNERABLE: No account lockout mechanism
  db.get('SELECT * FROM users WHERE username = ? AND password = ?',
    [username, password], (err, user) => {
      if (user) {
        res.json({ success: true });
      } else {
        res.status(401).json({ error: 'Invalid credentials' });
      }
    });
});

// VULNERABLE: Credential stuffing vulnerability
app.post('/api/bulk-login', (req, res) => {
  const { credentials } = req.body; // Array of username/password pairs

  // VULNERABLE: Allows testing multiple credentials at once
  const results = [];
  credentials.forEach(cred => {
    db.get('SELECT username FROM users WHERE username = ? AND password = ?',
      [cred.username, cred.password], (err, user) => {
        results.push({ username: cred.username, success: !!user });
      });
  });

  setTimeout(() => res.json(results), 100);
});

// ========================================
// A08:2021 – Software and Data Integrity Failures
// ========================================

// VULNERABLE: Insecure deserialization
app.post('/api/deserialize', (req, res) => {
  const { data } = req.body;

  try {
    // VULNERABLE: Deserializing untrusted data
    const obj = JSON.parse(data);

    // VULNERABLE: Using deserialized data without validation
    if (obj.admin === true) {
      req.session.role = 'admin';
      res.json({ message: 'Admin access granted' });
    } else {
      res.json({ message: 'Regular user' });
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// VULNERABLE: No integrity checks on updates
app.post('/api/update-profile', (req, res) => {
  const { userId, role, email } = req.body;

  // VULNERABLE: Allowing users to modify their own role
  db.run('UPDATE users SET role = ?, email = ? WHERE id = ?',
    [role, email, userId], (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ success: true });
    });
});

// VULNERABLE: Auto-update without signature verification
app.get('/api/update-check', (req, res) => {
  // VULNERABLE: No signature verification of updates
  res.json({
    updateAvailable: true,
    downloadUrl: 'http://malicious-site.com/update.exe',
    version: '2.0.0'
  });
});

// ========================================
// A09:2021 – Security Logging and Monitoring Failures
// ========================================

// VULNERABLE: No logging of security events
app.post('/api/delete-user', (req, res) => {
  const { userId } = req.body;

  // VULNERABLE: No audit log for critical action
  db.run('DELETE FROM users WHERE id = ?', [userId], (err) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ success: true });
  });
});

// VULNERABLE: No alerting on suspicious activity
app.post('/api/admin-action', (req, res) => {
  const { action, target } = req.body;

  // VULNERABLE: No monitoring or alerting on admin actions
  log(`Admin action: ${action} on ${target}`);

  res.json({ success: true });
});

// ========================================
// A10:2021 – Server-Side Request Forgery (SSRF)
// ========================================

// VULNERABLE: SSRF - fetching arbitrary URLs
app.post('/api/fetch-url', (req, res) => {
  const { url } = req.body;

  // VULNERABLE: No validation of URL, allows internal network access
  axios.get(url)
    .then(response => {
      res.json({
        success: true,
        data: response.data,
        headers: response.headers
      });
    })
    .catch(error => {
      res.status(500).json({ error: error.message });
    });
});

// VULNERABLE: SSRF via URL parameter
app.get('/api/proxy', (req, res) => {
  const { target } = req.query;

  // VULNERABLE: Acts as an open proxy
  axios.get(target)
    .then(response => {
      res.send(response.data);
    })
    .catch(error => {
      res.status(500).json({ error: error.message });
    });
});

// VULNERABLE: Webhook without validation
app.post('/api/webhook', (req, res) => {
  const { callbackUrl, data } = req.body;

  // VULNERABLE: Calling arbitrary URLs provided by users
  axios.post(callbackUrl, data)
    .then(response => {
      res.json({ success: true, response: response.data });
    })
    .catch(error => {
      res.status(500).json({ error: error.message });
    });
});

// ========================================
// Additional Vulnerabilities
// ========================================

// VULNERABLE: Cross-Site Scripting (XSS) - Reflected
app.get('/api/search-results', (req, res) => {
  const { query } = req.query;

  // VULNERABLE: Reflecting user input without sanitization
  res.send(`
    <html>
      <body>
        <h1>Search Results for: ${query}</h1>
        <p>No results found</p>
      </body>
    </html>
  `);
});

// VULNERABLE: Cross-Site Request Forgery (CSRF)
app.post('/api/transfer-money', (req, res) => {
  const { to, amount } = req.body;

  // VULNERABLE: No CSRF token validation
  if (req.session.userId) {
    log(`Transfer: $${amount} to ${to} from user ${req.session.userId}`);
    res.json({ success: true, message: `Transferred $${amount} to ${to}` });
  } else {
    res.status(401).json({ error: 'Not logged in' });
  }
});

// ========================================
// Helper Routes
// ========================================

app.get('/api/current-user', (req, res) => {
  if (req.session.userId) {
    db.get('SELECT id, username, role FROM users WHERE id = ?',
      [req.session.userId], (err, user) => {
        if (user) {
          res.json(user);
        } else {
          res.status(404).json({ error: 'User not found' });
        }
      });
  } else {
    res.status(401).json({ error: 'Not authenticated' });
  }
});

app.get('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Create files directory for path traversal demo
const filesDir = path.join(__dirname, 'files');
if (!fs.existsSync(filesDir)) {
  fs.mkdirSync(filesDir);
  fs.writeFileSync(path.join(filesDir, 'public.txt'), 'This is a public file');
  fs.writeFileSync(path.join(filesDir, 'secret.txt'), 'This is a secret file with sensitive data');
}

// Serve the frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║  OWASP Top 10 Vulnerable Application (Educational)        ║
║  Server running on http://localhost:${PORT}                   ║
║                                                           ║
║  ⚠️  WARNING: This application is INTENTIONALLY VULNERABLE ║
║  ⚠️  DO NOT deploy to production or public networks       ║
║  ⚠️  Use only for educational purposes                     ║
╚═══════════════════════════════════════════════════════════╝
  `);
});
