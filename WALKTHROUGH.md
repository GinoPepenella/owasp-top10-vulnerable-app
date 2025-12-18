# OWASP Top 10 Vulnerable Application - Complete Walkthrough Guide

## Table of Contents
1. [Introduction](#introduction)
2. [A01: Broken Access Control](#a01-broken-access-control)
3. [A02: Cryptographic Failures](#a02-cryptographic-failures)
4. [A03: Injection](#a03-injection)
5. [A04: Insecure Design](#a04-insecure-design)
6. [A05: Security Misconfiguration](#a05-security-misconfiguration)
7. [A06: Vulnerable and Outdated Components](#a06-vulnerable-and-outdated-components)
8. [A07: Identification and Authentication Failures](#a07-identification-and-authentication-failures)
9. [A08: Software and Data Integrity Failures](#a08-software-and-data-integrity-failures)
10. [A09: Security Logging and Monitoring Failures](#a09-security-logging-and-monitoring-failures)
11. [A10: Server-Side Request Forgery (SSRF)](#a10-server-side-request-forgery-ssrf)
12. [Remediation Guide](#remediation-guide)

---

## Introduction

This walkthrough provides detailed explanations and hands-on exploitation steps for each OWASP Top 10 vulnerability demonstrated in this application. Each section includes:
- **Vulnerability Description**: What the vulnerability is
- **How It Works**: Technical explanation
- **Exploitation Steps**: Step-by-step guide to exploit it
- **Code Analysis**: Where the vulnerability exists in the code
- **Impact**: What an attacker could achieve
- **Remediation**: How to fix it

**IMPORTANT**: This application is for educational purposes only. Use it in a safe, isolated environment.

---

## A01: Broken Access Control

### What is Broken Access Control?

Access control enforces policy such that users cannot act outside their intended permissions. When access control checks are missing or improperly implemented, attackers can access unauthorized functionality or data.

### Vulnerability #1: Insecure Direct Object Reference (IDOR)

#### How It Works
The application exposes direct references to internal objects (like database records) through URLs or parameters without validating whether the user has permission to access them.

#### Vulnerable Code Location
File: `app.js:67-82`

```javascript
app.get('/api/user/:id', (req, res) => {
  const userId = req.params.id;

  db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    // VULNERABLE: No authorization check!
    res.json(user);
  });
});
```

#### Exploitation Steps

**Step 1**: Access your own user data
- Navigate to the "A01: Broken Access Control" section
- In the IDOR demo, enter User ID: `1`
- Click "Get User Data"
- You'll see admin user's sensitive information including SSN and credit card

**Step 2**: Access other users' data
- Change the User ID to `2`
- Click "Get User Data"
- You can now see user1's sensitive information
- Try ID `3` to see user2's data

**What You're Seeing**:
```json
{
  "id": 1,
  "username": "admin",
  "password": "admin123",
  "email": "admin@example.com",
  "role": "admin",
  "ssn": "123-45-6789",
  "credit_card": "4111111111111111"
}
```

#### Impact
- Access to sensitive personal information (SSN, credit cards, emails)
- Account enumeration
- Privacy violations
- Identity theft potential

#### How to Fix
```javascript
app.get('/api/user/:id', (req, res) => {
  const userId = req.params.id;
  const requestingUserId = req.session.userId; // Get authenticated user

  // Check if user is authorized
  if (!requestingUserId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  // Only allow users to access their own data, or admins to access any
  if (requestingUserId !== parseInt(userId) && req.session.role !== 'admin') {
    return res.status(403).json({ error: 'Not authorized' });
  }

  db.get('SELECT id, username, email FROM users WHERE id = ?', [userId], (err, user) => {
    // Don't expose sensitive fields like SSN and credit cards
    res.json(user);
  });
});
```

### Vulnerability #2: Missing Function Level Access Control

#### How It Works
Administrative functions are exposed without checking if the user has admin privileges.

#### Vulnerable Code Location
File: `app.js:84-95`

```javascript
app.get('/api/admin/users', (req, res) => {
  // VULNERABLE: No check if user is actually an admin
  db.all('SELECT * FROM users', [], (err, users) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(users);
  });
});
```

#### Exploitation Steps

**Step 1**: Access admin endpoint without authentication
- In the "Missing Function Level Access Control" demo
- Click "Get All Users (Admin Only)"
- You'll receive a list of ALL users with their sensitive data
- Notice you didn't need to login or prove you're an admin

#### Impact
- Full database disclosure
- Access to all user accounts
- Potential for mass account takeover

#### How to Fix
```javascript
// Middleware to check admin access
function requireAdmin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (req.session.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Apply middleware
app.get('/api/admin/users', requireAdmin, (req, res) => {
  db.all('SELECT id, username, email, role FROM users', [], (err, users) => {
    res.json(users);
  });
});
```

### Vulnerability #3: Path Traversal

#### How It Works
The application uses user input to construct file paths without proper validation, allowing attackers to access files outside the intended directory.

#### Vulnerable Code Location
File: `app.js:97-110`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Read allowed files
- In the "Path Traversal" demo
- Enter filename: `public.txt`
- Click "Read File"
- You'll see the public file content

**Step 2**: Traverse directories to read sensitive files
- Enter filename: `../app.js`
- Click "Read File"
- You can now read the application source code!

**Step 3**: Try other sensitive files
- `../package.json` - See dependencies
- `../../.env` - Try to read environment variables (if file exists)
- `../../../../../etc/passwd` - On Linux, try reading system files

#### Impact
- Source code disclosure
- Configuration file exposure
- Credential leakage
- System file access

#### How to Fix
```javascript
const path = require('path');

app.get('/api/file', (req, res) => {
  const filename = req.query.name;

  // Whitelist approach: only allow specific files
  const allowedFiles = ['public.txt', 'terms.txt', 'about.txt'];
  if (!allowedFiles.includes(filename)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  // Resolve the path and ensure it's within the allowed directory
  const filesDir = path.join(__dirname, 'files');
  const filePath = path.resolve(filesDir, filename);

  // Verify the resolved path is still within files directory
  if (!filePath.startsWith(filesDir)) {
    return res.status(403).json({ error: 'Invalid file path' });
  }

  fs.readFile(filePath, 'utf8', (err, data) => {
    if (err) {
      return res.status(404).json({ error: 'File not found' });
    }
    res.send(data);
  });
});
```

---

## A02: Cryptographic Failures

### What are Cryptographic Failures?

These vulnerabilities involve the improper use (or lack) of cryptography to protect sensitive data. This includes transmitting data in cleartext, using weak algorithms, or improperly storing sensitive information.

### Vulnerability #1: Transmitting Sensitive Data Without Encryption

#### How It Works
Sensitive data like credit card numbers, passwords, and personal information is transmitted over unencrypted connections (HTTP instead of HTTPS) or stored without encryption.

#### Vulnerable Code Location
File: `app.js:116-128`

```javascript
app.post('/api/payment', (req, res) => {
  const { creditCard, cvv, amount } = req.body;

  // VULNERABLE: Logging sensitive data in plaintext
  log(`Payment processed: Card=${creditCard}, CVV=${cvv}, Amount=${amount}`);

  // VULNERABLE: Storing sensitive data without encryption
  db.run('INSERT INTO payments (card_number, cvv, amount) VALUES (?, ?, ?)',
    [creditCard, cvv, amount]);

  res.json({ success: true, message: 'Payment processed' });
});
```

#### Exploitation Steps

**Step 1**: Intercept payment data
- Navigate to "A02: Cryptographic Failures"
- In the payment demo, enter:
  - Credit Card: `4111111111111111`
  - CVV: `123`
  - Amount: `100`
- Click "Process Payment"

**Step 2**: Check network traffic (if using HTTP)
- Open browser DevTools (F12)
- Go to Network tab
- Resubmit the payment
- Click on the request to `/api/payment`
- In the "Request" or "Payload" section, you'll see:
```json
{
  "creditCard": "4111111111111111",
  "cvv": "123",
  "amount": "100"
}
```

**Step 3**: Check server logs
- Look at your terminal where the server is running
- You'll see: `Payment processed: Card=4111111111111111, CVV=123, Amount=100`
- This sensitive data is logged in plaintext!

#### Impact
- Credit card theft
- Financial fraud
- PCI-DSS compliance violations
- Legal liability

#### How to Fix
```javascript
const crypto = require('crypto');

// Encryption function
function encrypt(text) {
  const algorithm = 'aes-256-gcm';
  const key = crypto.scryptSync(process.env.ENCRYPTION_KEY, 'salt', 32);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  return {
    encrypted: encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
}

app.post('/api/payment', (req, res) => {
  const { creditCard, cvv, amount } = req.body;

  // Validate card number format
  if (!/^\d{16}$/.test(creditCard.replace(/\s/g, ''))) {
    return res.status(400).json({ error: 'Invalid card number' });
  }

  // Encrypt sensitive data before storing
  const encryptedCard = encrypt(creditCard);
  const encryptedCVV = encrypt(cvv);

  // Log only last 4 digits
  const last4 = creditCard.slice(-4);
  log(`Payment processed: Card ending in ${last4}, Amount=${amount}`);

  // Store encrypted data
  db.run('INSERT INTO payments (card_number, cvv, amount, iv, auth_tag) VALUES (?, ?, ?, ?, ?)',
    [encryptedCard.encrypted, encryptedCVV.encrypted, amount, encryptedCard.iv, encryptedCard.authTag]);

  res.json({ success: true, message: 'Payment processed' });
});

// IMPORTANT: Also use HTTPS in production!
```

### Vulnerability #2: Weak Cryptographic Algorithm

#### How It Works
Using weak or deprecated cryptographic algorithms, weak secrets, or predictable keys makes it easy for attackers to break the encryption.

#### Vulnerable Code Location
File: `app.js:130-138`

```javascript
app.get('/api/generate-token', (req, res) => {
  const { username } = req.query;

  // VULNERABLE: Using weak secret and algorithm
  const token = jwt.sign({ username }, 'secret', { algorithm: 'HS256' });

  res.json({ token });
});
```

#### Exploitation Steps

**Step 1**: Generate a token
- Navigate to "Weak Cryptographic Algorithm" demo
- Enter username: `admin`
- Click "Generate Token"
- You'll get a JWT token like: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6ImFkbWluIiwiaWF0IjoxNzAwMDAwMDAwfQ.hash`

**Step 2**: Crack the token
- Go to https://jwt.io
- Paste the token in the "Encoded" field
- You'll see the decoded payload with username
- In the "Verify Signature" section, try common secrets:
  - `secret` ← This will work!
  - `password`
  - `123456`

**Step 3**: Forge your own token
- Once you know the secret is `secret`, you can create your own tokens
- Change the username to anything you want
- Use the same secret to sign it
- The server will accept your forged token!

#### Impact
- Token forgery
- Session hijacking
- Privilege escalation
- Impersonation attacks

#### How to Fix
```javascript
// Use a strong, random secret (store in environment variable)
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');
const JWT_EXPIRY = '1h';

app.get('/api/generate-token', (req, res) => {
  const { username } = req.query;

  // Verify user exists and is authenticated
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  // Generate token with expiry and additional claims
  const token = jwt.sign(
    {
      username,
      userId: req.session.userId,
      role: req.session.role,
      iat: Math.floor(Date.now() / 1000)
    },
    JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: JWT_EXPIRY
    }
  );

  res.json({
    token,
    expiresIn: JWT_EXPIRY
  });
});

// Middleware to verify tokens
function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}
```

---

## A03: Injection

### What is Injection?

Injection flaws occur when untrusted data is sent to an interpreter as part of a command or query. The attacker's hostile data can trick the interpreter into executing unintended commands or accessing data without proper authorization.

### Vulnerability #1: SQL Injection

#### How It Works
User input is directly concatenated into SQL queries without sanitization or parameterization, allowing attackers to manipulate the query logic.

#### Vulnerable Code Location
File: `app.js:144-166`

```javascript
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  // VULNERABLE: String concatenation in SQL query
  const query = `SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`;

  db.get(query, [], (err, user) => {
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
```

#### Exploitation Steps

**Step 1**: Normal login attempt
- Navigate to "A03: Injection"
- Try logging in with:
  - Username: `admin`
  - Password: `wrongpassword`
- You'll get "Invalid credentials"

**Step 2**: SQL Injection bypass
- Now try:
  - Username: `admin' OR '1'='1`
  - Password: (leave empty or enter anything)
- Click "Login"
- You're now logged in as admin!

**Understanding What Happened**:
The constructed query becomes:
```sql
SELECT * FROM users WHERE username = 'admin' OR '1'='1' AND password = ''
```

The `OR '1'='1'` is always true, so the query returns the first user (admin) regardless of the password!

**Step 3**: More advanced SQL injection
Try this username: `admin' --`
- The `--` is a SQL comment, so it ignores everything after
- The query becomes: `SELECT * FROM users WHERE username = 'admin' --' AND password = ''`
- Everything after `--` is commented out, bypassing the password check

**Step 4**: Extract data using UNION-based injection
Username: `' UNION SELECT 1, username, password, email, role, ssn, credit_card FROM users --`
- This attempts to combine results from multiple tables
- Depending on the database, you might extract all user data

#### Impact
- Authentication bypass
- Data theft (entire database)
- Data manipulation (UPDATE, DELETE)
- Potential for remote code execution
- Complete database compromise

#### How to Fix
```javascript
// ALWAYS use parameterized queries
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;

  // Input validation
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  // Use parameterized query
  db.get(
    'SELECT * FROM users WHERE username = ?',
    [username],
    async (err, user) => {
      if (err) {
        log('Login error:', err);
        return res.status(500).json({ error: 'Internal error' });
      }

      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Use bcrypt to compare hashed passwords
      const passwordMatch = await bcrypt.compare(password, user.password);

      if (passwordMatch) {
        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.role = user.role;
        res.json({
          success: true,
          user: {
            username: user.username,
            role: user.role
          }
        });
      } else {
        res.status(401).json({ error: 'Invalid credentials' });
      }
    }
  );
});
```

### Vulnerability #2: Command Injection

#### How It Works
User input is passed directly to system shell commands without proper sanitization, allowing attackers to execute arbitrary system commands.

#### Vulnerable Code Location
File: `app.js:168-178`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Normal usage
- Navigate to "Command Injection" demo
- Enter host: `localhost`
- Click "Ping"
- You'll see normal ping output

**Step 2**: Command chaining with semicolon
- Enter host: `localhost; ls -la`
- Click "Ping"
- You'll see ping output followed by directory listing!

**Step 3**: Command substitution
- Enter host: `localhost && whoami`
- This executes ping and then the whoami command
- You'll see your username

**Step 4**: More dangerous commands
- Try: `localhost; cat /etc/passwd`
- Try: `localhost && cat app.js`
- Try: `localhost; rm -rf test.txt` (be careful!)

**Understanding the Attack**:
When you enter `localhost; ls -la`, the executed command becomes:
```bash
ping -c 4 localhost; ls -la
```

The shell executes both commands!

#### Impact
- Complete system compromise
- Arbitrary code execution
- Data theft
- System destruction (rm -rf)
- Backdoor installation

#### How to Fix
```javascript
// Option 1: Use a library instead of shell commands
const ping = require('ping');

app.post('/api/ping', async (req, res) => {
  const { host } = req.body;

  // Validate input
  const hostRegex = /^[a-zA-Z0-9.-]+$/;
  if (!hostRegex.test(host)) {
    return res.status(400).json({ error: 'Invalid host format' });
  }

  try {
    const result = await ping.promise.probe(host, {
      timeout: 10,
      extra: ['-c', '4']
    });

    res.json({
      alive: result.alive,
      time: result.time,
      output: result.output
    });
  } catch (error) {
    res.status(500).json({ error: 'Ping failed' });
  }
});

// Option 2: If you must use exec, use execFile with argument array
const { execFile } = require('child_process');

app.post('/api/ping', (req, res) => {
  const { host } = req.body;

  // Validate input
  const hostRegex = /^[a-zA-Z0-9.-]+$/;
  if (!hostRegex.test(host)) {
    return res.status(400).json({ error: 'Invalid host format' });
  }

  // Use execFile with separate arguments (NOT string concatenation)
  execFile('ping', ['-c', '4', host], (error, stdout, stderr) => {
    if (error) {
      return res.json({ output: stderr });
    }
    res.json({ output: stdout });
  });
});
```

### Vulnerability #3: XML External Entity (XXE) Injection

#### How It Works
XML parsers process external entity references in XML documents without proper configuration, allowing attackers to read local files, perform SSRF, or cause denial of service.

#### Vulnerable Code Location
File: `app.js:194-206`

```javascript
app.post('/api/parse-xml', (req, res) => {
  const { xml } = req.body;

  // VULNERABLE: Parsing XML without disabling external entities
  const parser = new xml2js.Parser({
    // External entities enabled by default
  });

  parser.parseString(xml, (err, result) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    res.json(result);
  });
});
```

#### Exploitation Steps

**Step 1**: Parse normal XML
- Navigate to "XXE Injection" demo
- The default XML is already there:
```xml
<?xml version="1.0"?>
<user>
  <name>John</name>
  <email>john@example.com</email>
</user>
```
- Click "Parse XML"
- You'll see the parsed result

**Step 2**: XXE attack to read files
Replace the XML with:
```xml
<?xml version="1.0"?>
<!DOCTYPE foo [
  <!ENTITY xxe SYSTEM "file:///etc/passwd">
]>
<user>
  <name>&xxe;</name>
  <email>test@example.com</email>
</user>
```
- Click "Parse XML"
- The parser may try to read /etc/passwd
- Note: Some parsers may block this, but it demonstrates the concept

**Step 3**: XXE for SSRF
Try this:
```xml
<?xml version="1.0"?>
<!DOCTYPE foo [
  <!ENTITY xxe SYSTEM "http://localhost:3000/api/admin/users">
]>
<user>
  <name>&xxe;</name>
  <email>test@example.com</email>
</user>
```
- This makes the server fetch internal URLs

#### Impact
- Local file disclosure
- Server-Side Request Forgery (SSRF)
- Denial of Service (DoS)
- Port scanning
- Internal network access

#### How to Fix
```javascript
const xml2js = require('xml2js');

app.post('/api/parse-xml', (req, res) => {
  const { xml } = req.body;

  // Disable external entities and DTDs
  const parser = new xml2js.Parser({
    // Disable external entities
    xmldsig: {
      // Disable external entity resolution
      // This prevents XXE attacks
    },
    // Additional security settings
    explicitChildren: true,
    preserveChildrenOrder: true
  });

  // Validate XML before parsing
  if (xml.includes('<!ENTITY') || xml.includes('<!DOCTYPE')) {
    return res.status(400).json({ error: 'External entities not allowed' });
  }

  try {
    parser.parseString(xml, (err, result) => {
      if (err) {
        return res.status(400).json({ error: 'Invalid XML' });
      }
      res.json(result);
    });
  } catch (error) {
    res.status(400).json({ error: 'XML parsing error' });
  }
});

// Better: Use JSON instead of XML when possible!
```

---

## A04: Insecure Design

### What is Insecure Design?

Insecure design refers to flaws in the design and architecture of the application, not implementation bugs. It's about missing or ineffective security controls at the design phase.

### Vulnerability #1: No Rate Limiting

#### How It Works
The application doesn't limit the number of requests a user can make, allowing brute force attacks, user enumeration, and resource exhaustion.

#### Vulnerable Code Location
File: `app.js:212-225`

```javascript
app.post('/api/reset-password', (req, res) => {
  const { email } = req.body;

  // VULNERABLE: No rate limiting
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (user) {
      // VULNERABLE: Confirms user existence
      res.json({ message: 'Password reset link sent to ' + email });
    } else {
      res.status(404).json({ error: 'Email not found' });
    }
  });
});
```

#### Exploitation Steps

**Step 1**: Test user enumeration
- Navigate to "A04: Insecure Design"
- Enter email: `admin@example.com`
- Click "Reset Password"
- Notice: "Password reset link sent to admin@example.com"

**Step 2**: Test with non-existent email
- Enter email: `nonexistent@example.com`
- Click "Reset Password"
- Notice: "Email not found"
- This tells you which emails exist in the system!

**Step 3**: Automate enumeration (concept)
You could write a script to test thousands of emails:
```javascript
const emails = ['admin@example.com', 'user1@example.com', ...];
for (const email of emails) {
  fetch('/api/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
  // No rate limit means this can run indefinitely
}
```

**Step 4**: Observe no rate limiting
- Click "Reset Password" rapidly 20+ times
- Notice there's no slowdown or blocking
- No CAPTCHA, no temporary lockout

#### Impact
- User enumeration (identify valid accounts)
- Brute force attacks
- Account takeover
- Spam/email bombing
- Resource exhaustion (DoS)

#### How to Fix
```javascript
const rateLimit = require('express-rate-limit');

// Create rate limiter
const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 3, // Max 3 requests per window
  message: 'Too many password reset attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

app.post('/api/reset-password', resetPasswordLimiter, (req, res) => {
  const { email } = req.body;

  // Validate email format
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email format' });
  }

  // Don't reveal whether email exists
  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (user) {
      // Generate secure token
      const token = crypto.randomBytes(32).toString('hex');
      const expiry = Date.now() + (60 * 60 * 1000); // 1 hour

      // Store token in database
      db.run('INSERT INTO password_reset_tokens (user_id, token, expiry) VALUES (?, ?, ?)',
        [user.id, token, expiry]);

      // Send email (in production)
      // await sendResetEmail(email, token);

      // Log for monitoring
      log(`Password reset requested for user ${user.id}`);
    }

    // ALWAYS return the same message (don't reveal if email exists)
    res.json({
      message: 'If that email exists, a reset link has been sent'
    });
  });
});
```

### Vulnerability #2: Weak Security Questions

#### How It Works
Using security questions with easily guessable or publicly available answers for account recovery.

#### Vulnerable Code Location
File: `app.js:227-238`

```javascript
app.post('/api/recover-account', (req, res) => {
  const { username, mothersMaidenName } = req.body;

  // VULNERABLE: Weak security questions, easily guessable
  if (mothersMaidenName === 'Smith') {
    res.json({
      success: true,
      message: 'Account recovered',
      newPassword: 'temp123'
    });
  } else {
    res.status(401).json({ error: 'Incorrect answer' });
  }
});
```

#### Exploitation Steps

**Step 1**: Attempt account recovery
- Navigate to "Weak Security Questions" demo
- Enter username: `admin`
- Enter Mother's Maiden Name: `Smith` (very common name)
- Click "Recover Account"
- Account recovered with new password: `temp123`!

**Step 2**: Understanding the problem
Common security questions are:
- Mother's maiden name - Often public on social media
- First pet's name - Easy to find
- City where you were born - Often public
- High school name - On LinkedIn, Facebook

**Step 3**: Brute force common answers
An attacker could try the 100 most common surnames:
```
Smith, Johnson, Williams, Brown, Jones, Garcia, Miller, Davis, Rodriguez, Martinez...
```

#### Impact
- Account takeover
- Unauthorized access
- Bypassing 2FA
- Social engineering attacks

#### How to Fix
```javascript
// DON'T use security questions at all!
// Instead, use:

// 1. Email-based recovery with secure tokens
app.post('/api/recover-account', async (req, res) => {
  const { email } = req.body;

  // Rate limit this endpoint
  // Generate secure recovery token
  const token = crypto.randomBytes(32).toString('hex');
  const expiry = Date.now() + (30 * 60 * 1000); // 30 minutes

  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (user) {
      // Store token
      db.run('INSERT INTO recovery_tokens (user_id, token, expiry) VALUES (?, ?, ?)',
        [user.id, token, expiry]);

      // Send email with link
      // await sendRecoveryEmail(email, token);

      // Log for security monitoring
      log(`Account recovery initiated for user ${user.id} from IP ${req.ip}`);
    }

    // Don't reveal if email exists
    res.json({
      message: 'If that email exists, a recovery link has been sent'
    });
  });
});

// 2. SMS/Phone verification
// 3. Backup codes (generated at signup)
// 4. Authenticator app recovery codes
// 5. Video selfie verification
```

---

## A05: Security Misconfiguration

### What is Security Misconfiguration?

This occurs when security settings are not properly configured, using default configurations, incomplete configurations, overly verbose error messages, or outdated software.

### Vulnerability #1: Verbose Error Messages

#### How It Works
The application exposes detailed error messages, stack traces, and system information that help attackers understand the system and find attack vectors.

#### Vulnerable Code Location
File: `app.js:244-260`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Execute safe code
- Navigate to "A05: Security Misconfiguration"
- In the debug endpoint, enter: `1+1`
- Click "Execute"
- Result: `{"result":2}`

**Step 2**: Cause an error to see stack trace
- Enter: `undefinedFunction()`
- Click "Execute"
- You'll see detailed error information:
```json
{
  "error": "undefinedFunction is not defined",
  "stack": "ReferenceError: undefinedFunction is not defined\n    at eval (eval at...",
  "nodeVersion": "v18.17.0",
  "platform": "linux"
}
```

**Step 3**: Extract system information
- Enter: `process.env`
- This might expose environment variables
- Enter: `process.cwd()`
- This reveals the working directory

**Step 4**: Advanced exploitation using eval
- Enter: `require('fs').readdirSync('.')`
- This lists files in the current directory
- Enter: `require('fs').readFileSync('app.js', 'utf8')`
- This could read the source code!

#### Impact
- Information disclosure
- System reconnaissance
- Path disclosure
- Technology stack identification
- Potential for remote code execution (via eval)

#### How to Fix
```javascript
// REMOVE debug endpoints entirely from production!

// If you must have debugging:
app.get('/api/debug', requireAdmin, (req, res) => {
  // Only allow in development
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not found' });
  }

  // Never use eval()!
  // Instead, provide specific debug information

  const allowedQueries = {
    'status': () => ({ status: 'ok', uptime: process.uptime() }),
    'version': () => ({ version: '1.0.0' }),
    'health': () => ({ healthy: true })
  };

  const { query } = req.query;

  if (allowedQueries[query]) {
    return res.json(allowedQueries[query]());
  }

  res.status(400).json({ error: 'Invalid query' });
});

// Global error handler (never expose details to clients)
app.use((err, req, res, next) => {
  // Log the full error internally
  console.error('Error:', err);

  // Send generic message to client
  res.status(500).json({
    error: 'An error occurred'
    // Never send stack trace or system info!
  });
});
```

### Vulnerability #2: Default Credentials

#### How It Works
The application ships with default usernames and passwords that are never changed, or uses well-known default credentials.

#### Vulnerable Code Location
File: `app.js:262-272`

```javascript
app.post('/api/admin-login', (req, res) => {
  const { username, password } = req.body;

  // VULNERABLE: Default admin credentials
  if (username === 'admin' && password === 'admin') {
    res.json({ success: true, message: 'Admin access granted' });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});
```

#### Exploitation Steps

**Step 1**: Try default credentials
- Navigate to "Default Credentials" demo
- Enter:
  - Username: `admin`
  - Password: `admin`
- Click "Admin Login"
- You're in! "Admin access granted"

**Step 2**: Try other common defaults
Common default credentials include:
- admin/admin
- admin/password
- administrator/administrator
- root/root
- user/user
- test/test

#### Impact
- Immediate unauthorized access
- Complete system compromise
- Data breach
- Privilege escalation

#### How to Fix
```javascript
// 1. Never hardcode credentials
// 2. Force password change on first login
// 3. No default accounts in production

app.post('/api/admin-login', async (req, res) => {
  const { username, password } = req.body;

  // Rate limit login attempts
  if (!username || !password) {
    return res.status(400).json({ error: 'Credentials required' });
  }

  // Look up admin in database (with hashed password)
  db.get('SELECT * FROM admins WHERE username = ?', [username], async (err, admin) => {
    if (err || !admin) {
      // Use timing-safe comparison to prevent timing attacks
      // Still hash password even if user doesn't exist
      await bcrypt.compare(password, '$2b$10$randomhash');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Compare with bcrypt
    const valid = await bcrypt.compare(password, admin.password_hash);

    if (!valid) {
      // Log failed attempt
      log(`Failed admin login attempt for ${username} from ${req.ip}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if password change required
    if (admin.must_change_password) {
      return res.json({
        success: true,
        requirePasswordChange: true
      });
    }

    // Create session
    req.session.adminId = admin.id;
    req.session.role = 'admin';

    // Log successful login
    log(`Admin ${username} logged in from ${req.ip}`);

    res.json({ success: true, message: 'Admin access granted' });
  });
});

// During setup, require strong admin password
app.post('/api/setup-admin', (req, res) => {
  const { username, password } = req.body;

  // Check if admin already exists
  db.get('SELECT * FROM admins', [], (err, admin) => {
    if (admin) {
      return res.status(403).json({ error: 'Admin already configured' });
    }

    // Enforce strong password
    if (password.length < 12 ||
        !/[A-Z]/.test(password) ||
        !/[a-z]/.test(password) ||
        !/[0-9]/.test(password) ||
        !/[^A-Za-z0-9]/.test(password)) {
      return res.status(400).json({
        error: 'Password must be 12+ chars with uppercase, lowercase, number, and symbol'
      });
    }

    // Hash password
    bcrypt.hash(password, 10, (err, hash) => {
      db.run('INSERT INTO admins (username, password_hash) VALUES (?, ?)',
        [username, hash]);

      res.json({ success: true });
    });
  });
});
```

### Vulnerability #3: Directory Listing

#### How It Works
The web server or application exposes directory structures, revealing sensitive files and system information.

#### Vulnerable Code Location
File: `app.js:274-283`

```javascript
app.get('/api/list-files', (req, res) => {
  // VULNERABLE: Exposing directory structure
  fs.readdir(__dirname, (err, files) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ files });
  });
});
```

#### Exploitation Steps

**Step 1**: List directory contents
- Navigate to "Directory Listing" demo
- Click "List Files"
- You'll see all files in the application directory:
```json
{
  "files": [
    "app.js",
    "package.json",
    "node_modules",
    ".env",
    "files",
    "public"
  ]
}
```

**Step 2**: Use this information
- Now you know the application structure
- You know config files exist (.env)
- You can target specific files with path traversal
- You know what directories to explore

#### Impact
- Information disclosure
- Reveals application structure
- Exposes sensitive files
- Aids in planning attacks

#### How to Fix
```javascript
// Simply don't implement this endpoint!

// If you need file serving, use proper static file serving with restrictions
app.use('/public', express.static('public', {
  dotfiles: 'deny', // Deny access to dotfiles
  index: false, // Don't serve directory indexes
  redirect: false
}));

// If you need a file browser for legitimate purposes:
app.get('/api/list-files', requireAdmin, (req, res) => {
  // Only allow admin access
  // Whitelist allowed directories
  const allowedDirs = ['uploads', 'public'];
  const { dir } = req.query;

  if (!allowedDirs.includes(dir)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const dirPath = path.join(__dirname, dir);

  fs.readdir(dirPath, (err, files) => {
    if (err) {
      return res.status(500).json({ error: 'Error reading directory' });
    }

    // Filter out sensitive files
    const safeFiles = files.filter(file =>
      !file.startsWith('.') &&
      !file.includes('config') &&
      !file.includes('secret')
    );

    res.json({ files: safeFiles });
  });
});
```

---

## A06: Vulnerable and Outdated Components

### What are Vulnerable and Outdated Components?

Using libraries, frameworks, or other software components that have known vulnerabilities or are no longer maintained. This includes using outdated versions even when patches are available.

#### Exploitation Steps

**Step 1**: Check component information
- Navigate to "A06: Vulnerable and Outdated Components"
- Click "Check Components"
- You'll see information about intentionally vulnerable components

**Step 2**: Run npm audit
Open your terminal in the project directory and run:
```bash
npm audit
```

You'll see output like:
```
found 15 vulnerabilities (3 low, 5 moderate, 7 high, 0 critical)

# npm audit report

jsonwebtoken  <9.0.0
Severity: moderate
JWT algorithm confusion - https://github.com/advisories/GHSA-xxxx
No fix available

xml2js  <0.5.0
Severity: high
XXE vulnerability - https://github.com/advisories/GHSA-yyyy
fix available via `npm audit fix`
```

**Step 3**: Check for specific vulnerabilities
```bash
npm audit --json
```

This gives you detailed JSON output with:
- CVE numbers
- Severity levels
- Affected versions
- Fixed versions
- Exploit availability

**Step 4**: Research exploits
- Go to https://nvd.nist.gov (National Vulnerability Database)
- Search for vulnerabilities in your dependencies
- Find public exploits on Exploit-DB or GitHub

#### Impact
- Known vulnerabilities can be easily exploited
- Publicly available exploit code
- Automated scanning tools detect these
- Supply chain attacks
- Remote code execution
- Data breaches

#### How to Fix

**1. Keep dependencies updated**
```bash
# Check for outdated packages
npm outdated

# Update to latest minor/patch versions
npm update

# Update to latest major versions (breaking changes)
npm install package@latest

# Or use package manager
npm-check-updates -u
npm install
```

**2. Use dependency scanning**
```json
// package.json - add scripts
{
  "scripts": {
    "audit": "npm audit",
    "audit:fix": "npm audit fix",
    "check-updates": "npm outdated"
  }
}
```

**3. Automate security checks**
```yaml
# .github/workflows/security.yml
name: Security Scan

on: [push, pull_request]

jobs:
  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Run npm audit
        run: npm audit --audit-level=high
      - name: Run Snyk test
        run: npx snyk test
```

**4. Use tools like:**
- **Snyk**: Continuous security scanning
- **Dependabot**: Automated PR for dependency updates
- **npm audit**: Built-in vulnerability scanning
- **OWASP Dependency-Check**: Comprehensive scanning
- **Socket.dev**: Supply chain security

**5. Pin dependencies and use lock files**
```json
{
  "dependencies": {
    "express": "4.18.2",  // Pin exact versions in production
    "jsonwebtoken": "9.0.2"
  }
}
```
Always commit `package-lock.json` to ensure consistent versions.

**6. Remove unused dependencies**
```bash
# Find unused dependencies
npx depcheck

# Remove them
npm uninstall unused-package
```

**7. Monitor security advisories**
- Subscribe to security advisories for your dependencies
- Set up GitHub security alerts
- Review security bulletins regularly

---

## A07: Identification and Authentication Failures

### What are Identification and Authentication Failures?

Failures related to confirming the user's identity, authentication, or session management. This includes weak passwords, credential stuffing, session fixation, and lack of multi-factor authentication.

### Vulnerability #1: Weak Password Policy

#### How It Works
The application doesn't enforce password complexity requirements, allowing users to set easily guessable passwords.

#### Vulnerable Code Location
File: `app.js:309-324`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Register with weak password
- Navigate to "A07: Identification and Authentication Failures"
- Enter:
  - Username: `testuser`
  - Password: `123` (only 3 characters!)
  - Email: `test@example.com`
- Click "Register"
- Success! No password requirements enforced

**Step 2**: Try common passwords
Register with these passwords (all should work):
- `password`
- `123456`
- `qwerty`
- `abc123`

**Step 3**: Understanding the risk
An attacker could:
1. Enumerate usernames
2. Try common passwords against all accounts
3. Use credential stuffing with breached password lists
4. Successfully compromise many accounts

#### Impact
- Easy account compromise
- Brute force attacks
- Credential stuffing
- Reduces security of all users

#### How to Fix
```javascript
const zxcvbn = require('zxcvbn'); // Password strength estimator

// Common passwords list (top 10000)
const commonPasswords = require('common-passwords');

app.post('/api/register', async (req, res) => {
  const { username, password, email } = req.body;

  // Validation
  if (!username || !password || !email) {
    return res.status(400).json({ error: 'All fields required' });
  }

  // Username validation
  if (username.length < 3 || username.length > 20) {
    return res.status(400).json({
      error: 'Username must be 3-20 characters'
    });
  }

  // Email validation
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email format' });
  }

  // Password complexity requirements
  if (password.length < 12) {
    return res.status(400).json({
      error: 'Password must be at least 12 characters'
    });
  }

  if (!/[A-Z]/.test(password)) {
    return res.status(400).json({
      error: 'Password must contain uppercase letter'
    });
  }

  if (!/[a-z]/.test(password)) {
    return res.status(400).json({
      error: 'Password must contain lowercase letter'
    });
  }

  if (!/[0-9]/.test(password)) {
    return res.status(400).json({
      error: 'Password must contain number'
    });
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    return res.status(400).json({
      error: 'Password must contain special character'
    });
  }

  // Check against common passwords
  if (commonPasswords.includes(password.toLowerCase())) {
    return res.status(400).json({
      error: 'Password is too common, please choose another'
    });
  }

  // Check password strength
  const strength = zxcvbn(password, [username, email]);
  if (strength.score < 3) { // 0-4 scale
    return res.status(400).json({
      error: 'Password is too weak',
      feedback: strength.feedback
    });
  }

  // Check if username or email exists
  db.get('SELECT * FROM users WHERE username = ? OR email = ?',
    [username, email], async (err, existingUser) => {
      if (existingUser) {
        return res.status(400).json({
          error: 'Username or email already exists'
        });
      }

      // Hash password with bcrypt
      const hashedPassword = await bcrypt.hash(password, 12);

      // Create user
      db.run('INSERT INTO users (username, password, email, role, created_at) VALUES (?, ?, ?, ?, ?)',
        [username, hashedPassword, email, 'user', Date.now()], function(err) {
          if (err) {
            return res.status(500).json({ error: 'Registration failed' });
          }

          // Log registration (for monitoring)
          log(`New user registered: ${username} from IP ${req.ip}`);

          res.json({
            success: true,
            userId: this.lastID,
            message: 'Registration successful'
          });
        });
    });
});
```

### Vulnerability #2: Session Fixation

#### How It Works
The application exposes session IDs or doesn't regenerate session IDs after login, allowing attackers to hijack sessions.

#### Vulnerable Code Location
File: `app.js:326-332`

```javascript
app.get('/api/get-session-id', (req, res) => {
  // VULNERABLE: Exposing session ID
  res.json({ sessionId: req.sessionID });
});
```

Also vulnerable session configuration at `app.js:18-28`:
```javascript
app.use(session({
  secret: 'weak-secret-123',
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: false,
    httpOnly: false, // VULNERABLE: JavaScript can access cookie
    maxAge: 24 * 60 * 60 * 1000
  }
}));
```

#### Exploitation Steps

**Step 1**: Get your session ID
- Navigate to "Session Fixation" demo
- Click "Get Session ID"
- You'll see something like: `{"sessionId":"xSk2mP9...7hJ4"}`

**Step 2**: Session hijacking via XSS
- Since `httpOnly: false`, JavaScript can access the cookie
- Open browser console (F12)
- Type: `document.cookie`
- You'll see your session cookie!

**Step 3**: Session fixation attack (concept)
An attacker could:
1. Get their own session ID
2. Trick victim into using that session ID (via URL or cookie injection)
3. Victim logs in using the attacker's session
4. Attacker now shares authenticated session with victim
5. Attacker has access to victim's account

**Attack Example**:
```html
<!-- Attacker sends this link to victim -->
<a href="http://vulnerable-site.com/?sessionid=ATTACKERS_SESSION_ID">
  Click here for free prize!
</a>
```

#### Impact
- Session hijacking
- Account takeover
- Identity theft
- Unauthorized actions

#### How to Fix
```javascript
// 1. Secure session configuration
app.use(session({
  secret: process.env.SESSION_SECRET, // Strong, random secret from env
  resave: false,
  saveUninitialized: false, // Don't create session until logged in
  name: 'sessionId', // Custom name (don't use default)
  cookie: {
    secure: true, // Only send over HTTPS
    httpOnly: true, // Prevent JavaScript access
    sameSite: 'strict', // CSRF protection
    maxAge: 3600000 // 1 hour
  },
  rolling: true // Reset expiry on each request
}));

// 2. Don't expose session IDs
// Remove the /api/get-session-id endpoint entirely!

// 3. Regenerate session ID after login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  // Authenticate user...
  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // IMPORTANT: Regenerate session ID after successful login
    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).json({ error: 'Login failed' });
      }

      // Set session data
      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.role = user.role;

      // Save session
      req.session.save((err) => {
        if (err) {
          return res.status(500).json({ error: 'Login failed' });
        }

        res.json({
          success: true,
          user: {
            username: user.username,
            role: user.role
          }
        });
      });
    });
  });
});

