import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const accepted = new Rate('exp24_burst_accepted_rate');
const limited = new Rate('exp24_burst_rate_limited');
const duration = new Trend('exp24_burst_duration');

export const options = {
  scenarios: {
    exp24_limit_burst: {
      executor: 'ramping-arrival-rate',
      startRate: 10,
      timeUnit: '1s',
      preAllocatedVUs: 30,
      maxVUs: 100,
      stages: [
        { target: 20, duration: '5s' },
        { target: 50, duration: '5s' },
        { target: 100, duration: '10s' },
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
    taskId: `exp24-burst-${__VU}-${__ITER}-${Date.now()}`,
  }, { headers: { Authorization: `Bearer ${__ENV.K6_TOKEN}` } });

  let body = {};
  try { body = response.json(); } catch (_) {}
  // The backend uses HTTP 200 for business errors and puts the real code in JSON.
  const isAccepted = response.status === 200 && body.code === 0;
  const isLimited = response.status === 200 && body.code === 429;
  check(response, { 'accepted or rate limited': () => isAccepted || isLimited });
  accepted.add(isAccepted);
  limited.add(isLimited);
  duration.add(response.timings.duration);
}
