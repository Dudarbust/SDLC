import React, { useMemo, useState } from 'react';
import { useEventStateStore } from '../store/eventStateStore';

export const EventCrudModal: React.FC = () => {
  const { isModalOpen, closeModal, createEvent, error, isLoading } = useEventStateStore();

  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [totalCapacity, setTotalCapacity] = useState(500);
  const [vipQuota, setVipQuota] = useState(100);
  const [vipPrice, setVipPrice] = useState(120);
  const [standardQuota, setStandardQuota] = useState(400);
  const [standardPrice, setStandardPrice] = useState(45);

  const validationError = useMemo(() => {
    if (!title.trim()) return 'Введите название мероприятия';
    if (!venue.trim()) return 'Укажите площадку';
    if (!eventDate) return 'Выберите дату проведения';
    if (vipQuota <= 0 || standardQuota <= 0) return 'Квоты VIP и Стандарт должны быть > 0';
    if (vipQuota + standardQuota > totalCapacity) {
      return `Сумма квот (${vipQuota + standardQuota}) превышает вместимость зала (${totalCapacity})`;
    }
    if (vipPrice < standardPrice) {
      return 'Цена билета VIP не может быть ниже цены Стандарт';
    }
    return null;
  }, [title, venue, eventDate, totalCapacity, vipQuota, vipPrice, standardQuota, standardPrice]);

  if (!isModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validationError) return;
    await createEvent({
      organizerId: '00000000-0000-0000-0000-000000000001',
      title,
      venue,
      eventDate,
      totalCapacity,
      vipQuota,
      vipPrice,
      standardQuota,
      standardPrice,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6">
        <h2 className="text-xl font-bold mb-4">Создание мероприятия и квот билетов</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            placeholder="Название события"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
          <input
            type="text"
            placeholder="Площадка"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="border rounded px-3 py-2"
            />
            <input
              type="number"
              min={1}
              value={totalCapacity}
              onChange={(e) => setTotalCapacity(Number(e.target.value))}
              placeholder="Вместимость"
              className="border rounded px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 border-t pt-3">
            <div>
              <label className="block text-sm font-medium">VIP: квота / цена (BYN)</label>
              <input
                type="number"
                value={vipQuota}
                onChange={(e) => setVipQuota(Number(e.target.value))}
                className="w-full border rounded px-2 py-1 mt-1"
              />
              <input
                type="number"
                value={vipPrice}
                onChange={(e) => setVipPrice(Number(e.target.value))}
                className="w-full border rounded px-2 py-1 mt-1"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Стандарт: квота / цена (BYN)</label>
              <input
                type="number"
                value={standardQuota}
                onChange={(e) => setStandardQuota(Number(e.target.value))}
                className="w-full border rounded px-2 py-1 mt-1"
              />
              <input
                type="number"
                value={standardPrice}
                onChange={(e) => setStandardPrice(Number(e.target.value))}
                className="w-full border rounded px-2 py-1 mt-1"
              />
            </div>
          </div>

          {(validationError || error) && (
            <p className="text-sm text-red-600 font-medium">{validationError || error}</p>
          )}

          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={closeModal} className="px-4 py-2 border rounded">
              Отмена
            </button>
            <button
              type="submit"
              disabled={Boolean(validationError) || isLoading}
              className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
            >
              Сохранить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
