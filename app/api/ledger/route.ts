import { env } from "cloudflare:workers";
import { amountInCents, groups, members, type Segment } from "../../../lib/ledger";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers });
const failure = (error: string, status: number) => json({ error }, status);
const columns = "id,title,day,segment,payer,currency,cents,provisional,revision,mime IS NOT NULL AS hasPhoto";
const receiptTypes = ["image/jpeg", "image/png", "image/webp"];
const maxPhotoSize = 1_000_000;

export async function GET(request: Request) {
  const db = env.DB;
  if (!db) return failure("账本数据库尚未连接。", 503);
  const photoId = new URL(request.url).searchParams.get("photo");
  if (photoId) {
    const item = await db.prepare("SELECT mime,photo FROM expenses WHERE id=? AND deleted=0 AND photo IS NOT NULL")
      .bind(photoId).first<{ mime: string; photo: number[] }>();
    if (!item) return failure("照片不存在。", 404);
    return new Response(new Uint8Array(item.photo), { headers: { ...headers, "Content-Type": item.mime } });
  }
  const data = await db.prepare(`SELECT ${columns} FROM expenses WHERE deleted=0 ORDER BY day DESC,id`).all();
  return json(data.results);
}

export async function POST(request: Request) {
  if (request.headers.get("X-Ledger-Action") !== "1") return failure("请求无效。", 403);
  const db = env.DB;
  if (!db) return failure("账本数据库尚未连接。", 503);
  if (Number(request.headers.get("Content-Length")) > maxPhotoSize + 16_384) {
    return failure("照片超过上传大小限制。", 413);
  }
  let form: FormData;
  try { form = await request.formData(); }
  catch { return failure("无法读取上传内容。", 400); }
  const file = form.get("photo");
  const photo = file instanceof File && file.size > 0 ? file : null;
  if (photo && (photo.size > maxPhotoSize || !receiptTypes.includes(photo.type))) {
    return failure("请上传 1 MB 以内的 JPG、PNG 或 WebP。", 400);
  }
  const action = form.get("action");
  if (action !== "save" && action !== "delete") return failure("请求无效。", 400);
  const id = String(form.get("id") ?? "");
  const revision = Number(form.get("revision"));
  if (!/^[a-z0-9-]{1,64}$/.test(id) || !Number.isSafeInteger(revision) || revision < 0) {
    return failure("账单编号或版本无效。", 400);
  }
  if (action === "delete") {
    const result = await db.prepare("UPDATE expenses SET deleted=1,photo=NULL,mime=NULL,revision=revision+1 WHERE id=? AND revision=? AND deleted=0")
      .bind(id, revision).run();
    return result.meta.changes ? json({ ok: true }) : failure("这笔账单已有更新，请刷新后重试。", 409);
  }
  const title = String(form.get("title") ?? "").trim();
  const day = String(form.get("day") ?? "");
  const segment = String(form.get("segment") ?? "") as Segment;
  const payer = String(form.get("payer") ?? "");
  const currency = form.get("currency");
  const cents = amountInCents(String(form.get("amount") ?? ""));
  if (!title || title.length > 120 || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10) !== day ||
      !Object.hasOwn(groups, segment) || !(members as readonly string[]).includes(payer) ||
      (currency !== "USD" && currency !== "CNY") || !cents) {
    return failure("请检查账单名称、日期、分组、垫付人和金额。", 400);
  }
  const values = [title, day, segment, payer, currency, cents, Number(form.get("provisional") === "on")];
  const mime = photo?.type ?? null;
  const bytes = photo ? await photo.arrayBuffer() : null;
  const result = revision === 0
    ? await db.prepare(`INSERT OR IGNORE INTO expenses
      (title,day,segment,payer,currency,cents,provisional,mime,photo,id,revision) VALUES (?,?,?,?,?,?,?,?,?,?,1)`)
      .bind(...values, mime, bytes, id).run()
    : await db.prepare(`UPDATE expenses SET title=?,day=?,segment=?,payer=?,currency=?,cents=?,provisional=?,
      mime=COALESCE(?,mime),photo=COALESCE(?,photo),revision=revision+1 WHERE id=? AND revision=? AND deleted=0`)
      .bind(...values, mime, bytes, id, revision).run();
  if (result.meta.changes || (revision === 0 && await db.prepare("SELECT id FROM expenses WHERE id=? AND deleted=0").bind(id).first())) {
    return json({ ok: true });
  }
  return failure("这笔账单已有更新，请刷新后重试。", 409);
}
