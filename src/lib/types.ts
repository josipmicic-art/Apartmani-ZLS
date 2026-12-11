export type Role = "owner" | "cleaner" | "pending";

export interface Profile { id: string; email: string; full_name: string; role: Role; phone: string | null }
export interface Property { id: string; name: string; location: string; status_note: string; sort: number }
export interface Unit {
  id: string; property_id: string; name: string; short_name: string; area_m2: number; max_guests: number;
  rentlio_unit_id: number | null; key_box_code: string; wifi_name: string; wifi_password: string;
  photo_path: string | null; notes: string; sort: number;
}
export interface Reservation {
  id: string; rentlio_id: number | null; unit_id: string | null; guest_name: string; adults: number; children: number;
  arrival: string; departure: string; status: number | null; canceled: boolean; channel: string; note: string;
}
export type CleaningStatus = "scheduled" | "confirmed" | "in_progress" | "done" | "canceled";
export interface Cleaning {
  id: string; unit_id: string; checkout_reservation_id: string | null; date: string; window_start: string;
  window_end: string | null; next_guest_name: string; next_adults: number | null; next_children: number | null;
  next_arrival: string | null; area_m2: number; status: CleaningStatus; cleaner_name: string; note: string;
  confirmed_at: string | null; started_at: string | null; done_at: string | null; checklist: string[];
}
export type Kind = "popravak" | "zamjena" | "nabava" | "poboljsanje";
export type Priority = "hitno" | "prije_sezone" | "moze_cekati";
export type ItemStatus = "otvoreno" | "u_tijeku" | "rijeseno";
export interface MaintenanceItem {
  id: string; unit_id: string; title: string; room: string; kind: Kind; priority: Priority; status: ItemStatus;
  description: string; estimate_eur: number | null; actual_eur: number | null; due_date: string | null; assignee: string;
  created_by: string | null; created_at: string; resolved_at: string | null;
}
export interface ItemPhoto { id: string; item_id: string; path: string; phase: "prije" | "poslije"; created_at: string }
export interface ItemComment { id: string; item_id: string; author_id: string | null; body: string; created_at: string }
export interface SupplyRequest {
  id: string; unit_id: string; item: string; quantity: string; status: "nedostaje" | "kupljeno";
  created_by: string | null; created_at: string; resolved_at: string | null;
}
export interface CleaningPhoto { id: string; cleaning_id: string; path: string; created_at: string }
