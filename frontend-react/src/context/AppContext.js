import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../api/auth';
import { clearStoredAuth, getStoredAuth, storeAuth } from '../api/authStorage';
import {
  createProduct,
  deleteProduct,
  fetchProductsByStatus,
  restoreProduct as restoreProductRequest,
  updateProduct as updateProductRequest,
  createStockMovement,
  fetchStockMovements
} from '../api/products';
import { createTransaction, fetchTransactions } from '../api/transactions';
import { discountOptions, mockInventory } from '../data/mockData';

const AppContext = createContext(null);

const normalizeBarcode = (value) => (value || '').trim();

const getDiscountRate = (discountType) => {
  const selected = discountOptions.find((option) => option.value === discountType);
  return selected ? selected.rate : 0;
};

const createReceiptNumber = () => `RX-${Date.now()}`;
const normalizeInventoryItem = (item) => ({
  ...item,
  barcode: normalizeBarcode(item.barcode),
  name: item.name || item.product || '',
  price: Number(item.price ?? 0),
  stock: Number(item.stock ?? item.stockQuantity ?? 0),
  expirationDate: item.expirationDate || item.expiration_date || '',
  isArchived: Boolean(item.isArchived ?? item.is_archived ?? false),
  archivedAt: item.archivedAt || item.archived_at || null,
  archivedBy: item.archivedBy || item.archived_by || null
});

const normalizeTransactionRecord = (item) => ({
  ...item,
  subtotal: Number(item.subtotal ?? 0),
  discountAmount: Number(item.discountAmount ?? 0),
  totalAmount: Number(item.totalAmount ?? 0),
  paymentAmount: Number(item.paymentAmount ?? 0),
  changeAmount: Number(item.changeAmount ?? 0),
  itemCount: Number(item.itemCount ?? 0)
});

const initialCheckout = {
  customerName: 'Walk-in Customer',
  paymentAmount: '',
  discountType: 'none',
  note: '',
  paymentMethod: 'cash'
};

