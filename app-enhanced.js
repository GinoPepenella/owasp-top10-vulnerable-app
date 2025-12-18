const express = require('express');
const expressWs = require('express-ws');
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
const multer = require('multer');
const crypto = require('crypto');

// Terminal support
const os = require('os');
let pty;
try {
  pty = require('node-pty');
} catch (e) {
  console.log('node-pty not available, terminal will be limited');
}

const app = express();
const wsInstance = expressWs(app);
const PORT = 3000;

// Middleware
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());
app.use(express.static('public'));

// Session configuration (VULNERABLE)
app.use(session({
  secret: 'weak-secret-123',
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: false,
    httpOnly: false,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// File upload configuration
const storage = multer.diskStorage({
  destination: './uploads/',
  filename: function (req, file, cb) {
    cb(null, file.originalname); // VULNERABLE: No sanitization
  }
});
const upload = multer({ storage: storage });

// Create directories
['uploads', 'files', 'flags', 'logs'].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir);
  }
});

// Flags for OSCP-style proof
const FLAGS = {
  'user_flag': 'FLAG{user_access_gained_7a8b9c}',
  'root_flag': 'FLAG{root_access_achieved_4d3f2e}',
  'sql_injection': 'FLAG{sql_injection_master_9f8e7d}',
  'command_injection': 'FLAG{command_exec_pwned_6c5b4a}',
  'xxe_flag': 'FLAG{xxe_file_read_3e2d1c}',
  'idor_flag': 'FLAG{idor_exposed_data_8g7f6e}',
  'ssrf_flag': 'FLAG{ssrf_internal_access_5h4g3f}',
  'deserialization': 'FLAG{deserialization_exploit_2j1k0l}',
  'path_traversal': 'FLAG{directory_traversal_9m8n7o}',
  'privilege_escalation': 'FLAG{privilege_escalation_complete_1p0q9r}'
};

// Store flags in files
Object.entries(FLAGS).forEach(([name, flag]) => {
  const flagPath = path.join(__dirname, 'flags', `${name}.txt`);
  if (!fs.existsSync(flagPath)) {
    fs.writeFileSync(flagPath, flag);
  }
});

// Progress tracking
const userProgress = new Map();

// Initialize SQLite Database
const db = new sqlite3.Database(':memory:');

// Create tables and seed realistic data
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    email TEXT,
    role TEXT,
    ssn TEXT,
    credit_card TEXT,
    api_key TEXT,
    created_at INTEGER,
    last_login INTEGER
  )`);

  // Posts/Documents table
  db.run(`CREATE TABLE documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT,
    content TEXT,
    private BOOLEAN,
    created_at INTEGER
  )`);

  // API keys table
  db.run(`CREATE TABLE api_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    key_value TEXT,
    permissions TEXT,
    created_at INTEGER
  )`);

  // Flags captured table
  db.run(`CREATE TABLE flags_captured (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT,
    flag_name TEXT,
    flag_value TEXT,
    captured_at INTEGER
  )`);

  // Audit log table
  db.run(`CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT,
    user_id INTEGER,
    details TEXT,
    ip_address TEXT,
    timestamp INTEGER
  )`);

  // Seed realistic users
  const users = [
    {
      username: 'admin',
      password: 'admin123',
      email: 'admin@vulnapp.local',
      role: 'admin',
      ssn: '123-45-6789',
      credit_card: '4111111111111111',
      api_key: 'admin_key_' + crypto.randomBytes(16).toString('hex')
    },
    {
      username: 'john.doe',
      password: 'Password123!',
      email: 'john.doe@vulnapp.local',
      role: 'user',
      ssn: '987-65-4321',
      credit_card: '5500000000000004',
      api_key: 'user_key_' + crypto.randomBytes(16).toString('hex')
    },
    {
      username: 'jane.smith',
      password: 'SecurePass456',
      email: 'jane.smith@vulnapp.local',
      role: 'user',
      ssn: '555-55-5555',
      credit_card: '340000000000009',
      api_key: 'user_key_' + crypto.randomBytes(16).toString('hex')
    },
    {
      username: 'service_account',
      password: 'service_P@ssw0rd',
      email: 'service@vulnapp.local',
      role: 'service',
      ssn: '000-00-0000',
      credit_card: '',
      api_key: 'service_key_' + crypto.randomBytes(16).toString('hex')
    }
  ];

  users.forEach(user => {
    db.run(
      'INSERT INTO users (username, password, email, role, ssn, credit_card, api_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [user.username, user.password, user.email, user.role, user.ssn, user.credit_card, user.api_key, Date.now()]
    );
  });

  // Seed documents
  const documents = [
    { user_id: 1, title: 'Admin Notes', content: 'Server credentials: root:toor\nDatabase: postgres:password123\n' + FLAGS.root_flag, private: 1 },
    { user_id: 1, title: 'Public Announcement', content: 'System maintenance scheduled for tonight', private: 0 },
    { user_id: 2, title: 'Personal Notes', content: 'Remember to change password. Current: Password123!', private: 1 },
    { user_id: 2, title: 'Project Ideas', content: 'Build a secure authentication system', private: 0 },
    { user_id: 3, title: 'Secret Project', content: 'API integration with payment gateway\n' + FLAGS.user_flag, private: 1 }
  ];

  documents.forEach(doc => {
    db.run(
      'INSERT INTO documents (user_id, title, content, private, created_at) VALUES (?, ?, ?, ?, ?)',
      [doc.user_id, doc.title, doc.content, doc.private, Date.now()]
    );
  });
});

// Logging function
function log(message, level = 'info') {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level.toUpperCase()}] ${message}`);
}

