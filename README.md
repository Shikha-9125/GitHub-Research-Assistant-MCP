[![MseeP.ai Security Assessment Badge](https://mseep.net/pr/shikha-9125-github-research-assistant-mcp-badge.png)](https://mseep.ai/app/shikha-9125-github-research-assistant-mcp)

# GitHub Research Assistant MCP

A full-stack MCP learning project where Gemini chooses GitHub-related MCP tools, the MCP server calls the GitHub REST API, and React displays the final answer.

![GitHub AI Assistant using MCP end-to-end flow](docs/github-mcp-flow.svg)

## Tech Stack

- Frontend: React, Vite, CSS
- Backend: Node.js, Express.js
- AI: Gemini API
- MCP: Official MCP SDK
- External API: GitHub REST API

## Architecture

```txt
React
  |
  v
Express Backend
  |
  v
Gemini chooses tool + arguments
  |
  v
MCP Client
  |
  v
MCP Server
  |
  v
GitHub REST API
  |
  v
Gemini formats answer
  |
  v
React displays answer
```

## MCP Tools

Defined in:

```txt
backend/src/mcpServer.js
```

Tools:

```txt
searchRepositories(query, limit)
getRepositoryDetails(owner, repo)
getRepositoryReadme(owner, repo)
getOpenIssues(owner, repo, limit)
```

## Example Questions

```txt
Find popular React MCP repositories on GitHub.
What are the details of facebook/react?
Summarize the README for modelcontextprotocol/servers.
Show open issues for vercel/next.js.
```

## Workflow

```txt
User asks a question
        |
        v
React sends POST /ask
        |
        v
Express sends question to Gemini
        |
        v
Gemini returns toolName + arguments
        |
        v
Express calls MCP client
        |
        v
MCP server executes GitHub tool
        |
        v
GitHub API returns data
        |
        v
Gemini creates final answer
        |
        v
React shows result
```

## Setup

Install backend dependencies:

```bat
cd backend
npm install
```

Install frontend dependencies:

```bat
cd frontend
npm install
```

Create:

```txt
backend/.env
```

Add:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GITHUB_TOKEN=optional_github_token_for_higher_rate_limits
```

## Run

Backend:

```bat
cd backend
npm run dev
```

Frontend:

```bat
cd frontend
npm run dev
```

Open:

```txt
http://localhost:5173
```

## Main Files

```txt
frontend/src/App.jsx        React UI
backend/src/server.js       Express API
backend/src/gemini.js       Gemini tool selection and answer formatting
backend/src/mcpClient.js    MCP client
backend/src/mcpServer.js    GitHub MCP server tools
```

## Key Idea

MCP does not replace APIs.

It wraps APIs as controlled tools that an LLM can choose and execute through a standard protocol.

```txt
Gemini decides what tool is needed.
MCP executes the tool.
GitHub provides the real data.
```
