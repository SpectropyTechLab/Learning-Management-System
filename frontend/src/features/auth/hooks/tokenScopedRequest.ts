export type TokenScopedRequestContext = {
  isCurrent: () => boolean;
};

export const createTokenScopedRequestCoordinator = () => {
  let generation = 0;
  let current: {
    token: string;
    generation: number;
    requestId: symbol;
    promise: Promise<unknown>;
  } | null = null;

  const invalidate = () => {
    generation += 1;
    current = null;
  };

  const run = <T>(
    token: string,
    operation: (context: TokenScopedRequestContext) => Promise<T>,
  ): Promise<T> => {
    if (current?.token === token && current.generation === generation) {
      return current.promise as Promise<T>;
    }

    const requestGeneration = generation;
    const requestId = Symbol('token-scoped-request');
    const context: TokenScopedRequestContext = {
      isCurrent: () =>
        generation === requestGeneration &&
        current?.token === token &&
        current.requestId === requestId,
    };
    const promise = Promise.resolve().then(() => operation(context));
    current = { token, generation: requestGeneration, requestId, promise };

    const clearIfCurrent = () => {
      if (current?.promise === promise) current = null;
    };
    void promise.then(clearIfCurrent, clearIfCurrent);
    return promise;
  };

  return { run, invalidate };
};
