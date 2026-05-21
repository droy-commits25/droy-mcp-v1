# droy-mcp-v1 — Certinia Salesforce MCP Server

> Give Claude Code structured access to Certinia's Salesforce org in one paste.

## What This Does

This MCP server lets Claude query the Certinia C1 Salesforce org directly — community ideas, Product Research Engagements (PREs), Cases, Accounts, and more — without any manual SOQL or CLI commands.

Once set up, you talk to Claude naturally:

> *"Show me the top 20 resource planning ideas"*
> *"PM brief for this idea URL: https://certinia.my.site.com/community/s/idea/..."*
> *"Which customers have open cases backing the top 50 ideas?"*
> *"Find all open PREs related to estimation"*

## Quick Start

**→ See [SETUP-PROMPT.md](./SETUP-PROMPT.md)**

Copy the prompt from that file and paste it into Claude Code. Claude handles everything — Node.js check, Salesforce CLI install, authentication, MCP registration, and smoke test. The only manual step is your SSO browser login.

## What's Included

```
mcp-certinia-salesforce/
├── src/
│   └── index.js        ← MCP server (15 tools, 5 resource types)
├── package.json
└── README.md           ← Tool reference
```

## 15 Available Tools

| Tool | What it does |
|------|-------------|
| `query_salesforce` | Raw SOQL — any query |
| `get_idea` | Idea + all comments by ID |
| `get_idea_from_url` | Community URL → idea + comments |
| `list_top_ideas` | Top ideas by votes (filterable) |
| `get_idea_pm_brief` | Idea + comments + users + account ARR joined |
| `find_pres` | PREs by keyword |
| `list_open_pres` | All open PREs |
| `get_pre_detail` | Full 20-field PRE detail |
| `get_pre_from_url` | Lightning URL → PRE |
| `get_pre_candidates` | Research candidates for a PRE |
| `find_candidates_by_account` | Candidates across PREs by account |
| `find_cases` | Open cases by subject keyword |
| `get_account` | Account info + ARR by name |
| `get_account_contracts` | Contract history |
| `get_record_from_url` | Any Lightning URL → any SObject |

## Resources

| URI | Returns |
|-----|---------|
| `salesforce://org/info` | Org name and ID |
| `salesforce://objects` | Key queryable SObjects |
| `idea://<id>` | Full idea with comments |
| `pre://<id>` | PRE details |
| `account://<name>` | Account info |

## Architecture

The community portal (`certinia.my.site.com`) and internal org (`certinia.my.salesforce.com`) share the same backend — the C1 Salesforce org. This MCP server connects to C1 directly via the Salesforce CLI, bypassing the auth-walled portal frontend entirely.

```
Claude → MCP Server → sf data query → C1 Salesforce Org
                                         ├── Idea / IdeaComment  (community)
                                         ├── Case / Account      (internal)
                                         └── Customer_Research_Initiative__c  (custom)
```

No credentials are stored in this repo. Authentication is handled per-machine via Salesforce CLI's browser SSO.

## Requirements

- Node.js 18+
- Salesforce CLI (`sf`)
- Authenticated Certinia org: `sf org login web --instance-url https://certinia.my.salesforce.com --alias certinia`

## Manual Setup (alternative to the setup prompt)

```bash
git clone https://github.com/droy-commits25/droy-mcp-v1.git ~/certinia-mcp
cd ~/certinia-mcp/mcp-certinia-salesforce
npm install
claude mcp add certinia-salesforce --scope user node ~/certinia-mcp/mcp-certinia-salesforce/src/index.js
```
