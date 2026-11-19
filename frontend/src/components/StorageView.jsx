import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function StorageView({ nightMode }) {
  const [items, setItems] = useState({});
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  const loadStorage = async () => {
    try {
      const res = await api.listStorage();
      setItems(res.items || {});
    } catch (e) {
      console.warn('Storage fetch failed', e);
    }
  };

  useEffect(() => {
    loadStorage();
  }, []);

  const handleSet = async (e) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;

    try {
      await api.setStorageKey(newKey.trim(), newValue.trim());
      setStatusMsg(`Stored '${newKey.trim()}' successfully.`);
      setNewKey('');
      setNewValue('');
      loadStorage();
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    }
  };

  const handleDelete = async (key) => {
    try {
      await api.deleteStorageKey(key);
      loadStorage();
    } catch (err) {
      console.error(err);
    }
  };

  const keys = Object.keys(items);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Set Key-Value Form */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '10px', letterSpacing: '1px' }}>
          SQLITE PERSISTENT KEY-VALUE STORE
        </div>
        <form onSubmit={handleSet} style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: '10px' }}>
          <input
            type="text"
            className="hud-input"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="Key (e.g. 'flight_protocol')"
          />
          <input
            type="text"
            className="hud-input"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Value (e.g. 'Suborbital Trajectory Theta-9')"
          />
          <button type="submit" className="hud-btn hud-btn-primary">
            + SAVE ENTRY
          </button>
        </form>

        {statusMsg && (
          <div style={{ marginTop: '10px', fontSize: '12px', color: brightColor }}>
            ℹ️ {statusMsg}
          </div>
        )}
      </div>

      {/* Stored Records Table */}
      <div className="hud-panel" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontSize: '12px', fontWeight: '700', color: brightColor, letterSpacing: '1px' }}>
            STORED SYSTEM RECORDS ({keys.length})
          </span>
          <button onClick={loadStorage} className="hud-btn" style={{ padding: '4px 10px', fontSize: '10px' }}>
            🔄 REFRESH
          </button>
        </div>

        {keys.length === 0 ? (
          <p style={{ color: 'var(--jarvis-muted)', fontSize: '12px' }}>No records in persistent storage.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--jarvis-border)', color: 'var(--jarvis-muted)', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>KEY</th>
                  <th style={{ padding: '8px' }}>VALUE</th>
                  <th style={{ padding: '8px' }}>UPDATED</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k} style={{ borderBottom: '1px solid rgba(0,229,255,0.1)' }}>
                    <td className="mono" style={{ padding: '8px', color: brightColor, fontWeight: '700' }}>{k}</td>
                    <td style={{ padding: '8px', color: 'var(--jarvis-text)' }}>{items[k].value}</td>
                    <td className="mono" style={{ padding: '8px', color: 'var(--jarvis-muted)', fontSize: '11px' }}>
                      {items[k].updated_at?.slice(0, 19)}
                    </td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>
                      <button
                        onClick={() => handleDelete(k)}
                        className="hud-btn"
                        style={{
                          padding: '4px 8px',
                          fontSize: '10px',
                          color: 'var(--jarvis-red)',
                          borderColor: 'rgba(255,42,42,0.4)',
                        }}
                      >
                        DELETE
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
