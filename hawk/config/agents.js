/**
 * Centralized agent/tool name registry for Hawk.
 * Every file that needs to identify or label agents imports from here.
 */

// Substrings matched against process name AND full command path (case-insensitive).
// Grouped by category for readability.
const AGENT_NAMES = [
  // --- IDEs & Editors ---
  "visual studio code", "code helper", "yes",
  "intellij", "idea",
  "pycharm",
  "eclipse",
  "webstorm",
  "android studio", "studio64",
  "vim",
  "nvim", "neovim",
  "sublime_text", "sublime text", "subl",
  "zed",
  "cursor",
  "windsurf",
  // --- AI Coding Agents ---
  "copilot",
  "claude",
  "amazon-q", "amazon q",
  "jetbrains-ai", "jetbrains ai",
  "tabnine",
  "gemini",
  "aider",
  "cline",
  "codex",
  "chatgpt",
  "qodo",
  "devin", "opendevin",
  "continue",
  "replit",
  "playcode",
  "lovable",
  "roo code", "roocode", "roo-code",
  "opencode",
  "openclaw",
  "goose",
  "kilo code", "kilocode", "kilo-code",
  "antigravity",
  // --- DevOps & Platforms ---
  "docker",
  "github desktop",
  "gitlab",
  "bitbucket",
  // --- Online builders ---
  "builder.io",
];

// Child runtimes — matched only if their parent is one of the agents above.
const CHILD_NAMES = ["node", "python", "ruby", "java", "go", "deno", "bun"];

/**
 * Map a process name or command to a friendly display label.
 */
function agentDisplayName(name, command) {
  const lower = ((name || "") + " " + (command || "")).toLowerCase();
  if (lower.includes("cursor")) return "Cursor";
  if (lower.includes("windsurf")) return "Windsurf";
  if (lower.includes("visual studio code") || lower.includes("code helper")) return "VS Code";
  if (lower.includes("intellij") || lower.includes("idea")) return "IntelliJ IDEA";
  if (lower.includes("pycharm")) return "PyCharm";
  if (lower.includes("webstorm")) return "WebStorm";
  if (lower.includes("eclipse")) return "Eclipse";
  if (lower.includes("android studio") || lower.includes("studio64")) return "Android Studio";
  if (lower.includes("nvim") || lower.includes("neovim")) return "Neovim";
  if (lower.includes("vim")) return "Vim";
  if (lower.includes("sublime")) return "Sublime Text";
  if (lower.includes("zed")) return "Zed";
  if (lower.includes("copilot")) return "GitHub Copilot";
  if (lower.includes("claude")) return "Claude";
  if (lower.includes("amazon-q") || lower.includes("amazon q")) return "Amazon Q";
  if (lower.includes("tabnine")) return "Tabnine";
  if (lower.includes("gemini")) return "Gemini";
  if (lower.includes("antigravity")) return "Antigravity";
  if (lower.includes("aider")) return "Aider";
  if (lower.includes("cline")) return "Cline";
  if (lower.includes("codex")) return "Codex";
  if (lower.includes("chatgpt")) return "ChatGPT";
  if (lower.includes("qodo")) return "Qodo";
  if (lower.includes("opendevin")) return "OpenDevin";
  if (lower.includes("devin")) return "Devin";
  if (lower.includes("continue")) return "Continue.dev";
  if (lower.includes("replit")) return "Replit";
  if (lower.includes("playcode")) return "PlayCode";
  if (lower.includes("lovable")) return "Lovable";
  if (lower.includes("roo")) return "Roo Code";
  if (lower.includes("opencode")) return "OpenCode";
  if (lower.includes("openclaw")) return "OpenClaw";
  if (lower.includes("goose")) return "Goose";
  if (lower.includes("kilo")) return "Kilo Code";
  if (lower.includes("docker")) return "Docker";
  if (lower.includes("github")) return "GitHub";
  if (lower.includes("gitlab")) return "GitLab";
  if (lower.includes("bitbucket")) return "Bitbucket";
  if (lower.includes("builder.io")) return "Builder.io";
  if (lower.includes("jetbrains")) return "JetBrains AI";
  return name || "Unknown";
}

module.exports = { AGENT_NAMES, CHILD_NAMES, agentDisplayName };
