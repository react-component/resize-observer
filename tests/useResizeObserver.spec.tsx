import { act, render, renderHook, waitFor } from '@testing-library/react';
import { useEvent } from '@rc-component/util';
import React from 'react';
import { useResizeObserver } from '../src';
import { _el as elementListeners, _rs as notifyResize } from '../src/utils/observerUtil';

describe('useResizeObserver', () => {
  it('reports a new target even when its size matches the previous target', async () => {
    const first = document.createElement('div');
    const second = document.createElement('div');
    const onResize = jest.fn();
    const { rerender } = renderHook(({ target }) => useResizeObserver(true, target, onResize), {
      initialProps: { target: first },
    });

    const resize = (target: HTMLElement) =>
      act(async () => {
        notifyResize([
          {
            target,
            contentRect: target.getBoundingClientRect(),
            borderBoxSize: [],
            contentBoxSize: [],
            devicePixelContentBoxSize: [],
          },
        ]);
      });

    await resize(first);
    expect(onResize).toHaveBeenCalledWith(expect.any(Object), first);

    rerender({ target: second });
    await resize(second);
    expect(onResize).toHaveBeenNthCalledWith(2, onResize.mock.calls[0][0], second);

    await resize(second);
    expect(onResize).toHaveBeenCalledTimes(2);
  });

  it('should observe latest element when target getter closes over stateful ref value', async () => {
    function Demo() {
      const [element, setElement] = React.useState<HTMLElement | null>(null);
      // `useEvent` keeps the getter identity stable while the closed-over DOM node
      // comes from state. If the hook only checks the function reference, it misses
      // the later state update from `null` to the actual element and never observes it.
      const getTarget = useEvent(() => element as HTMLElement);

      useResizeObserver(true, getTarget);

      return <div ref={setElement} data-testid="target" />;
    }

    const { getByTestId } = render(<Demo />);
    const target = getByTestId('target');

    await waitFor(() => {
      // Once the ref callback stores the DOM into state, the latest element should
      // still be observed even though the getter function itself never changes.
      expect(elementListeners.get(target)).toBeTruthy();
    });
  });
});
