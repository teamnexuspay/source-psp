import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/**
 * Custom hook to handle Android physical/system back button presses
 * @param onBackPress Callback to execute on back press
 * @param enabled Whether back handler is active (defaults to true)
 */
export const useHardwareBack = (onBackPress: () => void, enabled: boolean = true) => {
  useEffect(() => {
    if (!enabled) return;

    const backAction = () => {
      onBackPress();
      return true; // Prevents default Android app exit
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction
    );

    return () => backHandler.remove();
  }, [onBackPress, enabled]);
};
