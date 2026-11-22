import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const duration = new Trend('high_submit_duration');
const success = new Rate('high_submit_success_rate');

export const options = {
  scenarios: {
    high_ramp: {
      executor: 'ramping-arrival-rate',
      startRate: 0,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 250,
      stages: [
        { target: 30, duration: '10s' },
        { target: 60, duration: '10s' },
        { target: 100, duration: '10s' },
        { target: 0, duration: '5s' },
      ],
    },
  },
};

const image = open('./asset/sample.png', 'b');

export default function () {
  const response = http.post(
    'http://localhost:8080/api/conversions/convert',
    {
      file: http.file(image, 'sample.png', 'image/png'),
      params: JSON.stringify({ color_precision: 6, layer_difference: 16 }),
      taskId: `high-${__VU}-${__ITER}-${Date.now()}`,
    },
    {
      headers: {
        Authorization: `Bearer ${__ENV.K6_TOKEN}`,
        Connection: 'keep-alive',
      },
    },
  );

  let body = {};
  try {
    body = response.json();
  } catch (_) {}

  const ok = check(response, {
    'HTTP 200': (r) => r.status === 200,
    'business code 0': () => body.code === 0,
    'processing accepted': () => body.data?.status === 'processing',
  });

  duration.add(response.timings.duration);
  success.add(ok);
}
