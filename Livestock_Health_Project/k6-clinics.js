import http from 'k6/http';
import { check, sleep } from 'k6';

const baseUrl = __ENV.BASE_URL || 'http://localhost:5298';

export const options = {
  vus: Number(__ENV.VUS || 5),
  duration: __ENV.DURATION || '30s',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const response = http.get(`${baseUrl}/api/auth/clinics`, {
    tags: { name: 'GET /api/auth/clinics' },
  });
  const clinics = response.status === 200 ? response.json() : [];

  check(response, {
    'returns HTTP 200': (res) => res.status === 200,
    'returns JSON': (res) => res.headers['Content-Type']?.includes('application/json'),
    'returns at least one clinic': () => Array.isArray(clinics) && clinics.length > 0,
  });

  sleep(1);
}
