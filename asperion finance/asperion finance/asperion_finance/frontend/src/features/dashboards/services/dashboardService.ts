import axios from 'axios';

export const dashboardService = {
  async getDashboardSummary() {
    const res = await axios.get('/api/state');
    return res.data;
  },
};

