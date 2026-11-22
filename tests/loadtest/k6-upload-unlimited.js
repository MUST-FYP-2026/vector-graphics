import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const submitDuration = new Trend('unlimited_submit_duration');
const submitSuccess = new Rate('unlimited_submit_success_rate');

export const options = {
  scenarios: {
    unlimited_ramp: {
      executor: 'ramping-arrival-rate',
      startRate: 0,
      timeUnit: '1s',
      preAllocatedVUs: 20,
      maxVUs: 100,
      stages: [
        { target: 5, duration: '15s' },
        { target: 10, duration: '15s' },
        { target: 20, duration: '15s' },
        { target: 30, duration: '15s' },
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
      taskId: `unlimited-${__VU}-${__ITER}-${Date.now()}`,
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

  submitDuration.add(response.timings.duration);
  submitSuccess.add(ok);
}