// 4. Regenerate on logout too
app.post('/api/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.clearCookie('sessionId');
    res.json({ success: true });
  });
});

// 5. Implement session timeout
function checkSessionTimeout(req, res, next) {
  if (req.session && req.session.lastActivity) {
    const now = Date.now();
    const timeout = 30 * 60 * 1000; // 30 minutes

    if (now - req.session.lastActivity > timeout) {
      req.session.destroy();
      return res.status(401).json({ error: 'Session expired' });
    }
  }

  if (req.session) {
    req.session.lastActivity = Date.now();
  }

  next();
}

app.use(checkSessionTimeout);
```

### Vulnerability #3: No Account Lockout

#### How It Works
The application doesn't limit login attempts, allowing unlimited brute force attacks against user accounts.

#### Vulnerable Code Location
File: `app.js:334-350`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Attempt multiple failed logins
- Navigate to "No Account Lockout" demo
- Enter:
  - Username: `admin`
  - Password: `wrong1`
- Click "Try Login"
- Note the error

**Step 2**: Keep trying
- Try password: `wrong2`, then `wrong3`, etc.
- Click "Try Login" 20+ times
- Notice:
  - No slowdown
  - No CAPTCHA
  - No temporary lockout
  - No warning

**Step 3**: Automated brute force (concept)
An attacker could script this:
```python
import requests

