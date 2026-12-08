import axios from 'axios';

/**
 * Fetch a protected /api/v1/* file or HTML report with the Bearer token
 * and either trigger a file download or open it in a new tab.
 */
export async function downloadWithAuth(
  url: string,
  filename?: string,
  openInNewTab = false
): Promise<void> {
  const response = await axios.get(url, { responseType: 'blob' });
  const contentType = String(response.headers['content-type'] || 'application/octet-stream');
  const blob = new Blob([response.data], { type: contentType });
  const objectUrl = window.URL.createObjectURL(blob);

  if (openInNewTab) {
    window.open(objectUrl, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60_000);
    return;
  }

  let resolvedName = filename;
  if (!resolvedName) {
    const disp = String(response.headers['content-disposition'] || '');
    const match = /filename="?([^";]+)"?/i.exec(disp);
    resolvedName = match?.[1] || url.split('/').pop()?.split('?')[0] || 'download';
  }

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = resolvedName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 10_000);
}
