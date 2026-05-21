# Certinia Salesforce MCP — Setup Prompt

**Who this is for:** Certinia employees who want Claude Code to query community ideas, PREs, Cases, and Accounts directly from Salesforce — no manual CLI commands, no copy-pasting SOQL.

**How to use this file:** Copy the prompt below and paste it into Claude Code. Claude will handle the rest. The only manual step is your SSO browser login.

---

## The Setup Prompt

> Copy everything between the lines and paste it into Claude Code:

---

```
I'm a Certinia employee setting up the Salesforce MCP server on this machine so Claude
can query our community portal and internal Salesforce org directly.

Please do EVERYTHING end-to-end — detect what's missing, install it, clone the MCP server,
register it with Claude Code, and run a smoke test. Don't ask me to run commands myself;
run them through your Bash tool and ask permission as needed. If a step requires my
input (SSO login), tell me exactly what to do and wait.

Print ✅ / ❌ after each step so I can see progress.

────────────────────────────────────────────────────────────────────────
STEP 1 — Check Node.js
────────────────────────────────────────────────────────────────────────
- Run: node --version
- If missing, install:
    macOS with Homebrew:  brew install node
    macOS without:        install Homebrew first from https://brew.sh, then brew install node
    Linux / WSL:          nvm install --lts  (install nvm first if missing)
- Confirm version after install.

────────────────────────────────────────────────────────────────────────
STEP 2 — Check Salesforce CLI
────────────────────────────────────────────────────────────────────────
- Run: sf --version
- If missing, install:
    macOS:   brew install salesforce-cli
    Linux:   npm install -g @salesforce/cli
- Confirm version after install.

────────────────────────────────────────────────────────────────────────
STEP 3 — Clone the MCP server
────────────────────────────────────────────────────────────────────────
- Run:
    git clone https://github.com/droy-commits25/droy-mcp-v1.git ~/certinia-mcp
- Then install dependencies:
    cd ~/certinia-mcp/mcp-certinia-salesforce && npm install
- Confirm node_modules folder exists after install.

────────────────────────────────────────────────────────────────────────
STEP 4 — Authenticate to Certinia Salesforce org
────────────────────────────────────────────────────────────────────────
- Check existing auth: sf org list --all
- If an org with instance https://certinia.my.salesforce.com is already authenticated
  and the token works, ✅ skip.
- Otherwise run:
    sf org login web --instance-url https://certinia.my.salesforce.com --alias certinia
  A browser will open — sign in with your @certinia.com SSO credentials,
  then wait for the CLI to confirm.
- Set as global default:
    sf config set target-org=certinia --global
- Verify with:
    sf data query --query "SELECT Id, Name FROM Organization LIMIT 1"

────────────────────────────────────────────────────────────────────────
STEP 5 — Register the MCP server with Claude Code
────────────────────────────────────────────────────────────────────────
- Run:
    claude mcp add certinia-salesforce --scope user \
      node ~/certinia-mcp/mcp-certinia-salesforce/src/index.js
- Verify it appears in: claude mcp list

────────────────────────────────────────────────────────────────────────
STEP 6 — Smoke test
────────────────────────────────────────────────────────────────────────
- Run via MCP:
    sf data query --query "SELECT Id, Title, VoteTotal FROM Idea ORDER BY VoteTotal DESC LIMIT 3"
- Print the results in a readable table.

────────────────────────────────────────────────────────────────────────
STEP 7 — Final report
────────────────────────────────────────────────────────────────────────
Print a summary:
  ✅ Node.js version: <x.y.z>
  ✅ SF CLI version: <x.y.z>
  ✅ MCP server cloned to: ~/certinia-mcp
  ✅ Authenticated org: certinia
  ✅ MCP registered: certinia-salesforce (scope: user)
  ✅ Smoke test: passed

And give me 3 example prompts I can try right away.

Begin now.
```

---

## What Claude Will Set Up

After running the prompt you will have:

| Component | Location |
|-----------|----------|
| MCP server code | `~/certinia-mcp/mcp-certinia-salesforce/` |
| MCP registered in Claude | User scope — works in every folder |
| Salesforce CLI authenticated | `certinia` alias, global default |

## What You Can Ask Claude After Setup

```
Top 20 highest-voted ideas in the Resourcing area
```
```
PM brief for idea 0870c000000PdOXAA0
```
```
Find all open PREs related to estimation
```
```
Which customers have open cases related to Gantt?
```
```
ARR for Bazaarvoice
```
```
https://certinia.my.site.com/community/s/idea/0870c000000PdOXAA0/detail
```
*(just drop a URL — Claude will fetch it)*

## The One Manual Step

The SSO browser login in **Step 4** is the only thing Claude can't do for you — credentials can't be automated. Claude will tell you exactly when to look at the browser and what to do.

## Re-authenticating (if token expires)

```bash
sf org login web --instance-url https://certinia.my.salesforce.com --alias certinia
```

## Removing the MCP (if needed)

```bash
claude mcp remove certinia-salesforce
```