url = "http://localhost:3000/api/login-unsafe"
passwords = ["password123", "admin123", "letmein", "Password1", ...]

for password in passwords:
    response = requests.post(url, json={
        "username": "admin",
        "password": password
    })

    if response.status_code == 200:
        print(f"Found password: {password}")
        break
```

#### Impact
- Brute force attacks
- Password guessing
- Account compromise
- Credential stuffing

#### How to Fix
```javascript
const rateLimit = require('express-rate-limit');

// In-memory store for failed attempts (use Redis in production)
const failedLoginAttempts = new Map();
const lockedAccounts = new Map();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  message: 'Too many login attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

app.post('/api/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Credentials required' });
  }

  // Check if account is locked
  const lockInfo = lockedAccounts.get(username);
  if (lockInfo) {
    const now = Date.now();
    if (now < lockInfo.lockedUntil) {
      const remainingMinutes = Math.ceil((lockInfo.lockedUntil - now) / 60000);

      // Log suspicious activity
      log(`Attempted login to locked account: ${username} from IP ${req.ip}`);

      return res.status(423).json({
        error: `Account locked. Try again in ${remainingMinutes} minutes`,
        lockedUntil: lockInfo.lockedUntil
      });
    } else {
      // Lock expired, remove it
      lockedAccounts.delete(username);
      failedLoginAttempts.delete(username);
    }
  }

  // Look up user
  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Login failed' });
    }

    // Timing-safe comparison
    if (!user) {
      await bcrypt.compare(password, '$2b$10$randomhashtopreventtimingattack');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      // Track failed attempt
      const attempts = failedLoginAttempts.get(username) || { count: 0, firstAttempt: Date.now() };
      attempts.count++;
      attempts.lastAttempt = Date.now();
      failedLoginAttempts.set(username, attempts);

      // Log failed attempt
      log(`Failed login for ${username} from IP ${req.ip} (attempt ${attempts.count})`);

      // Lock account after 5 failed attempts
      if (attempts.count >= 5) {
        const lockDuration = 30 * 60 * 1000; // 30 minutes
        const lockedUntil = Date.now() + lockDuration;

        lockedAccounts.set(username, { lockedUntil });

        // Alert security team
        log(`SECURITY ALERT: Account ${username} locked due to multiple failed login attempts from IP ${req.ip}`);

        // Send email to user (in production)
        // await sendSecurityAlert(user.email, req.ip);

        return res.status(423).json({
          error: 'Account locked due to multiple failed attempts. Try again in 30 minutes.'
        });
      }

      // Show remaining attempts
      const remaining = 5 - attempts.count;
      return res.status(401).json({
        error: 'Invalid credentials',
        attemptsRemaining: remaining
      });
    }

    // Successful login - clear failed attempts
    failedLoginAttempts.delete(username);

    // Regenerate session
    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).json({ error: 'Login failed' });
      }

      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.role = user.role;
      req.session.lastActivity = Date.now();

      // Log successful login
      log(`Successful login: ${username} from IP ${req.ip}`);

      res.json({
        success: true,
        user: {
          username: user.username,
          role: user.role
        }
      });
    });
  });
});

