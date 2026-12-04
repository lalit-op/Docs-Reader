CREATE TABLE projects (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('document','sheet','slides')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX projects_owner ON projects(owner_id, updated_at);
--> statement-breakpoint
CREATE TABLE project_members (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  PRIMARY KEY(project_id,email)
);
--> statement-breakpoint
CREATE INDEX project_members_email ON project_members(email,project_id);
