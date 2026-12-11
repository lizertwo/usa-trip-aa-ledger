"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { groups, members, settle, type Currency, type Expense } from "../lib/ledger";

const api = "/api/ledger";
const money = (cents: number, currency: Currency) => new Intl.NumberFormat("en-US", {
  style: "currency", currency,
}).format(cents / 100);

async function call<T>(form?: FormData) {
  const response = await fetch(api, form ? {
    method: "POST", body: form, headers: { "X-Ledger-Action": "1" },
  } : { cache: "no-store" });
  const payload = await response.json();
  if (!response.ok) throw new Error((payload as { error?: string } | null)?.error || "连接失败，请重试。");
  return payload as T;
}

async function preparePhoto(file: File) {
  if (file.size <= 1_000_000 && ["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("照片处理失败。");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  for (const quality of [0.84, 0.65, 0.45]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= 1_000_000) return new File([blob], "receipt.jpg", { type: blob.type });
  }
  throw new Error("照片过大。");
}

export default function Ledger() {
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [sync, setSync] = useState("正在连接…");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [editing, setEditing] = useState<Expense | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [draftId, setDraftId] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const loadSequence = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++loadSequence.current;
    try {
      const data = await call<Expense[]>();
      if (sequence !== loadSequence.current) return;
      setExpenses(data);
      setSync("已同步");
    } catch (error) {
      if (sequence === loadSequence.current) setSync((error as Error).message);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 5000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  const summary = settle(expenses ?? [], currency);
  function open(item: Expense | null) {
    setEditing(item);
    setDraftId(item?.id ?? crypto.randomUUID());
    setNotice("");
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ?? "save";
    if (action === "delete" && !window.confirm("删除这笔账单及其照片？")) return;
    setBusy(true);
    setNotice("");
    try {
      const file = data.get("photo");
      if (action !== "delete" && file instanceof File && file.size) {
        try { data.set("photo", await preparePhoto(file)); }
        catch { throw new Error("无法处理这张照片。请尝试 JPG、PNG 或 WebP。"); }
      } else {
        data.delete("photo");
      }
      data.set("action", action);
      data.set("id", draftId);
      data.set("revision", String(editing?.revision ?? 0));
      const result = await call<{ amount?: string | null; currency?: Currency | null }>(data);
      if (action === "identify") {
        const amount = form.querySelector<HTMLInputElement>('input[name="amount"]');
        const receiptCurrency = form.querySelector('select[name="currency"]');
        if (result.amount && amount) amount.value = result.amount;
        if (result.currency && receiptCurrency instanceof HTMLSelectElement) receiptCurrency.value = result.currency;
        setNotice(result.amount ? "已填入识别金额，请核对金额和币种后保存。" : "未识别出总金额，请手动填写。");
      } else {
        dialog.current?.close();
        if (action === "save") setCurrency(data.get("currency") as Currency);
        await refresh();
      }
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const visible = expenses?.filter(item => item.currency === currency) ?? [];
  return <main>
    <header>
      <div><span className="tag">LZE · RJX · FYN · MKX · MSH</span><h1>🇺🇸 USA Trip <span>— AA 实时账本</span></h1></div>
      <button onClick={() => open(null)} disabled={!expenses}>＋ 新增账单</button>
    </header>
    <div className="toolbar">
      <div className="switcher" role="group" aria-label="结算币种">
        {(["USD", "CNY"] as const).map(code => <button key={code} aria-pressed={currency === code} onClick={() => setCurrency(code)}>{code === "USD" ? "美元 USD" : "人民币 CNY"}</button>)}
      </div>
      <button className="quiet" onClick={refresh}>{sync} · 刷新</button>
    </div>
    {expenses && <>
      <div className="columns">
        <section className="panel">
          <h2>消费记录</h2><p className="total">{money(summary.total, currency)}</p>
          {visible.length === 0 && <p className="muted">这个币种还没有账单。</p>}
          <ul className="records">{visible.map(item => <li key={item.id}>
            <div><strong>{item.title}</strong><div className="muted">{item.day} · {item.segment} · {item.payer}{item.provisional ? " 暂定垫付" : " 垫付"}</div>
              <div className="muted">{groups[item.segment].length} 人 AA · {groups[item.segment].join(" / ")}{item.cents % groups[item.segment].length === 0 ? " · 人均 " + money(item.cents / groups[item.segment].length, currency) : ""}</div>
              {Boolean(item.hasPhoto) && <a target="_blank" rel="noreferrer" href={api + "?photo=" + encodeURIComponent(item.id)}>查看照片</a>}
            </div>
            <div className="recordActions"><strong>{money(item.cents, currency)}</strong><button className="quiet" onClick={() => open(item)}>编辑</button></div>
          </li>)}</ul>
        </section>
        <section className="panel">
          <h2>最终转账</h2>
          {summary.transfers.length === 0 ? <p className="muted">当前无需转账。</p> :
            <ul className="transfers">{summary.transfers.map(t => <li key={t.from + t.to}><span>{t.from} 付给 {t.to}</span><strong>{money(t.cents, currency)}</strong></li>)}</ul>}
          <h2>成员明细</h2>
          <table><thead><tr><th>成员</th><th>已垫付</th><th>应分摊</th><th>净应付 / 应收</th></tr></thead>
            <tbody>{summary.rows.map(row => <tr key={row.member}><th scope="row">{row.member}</th><td>{money(row.paid, currency)}</td><td>{money(row.share, currency)}</td><td>{row.net ? (row.net < 0 ? "付 " : "收 ") : ""}{money(Math.abs(row.net), currency)}</td></tr>)}</tbody>
          </table>
          <p className="muted">分摊有余分时，按分组成员顺序逐人补 0.01。</p>
        </section>
      </div>
    </>}
    <dialog ref={dialog} onCancel={event => { if (busy) event.preventDefault(); }}>
      <form key={draftId} onSubmit={submit}>
        <h2>{editing ? "编辑账单" : "新增账单"}</h2>
        <fieldset disabled={busy}>
          <button type="submit" value="save" hidden aria-hidden="true" tabIndex={-1}>保存</button>
          <label>消费名称<input name="title" required maxLength={120} defaultValue={editing?.title} /></label>
          <div className="fields">
            <label>日期<input name="day" type="date" required defaultValue={editing?.day ?? new Date().toLocaleDateString("en-CA", {timeZone:"America/New_York"})} /></label>
            <label>AA 分组<select name="segment" defaultValue={editing?.segment ?? "Orlando"}>
              {Object.entries(groups).map(([group, people]) => <option key={group} value={group}>{group}（{people.join(" / ")}）</option>)}
            </select></label>
            <label>币种<select name="currency" defaultValue={editing?.currency ?? currency}><option>USD</option><option>CNY</option></select></label>
            <label>金额<input name="amount" inputMode="decimal" pattern="[0-9]{1,7}([.][0-9]{1,2})?" required defaultValue={editing ? (editing.cents / 100).toFixed(2) : ""} /></label>
            <label>垫付人<select name="payer" defaultValue={editing?.payer ?? "LZE"}>{members.map(person => <option key={person}>{person}</option>)}</select></label>
            <label className="check"><input name="provisional" type="checkbox" defaultChecked={Boolean(editing?.provisional)} /> 暂定垫付</label>
          </div>
          <label>账单照片<input name="photo" type="file" accept="image/*" /></label>
          <p className="muted">点击识别会将所选照片发送给 AI。保存前可核对并修改金额。</p>
          <button className="secondary" type="submit" value="identify" formNoValidate>AI 识别金额</button>
          <p role="status">{notice}</p>
          <div className="formActions">
            {editing && <button className="danger" type="submit" value="delete" formNoValidate>删除</button>}
            <button className="secondary" type="button" onClick={() => dialog.current?.close()}>取消</button>
            <button type="submit" value="save">保存账单</button>
          </div>
        </fieldset>
        {busy && <p role="status">处理中…</p>}
      </form>
    </dialog>
  </main>;
}