// Cleanup old entries periodically
setInterval(() => {
  const now = Date.now();
  const maxAge = 60 * 60 * 1000; // 1 hour

  for (const [username, attempts] of failedLoginAttempts.entries()) {
    if (now - attempts.lastAttempt > maxAge) {
      failedLoginAttempts.delete(username);
    }
  }
}, 10 * 60 * 1000); // Run every 10 minutes
```

---

## A08: Software and Data Integrity Failures

### What are Software and Data Integrity Failures?

Failures related to code and infrastructure that doesn't protect against integrity violations. This includes insecure deserialization, unsigned updates, and allowing users to modify data they shouldn't.

### Vulnerability #1: Insecure Deserialization

#### How It Works
The application deserializes untrusted data without proper validation, allowing attackers to inject malicious objects or modify application logic.

#### Vulnerable Code Location
File: `app.js:367-382`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Test normal deserialization
- Navigate to "A08: Software and Data Integrity Failures"
- In the "Insecure Deserialization" demo, you'll see:
```json
{"admin":true,"username":"hacker"}
```
- Click "Deserialize"
- Result: "Admin access granted"
- You just gave yourself admin privileges!

**Step 2**: Modify the data
Try different payloads:
```json
{"admin":true,"role":"superadmin","permissions":["all"]}
```

**Step 3**: Understanding the attack
The application trusts whatever data you send. An attacker can:
- Elevate privileges
- Bypass authentication
- Inject malicious data
- Modify application state

**Step 4**: More advanced scenarios
In languages like Python, Java, or PHP, insecure deserialization can lead to:
- Remote code execution
- Server compromise
- Complete system takeover

Example in Python (don't try this!):
```python
import pickle
import os

