import api from './api';

// Service master data lokasi penempatan aset
const locationService = {
    getLocations: async (params = {}) => await api.get('/locations', { params }),
    getAllOptions: async () => await api.get('/locations', { params: { all: true } }),
    getLocation: async (id) => await api.get(`/locations/${id}`),
    createLocation: async (data) => await api.post('/locations', data),
    updateLocation: async (id, data) => await api.put(`/locations/${id}`, data),
    deleteLocation: async (id) => await api.delete(`/locations/${id}`),
};

export default locationService;
