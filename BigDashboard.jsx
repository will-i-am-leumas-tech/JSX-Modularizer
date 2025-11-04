import React, { useState, useMemo } from "react";

/**
 * BigDashboard
 * Props:
 *  - users: [{ id, name, title, avatar, online }]
 *  - sales: [{ id, product, price, qty, region }]
 *  - promos: [{ id, headline, subhead }]
 *  - stats: [{ id, label, value, delta }]
 *  - onSelect: (kind, payload) => void
 */
export default function BigDashboard({ users = [], sales = [], promos = [], stats = [], onSelect = () => {} }) {
  // Local state (safe: tool will avoid extracting JSX that contains hooks)
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("ALL");

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? users.filter(u => u.name.toLowerCase().includes(q)) : users;
  }, [users, query]);

  const filteredSales = useMemo(() => {
    const list = region === "ALL" ? sales : sales.filter(s => s.region === region);
    return list.slice(0, 100);
  }, [sales, region]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-6 py-4 flex items-center gap-4">
          <div className="text-xl font-bold tracking-tight">Leumas Admin – Big Dashboard</div>
          <div className="ml-auto flex items-center gap-3">
            <input
              aria-label="Search users"
              className="rounded-md bg-zinc-900 px-3 py-2 text-sm outline-none ring-1 ring-zinc-800 focus:ring-zinc-600"
              placeholder="Search users…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Filter region"
              className="rounded-md bg-zinc-900 px-3 py-2 text-sm outline-none ring-1 ring-zinc-800 focus:ring-zinc-600"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              <option value="ALL">All regions</option>
              <option value="NA">NA</option>
              <option value="EU">EU</option>
              <option value="APAC">APAC</option>
              <option value="LATAM">LATAM</option>
            </select>
          </div>
        </div>
      </header>

      {/* Promo banner row (repeated pattern, good extraction target) */}
      <section className="mx-auto max-w-7xl px-6 pt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {promos.slice(0, 6).map((p) => (
          <div
            key={p.id}
            className="group relative overflow-hidden rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900 to-zinc-950 p-5"
          >
            <div className="text-lg font-semibold leading-tight">{p.headline}</div>
            <div className="mt-2 text-sm text-zinc-400">{p.subhead}</div>
            <button
              className="mt-4 rounded-md bg-zinc-200 px-3 py-1.5 text-zinc-900 text-sm hover:bg-white"
              onClick={() => onSelect("promo", p)}
            >
              Learn more
            </button>
            <div className="pointer-events-none absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-zinc-800/40 group-hover:bg-zinc-700/40 transition-colors" />
          </div>
        ))}
        {promos.slice(6, 12).map((p) => (
          <div
            key={p.id + "-b"}
            className="group relative overflow-hidden rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900 to-zinc-950 p-5"
          >
            <div className="text-lg font-semibold leading-tight">{p.headline}</div>
            <div className="mt-2 text-sm text-zinc-400">{p.subhead}</div>
            <button
              className="mt-4 rounded-md bg-zinc-200 px-3 py-1.5 text-zinc-900 text-sm hover:bg-white"
              onClick={() => onSelect("promo", p)}
            >
              Learn more
            </button>
            <div className="pointer-events-none absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-zinc-800/40 group-hover:bg-zinc-700/40 transition-colors" />
          </div>
        ))}
      </section>

      {/* Stats tiles (repeated pattern, good extraction target) */}
      <section className="mx-auto max-w-7xl px-6 mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.id} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="text-xs uppercase tracking-wide text-zinc-400">{s.label}</div>
            <div className="mt-2 text-2xl font-semibold">{s.value}</div>
            <div className={`mt-1 text-xs ${s.delta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {s.delta >= 0 ? "+" : ""}
              {s.delta}% vs last wk
            </div>
          </div>
        ))}
        {stats.map((s, i) => (
          <div key={s.id + "-ghost-" + i} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="text-xs uppercase tracking-wide text-zinc-400">{s.label}</div>
            <div className="mt-2 text-2xl font-semibold">{s.value}</div>
            <div className={`mt-1 text-xs ${s.delta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {s.delta >= 0 ? "+" : ""}
              {s.delta}% vs last wk
            </div>
          </div>
        ))}
      </section>

      {/* Users grid (repeated card pattern, good extraction target) */}
      <section className="mx-auto max-w-7xl px-6 mt-10">
        <h2 className="text-lg font-semibold">Users</h2>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredUsers.slice(0, 32).map((u) => (
            <div
              key={u.id}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-center gap-3">
                <img
                  src={u.avatar}
                  alt=""
                  className="h-10 w-10 rounded-full border border-zinc-800 object-cover"
                />
                <div className="min-w-0">
                  <div className="truncate font-medium">{u.name}</div>
                  <div className="truncate text-sm text-zinc-400">{u.title}</div>
                </div>
                <div className={`ml-auto h-2 w-2 rounded-full ${u.online ? "bg-emerald-400" : "bg-zinc-600"}`} />
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  className="rounded-md bg-zinc-800 px-3 py-1.5 text-sm hover:bg-zinc-700"
                  onClick={() => onSelect("user:view", u)}
                >
                  View
                </button>
                <button
                  className="rounded-md bg-zinc-200 px-3 py-1.5 text-sm text-zinc-900 hover:bg-white"
                  onClick={() => onSelect("user:message", u)}
                >
                  Message
                </button>
              </div>
            </div>
          ))}
          {filteredUsers.slice(32, 64).map((u) => (
            <div
              key={u.id + "-b"}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-center gap-3">
                <img
                  src={u.avatar}
                  alt=""
                  className="h-10 w-10 rounded-full border border-zinc-800 object-cover"
                />
                <div className="min-w-0">
                  <div className="truncate font-medium">{u.name}</div>
                  <div className="truncate text-sm text-zinc-400">{u.title}</div>
                </div>
                <div className={`ml-auto h-2 w-2 rounded-full ${u.online ? "bg-emerald-400" : "bg-zinc-600"}`} />
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  className="rounded-md bg-zinc-800 px-3 py-1.5 text-sm hover:bg-zinc-700"
                  onClick={() => onSelect("user:view", u)}
                >
                  View
                </button>
                <button
                  className="rounded-md bg-zinc-200 px-3 py-1.5 text-sm text-zinc-900 hover:bg-white"
                  onClick={() => onSelect("user:message", u)}
                >
                  Message
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sales table (row structure repeated, good extraction target) */}
      <section className="mx-auto max-w-7xl px-6 mt-10 pb-16">
        <h2 className="text-lg font-semibold">Recent Sales</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-800">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-900">
              <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:text-left [&>th]:font-medium [&>th]:text-zinc-300">
                <th>Product</th>
                <th>Region</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Total</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {filteredSales.slice(0, 50).map((s) => (
                <tr key={s.id} className="[&>td]:px-4 [&>td]:py-3">
                  <td className="font-medium">{s.product}</td>
                  <td className="text-zinc-400">{s.region}</td>
                  <td>{s.qty}</td>
                  <td>${s.price.toFixed(2)}</td>
                  <td className="font-semibold">${(s.price * s.qty).toFixed(2)}</td>
                  <td className="text-right">
                    <button
                      className="rounded-md bg-zinc-800 px-3 py-1.5 text-xs hover:bg-zinc-700"
                      onClick={() => onSelect("sale:view", s)}
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
              {filteredSales.slice(50, 100).map((s) => (
                <tr key={s.id + "-b"} className="[&>td]:px-4 [&>td]:py-3">
                  <td className="font-medium">{s.product}</td>
                  <td className="text-zinc-400">{s.region}</td>
                  <td>{s.qty}</td>
                  <td>${s.price.toFixed(2)}</td>
                  <td className="font-semibold">${(s.price * s.qty).toFixed(2)}</td>
                  <td className="text-right">
                    <button
                      className="rounded-md bg-zinc-800 px-3 py-1.5 text-xs hover:bg-zinc-700"
                      onClick={() => onSelect("sale:view", s)}
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
