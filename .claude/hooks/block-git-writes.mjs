#!/usr/bin/env node
// PreToolUse hook: commits belong to Davi (CLAUDE.md, spec 9.4).
// Blocks git commands that change the index, history or branch; read-only git passes.

const BLOCKED = new Set([
  "add",
  "am",
  "checkout",
  "cherry-pick",
  "clean",
  "commit",
  "merge",
  "mv",
  "pull",
  "push",
  "rebase",
  "reset",
  "restore",
  "revert",
  "rm",
  "stash",
  "switch",
  "tag",
  "worktree",
]);

// `git branch` only lists unless it gets a name or a write flag.
const BRANCH_READ_FLAGS = new Set([
  "-a",
  "--all",
  "-r",
  "--remotes",
  "-l",
  "--list",
  "-v",
  "-vv",
  "--verbose",
  "--show-current",
  "--contains",
  "--merged",
  "--no-merged",
  "--no-color",
  "--color",
]);

// Global options that take a separate value: `git -C dir commit`.
const GLOBAL_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);

function findViolation(command) {
  const segments = command.split(/&&|\|\||[;|\n]|\$\(|`/);
  for (const segment of segments) {
    const tokens = segment.trim().split(/\s+/).filter(Boolean);
    const gitIndex = tokens.findIndex((t) => t === "git" || t.endsWith("/git"));
    if (gitIndex === -1) continue;

    let i = gitIndex + 1;
    while (i < tokens.length && tokens[i].startsWith("-")) {
      i += GLOBAL_WITH_VALUE.has(tokens[i]) ? 2 : 1;
    }
    const sub = tokens[i];
    if (!sub) continue;

    if (BLOCKED.has(sub)) return `git ${sub}`;
    if (sub === "branch") {
      const args = tokens.slice(i + 1);
      if (args.some((a) => !BRANCH_READ_FLAGS.has(a))) return "git branch (write)";
    }
  }
  return null;
}

let input = "";
process.stdin.on("data", (chunk) => {
  input += chunk;
});
process.stdin.on("end", () => {
  let command = "";
  try {
    command = JSON.parse(input).tool_input?.command ?? "";
  } catch {
    process.exit(0);
  }
  const violation = findViolation(command);
  if (!violation) process.exit(0);
  process.stderr.write(
    `Bloqueado: ${violation}. Commits e branches são do Davi (CLAUDE.md, spec 9.4). ` +
      "Deixe as mudanças no working tree e entregue a mensagem de commit sugerida.\n",
  );
  process.exit(2);
});
