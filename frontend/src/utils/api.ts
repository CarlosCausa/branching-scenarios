export const API_BASE =
  import.meta.env.VITE_API_BASE || (import.meta.env.DEV ? "http://localhost:8000" : "");

export async function getScenario(id: string) {
  const prod = await fetch(`${API_BASE}/public/scenarios/${id}/scenario.json`);
  if (prod.ok) return prod.json();
  const dev = await fetch(`${API_BASE}/api/scenario/${id}`);
  if (!dev.ok) throw new Error(`Scenario ${id} no encontrado`);
  return dev.json();
}

export async function uploadAssets(files: File[]) {
  const form = new FormData();
  files.forEach(f => form.append("files", f));
  const r = await fetch(`${API_BASE}/api/assets/batch-upload`, { method: "POST", body: form });
  if (!r.ok) throw new Error("Error subiendo assets");
  return r.json();
}

export async function listAssets() {
  const r = await fetch(`${API_BASE}/api/assets`);
  return r.json();
}

export async function saveScenario(scenario: any) {
  const r = await fetch(`${API_BASE}/api/scenario`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(scenario),
  });
  if (!r.ok) throw new Error("Error guardando escenario");
  return r.json();
}

export async function publishScenario(id: string) {
  const r = await fetch(`${API_BASE}/api/publish/${id}`, { method: "POST" });
  if (!r.ok) throw new Error("Error publicando escenario");
  return r.json();
}

export async function saveAttempt(payload: any) {
  const r = await fetch(`${API_BASE}/api/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  return r.json();
}
