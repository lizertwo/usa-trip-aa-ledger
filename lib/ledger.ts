export const members = ["LZE", "RJX", "FYN", "MKX", "MSH"] as const;
export type Member = typeof members[number];
export const groups = {
  Orlando: ["LZE", "RJX", "FYN"],
  "Los Angeles": members,
  "Joshua Tree": ["LZE", "RJX", "MKX", "MSH"],
  "返程日": ["LZE", "MKX"],
} as const;
export type Segment = keyof typeof groups;
export type Currency = "USD" | "CNY";
export type Expense = {
  id: string; title: string; day: string; segment: Segment; payer: Member;
  currency: Currency; cents: number; provisional: number; revision: number; hasPhoto: number;
};

export function amountInCents(value: string) {
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(value)) return 0;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function settle(expenses: Expense[], currency: Currency) {
  const rows = members.map(member => ({ member, paid: 0, share: 0, net: 0 }));
  let total = 0;
  for (const expense of expenses.filter(item => item.currency === currency)) {
    total += expense.cents;
    const group: readonly Member[] = groups[expense.segment];
    const base = Math.floor(expense.cents / group.length);
    const remainder = expense.cents % group.length;
    for (const row of rows) {
      if (row.member === expense.payer) row.paid += expense.cents;
      const index = group.indexOf(row.member);
      if (index >= 0) row.share += base + Number(index < remainder);
    }
  }
  for (const row of rows) row.net = row.paid - row.share;
  const debtors = rows.filter(row => row.net < 0).map(row => ({ member: row.member, left: -row.net }));
  const creditors = rows.filter(row => row.net > 0).map(row => ({ member: row.member, left: row.net }));
  const transfers = [];
  for (const debtor of debtors) {
    for (const creditor of creditors) {
      const cents = Math.min(debtor.left, creditor.left);
      if (cents === 0) continue;
      transfers.push({ from: debtor.member, to: creditor.member, cents });
      debtor.left -= cents;
      creditor.left -= cents;
    }
  }
  return { total, rows, transfers };
}
