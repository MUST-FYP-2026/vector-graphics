import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const duration = new Trend('exp24_submit_duration');
const accepted = new Rate('exp24_accepted_rate');
const limited = new Rate('exp24_rate_limited');

export const options = {
  scenarios: {
    exp24_rate_limit: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 10,
      maxVUs: 50,
      stages: [
        { target: 1, duration: '15s' },
        { target: 3, duration: '15s' },
        { target: 6, duration: '15s' },
        { target: 10, duration: '20s' },
        { target: 0, duration: '5s' },
      ],
    },
  },
};

const image = open('./asset/sample.png', 'b');

export default function () {
  const response = http.post('http://localhost:8080/api/conversions/convert', {
    file: http.file(image, 'sample.png', 'image/png'),
    params: JSON.stringify({ color_precision: 6, layer_difference: 16 }),
    taskId: `exp24-${__VU}-${__ITER}-${Date.now()}`,
  }, { headers: { Authorization: `Bearer ${__ENV.K6_TOKEN}` } });

  let body = {};
  try { body = response.json(); } catch (_) {}
  const isAccepted = response.status === 200 && body.code === 0;
  const isLimited = response.status === 429;
  check(response, { 'HTTP success or rate limited': () => isAccepted || isLimited });
  duration.add(response.timings.duration);
  accepted.add(isAccepted);
  limited.add(isLimited);
}
