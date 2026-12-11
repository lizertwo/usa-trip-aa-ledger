import { requireChatGPTUser } from "./chatgpt-auth";
import { isLedgerMember } from "./ledger-access";
import Ledger from "./ledger-client";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireChatGPTUser("/");
  if (!await isLedgerMember()) {
    return <main><h1>仅限账本成员访问</h1><p>请使用获邀的 ChatGPT 账号登录。</p></main>;
  }
  return <Ledger />;
}
