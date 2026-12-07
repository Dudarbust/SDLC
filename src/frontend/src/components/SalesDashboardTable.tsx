import React from 'react';
import { useEventStateStore } from '../store/eventStateStore';

export const SalesDashboardTable: React.FC = () => {
  const { rows, deleteOrCancelEvent } = useEventStateStore();

  return (
    <div className="bg-white rounded-lg shadow border overflow-x-auto">
      <div className="flex justify-between items-center p-4 border-b">
        <h3 className="font-semibold text-lg">Сводная таблица продаж</h3>
        <div className="flex gap-2">
          <a href="/api/reports/export?format=xlsx" className="px-3 py-1.5 border rounded text-sm">
            Экспорт Excel
          </a>
          <a href="/api/reports/export?format=pdf" className="px-3 py-1.5 border rounded text-sm">
            Экспорт PDF
          </a>
        </div>
      </div>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-gray-50 text-sm text-gray-600 border-b">
            <th className="p-3">Событие / Площадка</th>
            <th className="p-3">Дата</th>
            <th className="p-3">Стандарт (прод/квота)</th>
            <th className="p-3">VIP (прод/квота)</th>
            <th className="p-3">Заполняемость</th>
            <th className="p-3">Выручка</th>
            <th className="p-3">Действия</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.eventId} className="border-b hover:bg-gray-50">
              <td className="p-3">
                <div className="font-medium">{row.title}</div>
                <div className="text-xs text-gray-500">{row.venue}</div>
              </td>
              <td className="p-3 text-sm">{row.eventDate.slice(0, 10)}</td>
              <td className="p-3 text-sm">
                {row.standardSold} / {row.standardQuota} ({row.standardPrice} BYN)
              </td>
              <td className="p-3 text-sm">
                {row.vipSold} / {row.vipQuota} ({row.vipPrice} BYN)
              </td>
              <td className="p-3 text-sm">{row.occupancyPercent}%</td>
              <td className="p-3 font-semibold">{row.totalRevenue.toFixed(2)} BYN</td>
              <td className="p-3">
                <button
                  onClick={() => deleteOrCancelEvent(row.eventId)}
                  className="text-red-600 text-sm hover:underline"
                >
                  Удалить/Отменить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