class Evil:
    def __reduce__(self):
        return (os.system, ('rm -rf /',))

pickled = pickle.dumps(Evil())
# If server deserializes this, it executes the command!
```

#### Impact
- Privilege escalation
- Authentication bypass
- Remote code execution (in some languages)
- Data manipulation
- Complete application compromise

#### How to Fix
```javascript
// 1. Don't deserialize untrusted data!

// 2. If you must, validate thoroughly
app.post('/api/deserialize', (req, res) => {
  const { data } = req.body;

  // Check if user is authenticated
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  let obj;
  try {
    obj = JSON.parse(data);
  } catch (error) {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  // Validate the structure
  const allowedFields = ['username', 'email', 'preferences'];
  const receivedFields = Object.keys(obj);

  for (const field of receivedFields) {
    if (!allowedFields.includes(field)) {
      return res.status(400).json({
        error: `Field '${field}' not allowed`
      });
    }
  }

  // Never trust deserialized data for security decisions!
  if (obj.admin || obj.role || obj.permissions) {
    log(`SECURITY ALERT: Attempted privilege escalation from user ${req.session.userId} at IP ${req.ip}`);
    return res.status(403).json({ error: 'Invalid data' });
  }

  // Only allow updating safe fields
  const safeData = {
    username: obj.username,
    email: obj.email,
    preferences: obj.preferences
  };

  // Validate each field
  if (safeData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeData.email)) {
    return res.status(400).json({ error: 'Invalid email' });
  }

  // Update user data
  db.run('UPDATE users SET email = ?, preferences = ? WHERE id = ?',
    [safeData.email, JSON.stringify(safeData.preferences), req.session.userId],
    (err) => {
      if (err) {
        return res.status(500).json({ error: 'Update failed' });
      }
      res.json({ success: true });
    });
});

// 3. Use schema validation
const Joi = require('joi');

const userUpdateSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(20),
  email: Joi.string().email(),
  preferences: Joi.object({
    theme: Joi.string().valid('light', 'dark'),
    language: Joi.string().valid('en', 'es', 'fr')
  })
}).options({ stripUnknown: true }); // Remove unknown fields

app.post('/api/update-user', (req, res) => {
  const { error, value } = userUpdateSchema.validate(req.body);

  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  // Now 'value' is safe to use
  // Update database...
});
```

### Vulnerability #2: Mass Assignment

#### How It Works
The application allows users to modify any field they submit, including sensitive fields like roles or permissions that should be restricted.

#### Vulnerable Code Location
File: `app.js:384-396`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Test profile update
- Navigate to "Mass Assignment" demo
- Current values are set:
  - User ID: `2`
  - Role: `admin`
  - Email: `hacker@example.com`
- Click "Update Profile"
- Success! You just made user 2 an admin!

**Step 2**: Verify the change
- Go to "A01: Broken Access Control"
- In the IDOR demo, enter User ID: `2`
- Click "Get User Data"
- You'll see the user now has role: "admin"

**Step 3**: Understanding the vulnerability
The application allows you to modify:
- Your own user ID (impersonate others)
- Your role (privilege escalation)
- Any other user's data

An attacker could:
```javascript
fetch('/api/update-profile', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userId: 1, // Admin's ID
    role: 'user', // Demote admin
    email: 'attacker@evil.com' // Takeover email
  })
});
```

#### Impact
- Privilege escalation
- Account takeover
- Data manipulation
- Unauthorized access
- Business logic bypass

#### How to Fix
```javascript
// 1. Only update allowed fields
// 2. Verify user owns the resource
// 3. Separate admin operations

app.post('/api/update-profile', (req, res) => {
  const { email, displayName, bio } = req.body;

  // Check authentication
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  // IMPORTANT: Use authenticated user ID from session, not from request!
  const userId = req.session.userId;

  // Whitelist allowed fields (NO role, NO other sensitive fields)
  const allowedUpdates = {};

  if (email) {
    // Validate email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Invalid email' });
    }

    // Check if email already used
    db.get('SELECT * FROM users WHERE email = ? AND id != ?',
      [email, userId], (err, existing) => {
        if (existing) {
          return res.status(400).json({ error: 'Email already in use' });
        }

        allowedUpdates.email = email;
      });
  }

  if (displayName) {
    if (displayName.length < 1 || displayName.length > 50) {
      return res.status(400).json({ error: 'Invalid display name' });
    }
    allowedUpdates.displayName = displayName;
  }

  if (bio) {
    if (bio.length > 500) {
      return res.status(400).json({ error: 'Bio too long' });
    }
    allowedUpdates.bio = bio;
  }

  // Build update query dynamically with only allowed fields
  const fields = Object.keys(allowedUpdates);
  if (fields.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  const setClause = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => allowedUpdates[f]);
  values.push(userId); // Add userId for WHERE clause

  db.run(`UPDATE users SET ${setClause} WHERE id = ?`, values, (err) => {
    if (err) {
      return res.status(500).json({ error: 'Update failed' });
    }

    // Log the update
    log(`User ${userId} updated profile fields: ${fields.join(', ')}`);

    res.json({ success: true, updated: fields });
  });
});