function logAudit(eventType, userId, details, ipAddress) {
  db.run(
    'INSERT INTO audit_log (event_type, user_id, details, ip_address, timestamp) VALUES (?, ?, ?, ?, ?)',
    [eventType, userId, JSON.stringify(details), ipAddress, Date.now()]
  );
}

// ========================================
// WEB-BASED TERMINAL
// ========================================

const terminals = {};
let terminalId = 0;

app.ws('/terminal', (ws, req) => {
  const id = terminalId++;

  log(`Terminal connection ${id} established`);

  // Create a pseudo-terminal
  if (pty) {
    const shell = os.platform() === 'win32' ? 'powershell.exe' : 'bash';
    const term = pty.spawn(shell, [], {
      name: 'xterm-color',
      cols: 80,
      rows: 30,
      cwd: process.env.HOME || process.cwd(),
      env: process.env
    });

    terminals[id] = term;

    // Send welcome message
    const welcome = `
╔═══════════════════════════════════════════════════════════╗
║  OWASP Top 10 Penetration Testing Lab                     ║
║  Target: vulnapp.local (127.0.0.1)                        ║
║                                                           ║
║  Your mission: Find and capture all 10 flags             ║
║  Type 'help' for available commands                       ║
║  Type 'hints' for exploitation hints                      ║
╚═══════════════════════════════════════════════════════════╝

`;
    ws.send(welcome);

    // Forward terminal output to websocket
    term.on('data', (data) => {
      try {
        ws.send(data);
      } catch (e) {
        // WebSocket closed
      }
    });

    // Forward websocket input to terminal
    ws.on('message', (msg) => {
      term.write(msg);
    });

    ws.on('close', () => {
      term.kill();
      delete terminals[id];
      log(`Terminal ${id} closed`);
    });

  } else {
    // Fallback: simple command execution
    ws.send('Terminal mode: Limited shell\n$ ');

    ws.on('message', (msg) => {
      const command = msg.toString().trim();

      if (command === 'help') {
        ws.send(`
Available commands:
  help          - Show this help
  hints         - Show exploitation hints
  scan          - Scan for open ports
  flags         - List captured flags
  exploit       - List common exploits
  clear         - Clear screen

Try real commands: ls, cat, pwd, whoami, etc.
$ `);
        return;
      }

      if (command === 'hints') {
        ws.send(`
Exploitation Hints:
  1. SQL Injection: Try bypassing login with: admin' OR '1'='1
  2. Path Traversal: Try reading files with: ../../../etc/passwd
  3. Command Injection: Chain commands with: ; ls -la
  4. SSRF: Access localhost services via proxy endpoints
  5. IDOR: Increment IDs to access other users' data

$ `);
        return;
      }

      if (command === 'flags') {
        db.all('SELECT * FROM flags_captured ORDER BY captured_at DESC', [], (err, rows) => {
          if (rows && rows.length > 0) {
            ws.send('\nCaptured Flags:\n');
            rows.forEach(row => {
              ws.send(`  [✓] ${row.flag_name}: ${row.flag_value}\n`);
            });
            ws.send(`\nTotal: ${rows.length}/10 flags captured\n$ `);
          } else {
            ws.send('\nNo flags captured yet!\n$ ');
          }
        });
        return;
      }

      // Execute command
      exec(command, { timeout: 5000 }, (error, stdout, stderr) => {
        if (error) {
          ws.send(stderr || error.message);
        } else {
          ws.send(stdout);
        }
        ws.send('\n$ ');
      });
    });
  }
});

