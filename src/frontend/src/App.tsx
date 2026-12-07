import React, { useEffect } from 'react';
import { EventStatus, useEventStateStore } from './store/eventStateStore';
import { KpiMetricsPanel } from './components/KpiMetricsPanel';
import { SalesDashboardTable } from './components/SalesDashboardTable';
import { EventCrudModal } from './components/EventCrudModal';

export const App: React.FC = () => {
  const { searchQuery, statusFilter, setSearchQuery, setStatusFilter, openModal, fetchEvents } =
    useEventStateStore();

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents, searchQuery, statusFilter]);

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <header className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold">EventPulse Dashboard</h1>
        <div className="flex gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по названию или площадке..."
            className="border rounded px-3 py-2 bg-white"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EventStatus | 'ALL')}
            className="border rounded px-3 py-2 bg-white"
          >
            <option value="ALL">Все статусы</option>
            <option value="DRAFT">Черновик</option>
            <option value="ACTIVE">Опубликовано</option>
            <option value="SOLD_OUT">Продажи закрыты</option>
            <option value="CANCELLED">Отменено</option>
          </select>
          <button
            onClick={openModal}
            className="px-4 py-2 bg-blue-600 text-white rounded font-medium"
          >
            + Создать событие
          </button>
        </div>
      </header>

      <KpiMetricsPanel />
      <SalesDashboardTable />
      <EventCrudModal />
    </div>
  );
};
