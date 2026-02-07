// ✅ USE RELATIVE PATH FOR VITE PROXY (SOLVES CORS)
const API_BASE = "/api";

/**
 * Standard JSON API fetch
 */
export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("access_token");

  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || "GET",

    // ❌ NO credentials for header-based JWT
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },

    body:
      options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });

  if (!res.ok) {
    if (res.status === 401) {
      localStorage.removeItem("access_token");
    }

    let err = {};
    try {
      err = await res.json();
    } catch { }

    throw new Error(err.error || `Request failed (${res.status})`);
  }

  return res.json();
}

/**
 * File / binary download
 */
export async function apiDownload(path) {
  const token = localStorage.getItem("access_token");

  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });

  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.style.display = "none";
  a.href = url;

  // Try to parse filename from Content-Disposition
  const disposition = res.headers.get("Content-Disposition");
  let filename = "meeting-export";
  if (disposition && disposition.indexOf("filename=") !== -1) {
    filename = disposition.split("filename=")[1].replace(/"/g, "");
  }

  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);

  return blob;
}
