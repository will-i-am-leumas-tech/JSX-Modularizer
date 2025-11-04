import React, { useState } from 'react';

export default function BigList({ items, onPick }) {
  const [q, setQ] = useState('');
  const filtered = items.filter(x => x.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="wrap">
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search" />
      <div className="grid">
        {filtered.map((x, i) => (
          <div className="card" key={x.id}>
            <h3>{x.title}</h3>
            <p>{x.subtitle}</p>
            <button onClick={() => onPick(x)}>Pick</button>
          </div>
        ))}
        {filtered.map((x, i) => (
          <div className="card" key={x.id + '-b'}>
            <h3>{x.title}</h3>
            <p>{x.subtitle}</p>
            <button onClick={() => onPick(x)}>Pick</button>
          </div>
        ))}
      </div>
    </div>
  );
}
