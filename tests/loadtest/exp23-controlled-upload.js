import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const uploadDuration = new Trend('exp23_upload_duration');
const uploadSuccess = new Rate('exp23_upload_success_rate');

export const options = {
  scenarios: {
    exp23_controlled_upload: {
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
    exp23_upload_success_rate: ['rate>0.99'],
    exp23_upload_duration: ['p(95)<1000'],
  },
};

const imageData = open('./asset/sample.png', 'b');

export default function () {
  const payload = {
    file: http.file(imageData, 'sample.png', 'image/png'),
    params: JSON.stringify({ color_precision: 6, layer_difference: 16 }),
    taskId: `exp23-${__VU}-${__ITER}-${Date.now()}`,
  };

  const response = http.post(
    'http://localhost:8080/api/conversions/convert',
    payload,
    {
      headers: {
        Authorization: `Bearer ${__ENV.K6_TOKEN}`,
        Connection: 'keep-alive',
      },
      tags: { experiment: 'exp23-controlled-upload' },
    },
  );

  let body = {};
  try { body = response.json(); } catch (_) { body = {}; }

  const ok = check(response, {
    'exp23 HTTP 200': (r) => r.status === 200,
    'exp23 business code 0': () => body.code === 0,
    'exp23 task accepted': () => body.data && body.data.status === 'processing',
  });

  uploadDuration.add(response.timings.duration);
  uploadSuccess.add(ok);
}
