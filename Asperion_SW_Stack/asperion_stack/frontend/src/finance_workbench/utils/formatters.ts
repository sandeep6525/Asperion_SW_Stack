export const fmt = (x: any): string => {
  if (x === null || x === undefined || x === '') return '—';
  if (typeof x === 'number') {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(x);
  }
  return String(x);
};

export const formatNumber = fmt;

export const fmtCur = (x: any): string => {
  if (x === null || x === undefined || x === '') return '—';
  const num = typeof x === 'number' ? x : parseFloat(x);
  if (isNaN(num)) return String(x);
  return (num < 0 ? '-₹ ' : '₹ ') + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Math.abs(num));
};

export const formatCurrency = fmtCur;

export const fmtShort = (x: any): string => {
  if (x === null || x === undefined) return '—';
  const num = typeof x === 'number' ? x : parseFloat(x);
  if (isNaN(num)) return String(x);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 10000000) return sign + '₹ ' + (abs / 10000000).toFixed(2) + ' Cr';
  if (abs >= 100000) return sign + '₹ ' + (abs / 100000).toFixed(2) + ' L';
  if (abs >= 1000) return sign + '₹ ' + (abs / 1000).toFixed(1) + ' k';
  return sign + '₹ ' + fmt(abs);
};

export const exportToCsv = (filename: string, rows: Record<string, any>[], headers?: Record<string, string>) => {
  if (!rows || !rows.length) return;
  const keys = headers ? Object.keys(headers) : Object.keys(rows[0]);
  const headerRow = keys.map(k => `"${(headers ? headers[k] : k).replace(/"/g, '""')}"`).join(',');
  const lines = [headerRow];

  rows.forEach(r => {
    const row = keys.map(k => {
      let val = r[k];
      if (val === null || val === undefined) val = '';
      else if (typeof val === 'object') val = JSON.stringify(val);
      return `"${String(val).replace(/"/g, '""')}"`;
    });
    lines.push(row.join(','));
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