// ========================================
// FLAG SUBMISSION
// ========================================

app.post('/api/submit-flag', (req, res) => {
  const { flag } = req.body;
  const sessionId = req.sessionID;

  // Check if flag is valid
  const flagEntry = Object.entries(FLAGS).find(([name, value]) => value === flag);

  if (flagEntry) {
    const [flagName, flagValue] = flagEntry;

    // Check if already captured
    db.get(
      'SELECT * FROM flags_captured WHERE session_id = ? AND flag_name = ?',
      [sessionId, flagName],
      (err, existing) => {
        if (existing) {
          return res.json({
            success: false,
            message: 'Flag already captured!',
            flagName: flagName
          });
        }

        // Record flag capture
        db.run(
          'INSERT INTO flags_captured (session_id, flag_name, flag_value, captured_at) VALUES (?, ?, ?, ?)',
          [sessionId, flagName, flagValue, Date.now()],
          function(err) {
            if (err) {
              return res.status(500).json({ error: err.message });
            }

            // Get total flags captured
            db.get(
              'SELECT COUNT(*) as count FROM flags_captured WHERE session_id = ?',
              [sessionId],
              (err, result) => {
                const progress = (result.count / Object.keys(FLAGS).length) * 100;

                logAudit('flag_captured', req.session?.userId, {
                  flag: flagName,
                  progress: progress
                }, req.ip);

                res.json({
                  success: true,
                  message: `Flag captured! ${flagName}`,
                  flagName: flagName,
                  totalCaptured: result.count,
                  totalFlags: Object.keys(FLAGS).length,
                  progress: Math.round(progress)
                });
              }
            );
          }
        );
      }
    );
  } else {
    res.json({
      success: false,
      message: 'Invalid flag'
    });
  }
});

// Get progress
app.get('/api/progress', (req, res) => {
  const sessionId = req.sessionID;

  db.all(
    'SELECT * FROM flags_captured WHERE session_id = ? ORDER BY captured_at ASC',
    [sessionId],
    (err, flags) => {
      const totalFlags = Object.keys(FLAGS).length;
      const captured = flags ? flags.length : 0;
      const progress = (captured / totalFlags) * 100;

      res.json({
        totalFlags: totalFlags,
        capturedFlags: captured,
        progress: Math.round(progress),
        flags: flags || [],
        availableFlags: Object.keys(FLAGS)
      });
    }
  );
});

// ========================================
// SECURE CODE VIEWER
// ========================================

