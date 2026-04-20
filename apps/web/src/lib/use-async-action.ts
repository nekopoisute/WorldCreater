import { useCallback, useRef, useState } from "react";

/**
 * Wraps an async action with loading state and duplicate-call prevention.
 * Returns [run, isRunning] — `run` is a stable callback that ignores
 * calls while a previous invocation is still in flight.
 */
export function useAsyncAction<TArgs extends unknown[]>(
  action: (...args: TArgs) => Promise<void>
): [(...args: TArgs) => void, boolean] {
  const [isRunning, setIsRunning] = useState(false);
  const runningRef = useRef(false);

  const run = useCallback(
    (...args: TArgs) => {
      if (runningRef.current) return;
      runningRef.current = true;
      setIsRunning(true);

      action(...args).finally(() => {
        runningRef.current = false;
        setIsRunning(false);
      });
    },
    [action]
  );

  return [run, isRunning];
}