export function AppProvider({ children }) {
  // Initialize Socket.io client
  const [socket, setSocket] = useState(null);
  
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [inventory, setInventory] = useState(mockInventory);
  const [archivedInventory, setArchivedInventory] = useState([]);
  const [archivedInventoryLoading, setArchivedInventoryLoading] = useState(false);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState('');
  const [transactionItems, setTransactionItems] = useState([]);
  const [transactionHistory, setTransactionHistory] = useState([]);
  const [transactionHistoryLoading, setTransactionHistoryLoading] = useState(false);
  const [transactionHistoryError, setTransactionHistoryError] = useState('');
  const [checkout, setCheckout] = useState(initialCheckout);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [stockMovements, setStockMovements] = useState([]);

  // Function to emit cart updates via Socket.io
  const emitCartUpdate = useCallback((newItems, newCheckout) => {
    console.log('📤 Emitting cart update from frontend:', { newItems, newCheckout });
    if (socket && socket.connected) {
      socket.emit('update-cart', {
        transactionItems: newItems,
        checkout: newCheckout
      });
      console.log('✅ Emitted cart update');
    } else {
      console.warn('⚠️ Socket not connected - unable to emit cart update');
    }
  }, [socket]);

  // Initialize Socket.io connection
  useEffect(() => {
    const newSocket = io('http://localhost:3300');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('✅ Connected to Socket.io server!', newSocket.id);
    });

    newSocket.on('disconnect', () => {
      console.log('❌ Disconnected from Socket.io server');
    });

    newSocket.on('cart-update', (data) => {
      console.log('📦 Received cart update:', data);
      setTransactionItems(data.transactionItems);
      setCheckout(data.checkout);
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const loadInventory = useCallback(async () => {
    setInventoryLoading(true);
    setInventoryError('');

    try {
      const products = await fetchProductsByStatus('active');
      setInventory(products.map(normalizeInventoryItem));
      return { success: true, products };
    } catch (err) {
      if (err.response?.status === 401) {
        clearStoredAuth();
        setCurrentUser(null);
      }

      setInventoryError('Backend inventory API is unavailable. Showing local demo inventory.');
      return { success: false, message: err.response?.data?.message || err.message };
    } finally {
      setInventoryLoading(false);
    }
  }, []);

  const loadArchivedInventory = useCallback(async () => {
    setArchivedInventoryLoading(true);

    try {
      const products = await fetchProductsByStatus('archived');
      setArchivedInventory(products.map(normalizeInventoryItem));
      return { success: true, products };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message
      };
    } finally {
      setArchivedInventoryLoading(false);
    }
  }, []);

  const loadTransactionHistory = useCallback(async () => {
    setTransactionHistoryLoading(true);
    setTransactionHistoryError('');

    try {
      const history = await fetchTransactions();
      setTransactionHistory(history.map(normalizeTransactionRecord));
      return { success: true, history };
    } catch (err) {
      setTransactionHistoryError(
        err.response?.data?.message || 'Unable to load transaction history right now.'
      );
      return {
        success: false,
        message: err.response?.data?.message || err.message
      };
    } finally {
      setTransactionHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      const storedAuth = getStoredAuth();

      if (!storedAuth?.token) {
        if (active) {
          setAuthLoading(false);
        }
        return;
      }

      try {
        const session = await fetchCurrentUser();
        if (!active) {
          return;
        }

        setCurrentUser(session?.user || null);
        storeAuth({
          ...storedAuth,
          user: session?.user || null
        });
      } catch (err) {
        clearStoredAuth();
        if (active) {
          setCurrentUser(null);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authLoading || !currentUser) {
      return;
    }

    loadInventory();
    loadArchivedInventory();
    loadTransactionHistory();
  }, [authLoading, currentUser, loadArchivedInventory, loadInventory, loadTransactionHistory]);

  const mostSoldProducts = useMemo(() => {
    const productSales = {};

    transactionHistory.forEach((transaction) => {
      if (transaction.items) {
        transaction.items.forEach((item) => {
          const barcode = item.barcode;
          if (barcode) {
            if (!productSales[barcode]) {
              productSales[barcode] = {
                barcode,
                quantity: 0,
                product: inventory.find((p) => p.barcode === barcode)
              };
            }
            productSales[barcode].quantity += item.quantity || 1;
          }
        });
      }
    });

    return Object.values(productSales)
      .filter((item) => item.product)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10)
      .map((item) => item.product);
  }, [transactionHistory, inventory]);

  const inventoryStats = useMemo(() => {
    const lowStockCount = inventory.filter((item) => item.stock <= 10).length;
    const totalProducts = inventory.length;
    const totalStockValue = inventory.reduce((sum, item) => sum + item.stock * item.price, 0);

    return {
      totalProducts,
      lowStockCount,
      totalStockValue
    };
  }, [inventory]);

  const transactionTotals = useMemo(() => {
    const subtotal = transactionItems.reduce((sum, item) => sum + item.quantity * item.price, 0);
    const discountRate = getDiscountRate(checkout.discountType);
    const discountAmount = subtotal * discountRate;
    const total = Math.max(subtotal - discountAmount, 0);
    const payment = Number(checkout.paymentAmount) || 0;
    const change = Math.max(payment - total, 0);
    const balance = Math.max(total - payment, 0);

    return {
      subtotal,
      discountRate,
      discountAmount,
      total,
      payment,
      change,
      balance,
      itemCount: transactionItems.reduce((sum, item) => sum + item.quantity, 0)
    };
  }, [checkout.discountType, checkout.paymentAmount, transactionItems]);

  const login = async ({ email, password }) => {
    try {
      const authData = await loginUser({ email, password });
      setCurrentUser(authData.user);
      storeAuth(authData);
      return { success: true, user: authData.user };
    } catch (err) {
      clearStoredAuth();
      const responseData = err.response?.data;
      const errorData = responseData?.data || {};

      return {
        success: false,
        message: responseData?.message || 'Unable to login right now.',
        failedLoginAttempts:
          typeof errorData.failedLoginAttempts === 'number' ? errorData.failedLoginAttempts : null,
        lockedUntil: errorData.lockedUntil || null
      };
    }
  };

  const register = async ({ name, email, password }) => {
    try {
      const authData = await registerUser({ name, email, password, role: 'staff' });
      setCurrentUser(authData.user);
      storeAuth(authData);
      return { success: true, user: authData.user };
    } catch (err) {
      clearStoredAuth();
      return {
        success: false,
        message: err.response?.data?.message || 'Unable to register right now.'
      };
    }
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch (err) {
      // Clear local auth state even when the session is already invalid server-side.
    }

    clearStoredAuth();
    setCurrentUser(null);
    setArchivedInventory([]);
    setInventoryError('');
    setTransactionHistory([]);
    setTransactionHistoryError('');
  };

  const addTransactionItem = (barcode) => {
    const normalized = normalizeBarcode(barcode);
    const product = inventory.find((item) => item.barcode === normalized);

    if (!product) {
      return { success: false, message: 'No product found for the scanned barcode.' };
    }

    if (product.stock <= 0) {
      return { success: false, message: 'This product is out of stock.' };
    }

    setTransactionItems((previous) => {
      const existing = previous.find((item) => item.barcode === normalized);
      let newItems;
      if (existing) {
        newItems = previous.map((item) =>
          item.barcode === normalized && item.quantity < product.stock
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        newItems = [
          {
            id: product.id,
            barcode: product.barcode,
            name: product.name,
            price: product.price,
            quantity: 1
          },
          ...previous
        ];
      }
      
      // Emit cart update via Socket.io
      emitCartUpdate(newItems, checkout);
      
      return newItems;
    });

    return { success: true, message: `${product.name} added to the transaction.` };
  };

  const updateTransactionQuantity = (itemId, nextQuantity) => {
    const item = transactionItems.find((i) => i.id === itemId);
    const product = item ? inventory.find((p) => p.id === item.id) : null;
    const safeQuantity = Math.max(1, nextQuantity);

    setTransactionItems((previous) => {
      const newItems = previous.map((i) => {
        if (i.id !== itemId) {
          return i;
        }

        return {
          ...i,
          quantity: product ? Math.min(safeQuantity, product.stock) : safeQuantity
        };
      });
      
      emitCartUpdate(newItems, checkout);
      return newItems;
    });
  };

  const removeTransactionItem = (itemId) => {
    setTransactionItems((previous) => {
      const newItems = previous.filter((item) => item.id !== itemId);
      emitCartUpdate(newItems, checkout);
      return newItems;
    });
  };

  const updateCheckoutField = (field, value) => {
    setCheckout((previous) => {
      const newCheckout = { ...previous, [field]: value };
      emitCartUpdate(transactionItems, newCheckout);
      return newCheckout;
    });
  };

  const clearTransaction = () => {
    setTransactionItems([]);
    setCheckout(initialCheckout);
    emitCartUpdate([], initialCheckout);
  };

  const voidTransaction = (itemsToVoid) => {
    // itemsToVoid: array of { id: itemId, quantity: numberToVoid }
    setTransactionItems((previous) => {
      let newItems = [...previous];
      itemsToVoid.forEach((voidItem) => {
        const index = newItems.findIndex((item) => item.id === voidItem.id);
        if (index !== -1) {
          const newQty = newItems[index].quantity - voidItem.quantity;
          if (newQty <= 0) {
            newItems = newItems.filter((item) => item.id !== voidItem.id);
          } else {
            newItems[index] = { ...newItems[index], quantity: newQty };
          }
        }
      });
      emitCartUpdate(newItems, checkout);
      return newItems;
    });
  };

  const checkoutTransaction = async () => {
    if (!transactionItems.length) {
      return { success: false, message: 'Add items before checking out.' };
    }

    if (transactionTotals.payment < transactionTotals.total) {
      return { success: false, message: 'Payment amount is lower than the total due.' };
    }

    const receipt = {
      receiptNumber: createReceiptNumber(),
      cashier: currentUser?.name || 'Staff User',
      role: currentUser?.role || 'staff',
      customerName: checkout.customerName || 'Walk-in Customer',
      note: checkout.note,
      discountType: checkout.discountType,
      createdAt: new Date().toISOString(),
      items: transactionItems,
      totals: transactionTotals
    };

    const payload = {
      receiptNumber: receipt.receiptNumber,
      customerName: receipt.customerName,
      subtotal: receipt.totals.subtotal,
      discountAmount: receipt.totals.discountAmount,
      totalAmount: receipt.totals.total,
      paymentAmount: receipt.totals.payment,
      changeAmount: receipt.totals.change,
      discountType: receipt.discountType,
      notes: receipt.note,
      items: transactionItems.map((item) => ({
        productId: item.id,
        productName: item.name,
        name: item.name,
        barcode: item.barcode || '',
        quantity: Number(item.quantity),
        price: Number(item.price),
        subtotal: Number(item.quantity * item.price)
      }))
    };

    try {
      await createTransaction(payload);
      await Promise.all([loadInventory(), loadTransactionHistory()]);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Checkout completed locally, but transaction persistence failed.';
      setInventoryError(message);
      return { success: false, message };
    }

    setLastReceipt(receipt);
    clearTransaction(); // This will emit cart update
    return { success: true, receipt };
  };

  const addInventoryItem = async (product) => {
    const barcode = normalizeBarcode(product.barcode);
    const exists = [...inventory, ...archivedInventory].some((item) => item.barcode === barcode);

    if (exists) {
      return { success: false, message: 'Barcode already exists in inventory.' };
    }

    const nextProduct = normalizeInventoryItem({
      ...product,
      barcode,
    });

    try {
      const created = await createProduct(nextProduct);
      await Promise.all([loadInventory(), loadArchivedInventory()]);
      return { success: true, product: { ...nextProduct, id: created?.id } };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Unable to add product to the backend.'
      };
    }
  };

  const updateInventoryItem = async (id, updates) => {
    const nextProduct = normalizeInventoryItem({ ...updates, id });

    try {
      await updateProductRequest(id, nextProduct);
      setInventory((previous) =>
        previous.map((product) => (product.id === id ? { ...product, ...nextProduct } : product))
      );
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Unable to update the product in the backend.'
      };
    }
  };

  const deleteInventoryItem = async (id) => {
    try {
      await deleteProduct(id);
      await Promise.all([loadInventory(), loadArchivedInventory()]);
      setTransactionItems((previous) => previous.filter((item) => item.id !== id));
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Unable to delete the product from the backend.'
      };
    }
  };

  const restoreInventoryItem = async (id) => {
    try {
      await restoreProductRequest(id);
      await Promise.all([loadInventory(), loadArchivedInventory()]);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Unable to restore the archived product.'
      };
    }
  };

  const addStockMovement = async (data) => {
    try {
      await createStockMovement(data);
      await Promise.all([loadInventory(), loadStockMovements(data.productId)]);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Unable to record stock movement.'
      };
    }
  };

  const loadStockMovements = useCallback(async (productId = null) => {
    try {
      const movements = await fetchStockMovements(productId);
      setStockMovements(movements);
      return { success: true, movements };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Unable to load stock movements.'
      };
    }
  }, []);

  const value = {
    authLoading,
    currentUser,
    inventory,
    archivedInventory,
    archivedInventoryLoading,
    inventoryLoading,
    inventoryError,
    inventoryStats,
    mostSoldProducts,
    loadInventory,
    loadArchivedInventory,
    transactionItems,
    transactionHistory,
    transactionHistoryLoading,
    transactionHistoryError,
    transactionTotals,
    checkout,
    lastReceipt,
    login,
    register,
    logout,
    addTransactionItem,
    updateTransactionQuantity,
    removeTransactionItem,
    updateCheckoutField,
    checkoutTransaction,
    loadTransactionHistory,
    clearTransaction,
    voidTransaction,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    restoreInventoryItem,
    addStockMovement,
    loadStockMovements,
    stockMovements
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error('useAppContext must be used within AppProvider');
  }

  return context;
}
