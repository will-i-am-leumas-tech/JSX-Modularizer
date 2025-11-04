import SalesRow from "./components/SalesRow.jsx";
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
export default function BigDashboard({
  users = [],
  sales = [],
  promos = [],
  stats = [],
  onSelect = () => {},
}) {
  // Local state (safe: tool will avoid extracting JSX that contains hooks)
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("ALL");
  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users;
  }, [users, query]);
  const filteredSales = useMemo(() => {
    const list =
      region === "ALL" ? sales : sales.filter((s) => s.region === region);
    return list.slice(0, 100);
  }, [sales, region]);
  return <SalesRow />;
}
