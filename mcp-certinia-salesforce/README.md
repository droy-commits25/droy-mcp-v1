# Certinia Salesforce MCP Server

MCP server giving Claude structured access to the Certinia C1 Salesforce org — community ideas, PREs, cases, accounts, and contracts — through the Salesforce CLI.

## Prerequisites

- Node.js 18+
- Salesforce CLI installed (`sf --version`)
- Authenticated to the Certinia org:
  ```bash
  sf org login web --instance-url https://certinia.my.salesforce.com --alias certinia
  sf config set target-org=certinia --global
  ```

## Installation

```bash
cd mcp-certinia-salesforce
npm install
```

## Add to Claude Code

```bash
claude mcp add certinia-salesforce node /Users/droy/Desktop/2026work/product-team-ux/mcp-certinia-salesforce/src/index.js
```

Or add to `.mcp.json` in your project root:

```json
{
  "mcpServers": {
    "certinia-salesforce": {
      "command": "node",
      "args": ["/Users/droy/Desktop/2026work/product-team-ux/mcp-certinia-salesforce/src/index.js"],
      "env": {
        "SF_ORG_ALIAS": "certinia"
      }
    }
  }
}
```

## Available Tools

| Tool | Description |
|------|-------------|
| `query_salesforce` | Execute any raw SOQL query |
| `get_idea` | Fetch idea + all comments by ID |
| `get_idea_from_url` | Parse community URL → fetch idea |
| `list_top_ideas` | Top ideas by votes (with filters) |
| `get_idea_pm_brief` | Full PM brief: idea + comments + users + accounts |
| `find_pres` | Find PREs by title keyword |
| `list_open_pres` | All open PREs by start date |
| `get_pre_detail` | Full 20-field PRE detail by ID |
| `get_pre_from_url` | Parse Lightning URL → fetch PRE |
| `get_pre_candidates` | All research candidates for a PRE |
| `find_candidates_by_account` | Candidates across PREs by account name |
| `find_cases` | Open cases by subject keyword |
| `get_account` | Account info + ARR by name |
| `get_account_contracts` | Contract history for an account |
| `get_record_from_url` | Parse any Lightning URL → fetch record |

## Available Resources

| URI | Description |
|-----|-------------|
| `salesforce://org/info` | Connected org name and ID |
| `salesforce://objects` | Key queryable SObjects |
| `idea://<id>` | Full idea with comments |
| `pre://<id>` | PRE details |
| `account://<name>` | Account info |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SF_ORG_ALIAS` | `certinia` | Salesforce CLI org alias |

## Example Prompts (after connecting)

```
Show me the top 10 ideas related to resource planning
```
```
Get the PM brief for idea 0870c000000PdOXAA0
```
```
Find all open PREs related to estimation
```
```
Which customers have asked for this idea: https://certinia.my.site.com/community/s/idea/0870c000000PdOXAA0/detail
```
```
What is the ARR for Bazaarvoice?
```
