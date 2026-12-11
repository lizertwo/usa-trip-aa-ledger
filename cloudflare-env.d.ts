declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    LEDGER_MEMBER_EMAILS?: string;
    OPENAI_API_KEY?: string;
    ACCESS_TEAM_NAME?: string;
    ACCESS_AUD?: string;
  }
}