// Separate endpoint for admin role changes
app.post('/api/admin/update-user-role', requireAdmin, (req, res) => {
  const { userId, newRole } = req.body;

  // Validate role
  const validRoles = ['user', 'moderator', 'admin'];
  if (!validRoles.includes(newRole)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  // Prevent admins from demoting themselves
  if (userId === req.session.userId && newRole !== 'admin') {
    return res.status(403).json({
      error: 'Cannot change your own admin role'
    });
  }

  db.run('UPDATE users SET role = ? WHERE id = ?', [newRole, userId], (err) => {
    if (err) {
      return res.status(500).json({ error: 'Update failed' });
    }

    // Log this sensitive operation
    log(`ADMIN ACTION: ${req.session.username} changed user ${userId} role to ${newRole}`);

    res.json({ success: true });
  });
});
```

### Vulnerability #3: Unsigned Updates

#### How It Works
The application accepts software updates or downloads without verifying cryptographic signatures, allowing malicious code injection.

#### Vulnerable Code Location
File: `app.js:398-406`

```javascript
app.get('/api/update-check', (req, res) => {
  // VULNERABLE: No signature verification of updates
  res.json({
    updateAvailable: true,
    downloadUrl: 'http://malicious-site.com/update.exe',
    version: '2.0.0'
  });
});
```

#### Exploitation Steps

**Step 1**: Check for updates
- Navigate to "Unsigned Updates" demo
- Click "Check for Updates"
- You'll see:
```json
{
  "updateAvailable": true,
  "downloadUrl": "http://malicious-site.com/update.exe",
  "version": "2.0.0"
}
```

**Step 2**: Understanding the risk
If the application automatically downloaded and ran this:
- No verification of the source
- Could be modified in transit (MITM)
- Could be from a compromised server
- Could contain malware

**Step 3**: Real-world impact
This has caused major incidents:
- CCleaner supply chain attack (2017)
- SolarWinds supply chain attack (2020)
- Kaseya ransomware attack (2021)

#### Impact
- Malware distribution
- Supply chain attacks
- Backdoor installation
- Complete system compromise
- Affects all users simultaneously

#### How to Fix
```javascript
const crypto = require('crypto');
const fs = require('fs');
const https = require('https');

// Store public key for signature verification (generated offline)
const UPDATE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA...
-----END PUBLIC KEY-----`;

app.get('/api/update-check', (req, res) => {
  // In production, this would check a secure server
  const updateInfo = {
    updateAvailable: true,
    version: '2.0.0',
    downloadUrl: 'https://secure-updates.yourcompany.com/app-v2.0.0.zip',

    // Cryptographic signature of the update file
    signature: 'abcd1234...', // Signed with private key

    // SHA-256 hash of the file
    checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',

    // Size in bytes
    size: 5242880,

    // Release notes
    releaseNotes: 'https://yourcompany.com/release-notes/v2.0.0',

    // Minimum required version
    minimumVersion: '1.5.0',

    // Critical update flag
    critical: false
  };

  res.json(updateInfo);
});

// Download and verify update
app.post('/api/download-update', async (req, res) => {
  const { version } = req.body;

  try {
    // 1. Get update information
    const updateInfo = await getUpdateInfo(version);

    // 2. Download file over HTTPS only
    if (!updateInfo.downloadUrl.startsWith('https://')) {
      return res.status(400).json({ error: 'Insecure download URL' });
    }

    const tempFile = `/tmp/update-${version}.zip`;
    await downloadFile(updateInfo.downloadUrl, tempFile);

    // 3. Verify checksum
    const fileHash = await calculateFileHash(tempFile);
    if (fileHash !== updateInfo.checksum) {
      fs.unlinkSync(tempFile); // Delete corrupted file
      log(`SECURITY ALERT: Update checksum mismatch! Expected: ${updateInfo.checksum}, Got: ${fileHash}`);
      return res.status(400).json({ error: 'Update verification failed: checksum mismatch' });
    }

    // 4. Verify signature
    const signatureValid = await verifySignature(
      tempFile,
      updateInfo.signature,
      UPDATE_PUBLIC_KEY
    );

    if (!signatureValid) {
      fs.unlinkSync(tempFile);
      log('SECURITY ALERT: Update signature verification failed!');
      return res.status(400).json({ error: 'Update verification failed: invalid signature' });
    }

    // 5. Verify file size
    const stats = fs.statSync(tempFile);
    if (stats.size !== updateInfo.size) {
      fs.unlinkSync(tempFile);
      return res.status(400).json({ error: 'Update verification failed: size mismatch' });
    }

    log(`Update ${version} verified successfully`);

    // 6. Now it's safe to install
    res.json({
      success: true,
      message: 'Update verified and ready to install',
      file: tempFile
    });

  } catch (error) {
    log(`Update download failed: ${error.message}`);
    res.status(500).json({ error: 'Update download failed' });
  }
});

// Helper functions
async function calculateFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function verifySignature(filePath, signature, publicKey) {
  return new Promise((resolve, reject) => {
    const verify = crypto.createVerify('RSA-SHA256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (data) => verify.update(data));
    stream.on('end', () => {
      const isValid = verify.verify(publicKey, signature, 'hex');
      resolve(isValid);
    });
    stream.on('error', reject);
  });
}

async function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);

    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        return reject(new Error(`HTTP ${response.statusCode}`));
      }

      response.pipe(file);

      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlinkSync(dest);
      reject(err);
    });
  });
}

// For generating signatures (do this offline on secure machine):
function generateSignature(filePath, privateKeyPath) {
  const privateKey = fs.readFileSync(privateKeyPath, 'utf8');
  const sign = crypto.createSign('RSA-SHA256');
  const fileData = fs.readFileSync(filePath);

  sign.update(fileData);
  const signature = sign.sign(privateKey, 'hex');

  return signature;
}
```

---

## A09: Security Logging and Monitoring Failures

### What are Security Logging and Monitoring Failures?

Without proper logging and monitoring, breaches cannot be detected, and attackers can maintain persistence and move to more systems.

### Vulnerability #1: No Audit Logging

#### How It Works
Critical security events and sensitive operations are not logged, making it impossible to detect breaches or investigate incidents.

#### Vulnerable Code Location
File: `app.js:421-432`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Delete a user
- Navigate to "A09: Security Logging and Monitoring Failures"
- In "No Audit Logging" demo
- Enter User ID: `3`
- Click "Delete User"
- Confirm the deletion
- Success! User deleted.

**Step 2**: Check the server logs
- Look at your terminal where the server is running
- Notice: There's minimal to no logging of this critical action
- No record of:
  - Who deleted the user
  - When it was deleted
  - From which IP address
  - What data was lost

**Step 3**: Understanding the impact
Without proper logging:
- Can't detect malicious activity
- Can't investigate incidents
- Can't meet compliance requirements
- Can't perform forensics after a breach

#### Impact
- Undetected breaches
- Prolonged attacker access
- Unable to investigate incidents
- Compliance violations (GDPR, HIPAA, PCI-DSS)
- No accountability
- Cannot perform forensics

#### How to Fix
```javascript
const winston = require('winston');

// Configure proper logging
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    // Write all logs to console
    new winston.transports.Console({
      format: winston.format.simple()
    }),

    // Write logs to files
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error'
    }),
    new winston.transports.File({
      filename: 'logs/security.log',
      level: 'warn'
    }),
    new winston.transports.File({
      filename: 'logs/combined.log'
    })
  ]
});

// Security event logger
function logSecurityEvent(event, details) {
  logger.warn({
    type: 'security_event',
    event: event,
    timestamp: new Date().toISOString(),
    ...details
  });
}

// Middleware to log all requests
app.use((req, res, next) => {
  logger.info({
    type: 'request',
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    userId: req.session?.userId,
    timestamp: new Date().toISOString()
  });
  next();
});

app.post('/api/delete-user', requireAdmin, (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'User ID required' });
  }

  // Get user information before deleting (for audit trail)
  db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
    if (err || !user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent self-deletion
    if (userId === req.session.userId) {
      logSecurityEvent('attempted_self_deletion', {
        adminId: req.session.userId,
        adminUsername: req.session.username,
        targetUserId: userId,
        ip: req.ip
      });
      return res.status(403).json({ error: 'Cannot delete your own account' });
    }

    // Perform deletion
    db.run('DELETE FROM users WHERE id = ?', [userId], (err) => {
      if (err) {
        logger.error({
          type: 'database_error',
          operation: 'delete_user',
          error: err.message,
          userId: userId,
          adminId: req.session.userId
        });
        return res.status(500).json({ error: 'Deletion failed' });
      }

      // CRITICAL: Log this security-sensitive operation
      logSecurityEvent('user_deleted', {
        deletedUserId: userId,
        deletedUsername: user.username,
        deletedUserEmail: user.email,
        deletedUserRole: user.role,
        performedBy: req.session.userId,
        performedByUsername: req.session.username,
        performedByRole: req.session.role,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        timestamp: new Date().toISOString()
      });

      // Also store in audit log table
      db.run(`INSERT INTO audit_log
        (event_type, performed_by, target_user, details, ip_address, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [
          'user_deleted',
          req.session.userId,
          userId,
          JSON.stringify({
            username: user.username,
            email: user.email,
            role: user.role
          }),
          req.ip,
          Date.now()
        ]
      );

      // Alert security team for admin deletions
      if (user.role === 'admin') {
        logSecurityEvent('admin_account_deleted', {
          deletedAdminId: userId,
          deletedAdminUsername: user.username,
          performedBy: req.session.username,
          ip: req.ip
        });

        // Send alert (in production)
        // await sendSecurityAlert('admin_deleted', details);
      }

      res.json({
        success: true,
        message: 'User deleted successfully'
      });
    });
  });
});

// Events that should always be logged:
const SECURITY_EVENTS = {
  login_success: (user, ip) => logSecurityEvent('login_success', { userId: user.id, username: user.username, ip }),
  login_failure: (username, ip) => logSecurityEvent('login_failure', { username, ip }),
  password_change: (userId, ip) => logSecurityEvent('password_change', { userId, ip }),
  password_reset_request: (email, ip) => logSecurityEvent('password_reset_request', { email, ip }),
  account_locked: (username, ip) => logSecurityEvent('account_locked', { username, ip }),
  privilege_escalation: (userId, oldRole, newRole, performedBy) =>
    logSecurityEvent('privilege_escalation', { userId, oldRole, newRole, performedBy }),
  unauthorized_access_attempt: (userId, resource, ip) =>
    logSecurityEvent('unauthorized_access_attempt', { userId, resource, ip }),
  data_export: (userId, dataType, recordCount, ip) =>
    logSecurityEvent('data_export', { userId, dataType, recordCount, ip }),
  config_change: (setting, oldValue, newValue, performedBy) =>
    logSecurityEvent('config_change', { setting, oldValue, newValue, performedBy })
};
```

### Vulnerability #2: No Alerting on Suspicious Activity

#### How It Works
Even when events are logged, there's no real-time monitoring or alerting to detect and respond to attacks in progress.

#### Vulnerable Code Location
File: `app.js:434-444`

```javascript
app.post('/api/admin-action', (req, res) => {
  const { action, target } = req.body;

  // VULNERABLE: No monitoring or alerting on admin actions
  log(`Admin action: ${action} on ${target}`);

  res.json({ success: true });
});
```

#### Exploitation Steps

**Step 1**: Perform admin actions
- Navigate to "No Alerting" demo
- Enter:
  - Action: `delete_all`
  - Target: `users`
- Click "Perform Action"
- Success! No alerts, no questions asked.

**Step 2**: Try more suspicious actions
- Action: `export_database`
- Action: `disable_security`
- Action: `create_backdoor`
- All succeed without any alerts!

**Step 3**: Understanding the problem
In a real attack:
1. Attacker compromises an admin account
2. Performs malicious actions
3. Exfiltrates data
4. No one notices for days, weeks, or months
5. Massive data breach before detection

#### Impact
- Delayed breach detection
- Extended attacker access
- Greater damage
- Compliance violations
- Inability to respond to attacks in real-time

#### How to Fix
```javascript
const nodemailer = require('nodemailer');