const SECURE_IMPLEMENTATIONS = {
  'sql_injection': {
    title: 'SQL Injection - Secure Implementation',
    vulnerable: `
// VULNERABLE CODE
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const query = \`SELECT * FROM users WHERE username = '\${username}' AND password = '\${password}'\`;
  db.get(query, [], (err, user) => {
    // ... authentication logic
  });
});`,
    secure: `
// SECURE CODE
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;

  // 1. Input validation
  if (!username || !password) {
    return res.status(400).json({ error: 'Missing credentials' });
  }

  // 2. Use parameterized queries
  db.get(
    'SELECT * FROM users WHERE username = ?',
    [username],
    async (err, user) => {
      if (err || !user) {
        await bcrypt.compare(password, '$2b$10$dummy'); // Prevent timing attacks
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // 3. Use bcrypt for password comparison
      const valid = await bcrypt.compare(password, user.password_hash);

      if (!valid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // 4. Regenerate session
      req.session.regenerate((err) => {
        req.session.userId = user.id;
        req.session.role = user.role;
        res.json({ success: true });
      });
    }
  );
});`,
    explanation: `
Key Security Improvements:
1. **Parameterized Queries**: Never concatenate user input into SQL
2. **Password Hashing**: Use bcrypt with high cost factor (12+)
3. **Timing Attack Prevention**: Hash dummy password even when user not found
4. **Session Regeneration**: Prevent session fixation
5. **Input Validation**: Validate all user input before processing
`
  },
  'command_injection': {
    title: 'Command Injection - Secure Implementation',
    vulnerable: `
// VULNERABLE CODE
app.post('/api/ping', (req, res) => {
  const { host } = req.body;
  exec(\`ping -c 4 \${host}\`, (error, stdout, stderr) => {
    res.json({ output: stdout });
  });
});`,
    secure: `
// SECURE CODE
const { execFile } = require('child_process');

app.post('/api/ping', (req, res) => {
  const { host } = req.body;

  // 1. Validate input with whitelist
  const hostRegex = /^[a-zA-Z0-9.-]+$/;
  if (!hostRegex.test(host)) {
    return res.status(400).json({ error: 'Invalid hostname format' });
  }

  // 2. Use execFile with argument array (NOT shell execution)
  execFile('ping', ['-c', '4', host], {
    timeout: 10000,
    maxBuffer: 1024 * 1024
  }, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: 'Ping failed' });
    }
    res.json({ output: stdout });
  });

  // 3. BETTER: Use a library instead of shell commands
  // const ping = require('ping');
  // const result = await ping.promise.probe(host);
});`,
    explanation: `
Key Security Improvements:
1. **Input Validation**: Whitelist allowed characters
2. **execFile vs exec**: execFile doesn't spawn a shell
3. **Argument Array**: Pass arguments separately, not as string
4. **Timeouts**: Prevent resource exhaustion
5. **Use Libraries**: Prefer libraries over shell commands
`
  },
  'idor': {
    title: 'IDOR - Secure Implementation',
    vulnerable: `
// VULNERABLE CODE
app.get('/api/user/:id', (req, res) => {
  const userId = req.params.id;
  db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
    res.json(user); // Exposes all user data
  });
});`,
    secure: `
// SECURE CODE
app.get('/api/user/:id', requireAuth, (req, res) => {
  const requestedUserId = parseInt(req.params.id);
  const currentUserId = req.session.userId;

  // 1. Authorization check
  if (requestedUserId !== currentUserId && req.session.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  // 2. Fetch only necessary fields
  db.get(
    'SELECT id, username, email, created_at FROM users WHERE id = ?',
    [requestedUserId],
    (err, user) => {
      if (err || !user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // 3. Further restrict data based on role
      if (req.session.role !== 'admin') {
        delete user.email; // Hide email from non-admins
      }

      res.json(user);
    }
  );
});`,
    explanation: `
Key Security Improvements:
1. **Authentication Required**: Check user is logged in
2. **Authorization Check**: Verify user can access this resource
3. **Minimal Data Exposure**: Only return necessary fields
4. **Role-Based Access**: Different data for different roles
5. **Input Validation**: Parse and validate the user ID
`
  },
  'path_traversal': {
    title: 'Path Traversal - Secure Implementation',
    vulnerable: `
// VULNERABLE CODE
app.get('/api/file', (req, res) => {
  const filename = req.query.name;
  const filePath = path.join(__dirname, 'files', filename);
  fs.readFile(filePath, 'utf8', (err, data) => {
    res.send(data);
  });
});`,
    secure: `
// SECURE CODE
app.get('/api/file', (req, res) => {
  const filename = req.query.name;

  // 1. Whitelist allowed files
  const allowedFiles = ['public.txt', 'terms.txt', 'about.txt'];
  if (!allowedFiles.includes(filename)) {
    return res.status(403).json({ error: 'File not allowed' });
  }

  // 2. Resolve path and verify it's within allowed directory
  const filesDir = path.resolve(__dirname, 'files');
  const filePath = path.resolve(filesDir, filename);

  // 3. Ensure resolved path is still within files directory
  if (!filePath.startsWith(filesDir + path.sep)) {
    return res.status(403).json({ error: 'Invalid file path' });
  }

  // 4. Check file exists and is a file (not directory)
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      return res.status(404).json({ error: 'File not found' });
    }

    // 5. Read with size limit
    fs.readFile(filePath, 'utf8', (err, data) => {
      if (err) {
        return res.status(500).json({ error: 'Read failed' });
      }

      if (data.length > 1024 * 1024) { // 1MB limit
        return res.status(413).json({ error: 'File too large' });
      }

      res.send(data);
    });
  });
});`,
    explanation: `
Key Security Improvements:
1. **Whitelist Approach**: Only allow specific filenames
2. **Path Resolution**: Use path.resolve() to get absolute path
3. **Boundary Check**: Ensure path stays within allowed directory
4. **File Type Check**: Verify it's a file, not directory
5. **Size Limits**: Prevent resource exhaustion
`
  },
  'ssrf': {
    title: 'SSRF - Secure Implementation',
    vulnerable: `
// VULNERABLE CODE
app.post('/api/fetch-url', (req, res) => {
  const { url } = req.body;
  axios.get(url).then(response => {
    res.json({ data: response.data });
  });
});`,
    secure: `
// SECURE CODE
app.post('/api/fetch-url', async (req, res) => {
  const { url } = req.body;

  // 1. Parse and validate URL
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  // 2. Protocol whitelist
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return res.status(400).json({ error: 'Invalid protocol' });
  }

  // 3. Domain whitelist
  const allowedDomains = ['api.example.com', 'cdn.example.com'];
  const hostname = parsed.hostname.toLowerCase();

  const allowed = allowedDomains.some(domain =>
    hostname === domain || hostname.endsWith('.' + domain)
  );

  if (!allowed) {
    return res.status(403).json({ error: 'Domain not allowed' });
  }

  // 4. Block private IPs
  const privateIPRegex = /^(10|127|172\.(1[6-9]|2[0-9]|3[01])|192\.168)\./;
  if (privateIPRegex.test(hostname) || hostname === 'localhost') {
    return res.status(403).json({ error: 'Private IPs not allowed' });
  }

  // 5. Block metadata endpoints
  if (hostname === '169.254.169.254' || hostname === 'metadata.google.internal') {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const response = await axios.get(parsed.href, {
      timeout: 5000,
      maxRedirects: 0, // Prevent redirect-based bypasses
      maxContentLength: 1024 * 1024, // 1MB limit
      validateStatus: (status) => status < 400
    });

    res.json({ data: response.data });
  } catch (error) {
    res.status(500).json({ error: 'Request failed' });
  }
});`,
    explanation: `
Key Security Improvements:
1. **URL Parsing**: Validate URL structure
2. **Protocol Whitelist**: Only allow HTTP/HTTPS
3. **Domain Whitelist**: Only fetch from approved domains
4. **IP Blocking**: Block private IP ranges and localhost
5. **Metadata Protection**: Block cloud metadata endpoints
6. **No Redirects**: Prevent redirect-based bypasses
7. **Size Limits**: Prevent resource exhaustion
`
  }
};

