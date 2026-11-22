import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const uploadDuration = new Trend('upload_submit_duration');
const uploadSuccess = new Rate('upload_submit_success_rate');

export const options = {
  scenarios: {
    controlled_upload: {
      executor: 'constant-arrival-rate',
      rate: 1,
      timeUnit: '1s',
      duration: '60s',
      preAllocatedVUs: 5,
      maxVUs: 20,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    upload_submit_success_rate: ['rate>0.99'],
    upload_submit_duration: ['p(95)<1000'],
  },
};

const imageData = open('./asset/sample.png', 'b');

export default function () {
  const taskId = `loadtest-${__VU}-${__ITER}-${Date.now()}`;
  const payload = {
    file: http.file(imageData, 'sample.png', 'image/png'),
    params: JSON.stringify({ color_precision: 6, layer_difference: 16 }),
    taskId,
  };

  const response = http.post(
    'http://localhost:8080/api/conversions/convert',
    payload,
    {
      headers: {
        Authorization: `Bearer ${__ENV.K6_TOKEN}`,
        Connection: 'keep-alive',
      },
      tags: { endpoint: 'conversion_upload_submit' },
    },
  );

  let body = {};
  try {
    body = response.json();
  } catch (_) {
    body = {};
  }

  const ok = check(response, {
    'HTTP status is 200': (r) => r.status === 200,
    'business code is 0': () => body.code === 0,
    'task accepted': () => body.data && body.data.status === 'processing',
  });

  uploadDuration.add(response.timings.duration);
  uploadSuccess.add(ok);
}
