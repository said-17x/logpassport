// Shares jobs between several processor cores, leaving some free for the person using the computer.
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

/** Runs `file` in several workers. Each gets jobs one at a time and answers with a result. Results come back in order. */
export function share(file, jobs, shared = null) {
  const results = new Array(jobs.length); let next = 0, done = 0;
  return new Promise((ok, fail) => {
    if (!jobs.length) return ok(results);
    for (let w = 0; w < Math.min(jobs.length, Math.max(1, Math.floor(availableParallelism() * 0.6))); w++) {
      const worker = new Worker(file, { workerData: { pool: true, shared } }), give = () => (next < jobs.length ? worker.postMessage({ i: next, job: jobs[next++] }) : worker.terminate());
      worker.on('message', ({ i, result }) => { results[i] = result; if (++done === jobs.length) ok(results); give(); }); worker.on('error', fail); give();
    }
  });
}
