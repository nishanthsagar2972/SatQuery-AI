/**
 * SatQuery AI - Backend API Client
 *
 * Uses Vite's /api proxy in development (or VITE_API_URL if configured),
 * keeping CORS and local deployment effortless.
 */

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

async function parseResponse(response) {
  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json();
  } else {
    const text = await response.text();
    payload = { detail: text || 'Unexpected server response.' };
  }

  if (!response.ok) {
    const message =
      payload?.detail ||
      payload?.error ||
      payload?.message ||
      `Request failed with status ${response.status}.`;
    throw new Error(message);
  }
  return payload;
}

async function request(path, options = {}) {
  try {
    const response = await fetch(`${API_BASE}${path}`, options);
    return await parseResponse(response);
  } catch (err) {
    if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
      throw new Error(
        'Cannot reach the SatQuery AI backend server. Make sure FastAPI is running on http://127.0.0.1:8000.'
      );
    }
    throw err;
  }
}

export function resolveUploadUrl(previewUrl) {
  if (!previewUrl) return '';
  if (previewUrl.startsWith('http://') || previewUrl.startsWith('https://') || previewUrl.startsWith('data:')) {
    return previewUrl;
  }
  const explicitOrigin = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '').replace(/\/$/, '');
  return explicitOrigin ? `${explicitOrigin}${previewUrl}` : previewUrl;
}

export async function checkHealth() {
  return request('/health');
}

export async function triggerModelLoad() {
  return request('/load-model', { method: 'POST' });
}

export async function uploadSatelliteImage(file) {
  const formData = new FormData();
  formData.append('file', file);
  return request('/upload-image', {
    method: 'POST',
    body: formData,
  });
}

export async function analyzeImage({ imageId, question, sessionId = null, file = null }) {
  const formData = new FormData();
  formData.append('question', question);
  if (imageId) formData.append('image_id', imageId);
  if (sessionId) formData.append('session_id', sessionId);
  if (file) formData.append('file', file);
  return request('/analyze-image', {
    method: 'POST',
    body: formData,
  });
}

export async function sendFollowUp({ sessionId, imageId, question }) {
  return request('/follow-up', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sessionId,
      image_id: imageId,
      question,
    }),
  });
}

export async function detectObjects({ imageId, labels = null, boxThreshold = 0.28 }) {
  return request('/detect-objects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image_id: imageId,
      labels,
      box_threshold: boxThreshold,
    }),
  });
}

export async function clearChatSession(sessionId) {
  return request(`/session/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

export async function deleteUploadedImage(imageId) {
  return request(`/image/${encodeURIComponent(imageId)}`, {
    method: 'DELETE',
  });
}

export async function fetchHistory() {
  return request('/history');
}

export async function deleteHistoryEntry(entryId) {
  return request(`/history/${encodeURIComponent(entryId)}`, {
    method: 'DELETE',
  });
}

export async function clearAllHistory() {
  return request('/history', {
    method: 'DELETE',
  });
}
