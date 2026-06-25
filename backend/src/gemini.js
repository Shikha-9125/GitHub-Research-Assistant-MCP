import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const availableTools = [
  "searchRepositories",
  "getRepositoryDetails",
  "getRepositoryReadme",
  "getOpenIssues",
  "noTool"
];

function createGeminiClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
  });
}

function extractOwnerAndRepo(question) {
  const match = question.match(/([\w.-]+)\/([\w.-]+)/);

  if (!match) {
    return null;
  }

  return {
    owner: sanitizeRepoPart(match[1]),
    repo: sanitizeRepoPart(match[2])
  };
}

function sanitizeRepoPart(value) {
  return String(value).replace(/[.,!?;:)]+$/, "");
}

function sanitizeSearchQuery(value) {
  const cleanedQuery = String(value)
    .replace(/\bon\s+github\b/gi, " ")
    .replace(/\b(find|search|show|popular|best|top)\b/gi, " ")
    .replace(/\b(github|repositories|repository|repos|repo)\b/gi, " ")
    .replace(/\bon\b/gi, " ")
    .replace(/[?.!,;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleanedQuery || value;
}

function sanitizeToolArguments(toolName, toolArguments) {
  if (
    ["getRepositoryDetails", "getRepositoryReadme", "getOpenIssues"].includes(
      toolName
    )
  ) {
    return {
      ...toolArguments,
      owner: sanitizeRepoPart(toolArguments.owner),
      repo: sanitizeRepoPart(toolArguments.repo)
    };
  }

  if (toolName === "searchRepositories") {
    return {
      ...toolArguments,
      query: sanitizeSearchQuery(toolArguments.query),
      limit: toolArguments.limit ?? 5
    };
  }

  return toolArguments;
}

function chooseFallbackTool(question) {
  const normalizedQuestion = question.toLowerCase();
  const repository = extractOwnerAndRepo(question);

  if (repository && normalizedQuestion.includes("issue")) {
    return {
      toolName: "getOpenIssues",
      arguments: {
        ...repository,
        limit: 5
      }
    };
  }

  if (
    repository &&
    (normalizedQuestion.includes("readme") ||
      normalizedQuestion.includes("summarize") ||
      normalizedQuestion.includes("explain"))
  ) {
    return {
      toolName: "getRepositoryReadme",
      arguments: repository
    };
  }

  if (repository) {
    return {
      toolName: "getRepositoryDetails",
      arguments: repository
    };
  }

  if (
    normalizedQuestion.includes("github") ||
    normalizedQuestion.includes("repository") ||
    normalizedQuestion.includes("repo") ||
    normalizedQuestion.includes("find") ||
    normalizedQuestion.includes("search")
  ) {
    return {
      toolName: "searchRepositories",
      arguments: sanitizeToolArguments("searchRepositories", {
        query: question,
        limit: 5
      })
    };
  }

  return {
    toolName: "noTool",
    arguments: {}
  };
}

function parseToolChoice(text) {
  const cleanedText = text
    .trim()
    .replace(/^```json/i, "")
    .replace(/^```/, "")
    .replace(/```$/, "")
    .trim();

  const parsed = JSON.parse(cleanedText);

  if (!availableTools.includes(parsed.toolName)) {
    throw new Error(`Unknown tool selected: ${parsed.toolName}`);
  }

  return {
    toolName: parsed.toolName,
    arguments: sanitizeToolArguments(parsed.toolName, parsed.arguments ?? {})
  };
}

function formatFallbackAnswer(toolName, toolResult) {
  if (toolName === "getRepositoryReadme") {
    return `Here is the README content returned by GitHub:\n\n${toolResult.slice(0, 1200)}`;
  }

  const data = JSON.parse(toolResult);

  if (toolName === "searchRepositories") {
    if (!data.length) {
      return "I could not find matching GitHub repositories for that search. Try a shorter query like \"React MCP\" or \"MCP server JavaScript\".";
    }

    return data
      .map((repo) => `${repo.name}\n${repo.url}`)
      .join("\n");
  }

  if (toolName === "getOpenIssues") {
    if (!data.length) {
      return "No open issues were returned for this repository.";
    }

    return data
      .map((issue) => `#${issue.number}: ${issue.title}\n${issue.url}`)
      .join("\n");
  }

  if (toolName === "getRepositoryDetails") {
    return `${data.name} is a ${data.language ?? "multi-language"} repository with ${data.stars} stars, ${data.forks} forks, and ${data.openIssues} open issues. Description: ${data.description ?? "No description"}. URL: ${data.url}`;
  }

  return JSON.stringify(data, null, 2);
}

export async function chooseGitHubTool(question) {
  if (!process.env.GEMINI_API_KEY) {
    return chooseFallbackTool(question);
  }

  try {
    const ai = createGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `
You are choosing one MCP tool for a GitHub research assistant.

Available MCP tools:
1. searchRepositories
   Use when the user wants to find or discover repositories.
   Arguments: {"query":"string","limit":number}
   The query should be short GitHub search keywords, not the full user sentence.
   Example: for "Find popular React MCP repositories on GitHub", use "React MCP".

2. getRepositoryDetails
   Use when the user asks for metadata, stars, forks, language, license, or general details of a known repository.
   Arguments: {"owner":"string","repo":"string"}

3. getRepositoryReadme
   Use when the user asks to summarize, explain, or inspect the README of a known repository.
   Arguments: {"owner":"string","repo":"string"}

4. getOpenIssues
   Use when the user asks for open issues of a known repository.
   Arguments: {"owner":"string","repo":"string","limit":number}

5. noTool
   Use when the question is not about GitHub repositories or cannot be answered with the available tools.
   Arguments: {}

If the user mentions a repository in owner/repo format, split it into owner and repo.
Return only valid JSON.

User question:
${question}

Examples:
{"toolName":"searchRepositories","arguments":{"query":"react mcp","limit":5}}
{"toolName":"getRepositoryDetails","arguments":{"owner":"facebook","repo":"react"}}
{"toolName":"getRepositoryReadme","arguments":{"owner":"modelcontextprotocol","repo":"servers"}}
{"toolName":"getOpenIssues","arguments":{"owner":"facebook","repo":"react","limit":5}}
{"toolName":"noTool","arguments":{}}
`
    });

    return parseToolChoice(response.text || "");
  } catch (error) {
    console.error("Gemini tool choice failed. Falling back to local routing.", error);
    return chooseFallbackTool(question);
  }
}

export async function generateGitHubAnswer(question, toolName, toolArguments, toolResult) {
  if (!process.env.GEMINI_API_KEY) {
    return formatFallbackAnswer(toolName, toolResult);
  }

  try {
    const ai = createGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `
You are a GitHub research assistant.
Answer the user's question using only the MCP tool result.
Keep the answer clear, practical, and concise.
If useful, include repository names, stars, languages, issue numbers, or links from the tool result.
For repository search results, show only each repository name and its GitHub URL.
For open issue results, show only each issue number, issue title, and issue URL.

User question:
${question}

MCP tool used:
${toolName}

Tool arguments:
${JSON.stringify(toolArguments, null, 2)}

MCP tool result:
${toolResult}
`
    });

    return response.text?.trim() || formatFallbackAnswer(toolName, toolResult);
  } catch (error) {
    console.error("Gemini answer generation failed. Falling back to local formatting.", error);
    return formatFallbackAnswer(toolName, toolResult);
  }
}
