import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { createPrivateViewGate, updatePrivateViewGate } from './privateViewGate';

/** @param {() => void} onHide @param {() => void} onResume */
export function usePrivateView(onHide, onResume) {
  const gate = useRef(createPrivateViewGate());
  useFocusEffect(useCallback(() => {
    let hidden = false;
    const update = (/** @type {string|null|undefined} */ state) => {
      if (state === 'active') {
        if (!gate.current.active) {
          updatePrivateViewGate(gate.current, true);
          if (hidden) onResume();
          hidden = false;
        }
      } else {
        hidden = true;
        updatePrivateViewGate(gate.current, false);
        onHide();
      }
    };
    update(AppState.currentState);
    const listener = AppState.addEventListener('change', update);
    return () => {
      listener.remove();
      updatePrivateViewGate(gate.current, false);
      onHide();
    };
  }, [onHide, onResume]));
  return gate;
}
