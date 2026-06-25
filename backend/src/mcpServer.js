import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod/v4";

const GITHUB_API_BASE_URL = "https://api.github.com";

const server = new McpServer({
  name: "github-research-assistant-mcp",
  version: "1.0.0"
});

async function fetchFromGitHub(path, options = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "github-research-assistant-mcp",
    "X-GitHub-Api-Version": "2022-11-28",
    ...options.headers
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const response = await fetch(`${GITHUB_API_BASE_URL}${path}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`GitHub API error ${response.status}: ${errorText}`);
  }

  return response;
}

server.registerTool(
  "searchRepositories",
  {
    title: "Search GitHub Repositories",
    description: "Searches public GitHub repositories by query.",
    inputSchema: {
      query: z.string().min(1).describe("GitHub repository search query."),
      limit: z.number().min(1).max(10).optional().describe("Maximum results.")
    }
  },
  async ({ query, limit = 5 }) => {
    const searchParams = new URLSearchParams({
      q: query,
      sort: "stars",
      order: "desc",
      per_page: String(limit)
    });

    const response = await fetchFromGitHub(`/search/repositories?${searchParams}`);
    const data = await response.json();

    const repositories = data.items.map((repo) => ({
      name: repo.full_name,
      description: repo.description,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      language: repo.language,
      url: repo.html_url
    }));

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(repositories, null, 2)
        }
      ]
    };
  }
);

server.registerTool(
  "getRepositoryDetails",
  {
    title: "Get Repository Details",
    description: "Gets metadata for a public GitHub repository.",
    inputSchema: {
      owner: z.string().min(1).describe("Repository owner."),
      repo: z.string().min(1).describe("Repository name.")
    }
  },
  async ({ owner, repo }) => {
    const response = await fetchFromGitHub(`/repos/${owner}/${repo}`);
    const data = await response.json();

    const details = {
      name: data.full_name,
      description: data.description,
      stars: data.stargazers_count,
      forks: data.forks_count,
      watchers: data.watchers_count,
      openIssues: data.open_issues_count,
      defaultBranch: data.default_branch,
      language: data.language,
      topics: data.topics,
      license: data.license?.name ?? null,
      url: data.html_url
    };

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(details, null, 2)
        }
      ]
    };
  }
);

server.registerTool(
  "getRepositoryReadme",
  {
    title: "Get Repository README",
    description: "Gets the README text for a public GitHub repository.",
    inputSchema: {
      owner: z.string().min(1).describe("Repository owner."),
      repo: z.string().min(1).describe("Repository name.")
    }
  },
  async ({ owner, repo }) => {
    const response = await fetchFromGitHub(`/repos/${owner}/${repo}/readme`, {
      headers: {
        Accept: "application/vnd.github.raw"
      }
    });

    const readme = await response.text();

    return {
      content: [
        {
          type: "text",
          text: readme.slice(0, 8000)
        }
      ]
    };
  }
);

server.registerTool(
  "getOpenIssues",
  {
    title: "Get Open Issues",
    description: "Gets recent open issues for a public GitHub repository.",
    inputSchema: {
      owner: z.string().min(1).describe("Repository owner."),
      repo: z.string().min(1).describe("Repository name."),
      limit: z.number().min(1).max(10).optional().describe("Maximum issues.")
    }
  },
  async ({ owner, repo, limit = 5 }) => {
    const searchParams = new URLSearchParams({
      state: "open",
      per_page: String(limit)
    });

    const response = await fetchFromGitHub(
      `/repos/${owner}/${repo}/issues?${searchParams}`
    );
    const data = await response.json();

    const issues = data
      .filter((issue) => !issue.pull_request)
      .map((issue) => ({
        number: issue.number,
        title: issue.title,
        state: issue.state,
        comments: issue.comments,
        url: issue.html_url,
        createdAt: issue.created_at
      }));

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(issues, null, 2)
        }
      ]
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
