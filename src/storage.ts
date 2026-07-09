import type { Params } from "./types";

export interface Favorite {
  id: string;
  name: string;
  thumb: string;   // small jpeg dataURL
  params: Params;
}

const KEY = "avly-grain-favorites";

export function loadFavorites(): Favorite[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function persistFavorites(list: Favorite[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}
