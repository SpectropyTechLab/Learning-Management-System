import assert from 'node:assert/strict';
import test from 'node:test';
import { createTokenScopedRequestCoordinator } from './tokenScopedRequest.ts';

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
};

test('dashboard Strict Mode replay for the same auth context reuses one operation', async () => {
  const coordinator = createTokenScopedRequestCoordinator();
  const pending = deferred<number>();
  let calls = 0;
  const operation = async () => {
    calls += 1;
    return pending.promise;
  };

  const first = coordinator.run('token-a', operation);
  const second = coordinator.run('token-a', operation);
  assert.equal(first, second);
  assert.equal(calls, 0);
  pending.resolve(42);
  assert.equal(await first, 42);
  assert.equal(calls, 1);
});

test('token replacement makes the older request stale without clearing the newer request', async () => {
  const coordinator = createTokenScopedRequestCoordinator();
  const oldPending = deferred<string>();
  const newPending = deferred<string>();
  let oldIsCurrent = true;
  let newIsCurrent = false;

  const oldRequest = coordinator.run('token-a', async (context) => {
    const value = await oldPending.promise;
    oldIsCurrent = context.isCurrent();
    return value;
  });
  const newRequest = coordinator.run('token-b', async (context) => {
    const value = await newPending.promise;
    newIsCurrent = context.isCurrent();
    return value;
  });

  oldPending.resolve('old');
  await oldRequest;
  assert.equal(oldIsCurrent, false);
  assert.equal(coordinator.run('token-b', async () => 'unexpected'), newRequest);

  newPending.resolve('new');
  await newRequest;
  assert.equal(newIsCurrent, true);
});

test('logout invalidation prevents an outstanding response from remaining current', async () => {
  const coordinator = createTokenScopedRequestCoordinator();
  const pending = deferred<string>();
  let responseWasCurrent = true;
  const request = coordinator.run('token-a', async (context) => {
    const value = await pending.promise;
    responseWasCurrent = context.isCurrent();
    return value;
  });

  coordinator.invalidate();
  pending.resolve('old session');
  await request;
  assert.equal(responseWasCurrent, false);
});

test('failed requests clear their in-flight entry and can be retried', async () => {
  const coordinator = createTokenScopedRequestCoordinator();
  let calls = 0;
  await assert.rejects(coordinator.run('token-a', async () => {
    calls += 1;
    throw new Error('network failure');
  }));
  assert.equal(await coordinator.run('token-a', async () => {
    calls += 1;
    return 'recovered';
  }), 'recovered');
  assert.equal(calls, 2);
});
