# AutoDisputeCenter — Backend Setup Guide

## What You Need to Install First

- **Node.js** (v18 or higher) → https://nodejs.org → download the LTS version
- **Git** → https://git-scm.com/downloads
- A **code editor** → https://code.visualstudio.com (recommended)

---

## Step 1 — Get the Files on Your Computer

Download this entire `autodisputecenter` folder to your computer.
Copy your `ADC.html` file into the `public/` folder inside it.

Open your Terminal (Mac) or Command Prompt (Windows) and navigate to the folder:
```bash
cd path/to/autodisputecenter
```

---

## Step 2 — Install Dependencies

```bash
npm install
```

This installs Express, Supabase, bcrypt, JWT, and all other packages. Takes about 1 minute.

---

## Step 3 — Set Up Supabase (your database)

1. Go to **https://supabase.com** and create a free account
2. Click **New Project** → give it a name like `autodisputecenter`
3. Choose a region (US West for California users)
4. Set a strong database password and save it somewhere safe
5. Wait ~2 minutes for it to set up
6. Go to **SQL Editor** (left sidebar) → click **New Query**
7. Copy the entire contents of `server/db/schema.sql` and paste it in
8. Click **Run** — this creates all your tables and seeds the 12 demo dealers
9. Go to **Project Settings** → **API** and copy:
   - **Project URL** (looks like `https://xxxx.supabase.co`)
   - **service_role** key (under Project API keys — click "Reveal")

---

## Step 4 — Set Up SendGrid (for verification emails)

1. Go to **https://sendgrid.com** and create a free account (100 emails/day free)
2. Go to **Settings** → **API Keys** → **Create API Key**
3. Name it `autodisputecenter`, give it **Full Access**, click Create
4. Copy the API key (you only see it once)
5. Go to **Settings** → **Sender Authentication** → **Single Sender Verification**
6. Add the email address you want to send FROM (e.g. your Gmail)
7. Verify it by clicking the link SendGrid sends you

---

## Step 5 — Get Your Anthropic API Key

1. Go to **https://console.anthropic.com**
2. Click **API Keys** → **Create Key**
3. Name it `autodisputecenter` and copy the key

---

## Step 6 — Configure Environment Variables

In your `autodisputecenter` folder, duplicate the `.env.example` file and rename it to `.env`:

```bash
cp .env.example .env
```

Open `.env` in VS Code and fill in your values:

```
PORT=3000
NODE_ENV=development
JWT_SECRET=         ← run: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
SUPABASE_URL=       ← from Step 3
SUPABASE_SERVICE_ROLE_KEY=  ← from Step 3
ANTHROPIC_API_KEY=  ← from Step 5
SENDGRID_API_KEY=   ← from Step 4
EMAIL_FROM=         ← the email you verified in SendGrid
EMAIL_FROM_NAME=AutoDisputeCenter
FRONTEND_URL=http://localhost:3000
```

To generate your JWT_SECRET, run this in your terminal:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```
Copy the output and paste it as JWT_SECRET.

---

## Step 7 — Run the Server Locally

```bash
npm run dev
```

You should see:
```
╔══════════════════════════════════╗
║   AutoDisputeCenter Server       ║
║   Running on http://localhost:3000  ║
╚══════════════════════════════════╝
```

Open **http://localhost:3000** in your browser — your site is running!

---

## Step 8 — Update the Frontend to Use the API

The frontend `ADC.html` currently uses an in-memory `store` object for data.
You'll need to replace those calls with `fetch('/api/...')` calls to your server.

The key replacements are:

| Old (in-memory)            | New (API call)                        |
|---------------------------|---------------------------------------|
| `store.tickets.push()`    | `fetch('/api/tickets', { method: 'POST', ... })` |
| `store.users[email] = {}` | `fetch('/api/auth/signup', { method: 'POST', ... })` |
| Login check               | `fetch('/api/auth/login', { method: 'POST', ... })` |
| AI scrub-up call          | `fetch('/api/ai/scrub', { method: 'POST', ... })` |
| AI translate call         | `fetch('/api/ai/translate', { method: 'POST', ... })` |

Tell your developer (or ask Claude) to "update ADC.html to call the Express backend API instead of the in-memory store" and share the route list above.

---

## Step 9 — Deploy to the Internet

### Deploy the Backend (Railway)

1. Go to **https://railway.app** and sign up with GitHub
2. Click **New Project** → **Deploy from GitHub repo**
3. Push your project to GitHub first:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/autodisputecenter.git
   git push -u origin main
   ```
4. In Railway, select your repo
5. Go to **Variables** → add all your `.env` variables
6. Railway auto-deploys. Copy your Railway URL (e.g. `https://autodisputecenter.up.railway.app`)

### Deploy the Frontend (Vercel)

1. Go to **https://vercel.com** and sign up with GitHub
2. Click **Add New Project** → import your same GitHub repo
3. Set the **Output Directory** to `public`
4. Set the **API rewrites** so `/api/*` points to your Railway backend URL
5. Add your environment variables
6. Click **Deploy**

### Connect Your Domain

1. Buy a domain at **https://namecheap.com** (search `autodisputecenter.com`)
2. In Vercel → **Domains** → add your domain
3. In Namecheap → DNS settings → point nameservers to Vercel's (Vercel shows you exactly what to add)
4. Wait up to 24 hours for DNS to propagate

---

## Project File Structure

```
autodisputecenter/
├── server/
│   ├── index.js              ← Main Express server
│   ├── routes/
│   │   ├── auth.js           ← Signup, login, verify, logout
│   │   ├── dealers.js        ← Get dealer list and details
│   │   ├── tickets.js        ← Create/get/update tickets & messages
│   │   └── ai.js             ← Scrub-up, translate, transcribe
│   ├── middleware/
│   │   └── auth.js           ← JWT session verification
│   ├── utils/
│   │   └── email.js          ← SendGrid email sending
│   └── db/
│       ├── supabase.js       ← Database client
│       └── schema.sql        ← Run this in Supabase to set up tables
├── public/
│   └── ADC.html              ← Your frontend (copy it here)
├── .env                      ← Your secrets (never commit this)
├── .env.example              ← Template for env variables
├── .gitignore
└── package.json
```

---

## API Endpoints Reference

| Method | Endpoint                        | Auth     | Description                        |
|--------|--------------------------------|----------|------------------------------------|
| POST   | /api/auth/signup               | None     | Create new account                 |
| POST   | /api/auth/verify               | None     | Verify email with code             |
| POST   | /api/auth/resend               | None     | Resend verification code           |
| POST   | /api/auth/login                | None     | Login and get session cookie       |
| POST   | /api/auth/logout               | None     | Clear session                      |
| GET    | /api/auth/me                   | None     | Get current session info           |
| GET    | /api/dealers                   | None     | List dealers (search, brand filter)|
| GET    | /api/dealers/:id               | None     | Single dealer details              |
| POST   | /api/tickets                   | Required | Consumer creates ticket            |
| GET    | /api/tickets/mine              | Required | Consumer's own tickets             |
| GET    | /api/tickets/dealer            | Dealer   | Dealer's incoming tickets          |
| GET    | /api/tickets/:id               | Required | Single ticket + messages           |
| POST   | /api/tickets/:id/messages      | Required | Send a message on a ticket         |
| PATCH  | /api/tickets/:id/resolve       | Dealer   | Mark ticket resolved               |
| POST   | /api/ai/scrub                  | Required | AI scrub-up text                   |
| POST   | /api/ai/translate              | Required | AI translate text                  |
| POST   | /api/ai/transcribe             | Required | AI transcribe audio                |