// Alert configuration
const SECURITY_TEAM_EMAIL = 'security@yourcompany.com';
const ALERT_THRESHOLD = {
  failed_logins: 5,
  admin_actions_per_minute: 10,
  data_export_size_mb: 100
};

// Real-time monitoring
const activityMonitor = {
  adminActions: new Map(), // Track admin actions per minute
  failedLogins: new Map(), // Track failed logins per IP
  dataExports: new Map() // Track data exports
};

// Email alerting
const emailTransporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

async function sendSecurityAlert(alertType, details) {
  const emailBody = `
SECURITY ALERT: ${alertType}

Time: ${new Date().toISOString()}
Severity: HIGH

Details:
${JSON.stringify(details, null, 2)}

This requires immediate investigation.

--
Automated Security Alert System
  `;

  // Send email
  await emailTransporter.sendMail({
    from: 'security-alerts@yourcompany.com',
    to: SECURITY_TEAM_EMAIL,
    subject: `[SECURITY ALERT] ${alertType}`,
    text: emailBody
  });

  // Log the alert
  logSecurityEvent('alert_sent', {
    alertType,
    details
  });

  // In production, also:
  // - Send to SIEM (Security Information and Event Management)
  // - Send to Slack/Teams channel
  // - Create ticket in incident management system
  // - Trigger automated response (e.g., temporarily lock account)
}

// Middleware to detect suspicious patterns
async function detectSuspiciousActivity(req, res, next) {
  const userId = req.session?.userId;
  const ip = req.ip;

  // 1. Detect rapid failed login attempts
  if (req.path === '/api/login' && req.method === 'POST') {
    const key = `login_${ip}`;
    const attempts = activityMonitor.failedLogins.get(key) || [];

    // Keep only attempts from last 5 minutes
    const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
    const recentAttempts = attempts.filter(t => t > fiveMinutesAgo);

    if (recentAttempts.length >= ALERT_THRESHOLD.failed_logins) {
      await sendSecurityAlert('brute_force_attempt', {
        ip,
        attempts: recentAttempts.length,
        timeWindow: '5 minutes',
        username: req.body.username
      });
    }
  }

  // 2. Detect unusual admin activity
  if (userId && req.session.role === 'admin' && req.method === 'POST') {
    const key = `admin_${userId}`;
    const actions = activityMonitor.adminActions.get(key) || [];

    // Keep only actions from last minute
    const oneMinuteAgo = Date.now() - (60 * 1000);
    const recentActions = actions.filter(t => t > oneMinuteAgo);

    if (recentActions.length >= ALERT_THRESHOLD.admin_actions_per_minute) {
      await sendSecurityAlert('suspicious_admin_activity', {
        adminId: userId,
        adminUsername: req.session.username,
        ip,
        actionsPerMinute: recentActions.length,
        path: req.path
      });
    }

    actions.push(Date.now());
    activityMonitor.adminActions.set(key, actions);
  }

  // 3. Detect access from new location/device
  // (In production, track user's normal IP ranges and devices)

  // 4. Detect privilege escalation attempts
  if (req.body.role || req.body.admin || req.body.permissions) {
    if (req.session.role !== 'admin') {
      await sendSecurityAlert('privilege_escalation_attempt', {
        userId,
        username: req.session?.username,
        ip,
        requestedRole: req.body.role,
        path: req.path,
        payload: req.body
      });
    }
  }

  next();
}

app.use(detectSuspiciousActivity);

app.post('/api/admin-action', requireAdmin, async (req, res) => {
  const { action, target } = req.body;

  // Validate action
  const allowedActions = [
    'view_logs',
    'export_users',
    'update_settings'
  ];

  if (!allowedActions.includes(action)) {
    logSecurityEvent('invalid_admin_action', {
      action,
      target,
      adminId: req.session.userId,
      adminUsername: req.session.username,
      ip: req.ip
    });
    return res.status(400).json({ error: 'Invalid action' });
  }

  // Log the action
  logSecurityEvent('admin_action', {
    action,
    target,
    performedBy: req.session.userId,
    performedByUsername: req.session.username,
    ip: req.ip,
    timestamp: new Date().toISOString()
  });

  // Alert on high-risk actions
  const highRiskActions = ['export_users', 'delete_data', 'change_permissions'];
  if (highRiskActions.includes(action)) {
    await sendSecurityAlert('high_risk_admin_action', {
      action,
      target,
      adminUsername: req.session.username,
      adminId: req.session.userId,
      ip: req.ip
    });
  }

  // Perform the action...

  res.json({
    success: true,
    message: 'Action performed and logged'
  });
});

// Create security dashboard endpoint
app.get('/api/admin/security-dashboard', requireAdmin, (req, res) => {
  // Get recent security events
  db.all(`
    SELECT * FROM audit_log
    WHERE event_type IN ('login_failure', 'unauthorized_access_attempt', 'admin_action')
    ORDER BY timestamp DESC
    LIMIT 100
  `, [], (err, events) => {
    if (err) {
      return res.status(500).json({ error: 'Query failed' });
    }

    // Calculate metrics
    const last24Hours = Date.now() - (24 * 60 * 60 * 1000);
    const recentEvents = events.filter(e => e.timestamp > last24Hours);

    const metrics = {
      totalEvents: events.length,
      last24Hours: recentEvents.length,
      failedLogins: recentEvents.filter(e => e.event_type === 'login_failure').length,
      unauthorizedAttempts: recentEvents.filter(e => e.event_type === 'unauthorized_access_attempt').length,
      adminActions: recentEvents.filter(e => e.event_type === 'admin_action').length,
      uniqueIPs: new Set(events.map(e => e.ip_address)).size,
      events: events
    };

    res.json(metrics);
  });
});

