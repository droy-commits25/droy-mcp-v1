import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { execSync } from "child_process";

const SF_ORG = process.env.SF_ORG_ALIAS || "certinia";

// ─── Salesforce query helper ──────────────────────────────────────────────────
function runSoql(soql) {
  const escaped = soql.replace(/"/g, '\\"');
  const cmd = `sf data query --target-org ${SF_ORG} --query "${escaped}" --json`;
  const raw = execSync(cmd, { encoding: "utf8", timeout: 30_000 });
  const parsed = JSON.parse(raw);
  if (parsed.status !== 0) throw new Error(parsed.message || "SOQL query failed");
  return parsed.result?.records ?? [];
}

function extractIdFromCommunityUrl(url) {
  const match = url.match(/\/idea\/([A-Za-z0-9]{15,18})(?:\/|$)/);
  if (!match) throw new Error(`Cannot extract Idea ID from URL: ${url}`);
  return match[1];
}

function extractRecordFromLightningUrl(url) {
  // https://certinia.lightning.force.com/lightning/r/<Object>/<RecordId>/view
  const match = url.match(/\/lightning\/r\/([^/]+)\/([A-Za-z0-9]{15,18})\/view/);
  if (!match) throw new Error(`Cannot extract record from Lightning URL: ${url}`);
  return { sobject: match[1], id: match[2] };
}

// ─── Server setup ─────────────────────────────────────────────────────────────
const server = new Server(
  { name: "certinia-salesforce", version: "1.0.0" },
  { capabilities: { tools: {}, resources: {} } }
);

// ─── Tool definitions ─────────────────────────────────────────────────────────
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "query_salesforce",
      description:
        "Execute any SOQL query against the Certinia C1 Salesforce org. " +
        "Use this for any query not covered by a dedicated tool.",
      inputSchema: {
        type: "object",
        properties: {
          soql: {
            type: "string",
            description: "Valid SOQL query string (SELECT ... FROM ... WHERE ...)"
          }
        },
        required: ["soql"]
      }
    },
    {
      name: "get_idea",
      description:
        "Fetch a community Idea by Salesforce record ID, including all IdeaComments. " +
        "Returns the idea body, vote total, status, and every comment in chronological order.",
      inputSchema: {
        type: "object",
        properties: {
          idea_id: {
            type: "string",
            description: "18-character Salesforce Idea record ID"
          }
        },
        required: ["idea_id"]
      }
    },
    {
      name: "get_idea_from_url",
      description:
        "Parse a Certinia community portal URL and return the full idea + comments. " +
        "URL format: https://certinia.my.site.com/community/s/idea/<IdeaId>/detail",
      inputSchema: {
        type: "object",
        properties: {
          url: {
            type: "string",
            description: "Full certinia.my.site.com idea URL"
          }
        },
        required: ["url"]
      }
    },
    {
      name: "list_top_ideas",
      description:
        "List community ideas ranked by vote count. Optionally filter by status and/or keyword in the title.",
      inputSchema: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description: "Max number of ideas to return (default: 10, max: 200)",
            default: 10
          },
          status: {
            type: "string",
            description:
              "Filter by Status. Valid values: 'Future Consideration', 'In Review', " +
              "'Included in Release', 'Won\\'t Do - No Further Work', 'Planned'"
          },
          keyword: {
            type: "string",
            description: "Filter ideas whose title contains this keyword"
          }
        }
      }
    },
    {
      name: "get_idea_pm_brief",
      description:
        "Generate a structured PM-ready brief for an idea: idea details, all comments, " +
        "and commenter user info. Ideal for synthesis into a decision brief.",
      inputSchema: {
        type: "object",
        properties: {
          idea_id: { type: "string", description: "18-char Idea record ID" }
        },
        required: ["idea_id"]
      }
    },
    {
      name: "find_pres",
      description:
        "Find Product Research Engagements (PREs) by title keyword. " +
        "Queries Customer_Research_Initiative__c objects.",
      inputSchema: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Keyword to match in PRE title" },
          only_open: {
            type: "boolean",
            description: "Return only open (non-closed) PREs (default: true)",
            default: true
          }
        },
        required: ["keyword"]
      }
    },
    {
      name: "list_open_pres",
      description: "List all open Product Research Engagements ordered by start date.",
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "number", default: 20 }
        }
      }
    },
    {
      name: "get_pre_detail",
      description:
        "Get complete details of a Product Research Engagement by ID. " +
        "Returns all 20+ fields including taxonomy, personas, commitments, and learnings.",
      inputSchema: {
        type: "object",
        properties: {
          pre_id: { type: "string", description: "PRE record ID" }
        },
        required: ["pre_id"]
      }
    },
    {
      name: "get_pre_from_url",
      description:
        "Parse a Salesforce Lightning URL pointing to a PRE and return full details. " +
        "URL format: https://certinia.lightning.force.com/lightning/r/Customer_Research_Initiative__c/<Id>/view",
      inputSchema: {
        type: "object",
        properties: {
          url: { type: "string", description: "Lightning record URL" }
        },
        required: ["url"]
      }
    },
    {
      name: "get_pre_candidates",
      description:
        "List all research candidates (Customer_Research_Candidate__c) for a given PRE, " +
        "including contact info, CSM comments, and PM comments.",
      inputSchema: {
        type: "object",
        properties: {
          pre_id: { type: "string", description: "PRE record ID" }
        },
        required: ["pre_id"]
      }
    },
    {
      name: "find_candidates_by_account",
      description: "Find research candidates across all PREs for a specific account name.",
      inputSchema: {
        type: "object",
        properties: {
          account_name: { type: "string", description: "Full or partial account name" }
        },
        required: ["account_name"]
      }
    },
    {
      name: "find_cases",
      description:
        "Search open (or all) Cases by subject keyword. Returns case number, subject, " +
        "status, and account ID.",
      inputSchema: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Keyword in the Case subject" },
          only_open: { type: "boolean", default: true },
          limit: { type: "number", default: 20 }
        },
        required: ["keyword"]
      }
    },
    {
      name: "get_account",
      description:
        "Look up an Account by name (partial match). Returns name, annual revenue, " +
        "industry, and type.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Full or partial account name" }
        },
        required: ["name"]
      }
    },
    {
      name: "get_account_contracts",
      description: "Get contract history for an account by account ID.",
      inputSchema: {
        type: "object",
        properties: {
          account_id: { type: "string", description: "Salesforce Account record ID" }
        },
        required: ["account_id"]
      }
    },
    {
      name: "get_record_from_url",
      description:
        "Parse any Salesforce Lightning URL and return the record. Works for any SObject. " +
        "URL format: https://certinia.lightning.force.com/lightning/r/<Object>/<Id>/view",
      inputSchema: {
        type: "object",
        properties: {
          url: { type: "string" },
          fields: {
            type: "string",
            description: "Comma-separated list of fields to SELECT (default: Id, Name)"
          }
        },
        required: ["url"]
      }
    }
  ]
}));

