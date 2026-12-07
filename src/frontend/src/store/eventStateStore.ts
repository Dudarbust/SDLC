import { create } from 'zustand';

export type EventStatus = 'DRAFT' | 'ACTIVE' | 'SOLD_OUT' | 'CANCELLED' | 'COMPLETED';

export interface SalesSummaryRow {
  eventId: string;
  title: string;
  venue: string;
  eventDate: string;
  status: EventStatus;
  totalCapacity: number;
  vipSold: number;
  vipQuota: number;
  vipPrice: number;
  standardSold: number;
  standardQuota: number;
  standardPrice: number;
  occupancyPercent: number;
  totalRevenue: number;
}

export interface KpiSummary {
  totalEvents: number;
  activeEvents: number;
  totalTicketsSold: number;
  grossRevenue: number;
  averageOccupancyPercent: number;
}

export interface CreateEventPayload {
  organizerId: string;
  title: string;
  eventDate: string;
  venue: string;
  totalCapacity: number;
  vipPrice: number;
  vipQuota: number;
  standardPrice: number;
  standardQuota: number;
}

interface EventStoreState {
  rows: SalesSummaryRow[];
  kpi: KpiSummary;
  searchQuery: string;
  statusFilter: EventStatus | 'ALL';
  isModalOpen: boolean;
  isLoading: boolean;
  error: string | null;
  setSearchQuery: (q: string) => void;
  setStatusFilter: (status: EventStatus | 'ALL') => void;
  openModal: () => void;
  closeModal: () => void;
  fetchEvents: () => Promise<void>;
  createEvent: (payload: CreateEventPayload) => Promise<void>;
  deleteOrCancelEvent: (eventId: string) => Promise<void>;
}

export const useEventStateStore = create<EventStoreState>((set, get) => ({
  rows: [],
  kpi: {
    totalEvents: 0,
    activeEvents: 0,
    totalTicketsSold: 0,
    grossRevenue: 0,
    averageOccupancyPercent: 0,
  },
  searchQuery: '',
  statusFilter: 'ALL',
  isModalOpen: false,
  isLoading: false,
  error: null,

  setSearchQuery: (q) => set({ searchQuery: q }),
  setStatusFilter: (status) => set({ statusFilter: status }),
  openModal: () => set({ isModalOpen: true, error: null }),
  closeModal: () => set({ isModalOpen: false, error: null }),

  fetchEvents: async () => {
    const { searchQuery, statusFilter } = get();
    set({ isLoading: true, error: null });
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await fetch(`/api/events?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load events');
      const data = await res.json();
      set({ rows: data.items, kpi: data.kpi, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  createEvent: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || 'Validation failed');
      }
      set({ isModalOpen: false, isLoading: false });
      await get().fetchEvents();
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  deleteOrCancelEvent: async (eventId) => {
    await fetch(`/api/events/${eventId}`, { method: 'DELETE' });
    await get().fetchEvents();
  },
}));
