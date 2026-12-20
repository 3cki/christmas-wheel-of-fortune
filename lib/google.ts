import "server-only";

/**
 * Options for the Google Cloud clients. On Vercel there is no credentials
 * file, so the service account JSON can be given as GOOGLE_CREDENTIALS_JSON
 * (raw JSON or base64). Without it the clients fall back to Application
 * Default Credentials (GOOGLE_APPLICATION_CREDENTIALS) as before.
 */
export function googleClientOptions(): {
  credentials?: { client_email: string; private_key: string };
  projectId?: string;
} {
  const raw = process.env.GOOGLE_CREDENTIALS_JSON;
  if (!raw) return {};
  const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  const json = JSON.parse(text) as {
    client_email: string;
    private_key: string;
    project_id?: string;
  };
  return {
    credentials: { client_email: json.client_email, private_key: json.private_key },
    projectId: json.project_id,
  };
}