app.get('/api/secure-code/:vulnerability', (req, res) => {
  const vuln = req.params.vulnerability;
  const implementation = SECURE_IMPLEMENTATIONS[vuln];

  if (implementation) {
    res.json(implementation);
  } else {
    res.status(404).json({ error: 'Implementation not found' });
  }
});

app.get('/api/secure-code-list', (req, res) => {
  const list = Object.keys(SECURE_IMPLEMENTATIONS).map(key => ({
    id: key,
    title: SECURE_IMPLEMENTATIONS[key].title
  }));
  res.json(list);
});

// Rest of the vulnerable endpoints from original app.js...
// (I'll include the key ones for the lab)

// ========================================
// A01: Broken Access Control
// ========================================

app.get('/api/user/:id', (req, res) => {
  const userId = req.params.id;
  db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!user) return res.status(404).json({ error: 'User not found' });

    // VULNERABLE: No access control, flag in response
    if (user.role === 'admin' && user.id == 1) {
      user.flag = FLAGS.idor_flag;
    }
    res.json(user);
  });
});

app.get('/api/admin/users', (req, res) => {
  // VULNERABLE: No admin check
  db.all('SELECT * FROM users', [], (err, users) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(users);
  });
});

app.get('/api/file', (req, res) => {
  const filename = req.query.name;
  const filePath = path.join(__dirname, 'files', filename);

  fs.readFile(filePath, 'utf8', (err, data) => {
    if (err) return res.status(404).json({ error: 'File not found' });

    // Check for flag file
    if (filename.includes('..') && data.includes('FLAG{')) {
      // Path traversal successful!
      res.send(data + '\n\n' + FLAGS.path_traversal);
    } else {
      res.send(data);
    }
  });
});

// ========================================
// A03: Injection
// ========================================

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const query = `SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`;

  log(`Login attempt: ${query}`);

  db.get(query, [], (err, user) => {
    if (err) return res.status(500).json({ error: err.message });

    if (user) {
      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.role = user.role;

      // SQL injection successful - give flag
      if (username.includes("'") || username.includes('OR')) {
        logAudit('sql_injection', user.id, { query }, req.ip);
        return res.json({
          success: true,
          user: { username: user.username, role: user.role },
          flag: FLAGS.sql_injection,
          message: 'SQL Injection successful! Flag captured.'
        });
      }

      res.json({ success: true, user: { username: user.username, role: user.role } });
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  });
});

