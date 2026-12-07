import React from 'react';
import { useEventStateStore } from '../store/eventStateStore';

export const KpiMetricsPanel: React.FC = () => {
  const { kpi } = useEventStateStore();

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <div className="bg-white p-4 rounded-lg shadow border">
        <p className="text-sm text-gray-500">Всего мероприятий</p>
        <p className="text-2xl font-bold">{kpi.totalEvents}</p>
        <p className="text-xs text-gray-400">Активных: {kpi.activeEvents}</p>
      </div>
      <div className="bg-white p-4 rounded-lg shadow border">
        <p className="text-sm text-gray-500">Продано билетов</p>
        <p className="text-2xl font-bold">{kpi.totalTicketsSold} шт.</p>
        <p className="text-xs text-gray-400">Средняя заполняемость: {kpi.averageOccupancyPercent}%</p>
      </div>
      <div className="bg-white p-4 rounded-lg shadow border">
        <p className="text-sm text-gray-500">Сводная валовая выручка</p>
        <p className="text-2xl font-bold">{kpi.grossRevenue.toFixed(2)} BYN</p>
      </div>
    </div>
  );
};
