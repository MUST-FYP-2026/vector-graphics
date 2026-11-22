import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const submitDuration = new Trend('exp21_submit_duration');
const submitSuccess = new Rate('exp21_submit_success_rate');

export const options = {
  scenarios: {
    exp21_unlimited_rerun: {
      executor: 'ramping-arrival-rate',
      startRate: 0,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 250,
      stages: [
        { target: 30, duration: '60s' },
        { target: 60, duration: '60s' },
        { target: 100, duration: '60s' },
        { target: 0, duration: '30s' },
      ],
      gracefulStop: '30s',
    },
  },
  thresholds: {
    exp21_submit_success_rate: ['rate>0.99'],
    exp21_submit_duration: ['p(95)<3000'],
  },
};

const image = open('./asset/sample.png', 'b');

export default function () {
  const response = http.post(
    'http://localhost:8080/api/conversions/convert',
    {
      file: http.file(image, 'sample.png', 'image/png'),
      params: JSON.stringify({ color_precision: 6, layer_difference: 16 }),
      taskId: `exp21-rerun-${__VU}-${__ITER}-${Date.now()}`,
    },
    {
      headers: {
        Authorization: `Bearer ${__ENV.K6_TOKEN}`,
        Connection: 'keep-alive',
      },
      tags: { experiment: 'exp21-unlimited-rerun' },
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
