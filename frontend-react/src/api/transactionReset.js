import api from './axios';

export const getTodayTransactionSummary = async () => {
    const response = await api.get('/transaction-reset/summary');
    return response.data;
};

export const getResetLogs = async (limit = 50, offset = 0) => {
    const response = await api.get('/transaction-reset/logs', {
        params: { limit, offset }
    });
    return response.data;
};

export const manualResetTransactions = async () => {
    const response = await api.post('/transaction-reset/manual');
    return response.data;
};
