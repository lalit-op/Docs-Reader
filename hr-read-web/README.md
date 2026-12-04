# HR Read Workspace

The website opens the existing multi-format file reader and includes a document editor, a one-sheet spreadsheet editor, and a presentation editor. Documents export as HTML or print to PDF, sheets export as XLSX or CSV, and presentations export as PPTX or an editable HR project.

Run `npm run dev` with Node.js 24. The development server gives the local browser a mock account and uses a disposable in-memory database. For a deployment build, run `npm run build`. The resulting Cloudflare Worker expects a D1 binding called `DB` and Sites-issued visitor identity. Apply the SQL migration in `drizzle` before serving cloud project requests.

The website stores the owner, project membership, current content, and revision in D1. Git tracks website code. Device-local drafts and pending cloud saves are kept in the browser. Every shared write checks the caller’s membership and project revision. When versions conflict, the newer cloud version is preserved and the other editor can copy their draft or reload. Editors see saved updates when the project is idle.

To share a project, first give the teammate access to the private website in the hosting controls, then add their sign-in email in the project’s Share dialog and send the link. The dialog does not send email. Current collaboration synchronizes saved revisions. Simultaneous cursors and automatic merge are outside this version.