// ─── Tool execution ───────────────────────────────────────────────────────────
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {

      case "query_salesforce": {
        const records = runSoql(args.soql);
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "get_idea": {
        const [idea] = runSoql(
          `SELECT Id, Title, Body, VoteTotal, Status, NumComments, CreatedDate, CreatedById
           FROM Idea WHERE Id = '${args.idea_id}'`
        );
        const comments = runSoql(
          `SELECT Id, CommentBody, CreatedDate, CreatedById
           FROM IdeaComment WHERE IdeaId = '${args.idea_id}'
           ORDER BY CreatedDate ASC`
        );
        return {
          content: [{ type: "text", text: JSON.stringify({ idea, comments }, null, 2) }]
        };
      }

      case "get_idea_from_url": {
        const idea_id = extractIdFromCommunityUrl(args.url);
        const [idea] = runSoql(
          `SELECT Id, Title, Body, VoteTotal, Status, NumComments, CreatedDate
           FROM Idea WHERE Id = '${idea_id}'`
        );
        const comments = runSoql(
          `SELECT Id, CommentBody, CreatedDate
           FROM IdeaComment WHERE IdeaId = '${idea_id}'
           ORDER BY CreatedDate ASC`
        );
        return {
          content: [{ type: "text", text: JSON.stringify({ idea, comments, extracted_id: idea_id }, null, 2) }]
        };
      }

      case "list_top_ideas": {
        const { limit = 10, status, keyword } = args;
        const where = [];
        if (status) where.push(`Status = '${status}'`);
        if (keyword) where.push(`Title LIKE '%${keyword}%'`);
        const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";
        const records = runSoql(
          `SELECT Id, Title, VoteTotal, Status, NumComments, CreatedDate
           FROM Idea ${whereClause}
           ORDER BY VoteTotal DESC LIMIT ${Math.min(limit, 200)}`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "get_idea_pm_brief": {
        const [idea] = runSoql(
          `SELECT Id, Title, Body, VoteTotal, Status, NumComments, CreatedDate, CreatedById
           FROM Idea WHERE Id = '${args.idea_id}'`
        );
        const comments = runSoql(
          `SELECT Id, CommentBody, CreatedDate, CreatedById
           FROM IdeaComment WHERE IdeaId = '${args.idea_id}'
           ORDER BY CreatedDate ASC`
        );
        const creatorIds = [...new Set([
          idea.CreatedById,
          ...comments.map(c => c.CreatedById)
        ])].filter(Boolean);
        const users = creatorIds.length
          ? runSoql(
              `SELECT Id, Name, Username, AccountId
               FROM User WHERE Id IN (${creatorIds.map(id => `'${id}'`).join(",")})`
            )
          : [];
        const accountIds = [...new Set(users.map(u => u.AccountId).filter(Boolean))];
        const accounts = accountIds.length
          ? runSoql(
              `SELECT Id, Name, AnnualRevenue FROM Account
               WHERE Id IN (${accountIds.map(id => `'${id}'`).join(",")})`
            )
          : [];
        return {
          content: [{
            type: "text",
            text: JSON.stringify({ idea, comments, users, accounts }, null, 2)
          }]
        };
      }

      case "find_pres": {
        const { keyword, only_open = true } = args;
        const where = [`Research_Initiative_Title__c LIKE '%${keyword}%'`];
        if (only_open) where.push("InitiativeClosed__c = false");
        const records = runSoql(
          `SELECT Name, Customer_Research_Initiative_Name__c,
             Research_Initiative_Title__c, Method__c,
             Start_Date__c, End_Date__c, L2_Taxonomy_Capability__c,
             Product_Used_1__c, InitiativeClosed__c
           FROM Customer_Research_Initiative__c
           WHERE ${where.join(" AND ")}
           ORDER BY Start_Date__c DESC`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "list_open_pres": {
        const records = runSoql(
          `SELECT Name, Customer_Research_Initiative_Name__c,
             Research_Initiative_Title__c, Method__c,
             Start_Date__c, End_Date__c, InitiativeClosed__c
           FROM Customer_Research_Initiative__c
           WHERE InitiativeClosed__c = false
           ORDER BY Start_Date__c DESC LIMIT ${args.limit || 20}`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "get_pre_detail": {
        const [pre] = runSoql(
          `SELECT Name, Customer_Research_Initiative_Name__c,
             Research_Initiative_Title__c, Description__c, Method__c,
             Start_Date__c, End_Date__c, Target_User__c, Personas__c,
             L2_Taxonomy_Capability__c, L3_Taxonomy_Process__c,
             Desired_Num_of_Customers__c, Min_Num_of_Customers__c,
             Customer_Time_Commitment__c, Product_Used_1__c, Release__c,
             Next_Steps__c, Recommendations__c, What_we_learned__c,
             Product_Research_Summary__c, Link_to_User_Testing__c,
             InitiativeClosed__c
           FROM Customer_Research_Initiative__c WHERE Id = '${args.pre_id}'`
        );
        return { content: [{ type: "text", text: JSON.stringify(pre, null, 2) }] };
      }

      case "get_pre_from_url": {
        const { id } = extractRecordFromLightningUrl(args.url);
        const [pre] = runSoql(
          `SELECT Name, Research_Initiative_Title__c, Description__c, Method__c,
             Start_Date__c, End_Date__c, Target_User__c, L2_Taxonomy_Capability__c,
             Desired_Num_of_Customers__c, InitiativeClosed__c
           FROM Customer_Research_Initiative__c WHERE Id = '${id}'`
        );
        return { content: [{ type: "text", text: JSON.stringify(pre, null, 2) }] };
      }

      case "get_pre_candidates": {
        const records = runSoql(
          `SELECT Name, Contact__c, Account__c,
             PRE_Product_Feature__c, PRE_Method__c,
             PRE_Customer_Time_Commitment__c, Contact_Date__c,
             Source__c, CSM_Comments__c, Product_Manager_Comments__c,
             Contact_Not_Recommended__c
           FROM Customer_Research_Candidate__c
           WHERE Customer_Research_Initiative__c = '${args.pre_id}'
           ORDER BY Contact_Date__c DESC`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "find_candidates_by_account": {
        const records = runSoql(
          `SELECT Name, Account__c, Contact__c,
             Customer_Research_Initiative_ID__c,
             Product_Research_Initiative_Title__c,
             PRE_Start_Date__c, Source__c, CSM_Comments__c
           FROM Customer_Research_Candidate__c
           WHERE Account__c IN
             (SELECT Id FROM Account WHERE Name LIKE '%${args.account_name}%')`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "find_cases": {
        const { keyword, only_open = true, limit = 20 } = args;
        const openFilter = only_open ? "AND IsClosed = false" : "";
        const records = runSoql(
          `SELECT Id, CaseNumber, Subject, Status, AccountId, CreatedDate
           FROM Case
           WHERE Subject LIKE '%${keyword}%' ${openFilter}
           ORDER BY CreatedDate DESC LIMIT ${limit}`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "get_account": {
        const records = runSoql(
          `SELECT Id, Name, AnnualRevenue, Industry, Type
           FROM Account WHERE Name LIKE '%${args.name}%'
           ORDER BY Name ASC LIMIT 5`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "get_account_contracts": {
        const records = runSoql(
          `SELECT Id, ContractNumber, Status, StartDate, EndDate
           FROM Contract WHERE AccountId = '${args.account_id}'
           ORDER BY StartDate DESC`
        );
        return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }] };
      }

      case "get_record_from_url": {
        const { sobject, id } = extractRecordFromLightningUrl(args.url);
        const fields = args.fields || "Id, Name";
        const [record] = runSoql(
          `SELECT ${fields} FROM ${sobject} WHERE Id = '${id}'`
        );
        return { content: [{ type: "text", text: JSON.stringify(record, null, 2) }] };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (err) {
    return {
      content: [{ type: "text", text: `Error: ${err.message}` }],
      isError: true
    };
  }
});

// ─── Resource handlers ────────────────────────────────────────────────────────
server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    {
      uri: "salesforce://org/info",
      name: "Certinia Org Info",
      description: "Connected Salesforce org name and ID",
      mimeType: "application/json"
    },
    {
      uri: "salesforce://objects",
      name: "Available SObjects",
      description: "Key queryable objects in the Certinia C1 org",
      mimeType: "application/json"
    }
  ]
}));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;

  if (uri === "salesforce://org/info") {
    const [org] = runSoql("SELECT Id, Name FROM Organization LIMIT 1");
    return {
      contents: [{ uri, mimeType: "application/json", text: JSON.stringify(org, null, 2) }]
    };
  }

  if (uri === "salesforce://objects") {
    const objects = [
      { name: "Idea", type: "community", description: "Customer feature requests with vote totals" },
      { name: "IdeaComment", type: "community", description: "Comments on community ideas" },
      { name: "Case", type: "internal", description: "Customer support cases" },
      { name: "Account", type: "internal", description: "Customer accounts with ARR" },
      { name: "Contact", type: "internal", description: "Customer contacts" },
      { name: "Customer_Research_Initiative__c", type: "custom", description: "Product Research Engagements (PREs)" },
      { name: "Customer_Research_Candidate__c", type: "custom", description: "Research candidates for PREs" },
      { name: "Contract", type: "internal", description: "Customer contracts with term dates" }
    ];
    return {
      contents: [{ uri, mimeType: "application/json", text: JSON.stringify(objects, null, 2) }]
    };
  }

  // idea://<id>
  const ideaMatch = uri.match(/^idea:\/\/([A-Za-z0-9]{15,18})$/);
  if (ideaMatch) {
    const [idea] = runSoql(
      `SELECT Id, Title, Body, VoteTotal, Status, NumComments, CreatedDate
       FROM Idea WHERE Id = '${ideaMatch[1]}'`
    );
    const comments = runSoql(
      `SELECT Id, CommentBody, CreatedDate
       FROM IdeaComment WHERE IdeaId = '${ideaMatch[1]}'
       ORDER BY CreatedDate ASC`
    );
    return {
      contents: [{ uri, mimeType: "application/json", text: JSON.stringify({ idea, comments }, null, 2) }]
    };
  }

  // pre://<id>
  const preMatch = uri.match(/^pre:\/\/([A-Za-z0-9]{15,18})$/);
  if (preMatch) {
    const [pre] = runSoql(
      `SELECT Name, Research_Initiative_Title__c, Description__c, Method__c,
         Start_Date__c, End_Date__c, Target_User__c, L2_Taxonomy_Capability__c,
         Desired_Num_of_Customers__c, InitiativeClosed__c
       FROM Customer_Research_Initiative__c WHERE Id = '${preMatch[1]}'`
    );
    return {
      contents: [{ uri, mimeType: "application/json", text: JSON.stringify(pre, null, 2) }]
    };
  }

  // account://<name>
  const accountMatch = uri.match(/^account:\/\/(.+)$/);
  if (accountMatch) {
    const [account] = runSoql(
      `SELECT Id, Name, AnnualRevenue, Industry, Type
       FROM Account WHERE Name LIKE '%${decodeURIComponent(accountMatch[1])}%'
       ORDER BY Name ASC LIMIT 1`
    );
    return {
      contents: [{ uri, mimeType: "application/json", text: JSON.stringify(account, null, 2) }]
    };
  }

  throw new Error(`Unknown resource URI: ${uri}`);
});

// ─── Start ────────────────────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`Certinia Salesforce MCP server running (org: ${SF_ORG})`);
