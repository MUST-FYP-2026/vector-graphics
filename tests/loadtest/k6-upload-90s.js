import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const duration = new Trend('upload_submit_duration');
const success = new Rate('upload_submit_success_rate');

export const options = {
  scenarios: {
    upload_90s: {
      executor: 'constant-arrival-rate',
      rate: 1,
      timeUnit: '1s',
      duration: '90s',
      preAllocatedVUs: 5,
      maxVUs: 20,
    },
  },
};

const image = open('./asset/sample.png', 'b');

export default function () {
  const payload = {
    file: http.file(image, 'sample.png', 'image/png'),
    params: JSON.stringify({ color_precision: 6, layer_difference: 16 }),
    taskId: `exp21-${__VU}-${__ITER}-${Date.now()}`,
  };

  const response = http.post(
    'http://localhost:8080/api/conversions/convert',
    payload,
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
    'processing accepted': () => body.data && body.data.status === 'processing',
  });

  duration.add(response.timings.duration);
  success.add(ok);
}