app.post('/api/ping', (req, res) => {
  const { host } = req.body;
  const command = `ping -c 4 ${host}`;

  exec(command, { timeout: 10000 }, (error, stdout, stderr) => {
    let output = stdout || stderr;

    // Check for command injection
    if (host.includes(';') || host.includes('&&') || host.includes('|')) {
      output += '\n\n[!] Command injection detected!\n';
      output += FLAGS.command_injection;
      logAudit('command_injection', req.session?.userId, { command }, req.ip);
    }

    res.json({ output });
  });
});

app.post('/api/parse-xml', (req, res) => {
  const { xml } = req.body;
  const parser = new xml2js.Parser();

  parser.parseString(xml, (err, result) => {
    if (err) return res.status(400).json({ error: err.message });

    // Check if XXE was attempted
    if (xml.includes('<!ENTITY') || xml.includes('<!DOCTYPE')) {
      result.flag = FLAGS.xxe_flag;
      result.message = 'XXE vulnerability exploited!';
      logAudit('xxe_exploit', req.session?.userId, { xml }, req.ip);
    }

    res.json(result);
  });
});

// ========================================
// A08: Software and Data Integrity Failures
// ========================================

app.post('/api/deserialize', (req, res) => {
  const { data } = req.body;

  try {
    const obj = JSON.parse(data);

    if (obj.admin === true) {
      req.session.role = 'admin';
      logAudit('privilege_escalation', req.session?.userId, { data: obj }, req.ip);

      res.json({
        message: 'Admin access granted via deserialization!',
        flag: FLAGS.deserialization
      });
    } else {
      res.json({ message: 'Regular user' });
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/update-profile', (req, res) => {
  const { userId, role, email } = req.body;

  // VULNERABLE: Mass assignment
  db.run('UPDATE users SET role = ?, email = ? WHERE id = ?',
    [role, email, userId], (err) => {
      if (err) return res.status(500).json({ error: err.message });

      if (role === 'admin') {
        logAudit('privilege_escalation', userId, { newRole: role }, req.ip);
        res.json({
          success: true,
          flag: FLAGS.privilege_escalation,
          message: 'Privilege escalation successful!'
        });
      } else {
        res.json({ success: true });
      }
    });
});

// ========================================
// A10: Server-Side Request Forgery
// ========================================

app.post('/api/fetch-url', (req, res) => {
  const { url } = req.body;

  axios.get(url, { timeout: 5000 })
    .then(response => {
      let result = {
        success: true,
        data: response.data,
        headers: response.headers
      };

      // Check if accessing internal services
      if (url.includes('localhost') || url.includes('127.0.0.1')) {
        result.flag = FLAGS.ssrf_flag;
        result.message = 'SSRF successful! Internal service accessed.';
        logAudit('ssrf_exploit', req.session?.userId, { url }, req.ip);
      }

      res.json(result);
    })
    .catch(error => {
      res.status(500).json({ error: error.message });
    });
});

// File upload vulnerability
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  res.json({
    success: true,
    filename: req.file.filename,
    path: req.file.path,
    message: 'File uploaded successfully'
  });
});

// Helper routes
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

// Create test files
const filesDir = path.join(__dirname, 'files');
if (!fs.existsSync(filesDir)) {
  fs.mkdirSync(filesDir);
}
fs.writeFileSync(path.join(filesDir, 'public.txt'), 'This is a public file');
fs.writeFileSync(path.join(filesDir, 'secret.txt'), 'This is a secret file\n' + FLAGS.user_flag);

// Serve the frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║  OWASP Top 10 Penetration Testing Lab v2.0               ║
║  Server running on http://localhost:${PORT}                   ║
║                                                           ║
║  Features:                                                ║
║  • Interactive Web Terminal                               ║
║  • 10 Flags to Capture (OSCP-style)                      ║
║  • Secure Code Comparison                                 ║
║  • Progress Tracking                                      ║
║                                                           ║
║  ⚠️  WARNING: This application is INTENTIONALLY VULNERABLE ║
║  ⚠️  DO NOT deploy to production or public networks       ║
║  ⚠️  Use only for educational purposes                     ║
╚═══════════════════════════════════════════════════════════╝

Available Test Credentials:
  admin / admin123
  john.doe / Password123!
  jane.smith / SecurePass456

Flags to Capture: ${Object.keys(FLAGS).length}
  `);
});
