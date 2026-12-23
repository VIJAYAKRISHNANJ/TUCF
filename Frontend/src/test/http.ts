import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';

/** An axios-style error with the given HTTP status, as the API client would throw. */
export function httpError(status: number, message = 'failed') {
  return new AxiosError(message, String(status), undefined, undefined, {
    status,
    data: { message },
    headers: {},
    config: { headers: new AxiosHeaders() },
    statusText: '',
  } as AxiosResponse);
}
