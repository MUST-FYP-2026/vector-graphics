import http from 'k6/http';
import { check } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const requestDuration = new Trend('network_high_duration');
const successRate = new Rate('network_high_success_rate');

export const options = {
  scenarios: {
    high_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: __ENV.K6_RAMP1 || '15s', target: Number(__ENV.K6_TARGET1 || '100') },
        { duration: __ENV.K6_RAMP2 || '15s', target: Number(__ENV.K6_TARGET2 || '300') },
        { duration: __ENV.K6_RAMP3 || '30s', target: Number(__ENV.K6_TARGET3 || '500') },
        { duration: __ENV.K6_HOLD || '60s', target: Number(__ENV.K6_TARGET3 || '500') },
        { duration: '10s', target: 0 },
      ],
      gracefulRampDown: '5s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    network_high_success_rate: ['rate>0.99'],
  },
};

export default function () {
  const response = http.get(
    'http://localhost:8080/api/community/posts?page=1&size=10',
    { headers: { Authorization: `Bearer ${__ENV.K6_TOKEN}` } },
  );

  const ok = check(response, {
    'status is 200': (r) => r.status === 200,
    'business code is 0': (r) => {
      if (r.status !== 200 || !r.body) return false;
      try { return r.json().code === 0; } catch { return false; }
    },
  });

  requestDuration.add(response.timings.duration);
  successRate.add(ok);
}
