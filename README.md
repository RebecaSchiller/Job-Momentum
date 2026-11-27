# Job Momentum

A job application tracker in the Momentum family. Static web app plus a Google Sheet you own, connected through Apps Script. No API key, no server.

## Files

- `index.html`: the app
- `setup.html`: setup guide with the Apps Script embedded for copying
- `apps-script/Code.gs` and `appsscript.json`: the backend
- `manifest.json`, `sw.js`, icons: installable app

## Publish

Push this folder to a new GitHub repo and turn on Pages (Settings, Pages, deploy from `main`, root). All paths are relative, so it works at a custom domain or at `username.github.io/repo-name/`.

## Sheet columns (tab: Jobs)

A ID, B Company, C Job Title, D Status, E Date Applied, F Apply Link, G Hiring Manager, H Hiring Manager LinkedIn, I Connect With, J Job Description, K Notes, L Added At.

Add future columns at the end. To add a status, add it to `STATUSES` in both `Code.gs` and `index.html`, and to `STATUS_STYLE` for its color.

## Notes on how it works

- All requests are GET, like Network Momentum. A GET URL cannot carry a full job description, so the description and notes are sent in 1,200 character pieces and reassembled in the sheet.
- Every write sends the row ID and the script checks it, so an edit can never land on the wrong row if the sheet was sorted by hand.
- Cells are stored as plain text, so a posting that starts with `=` or `+` is not read as a formula.
- Follow-up badges: Applied for 7+ days is amber, 14+ days is red. Change `FOLLOW_WARN_DAYS` and `FOLLOW_ALERT_DAYS` in `index.html`.
