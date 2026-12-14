# AgriPredict (core version)
## Run on Windows
1. Install Node.js 24 LTS from https://nodejs.org and VS Code.
2. Right-click the ZIP > Extract All. In VS Code: File > Open Folder > AgriPredict.
3. Terminal > New Terminal (PowerShell), then:

       Copy-Item .env.example .env
       npm.cmd install
       npm.cmd test
       npm.cmd start

4. Open http://localhost:3000. (Later, just double-click start-windows.bat.)

For the chatbot, put your key from console.anthropic.com (paid) after ANTHROPIC_API_KEY= in .env and restart.
No database setup is needed: SQLite creates agripredict.db.

## Test each feature
Register (8+ character password), fill from location, type N=90 P=42 K=43, Recommend, Show history, then ask a question with a leaf photo.

## Common errors
- "node is not recognized": reopen VS Code after installing Node.
- "Cannot find module": run npm.cmd install inside the AgriPredict folder.
- "EADDRINUSE": another copy is running; close that terminal.
- Login lost after refresh: log in again (the token is kept in memory).

## Limits
Scores come from a small public dataset, not field trials. Rainfall is the last 30 days; pH is a map estimate.
