export type House = { id: string; name: string };
export type Bay = { id: string; house_id: string; name: string; crop: string };
export type Spot = { id: string; bay_id: string; label: string; card: string; hung: string; active: number };
export type InsectRow = { id: string; key: string; active: number; look: number | null; act: number | null };
export type BayLine = { id: string; bay_id: string; key: string; look: number | null; act: number | null };
export type Step = { id: string; key: string; moment: "rising" | "act"; text: string; days: number };
/** k: insect, x and y in millimetres on the flat card, s: how sure the machine was, by: machine or person, gone: taken off by a person. */
export type Dot = { k: string; x: number; y: number; s?: number; by: "m" | "p"; gone?: 1 };
export type Counts = Record<string, number>;
export type ReadingRow = {
  id: string; spot_id: string; hung: string; read_on: string; source: "photo" | "typed"; state: "counting" | "check" | "checked" | "refused";
  problem: string | null; file_id: string | null; marks: string; extra: string; counts: string; machine: string | null; corners: string | null;
  width_mm: number | null; height_mm: number | null; px_per_mm: number | null; soft_mm: number | null; model: string | null;
  note: string; version: number; taken_name: string; checked_name: string | null; checked_at: string | null; client_id: string; created_at: string;
};
export type Task = { id: string; bay_id: string; key: string | null; week: string; why: "rising" | "act" | "own"; text: string; due_on: string; level: number | null; done_at: string | null; done_name: string | null; note: string };
