export type Role = 'coordinator' | 'admin';
export interface Profile { id: string; full_name: string | null; email: string | null; role: Role; active: boolean; }
export interface Room { id: number; name: string; capacity: number; image_url: string | null; }
export interface Client { id: number; name: string; contact_person?: string; email?: string; phone?: string; notes?: string; }
export interface Booking {
  id: number; booking_no: number; client: string; event_name: string; event_type: string; room: string;
  start_date: string; end_date: string; start_time: string; end_time: string; delegates: number;
  function_rate: number; discounted_rate: number; currency: 'USD' | 'ZWG';
  status: 'Tentative' | 'Confirmed' | 'Completed' | 'Cancelled';
  payment_status: 'Pending' | 'Invoiced' | 'Purchase Order' | 'Paid';
  deleted_at: string | null;
}
