import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const submitDuration = new Trend('exp21_100s_submit_duration');
const submitSuccess = new Rate('exp21_100s_submit_success_rate');

export const options = {
  scenarios: {
    exp21_unlimited_100s: {
      executor: 'constant-arrival-rate',
      rate: 100,
      timeUnit: '1s',
      duration: '120s',
      preAllocatedVUs: 150,
      maxVUs: 300,
      gracefulStop: '30s',
    },
  },
  thresholds: {
    exp21_100s_submit_success_rate: ['rate>0.99'],
    exp21_100s_submit_duration: ['p(95)<3000'],
  },
};

const image = open('./asset/sample.png', 'b');

export default function () {
  const response = http.post(
    'http://localhost:8080/api/conversions/convert',
    {
      file: http.file(image, 'sample.png', 'image/png'),
      params: JSON.stringify({ color_precision: 6, layer_difference: 16 }),
      taskId: `exp21-100s-${__VU}-${__ITER}-${Date.now()}`,
    },
    {
      headers: {
        Authorization: `Bearer ${__ENV.K6_TOKEN}`,
        Connection: 'keep-alive',
      },
      tags: { experiment: 'exp21-unlimited-100s' },
    },
  );

  let body = {};
  try {
    body = response.json();
  } catch (_) {
    body = {};
  }

  const accepted = check(response, {
    'HTTP 200': (r) => r.status === 200,
    'business code 0': () => body.code === 0,
    'processing accepted': () => body.data?.status === 'processing',
  });

  submitDuration.add(response.timings.duration);
  submitSuccess.add(accepted);
}
