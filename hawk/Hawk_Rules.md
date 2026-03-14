# HAWK — Agent Rules File

## What We Are Building
Hawk is a macOS menu bar app that monitors AI coding agents 
(Claude Code, Cursor, Devin) running on the user's machine.
It shows what processes they've spawned, how much CPU/RAM 
they're using, and what files they've touched. It can kill 
runaway processes automatically.

## Tech Stack — DO NOT deviate from this
- Runtime: Node.js (v18+)
- UI: Electron + React (single window, menu bar app)
- Process monitoring: Node.js child_process calling `ps` 
  and `lsof` shell commands
- File monitoring: chokidar library
- Database: better-sqlite3 (local SQLite, no cloud)
- Styling: Tailwind CSS
- Platform: macOS Apple Silicon ONLY for now

## Known Target Processes to Monitor
When looking for AI agent processes, scan for these 
process names: claude, cursor, node (when parent is 
cursor or claude), python (when parent is an agent), 
devin, opendevin

## Rules
1. Always write working code. No placeholders, no TODOs.
2. Keep every file under 300 lines. Split if needed.
3. Never use cloud APIs or send data anywhere.n
4. All data stays in a local SQLite file at ~/hawk.db
5. Ask no clarifying questions. Make reasonable decisions 
   and build.
6. After each feature, tell me exactly how to run/test it.
