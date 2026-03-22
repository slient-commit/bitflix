const API_BASE = "http://localhost:3000/api";

export function docToObj(row) {
  return row;
}

export async function getAll(collectionName) {
  const res = await fetch(`${API_BASE}/${collectionName}`);
  if (!res.ok) throw new Error(`Failed to fetch ${collectionName}`);
  return res.json();
}

export async function getPaginated(collectionName, page = 1, pageSize = 20) {
  const res = await fetch(`${API_BASE}/${collectionName}?page=${page}&pageSize=${pageSize}`);
  if (!res.ok) throw new Error(`Failed to fetch ${collectionName}`);
  return res.json(); // { data, total, page, pageSize }
}

export async function getById(collectionName, id) {
  const res = await fetch(`${API_BASE}/${collectionName}/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch ${collectionName}/${id}`);
  return res.json();
}

export async function create(collectionName, data, customId) {
  const body = { ...data };
  if (customId) body.uid = customId;
  const res = await fetch(`${API_BASE}/${collectionName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Failed to create in ${collectionName}`);
  const result = await res.json();
  return result.uid;
}

export async function update(collectionName, id, data) {
  const res = await fetch(`${API_BASE}/${collectionName}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to update ${collectionName}/${id}`);
}

export async function remove(collectionName, id) {
  const res = await fetch(`${API_BASE}/${collectionName}/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(`Failed to delete ${collectionName}/${id}`);
}

export async function queryWhere(collectionName, field, op, value) {
  // op is ignored — the backend only supports equality for now
  const res = await fetch(
    `${API_BASE}/${collectionName}/query?field=${encodeURIComponent(field)}&value=${encodeURIComponent(value)}`
  );
  if (!res.ok) throw new Error(`Failed to query ${collectionName}`);
  return res.json();
}

export async function addJunction(collectionName, data) {
  await create(collectionName, data);
}

export async function removeWhere(collectionName, field, op, value) {
  const res = await fetch(
    `${API_BASE}/${collectionName}?field=${encodeURIComponent(field)}&value=${encodeURIComponent(value)}`,
    { method: "DELETE" }
  );
  if (!res.ok) throw new Error(`Failed to delete from ${collectionName}`);
}

export async function getCount(collectionName) {
  const res = await fetch(`${API_BASE}/${collectionName}/count`);
  if (!res.ok) throw new Error(`Failed to count ${collectionName}`);
  const result = await res.json();
  return result.count;
}