// Automated response to threats
async function automatedThreatResponse(threatType, details) {
  switch(threatType) {
    case 'brute_force':
      // Temporarily block IP
      // await blockIP(details.ip, 3600); // 1 hour
      break;

    case 'account_compromise':
      // Force password reset
      // Lock account
      // Invalidate all sessions
      break;

    case 'data_exfiltration':
      // Block user
      // Alert security team
      // Preserve evidence
      break;
  }

  logSecurityEvent('automated_response', {
    threatType,
    action: 'taken',
    details
  });
}
```

---

## A10: Server-Side Request Forgery (SSRF)

### What is SSRF?

SSRF flaws occur whenever a web application fetches a remote resource without validating the user-supplied URL. Attackers can force the application to send requests to internal systems, cloud metadata services, or arbitrary external URLs.

### Vulnerability #1: Fetch Arbitrary URL

#### How It Works
The application accepts a URL from the user and fetches it server-side without validation, allowing access to internal resources.

#### Vulnerable Code Location
File: `app.js:459-472`

```javascript
app.post('/api/fetch-url', (req, res) => {
  const { url } = req.body;

  // VULNERABLE: No validation of URL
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
```

#### Exploitation Steps

**Step 1**: Fetch external URL
- Navigate to "A10: Server-Side Request Forgery (SSRF)"
- In the "Fetch Arbitrary URL" demo
- Enter URL: `http://example.com`
- Click "Fetch URL"
- You'll see the HTML content of example.com

**Step 2**: Access internal endpoints
- Now enter: `http://localhost:3000/api/admin/users`
- Click "Fetch URL"
- You bypass authentication and access admin data!
- The server makes the request from "inside", bypassing access controls

**Step 3**: Scan internal network
Try these URLs:
- `http://localhost:3000/api/user/1`
- `http://127.0.0.1:3000/api/component-info`
- `http://192.168.1.1` (router admin panel)
- `http://10.0.0.1:8080` (internal services)

**Step 4**: Cloud metadata attack
If running on AWS, try:
```
http://169.254.169.254/latest/meta-data/
http://169.254.169.254/latest/meta-data/iam/security-credentials/
```

This would expose:
- AWS credentials
- Instance metadata
- Security tokens
- IAM roles

**Step 5**: File protocol (if supported)
- `file:///etc/passwd`
- `file:///app/config/database.yml`

#### Impact
- Access to internal systems
- Cloud metadata exposure (AWS, Azure, GCP credentials)
- Port scanning internal network
- Bypassing firewall/authentication
- Potential RCE (via services like Redis, Memcached)
- Data exfiltration

#### How to Fix
```javascript
const url = require('url');

// Whitelist of allowed domains
const ALLOWED_DOMAINS = [
  'api.example.com',
  'cdn.example.com',
  'trusted-partner.com'
];

// Blocklist of dangerous hosts/IPs
const BLOCKED_HOSTS = [
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  'metadata.google.internal', // GCP
  '169.254.169.254', // AWS/Azure metadata
  '100.64.0.0/10', // AWS metadata CIDR
];

// Blocklist of private IP ranges (RFC 1918)
const PRIVATE_IP_RANGES = [
  /^10\./,
  /^172\.(1[6-9]|2[0-9]|3[01])\./,
  /^192\.168\./,
  /^127\./,
  /^169\.254\./, // Link-local
  /^fc00:/, // IPv6 private
  /^fe80:/ // IPv6 link-local
];

function isPrivateIP(hostname) {
  return PRIVATE_IP_RANGES.some(range => range.test(hostname));
}

function validateURL(urlString) {
  let parsed;

  try {
    parsed = new URL(urlString);
  } catch (error) {
    return { valid: false, error: 'Invalid URL format' };
  }

  // Only allow HTTP/HTTPS protocols
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return {
      valid: false,
      error: 'Only HTTP and HTTPS protocols allowed'
    };
  }

  // Check if host is blocked
  const hostname = parsed.hostname.toLowerCase();

  if (BLOCKED_HOSTS.includes(hostname)) {
    return {
      valid: false,
      error: 'Access to this host is not allowed'
    };
  }

  // Check for private IPs
  if (isPrivateIP(hostname)) {
    return {
      valid: false,
      error: 'Access to private IP addresses is not allowed'
    };
  }

  // Whitelist approach: only allow specific domains
  const allowed = ALLOWED_DOMAINS.some(domain => {
    return hostname === domain || hostname.endsWith(`.${domain}`);
  });

  if (!allowed) {
    return {
      valid: false,
      error: 'Domain not in whitelist'
    };
  }

  return { valid: true, parsed };
}

app.post('/api/fetch-url', async (req, res) => {
  const { url } = req.body;

  if (!url) {
    return res.status(400).json({ error: 'URL required' });
  }

  // Validate URL
  const validation = validateURL(url);
  if (!validation.valid) {
    logSecurityEvent('ssrf_attempt_blocked', {
      url,
      reason: validation.error,
      userId: req.session?.userId,
      ip: req.ip
    });
    return res.status(400).json({ error: validation.error });
  }

  const parsed = validation.parsed;

  try {
    // Make request with additional safeguards
    const response = await axios.get(parsed.href, {
      timeout: 5000, // 5 second timeout
      maxRedirects: 0, // Prevent redirect-based bypasses
      headers: {
        'User-Agent': 'MyApp/1.0' // Identify your app
      },
      // Prevent DNS rebinding
      validateStatus: (status) => status < 400
    });

    // Validate response before returning
    const contentType = response.headers['content-type'] || '';

    // Only allow specific content types
    if (!contentType.includes('application/json') &&
        !contentType.includes('text/plain')) {
      return res.status(400).json({
        error: 'Unsupported content type'
      });
    }

    // Limit response size
    const maxSize = 1024 * 1024; // 1MB
    if (response.data.length > maxSize) {
      return res.status(400).json({
        error: 'Response too large'
      });
    }

    // Log successful fetch (for monitoring)
    logSecurityEvent('external_url_fetched', {
      url: parsed.href,
      userId: req.session?.userId,
      ip: req.ip
    });

    res.json({
      success: true,
      data: response.data
      // Don't return headers (they might contain sensitive info)
    });

  } catch (error) {
    logger.error({
      type: 'url_fetch_error',
      url: parsed.href,
      error: error.message
    });

    res.status(500).json({
      error: 'Failed to fetch URL'
      // Don't expose detailed error messages
    });
  }
});

// Better alternative: Use a proxy service
// Instead of fetching directly, use services like:
// - AWS VPC endpoints with strict security groups
// - Dedicated proxy servers in DMZ
// - API Gateway with request validation
```

### Vulnerability #2: Open Proxy

#### How It Works
The application acts as an open proxy, forwarding any request to any destination.

#### Vulnerable Code Location
File: `app.js:474-485`

```javascript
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
```

#### Exploitation Steps

**Step 1**: Use as proxy
- In the "Open Proxy" demo
- Enter: `http://localhost:3000/api/component-info`
- Click "Proxy Request"
- The server proxies your request

**Step 2**: Attack internal services
Try these:
- `http://localhost:6379/INFO` (Redis - if running)
- `http://localhost:11211/stats` (Memcached)
- `http://localhost:9200/_cluster/health` (Elasticsearch)
- `http://localhost:8080/manager/html` (Tomcat)

**Step 3**: Port scanning
```javascript
// Scan ports 1-1000
for (let port = 1; port <= 1000; port++) {
  fetch(`/api/proxy?target=http://localhost:${port}`)
    .then(r => console.log(`Port ${port}: OPEN`))
    .catch(e => console.log(`Port ${port}: closed`));
}
```

**Step 4**: Exploit vulnerable services
If Redis is found on localhost:6379:
```
http://localhost:6379/CONFIG%20GET%20*
```

Or execute commands:
```
http://localhost:6379/SET%20foo%20bar
```

#### Impact
- Full network scanning
- Attack on internal services
- Data exfiltration
- Potential RCE
- Abuse of trust relationships

#### How to Fix
```javascript
// DON'T implement an open proxy!
// If you need a proxy, use the same validation as above

// Remove this endpoint entirely, or:

app.get('/api/proxy', requireAdmin, async (req, res) => {
  const { target } = req.query;

  // Same validation as fetch-url
  const validation = validateURL(target);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  // Add additional restrictions for proxy
  // - Require authentication
  // - Log all proxy requests
  // - Rate limit
  // - Only allow specific paths

  // ...rest of implementation with safeguards
});
```

### Vulnerability #3: Malicious Webhook

#### How It Works
The application accepts webhook callback URLs from users and makes requests to them without validation.

#### Vulnerable Code Location
File: `app.js:487-499`

```javascript
app.post('/api/webhook', (req, res) => {
  const { callbackUrl, data } = req.body;

  // VULNERABLE: Calling arbitrary URLs
  axios.post(callbackUrl, data)
    .then(response => {
      res.json({ success: true, response: response.data });
    })
    .catch(error => {
      res.status(500).json({ error: error.message });
    });
});
```

#### Exploitation Steps

**Step 1**: Test webhook
- In the "Malicious Webhook" demo
- Callback URL: `http://localhost:3000/api/admin/users`
- Data: `{"event":"test"}`
- Click "Trigger Webhook"
- The application POSTs to the URL you specified

**Step 2**: Exploit internal APIs
- Callback URL: `http://localhost:3000/api/delete-user`
- Data: `{"userId": 3}`
- This could trigger user deletion!

**Step 3**: Attack internal services
- Callback URL: `http://localhost:6379/` (Redis)
- Data: Craft malicious Redis commands

#### Impact
Same as SSRF:
- Internal system access
- Data manipulation
- Service attacks
- Port scanning

#### How to Fix
```javascript
// Use the same URL validation as above
app.post('/api/webhook', requireAuth, async (req, res) => {
  const { callbackUrl, data } = req.body;

  // Validate URL
  const validation = validateURL(callbackUrl);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  // Additional webhook-specific validation
  // 1. User must register webhooks in advance
  db.get(
    'SELECT * FROM registered_webhooks WHERE url = ? AND user_id = ?',
    [callbackUrl, req.session.userId],
    async (err, webhook) => {
      if (!webhook) {
        return res.status(403).json({
          error: 'Webhook URL not registered'
        });
      }

      // 2. Verify webhook ownership (HMAC signature)
      const signature = crypto
        .createHmac('sha256', webhook.secret)
        .update(JSON.stringify(data))
        .digest('hex');

      try {
        // 3. Make request with signature
        const response = await axios.post(callbackUrl, data, {
          headers: {
            'X-Webhook-Signature': signature,
            'User-Agent': 'MyApp-Webhooks/1.0'
          },
          timeout: 5000,
          maxRedirects: 0
        });

        // 4. Log webhook delivery
        db.run(
          'INSERT INTO webhook_deliveries (webhook_id, status, response) VALUES (?, ?, ?)',
          [webhook.id, response.status, JSON.stringify(response.data)]
        );

        res.json({ success: true });

      } catch (error) {
        // Log failed delivery
        db.run(
          'INSERT INTO webhook_deliveries (webhook_id, status, error) VALUES (?, ?, ?)',
          [webhook.id, 'failed', error.message]
        );

        res.status(500).json({ error: 'Webhook delivery failed' });
      }
    }
  );
});

// Endpoint to register webhooks
app.post('/api/webhooks/register', requireAuth, (req, res) => {
  const { url } = req.body;

  // Validate URL
  const validation = validateURL(url);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  // Generate secret for HMAC
  const secret = crypto.randomBytes(32).toString('hex');

  // Store webhook
  db.run(
    'INSERT INTO registered_webhooks (user_id, url, secret) VALUES (?, ?, ?)',
    [req.session.userId, url, secret],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Registration failed' });
      }

      res.json({
        success: true,
        webhookId: this.lastID,
        secret: secret,
        message: 'Use this secret to verify webhook authenticity'
      });
    }
  );
});
```

---

## Remediation Guide

### General Security Best Practices

#### 1. Input Validation
```javascript
// Validate ALL user input
function validateInput(input, type, options = {}) {
  switch(type) {
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input);

    case 'username':
      return /^[a-zA-Z0-9_]{3,20}$/.test(input);

    case 'number':
      const num = parseInt(input);
      return !isNaN(num) &&
             (!options.min || num >= options.min) &&
             (!options.max || num <= options.max);

    case 'url':
      try {
        new URL(input);
        return true;
      } catch {
        return false;
      }
  }
}
```

#### 2. Authentication & Authorization
```javascript
// Middleware for authentication
function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

// Middleware for authorization
function requireRole(role) {
  return (req, res, next) => {
    if (req.session?.role !== role) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// Apply to routes
app.get('/api/admin/users', requireAuth, requireRole('admin'), getUsers);
```

#### 3. Secure Configuration
```javascript
// Use environment variables
require('dotenv').config();

// Secure headers
const helmet = require('helmet');
app.use(helmet());

// CORS configuration
const cors = require('cors');
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS.split(','),
  credentials: true,
  maxAge: 86400
}));

// Rate limiting
const rateLimit = require('express-rate-limit');
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
}));
```

#### 4. Secure Database Access
```javascript
// ALWAYS use parameterized queries
db.get('SELECT * FROM users WHERE id = ?', [userId], callback);

// NEVER concatenate user input
// BAD: `SELECT * FROM users WHERE id = ${userId}`

// Use ORM with query builder
const knex = require('knex');
knex('users')
  .where('id', userId)
  .first();
```

#### 5. Error Handling
```javascript
// Global error handler
app.use((err, req, res, next) => {
  // Log full error internally
  logger.error({
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  // Send generic message to client
  res.status(500).json({
    error: 'An error occurred'
  });
});

// Async error wrapper
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
```

### Security Checklist

- [ ] All user input is validated
- [ ] SQL queries use parameterization
- [ ] Passwords are hashed with bcrypt (cost >= 12)
- [ ] Sessions use secure, httpOnly, sameSite cookies
- [ ] HTTPS is enforced (secure: true)
- [ ] Rate limiting is implemented
- [ ] Authentication is required for sensitive operations
- [ ] Authorization checks are performed
- [ ] Sensitive data is encrypted at rest
- [ ] Sensitive data is encrypted in transit (TLS 1.2+)
- [ ] Error messages don't expose system details
- [ ] Security events are logged
- [ ] Monitoring and alerting is configured
- [ ] Dependencies are up to date (npm audit)
- [ ] Security headers are set (helmet.js)
- [ ] CSRF protection is enabled
- [ ] XSS protection is enabled (CSP headers)
- [ ] File uploads are validated and scanned
- [ ] URLs are validated before fetching (SSRF protection)

### Tools for Testing Security

1. **Static Analysis**
   - `npm audit` - Dependency vulnerabilities
   - ESLint with security plugins
   - SonarQube

2. **Dynamic Testing**
   - OWASP ZAP - Web app scanner
   - Burp Suite - Intercepting proxy
   - sqlmap - SQL injection testing
   - Nikto - Web server scanner

3. **Penetration Testing**
   - Metasploit
   - Nmap - Port scanning
   - Wireshark - Network analysis

---

## Conclusion

This walkthrough demonstrated all OWASP Top 10 vulnerabilities with practical examples. Remember:

- **Never deploy this application to production**
- Use these lessons to secure your real applications
- Security is an ongoing process, not a one-time fix
- Always follow the principle of least privilege
- Defense in depth - multiple layers of security
- Security by design - build security in from the start

Continue learning:
- OWASP Top 10: https://owasp.org/www-project-top-ten/
- OWASP Testing Guide: https://owasp.org/www-project-web-security-testing-guide/
- PortSwigger Web Security Academy: https://portswigger.net/web-security

Happy (ethical) hacking!
