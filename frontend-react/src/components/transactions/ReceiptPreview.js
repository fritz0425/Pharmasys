function ReceiptPreview({ checkout, receipt, totals }) {
  const source = receipt || {
    receiptNumber: 'DRAFT-RECEIPT',
    cashier: 'Pending cashier',
    customerName: checkout.customerName || 'Walk-in Customer',
    createdAt: new Date().toISOString(),
    items: [],
    note: checkout.note,
    totals
  };
  const displayTotals = source.totals || totals;

  return (
    <section className="receipt-print-area rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="receipt-paper mx-auto max-w-sm rounded-[1.5rem] border border-dashed border-slate-300 bg-white p-6">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-cyan-600">PharmaSys</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900">Receipt Preview</h3>
          <p className="mt-2 text-sm text-slate-500">Thermal printer formatted layout</p>
        </div>

        <div className="mt-6 space-y-2 border-y border-dashed border-slate-300 py-4 text-sm text-slate-600">
          <div className="flex items-center justify-between">
            <span>Receipt No.</span>
            <span className="font-semibold text-slate-900">{source.receiptNumber}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Cashier</span>
            <span className="font-semibold text-slate-900">{source.cashier}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Customer</span>
            <span className="font-semibold text-slate-900">{source.customerName}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Date</span>
            <span className="font-semibold text-slate-900">
              {new Date(source.createdAt).toLocaleString()}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-3 text-sm">
          {(source.items || []).length ? (
            source.items.map((item) => (
              <div className="flex items-start justify-between gap-4" key={item.barcode}>
                <div>
                  <p className="font-semibold text-slate-900">{item.name}</p>
                  <p className="text-slate-500">
                    {item.quantity} x PHP {item.price.toFixed(2)}
                  </p>
                </div>
                <p className="font-semibold text-slate-900">
                  PHP {(item.quantity * item.price).toFixed(2)}
                </p>
              </div>
            ))
          ) : (
            <p className="rounded-2xl bg-slate-50 px-4 py-3 text-slate-500">
              Scanned items will appear here.
            </p>
          )}
        </div>

        <div className="mt-6 space-y-2 border-t border-dashed border-slate-300 pt-4 text-sm">
          <div className="flex items-center justify-between text-slate-600">
            <span>Subtotal</span>
            <span>PHP {displayTotals.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span>Discount</span>
            <span>- PHP {displayTotals.discountAmount.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between text-base font-semibold text-slate-900">
            <span>Total</span>
            <span>PHP {displayTotals.total.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span>Cash</span>
            <span>PHP {displayTotals.payment.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span>Change</span>
            <span>PHP {displayTotals.change.toFixed(2)}</span>
          </div>
        </div>

        {source.note ? <p className="mt-5 text-sm text-slate-500">Note: {source.note}</p> : null}
      </div>
    </section>
  );
}

export default ReceiptPreview;
