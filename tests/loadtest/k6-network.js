import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const requestDuration = new Trend('network_query_duration');
const successRate = new Rate('network_query_success_rate');

const connectionMode = (__ENV.K6_CONNECTION || 'keep-alive').toLowerCase();
const thinkTime = Number(__ENV.K6_SLEEP || '1');

export const options = {
  vus: Number(__ENV.K6_VUS || '10'),
  duration: __ENV.K6_DURATION || '60s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    network_query_success_rate: ['rate>0.99'],
  },
};

export default function () {
  const url = 'http://localhost:8080/api/community/posts?page=1&size=10';
  const headers = {
    Authorization: `Bearer ${__ENV.K6_TOKEN}`,
  };

  if (connectionMode === 'close') {
    headers.Connection = 'close';
  }

  const response = http.get(url, { headers });
  const ok = check(response, {
    'status is 200': (r) => r.status === 200,
    'business code is 0': (r) => {
      if (r.status !== 200 || !r.body) {
        return false;
      }

      try {
        return r.json().code === 0;
      } catch {
        return false;
      }
    },
  });

  requestDuration.add(response.timings.duration);
  successRate.add(ok);
  sleep(thinkTime);
}
