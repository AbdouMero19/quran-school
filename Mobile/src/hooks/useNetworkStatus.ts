import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

export function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState<boolean | null>(true);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(true);
  const [isChecking, setIsChecking] = useState(false);

  const applyState = useCallback((state: NetInfoState) => {
    setIsConnected(state.isConnected);
    setIsInternetReachable(state.isInternetReachable);
  }, []);

  useEffect(() => {
    let isMounted = true;

    // Fetch initial network state
    void NetInfo.fetch().then((state) => {
      if (isMounted) {
        applyState(state);
      }
    });

    // Subscribe to network connectivity changes in real-time
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (isMounted) {
        applyState(state);
      }
    });

    // Additional event listeners for web environments if needed
    let handleOnline: (() => void) | undefined;
    let handleOffline: (() => void) | undefined;

    if (Platform.OS === "web" && typeof window !== "undefined") {
      handleOnline = () => {
        if (isMounted) {
          void NetInfo.refresh().then(applyState);
        }
      };
      handleOffline = () => {
        if (isMounted) {
          setIsConnected(false);
          setIsInternetReachable(false);
        }
      };

      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    return () => {
      isMounted = false;
      unsubscribe();
      if (handleOnline && handleOffline && Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      }
    };
  }, [applyState]);

  const checkConnection = useCallback(async () => {
    setIsChecking(true);
    try {
      const state = await NetInfo.refresh();
      applyState(state);
      const isOnline =
        state.isConnected !== false && state.isInternetReachable !== false;
      return isOnline;
    } catch {
      return false;
    } finally {
      setIsChecking(false);
    }
  }, [applyState]);

  // If isConnected is explicitly false, or if connected but internet is explicitly unreachable
  const isOffline =
    isConnected === false ||
    (isConnected === true && isInternetReachable === false);

  return {
    checkConnection,
    isConnected,
    isChecking,
    isInternetReachable,
    isOffline,
  };
}
