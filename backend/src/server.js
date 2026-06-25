import express from "express";
import { chooseGitHubTool, generateGitHubAnswer } from "./gemini.js";
import { callMcpTool } from "./mcpClient.js";

const app = express();
const PORT = 4000;

app.use(express.json());

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "GitHub Research Assistant MCP backend"
  });
});

app.post("/ask", async (req, res) => {
  try {
    const { question } = req.body;

    if (!question?.trim()) {
      res.status(400).json({
        error: "Question is required."
      });
      return;
    }

    const { toolName, arguments: toolArguments } = await chooseGitHubTool(question);

    if (toolName === "noTool") {
      res.json({
        answer:
          "I can help with GitHub repository research. Try asking me to search repositories, summarize a repo README, get repo details, or list open issues.",
        question,
        toolUsed: "noTool",
        toolArguments: {},
        toolResult: null
      });
      return;
    }

    const toolResult = await callMcpTool(toolName, toolArguments);
    const answer = await generateGitHubAnswer(
      question,
      toolName,
      toolArguments,
      toolResult
    );

    res.json({
      answer,
      question,
      toolUsed: toolName,
      toolArguments,
      toolResult
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Something went wrong while calling the MCP tool."
    });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
});
