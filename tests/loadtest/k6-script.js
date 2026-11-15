import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const apiDuration = new Trend('community_posts_duration');
const apiSuccessRate = new Rate('community_posts_success_rate');

export const options = {
  vus: 100,
  duration: '2m',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    'community_posts_success_rate': ['rate>0.99'],
  },
};

export default function () {
  const url = 'http://localhost:8080/api/community/posts?page=1&size=10';
  const params = {
    headers: {
      'Authorization': `Bearer ${__ENV.K6_TOKEN}`,
    },
  };

  const res = http.get(url, params);
  const isOk = check(res, {
    'status is 200': (r) => r.status === 200,
    'business code is 0': (r) => r.json().code === 0,
  });

  apiDuration.add(res.timings.duration);
  apiSuccessRate.add(isOk);
  sleep(1);
}