import { api } from '../lib/api';

/** Asks the API for the PDF and hands it to the browser as a file download. */
export async function downloadResumePdf(id: string, fallbackName: string) {
  const res = await api.get<Blob>(`/resumes/${id}/pdf`, { responseType: 'blob' });
  const header = String(res.headers?.['content-disposition'] ?? '');
  const name = /filename="([^"]+)"/.exec(header)?.[1] ?? fallbackName;

  const url = URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
