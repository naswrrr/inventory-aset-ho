import api from './api';

// Service master data kategori aset
const categoryService = {
    getCategories: async (params = {}) => await api.get('/categories', { params }),
    getAllOptions: async () => await api.get('/categories', { params: { all: true } }),
    getCategory: async (id) => await api.get(`/categories/${id}`),
    createCategory: async (data) => await api.post('/categories', data),
    updateCategory: async (id, data) => await api.put(`/categories/${id}`, data),
    deleteCategory: async (id) => await api.delete(`/categories/${id}`),
};

export default categoryService;
