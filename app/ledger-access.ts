import { env } from "cloudflare:workers";
import { getChatGPTUser } from "./chatgpt-auth";

export async function isLedgerMember() {
  const user = await getChatGPTUser();
  const email = user?.email.trim().toLowerCase();
  if (!email) return false;
  return (env.LEDGER_MEMBER_EMAILS ?? "").split(",")
    .some(memberEmail => memberEmail.trim().toLowerCase() === email);
}
