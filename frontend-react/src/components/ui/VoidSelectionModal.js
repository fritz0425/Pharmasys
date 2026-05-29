
import { useState, useEffect } from 'react';
import Modal from './Modal';
import { useAppContext } from '../../context/AppContext';

function VoidSelectionModal({ isOpen, onClose, onConfirm }) {
  const { transactionItems } = useAppContext();
  const [selectedItems, setSelectedItems] = useState([]);

  useEffect(() => {
    if (isOpen) {
      // Initialize selectedItems with all items, quantity 0
      setSelectedItems(transactionItems.map(item => ({
        id: item.id,
        quantity: 0,
        maxQuantity: item.quantity,
        name: item.name,
        price: item.price
      })));
    }
  }, [isOpen, transactionItems]);

  const handleQuantityChange = (itemId, newQuantity) => {
    setSelectedItems(prev => prev.map(item => 
      item.id === itemId 
        ? { ...item, quantity: Math.max(0, Math.min(newQuantity, item.maxQuantity)) }
        : item
    ));
  };

  const handleSelectAll = () => {
    setSelectedItems(prev => prev.map(item => ({
      ...item,
      quantity: item.maxQuantity
    })));
  };

  const handleDeselectAll = () => {
    setSelectedItems(prev => prev.map(item => ({
      ...item,
      quantity: 0
    })));
  };

  const handleConfirm = () => {
    const itemsToVoid = selectedItems.filter(item => item.quantity > 0);
    if (itemsToVoid.length > 0) {
      onConfirm(itemsToVoid);
    }
  };

  const selectedTotal = selectedItems.reduce(
    (sum, item) => sum + (item.quantity * item.price),
    0
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Items to Void">
      <div className="space-y-4">
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={handleSelectAll}
          >
            Select All
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={handleDeselectAll}
          >
            Deselect All
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-xl">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-semibold text-slate-700">Product</th>
                <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700">Qty to Void</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-slate-700">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {selectedItems.map(item => (
                <tr key={item.id}>
                  <td className="px-3 py-2">
                    <div className="text-sm font-medium text-slate-900">{item.name}</div>
                    <div className="text-xs text-slate-500">Max: {item.maxQuantity}</div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 px-2 py-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                      >
                        -
                      </button>
                      <input
                        type="number"
                        className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-center text-sm"
                        value={item.quantity}
                        min={0}
                        max={item.maxQuantity}
                        onChange={(e) => handleQuantityChange(item.id, parseInt(e.target.value) || 0)}
                      />
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 px-2 py-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right text-sm font-medium text-slate-900">
                    ₱{(item.quantity * item.price).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center border-t border-slate-200 pt-3">
          <div className="text-sm font-medium text-slate-900">
            Total to Void: <span className="text-lg font-bold text-red-600">₱{selectedTotal.toFixed(2)}</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handleConfirm}
              disabled={selectedItems.every(item => item.quantity === 0)}
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default VoidSelectionModal;
