import { useMemo } from 'react';
import { useAppContext } from '../context/AppContext';

function CustomerView() {
  // Get shared state from AppContext (staff POS cart)
  const { transactionItems, transactionTotals } = useAppContext();

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 overflow-hidden">
      <div className="h-full w-full flex flex-col gap-4">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-800 mb-1">PharmaSys</h1>
          <p className="text-xl text-gray-600">Items added by our staff will appear here</p>
        </div>

        {/* Main Content - Horizontal Layout */}
        <div className="flex-1 flex gap-4 min-h-0">
          {/* Cart Display - Left Side */}
          <div className="flex-1 bg-white rounded-2xl shadow-xl p-5 flex flex-col min-h-0">
            <h2 className="text-2xl font-bold text-gray-800 mb-3 flex-shrink-0">Your Cart</h2>

            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
              {transactionItems.length === 0 ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-2xl text-gray-500">Your cart is empty</p>
                    <p className="text-lg text-gray-400 mt-2">Our staff will add items shortly</p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-3">
                  {transactionItems.map(item => (
                    <div
                      key={item.id}
                      className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-4"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1">
                          <div className="text-xl font-bold text-gray-800">{item.name}</div>
                          <div className="text-lg text-gray-600">PHP {item.price.toFixed(2)} each</div>
                        </div>
                      </div>

                      <div className="flex justify-between items-center">
                        <div className="text-2xl font-bold text-gray-800">
                          Qty: {item.quantity}
                        </div>
                        <div className="text-2xl font-bold text-blue-600">
                          PHP {(item.quantity * item.price).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Payment/Total Section - Right Side */}
          <div className="w-1/3 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl shadow-xl p-6 text-white flex flex-col flex-shrink-0">
            <h2 className="text-3xl font-bold mb-4 text-center flex-shrink-0">Order Summary</h2>

            <div className="flex-1 flex flex-col justify-center space-y-4">
              <div className="flex justify-between items-center text-2xl">
                <span>Subtotal</span>
                <span className="font-bold">PHP {transactionTotals.subtotal.toFixed(2)}</span>
              </div>

              {transactionTotals.discountAmount > 0 && (
                <div className="flex justify-between items-center text-2xl">
                  <span>Discount</span>
                  <span className="font-bold text-green-300">- PHP {transactionTotals.discountAmount.toFixed(2)}</span>
                </div>
              )}

              <div className="border-t-4 border-white/30 pt-4">
                <div className="flex justify-between items-center text-3xl font-extrabold">
                  <span>Total Due</span>
                  <span>PHP {transactionTotals.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="pt-4 text-center">
                <p className="text-xl opacity-90">Please wait for staff to complete your order</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CustomerView;
