type Row = { key: string; text: string; category: string };

// Keep every original progress key. Personal entries stay independent.
export function uniqueChecklist(rows: Row[]) {
    const normalize = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();
    const byLabel = new Map<string, Row & { keys: string[] }>();
    for (const row of rows) {
        const id = JSON.stringify([normalize(row.category), normalize(row.text)]);
        const existing = byLabel.get(id);
        if (existing) existing.keys.push(row.key);
        else if (row.text.trim()) byLabel.set(id, { ...row, keys: [row.key] });
    }
    return [...byLabel.values()];
}
