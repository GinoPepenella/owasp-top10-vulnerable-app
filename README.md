# OWASP Top 10 Vulnerable Web Application

A comprehensive educational application demonstrating all OWASP Top 10 (2021) vulnerabilities with practical examples and hands-on exploitation guides.

## ⚠️ IMPORTANT WARNING

**THIS APPLICATION IS INTENTIONALLY VULNERABLE!**

- 🚫 **DO NOT** deploy to production
- 🚫 **DO NOT** expose to public networks
- 🚫 **DO NOT** use real data
- ✅ **ONLY** use in isolated, local development environments
- ✅ **ONLY** for educational purposes

This application contains serious security vulnerabilities by design. It is meant to teach developers how these vulnerabilities work and how to prevent them.

## What You'll Learn

This application demonstrates all **OWASP Top 10 2021** vulnerabilities:

1. **A01:2021 – Broken Access Control**
   - Insecure Direct Object Reference (IDOR)
   - Missing function level access control
   - Path traversal

2. **A02:2021 – Cryptographic Failures**
   - Transmitting sensitive data without encryption
   - Using weak cryptographic algorithms
   - Storing passwords in plaintext

3. **A03:2021 – Injection**
   - SQL Injection
   - Command Injection
   - XML External Entity (XXE) Injection

4. **A04:2021 – Insecure Design**
   - No rate limiting
   - Weak security questions
   - Insecure password recovery

5. **A05:2021 – Security Misconfiguration**
   - Verbose error messages
   - Default credentials
   - Directory listing
   - Debug endpoints enabled

6. **A06:2021 – Vulnerable and Outdated Components**
   - Using dependencies with known vulnerabilities
   - Outdated libraries

7. **A07:2021 – Identification and Authentication Failures**
   - Weak password policy
   - Session fixation
   - No account lockout
   - Credential stuffing

8. **A08:2021 – Software and Data Integrity Failures**
   - Insecure deserialization
   - Mass assignment
   - Unsigned updates

9. **A09:2021 – Security Logging and Monitoring Failures**
   - No audit logging
   - No alerting on suspicious activity
   - Insufficient monitoring

10. **A10:2021 – Server-Side Request Forgery (SSRF)**
    - Fetching arbitrary URLs
    - Open proxy
    - Malicious webhooks

## Features

- 🎓 **Educational**: Clear examples of each vulnerability
- 🔍 **Interactive**: Web interface to exploit vulnerabilities hands-on
- 📚 **Comprehensive**: Detailed walkthrough guide with exploitation steps
- 🛡️ **Remediation**: Code examples showing how to fix each vulnerability
- 💻 **Practical**: Real-world scenarios and attack vectors

## Prerequisites

- **Node.js** (v14 or higher)
- **npm** (v6 or higher)
- Basic understanding of web development
- Basic understanding of HTTP/REST APIs

## Installation

### Step 1: Clone or Extract

If you have this as a directory, navigate to it:

```bash
cd owasp-top10-vulnerable-app
```

### Step 2: Install Dependencies

```bash
npm install
```

This will install all required packages including Express, SQLite, and other dependencies.

### Step 3: Start the Application

```bash
npm start
```

Or for development with auto-restart:

```bash
npm run dev
```

### Step 4: Open in Browser

Open your web browser and navigate to:

```
http://localhost:3000
```

You should see the application's main interface with navigation for all 10 vulnerability categories.

## Application Structure

```
owasp-top10-vulnerable-app/
├── app.js                 # Main application with vulnerable endpoints
├── package.json           # Dependencies and scripts
├── README.md             # This file
├── WALKTHROUGH.md        # Comprehensive exploitation guide
├── public/               # Frontend files
│   ├── index.html        # Main interface
│   ├── app.js           # Frontend JavaScript
│   └── styles.css       # Styling
└── files/               # Test files for path traversal demo
    ├── public.txt
    └── secret.txt
```

## Getting Started

### Quick Start Guide

1. **Launch the Application**
   ```bash
   npm start
   ```

2. **Open Your Browser**
   Navigate to `http://localhost:3000`

3. **Start with A01**
   Click on the "A01: Broken Access Control" button in the navigation

4. **Follow the Walkthrough**
   Open `WALKTHROUGH.md` for detailed exploitation steps for each vulnerability

5. **Try the Demos**
   Each section has multiple interactive demos with hints

### Where to Start

