import { isLedgerMember } from "./ledger-access";
import Ledger from "./ledger-client";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (!await isLedgerMember()) {
    return <main><h1>仅限账本成员访问</h1><p>请通过 Cloudflare Access 使用获邀的邮箱登录。</p></main>;
  }
  return <Ledger />;
}
