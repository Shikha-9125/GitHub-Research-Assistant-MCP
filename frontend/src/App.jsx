import React, { useState } from "react";

const starterQuestions = [
  "Find popular React MCP repositories on GitHub.",
  "Summarize the README for modelcontextprotocol/servers.",
  "What are the details of facebook/react?",
  "Show open issues for vercel/next.js."
];

function renderAnswer(answer) {
  return answer.split(/(https?:\/\/[^\s]+)/g).map((part, index) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a key={`${part}-${index}`} href={part} target="_blank" rel="noreferrer">
          {part}
        </a>
      );
    }

    return part;
  });
}

function App() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("Your answer will appear here.");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!question.trim()) {
      setAnswer("Please type a question first.");
      return;
    }

    setIsLoading(true);
    setAnswer("Asking the backend...");

    try {
      const response = await fetch("http://localhost:4000/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ question })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Request failed.");
      }

      setAnswer(data.answer);
    } catch (error) {
      setAnswer(error.message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="assistant-panel">
        <div className="heading-group">
          <p className="eyebrow">GitHub Research MCP</p>
          <h1>Research GitHub repositories with MCP tools</h1>
        </div>

        <form className="question-form" onSubmit={handleSubmit}>
          <label htmlFor="question">Question</label>
          <div className="input-row">
            <input
              id="question"
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Search repos, inspect README files, or check issues"
            />
            <button type="submit" disabled={isLoading}>
              {isLoading ? "Asking..." : "Ask"}
            </button>
          </div>
        </form>

        <div className="starter-list" aria-label="Example questions">
          {starterQuestions.map((item) => (
            <button key={item} type="button" onClick={() => setQuestion(item)}>
              {item}
            </button>
          ))}
        </div>

        <section className="answer-area" aria-live="polite">
          <h2>Answer</h2>
          <pre>{renderAnswer(answer)}</pre>
        </section>
      </section>
    </main>
  );
}

export default App;
