import * as React from 'react';
import type { OnResize, SizeInfo } from '.';
import { observe, unobserve } from './utils/observerUtil';
import { useEvent } from '@rc-component/util';

export default function useResizeObserver(
  enabled: boolean,
  getTarget: HTMLElement | (() => HTMLElement),
  onDelayResize?: OnResize,
  onSyncResize?: OnResize,
) {
  // ============================= Size =============================
  const sizeRef = React.useRef<(SizeInfo & { target: HTMLElement }) | null>(null);

  // =========================== Observe ============================

  // Handler
  const onInternalResize = useEvent((target: HTMLElement) => {
    const { width, height } = target.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = target;

    /**
     * Resize observer trigger when content size changed.
     * In most case we just care about element size,
     * let's use `boundary` instead of `contentRect` here to avoid shaking.
     */
    const fixedWidth = Math.floor(width);
    const fixedHeight = Math.floor(height);
    const previousSize = sizeRef.current;

    if (
      previousSize?.target !== target ||
      previousSize.width !== fixedWidth ||
      previousSize.height !== fixedHeight ||
      previousSize.offsetWidth !== offsetWidth ||
      previousSize.offsetHeight !== offsetHeight
    ) {
      sizeRef.current = {
        target,
        width: fixedWidth,
        height: fixedHeight,
        offsetWidth,
        offsetHeight,
      };

      // IE is strange, right?
      const mergedOffsetWidth = offsetWidth === Math.round(width) ? width : offsetWidth;
      const mergedOffsetHeight = offsetHeight === Math.round(height) ? height : offsetHeight;

      const sizeInfo = {
        width: fixedWidth,
        height: fixedHeight,
        offsetWidth: mergedOffsetWidth,
        offsetHeight: mergedOffsetHeight,
      };

      // Call the callback immediately, let the caller decide whether to defer
      // onResize(sizeInfo, target);
      onSyncResize?.(sizeInfo, target);

      // defer the callback but not defer to next frame
      Promise.resolve().then(() => {
        onDelayResize?.(sizeInfo, target);
      });
    }
  });

  // Dynamic observe
  const isFuncTarget = typeof getTarget === 'function';
  const funcTargetIdRef = React.useRef(0);

  React.useEffect(() => {
    const target = isFuncTarget ? getTarget() : getTarget;

    if (target && enabled) {
      observe(target, onInternalResize);
    } else if (enabled && isFuncTarget) {
      funcTargetIdRef.current += 1;
    }

    return () => {
      if (target) {
        unobserve(target, onInternalResize);
      }
    };
  }, [
    enabled,
    // If function target resolves after a parent render, the bumped ref value
    // lets the next render re-run this effect without watching the function identity.
    isFuncTarget ? funcTargetIdRef.current : getTarget,
  ]);
}
