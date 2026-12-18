import { useRouter } from "next/router";
import React, { useEffect } from "react";

import {
  getLocalStorageBackendURL,
  setLocalStorageBackendURL,
} from "@/common/cookies";
import { standardiseURL } from "@/common/processing";
import { useAppDispatch, useAppSelector } from "@/common/types";
import { selectRemoteBackendURL, setURL } from "@/store/slices/backendSlice";

export const getEnvURL = (): string | undefined => {
  const rawEnvURL = process.env.NEXT_PUBLIC_BACKEND_URL;
  return (rawEnvURL?.length ?? 0) > 0 ? rawEnvURL : undefined; // treat zero-length URL as invalid
};

export function useBackendSetter() {
  const router = useRouter();
  const { server } = router.query;
  const formattedURL: string | null =
    server != null && typeof server == "string" && server.length > 0
      ? standardiseURL(server.trim())
      : null;

  const dispatch = useAppDispatch();
  const backendURL = useAppSelector(selectRemoteBackendURL);
  useEffect(() => {
    const envURL = getEnvURL();
    if (envURL != null) {
      const url = new URL(envURL, window.location.origin).toString();
      if (url !== backendURL) {
        dispatch(setURL(url));
      }
      return;
    }
    const localStorageBackendURL = getLocalStorageBackendURL();
    if (
      localStorageBackendURL != null &&
      backendURL !== localStorageBackendURL
    ) {
      dispatch(setURL(localStorageBackendURL));
    } else if (formattedURL != null) {
      dispatch(setURL(formattedURL));
      setLocalStorageBackendURL(formattedURL);
      if (server != null && typeof server == "string" && server.length > 0) {
        // @ts-ignore  // TODO
        router.replace({ server }, undefined, { shallow: true });
      }
    }
  }, [router.isReady, formattedURL, dispatch, backendURL]);
}