**Beginner Path** (Start here if you're new to security):
1. A01: Broken Access Control (easiest to understand)
2. A02: Cryptographic Failures
3. A07: Authentication Failures
4. A03: Injection
5. Continue with others

**Advanced Path** (If you have security knowledge):
1. A03: Injection
2. A10: SSRF
3. A08: Integrity Failures
4. A09: Logging Failures
5. Others

## Usage Examples

### Example 1: SQL Injection (A03)

1. Navigate to "A03: Injection"
2. In the login form, enter:
   - Username: `admin' OR '1'='1`
   - Password: (anything)
3. Click "Login"
4. You're logged in as admin without knowing the password!

### Example 2: IDOR (A01)

1. Navigate to "A01: Broken Access Control"
2. Enter User ID: `1`
3. Click "Get User Data"
4. See admin's sensitive information including SSN and credit card
5. Try User ID `2` and `3` to access other users' data

### Example 3: SSRF (A10)

1. Navigate to "A10: SSRF"
2. Enter URL: `http://localhost:3000/api/admin/users`
3. Click "Fetch URL"
4. Access admin endpoint without authentication

## Understanding the Vulnerabilities

### The Database

The application uses an in-memory SQLite database with sample data:

**Users:**
- `admin` / `admin123` (role: admin)
- `user1` / `password` (role: user)
- `user2` / `123456` (role: user)

Each user has sensitive data like SSN and credit card numbers for demonstration purposes.

### The Architecture

```
Browser (You) → Frontend (HTML/CSS/JS) → Backend (Express/Node.js) → Database (SQLite)
```

Vulnerabilities exist at different layers:
- Frontend: XSS, client-side validation bypass
- Backend: SQL injection, authentication bypass, SSRF
- Database: Plaintext passwords, unencrypted data

## Testing Tools

### Browser Developer Tools

Press `F12` to open Developer Tools in your browser:
- **Network Tab**: See all HTTP requests/responses
- **Console**: Execute JavaScript, see errors
- **Application Tab**: View cookies, session storage

### Command Line Tools

```bash
# Check for vulnerable dependencies
npm audit

# View detailed vulnerability information
npm audit --json

# Attempt to fix vulnerabilities
npm audit fix

# Test SQL injection with curl
curl -X POST http://localhost:3000/api/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin'\'' OR '\''1'\''='\''1","password":"anything"}'

# Test command injection
curl -X POST http://localhost:3000/api/ping \
  -H "Content-Type: application/json" \
  -d '{"host":"localhost; ls -la"}'

# Test SSRF
curl -X POST http://localhost:3000/api/fetch-url \
  -H "Content-Type: application/json" \
  -d '{"url":"http://localhost:3000/api/admin/users"}'
```

### Security Testing Tools

**Recommended tools for practice:**

1. **OWASP ZAP** (Free)
   - Automated vulnerability scanner
   - Download: https://www.zaproxy.org/

2. **Burp Suite Community Edition** (Free)
   - Intercepting proxy
   - Manual testing
   - Download: https://portswigger.net/burp

3. **SQLMap** (Free)
   - Automated SQL injection tool
   ```bash
   sqlmap -u "http://localhost:3000/api/login" --data="username=admin&password=test" --batch
   ```

4. **Postman** (Free)
   - API testing
   - Download: https://www.postman.com/

## Learning Resources

### Included Documentation

- **WALKTHROUGH.md** - Step-by-step exploitation guide for all vulnerabilities
- **Code Comments** - Vulnerable code is marked with `// VULNERABLE:` comments
- **Hints** - Each demo includes hints for exploitation

### External Resources

**OWASP Resources:**
- OWASP Top 10: https://owasp.org/www-project-top-ten/
- OWASP Testing Guide: https://owasp.org/www-project-web-security-testing-guide/
- OWASP Cheat Sheets: https://cheatsheetseries.owasp.org/

**Free Training:**
- PortSwigger Web Security Academy: https://portswigger.net/web-security
- OWASP WebGoat: https://owasp.org/www-project-webgoat/
- Hack The Box: https://www.hackthebox.com/
- TryHackMe: https://tryhackme.com/

**Books:**
- "The Web Application Hacker's Handbook" by Dafydd Stuttard
- "OWASP Testing Guide v4"
- "Real-World Bug Hunting" by Peter Yaworski

**YouTube Channels:**
- LiveOverflow
- IppSec
- John Hammond
- STÖK

## Troubleshooting

### Port Already in Use

If port 3000 is already in use:

```javascript
// Edit app.js, change this line:
const PORT = 3000;
// To:
const PORT = 3001; // or any available port
```

### Dependencies Won't Install

```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and package-lock.json
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

### Application Won't Start

Check that you have Node.js installed:
```bash
node --version  # Should be v14 or higher
npm --version   # Should be v6 or higher
```

### Can't Connect to Database

The database is in-memory and is created automatically when the app starts. If you see database errors:

1. Stop the application (Ctrl+C)
2. Restart: `npm start`

## Understanding the Code

### Key Files Explained

**app.js** - The main server file containing:
- Server configuration (lines 1-50)
- Database setup (lines 51-100)
- Vulnerable endpoints (lines 101-600)
- Each endpoint has comments explaining the vulnerability

**public/index.html** - The user interface:
- Navigation for 10 vulnerability categories
- Interactive demos for each vulnerability
- Output displays for responses

**public/app.js** - Frontend JavaScript:
- API calls to vulnerable endpoints
- Result display functions
- No security in frontend (intentional)

### Code Navigation

Search for these comments in `app.js`:
- `// VULNERABLE:` - Marks vulnerable code
- `// A01:` through `// A10:` - Section markers for each OWASP category

Example:
```javascript
// A03:2021 – Injection
// VULNERABLE: SQL Injection
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const query = `SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`;
  // ...
});
```

## Exercises

### Exercise 1: Find the Admin Password

**Difficulty: Easy**

Use SQL injection to bypass authentication and log in as admin.

**Hint:** Look at the login endpoint in the A03 section.

**Solution:** See WALKTHROUGH.md, A03, Vulnerability #1

### Exercise 2: Read the Source Code

**Difficulty: Medium**

Use path traversal to read the application's source code (app.js).

**Hint:** The file reader is in the A01 section.

**Solution:** See WALKTHROUGH.md, A01, Vulnerability #3

### Exercise 3: Escalate Your Privileges

**Difficulty: Medium**

Register a regular user account, then escalate to admin privileges.

**Hint:** Look at A07 (registration) and A08 (mass assignment).

**Solution:** See WALKTHROUGH.md, A08, Vulnerability #2

### Exercise 4: Access Internal Services

**Difficulty: Hard**

Use SSRF to access localhost services and internal APIs.

**Hint:** The SSRF endpoints are in A10.

**Solution:** See WALKTHROUGH.md, A10, all vulnerabilities

### Exercise 5: Complete Walkthrough

**Difficulty: Comprehensive**

Go through WALKTHROUGH.md completely and exploit every single vulnerability. This will give you a thorough understanding of web application security.

## Best Practices (What NOT to Do)

This application demonstrates what NOT to do. Here's what you SHOULD do:

### ✅ Secure Coding Practices

1. **Input Validation**
   - Validate all user input
   - Use whitelist validation
   - Sanitize output

2. **Authentication**
   - Hash passwords with bcrypt (cost >= 12)
   - Implement account lockout
   - Use strong session management

3. **Authorization**
   - Check permissions for every action
   - Use role-based access control
   - Never trust client-side checks

4. **Database**
   - Always use parameterized queries
   - Never concatenate user input into SQL
   - Use ORMs with proper escaping

5. **Encryption**
   - Use HTTPS/TLS in production
   - Encrypt sensitive data at rest
   - Use strong cryptographic algorithms

6. **Error Handling**
   - Never expose stack traces
   - Log errors securely
   - Show generic error messages to users

7. **Dependencies**
   - Keep dependencies updated
   - Run `npm audit` regularly
   - Use Dependabot or Snyk

8. **Logging**
   - Log security events
   - Monitor for suspicious activity
   - Set up alerts

## Contributing

This is an educational project. If you find issues or want to add more examples:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - This is free software for educational purposes.

## Disclaimer

The authors and contributors of this application are not responsible for any misuse or damage caused by this application. This tool is provided for educational purposes only.

Using this knowledge to attack systems without authorization is illegal and unethical. Always obtain proper authorization before testing security.

## Support

If you encounter issues or have questions:

1. Check the WALKTHROUGH.md for detailed explanations
2. Review the code comments in app.js
3. Search for similar issues online
4. Use browser Developer Tools (F12) to debug

## Acknowledgments

- OWASP for the Top 10 list and resources
- The security research community
- All contributors to open-source security tools

## Next Steps

After completing this tutorial:

1. **Practice More**
   - Try OWASP WebGoat
   - Use PortSwigger Web Security Academy
   - Participate in CTF competitions

2. **Learn Secure Coding**
   - Take secure coding courses
   - Read OWASP guidelines
   - Implement security in your own projects

3. **Get Certified**
   - CEH (Certified Ethical Hacker)
   - OSCP (Offensive Security Certified Professional)
   - Security+ by CompTIA

4. **Build Secure Applications**
   - Apply what you learned
   - Conduct security reviews
   - Use security testing in your CI/CD pipeline

---

**Remember: With great power comes great responsibility. Use this knowledge ethically and legally!**

Happy learning! 🎓🔒
