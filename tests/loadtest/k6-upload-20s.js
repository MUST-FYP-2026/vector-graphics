import http from 'k6/http';
import { check } from 'k6';

export const options = {
  scenarios: {
    short_upload: {
      executor: 'constant-arrival-rate',
      rate: 1,
      timeUnit: '1s',
      duration: '20s',
      preAllocatedVUs: 2,
      maxVUs: 5,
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
      taskId: `exp22-${__VU}-${__ITER}-${Date.now()}`,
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

  check(response, {
    'HTTP 200': (r) => r.status === 200,
    'accepted': () => body.code === 0 && body.data?.status === 'processing',
  });
}
