type Evaluation = {
  id?: number;
  error?: { message: string };
  result?: {
    result?: { value?: unknown };
    exceptionDetails?: { text: string; exception?: { description?: string } };
  };
};

/** Runs an expression in the page behind a DevTools endpoint and returns its value. */
export function evaluateInPage(
  endpoint: string | URL,
  expression: string,
  options: {
    /** Error messages for no answer in time, a failed connection and an early close. */
    unresponsive: string;
    unreachable: string;
    closed: string;
    timeout?: number;
    userGesture?: boolean;
  },
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(endpoint);
    const finish = (error?: Error, value?: unknown) => {
      clearTimeout(timer);
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      socket.close();
      if (error) reject(error);
      else resolve(value);
    };
    const timer = setTimeout(
      () => finish(new Error(options.unresponsive)),
      options.timeout ?? 5000,
    );
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          id: 1,
          method: "Runtime.evaluate",
          params: {
            expression,
            returnByValue: true,
            awaitPromise: true,
            userGesture: options.userGesture,
          },
        }),
      );
    socket.onerror = () => finish(new Error(options.unreachable));
    socket.onclose = () => finish(new Error(options.closed));
    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as Evaluation;
        if (message.id !== 1) return;
        const exception = message.result?.exceptionDetails;
        if (message.error || exception) {
          finish(
            new Error(
              message.error?.message ?? exception?.exception?.description ?? exception?.text,
            ),
          );
        } else {
          finish(undefined, message.result?.result?.value);
        }
      } catch (error) {
        finish(error as Error);
      }
    };
  });
}
