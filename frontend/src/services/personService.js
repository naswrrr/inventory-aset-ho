import api from './api';

// Service API untuk data pengguna / penanggung jawab aset (PIC)
const personService = {
    getPersons: async (params = {}) => await api.get('/persons', { params }),
    getAllOptions: async () => await api.get('/persons', { params: { all: true } }),
    createPerson: async (data) => await api.post('/persons', data),
};

export default personService;
