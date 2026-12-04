import client from "./network";

export type ContentType = "news" | "post" | "reel" | "poll" | "quiz";

const base = (type: ContentType) => `/content/${type}`;

export const getDrafts = async (type: ContentType) => {
  const response = await client.get(`${base(type)}/drafts`);
  return response.data;
};

export const saveDraft = async (
  type: ContentType,
  payload: Record<string, any>
) => {
  const response = await client.post(`${base(type)}/drafts`, payload);
  return response.data;
};

export const updateDraft = async (
  type: ContentType,
  id: string,
  payload: Record<string, any>
) => {
  const response = await client.put(
    `${base(type)}/drafts/${encodeURIComponent(id)}`,
    payload
  );
  return response.data;
};

export const getTrash = async (type: ContentType) => {
  const response = await client.get(`${base(type)}/trash`);
  return response.data;
};

export const moveToTrash = async (type: ContentType, id: string) => {
  const response = await client.delete(
    `${base(type)}/${encodeURIComponent(id)}`
  );
  return response.data;
};

export const restoreFromTrash = async (
  type: ContentType,
  id: string
) => {
  const response = await client.put(
    `${base(type)}/trash/${encodeURIComponent(id)}/restore`
  );
  return response.data;
};

export const permanentlyDelete = async (
  type: ContentType,
  id: string
) => {
  const response = await client.delete(
    `${base(type)}/trash/${encodeURIComponent(id)}/purge`
  );
  return response.data;
};
